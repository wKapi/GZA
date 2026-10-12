CREATE OR REPLACE FUNCTION public.resource_shared_with_me(_res uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.resource_shares WHERE resource_id = _res AND student_id = auth.uid())
$$;
CREATE OR REPLACE FUNCTION public.resource_tutor(_res uuid) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT tutor_id FROM public.resources WHERE id = _res
$$;
REVOKE EXECUTE ON FUNCTION public.resource_shared_with_me, public.resource_tutor FROM anon, public;
GRANT EXECUTE ON FUNCTION public.resource_shared_with_me, public.resource_tutor TO authenticated;

DROP POLICY "Students read shared resources" ON public.resources;
CREATE POLICY "Students read shared resources" ON public.resources FOR SELECT TO authenticated
  USING (public.resource_shared_with_me(id));
DROP POLICY "Tutor manages shares" ON public.resource_shares;
CREATE POLICY "Tutor manages shares" ON public.resource_shares FOR ALL TO authenticated
  USING (public.is_my_tutor(public.resource_tutor(resource_id)))
  WITH CHECK (public.is_my_tutor(public.resource_tutor(resource_id)) AND public.has_booking_with(public.resource_tutor(resource_id), student_id));