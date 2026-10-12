
CREATE TABLE public.staff_roles (key text PRIMARY KEY, name_ka text NOT NULL, name_en text NOT NULL, builtin boolean NOT NULL DEFAULT true, sort_order int NOT NULL DEFAULT 0);
CREATE TABLE public.permissions (key text PRIMARY KEY, description text NOT NULL DEFAULT '');
CREATE TABLE public.role_permissions (role text REFERENCES public.staff_roles(key) ON DELETE CASCADE, perm text REFERENCES public.permissions(key) ON DELETE CASCADE, PRIMARY KEY (role, perm));
CREATE TABLE public.staff_role_assignments (user_id uuid NOT NULL, role text NOT NULL REFERENCES public.staff_roles(key), granted_by uuid, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (user_id, role));
CREATE TABLE public.permission_overrides (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, perm text NOT NULL REFERENCES public.permissions(key), allow boolean NOT NULL, reason text NOT NULL, expires_at timestamptz, granted_by uuid, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.audit_log (id bigserial PRIMARY KEY, actor uuid, action text NOT NULL, target text, reason text, payload jsonb NOT NULL DEFAULT '{}', prev_hash text, hash text, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.approval_requests (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), action text NOT NULL, payload jsonb NOT NULL, before jsonb, after jsonb, reason text NOT NULL, requested_by uuid NOT NULL, status text NOT NULL DEFAULT 'pending', decided_by uuid, decided_at timestamptz, expires_at timestamptz NOT NULL DEFAULT now() + interval '72 hours', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.audit_checks (id bigserial PRIMARY KEY, ok boolean NOT NULL, broken_id bigint, checked_rows bigint NOT NULL, created_at timestamptz NOT NULL DEFAULT now());

GRANT ALL ON public.staff_roles, public.permissions, public.role_permissions, public.staff_role_assignments, public.permission_overrides, public.audit_log, public.approval_requests, public.audit_checks TO service_role;
GRANT USAGE ON SEQUENCE public.audit_log_id_seq, public.audit_checks_id_seq TO service_role;
ALTER TABLE public.staff_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_role_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permission_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approval_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_checks ENABLE ROW LEVEL SECURITY;

-- append-only + hash chain
CREATE OR REPLACE FUNCTION public._audit_chain() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(424242);
  SELECT hash INTO NEW.prev_hash FROM audit_log ORDER BY id DESC LIMIT 1;
  NEW.created_at := now();
  NEW.hash := encode(sha256(convert_to(coalesce(NEW.prev_hash,'') || '|' || NEW.id || '|' || coalesce(NEW.actor::text,'') || '|' || NEW.action || '|' || coalesce(NEW.target,'') || '|' || coalesce(NEW.reason,'') || '|' || NEW.payload::text || '|' || NEW.created_at::text, 'UTF8')), 'hex');
  RETURN NEW;
END $$;
CREATE TRIGGER audit_chain BEFORE INSERT ON public.audit_log FOR EACH ROW EXECUTE FUNCTION public._audit_chain();
CREATE OR REPLACE FUNCTION public._audit_block() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN RAISE EXCEPTION 'audit_log is append-only'; END $$;
CREATE TRIGGER audit_no_update BEFORE UPDATE OR DELETE ON public.audit_log FOR EACH ROW EXECUTE FUNCTION public._audit_block();
CREATE TRIGGER audit_no_truncate BEFORE TRUNCATE ON public.audit_log FOR EACH STATEMENT EXECUTE FUNCTION public._audit_block();

CREATE OR REPLACE FUNCTION public.audit_write(_action text, _target text, _reason text, _payload jsonb DEFAULT '{}') RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO audit_log(actor, action, target, reason, payload) VALUES (auth.uid(), _action, _target, left(_reason,500), coalesce(_payload,'{}'));
$$;
REVOKE EXECUTE ON FUNCTION public.audit_write(text,text,text,jsonb) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.is_staff(_u uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM staff_role_assignments WHERE user_id = _u) $$;

CREATE OR REPLACE FUNCTION public.has_permission(_u uuid, _perm text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE
    WHEN EXISTS (SELECT 1 FROM permission_overrides WHERE user_id=_u AND perm=_perm AND NOT allow AND (expires_at IS NULL OR expires_at > now())) THEN false
    WHEN EXISTS (SELECT 1 FROM staff_role_assignments WHERE user_id=_u AND role='super_admin') THEN true
    WHEN EXISTS (SELECT 1 FROM permission_overrides WHERE user_id=_u AND perm=_perm AND allow AND (expires_at IS NULL OR expires_at > now())) THEN true
    ELSE EXISTS (SELECT 1 FROM staff_role_assignments a JOIN role_permissions rp ON rp.role=a.role WHERE a.user_id=_u AND rp.perm=_perm) END $$;

-- legacy 'admin' role = any staff (keeps existing read policies working)
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM user_roles WHERE user_id=_user_id AND role=_role)
      OR (_role = 'admin' AND EXISTS (SELECT 1 FROM staff_role_assignments WHERE user_id=_user_id)) $$;

-- seed roles & permissions
INSERT INTO public.staff_roles(key,name_ka,name_en,sort_order) VALUES
('super_admin','სუპერ ადმინი','Super admin',1),('ops_manager','ოპერაციების მენეჯერი','Ops manager',2),('support_agent','მხარდაჭერის აგენტი','Support agent',3),
('verifier','ვერიფიკატორი','Verifier',4),('trust_safety','ნდობა და უსაფრთხოება','Trust & safety',5),('finance','ფინანსები','Finance',6),
('content_editor','კონტენტის რედაქტორი','Content editor',7),('marketing','მარკეტინგი','Marketing',8),('analyst','ანალიტიკოსი','Analyst',9),('auditor_readonly','აუდიტორი (მხოლოდ ნახვა)','Auditor (read-only)',10);
INSERT INTO public.permissions(key,description) VALUES
('roles:manage','Grant and revoke staff roles'),('audit:view','Read the audit log'),('approvals:decide','Approve or reject four-eyes requests'),
('users:view','Look up users (masked)'),('users:view_pii','Reveal personal data with a reason'),('bookings:view','Look up bookings'),
('payments:view','Look up payments'),('payments:refund','Refund and settle disputes'),('packages:adjust','Extend packages, goodwill lessons'),
('packages:tiers','Edit package tiers'),('applications:review','Approve or reject tutor applications'),('reviews:moderate','Handle flagged reviews'),
('tickets:handle','Answer support tickets'),('stats:view','See marketplace stats');
INSERT INTO public.role_permissions(role,perm) VALUES
('ops_manager','users:view'),('ops_manager','bookings:view'),('ops_manager','payments:view'),('ops_manager','packages:adjust'),('ops_manager','applications:review'),('ops_manager','reviews:moderate'),('ops_manager','tickets:handle'),('ops_manager','stats:view'),('ops_manager','approvals:decide'),('ops_manager','audit:view'),
('support_agent','users:view'),('support_agent','bookings:view'),('support_agent','tickets:handle'),('support_agent','packages:adjust'),
('verifier','applications:review'),('verifier','users:view'),
('trust_safety','reviews:moderate'),('trust_safety','users:view'),('trust_safety','users:view_pii'),('trust_safety','bookings:view'),
('finance','payments:view'),('finance','payments:refund'),('finance','bookings:view'),('finance','packages:tiers'),('finance','stats:view'),('finance','approvals:decide'),
('analyst','stats:view'),('auditor_readonly','audit:view'),('auditor_readonly','stats:view'),('auditor_readonly','payments:view');

-- my access
CREATE OR REPLACE FUNCTION public.admin_me() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'roles', coalesce((SELECT jsonb_agg(role) FROM staff_role_assignments WHERE user_id=auth.uid()),'[]'),
    'perms', coalesce((SELECT jsonb_agg(key) FROM permissions WHERE has_permission(auth.uid(), key)),'[]')) $$;

CREATE OR REPLACE FUNCTION public._mask_email(e text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE WHEN e IS NULL THEN NULL ELSE left(e,1) || '***@' || split_part(e,'@',2) END $$;

CREATE OR REPLACE FUNCTION public.admin_staff_list() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT is_staff(auth.uid()) THEN RAISE EXCEPTION 'not_allowed'; END IF;
  RETURN jsonb_build_object(
    'roles', (SELECT jsonb_agg(jsonb_build_object('key',r.key,'name_ka',r.name_ka,'name_en',r.name_en,
       'perms',(SELECT coalesce(jsonb_agg(perm ORDER BY perm),'[]') FROM role_permissions WHERE role=r.key)) ORDER BY r.sort_order) FROM staff_roles r),
    'staff', (SELECT coalesce(jsonb_agg(jsonb_build_object('user_id',s.user_id,'name',coalesce(p.full_name,''),'email',_mask_email(u.email::text),
       'roles',(SELECT jsonb_agg(role) FROM staff_role_assignments WHERE user_id=s.user_id))),'[]')
       FROM (SELECT DISTINCT user_id FROM staff_role_assignments) s LEFT JOIN profiles p ON p.id=s.user_id LEFT JOIN auth.users u ON u.id=s.user_id),
    'overrides', (SELECT coalesce(jsonb_agg(to_jsonb(o)),'[]') FROM permission_overrides o WHERE expires_at IS NULL OR expires_at > now()));
END $$;

CREATE OR REPLACE FUNCTION public._apply_role_change(_p jsonb, _actor uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := (_p->>'user_id')::uuid; r text := _p->>'role';
BEGIN
  IF _p->>'op' = 'grant' THEN
    IF r = 'super_admin' AND (SELECT count(*) FROM staff_role_assignments WHERE role='super_admin') >= 5 THEN RAISE EXCEPTION 'super_admin_limit'; END IF;
    INSERT INTO staff_role_assignments(user_id, role, granted_by) VALUES (u, r, _actor) ON CONFLICT DO NOTHING;
  ELSE
    IF r = 'super_admin' AND (SELECT count(*) FROM staff_role_assignments WHERE role='super_admin') <= 1 THEN RAISE EXCEPTION 'last_super_admin'; END IF;
    DELETE FROM staff_role_assignments WHERE user_id=u AND role=r;
  END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public._apply_role_change(jsonb,uuid) FROM PUBLIC, anon, authenticated;

-- request a role change (four-eyes; direct only while fewer than 2 staff can decide)
CREATE OR REPLACE FUNCTION public.admin_request_role(_email text, _role text, _op text, _reason text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid; p jsonb; approvers int;
BEGIN
  IF NOT has_permission(auth.uid(),'roles:manage') THEN RAISE EXCEPTION 'not_allowed'; END IF;
  IF length(trim(coalesce(_reason,''))) < 5 THEN RAISE EXCEPTION 'reason_required'; END IF;
  IF _op NOT IN ('grant','revoke') OR NOT EXISTS (SELECT 1 FROM staff_roles WHERE key=_role) THEN RAISE EXCEPTION 'bad_value'; END IF;
  SELECT id INTO u FROM auth.users WHERE lower(email)=lower(trim(_email));
  IF u IS NULL THEN RAISE EXCEPTION 'not_found'; END IF;
  p := jsonb_build_object('op',_op,'user_id',u,'role',_role,'email',_mask_email(lower(trim(_email))));
  SELECT count(DISTINCT user_id) INTO approvers FROM staff_role_assignments a WHERE a.user_id <> auth.uid() AND has_permission(a.user_id,'roles:manage');
  IF approvers = 0 THEN
    PERFORM _apply_role_change(p, auth.uid());
    PERFORM audit_write('role.'||_op||'.direct', u::text, _reason, p || '{"note":"no second approver exists"}');
    RETURN 'applied';
  END IF;
  INSERT INTO approval_requests(action,payload,before,after,reason,requested_by)
  VALUES ('role_change', p,
    jsonb_build_object('roles',(SELECT coalesce(jsonb_agg(role),'[]') FROM staff_role_assignments WHERE user_id=u)),
    jsonb_build_object('roles',(SELECT coalesce(jsonb_agg(x),'[]') FROM (SELECT role x FROM staff_role_assignments WHERE user_id=u AND (_op='grant' OR role<>_role) UNION SELECT _role WHERE _op='grant') s)),
    left(_reason,500), auth.uid());
  PERFORM audit_write('approval.request', u::text, _reason, p);
  RETURN 'requested';
END $$;

CREATE OR REPLACE FUNCTION public.admin_requests() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT is_staff(auth.uid()) THEN RAISE EXCEPTION 'not_allowed'; END IF;
  RETURN (SELECT coalesce(jsonb_agg(to_jsonb(r) || jsonb_build_object('mine', r.requested_by = auth.uid(),
     'requester', (SELECT full_name FROM profiles WHERE id=r.requested_by),
     'state', CASE WHEN r.status='pending' AND r.expires_at < now() THEN 'expired' ELSE r.status END) ORDER BY r.created_at DESC),'[]')
   FROM (SELECT * FROM approval_requests ORDER BY created_at DESC LIMIT 100) r);
END $$;

CREATE OR REPLACE FUNCTION public.admin_decide(_req uuid, _approve boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r approval_requests%ROWTYPE;
BEGIN
  SELECT * INTO r FROM approval_requests WHERE id=_req FOR UPDATE;
  IF NOT FOUND OR r.status <> 'pending' THEN RAISE EXCEPTION 'not_found'; END IF;
  IF r.expires_at < now() THEN UPDATE approval_requests SET status='expired' WHERE id=_req; RAISE EXCEPTION 'expired'; END IF;
  IF r.requested_by = auth.uid() THEN RAISE EXCEPTION 'own_request'; END IF;
  IF NOT (has_permission(auth.uid(),'approvals:decide') AND (r.action <> 'role_change' OR has_permission(auth.uid(),'roles:manage'))) THEN RAISE EXCEPTION 'not_allowed'; END IF;
  IF _approve AND r.action = 'role_change' THEN PERFORM _apply_role_change(r.payload, r.requested_by); END IF;
  UPDATE approval_requests SET status = CASE WHEN _approve THEN 'approved' ELSE 'rejected' END, decided_by=auth.uid(), decided_at=now() WHERE id=_req;
  PERFORM audit_write(CASE WHEN _approve THEN 'approval.approve' ELSE 'approval.reject' END, _req::text, r.reason, r.payload);
END $$;

CREATE OR REPLACE FUNCTION public.admin_audit(_q text DEFAULT NULL, _limit int DEFAULT 200) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT has_permission(auth.uid(),'audit:view') THEN RAISE EXCEPTION 'not_allowed'; END IF;
  RETURN (SELECT coalesce(jsonb_agg(to_jsonb(a) || jsonb_build_object('actor_name',(SELECT full_name FROM profiles WHERE id=a.actor)) ORDER BY a.id DESC),'[]')
    FROM (SELECT * FROM audit_log WHERE _q IS NULL OR action ILIKE '%'||_q||'%' OR target ILIKE '%'||_q||'%' OR reason ILIKE '%'||_q||'%'
          ORDER BY id DESC LIMIT least(_limit,500)) a);
END $$;

CREATE OR REPLACE FUNCTION public._verify_chain() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a record; prev text := NULL; n bigint := 0; bad bigint := NULL; h text;
BEGIN
  FOR a IN SELECT * FROM audit_log ORDER BY id LOOP
    n := n + 1;
    h := encode(sha256(convert_to(coalesce(prev,'') || '|' || a.id || '|' || coalesce(a.actor::text,'') || '|' || a.action || '|' || coalesce(a.target,'') || '|' || coalesce(a.reason,'') || '|' || a.payload::text || '|' || a.created_at::text, 'UTF8')), 'hex');
    IF a.prev_hash IS DISTINCT FROM prev OR a.hash <> h THEN bad := a.id; EXIT; END IF;
    prev := a.hash;
  END LOOP;
  INSERT INTO audit_checks(ok, broken_id, checked_rows) VALUES (bad IS NULL, bad, n);
  RETURN jsonb_build_object('ok', bad IS NULL, 'broken_id', bad, 'rows', n);
END $$;
REVOKE EXECUTE ON FUNCTION public._verify_chain() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_verify_chain() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT has_permission(auth.uid(),'audit:view') THEN RAISE EXCEPTION 'not_allowed'; END IF;
  RETURN _verify_chain();
END $$;

CREATE OR REPLACE FUNCTION public.admin_last_check() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT has_permission(auth.uid(),'audit:view') THEN RAISE EXCEPTION 'not_allowed'; END IF;
  RETURN (SELECT to_jsonb(c) FROM audit_checks c ORDER BY id DESC LIMIT 1);
END $$;

CREATE OR REPLACE FUNCTION public.admin_search(_q text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE me uuid := auth.uid(); q text := '%' || trim(coalesce(_q,'')) || '%'; out jsonb := '{}';
BEGIN
  IF NOT is_staff(me) THEN RAISE EXCEPTION 'not_allowed'; END IF;
  IF length(trim(coalesce(_q,''))) < 2 THEN RETURN out; END IF;
  IF has_permission(me,'users:view') THEN
    out := out || jsonb_build_object('users', (SELECT coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',p.full_name,'email',_mask_email(u.email::text),'intent',p.intent,'created_at',p.created_at)),'[]')
      FROM (SELECT p.* FROM profiles p LEFT JOIN auth.users u ON u.id=p.id WHERE p.full_name ILIKE q OR u.email ILIKE q OR p.id::text = trim(_q) LIMIT 10) p LEFT JOIN auth.users u ON u.id=p.id));
  END IF;
  IF has_permission(me,'bookings:view') THEN
    out := out || jsonb_build_object('bookings', (SELECT coalesce(jsonb_agg(jsonb_build_object('id',b.id,'tutor',t.name_en,'starts_at',b.starts_at,'status',b.status,'price_gel',b.price_gel)),'[]')
      FROM (SELECT * FROM bookings b WHERE b.id::text ILIKE q OR b.tutor_id IN (SELECT id FROM tutors WHERE name_en ILIKE q OR name_ka ILIKE q) ORDER BY starts_at DESC LIMIT 10) b JOIN tutors t ON t.id=b.tutor_id));
    out := out || jsonb_build_object('packages', (SELECT coalesce(jsonb_agg(jsonb_build_object('id',x.id,'tutor',t.name_en,'tier',x.tier,'used',x.lessons_used,'total',x.lessons_total,'status',x.status)),'[]')
      FROM (SELECT * FROM package_purchases x WHERE x.id::text ILIKE q OR x.tutor_id IN (SELECT id FROM tutors WHERE name_en ILIKE q OR name_ka ILIKE q) LIMIT 10) x JOIN tutors t ON t.id=x.tutor_id));
  END IF;
  IF has_permission(me,'payments:view') THEN
    out := out || jsonb_build_object('payments', (SELECT coalesce(jsonb_agg(jsonb_build_object('id',p.id,'amount_gel',p.amount_gel,'status',p.status,'provider_ref',p.provider_ref,'created_at',p.created_at)),'[]')
      FROM (SELECT * FROM payments WHERE id::text ILIKE q OR provider_ref ILIKE q OR booking_id::text ILIKE q LIMIT 10) p));
  END IF;
  IF has_permission(me,'tickets:handle') THEN
    out := out || jsonb_build_object('tickets', (SELECT coalesce(jsonb_agg(jsonb_build_object('id',s.id,'subject',s.subject,'status',s.status,'category',s.category,'created_at',s.created_at)),'[]')
      FROM (SELECT * FROM support_tickets WHERE subject ILIKE q OR reference ILIKE q OR id::text ILIKE q LIMIT 10) s));
  END IF;
  RETURN out;
END $$;

CREATE OR REPLACE FUNCTION public.admin_reveal(_user uuid, _reason text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r jsonb;
BEGIN
  IF NOT has_permission(auth.uid(),'users:view_pii') THEN RAISE EXCEPTION 'not_allowed'; END IF;
  IF length(trim(coalesce(_reason,''))) < 5 THEN RAISE EXCEPTION 'reason_required'; END IF;
  SELECT jsonb_build_object('email',u.email,'phone',p.phone) INTO r FROM auth.users u LEFT JOIN profiles p ON p.id=u.id WHERE u.id=_user;
  PERFORM audit_write('pii.reveal', _user::text, _reason, '{}');
  RETURN r;
END $$;

-- existing admin actions: specific permissions + audit
CREATE OR REPLACE FUNCTION public.admin_adjust_package(_pkg uuid, _days integer, _goodwill integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  IF NOT public.has_permission(auth.uid(),'packages:adjust') THEN RAISE EXCEPTION 'not_allowed'; END IF;
  IF _days < 0 OR _days > 90 OR _goodwill < 0 OR _goodwill > 5 THEN RAISE EXCEPTION 'bad_value'; END IF;
  UPDATE public.package_purchases SET valid_until = valid_until + make_interval(days => _days),
    lessons_used = greatest(0, lessons_used - _goodwill),
    status = CASE WHEN status='expired' AND valid_until + make_interval(days => _days) > now() THEN 'active' ELSE status END
  WHERE id = _pkg;
  PERFORM audit_write('package.adjust', _pkg::text, NULL, jsonb_build_object('days',_days,'goodwill',_goodwill));
END $function$;

CREATE OR REPLACE FUNCTION public.admin_set_tier(_tier text, _lessons integer, _validity integer, _default integer, _min integer, _max integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE old jsonb;
BEGIN
  IF NOT public.has_permission(auth.uid(),'packages:tiers') THEN RAISE EXCEPTION 'not_allowed'; END IF;
  IF _lessons < 2 OR _lessons > 40 OR _validity < 7 OR _validity > 365 OR _min < 0 OR _max > 50 OR _min > _max OR _default < _min OR _default > _max
  THEN RAISE EXCEPTION 'bad_value'; END IF;
  SELECT to_jsonb(t) INTO old FROM package_tiers t WHERE tier=_tier;
  UPDATE public.package_tiers SET lessons=_lessons, validity_days=_validity, default_discount=_default, min_discount=_min, max_discount=_max WHERE tier=_tier;
  UPDATE public.tutor_package_offers SET discount_pct = least(greatest(discount_pct,_min),_max) WHERE tier=_tier;
  PERFORM audit_write('tier.update', _tier, NULL, jsonb_build_object('before',old,'after',jsonb_build_object('lessons',_lessons,'validity',_validity,'default',_default,'min',_min,'max',_max)));
END $function$;

CREATE OR REPLACE FUNCTION public.close_review_flag(_flag uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  IF NOT has_permission(auth.uid(),'reviews:moderate') THEN RAISE EXCEPTION 'not_allowed'; END IF;
  UPDATE review_flags SET status = 'closed' WHERE id = _flag;
  PERFORM audit_write('review_flag.close', _flag::text, NULL, '{}');
END $function$;

CREATE OR REPLACE FUNCTION public.resolve_dispute(_booking uuid, _refund boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  IF NOT has_permission(auth.uid(), 'payments:refund') THEN RAISE EXCEPTION 'not_allowed'; END IF;
  UPDATE public.bookings SET status = CASE WHEN _refund THEN 'cancelled'::booking_status ELSE 'completed'::booking_status END,
    cancelled_by = CASE WHEN _refund THEN 'admin' ELSE cancelled_by END,
    refund_gel = CASE WHEN _refund THEN price_gel ELSE refund_gel END
   WHERE id = _booking AND status = 'disputed';
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  UPDATE public.payments SET status = CASE WHEN _refund THEN 'refunded'::payment_status ELSE 'released'::payment_status END,
    released_at = CASE WHEN _refund THEN NULL ELSE now() END WHERE booking_id = _booking;
  PERFORM audit_write(CASE WHEN _refund THEN 'dispute.refund' ELSE 'dispute.release' END, _booking::text, NULL, '{}');
END $function$;

CREATE OR REPLACE FUNCTION public.review_application(_app uuid, _approve boolean, _note text DEFAULT NULL::text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE a public.tutor_applications%ROWTYPE; tid uuid; keys text[] := ARRAY['nino','levan','ana','davit','tamar','saba','mariam','armen','elene'];
BEGIN
  IF NOT has_permission(auth.uid(), 'applications:review') THEN RAISE EXCEPTION 'not_allowed'; END IF;
  SELECT * INTO a FROM public.tutor_applications WHERE id = _app AND status = 'pending' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  UPDATE public.tutor_applications SET status = CASE WHEN _approve THEN 'approved' ELSE 'rejected' END,
    admin_note = left(_note, 500), reviewed_at = now() WHERE id = _app;
  PERFORM audit_write(CASE WHEN _approve THEN 'application.approve' ELSE 'application.reject' END, _app::text, _note, '{}');
  IF NOT _approve THEN RETURN NULL; END IF;
  SELECT id INTO tid FROM public.tutors WHERE user_id = a.user_id;
  IF tid IS NULL THEN
    INSERT INTO public.tutors (user_id, slug, avatar_key, name_ka, name_en, category, headline_ka, headline_en,
      credential_ka, credential_en, bio_ka, bio_en, price_gel, languages, status, sort_order)
    VALUES (a.user_id,
      trim(both '-' from regexp_replace(lower(a.name_en), '[^a-z0-9]+', '-', 'g')) || '-' || substr(replace(gen_random_uuid()::text,'-',''),1,5),
      keys[1 + floor(random()*9)::int], a.name_ka, a.name_en, a.category, a.headline, a.headline,
      a.credential, a.credential, a.bio, a.bio, a.price_gel, a.languages, 'live', 1000)
    RETURNING id INTO tid;
  END IF;
  INSERT INTO public.user_roles (user_id, role) VALUES (a.user_id, 'tutor') ON CONFLICT DO NOTHING;
  RETURN tid;
END $function$;

-- nightly tamper check
DO $$ BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_cron;
  PERFORM cron.schedule('gza-audit-chain-check', '15 0 * * *', 'SELECT public._verify_chain()');
EXCEPTION WHEN others THEN RAISE NOTICE 'cron unavailable: %', SQLERRM; END $$;
