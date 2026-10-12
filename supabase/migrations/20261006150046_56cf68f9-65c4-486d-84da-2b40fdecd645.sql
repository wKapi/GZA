ALTER TABLE public.tutors ADD COLUMN IF NOT EXISTS ai_enabled boolean NOT NULL DEFAULT false;

CREATE TABLE public.ai_usage (
  tutor_id uuid NOT NULL REFERENCES public.tutors(id) ON DELETE CASCADE,
  month text NOT NULL,
  kind text NOT NULL,
  count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (tutor_id, month, kind)
);
GRANT SELECT ON public.ai_usage TO authenticated;
GRANT ALL ON public.ai_usage TO service_role;
ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ai usage own or admin" ON public.ai_usage FOR SELECT TO authenticated USING (public.is_my_tutor(tutor_id) OR public.has_role(auth.uid(),'admin'));

CREATE TABLE public.academy_progress (
  user_id uuid NOT NULL,
  module text NOT NULL,
  completed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, module)
);
GRANT SELECT, INSERT, DELETE ON public.academy_progress TO authenticated;
GRANT ALL ON public.academy_progress TO service_role;
ALTER TABLE public.academy_progress ENABLE ROW LEVEL SECURITY;
CREATE POLICY "academy own read" ON public.academy_progress FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "academy own insert" ON public.academy_progress FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "academy own delete" ON public.academy_progress FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  category text NOT NULL,
  subject text NOT NULL,
  reference text,
  urgent boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.support_tickets TO authenticated;
GRANT ALL ON public.support_tickets TO service_role;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tickets own or admin" ON public.support_tickets FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE TRIGGER st_updated BEFORE UPDATE ON public.support_tickets FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.ticket_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL,
  from_admin boolean NOT NULL DEFAULT false,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.ticket_messages TO authenticated;
GRANT ALL ON public.ticket_messages TO service_role;
ALTER TABLE public.ticket_messages ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.ticket_visible(_t uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM support_tickets WHERE id = _t AND (user_id = auth.uid() OR has_role(auth.uid(),'admin'))) $$;
CREATE POLICY "ticket msgs visible" ON public.ticket_messages FOR SELECT TO authenticated USING (public.ticket_visible(ticket_id));

CREATE OR REPLACE FUNCTION public.open_ticket(_category text, _subject text, _reference text, _body text, _urgent boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'sign in'; END IF;
  IF length(trim(coalesce(_body,''))) < 5 OR length(trim(coalesce(_subject,''))) < 3 THEN RAISE EXCEPTION 'too short'; END IF;
  IF (SELECT count(*) FROM support_tickets WHERE user_id = auth.uid() AND created_at > now() - interval '1 day') >= 10 THEN RAISE EXCEPTION 'rate_limited'; END IF;
  INSERT INTO support_tickets(user_id, category, subject, reference, urgent)
  VALUES (auth.uid(), left(_category,30), left(_subject,140), left(nullif(_reference,''),140), coalesce(_urgent,false)) RETURNING id INTO _id;
  INSERT INTO ticket_messages(ticket_id, sender_id, body) VALUES (_id, auth.uid(), left(_body, 4000));
  RETURN _id;
END $$;

CREATE OR REPLACE FUNCTION public.reply_ticket(_ticket uuid, _body text, _close boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _admin boolean := has_role(auth.uid(),'admin');
BEGIN
  IF NOT ticket_visible(_ticket) THEN RAISE EXCEPTION 'not allowed'; END IF;
  IF length(trim(coalesce(_body,''))) > 0 THEN
    INSERT INTO ticket_messages(ticket_id, sender_id, from_admin, body) VALUES (_ticket, auth.uid(), _admin, left(_body, 4000));
  END IF;
  UPDATE support_tickets SET status = CASE WHEN _close THEN 'closed' WHEN _admin THEN 'answered' ELSE 'open' END WHERE id = _ticket;
END $$;

CREATE OR REPLACE FUNCTION public.set_ai_enabled(_on boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF my_tutor_id() IS NULL THEN RAISE EXCEPTION 'not a tutor'; END IF;
  UPDATE tutors SET ai_enabled = _on WHERE id = my_tutor_id();
END $$;

CREATE OR REPLACE FUNCTION public.close_review_flag(_flag uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'admin only'; END IF;
  UPDATE review_flags SET status = 'closed' WHERE id = _flag;
END $$;

REVOKE EXECUTE ON FUNCTION public.open_ticket(text,text,text,text,boolean), public.reply_ticket(uuid,text,boolean), public.set_ai_enabled(boolean), public.close_review_flag(uuid), public.ticket_visible(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.open_ticket(text,text,text,text,boolean), public.reply_ticket(uuid,text,boolean), public.set_ai_enabled(boolean), public.close_review_flag(uuid), public.ticket_visible(uuid) TO authenticated;