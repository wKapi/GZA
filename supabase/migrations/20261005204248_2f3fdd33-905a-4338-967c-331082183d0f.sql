REVOKE EXECUTE ON FUNCTION public.submit_review(uuid,int,text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.my_reviewed_bookings() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_review(uuid,int,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.my_reviewed_bookings() TO authenticated;