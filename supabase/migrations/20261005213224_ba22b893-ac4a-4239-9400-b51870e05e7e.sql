CREATE TABLE public.package_tiers (
  tier text PRIMARY KEY,
  lessons int NOT NULL,
  per_week int NOT NULL,
  validity_days int NOT NULL,
  default_discount int NOT NULL,
  min_discount int NOT NULL DEFAULT 0,
  max_discount int NOT NULL DEFAULT 20,
  best_value boolean NOT NULL DEFAULT false,
  sort_order int NOT NULL DEFAULT 0
);
GRANT SELECT ON public.package_tiers TO anon, authenticated;
GRANT ALL ON public.package_tiers TO service_role;
ALTER TABLE public.package_tiers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tiers public" ON public.package_tiers FOR SELECT TO anon, authenticated USING (true);
INSERT INTO public.package_tiers VALUES
 ('starter',4,1,35,5,0,20,false,1),('steady',8,2,42,10,0,20,false,2),('monthly',12,3,42,15,0,20,true,3);

CREATE TABLE public.tutor_package_offers (
  tutor_id uuid NOT NULL REFERENCES public.tutors(id) ON DELETE CASCADE,
  tier text NOT NULL REFERENCES public.package_tiers(tier),
  discount_pct int NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  PRIMARY KEY (tutor_id, tier)
);
GRANT SELECT ON public.tutor_package_offers TO anon, authenticated;
GRANT ALL ON public.tutor_package_offers TO service_role;
ALTER TABLE public.tutor_package_offers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Offers public" ON public.tutor_package_offers FOR SELECT TO anon, authenticated USING (true);

ALTER TABLE public.tutors ADD COLUMN max_package_students int, ADD COLUMN packages_paused boolean NOT NULL DEFAULT false;

CREATE TABLE public.package_purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL,
  tutor_id uuid NOT NULL REFERENCES public.tutors(id),
  tier text NOT NULL REFERENCES public.package_tiers(tier),
  lessons_total int NOT NULL,
  lessons_used int NOT NULL DEFAULT 0,
  single_price_gel int NOT NULL,
  discount_pct int NOT NULL,
  total_tetri int NOT NULL,
  refunded_tetri int NOT NULL DEFAULT 0,
  valid_until timestamptz NOT NULL,
  grace_used boolean NOT NULL DEFAULT false,
  extension_used boolean NOT NULL DEFAULT false,
  tutor_cancels int NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'active',
  expired_released_at timestamptz,
  provider text NOT NULL DEFAULT 'test',
  provider_ref text,
  goal text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.package_purchases TO authenticated;
GRANT ALL ON public.package_purchases TO service_role;
ALTER TABLE public.package_purchases ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER package_purchases_updated BEFORE UPDATE ON public.package_purchases FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE POLICY "Package parties read" ON public.package_purchases FOR SELECT TO authenticated USING (
  auth.uid() = student_id
  OR EXISTS (SELECT 1 FROM public.tutors t WHERE t.id = tutor_id AND t.user_id = auth.uid())
  OR public.has_role(auth.uid(),'admin'));

ALTER TABLE public.bookings ADD COLUMN package_purchase_id uuid REFERENCES public.package_purchases(id), ADD COLUMN alloc_tetri int;
ALTER TABLE public.payments ADD COLUMN package_purchase_id uuid REFERENCES public.package_purchases(id), ADD COLUMN amount_tetri int;

INSERT INTO public.tutor_package_offers (tutor_id, tier, discount_pct)
SELECT t.id, p.tier, p.default_discount FROM public.tutors t CROSS JOIN public.package_tiers p
WHERE NOT (t.slug LIKE 'armen%' AND p.tier = 'monthly')
  AND NOT (t.slug LIKE 'davit%' AND p.tier <> 'monthly');

