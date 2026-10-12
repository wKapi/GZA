ALTER TABLE public.support_tickets ADD COLUMN csat integer, ADD COLUMN csat_note text, ADD COLUMN appealed_at timestamptz;
ALTER TABLE public.reviews ADD COLUMN removed_at timestamptz, ADD COLUMN removed_reason text;

DROP POLICY "Reviews of public tutors" ON public.reviews;
CREATE POLICY "Reviews of public tutors" ON public.reviews FOR SELECT
USING ((removed_at IS NULL AND tutor_is_public(tutor_id)) OR student_id = auth.uid() OR has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.rate_ticket(_ticket uuid, _score integer, _note text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF _score < 1 OR _score > 5 THEN RAISE EXCEPTION 'bad_score'; END IF;
  UPDATE support_tickets SET csat = _score, csat_note = left(_note, 1000)
  WHERE id = _ticket AND user_id = auth.uid() AND status = 'closed' AND csat IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_allowed'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.appeal_ticket(_ticket uuid, _body text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF length(trim(coalesce(_body,''))) < 10 THEN RAISE EXCEPTION 'too_short'; END IF;
  UPDATE support_tickets SET appealed_at = now(), status = 'open', urgent = true, assigned_to = NULL
  WHERE id = _ticket AND user_id = auth.uid() AND status = 'closed' AND appealed_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_allowed'; END IF;
  INSERT INTO ticket_messages(ticket_id, sender_id, from_admin, body) VALUES (_ticket, auth.uid(), false, '[Appeal] ' || left(_body, 4000));
END $$;

CREATE OR REPLACE FUNCTION public.admin_moderate_flag(_flag uuid, _remove boolean, _category text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _rev uuid;
BEGIN
  IF NOT has_permission(auth.uid(),'reviews:moderate') THEN RAISE EXCEPTION 'not_allowed'; END IF;
  IF _remove AND _category NOT IN ('spam','personal_data','hate','off_topic','conflict_of_interest') THEN RAISE EXCEPTION 'bad_category'; END IF;
  UPDATE review_flags SET status = CASE WHEN _remove THEN 'removed' ELSE 'closed' END WHERE id = _flag AND status = 'open' RETURNING review_id INTO _rev;
  IF _rev IS NULL THEN RAISE EXCEPTION 'not_found'; END IF;
  IF _remove THEN UPDATE reviews SET removed_at = now(), removed_reason = _category WHERE id = _rev; END IF;
  PERFORM audit_write(CASE WHEN _remove THEN 'review.remove' ELSE 'review_flag.keep' END, _rev::text, _category, jsonb_build_object('flag', _flag));
END $$;
REVOKE EXECUTE ON FUNCTION public.rate_ticket, public.appeal_ticket, public.admin_moderate_flag FROM anon, public;
GRANT EXECUTE ON FUNCTION public.rate_ticket, public.appeal_ticket, public.admin_moderate_flag TO authenticated;