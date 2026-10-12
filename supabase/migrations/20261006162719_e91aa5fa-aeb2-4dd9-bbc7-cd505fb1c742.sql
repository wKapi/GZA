CREATE OR REPLACE FUNCTION public.tutor_is_public(_t uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM tutors WHERE id = _t AND (status IN ('live','paused') OR user_id = auth.uid()))
    OR (auth.uid() IS NOT NULL AND is_staff(auth.uid()))
$$;
GRANT EXECUTE ON FUNCTION public.tutor_is_public(uuid) TO anon, authenticated;

DROP POLICY IF EXISTS "Availability public" ON public.availability_rules;
CREATE POLICY "Availability of public tutors" ON public.availability_rules FOR SELECT USING (public.tutor_is_public(tutor_id));
DROP POLICY IF EXISTS "Reviews public" ON public.reviews;
CREATE POLICY "Reviews of public tutors" ON public.reviews FOR SELECT USING (public.tutor_is_public(tutor_id) OR student_id = auth.uid());
DROP POLICY IF EXISTS "Offers public" ON public.tutor_package_offers;
CREATE POLICY "Offers of public tutors" ON public.tutor_package_offers FOR SELECT USING (public.tutor_is_public(tutor_id));
DROP POLICY IF EXISTS "Tutor subjects public" ON public.tutor_subjects;
CREATE POLICY "Subjects of public tutors" ON public.tutor_subjects FOR SELECT USING (public.tutor_is_public(tutor_id));

INSERT INTO public.permissions(key, description) VALUES ('bookings:cancel','Cancel bookings on behalf of users') ON CONFLICT DO NOTHING;
INSERT INTO public.role_permissions(role, perm) VALUES ('super_admin','bookings:cancel'),('ops_manager','bookings:cancel'),('finance','bookings:cancel') ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.admin_booking_lookup(_q text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE r jsonb;
BEGIN
  IF NOT has_permission(auth.uid(), 'bookings:view') THEN RAISE EXCEPTION 'not_allowed'; END IF;
  SELECT coalesce(jsonb_agg(x ORDER BY x->>'starts_at' DESC), '[]') INTO r FROM (
    SELECT jsonb_build_object('id', b.id, 'starts_at', b.starts_at, 'status', b.status, 'price_gel', b.price_gel,
      'is_trial', b.is_trial, 'package', b.package_purchase_id IS NOT NULL, 'tutor', t.name_en, 'tutor_ka', t.name_ka,
      'student', coalesce(p.full_name, ''), 'pay_status', pm.status, 'paid', coalesce(pm.amount_gel, 0),
      'commission', coalesce(pm.commission_gel, 0), 'payout', coalesce(pm.tutor_payout_gel, 0)) x
    FROM bookings b JOIN tutors t ON t.id = b.tutor_id
    LEFT JOIN profiles p ON p.id = b.student_id
    LEFT JOIN LATERAL (SELECT * FROM payments WHERE booking_id = b.id ORDER BY created_at DESC LIMIT 1) pm ON true
    WHERE _q = '' OR b.id::text ILIKE _q || '%' OR t.name_en ILIKE '%'||_q||'%' OR t.name_ka ILIKE '%'||_q||'%' OR p.full_name ILIKE '%'||_q||'%'
    ORDER BY b.starts_at DESC LIMIT 40) s;
  RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.admin_cancel_booking(_booking uuid, _refund boolean, _reason text) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE b bookings; pm payments; amt integer := 0;
BEGIN
  IF NOT has_permission(auth.uid(), 'bookings:cancel') THEN RAISE EXCEPTION 'not_allowed'; END IF;
  IF coalesce(trim(_reason), '') = '' THEN RAISE EXCEPTION 'reason_required'; END IF;
  SELECT * INTO b FROM bookings WHERE id = _booking FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  IF b.status NOT IN ('pending_payment','confirmed','disputed') THEN RAISE EXCEPTION 'not_cancellable'; END IF;
  SELECT * INTO pm FROM payments WHERE booking_id = b.id ORDER BY created_at DESC LIMIT 1;
  IF _refund AND pm.id IS NOT NULL THEN
    IF pm.status = 'released' THEN RAISE EXCEPTION 'already_paid_out'; END IF;
    IF pm.status IN ('held','disputed') THEN
      UPDATE payments SET status = 'refunded' WHERE id = pm.id; amt := pm.amount_gel;
    END IF;
  END IF;
  IF b.package_purchase_id IS NOT NULL AND _refund THEN
    UPDATE package_purchases SET lessons_used = greatest(0, lessons_used - 1) WHERE id = b.package_purchase_id;
  END IF;
  UPDATE bookings SET status = 'cancelled', cancelled_by = 'admin', cancel_reason = _reason, refund_gel = amt WHERE id = b.id;
  PERFORM audit_write('booking.cancel', b.id::text, _reason, jsonb_build_object('refund', _refund, 'refund_gel', amt, 'before', b.status));
  RETURN amt;
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_booking_lookup(text), public.admin_cancel_booking(uuid, boolean, text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.admin_booking_lookup(text), public.admin_cancel_booking(uuid, boolean, text) TO authenticated;