-- slot validity shared check
CREATE OR REPLACE FUNCTION public._assert_slot(_tutor uuid, _starts timestamptz)
RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE local_ts timestamp; local_min int;
BEGIN
  IF _starts < now() + interval '1 hour' OR _starts > now() + interval '90 days' THEN RAISE EXCEPTION 'slot_out_of_range'; END IF;
  local_ts := _starts AT TIME ZONE 'Asia/Tbilisi';
  local_min := extract(hour FROM local_ts)::int * 60 + extract(minute FROM local_ts)::int;
  IF local_min % 30 <> 0 OR extract(second FROM local_ts) <> 0 THEN RAISE EXCEPTION 'slot_invalid'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.availability_rules r
    WHERE r.tutor_id = _tutor AND r.weekday = extract(dow FROM local_ts)::int
      AND local_ts::time >= r.start_time AND (local_ts + interval '50 minutes')::time <= r.end_time)
  THEN RAISE EXCEPTION 'slot_invalid'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.buy_package_test(_tutor uuid, _tier text, _goal text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); t public.tutors%ROWTYPE; o public.tutor_package_offers%ROWTYPE;
  pt public.package_tiers%ROWTYPE; total int; pid uuid; active_cnt int;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'not_signed_in'; END IF;
  SELECT * INTO t FROM public.tutors WHERE id = _tutor AND status = 'live';
  IF NOT FOUND THEN RAISE EXCEPTION 'tutor_unavailable'; END IF;
  IF t.user_id = uid THEN RAISE EXCEPTION 'own_profile'; END IF;
  IF t.packages_paused THEN RAISE EXCEPTION 'packages_paused'; END IF;
  SELECT * INTO o FROM public.tutor_package_offers WHERE tutor_id = _tutor AND tier = _tier AND enabled;
  IF NOT FOUND THEN RAISE EXCEPTION 'package_unavailable'; END IF;
  SELECT * INTO pt FROM public.package_tiers WHERE tier = _tier;
  IF EXISTS (SELECT 1 FROM public.package_purchases WHERE student_id = uid AND tutor_id = _tutor
             AND status = 'active' AND valid_until > now() AND lessons_total - lessons_used > 1) THEN
    RAISE EXCEPTION 'package_active'; END IF;
  IF t.max_package_students IS NOT NULL THEN
    SELECT count(DISTINCT student_id) INTO active_cnt FROM public.package_purchases
     WHERE tutor_id = _tutor AND status = 'active' AND valid_until > now() AND student_id <> uid;
    IF active_cnt >= t.max_package_students THEN RAISE EXCEPTION 'packages_full'; END IF;
  END IF;
  total := pt.lessons * t.price_gel * (100 - o.discount_pct); -- tetri, exact
  INSERT INTO public.package_purchases (student_id, tutor_id, tier, lessons_total, single_price_gel, discount_pct, total_tetri, valid_until, provider_ref, goal)
  VALUES (uid, _tutor, _tier, pt.lessons, t.price_gel, o.discount_pct, total,
    (((now() AT TIME ZONE 'Asia/Tbilisi')::date + pt.validity_days + 1)::timestamp - interval '1 second') AT TIME ZONE 'Asia/Tbilisi',
    'test_' || replace(gen_random_uuid()::text,'-',''), left(_goal,500))
  RETURNING id INTO pid;
  RETURN pid;
END $$;

CREATE OR REPLACE FUNCTION public.book_from_package(_pkg uuid, _starts timestamptz)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.package_purchases%ROWTYPE; alloc int; bid uuid; payout numeric; comm numeric;
BEGIN
  SELECT * INTO p FROM public.package_purchases WHERE id = _pkg AND student_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  IF p.status <> 'active' OR p.valid_until <= now() THEN RAISE EXCEPTION 'package_ended'; END IF;
  IF p.lessons_used >= p.lessons_total THEN RAISE EXCEPTION 'no_lessons_left'; END IF;
  IF _starts + interval '50 minutes' > p.valid_until THEN RAISE EXCEPTION 'after_validity'; END IF;
  PERFORM public._assert_slot(p.tutor_id, _starts);
  alloc := p.total_tetri / p.lessons_total;
  IF p.lessons_used + 1 = p.lessons_total THEN alloc := p.total_tetri - alloc * (p.lessons_total - 1); END IF;
  comm := round(alloc * 0.15) / 100.0;
  payout := alloc / 100.0 - comm;
  BEGIN
    INSERT INTO public.bookings (student_id, tutor_id, starts_at, ends_at, is_trial, status, price_gel, goal, package_purchase_id, alloc_tetri)
    VALUES (p.student_id, p.tutor_id, _starts, _starts + interval '50 minutes', false, 'confirmed', round(alloc / 100.0)::int, p.goal, p.id, alloc)
    RETURNING id INTO bid;
  EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION 'slot_taken'; END;
  INSERT INTO public.payments (booking_id, provider, provider_ref, amount_gel, amount_tetri, status, commission_gel, tutor_payout_gel, package_purchase_id)
  VALUES (bid, p.provider, p.provider_ref, round(alloc / 100.0)::int, alloc, 'held', comm, payout, p.id);
  UPDATE public.package_purchases SET lessons_used = lessons_used + 1 WHERE id = p.id;
  RETURN bid;
END $$;

