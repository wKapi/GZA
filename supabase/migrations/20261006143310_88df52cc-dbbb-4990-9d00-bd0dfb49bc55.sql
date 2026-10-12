-- helper: is caller the tutor owning _tutor
CREATE OR REPLACE FUNCTION public.is_my_tutor(_tutor uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.tutors WHERE id = _tutor AND user_id = auth.uid())
$$;
CREATE OR REPLACE FUNCTION public.has_booking_with(_tutor uuid, _student uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.bookings WHERE tutor_id = _tutor AND student_id = _student
    AND status IN ('pending_payment','confirmed','completed','disputed'))
$$;

-- LIBRARY
CREATE TABLE public.resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tutor_id uuid NOT NULL REFERENCES public.tutors(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('link','text','file')),
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  url text CHECK (url IS NULL OR (url ~* '^https?://' AND length(url) <= 2000)),
  body text CHECK (body IS NULL OR length(body) <= 20000),
  file_path text,
  file_size integer,
  mime text,
  folder text CHECK (folder IS NULL OR length(folder) <= 80),
  tags text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.resource_shares (
  resource_id uuid NOT NULL REFERENCES public.resources(id) ON DELETE CASCADE,
  student_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (resource_id, student_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.resources TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.resource_shares TO authenticated;
GRANT ALL ON public.resources, public.resource_shares TO service_role;
ALTER TABLE public.resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resource_shares ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tutor manages resources" ON public.resources FOR ALL TO authenticated
  USING (public.is_my_tutor(tutor_id))
  WITH CHECK (public.is_my_tutor(tutor_id) AND (file_path IS NULL OR file_path LIKE tutor_id::text || '/%'));
CREATE POLICY "Students read shared resources" ON public.resources FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.resource_shares s WHERE s.resource_id = id AND s.student_id = auth.uid()));
CREATE POLICY "Tutor manages shares" ON public.resource_shares FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.resources r WHERE r.id = resource_id AND public.is_my_tutor(r.tutor_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.resources r WHERE r.id = resource_id AND public.is_my_tutor(r.tutor_id) AND public.has_booking_with(r.tutor_id, student_id)));
CREATE POLICY "Student sees own shares" ON public.resource_shares FOR SELECT TO authenticated USING (student_id = auth.uid());
CREATE TRIGGER resources_updated BEFORE UPDATE ON public.resources FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- storage: library/<tutor_id>/...
CREATE POLICY "Tutor uploads library" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'library' AND public.is_my_tutor(((storage.foldername(name))[1])::uuid));
CREATE POLICY "Tutor reads library" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'library' AND (public.is_my_tutor(((storage.foldername(name))[1])::uuid)
    OR EXISTS (SELECT 1 FROM public.resources r JOIN public.resource_shares s ON s.resource_id = r.id
               WHERE r.file_path = storage.objects.name AND s.student_id = auth.uid())));
CREATE POLICY "Tutor deletes library" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'library' AND public.is_my_tutor(((storage.foldername(name))[1])::uuid));

-- PLANS (student_id NULL = template)
CREATE TABLE public.plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tutor_id uuid NOT NULL REFERENCES public.tutors(id) ON DELETE CASCADE,
  student_id uuid,
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  target text CHECK (target IS NULL OR length(target) <= 200),
  target_date date,
  start_date date,
  items jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(items) = 'array' AND jsonb_array_length(items) <= 80),
  checkpoints jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(checkpoints) = 'array' AND jsonb_array_length(checkpoints) <= 50),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.plans TO authenticated;
GRANT ALL ON public.plans TO service_role;
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tutor manages plans" ON public.plans FOR ALL TO authenticated
  USING (public.is_my_tutor(tutor_id))
  WITH CHECK (public.is_my_tutor(tutor_id) AND (student_id IS NULL OR public.has_booking_with(tutor_id, student_id)));
