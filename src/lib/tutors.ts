import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { toast } from "@/lib/gza";

export type Tutor = Tables<"tutors"> & { subject_ids: string[] };
export type Subject = Tables<"subjects">;
export type Review = Tables<"reviews">;
export type Rule = Tables<"availability_rules">;

export const CATS = [
  { id: "all", ka: "ყველა", en: "All" },
  { id: "lang", ka: "ენები", en: "Languages" },
  { id: "exams", ka: "გამოცდები", en: "Exams" },
  { id: "abroad", ka: "უცხოეთში სწავლა", en: "Study abroad" },
  { id: "career", ka: "კარიერა", en: "Career" },
  { id: "code", ka: "პროგრამირება", en: "Coding" },
] as const;

export const LANGS = ["KA", "ENG", "DEU", "RUS", "HYE", "TUR", "FRA"] as const;
export const TINT: Record<string, string> = {
  nino: "--t1", levan: "--t4", ana: "--t5", davit: "--t2", tamar: "--t3",
  saba: "--t6", mariam: "--t2", armen: "--t4", elene: "--t1",
};

export const tutorsQuery = () =>
  queryOptions({
    queryKey: ["tutors"],
    queryFn: async (): Promise<Tutor[]> => {
      const [{ data: t, error }, { data: ts, error: e2 }] = await Promise.all([
        supabase.from("tutors").select("*").neq("status", "draft").order("sort_order"),
        supabase.from("tutor_subjects").select("tutor_id, subject_id"),
      ]);
      if (error) throw error;
      if (e2) throw e2;
      return (t ?? []).map((x) => ({
        ...x,
        subject_ids: (ts ?? []).filter((r) => r.tutor_id === x.id).map((r) => r.subject_id),
      }));
    },
    staleTime: 60_000,
  });

export const subjectsQuery = () =>
  queryOptions({
    queryKey: ["subjects"],
    queryFn: async (): Promise<Subject[]> => {
      const { data, error } = await supabase.from("subjects").select("*").order("sort_order");
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 5 * 60_000,
  });

export const rulesQuery = () =>
  queryOptions({
    queryKey: ["availability"],
    queryFn: async (): Promise<Rule[]> => {
      const { data, error } = await supabase.from("availability_rules").select("*");
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 5 * 60_000,
  });

export const reviewsQuery = (tutorId: string) =>
  queryOptions({
    queryKey: ["reviews", tutorId],
    queryFn: async (): Promise<Review[]> => {
      const { data, error } = await supabase
        .from("reviews")
        .select("*")
        .eq("tutor_id", tutorId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

/* ---------- time: Tbilisi is UTC+4 all year ---------- */
const TZ_MS = 4 * 3600_000;
/** "Wall clock" date in Tbilisi represented as a UTC Date. */
export const tbNow = () => new Date(Date.now() + TZ_MS);
const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};
export const fmtMin = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** 50-minute starts every 30 minutes inside the tutor's rules for a given Tbilisi date. */
export function slotsFor(rules: Rule[], tutorId: string, day: Date): number[] {
  const wd = day.getUTCDay();
  const out = new Set<number>();
  for (const r of rules) {
    if (r.tutor_id !== tutorId || r.weekday !== wd) continue;
    for (let m = toMin(r.start_time); m + 50 <= toMin(r.end_time); m += 30) out.add(m);
  }
  const now = tbNow();
  const sameDay = now.toISOString().slice(0, 10) === day.toISOString().slice(0, 10);
  const nowMin = now.getUTCHours() * 60 + now.getUTCMinutes();
  return [...out].filter((m) => !sameDay || m > nowMin + 60).sort((a, b) => a - b);
}

const WD = {
  ka: ["კვირა", "ორშაბათი", "სამშაბათი", "ოთხშაბათი", "ხუთშაბათი", "პარასკევი", "შაბათი"],
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
};
export const weekdayName = (d: Date, lang: "ka" | "en") => WD[lang][d.getUTCDay()]!;

export function nextSlot(rules: Rule[], tutorId: string) {
  const base = tbNow();
  for (let i = 0; i < 14; i++) {
    const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + i));
    const s = slotsFor(rules, tutorId, d);
    if (s.length) {
      const t = fmtMin(s[0]!);
      const ka = i === 0 ? `დღეს ${t}` : i === 1 ? `ხვალ ${t}` : `${weekdayName(d, "ka")} ${t}`;
      const en = i === 0 ? `Today ${t}` : i === 1 ? `Tomorrow ${t}` : `${weekdayName(d, "en")} ${t}`;
      return { ka, en, today: i === 0, inDays: i, minute: s[0]! };
    }
  }
  return null;
}

/* ---------- favorites ---------- */
const LOCAL_FAV = "gza-favs";
export function localFavs(): string[] {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_FAV) || "[]");
  } catch {
    return [];
  }
}
function setLocalFavs(v: string[]) {
  try {
    localStorage.setItem(LOCAL_FAV, JSON.stringify(v));
  } catch {
    /* ignore */
  }
}

