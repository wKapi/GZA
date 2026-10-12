CREATE TYPE public.app_role AS ENUM ('student','tutor','admin');
CREATE TYPE public.tutor_category AS ENUM ('lang','exams','abroad','career','code');

CREATE OR REPLACE FUNCTION public.set_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY,
  full_name text NOT NULL DEFAULT '',
  avatar_url text,
  language text NOT NULL DEFAULT 'ka' CHECK (language IN ('ka','en')),
  timezone text NOT NULL DEFAULT 'Asia/Tbilisi',
  phone text,
  intent text NOT NULL DEFAULT 'learn' CHECK (intent IN ('learn','teach')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER profiles_updated BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE POLICY "Own roles readable" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "Own profile readable" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "Own profile insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "Own profile update" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url, language, intent)
  VALUES (NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''),
    NEW.raw_user_meta_data->>'avatar_url',
    CASE WHEN NEW.raw_user_meta_data->>'language' = 'en' THEN 'en' ELSE 'ka' END,
    CASE WHEN NEW.raw_user_meta_data->>'intent' = 'teach' THEN 'teach' ELSE 'learn' END)
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'student') ON CONFLICT DO NOTHING;
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE public.subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name_ka text NOT NULL, name_en text NOT NULL,
  category public.tutor_category NOT NULL,
  icon_label text NOT NULL DEFAULT '',
  tutor_count int NOT NULL DEFAULT 0,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.subjects TO anon, authenticated;
GRANT ALL ON public.subjects TO service_role;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Subjects public" ON public.subjects FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.tutors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE,
  slug text NOT NULL UNIQUE,
  avatar_key text,
  photo_url text,
  name_ka text NOT NULL, name_en text NOT NULL,
  category public.tutor_category NOT NULL,
  headline_ka text NOT NULL DEFAULT '', headline_en text NOT NULL DEFAULT '',
  credential_ka text NOT NULL DEFAULT '', credential_en text NOT NULL DEFAULT '',
  bio_ka text NOT NULL DEFAULT '', bio_en text NOT NULL DEFAULT '',
  intro_subtitle_ka text NOT NULL DEFAULT '', intro_subtitle_en text NOT NULL DEFAULT '',
  intro_video_url text,
  price_gel int NOT NULL CHECK (price_gel > 0),
  languages text[] NOT NULL DEFAULT '{}',
  time_windows text[] NOT NULL DEFAULT '{}',
  is_verified boolean NOT NULL DEFAULT false,
  is_top5 boolean NOT NULL DEFAULT false,
  rating_avg numeric(2,1) NOT NULL DEFAULT 0,
  rating_count int NOT NULL DEFAULT 0,
  lessons_count int NOT NULL DEFAULT 0,
  rebook_pct int NOT NULL DEFAULT 0,
  response_hours int NOT NULL DEFAULT 2,
  status text NOT NULL DEFAULT 'live' CHECK (status IN ('draft','live','paused')),
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.tutors TO anon, authenticated;
GRANT UPDATE ON public.tutors TO authenticated;
GRANT ALL ON public.tutors TO service_role;
ALTER TABLE public.tutors ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER tutors_updated BEFORE UPDATE ON public.tutors FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE POLICY "Live tutors public" ON public.tutors FOR SELECT TO anon, authenticated USING (status <> 'draft' OR auth.uid() = user_id OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "Tutor edits own" ON public.tutors FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.tutor_subjects (
  tutor_id uuid NOT NULL REFERENCES public.tutors(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  PRIMARY KEY (tutor_id, subject_id)
);
GRANT SELECT ON public.tutor_subjects TO anon, authenticated;
GRANT ALL ON public.tutor_subjects TO service_role;
ALTER TABLE public.tutor_subjects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tutor subjects public" ON public.tutor_subjects FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.availability_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tutor_id uuid NOT NULL REFERENCES public.tutors(id) ON DELETE CASCADE,
  weekday int NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_time time NOT NULL, end_time time NOT NULL,
  timezone text NOT NULL DEFAULT 'Asia/Tbilisi',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.availability_rules TO anon, authenticated;
GRANT ALL ON public.availability_rules TO service_role;
ALTER TABLE public.availability_rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Availability public" ON public.availability_rules FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid UNIQUE,
  student_id uuid,
  tutor_id uuid NOT NULL REFERENCES public.tutors(id) ON DELETE CASCADE,
  rating int NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body_ka text, body_en text,
  author_ka text NOT NULL DEFAULT '', author_en text NOT NULL DEFAULT '',
  lessons_with_tutor int NOT NULL DEFAULT 1,
  tutor_reply_ka text, tutor_reply_en text,
  replied_at timestamptz,
  featured boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.reviews TO anon, authenticated;
GRANT ALL ON public.reviews TO service_role;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Reviews public" ON public.reviews FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.favorites (
  student_id uuid NOT NULL,
  tutor_id uuid NOT NULL REFERENCES public.tutors(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, tutor_id)
);
GRANT SELECT, INSERT, DELETE ON public.favorites TO authenticated;
GRANT ALL ON public.favorites TO service_role;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own favorites read" ON public.favorites FOR SELECT TO authenticated USING (auth.uid() = student_id);
CREATE POLICY "Own favorites add" ON public.favorites FOR INSERT TO authenticated WITH CHECK (auth.uid() = student_id);
CREATE POLICY "Own favorites remove" ON public.favorites FOR DELETE TO authenticated USING (auth.uid() = student_id);

CREATE TABLE public.newsletter_subscribers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE CHECK (email ~* '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' AND length(email) <= 254),
  language text NOT NULL DEFAULT 'ka' CHECK (language IN ('ka','en')),
  confirmed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT INSERT ON public.newsletter_subscribers TO anon, authenticated;
GRANT SELECT ON public.newsletter_subscribers TO authenticated;
GRANT ALL ON public.newsletter_subscribers TO service_role;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone subscribes" ON public.newsletter_subscribers FOR INSERT TO anon, authenticated WITH CHECK (confirmed_at IS NULL);
CREATE POLICY "Admins read subscribers" ON public.newsletter_subscribers FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.quiz_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  cat text NOT NULL CHECK (length(cat) <= 20),
  level text CHECK (length(level) <= 20),
  time_pref text CHECK (length(time_pref) <= 20),
  budget text CHECK (length(budget) <= 20),
  top_match_slug text CHECK (length(top_match_slug) <= 40),
  score int CHECK (score BETWEEN 0 AND 100),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT INSERT ON public.quiz_responses TO anon, authenticated;
GRANT SELECT ON public.quiz_responses TO authenticated;
GRANT ALL ON public.quiz_responses TO service_role;
ALTER TABLE public.quiz_responses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone saves quiz" ON public.quiz_responses FOR INSERT TO anon, authenticated WITH CHECK (user_id IS NULL OR user_id = auth.uid());
CREATE POLICY "Own quiz read" ON public.quiz_responses FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));

