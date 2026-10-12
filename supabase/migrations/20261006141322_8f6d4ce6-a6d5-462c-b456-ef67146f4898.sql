ALTER TABLE public.tutors
  ADD COLUMN accepting_students boolean NOT NULL DEFAULT true,
  ADD COLUMN min_notice_hours integer NOT NULL DEFAULT 12,
  ADD COLUMN window_days integer NOT NULL DEFAULT 60,
  ADD COLUMN max_per_day integer NOT NULL DEFAULT 8,
  ADD COLUMN buffer_min integer NOT NULL DEFAULT 0,
  ADD COLUMN earnings_goal_gel integer;

ALTER TABLE public.bookings ADD COLUMN summary text, ADD COLUMN summary_at timestamptz;

CREATE TABLE public.time_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tutor_id uuid NOT NULL REFERENCES public.tutors(id) ON DELETE CASCADE,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at AND ends_at - starts_at <= interval '60 days')
);
GRANT SELECT, INSERT, DELETE ON public.time_blocks TO authenticated;
GRANT ALL ON public.time_blocks TO service_role;
ALTER TABLE public.time_blocks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own blocks read" ON public.time_blocks FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.tutors t WHERE t.id = tutor_id AND t.user_id = auth.uid()));
CREATE POLICY "Own blocks add" ON public.time_blocks FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.tutors t WHERE t.id = tutor_id AND t.user_id = auth.uid()) AND length(coalesce(note,'')) <= 200);
CREATE POLICY "Own blocks remove" ON public.time_blocks FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.tutors t WHERE t.id = tutor_id AND t.user_id = auth.uid()));

CREATE TABLE public.student_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tutor_id uuid NOT NULL REFERENCES public.tutors(id) ON DELETE CASCADE,
  student_id uuid NOT NULL,
  body text NOT NULL CHECK (length(body) BETWEEN 1 AND 4000),
  pinned boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_notes TO authenticated;
GRANT ALL ON public.student_notes TO service_role;
ALTER TABLE public.student_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tutor own notes" ON public.student_notes FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.tutors t WHERE t.id = tutor_id AND t.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.tutors t WHERE t.id = tutor_id AND t.user_id = auth.uid())
    AND EXISTS (SELECT 1 FROM public.bookings b WHERE b.tutor_id = student_notes.tutor_id AND b.student_id = student_notes.student_id));
CREATE TRIGGER student_notes_updated BEFORE UPDATE ON public.student_notes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tutor_id uuid NOT NULL REFERENCES public.tutors(id) ON DELETE CASCADE,
  student_id uuid NOT NULL,
  sender_id uuid NOT NULL,
  body text NOT NULL,
  flagged boolean NOT NULL DEFAULT false,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX messages_thread_idx ON public.messages (tutor_id, student_id, created_at);
GRANT SELECT ON public.messages TO authenticated;
GRANT ALL ON public.messages TO service_role;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Thread parties read" ON public.messages FOR SELECT TO authenticated
  USING (student_id = auth.uid() OR EXISTS (SELECT 1 FROM public.tutors t WHERE t.id = tutor_id AND t.user_id = auth.uid()) OR public.has_role(auth.uid(),'admin'));
ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;