-- weekly pattern: [{"weekday":2,"minute":1140}, ...]
CREATE OR REPLACE FUNCTION public.schedule_package_pattern(_pkg uuid, _pattern jsonb)
RETURNS TABLE (starts_at timestamptz, booking_id uuid) LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.package_purchases%ROWTYPE; d date; e jsonb; ts timestamptz; bid uuid; left_n int;
BEGIN
  SELECT * INTO p FROM public.package_purchases WHERE id = _pkg AND student_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  IF jsonb_array_length(_pattern) > 7 THEN RAISE EXCEPTION 'bad_pattern'; END IF;
  left_n := p.lessons_total - p.lessons_used;
  d := (now() AT TIME ZONE 'Asia/Tbilisi')::date;
  WHILE left_n > 0 AND d <= (p.valid_until AT TIME ZONE 'Asia/Tbilisi')::date LOOP
    FOR e IN SELECT * FROM jsonb_array_elements(_pattern) LOOP
      IF left_n > 0 AND extract(dow FROM d)::int = (e->>'weekday')::int THEN
        ts := (d::timestamp + make_interval(mins => (e->>'minute')::int)) AT TIME ZONE 'Asia/Tbilisi';
        IF ts > now() + interval '1 hour' AND ts + interval '50 minutes' <= p.valid_until THEN
          BEGIN
            bid := public.book_from_package(_pkg, ts);
          EXCEPTION WHEN others THEN bid := NULL; END;
          starts_at := ts; booking_id := bid; left_n := left_n - 1;
          RETURN NEXT;
        END IF;
      END IF;
    END LOOP;
    d := d + 1;
  END LOOP;
END $$;

-- Cancel. Returns: single lessons = refund in GEL. Package lessons: -1 returned, -2 kept via grace, 0 consumed.
CREATE OR REPLACE FUNCTION public.cancel_booking(_booking uuid, _reason text DEFAULT NULL)
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE b public.bookings%ROWTYPE; who text; refund int; p public.package_purchases%ROWTYPE; code int;
BEGIN
  SELECT * INTO b FROM public.bookings WHERE id = _booking FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  IF b.student_id = auth.uid() THEN who := 'student';
  ELSIF EXISTS (SELECT 1 FROM public.tutors WHERE id = b.tutor_id AND user_id = auth.uid()) THEN who := 'tutor';
  ELSE RAISE EXCEPTION 'not_found'; END IF;
  IF b.package_purchase_id IS NOT NULL THEN
    IF b.status <> 'confirmed' OR b.starts_at <= now() THEN RAISE EXCEPTION 'not_cancellable'; END IF;
    SELECT * INTO p FROM public.package_purchases WHERE id = b.package_purchase_id FOR UPDATE;
    IF who = 'tutor' THEN code := -1;
    ELSIF b.starts_at - now() >= interval '12 hours' THEN code := -1;
    ELSIF NOT p.grace_used THEN code := -2;
    ELSE code := 0; END IF;
    UPDATE public.bookings SET status = 'cancelled', cancelled_by = who, cancel_reason = left(_reason,300),
      refund_gel = CASE WHEN code = 0 THEN 0 ELSE b.price_gel END WHERE id = b.id;
    IF code = 0 THEN
      UPDATE public.payments SET status = 'released', released_at = now() WHERE booking_id = b.id;
    ELSE
      DELETE FROM public.payments WHERE booking_id = b.id;
      UPDATE public.package_purchases SET lessons_used = lessons_used - 1,
        grace_used = grace_used OR code = -2,
        tutor_cancels = tutor_cancels + CASE WHEN who = 'tutor' THEN 1 ELSE 0 END,
        valid_until = valid_until + CASE WHEN who = 'tutor' THEN interval '7 days' ELSE interval '0' END
      WHERE id = p.id;
    END IF;
    RETURN code;
  END IF;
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