INSERT INTO public.subjects (slug,name_ka,name_en,category,icon_label,tutor_count,sort_order) VALUES
('ielts','IELTS','IELTS','lang','Aa',142,0),
('english','ინგლისური','English','lang','Aa',214,1),
('german','გერმანული','German','lang','De',61,2),
('french','ფრანგული','French','lang','Fr',38,3),
('georgian-for-foreigners','ქართული უცხოელებისთვის','Georgian for foreigners','lang','ქა',48,4),
('maths','მათემატიკა','Maths','exams','∑',187,5),
('chemistry','ქიმია','Chemistry','exams','H₂',66,6),
('physics','ფიზიკა','Physics','exams','⚛',73,7),
('history','ისტორია','History','exams','Hi',41,8),
('masters-in-europe','მაგისტრატურა ევროპაში','Master’s in Europe','abroad','✈',52,9),
('motivation-letters','სამოტივაციო წერილი','Motivation letters','abroad','✎',36,10),
('interview-prep','გასაუბრებისთვის მზადება','Interview prep','career','↗',77,11),
('cv-and-linkedin','CV და LinkedIn','CV and LinkedIn','career','CV',54,12),
('python','Python','Python','code','</>',58,13),
('data-analysis','მონაცემთა ანალიზი','Data analysis','code','▦',38,14),
('public-speaking','საჯარო გამოსვლა','Public speaking','career','◉',27,15);