CREATE POLICY "Student reads own plans" ON public.plans FOR SELECT TO authenticated USING (student_id = auth.uid());
CREATE TRIGGER plans_updated BEFORE UPDATE ON public.plans FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- HOMEWORK
CREATE TABLE public.homework (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tutor_id uuid NOT NULL REFERENCES public.tutors(id) ON DELETE CASCADE,
  student_id uuid NOT NULL,
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  instructions text NOT NULL DEFAULT '' CHECK (length(instructions) <= 10000),
  kind text NOT NULL DEFAULT 'writing' CHECK (kind IN ('reading','writing','speaking','quiz','exercise','project')),
  grading text NOT NULL DEFAULT 'none' CHECK (grading IN ('none','points','rubric')),
  max_points integer CHECK (max_points IS NULL OR max_points BETWEEN 1 AND 1000),
  rubric jsonb NOT NULL DEFAULT '[]',
  quiz jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(quiz) = 'array' AND jsonb_array_length(quiz) <= 50),
  resource_id uuid REFERENCES public.resources(id) ON DELETE SET NULL,
  est_minutes integer CHECK (est_minutes IS NULL OR est_minutes BETWEEN 1 AND 600),
  due_at timestamptz,
  status text NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned','submitted','returned')),
  submission text,
  answers jsonb,
  auto_score integer,
  submitted_at timestamptz,
  score numeric,
  rubric_scores jsonb,
  feedback text,
  returned_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX homework_student_idx ON public.homework (student_id, status);
CREATE INDEX homework_tutor_idx ON public.homework (tutor_id, status);
GRANT SELECT, INSERT, DELETE ON public.homework TO authenticated;
GRANT ALL ON public.homework TO service_role;
ALTER TABLE public.homework ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tutor reads homework" ON public.homework FOR SELECT TO authenticated USING (public.is_my_tutor(tutor_id));
CREATE POLICY "Student reads homework" ON public.homework FOR SELECT TO authenticated USING (student_id = auth.uid());
CREATE POLICY "Tutor assigns homework" ON public.homework FOR INSERT TO authenticated
  WITH CHECK (public.is_my_tutor(tutor_id) AND public.has_booking_with(tutor_id, student_id) AND status = 'assigned'
    AND submission IS NULL AND answers IS NULL AND score IS NULL AND feedback IS NULL);
CREATE POLICY "Tutor deletes homework" ON public.homework FOR DELETE TO authenticated USING (public.is_my_tutor(tutor_id));
CREATE TRIGGER homework_updated BEFORE UPDATE ON public.homework FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- student submits; quiz auto-graded (multiple choice: answer index; short: case-insensitive text)
CREATE OR REPLACE FUNCTION public.submit_homework(_hw uuid, _text text, _answers jsonb)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE h public.homework%ROWTYPE; q jsonb; i int := 0; pts int := 0; a jsonb;
BEGIN
  SELECT * INTO h FROM public.homework WHERE id = _hw AND student_id = auth.uid() FOR UPDATE;
  IF NOT FOUND OR h.status = 'returned' THEN RAISE EXCEPTION 'not_allowed'; END IF;
  IF _answers IS NOT NULL AND jsonb_typeof(_answers) <> 'array' THEN RAISE EXCEPTION 'not_allowed'; END IF;
  FOR q IN SELECT * FROM jsonb_array_elements(h.quiz) LOOP
    a := _answers -> i;
    IF q->>'type' = 'short' THEN
      IF a IS NOT NULL AND lower(btrim(a #>> '{}')) = lower(btrim(q->>'answer')) THEN pts := pts + 1; END IF;
    ELSIF a IS NOT NULL AND (a #>> '{}') = (q->>'answer') THEN pts := pts + 1; END IF;
    i := i + 1;
  END LOOP;
  UPDATE public.homework SET status = 'submitted', submission = left(_text, 20000), answers = _answers,
    auto_score = CASE WHEN jsonb_array_length(h.quiz) > 0 THEN pts ELSE NULL END, submitted_at = now()
   WHERE id = _hw;
  RETURN pts;
END $$;

CREATE OR REPLACE FUNCTION public.return_homework(_hw uuid, _score numeric, _rubric jsonb, _feedback text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE h public.homework%ROWTYPE;
BEGIN
  SELECT * INTO h FROM public.homework WHERE id = _hw FOR UPDATE;
  IF NOT FOUND OR NOT public.is_my_tutor(h.tutor_id) OR h.status <> 'submitted' THEN RAISE EXCEPTION 'not_allowed'; END IF;
  IF _score IS NOT NULL AND (_score < 0 OR (h.max_points IS NOT NULL AND _score > h.max_points) OR _score > 1000) THEN RAISE EXCEPTION 'bad_value'; END IF;
  UPDATE public.homework SET status = 'returned', score = _score, rubric_scores = _rubric, feedback = left(_feedback, 10000), returned_at = now() WHERE id = _hw;
END $$;

-- tutor marks a plan item done / records checkpoint without touching ownership
REVOKE EXECUTE ON FUNCTION public.submit_homework, public.return_homework, public.is_my_tutor, public.has_booking_with FROM anon, public;
GRANT EXECUTE ON FUNCTION public.submit_homework, public.return_homework, public.is_my_tutor, public.has_booking_with TO authenticated;