-- Not a fit after the first package lesson: refund everything not yet taken
CREATE OR REPLACE FUNCTION public.package_not_a_fit(_pkg uuid)
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.package_purchases%ROWTYPE; kept int; done_n int;
BEGIN
  SELECT * INTO p FROM public.package_purchases WHERE id = _pkg AND student_id = auth.uid() FOR UPDATE;
  IF NOT FOUND OR p.status <> 'active' THEN RAISE EXCEPTION 'not_allowed'; END IF;
  SELECT count(*) INTO done_n FROM public.bookings WHERE package_purchase_id = p.id AND status IN ('completed','disputed','confirmed') AND ends_at <= now();
  IF done_n <> 1 THEN RAISE EXCEPTION 'not_allowed'; END IF;
  UPDATE public.bookings SET status = 'cancelled', cancelled_by = 'student', cancel_reason = 'not_a_fit', refund_gel = price_gel
   WHERE package_purchase_id = p.id AND status = 'confirmed' AND starts_at > now();
  DELETE FROM public.payments pm USING public.bookings b WHERE pm.booking_id = b.id AND b.package_purchase_id = p.id AND b.status = 'cancelled' AND b.cancel_reason = 'not_a_fit';
  SELECT coalesce(sum(amount_tetri),0) INTO kept FROM public.payments WHERE package_purchase_id = p.id;
  UPDATE public.package_purchases SET status = 'refunded', refunded_tetri = total_tetri - kept WHERE id = p.id;
  RETURN total_tetri - kept FROM public.package_purchases WHERE id = p.id;
END $$;

CREATE OR REPLACE FUNCTION public.request_extension(_pkg uuid)
RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v timestamptz;
BEGIN
  UPDATE public.package_purchases SET valid_until = valid_until + interval '14 days', extension_used = true,
    status = 'active'
   WHERE id = _pkg AND student_id = auth.uid() AND NOT extension_used AND status IN ('active','expired')
     AND expired_released_at IS NULL AND lessons_used < lessons_total
  RETURNING valid_until INTO v;
  IF v IS NULL THEN RAISE EXCEPTION 'already_used'; END IF;
  RETURN v;
END $$;

CREATE OR REPLACE FUNCTION public.set_my_package_offers(_offers jsonb, _max int, _paused boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE tid uuid; e jsonb; pt public.package_tiers%ROWTYPE; d int;
BEGIN
  SELECT id INTO tid FROM public.tutors WHERE user_id = auth.uid();
  IF tid IS NULL THEN RAISE EXCEPTION 'not_a_tutor'; END IF;
  IF _max IS NOT NULL AND (_max < 1 OR _max > 500) THEN RAISE EXCEPTION 'bad_value'; END IF;
  UPDATE public.tutors SET max_package_students = _max, packages_paused = coalesce(_paused,false) WHERE id = tid;
  FOR e IN SELECT * FROM jsonb_array_elements(_offers) LOOP
    SELECT * INTO pt FROM public.package_tiers WHERE tier = e->>'tier';
    IF NOT FOUND THEN RAISE EXCEPTION 'bad_tier'; END IF;
    d := (e->>'discount')::int;
    IF d < pt.min_discount OR d > pt.max_discount THEN RAISE EXCEPTION 'bad_discount'; END IF;
    INSERT INTO public.tutor_package_offers (tutor_id, tier, discount_pct, enabled)
    VALUES (tid, pt.tier, d, coalesce((e->>'enabled')::boolean, false))
    ON CONFLICT (tutor_id, tier) DO UPDATE SET discount_pct = EXCLUDED.discount_pct, enabled = EXCLUDED.enabled;
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.release_escrow()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.bookings SET status = 'expired' WHERE status = 'pending_payment' AND hold_expires_at < now();
  UPDATE public.bookings SET status = 'completed' WHERE status = 'confirmed' AND ends_at <= now();
  UPDATE public.payments p SET status = 'released', released_at = now()
    FROM public.bookings b
   WHERE p.booking_id = b.id AND p.status = 'held' AND b.status = 'completed' AND b.ends_at <= now() - interval '24 hours';
  UPDATE public.package_purchases SET status = 'expired' WHERE status = 'active' AND valid_until <= now();
  -- unused lessons' money goes to the tutor 7 days after expiry
  UPDATE public.package_purchases SET expired_released_at = now()
   WHERE status = 'expired' AND expired_released_at IS NULL AND valid_until <= now() - interval '7 days';
END $$;

REVOKE EXECUTE ON FUNCTION public._assert_slot(uuid,timestamptz), public.buy_package_test(uuid,text,text), public.book_from_package(uuid,timestamptz),
  public.schedule_package_pattern(uuid,jsonb), public.package_not_a_fit(uuid), public.request_extension(uuid),
  public.set_my_package_offers(jsonb,int,boolean), public.cancel_booking(uuid,text), public.release_escrow() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public._assert_slot(uuid,timestamptz), public.release_escrow() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.buy_package_test(uuid,text,text), public.book_from_package(uuid,timestamptz),
  public.schedule_package_pattern(uuid,jsonb), public.package_not_a_fit(uuid), public.request_extension(uuid),
  public.set_my_package_offers(jsonb,int,boolean), public.cancel_booking(uuid,text) TO authenticated;