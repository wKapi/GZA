REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
DROP POLICY "Live tutors public" ON public.tutors;
CREATE POLICY "Live tutors public anon" ON public.tutors FOR SELECT TO anon USING (status <> 'draft');
CREATE POLICY "Live tutors public auth" ON public.tutors FOR SELECT TO authenticated USING (status <> 'draft' OR auth.uid() = user_id OR public.has_role(auth.uid(),'admin'));