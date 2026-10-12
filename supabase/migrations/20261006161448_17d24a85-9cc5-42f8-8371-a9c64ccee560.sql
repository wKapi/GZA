ALTER TABLE public.tutors DROP CONSTRAINT IF EXISTS tutors_status_check;
ALTER TABLE public.tutors ADD CONSTRAINT tutors_status_check CHECK (status IN ('draft','live','paused','suspended','offboarded'));
DROP POLICY IF EXISTS "Live tutors public anon" ON public.tutors;
CREATE POLICY "Live tutors public anon" ON public.tutors FOR SELECT TO anon USING (status IN ('live','paused'));
DROP POLICY IF EXISTS "Live tutors public auth" ON public.tutors;
CREATE POLICY "Live tutors public auth" ON public.tutors FOR SELECT TO authenticated USING (status IN ('live','paused') OR auth.uid() = user_id OR has_role(auth.uid(),'admin'));

ALTER TABLE public.tutor_applications ADD COLUMN IF NOT EXISTS assigned_to uuid, ADD COLUMN IF NOT EXISTS checklist jsonb NOT NULL DEFAULT '{}', ADD COLUMN IF NOT EXISTS scorecard jsonb NOT NULL DEFAULT '{}';
ALTER TABLE public.tutors ADD COLUMN IF NOT EXISTS status_reason text;
ALTER TABLE public.support_tickets ADD COLUMN IF NOT EXISTS assigned_to uuid, ADD COLUMN IF NOT EXISTS claimed_at timestamptz;

CREATE TABLE public.ticket_notes (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), ticket_id uuid NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE, author_id uuid NOT NULL, body text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.ticket_notes TO service_role;
ALTER TABLE public.ticket_notes ENABLE ROW LEVEL SECURITY;

INSERT INTO public.permissions(key, description) VALUES ('tutors:manage','Pause, suspend or offboard tutors') ON CONFLICT DO NOTHING;
INSERT INTO public.role_permissions(role, perm) VALUES ('ops_manager','tutors:manage'),('trust_safety','tutors:manage') ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.review_application(_app uuid, _approve boolean, _note text DEFAULT NULL::text)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE a public.tutor_applications%ROWTYPE; tid uuid; keys text[] := ARRAY['nino','levan','ana','davit','tamar','saba','mariam','armen','elene'];
BEGIN
  IF NOT has_permission(auth.uid(), 'applications:review') THEN RAISE EXCEPTION 'not_allowed'; END IF;
  SELECT * INTO a FROM public.tutor_applications WHERE id = _app AND status IN ('pending','on_hold','changes_requested') FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  UPDATE public.tutor_applications SET status = CASE WHEN _approve THEN 'approved' ELSE 'rejected' END,
    admin_note = left(_note, 500), reviewed_at = now() WHERE id = _app;
  PERFORM audit_write(CASE WHEN _approve THEN 'application.approve' ELSE 'application.reject' END, _app::text, _note, '{}');
  IF NOT _approve THEN RETURN NULL; END IF;
  SELECT id INTO tid FROM public.tutors WHERE user_id = a.user_id;
  IF tid IS NULL THEN
    INSERT INTO public.tutors (user_id, slug, avatar_key, name_ka, name_en, category, headline_ka, headline_en,
      credential_ka, credential_en, bio_ka, bio_en, price_gel, languages, status, sort_order)
    VALUES (a.user_id,
      trim(both '-' from regexp_replace(lower(a.name_en), '[^a-z0-9]+', '-', 'g')) || '-' || substr(replace(gen_random_uuid()::text,'-',''),1,5),
      keys[1 + floor(random()*9)::int], a.name_ka, a.name_en, a.category, a.headline, a.headline,
      a.credential, a.credential, a.bio, a.bio, a.price_gel, a.languages, 'live', 1000)
    RETURNING id INTO tid;
  END IF;
  INSERT INTO public.user_roles (user_id, role) VALUES (a.user_id, 'tutor') ON CONFLICT DO NOTHING;
  RETURN tid;
END $function$;

