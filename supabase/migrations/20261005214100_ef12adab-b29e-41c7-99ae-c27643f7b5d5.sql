CREATE OR REPLACE FUNCTION public.admin_set_tier(_tier text, _lessons int, _validity int, _default int, _min int, _max int)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'not_allowed'; END IF;
  IF _lessons < 2 OR _lessons > 40 OR _validity < 7 OR _validity > 365 OR _min < 0 OR _max > 50 OR _min > _max OR _default < _min OR _default > _max
  THEN RAISE EXCEPTION 'bad_value'; END IF;
  UPDATE public.package_tiers SET lessons=_lessons, validity_days=_validity, default_discount=_default, min_discount=_min, max_discount=_max WHERE tier=_tier;
  UPDATE public.tutor_package_offers SET discount_pct = least(greatest(discount_pct,_min),_max) WHERE tier=_tier;
END $$;

CREATE OR REPLACE FUNCTION public.admin_adjust_package(_pkg uuid, _days int, _goodwill int)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'not_allowed'; END IF;
  IF _days < 0 OR _days > 90 OR _goodwill < 0 OR _goodwill > 5 THEN RAISE EXCEPTION 'bad_value'; END IF;
  UPDATE public.package_purchases SET valid_until = valid_until + make_interval(days => _days),
    lessons_used = greatest(0, lessons_used - _goodwill),
    status = CASE WHEN status='expired' AND valid_until + make_interval(days => _days) > now() THEN 'active' ELSE status END
  WHERE id = _pkg;
END $$;

REVOKE EXECUTE ON FUNCTION public.admin_set_tier(text,int,int,int,int,int), public.admin_adjust_package(uuid,int,int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_tier(text,int,int,int,int,int), public.admin_adjust_package(uuid,int,int) TO authenticated;