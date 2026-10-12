CREATE TABLE public.tutor_payout_settings (
  tutor_id uuid PRIMARY KEY REFERENCES public.tutors(id) ON DELETE CASCADE,
  iban text,
  holder_name text,
  schedule text NOT NULL DEFAULT 'auto' CHECK (schedule IN ('auto','weekly')),
  min_payout_gel integer NOT NULL DEFAULT 0 CHECK (min_payout_gel IN (0,50)),
  iban_changed_at timestamptz,
  hold_until timestamptz,
  tax_type text NOT NULL DEFAULT 'individual' CHECK (tax_type IN ('individual','sole_proprietor','company')),
  tax_id text,
  vat_registered boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.tutor_payout_settings TO authenticated;
GRANT ALL ON public.tutor_payout_settings TO service_role;
ALTER TABLE public.tutor_payout_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "payout own or admin" ON public.tutor_payout_settings FOR SELECT TO authenticated
  USING (public.is_my_tutor(tutor_id) OR public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER tps_updated BEFORE UPDATE ON public.tutor_payout_settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.save_payout_settings(_p jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _t uuid := my_tutor_id(); _old text; _iban text;
BEGIN
  IF _t IS NULL THEN RAISE EXCEPTION 'not a tutor'; END IF;
  _iban := nullif(upper(regexp_replace(coalesce(_p->>'iban',''), '\s', '', 'g')), '');
  IF _iban IS NOT NULL AND _iban !~ '^GE[0-9]{2}[A-Z]{2}[0-9]{16}$' THEN RAISE EXCEPTION 'invalid_iban'; END IF;
  SELECT iban INTO _old FROM tutor_payout_settings WHERE tutor_id = _t;
  INSERT INTO tutor_payout_settings(tutor_id) VALUES (_t) ON CONFLICT DO NOTHING;
  UPDATE tutor_payout_settings SET
    iban = _iban,
    holder_name = left(nullif(_p->>'holder_name',''), 120),
    schedule = coalesce(_p->>'schedule', schedule),
    min_payout_gel = coalesce((_p->>'min_payout_gel')::int, min_payout_gel),
    tax_type = coalesce(_p->>'tax_type', tax_type),
    tax_id = left(nullif(_p->>'tax_id',''), 20),
    vat_registered = coalesce((_p->>'vat_registered')::boolean, vat_registered),
    iban_changed_at = CASE WHEN _old IS DISTINCT FROM _iban AND _old IS NOT NULL THEN now() ELSE iban_changed_at END,
    hold_until = CASE WHEN _old IS DISTINCT FROM _iban AND _old IS NOT NULL THEN now() + interval '48 hours' ELSE hold_until END
  WHERE tutor_id = _t;
END $$;
REVOKE EXECUTE ON FUNCTION public.save_payout_settings(jsonb) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.save_payout_settings(jsonb) TO authenticated;