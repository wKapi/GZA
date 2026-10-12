CREATE UNIQUE INDEX IF NOT EXISTS reviews_booking_unique ON public.reviews(booking_id) WHERE booking_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.submit_review(_booking uuid, _rating int, _body text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE b public.bookings%ROWTYPE; nm text; n int; rid uuid;
BEGIN
  IF _rating < 1 OR _rating > 5 THEN RAISE EXCEPTION 'bad_rating'; END IF;
  SELECT * INTO b FROM public.bookings WHERE id = _booking AND student_id = auth.uid()
    AND status = 'completed' AND ends_at <= now();
  IF NOT FOUND THEN RAISE EXCEPTION 'not_allowed'; END IF;
  IF EXISTS (SELECT 1 FROM public.reviews WHERE booking_id = _booking) THEN RAISE EXCEPTION 'already_reviewed'; END IF;
  SELECT split_part(coalesce(nullif(full_name,''),'Student'),' ',1) INTO nm FROM public.profiles WHERE id = auth.uid();
  SELECT count(*) INTO n FROM public.bookings WHERE student_id = auth.uid() AND tutor_id = b.tutor_id AND status = 'completed';
  INSERT INTO public.reviews (booking_id, student_id, tutor_id, rating, body_ka, body_en, author_ka, author_en, lessons_with_tutor)
  VALUES (_booking, auth.uid(), b.tutor_id, _rating, left(_body,1000), left(_body,1000), coalesce(nm,'Student'), coalesce(nm,'Student'), greatest(n,1))
  RETURNING id INTO rid;
  UPDATE public.tutors t SET rating_avg = s.a, rating_count = s.c
    FROM (SELECT round(avg(rating)::numeric,2) a, count(*)::int c FROM public.reviews WHERE tutor_id = b.tutor_id) s
   WHERE t.id = b.tutor_id;
  RETURN rid;
END $$;

CREATE OR REPLACE FUNCTION public.my_reviewed_bookings()
RETURNS TABLE(booking_id uuid) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT booking_id FROM public.reviews WHERE student_id = auth.uid() AND booking_id IS NOT NULL
$$;

REVOKE EXECUTE ON FUNCTION public.submit_review(uuid,int,text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.my_reviewed_bookings() FROM anon;