INSERT INTO public.tutors (slug,avatar_key,name_ka,name_en,category,headline_ka,headline_en,credential_ka,credential_en,intro_subtitle_ka,intro_subtitle_en,price_gel,languages,is_verified,is_top5,rating_avg,rating_count,lessons_count,rebook_pct,response_hours,time_windows,sort_order) VALUES
('nino','nino','ნინო ბერიძე','Nino Beridze','lang','ინგლისური · IELTS','English · IELTS','ყოფილი IELTS შემფასებელი · 9 წელი','Former IELTS examiner · 9 years','„გამარჯობა, ნინო ვარ. ცხრა წელი IELTS-ის ნაშრომებს ვასწორებდი. ახლა გაჩვენებ, რას ეძებს შემფასებელი სინამდვილეში.“','“Hi, I’m Nino. I graded IELTS papers for nine years. Now I’ll show you what examiners actually look for.”',45,ARRAY['KA','ENG']::text[],true,true,4.9,312,2140,60,1,ARRAY['eve','wkd']::text[],0),
('davit','davit','დავით აბაშიძე','Davit Abashidze','abroad','მაგისტრატურა ევროპაში','Master’s in Europe','მაგისტრატურა გერმანიაში სრული სტიპენდიით','Master’s in Germany on a full scholarship','„სამოტივაციო წერილი შენი ისტორიაა და არა CV პროზად. მოდი, ერთად დავწეროთ.“','“A motivation letter is your story, not your CV in prose. Let’s write it together.”',55,ARRAY['KA','ENG','DEU']::text[],true,true,5,96,410,67,2,ARRAY['eve','wkd']::text[],1),
('ana','ana','ანა გელაშვილი','Ana Gelashvili','career','გასაუბრება და კარიერა','Interviews and career','ყოფილი რეკრუტერი, 600+ ადამიანი დაასაქმა IT-ში','Former recruiter, hired 600+ people in tech','„მე ვიჯექი მაგიდის მეორე მხარეს. გეტყვი, რას ფიქრობს რეკრუტერი შენი პასუხის დროს.“','“I sat on the other side of the table. I’ll tell you what a recruiter thinks while you answer.”',70,ARRAY['KA','ENG']::text[],true,true,4.9,188,860,74,3,ARRAY['morn','day']::text[],2),
('levan','levan','ლევან კაპანაძე','Levan Kapanadze','exams','მათემატიკა · ეროვნული','Maths · national exams','ოლიმპიადის პრიზიორი, 12 წელი სკოლაში','Olympiad medalist, 12 years teaching in school','„ამოცანას ერთად ამოვხსნით, ოღონდ კალამი შენს ხელშია.“','“We’ll solve it together, but you hold the pen.”',35,ARRAY['KA']::text[],true,false,4.8,420,3120,81,4,ARRAY['eve','day']::text[],3),
('saba','saba','საბა წიკლაური','Saba Tsiklauri','code','Python და მონაცემები','Python and data','Data engineer · 6 წელი ფინტექში','Data engineer · 6 years in fintech','„პირველ გაკვეთილზე შენს რეალურ ექსელს ავიღებთ და Python-ით გავაკეთებთ.“','“In lesson one we take a real spreadsheet from your job and redo it in Python.”',50,ARRAY['KA','ENG']::text[],true,false,4.9,74,390,88,1,ARRAY['eve','wkd']::text[],4),
('tamar','tamar','თამარ ლომიძე','Tamar Lomidze','lang','ქართული უცხოელებისთვის','Georgian for foreigners','400+ უცხოელს ასწავლა ქართული თბილისში','Taught Georgian to 400+ expats in Tbilisi','„33 ასო და ყველა ზუსტად ისე ჟღერს, როგორც იწერება. დამიჯერე, ეს კარგი ამბავია.“','“33 letters, and each one sounds exactly as it’s written. Trust me, that’s good news.”',30,ARRAY['KA','ENG','RUS']::text[],true,true,4.9,265,1530,65,2,ARRAY['morn','eve']::text[],5),
('elene','elene','ელენე მაისურაძე','Elene Maisuradze','exams','ქიმია · ეროვნული','Chemistry · national exams','მედიცინის სტუდენტი, ეროვნულებზე 98%','Medical student, scored 98% on the national exam','„ორი წლის წინ შენს ადგილას ვიყავი. ზუსტად ვიცი, რომელი თემები ბრუნდება.“','“Two years ago I was where you are. I know exactly which topics keep coming back.”',32,ARRAY['KA']::text[],true,false,4.8,131,720,72,3,ARRAY['day','eve']::text[],6),
('mariam','mariam','მარიამ ჯაფარიძე','Mariam Japaridze','lang','გერმანული A1–B2','German A1–B2','7 წელი ბერლინში, Goethe-ს გამოცდების მომზადება','Lived in Berlin for 7 years, Goethe exam prep','„გერმანული გრამატიკა თავსატეხია. გაჩვენებ, რომელი კუთხიდან დაიწყო.“','“German grammar is a puzzle. I’ll show you which corner to start from.”',40,ARRAY['KA','DEU','ENG']::text[],true,false,4.9,143,980,79,4,ARRAY['eve','wkd']::text[],7),
('armen','armen','არმენ ჰაკობიანი','Armen Hakobyan','career','საჯარო გამოსვლა','Public speaking','200+ კონფერენციის სპიკერს მოამზადა','Coached 200+ conference speakers','„ხმა კი არ გიკანკალებს, უბრალოდ სუნთქვას ჩქარობ. აქედან დავიწყოთ.“','“Your voice isn’t shaking. You’re just breathing too fast. Let’s start there.”',60,ARRAY['ENG','RUS','HYE']::text[],true,false,5,58,300,86,1,ARRAY['wkd','day']::text[],8);

