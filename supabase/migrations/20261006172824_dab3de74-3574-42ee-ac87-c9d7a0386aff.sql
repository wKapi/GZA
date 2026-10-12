DROP FUNCTION public.resolve_dispute(uuid, boolean);
CREATE FUNCTION public.resolve_dispute(_booking uuid, _refund boolean, _reason text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  IF NOT has_permission(auth.uid(), 'payments:refund') THEN RAISE EXCEPTION 'not_allowed'; END IF;
  IF length(trim(coalesce(_reason,''))) < 3 THEN RAISE EXCEPTION 'reason_required'; END IF;
  UPDATE public.bookings SET status = CASE WHEN _refund THEN 'cancelled'::booking_status ELSE 'completed'::booking_status END,
    cancelled_by = CASE WHEN _refund THEN 'admin' ELSE cancelled_by END,
    refund_gel = CASE WHEN _refund THEN price_gel ELSE refund_gel END
   WHERE id = _booking AND status = 'disputed';
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  UPDATE public.payments SET status = CASE WHEN _refund THEN 'refunded'::payment_status ELSE 'released'::payment_status END,
    released_at = CASE WHEN _refund THEN NULL ELSE now() END WHERE booking_id = _booking;
  PERFORM audit_write(CASE WHEN _refund THEN 'dispute.refund' ELSE 'dispute.release' END, _booking::text, left(_reason, 500), '{}');
END $function$;
REVOKE EXECUTE ON FUNCTION public.resolve_dispute FROM anon, public;
GRANT EXECUTE ON FUNCTION public.resolve_dispute TO authenticated;

CREATE TABLE public.studio_nudges (
  tutor_id uuid NOT NULL REFERENCES public.tutors(id) ON DELETE CASCADE,
  student_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('review_ask','package_offer')),
  sent_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tutor_id, student_id, kind)
);
GRANT SELECT, INSERT, UPDATE ON public.studio_nudges TO authenticated;
GRANT ALL ON public.studio_nudges TO service_role;
ALTER TABLE public.studio_nudges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tutor reads own nudges" ON public.studio_nudges FOR SELECT TO authenticated USING (is_my_tutor(tutor_id));
CREATE POLICY "tutor adds own nudges" ON public.studio_nudges FOR INSERT TO authenticated WITH CHECK (is_my_tutor(tutor_id) AND has_booking_with(tutor_id, student_id));
CREATE POLICY "tutor updates own nudges" ON public.studio_nudges FOR UPDATE TO authenticated USING (is_my_tutor(tutor_id)) WITH CHECK (is_my_tutor(tutor_id));