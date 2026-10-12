DO $$
DECLARE r record; _new text;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('ai_usage','stats:view'),('bookings','bookings:view'),('credits','payments:view'),
    ('newsletter_subscribers','users:view_pii'),('package_purchases','packages:adjust'),
    ('payments','payments:view'),('profiles','users:view_pii'),('quiz_responses','stats:view'),
    ('review_flags','reviews:moderate'),('reviews','reviews:moderate'),('support_tickets','tickets:handle'),
    ('tutor_applications','applications:review'),('tutor_payout_settings','payments:view'),
    ('user_roles','roles:manage')) v(t,p)
  LOOP
    FOR _new IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename=r.t AND cmd='SELECT' AND qual ILIKE '%has_role(auth.uid(), ''admin''%' LOOP
      PERFORM 1;
      EXECUTE format('ALTER POLICY %I ON public.%I USING (%s)', _new, r.t,
        replace((SELECT qual FROM pg_policies WHERE schemaname='public' AND tablename=r.t AND policyname=_new),
          'has_role(auth.uid(), ''admin''::app_role)', format('has_permission(auth.uid(), %L)', r.p)));
    END LOOP;
  END LOOP;
END $$;

-- package buyers also visible to booking staff
ALTER POLICY "Package parties read" ON public.package_purchases USING ((auth.uid() = student_id) OR (EXISTS (SELECT 1 FROM tutors t WHERE t.id = package_purchases.tutor_id AND t.user_id = auth.uid())) OR has_permission(auth.uid(),'packages:adjust') OR has_permission(auth.uid(),'bookings:view'));
-- staff no longer read private messages directly
ALTER POLICY "Thread parties read" ON public.messages USING ((student_id = auth.uid()) OR (EXISTS (SELECT 1 FROM tutors t WHERE t.id = messages.tutor_id AND t.user_id = auth.uid())));
ALTER POLICY "Live tutors public auth" ON public.tutors USING ((status = ANY (ARRAY['live','paused'])) OR (auth.uid() = user_id) OR is_staff(auth.uid()));

CREATE OR REPLACE FUNCTION public.admin_stats()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT has_permission(auth.uid(),'stats:view') THEN RAISE EXCEPTION 'not_allowed'; END IF;
  RETURN jsonb_build_object(
    'bookings', (SELECT count(*) FROM bookings),
    'volume', (SELECT coalesce(sum(amount_gel),0) FROM payments WHERE status <> 'refunded'),
    'commission', (SELECT coalesce(sum(commission_gel),0) FROM payments WHERE status = 'released'));
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_stats FROM anon, public;
GRANT EXECUTE ON FUNCTION public.admin_stats TO authenticated;