CREATE OR REPLACE FUNCTION public.admin_app_update(_app uuid, _claim boolean DEFAULT NULL, _checklist jsonb DEFAULT NULL, _scorecard jsonb DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT has_permission(auth.uid(), 'applications:review') THEN RAISE EXCEPTION 'not_allowed'; END IF;
  UPDATE public.tutor_applications SET
    assigned_to = CASE WHEN _claim IS NULL THEN assigned_to WHEN _claim THEN auth.uid() ELSE NULL END,
    checklist = COALESCE(_checklist, checklist), scorecard = COALESCE(_scorecard, scorecard)
  WHERE id = _app;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  IF _claim IS NOT NULL THEN PERFORM audit_write(CASE WHEN _claim THEN 'application.claim' ELSE 'application.unclaim' END, _app::text, NULL, '{}'); END IF;
END $$;

CREATE OR REPLACE FUNCTION public.admin_app_decide(_app uuid, _decision text, _note text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT has_permission(auth.uid(), 'applications:review') THEN RAISE EXCEPTION 'not_allowed'; END IF;
  IF _decision = 'approve' THEN RETURN review_application(_app, true, _note);
  ELSIF _decision = 'reject' THEN
    IF coalesce(trim(_note),'') = '' THEN RAISE EXCEPTION 'reason_required'; END IF;
    RETURN review_application(_app, false, _note);
  ELSIF _decision IN ('changes_requested','on_hold') THEN
    IF _decision = 'changes_requested' AND coalesce(trim(_note),'') = '' THEN RAISE EXCEPTION 'reason_required'; END IF;
    UPDATE public.tutor_applications SET status = _decision, admin_note = left(_note,500), reviewed_at = now()
      WHERE id = _app AND status IN ('pending','on_hold','changes_requested');
    IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
    PERFORM audit_write('application.' || _decision, _app::text, _note, '{}');
    RETURN NULL;
  END IF;
  RAISE EXCEPTION 'bad_decision';
END $$;

CREATE OR REPLACE FUNCTION public.admin_set_tutor_status(_tutor uuid, _status text, _reason text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE old text; n integer;
BEGIN
  IF NOT has_permission(auth.uid(), 'tutors:manage') THEN RAISE EXCEPTION 'not_allowed'; END IF;
  IF _status NOT IN ('live','paused','suspended','offboarded') THEN RAISE EXCEPTION 'bad_status'; END IF;
  IF coalesce(trim(_reason),'') = '' THEN RAISE EXCEPTION 'reason_required'; END IF;
  SELECT status INTO old FROM public.tutors WHERE id = _tutor FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  UPDATE public.tutors SET status = _status, status_reason = left(_reason,500),
    accepting_students = CASE WHEN _status = 'live' THEN accepting_students ELSE false END,
    packages_paused = CASE WHEN _status IN ('suspended','offboarded') THEN true ELSE packages_paused END
  WHERE id = _tutor;
  SELECT count(*) INTO n FROM public.bookings WHERE tutor_id = _tutor AND starts_at > now() AND status IN ('pending_payment','confirmed');
  PERFORM audit_write('tutor.status', _tutor::text, _reason, jsonb_build_object('from', old, 'to', _status, 'upcoming', n));
  RETURN n;
END $$;

CREATE OR REPLACE FUNCTION public.admin_ticket_claim(_ticket uuid, _claim boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT has_permission(auth.uid(), 'tickets:handle') THEN RAISE EXCEPTION 'not_allowed'; END IF;
  UPDATE public.support_tickets SET assigned_to = CASE WHEN _claim THEN auth.uid() END, claimed_at = CASE WHEN _claim THEN now() END WHERE id = _ticket;
  PERFORM audit_write(CASE WHEN _claim THEN 'ticket.claim' ELSE 'ticket.unclaim' END, _ticket::text, NULL, '{}');
END $$;

CREATE OR REPLACE FUNCTION public.admin_ticket_notes(_ticket uuid)
RETURNS TABLE(id uuid, author_id uuid, body text, created_at timestamptz) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT has_permission(auth.uid(), 'tickets:handle') THEN RAISE EXCEPTION 'not_allowed'; END IF;
  RETURN QUERY SELECT n.id, n.author_id, n.body, n.created_at FROM public.ticket_notes n WHERE n.ticket_id = _ticket ORDER BY n.created_at;
END $$;

CREATE OR REPLACE FUNCTION public.admin_ticket_note(_ticket uuid, _body text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT has_permission(auth.uid(), 'tickets:handle') THEN RAISE EXCEPTION 'not_allowed'; END IF;
  IF coalesce(trim(_body),'') = '' THEN RAISE EXCEPTION 'empty'; END IF;
  INSERT INTO public.ticket_notes(ticket_id, author_id, body) VALUES (_ticket, auth.uid(), left(_body, 4000));
END $$;

REVOKE EXECUTE ON FUNCTION public.admin_app_update, public.admin_app_decide, public.admin_set_tutor_status, public.admin_ticket_claim, public.admin_ticket_notes, public.admin_ticket_note FROM anon, public;
GRANT EXECUTE ON FUNCTION public.admin_app_update, public.admin_app_decide, public.admin_set_tutor_status, public.admin_ticket_claim, public.admin_ticket_notes, public.admin_ticket_note TO authenticated;