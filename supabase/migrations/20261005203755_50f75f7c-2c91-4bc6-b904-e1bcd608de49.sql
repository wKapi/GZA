CREATE TYPE public.booking_status AS ENUM ('pending_payment','confirmed','cancelled','completed','disputed','expired');
CREATE TYPE public.payment_status AS ENUM ('held','released','refunded','disputed');

CREATE TABLE public.credits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL,
  reason text NOT NULL DEFAULT 'trial_guarantee',
  used_booking_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.credits TO authenticated;
GRANT ALL ON public.credits TO service_role;
ALTER TABLE public.credits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own credits" ON public.credits FOR SELECT TO authenticated USING (auth.uid() = student_id OR public.has_role(auth.uid(),'admin'));

CREATE TABLE public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL,
  tutor_id uuid NOT NULL REFERENCES public.tutors(id) ON DELETE RESTRICT,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  duration_min int NOT NULL DEFAULT 50,
  is_trial boolean NOT NULL DEFAULT true,
  status public.booking_status NOT NULL DEFAULT 'pending_payment',
  price_gel int NOT NULL,
  credit_id uuid REFERENCES public.credits(id),
  hold_expires_at timestamptz,
  goal text CHECK (length(goal) <= 500),
  cancelled_by text CHECK (cancelled_by IN ('student','tutor','admin')),
  cancel_reason text CHECK (length(cancel_reason) <= 300),
  refund_gel int,
  student_confirmed_at timestamptz,
  not_a_fit boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX bookings_tutor_slot_active ON public.bookings (tutor_id, starts_at)
  WHERE status IN ('pending_payment','confirmed','completed','disputed');
CREATE INDEX bookings_student ON public.bookings (student_id, starts_at);
GRANT SELECT ON public.bookings TO authenticated;
GRANT ALL ON public.bookings TO service_role;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER bookings_updated BEFORE UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE POLICY "Booking parties read" ON public.bookings FOR SELECT TO authenticated USING (
  auth.uid() = student_id
  OR EXISTS (SELECT 1 FROM public.tutors t WHERE t.id = tutor_id AND t.user_id = auth.uid())
  OR public.has_role(auth.uid(),'admin'));

CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL UNIQUE REFERENCES public.bookings(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'test',
  provider_ref text,
  amount_gel int NOT NULL,
  status public.payment_status NOT NULL DEFAULT 'held',
  commission_gel numeric(10,2) NOT NULL,
  tutor_payout_gel numeric(10,2) NOT NULL,
  released_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER payments_updated BEFORE UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE POLICY "Payment parties read" ON public.payments FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.bookings b LEFT JOIN public.tutors t ON t.id = b.tutor_id
          WHERE b.id = booking_id AND (b.student_id = auth.uid() OR t.user_id = auth.uid()))
  OR public.has_role(auth.uid(),'admin'));

-- Taken slots (no student info)
CREATE OR REPLACE FUNCTION public.tutor_busy(_tutor uuid)
RETURNS TABLE (starts_at timestamptz) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT b.starts_at FROM public.bookings b
  WHERE b.tutor_id = _tutor AND b.starts_at > now() - interval '1 day'
    AND (b.status IN ('confirmed','completed','disputed')
         OR (b.status = 'pending_payment' AND b.hold_expires_at > now()))
$$;
GRANT EXECUTE ON FUNCTION public.tutor_busy(uuid) TO anon, authenticated;