INSERT INTO public.availability_rules (tutor_id,weekday,start_time,end_time)
SELECT t.id, g.n % 7, w.s, w.e FROM public.tutors t
CROSS JOIN LATERAL unnest(t.time_windows) AS tw(win)
JOIN (VALUES ('eve',1,5,'18:00'::time,'22:00'::time),('wkd',6,7,'10:00'::time,'16:00'::time),('morn',1,5,'08:00'::time,'12:00'::time),('day',1,5,'12:00'::time,'17:00'::time)) AS w(win,a,b,s,e) ON w.win=tw.win
CROSS JOIN LATERAL generate_series(w.a,w.b) AS g(n);

INSERT INTO public.tutor_subjects (tutor_id,subject_id)
SELECT t.id,s.id FROM public.tutors t JOIN public.subjects s ON s.category=t.category
AND (t.headline_en ILIKE '%'||split_part(s.name_en,' ',1)||'%' OR s.name_en ILIKE '%'||split_part(t.headline_en,' ',1)||'%');

INSERT INTO public.reviews (tutor_id,rating,body_ka,body_en,author_ka,author_en,lessons_with_tutor,tutor_reply_ka,tutor_reply_en,replied_at,created_at)
SELECT t.id, r.rating, r.bka, r.ben, r.aka, r.aen, 2 + ((t.sort_order + r.k) % 9),
  CASE WHEN r.k=0 THEN 'მადლობა! ძალიან მიხარია, რომ გამოგადგა.' END,
  CASE WHEN r.k=0 THEN 'Thank you! So glad it helped.' END,
  CASE WHEN r.k=0 THEN now() - ((2 + t.sort_order*2) || ' days')::interval END,
  now() - ((3 + t.sort_order*2 + r.k*9) || ' days')::interval
FROM public.tutors t CROSS JOIN (VALUES
 (0,5,'ძალიან მკაფიოდ ხსნის და ყოველ გაკვეთილს კონკრეტული დავალებით ვამთავრებთ.','Explains very clearly and every lesson ends with a concrete task.','ნიკა ბ.','Nika B.'),
 (1,5,'პირველივე საცდელის შემდეგ მივხვდი, რომ სწორ ადამიანს ვიპოვე.','After the very first trial I knew I had found the right person.','სალომე მ.','Salome M.'),
 (2,4,'კარგი ტემპი და ბევრი პრაქტიკა. ზოგჯერ ცოტა სწრაფადაა.','Good pace and lots of practice. Sometimes a little fast.','გიორგი დ.','Giorgi D.'),
 (3,5,'ყოველთვის დროზე იწყებს და მომზადებული მოდის.','Always starts on time and comes prepared.','მაკა კ.','Maka K.')
) AS r(k,rating,bka,ben,aka,aen)
WHERE (t.sort_order + r.k) % 5 <> 4;