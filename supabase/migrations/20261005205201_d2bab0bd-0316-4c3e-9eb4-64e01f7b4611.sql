CREATE TABLE public.tutor_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name_ka text NOT NULL,
  name_en text NOT NULL,
  category tutor_category NOT NULL,
  headline text NOT NULL,
  bio text NOT NULL,
  credential text NOT NULL DEFAULT '',
  languages text[] NOT NULL DEFAULT '{}',
  price_gel integer NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  admin_note text,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.tutor_applications TO authenticated;
GRANT ALL ON public.tutor_applications TO service_role;
ALTER TABLE public.tutor_applications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own or admin read apps" ON public.tutor_applications FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'));
CREATE POLICY "Apply once pending" ON public.tutor_applications FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND status = 'pending' AND admin_note IS NULL AND reviewed_at IS NULL
    AND price_gel BETWEEN 10 AND 500 AND length(bio) <= 2000 AND length(headline) <= 140);
CREATE UNIQUE INDEX tutor_apps_one_pending ON public.tutor_applications(user_id) WHERE status = 'pending';
CREATE TRIGGER tutor_apps_updated BEFORE UPDATE ON public.tutor_applications FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Tutors no longer update their row directly (could change rating/verified)
DROP POLICY IF EXISTS "Tutor edits own" ON public.tutors;

CREATE OR REPLACE FUNCTION public.review_application(_app uuid, _approve boolean, _note text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE a public.tutor_applications%ROWTYPE; tid uuid; keys text[] := ARRAY['nino','levan','ana','davit','tamar','saba','mariam','armen','elene'];
BEGIN
  IF NOT has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'not_allowed'; END IF;
  SELECT * INTO a FROM public.tutor_applications WHERE id = _app AND status = 'pending' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  UPDATE public.tutor_applications SET status = CASE WHEN _approve THEN 'approved' ELSE 'rejected' END,
    admin_note = left(_note, 500), reviewed_at = now() WHERE id = _app;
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
END $$;

CREATE OR REPLACE FUNCTION public.update_my_tutor(_headline text, _bio text, _price int, _status text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF _price < 10 OR _price > 500 THEN RAISE EXCEPTION 'bad_price'; END IF;
  IF _status NOT IN ('live','paused') THEN RAISE EXCEPTION 'bad_status'; END IF;
  UPDATE public.tutors SET headline_ka = left(_headline,140), headline_en = left(_headline,140),
    bio_ka = left(_bio,2000), bio_en = left(_bio,2000), price_gel = _price, status = _status
   WHERE user_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'not_allowed'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.set_my_availability(_rules jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE tid uuid; r jsonb;
BEGIN
  SELECT id INTO tid FROM public.tutors WHERE user_id = auth.uid();
  IF tid IS NULL THEN RAISE EXCEPTION 'not_allowed'; END IF;
  IF jsonb_array_length(_rules) > 50 THEN RAISE EXCEPTION 'too_many'; END IF;
  DELETE FROM public.availability_rules WHERE tutor_id = tid;
  FOR r IN SELECT * FROM jsonb_array_elements(_rules) LOOP
    IF (r->>'weekday')::int NOT BETWEEN 0 AND 6 OR (r->>'start')::time >= (r->>'end')::time THEN RAISE EXCEPTION 'bad_rule'; END IF;
    INSERT INTO public.availability_rules (tutor_id, weekday, start_time, end_time)
    VALUES (tid, (r->>'weekday')::int, (r->>'start')::time, (r->>'end')::time);
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.reply_to_review(_review uuid, _reply text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  UPDATE public.reviews r SET tutor_reply_ka = left(_reply,1000), tutor_reply_en = left(_reply,1000), replied_at = now()
   FROM public.tutors t WHERE r.id = _review AND t.id = r.tutor_id AND t.user_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'not_allowed'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.resolve_dispute(_booking uuid, _refund boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'not_allowed'; END IF;
  UPDATE public.bookings SET status = CASE WHEN _refund THEN 'cancelled'::booking_status ELSE 'completed'::booking_status END,
    cancelled_by = CASE WHEN _refund THEN 'admin' ELSE cancelled_by END,
    refund_gel = CASE WHEN _refund THEN price_gel ELSE refund_gel END
   WHERE id = _booking AND status = 'disputed';
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  UPDATE public.payments SET status = CASE WHEN _refund THEN 'refunded'::payment_status ELSE 'released'::payment_status END,
    released_at = CASE WHEN _refund THEN NULL ELSE now() END WHERE booking_id = _booking;
END $$;

REVOKE EXECUTE ON FUNCTION public.review_application(uuid,boolean,text), public.update_my_tutor(text,text,int,text),
  public.set_my_availability(jsonb), public.reply_to_review(uuid,text), public.resolve_dispute(uuid,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_application(uuid,boolean,text), public.update_my_tutor(text,text,int,text),
  public.set_my_availability(jsonb), public.reply_to_review(uuid,text), public.resolve_dispute(uuid,boolean) TO authenticated;