export function useFavorites(userId: string | null) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["favorites", userId ?? "guest"],
    queryFn: async (): Promise<string[]> => {
      if (!userId) return localFavs();
      const { data, error } = await supabase.from("favorites").select("tutor_id").eq("student_id", userId);
      if (error) throw error;
      return (data ?? []).map((r) => r.tutor_id);
    },
  });
  const m = useMutation({
    mutationFn: async ({ tutorId, on }: { tutorId: string; on: boolean }) => {
      if (!userId) {
        const cur = new Set(localFavs());
        if (on) cur.add(tutorId);
        else cur.delete(tutorId);
        setLocalFavs([...cur]);
        return;
      }
      if (on) {
        const { error } = await supabase.from("favorites").insert({ student_id: userId, tutor_id: tutorId });
        if (error && error.code !== "23505") throw error;
      } else {
        const { error } = await supabase.from("favorites").delete().eq("student_id", userId).eq("tutor_id", tutorId);
        if (error) throw error;
      }
    },
    onMutate: ({ tutorId, on }) => {
      const key = ["favorites", userId ?? "guest"];
      const prev = qc.getQueryData<string[]>(key) ?? [];
      qc.setQueryData(key, on ? [...new Set([...prev, tutorId])] : prev.filter((x) => x !== tutorId));
      return { prev, key };
    },
    onError: (_e, _v, ctx) => {
      if (ctx) qc.setQueryData(ctx.key, ctx.prev);
      toast(document.documentElement.lang === "ka" ? "ფავორიტი ვერ შეინახა — სცადე ხელახლა" : "Couldn’t save favourite — please try again");
    },
  });
  return { favs: new Set(q.data ?? []), toggle: m.mutate };
}

/** Move guest favorites into the account after sign-in. */
export async function syncLocalFavs(userId: string) {
  const ids = localFavs();
  if (!ids.length) return;
  await supabase.from("favorites").upsert(
    ids.map((tutor_id) => ({ student_id: userId, tutor_id })),
    { onConflict: "student_id,tutor_id", ignoreDuplicates: true },
  );
  setLocalFavs([]);
}

export function bio(t: Tutor, lang: "ka" | "en") {
  const own = lang === "ka" ? t.bio_ka : t.bio_en;
  if (own) return own;
  const strip = (s: string) => s.replace(/^[„“"]|[“”"]$/g, "");
  return lang === "ka"
    ? `${strip(t.intro_subtitle_ka)} ${t.credential_ka}. პირველ საცდელ გაკვეთილზე გავარკვევთ, სად ხარ ახლა და რა გზით მივალთ მიზნამდე.`
    : `${strip(t.intro_subtitle_en)} ${t.credential_en}. In the first trial lesson we work out where you are now and which road gets you to your goal.`;
}
