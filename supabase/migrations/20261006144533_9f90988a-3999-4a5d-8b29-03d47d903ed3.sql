ALTER TABLE public.tutors ADD COLUMN IF NOT EXISTS price_changed_at timestamptz;

CREATE TABLE public.waitlist_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tutor_id uuid NOT NULL REFERENCES public.tutors(id) ON DELETE CASCADE,
  student_id uuid NOT NULL,
  note text,
  status text NOT NULL DEFAULT 'waiting',
  created_at timestamptz NOT NULL DEFAULT now(),
  notified_at timestamptz,
  UNIQUE (tutor_id, student_id)
);
GRANT SELECT ON public.waitlist_entries TO authenticated;
GRANT ALL ON public.waitlist_entries TO service_role;
ALTER TABLE public.waitlist_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "wl read own or my tutor" ON public.waitlist_entries FOR SELECT TO authenticated
  USING (student_id = auth.uid() OR public.is_my_tutor(tutor_id));

CREATE TABLE public.review_flags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id uuid NOT NULL REFERENCES public.reviews(id) ON DELETE CASCADE,
  tutor_id uuid NOT NULL REFERENCES public.tutors(id) ON DELETE CASCADE,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (review_id)
);
GRANT SELECT ON public.review_flags TO authenticated;
GRANT ALL ON public.review_flags TO service_role;
ALTER TABLE public.review_flags ENABLE ROW LEVEL SECURITY;
CREATE POLICY "flags tutor or admin" ON public.review_flags FOR SELECT TO authenticated
  USING (public.is_my_tutor(tutor_id) OR public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.my_tutor_id() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT id FROM tutors WHERE user_id = auth.uid() LIMIT 1 $$;

CREATE OR REPLACE FUNCTION public.update_my_profile(_p jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _t uuid := my_tutor_id();
BEGIN
  IF _t IS NULL THEN RAISE EXCEPTION 'not a tutor'; END IF;
  UPDATE tutors SET
    headline_ka = left(coalesce(_p->>'headline_ka', headline_ka), 140),
    headline_en = left(coalesce(_p->>'headline_en', headline_en), 140),
    bio_ka = left(coalesce(_p->>'bio_ka', bio_ka), 2000),
    bio_en = left(coalesce(_p->>'bio_en', bio_en), 2000),
    credential_ka = left(coalesce(_p->>'credential_ka', credential_ka), 160),
    credential_en = left(coalesce(_p->>'credential_en', credential_en), 160),
    intro_subtitle_ka = left(coalesce(_p->>'intro_subtitle_ka', intro_subtitle_ka), 200),
    intro_subtitle_en = left(coalesce(_p->>'intro_subtitle_en', intro_subtitle_en), 200),
    intro_video_url = CASE WHEN _p ? 'intro_video_url' THEN nullif(left(_p->>'intro_video_url', 300), '') ELSE intro_video_url END,
    languages = CASE WHEN _p ? 'languages' THEN ARRAY(SELECT left(jsonb_array_elements_text(_p->'languages'), 40) LIMIT 8) ELSE languages END,
    updated_at = now()
  WHERE id = _t;
END $$;

CREATE OR REPLACE FUNCTION public.set_my_price(_price integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r tutors%ROWTYPE;
BEGIN
  SELECT * INTO r FROM tutors WHERE user_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'not a tutor'; END IF;
  IF _price < 10 OR _price > 500 THEN RAISE EXCEPTION 'price out of range'; END IF;
  IF _price = r.price_gel THEN RETURN; END IF;
  IF r.price_changed_at IS NOT NULL AND r.price_changed_at > now() - interval '14 days' THEN
    RAISE EXCEPTION 'price_cooldown';
  END IF;
  UPDATE tutors SET price_gel = _price, price_changed_at = now(), updated_at = now() WHERE id = r.id;
END $$;

CREATE OR REPLACE FUNCTION public.pin_review(_review uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _t uuid := my_tutor_id();
BEGIN
  IF NOT EXISTS (SELECT 1 FROM reviews WHERE id = _review AND tutor_id = _t) THEN RAISE EXCEPTION 'not your review'; END IF;
  UPDATE reviews SET featured = (id = _review) WHERE tutor_id = _t;
END $$;

CREATE OR REPLACE FUNCTION public.flag_review(_review uuid, _reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _t uuid := my_tutor_id();
BEGIN
  IF NOT EXISTS (SELECT 1 FROM reviews WHERE id = _review AND tutor_id = _t) THEN RAISE EXCEPTION 'not your review'; END IF;
  IF length(trim(coalesce(_reason,''))) < 5 THEN RAISE EXCEPTION 'reason required'; END IF;
  INSERT INTO review_flags(review_id, tutor_id, reason) VALUES (_review, _t, left(_reason, 500))
  ON CONFLICT (review_id) DO NOTHING;
END $$;

CREATE OR REPLACE FUNCTION public.join_waitlist(_tutor uuid, _note text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'sign in'; END IF;
  IF EXISTS (SELECT 1 FROM tutors WHERE id = _tutor AND user_id = auth.uid()) THEN RAISE EXCEPTION 'own profile'; END IF;
  INSERT INTO waitlist_entries(tutor_id, student_id, note) VALUES (_tutor, auth.uid(), left(_note, 300))
  ON CONFLICT (tutor_id, student_id) DO UPDATE SET status = 'waiting', note = excluded.note, notified_at = NULL;
END $$;

CREATE OR REPLACE FUNCTION public.leave_waitlist(_tutor uuid) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public
AS $$ DELETE FROM waitlist_entries WHERE tutor_id = _tutor AND student_id = auth.uid() $$;

CREATE OR REPLACE FUNCTION public.my_waitlist() RETURNS TABLE(id uuid, student_id uuid, full_name text, note text, status text, created_at timestamptz, notified_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT w.id, w.student_id, coalesce(p.full_name, ''), w.note, w.status, w.created_at, w.notified_at
  FROM waitlist_entries w LEFT JOIN profiles p ON p.id = w.student_id
  WHERE w.tutor_id = my_tutor_id() ORDER BY w.created_at
$$;

CREATE OR REPLACE FUNCTION public.notify_waitlist() RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _t uuid := my_tutor_id(); n integer;
BEGIN
  IF _t IS NULL THEN RAISE EXCEPTION 'not a tutor'; END IF;
  UPDATE tutors SET accepting_students = true WHERE id = _t;
  UPDATE waitlist_entries SET status = 'notified', notified_at = now() WHERE tutor_id = _t AND status = 'waiting';
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

REVOKE EXECUTE ON FUNCTION public.update_my_profile(jsonb), public.set_my_price(integer), public.pin_review(uuid), public.flag_review(uuid,text), public.join_waitlist(uuid,text), public.leave_waitlist(uuid), public.my_waitlist(), public.notify_waitlist(), public.my_tutor_id() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.update_my_profile(jsonb), public.set_my_price(integer), public.pin_review(uuid), public.flag_review(uuid,text), public.join_waitlist(uuid,text), public.leave_waitlist(uuid), public.my_waitlist(), public.notify_waitlist(), public.my_tutor_id() TO authenticated;