-- Book a slot: validates against weekly hours (Asia/Tbilisi), creates a 10-minute hold
CREATE OR REPLACE FUNCTION public.book_slot(_tutor uuid, _starts timestamptz, _goal text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  t public.tutors%ROWTYPE;
  local_ts timestamp;
  local_min int;
  ok boolean;
  first_trial boolean;
  cr uuid;
  bid uuid;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'not_signed_in'; END IF;
  SELECT * INTO t FROM public.tutors WHERE id = _tutor AND status = 'live';
  IF NOT FOUND THEN RAISE EXCEPTION 'tutor_unavailable'; END IF;
  IF t.user_id = uid THEN RAISE EXCEPTION 'own_profile'; END IF;
  IF _starts < now() + interval '1 hour' OR _starts > now() + interval '60 days' THEN RAISE EXCEPTION 'slot_out_of_range'; END IF;
  local_ts := _starts AT TIME ZONE 'Asia/Tbilisi';
  local_min := extract(hour FROM local_ts)::int * 60 + extract(minute FROM local_ts)::int;
  IF local_min % 30 <> 0 OR extract(second FROM local_ts) <> 0 THEN RAISE EXCEPTION 'slot_invalid'; END IF;
  SELECT EXISTS (
    SELECT 1 FROM public.availability_rules r
    WHERE r.tutor_id = _tutor AND r.weekday = extract(dow FROM local_ts)::int
      AND local_ts::time >= r.start_time AND (local_ts + interval '50 minutes')::time <= r.end_time
  ) INTO ok;
  IF NOT ok THEN RAISE EXCEPTION 'slot_invalid'; END IF;

  UPDATE public.bookings SET status = 'expired'
   WHERE status = 'pending_payment' AND hold_expires_at < now();
  -- one open hold per student
  UPDATE public.bookings SET status = 'expired'
   WHERE student_id = uid AND status = 'pending_payment';

  first_trial := NOT EXISTS (SELECT 1 FROM public.bookings WHERE student_id = uid AND tutor_id = _tutor AND status IN ('confirmed','completed','disputed'));
  SELECT id INTO cr FROM public.credits WHERE student_id = uid AND used_booking_id IS NULL ORDER BY created_at LIMIT 1;
  IF NOT first_trial THEN cr := NULL; END IF;

  BEGIN
    INSERT INTO public.bookings (student_id, tutor_id, starts_at, ends_at, is_trial, price_gel, credit_id, hold_expires_at, goal)
    VALUES (uid, _tutor, _starts, _starts + interval '50 minutes', first_trial,
            CASE WHEN cr IS NOT NULL THEN 0 ELSE t.price_gel END, cr, now() + interval '10 minutes', left(_goal, 500))
    RETURNING id INTO bid;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'slot_taken';
  END;
  RETURN bid;
END $$;

-- Test payment: captures and holds funds (adapter: provider = 'test')
CREATE OR REPLACE FUNCTION public.pay_booking_test(_booking uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE b public.bookings%ROWTYPE; t public.tutors%ROWTYPE; payout numeric;
BEGIN
  SELECT * INTO b FROM public.bookings WHERE id = _booking AND student_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  IF b.status <> 'pending_payment' THEN RAISE EXCEPTION 'not_payable'; END IF;
  IF b.hold_expires_at < now() THEN
    UPDATE public.bookings SET status = 'expired' WHERE id = b.id;
    RAISE EXCEPTION 'hold_expired';
  END IF;
  SELECT * INTO t FROM public.tutors WHERE id = b.tutor_id;
  -- with a guarantee credit, Gza absorbs the tutor payout
  payout := round(t.price_gel * 0.85, 2);
  INSERT INTO public.payments (booking_id, provider, provider_ref, amount_gel, status, commission_gel, tutor_payout_gel)
  VALUES (b.id, 'test', 'test_' || replace(gen_random_uuid()::text, '-', ''), b.price_gel, 'held', b.price_gel - payout, payout);
  UPDATE public.bookings SET status = 'confirmed', hold_expires_at = NULL WHERE id = b.id;
  IF b.credit_id IS NOT NULL THEN UPDATE public.credits SET used_booking_id = b.id WHERE id = b.credit_id; END IF;
END $$;

-- Cancel: student free up to 12 h before, otherwise forfeits; tutor always full refund
CREATE OR REPLACE FUNCTION public.cancel_booking(_booking uuid, _reason text DEFAULT NULL)
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE b public.bookings%ROWTYPE; who text; refund int;
BEGIN
  SELECT * INTO b FROM public.bookings WHERE id = _booking FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  IF b.student_id = auth.uid() THEN who := 'student';
  ELSIF EXISTS (SELECT 1 FROM public.tutors WHERE id = b.tutor_id AND user_id = auth.uid()) THEN who := 'tutor';
  ELSE RAISE EXCEPTION 'not_found'; END IF;
  IF b.status = 'pending_payment' THEN
    UPDATE public.bookings SET status = 'cancelled', cancelled_by = who, cancel_reason = left(_reason,300), refund_gel = 0 WHERE id = b.id;
    RETURN 0;
  END IF;
  IF b.status <> 'confirmed' OR b.starts_at <= now() THEN RAISE EXCEPTION 'not_cancellable'; END IF;
  refund := CASE WHEN who = 'tutor' OR b.starts_at - now() >= interval '12 hours' THEN b.price_gel ELSE 0 END;
  UPDATE public.bookings SET status = 'cancelled', cancelled_by = who, cancel_reason = left(_reason,300), refund_gel = refund WHERE id = b.id;
  IF refund > 0 THEN
    UPDATE public.payments SET status = 'refunded' WHERE booking_id = b.id;
    IF b.credit_id IS NOT NULL THEN UPDATE public.credits SET used_booking_id = NULL WHERE id = b.credit_id; END IF;
  ELSE
    UPDATE public.payments SET status = 'released', released_at = now() WHERE booking_id = b.id;
  END IF;
  RETURN refund;
END $$;

-- After the lesson: student confirms it happened (also auto-completed by the hourly job)
CREATE OR REPLACE FUNCTION public.confirm_happened(_booking uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.bookings SET status = 'completed', student_confirmed_at = now()
   WHERE id = _booking AND student_id = auth.uid() AND status = 'confirmed' AND ends_at <= now();
  IF NOT FOUND THEN RAISE EXCEPTION 'not_allowed'; END IF;
END $$;

-- Report a problem within 24 h after the lesson ends: freezes the money
CREATE OR REPLACE FUNCTION public.open_dispute(_booking uuid, _reason text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.bookings SET status = 'disputed', cancel_reason = left(_reason,300)
   WHERE id = _booking AND student_id = auth.uid() AND status IN ('confirmed','completed')
     AND ends_at <= now() AND ends_at > now() - interval '24 hours';
  IF NOT FOUND THEN RAISE EXCEPTION 'not_allowed'; END IF;
  UPDATE public.payments SET status = 'disputed' WHERE booking_id = _booking AND status = 'held';
END $$;

-- First-trial guarantee: next trial is free
CREATE OR REPLACE FUNCTION public.mark_not_a_fit(_booking uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE b public.bookings%ROWTYPE;
BEGIN
  SELECT * INTO b FROM public.bookings WHERE id = _booking AND student_id = auth.uid()
    AND is_trial AND credit_id IS NULL AND NOT not_a_fit AND status IN ('confirmed','completed') AND ends_at <= now();
  IF NOT FOUND THEN RAISE EXCEPTION 'not_allowed'; END IF;
  IF EXISTS (SELECT 1 FROM public.credits WHERE student_id = auth.uid()) THEN RAISE EXCEPTION 'already_used'; END IF;
  UPDATE public.bookings SET not_a_fit = true WHERE id = b.id;
  INSERT INTO public.credits (student_id, reason) VALUES (auth.uid(), 'trial_guarantee');
END $$;

-- Hourly: complete finished lessons, release held money 24 h after the end
CREATE OR REPLACE FUNCTION public.release_escrow()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.bookings SET status = 'expired' WHERE status = 'pending_payment' AND hold_expires_at < now();
  UPDATE public.bookings SET status = 'completed' WHERE status = 'confirmed' AND ends_at <= now();
  UPDATE public.payments p SET status = 'released', released_at = now()
    FROM public.bookings b
   WHERE p.booking_id = b.id AND p.status = 'held' AND b.status = 'completed' AND b.ends_at <= now() - interval '24 hours';
END $$;

REVOKE EXECUTE ON FUNCTION public.book_slot(uuid, timestamptz, text), public.pay_booking_test(uuid), public.cancel_booking(uuid, text),
  public.confirm_happened(uuid), public.open_dispute(uuid, text), public.mark_not_a_fit(uuid), public.release_escrow() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.book_slot(uuid, timestamptz, text), public.pay_booking_test(uuid), public.cancel_booking(uuid, text),
  public.confirm_happened(uuid), public.open_dispute(uuid, text), public.mark_not_a_fit(uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.release_escrow() FROM authenticated;

CREATE EXTENSION IF NOT EXISTS pg_cron;
SELECT cron.schedule('gza-release-escrow', '0 * * * *', $$ SELECT public.release_escrow(); $$);