-- slot validity incl. tutor rules, blocks, overlap + buffer
CREATE OR REPLACE FUNCTION public._assert_slot(_tutor uuid, _starts timestamptz)
RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE local_ts timestamp; local_min int; t public.tutors%ROWTYPE; n int;
BEGIN
  SELECT * INTO t FROM public.tutors WHERE id = _tutor;
  IF _starts < now() + make_interval(hours => greatest(1, t.min_notice_hours))
     OR _starts > now() + make_interval(days => t.window_days) THEN RAISE EXCEPTION 'slot_out_of_range'; END IF;
  local_ts := _starts AT TIME ZONE 'Asia/Tbilisi';
  local_min := extract(hour FROM local_ts)::int * 60 + extract(minute FROM local_ts)::int;
  IF local_min % 30 <> 0 OR extract(second FROM local_ts) <> 0 THEN RAISE EXCEPTION 'slot_invalid'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.availability_rules r
    WHERE r.tutor_id = _tutor AND r.weekday = extract(dow FROM local_ts)::int
      AND local_ts::time >= r.start_time AND (local_ts + interval '50 minutes')::time <= r.end_time)
  THEN RAISE EXCEPTION 'slot_invalid'; END IF;
  IF EXISTS (SELECT 1 FROM public.time_blocks b WHERE b.tutor_id = _tutor
     AND tstzrange(b.starts_at, b.ends_at) && tstzrange(_starts, _starts + interval '50 minutes')) THEN RAISE EXCEPTION 'slot_taken'; END IF;
  IF EXISTS (SELECT 1 FROM public.bookings b WHERE b.tutor_id = _tutor
     AND (b.status IN ('confirmed','completed','disputed') OR (b.status = 'pending_payment' AND b.hold_expires_at > now()))
     AND tstzrange(b.starts_at - make_interval(mins => t.buffer_min), b.ends_at + make_interval(mins => t.buffer_min))
         && tstzrange(_starts, _starts + interval '50 minutes')) THEN RAISE EXCEPTION 'slot_taken'; END IF;
  SELECT count(*) INTO n FROM public.bookings b WHERE b.tutor_id = _tutor
     AND (b.status IN ('confirmed','completed','disputed') OR (b.status = 'pending_payment' AND b.hold_expires_at > now()))
     AND (b.starts_at AT TIME ZONE 'Asia/Tbilisi')::date = local_ts::date;
  IF n >= t.max_per_day THEN RAISE EXCEPTION 'day_full'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.book_slot(_tutor uuid, _starts timestamptz, _goal text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE uid uuid := auth.uid(); t public.tutors%ROWTYPE; first_trial boolean; cr uuid; bid uuid;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'not_signed_in'; END IF;
  SELECT * INTO t FROM public.tutors WHERE id = _tutor AND status = 'live';
  IF NOT FOUND THEN RAISE EXCEPTION 'tutor_unavailable'; END IF;
  IF t.user_id = uid THEN RAISE EXCEPTION 'own_profile'; END IF;
  first_trial := NOT EXISTS (SELECT 1 FROM public.bookings WHERE student_id = uid AND tutor_id = _tutor AND status IN ('confirmed','completed','disputed'));
  IF NOT t.accepting_students AND first_trial THEN RAISE EXCEPTION 'not_accepting'; END IF;
  UPDATE public.bookings SET status = 'expired' WHERE status = 'pending_payment' AND hold_expires_at < now();
  UPDATE public.bookings SET status = 'expired' WHERE student_id = uid AND status = 'pending_payment';
  PERFORM public._assert_slot(_tutor, _starts);
  SELECT id INTO cr FROM public.credits WHERE student_id = uid AND used_booking_id IS NULL ORDER BY created_at LIMIT 1;
  IF NOT first_trial THEN cr := NULL; END IF;
  BEGIN
    INSERT INTO public.bookings (student_id, tutor_id, starts_at, ends_at, is_trial, price_gel, credit_id, hold_expires_at, goal)
    VALUES (uid, _tutor, _starts, _starts + interval '50 minutes', first_trial,
            CASE WHEN cr IS NOT NULL THEN 0 ELSE t.price_gel END, cr, now() + interval '10 minutes', left(_goal, 500))
    RETURNING id INTO bid;
  EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION 'slot_taken'; END;
  RETURN bid;
END $$;

-- busy slot starts (30-min grid) incl. overlaps and blocks
CREATE OR REPLACE FUNCTION public.tutor_busy(_tutor uuid)
RETURNS TABLE(starts_at timestamptz) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  WITH r AS (
    SELECT b.starts_at s, b.ends_at e FROM public.bookings b
     WHERE b.tutor_id = _tutor AND b.ends_at > now() - interval '1 day'
       AND (b.status IN ('confirmed','completed','disputed') OR (b.status = 'pending_payment' AND b.hold_expires_at > now()))
    UNION ALL
    SELECT tb.starts_at, tb.ends_at FROM public.time_blocks tb WHERE tb.tutor_id = _tutor AND tb.ends_at > now()
  )
  SELECT DISTINCT g FROM r,
    generate_series(
      to_timestamp(floor(extract(epoch FROM r.s - interval '50 minutes') / 1800) * 1800 + 1800),
      r.e - interval '1 second', interval '30 minutes') g
$$;

CREATE OR REPLACE FUNCTION public.update_studio_settings(_accepting boolean, _notice int, _window int, _max_day int, _buffer int, _goal int)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF _notice NOT IN (2,6,12,24,48) OR _window NOT IN (14,30,60,90) OR _max_day NOT BETWEEN 1 AND 12
     OR _buffer NOT IN (0,10,15) OR (_goal IS NOT NULL AND (_goal < 0 OR _goal > 100000)) THEN RAISE EXCEPTION 'bad_value'; END IF;
  UPDATE public.tutors SET accepting_students = _accepting, min_notice_hours = _notice, window_days = _window,
    max_per_day = _max_day, buffer_min = _buffer, earnings_goal_gel = _goal WHERE user_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'not_allowed'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.set_accepting(_on boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  UPDATE public.tutors SET accepting_students = _on WHERE user_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'not_allowed'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.write_summary(_booking uuid, _summary text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  UPDATE public.bookings b SET summary = left(_summary, 4000), summary_at = now()
    FROM public.tutors t WHERE b.id = _booking AND t.id = b.tutor_id AND t.user_id = auth.uid()
     AND b.starts_at <= now() AND b.status IN ('confirmed','completed','disputed');
  IF NOT FOUND THEN RAISE EXCEPTION 'not_allowed'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.send_message(_tutor uuid, _student uuid, _body text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE uid uuid := auth.uid(); is_tutor boolean; flag boolean; b text := btrim(_body);
BEGIN
  IF uid IS NULL OR length(b) = 0 OR length(b) > 4000 THEN RAISE EXCEPTION 'not_allowed'; END IF;
  is_tutor := EXISTS (SELECT 1 FROM public.tutors WHERE id = _tutor AND user_id = uid);
  IF NOT is_tutor AND uid <> _student THEN RAISE EXCEPTION 'not_allowed'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.bookings WHERE tutor_id = _tutor AND student_id = _student
     AND status IN ('pending_payment','confirmed','completed','disputed')) THEN RAISE EXCEPTION 'no_booking'; END IF;
  flag := b ~* '(\+?995|\m5\d{2})[\s-]?\d{2,3}[\s-]?\d{2,3}[\s-]?\d{2,3}' OR b ~* '[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}'
       OR b ~* '(whatsapp|telegram|viber|t\.me|wa\.me|paypal|revolut|bank transfer|ჩარიცხ|გადმორიცხ)';
  INSERT INTO public.messages (tutor_id, student_id, sender_id, body, flagged) VALUES (_tutor, _student, uid, b, flag);
  RETURN flag;
END $$;

CREATE OR REPLACE FUNCTION public.mark_thread_read(_tutor uuid, _student uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO 'public' AS $$
  UPDATE public.messages SET read_at = now()
   WHERE tutor_id = _tutor AND student_id = _student AND read_at IS NULL AND sender_id <> auth.uid()
     AND (student_id = auth.uid() OR EXISTS (SELECT 1 FROM public.tutors t WHERE t.id = _tutor AND t.user_id = auth.uid()));
$$;

-- tutor's students with CRM stats (names only for students with a booking)
CREATE OR REPLACE FUNCTION public.studio_students()
RETURNS TABLE(student_id uuid, full_name text, goal text, lessons_done int, last_lesson timestamptz, next_lesson timestamptz,
  first_lesson timestamptz, earned numeric, has_package boolean, pkg_left int, pkg_until timestamptz, unread int, last_msg timestamptz, rating int)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  WITH me AS (SELECT id FROM public.tutors WHERE user_id = auth.uid()),
  bk AS (SELECT b.* FROM public.bookings b, me WHERE b.tutor_id = me.id AND b.status IN ('pending_payment','confirmed','completed','disputed','cancelled'))
  SELECT s.sid,
    coalesce(nullif(p.full_name,''), 'Student'),
    (SELECT goal FROM bk WHERE bk.student_id = s.sid AND goal IS NOT NULL ORDER BY created_at DESC LIMIT 1),
    (SELECT count(*)::int FROM bk WHERE bk.student_id = s.sid AND status IN ('completed','confirmed') AND ends_at <= now()),
    (SELECT max(starts_at) FROM bk WHERE bk.student_id = s.sid AND status IN ('completed','confirmed','disputed') AND ends_at <= now()),
    (SELECT min(starts_at) FROM bk WHERE bk.student_id = s.sid AND status = 'confirmed' AND starts_at > now()),
    (SELECT min(starts_at) FROM bk WHERE bk.student_id = s.sid AND status IN ('completed','confirmed','disputed')),
    (SELECT coalesce(sum(pm.tutor_payout_gel),0) FROM public.payments pm JOIN bk ON bk.id = pm.booking_id WHERE bk.student_id = s.sid AND pm.status IN ('held','released')),
    EXISTS (SELECT 1 FROM public.package_purchases pp, me WHERE pp.tutor_id = me.id AND pp.student_id = s.sid AND pp.status = 'active'),
    (SELECT pp.lessons_total - pp.lessons_used FROM public.package_purchases pp, me WHERE pp.tutor_id = me.id AND pp.student_id = s.sid AND pp.status = 'active' ORDER BY pp.created_at DESC LIMIT 1),
    (SELECT pp.valid_until FROM public.package_purchases pp, me WHERE pp.tutor_id = me.id AND pp.student_id = s.sid AND pp.status = 'active' ORDER BY pp.created_at DESC LIMIT 1),
    (SELECT count(*)::int FROM public.messages m, me WHERE m.tutor_id = me.id AND m.student_id = s.sid AND m.sender_id = s.sid AND m.read_at IS NULL),
    (SELECT max(m.created_at) FROM public.messages m, me WHERE m.tutor_id = me.id AND m.student_id = s.sid),
    (SELECT r.rating FROM public.reviews r, me WHERE r.tutor_id = me.id AND r.student_id = s.sid ORDER BY r.created_at DESC LIMIT 1)
  FROM (SELECT DISTINCT student_id sid FROM bk WHERE status <> 'cancelled') s
  LEFT JOIN public.profiles p ON p.id = s.sid
$$;

-- student-side: my threads (tutors I've booked)
CREATE OR REPLACE FUNCTION public.my_threads()
RETURNS TABLE(tutor_id uuid, unread int, last_msg timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT t.tid,
    (SELECT count(*)::int FROM public.messages m WHERE m.tutor_id = t.tid AND m.student_id = auth.uid() AND m.sender_id <> auth.uid() AND m.read_at IS NULL),
    (SELECT max(created_at) FROM public.messages m WHERE m.tutor_id = t.tid AND m.student_id = auth.uid())
  FROM (SELECT DISTINCT b.tutor_id tid FROM public.bookings b WHERE b.student_id = auth.uid()
        AND b.status IN ('pending_payment','confirmed','completed','disputed')) t
$$;

REVOKE EXECUTE ON FUNCTION public.update_studio_settings, public.set_accepting, public.write_summary, public.send_message,
  public.mark_thread_read, public.studio_students, public.my_threads FROM anon, public;
GRANT EXECUTE ON FUNCTION public.update_studio_settings, public.set_accepting, public.write_summary, public.send_message,
  public.mark_thread_read, public.studio_students, public.my_threads TO authenticated;