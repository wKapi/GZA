/* Connects the home page script to the backend and the router. */
import { supabase } from "@/integrations/supabase/client";
import { localFavs } from "@/lib/tutors";

type Bridge = {
  tutors: () => Promise<Record<string, unknown>[]>;
  stats: () => Promise<{ reviews: { rating: number; body_ka: string | null; body_en: string | null; author_ka: string; author_en: string }[]; subjects: { name_ka: string; name_en: string; tutor_count: number }[] }>;
  isFav: (slug: string) => boolean;
  fav: (slug: string, on: boolean) => void;
  go: (path: string) => void;
  subscribe: (email: string, lang: string) => void;
  pkgCard?: (slug: string, budget: number) => string;
  quiz: (a: { cat?: string; level?: string; time?: string; budget?: number | string; slug: string; score: number }) => void;
};

export function installGzaBridge() {
  const w = window as unknown as { __gzaBridge?: Bridge };
  const idBySlug = new Map<string, string>();
  const favIds = new Set<string>(localFavs());
  let userId: string | null = null;

  const refreshHearts = () =>
    document.querySelectorAll<HTMLElement>("#grid .card").forEach((c) => {
      const id = idBySlug.get(c.dataset["id"] ?? "");
      c.querySelector(".heart")?.setAttribute("aria-pressed", String(!!id && favIds.has(id)));
    });

  const prices = new Map<string, { price: number; ka: string; en: string; id: string }>();
  const best = new Map<string, number>(); // tutor id -> best per-lesson tetri (12-lesson preferred)
  void (async () => {
    const [{ data: tt }, { data: oo }] = await Promise.all([
      supabase.from("tutors").select("id, slug, price_gel, name_ka, name_en, packages_paused"),
      supabase.from("tutor_package_offers").select("tutor_id, tier, discount_pct").eq("enabled", true),
    ]);
    const L = { starter: 4, steady: 8, monthly: 12 } as Record<string, number>;
    (tt ?? []).forEach((t) => prices.set(t.slug, { price: t.price_gel, ka: t.name_ka, en: t.name_en, id: t.id }));
    (oo ?? []).forEach((o) => {
      const t = (tt ?? []).find((x) => x.id === o.tutor_id);
      if (!t || t.packages_paused || !L[o.tier]) return;
      const per = t.price_gel * (100 - o.discount_pct);
      if (!best.has(t.id) || per < best.get(t.id)!) best.set(t.id, per);
    });
    setupPace(prices, (oo ?? []));
  })();

  (async () => {
    const [{ data: t }, { data: s }] = await Promise.all([
      supabase.from("tutors").select("id, slug"),
      supabase.auth.getSession(),
    ]);
    (t ?? []).forEach((r) => idBySlug.set(r.slug, r.id));
    userId = s.session?.user.id ?? null;
    if (userId) {
      favIds.clear();
      const { data } = await supabase.from("favorites").select("tutor_id").eq("student_id", userId);
      (data ?? []).forEach((r) => favIds.add(r.tutor_id));
    }
    refreshHearts();
  })();

  w.__gzaBridge = {
    stats: async () => {
      const [{ data: r }, { data: s }] = await Promise.all([
        supabase.from("reviews").select("rating, body_ka, body_en, author_ka, author_en, featured").is("removed_at", null).order("featured", { ascending: false }).order("created_at", { ascending: false }).limit(1000),
        supabase.from("subjects").select("name_ka, name_en, tutor_count"),
      ]);
      return { reviews: r ?? [], subjects: s ?? [] };
    },
    tutors: async () => {
      const { data } = await supabase
        .from("tutors")
        .select("slug, avatar_key, name_ka, name_en, category, headline_ka, headline_en, credential_ka, credential_en, intro_subtitle_ka, intro_subtitle_en, price_gel, languages, time_windows, is_top5, rating_avg, rating_count, lessons_count, sort_order")
        .in("status", ["live", "paused"])
        .order("sort_order");
      return (data ?? []).map((t) => ({
        id: t.slug, avatar_key: t.avatar_key, ka: t.name_ka, en: t.name_en, cat: t.category,
        subj: [t.headline_ka, t.headline_en], cred: [t.credential_ka, t.credential_en],
        sub: [t.intro_subtitle_ka || t.headline_ka, t.intro_subtitle_en || t.headline_en],
        price: t.price_gel, rating: Number(t.rating_avg) || 0, rev: t.rating_count, lessons: t.lessons_count,
        langs: t.languages ?? [], times: t.time_windows ?? [], top: t.is_top5, now: false,
        slot: ["საცდელი ხელმისაწვდომია", "Trial available"],
      }));
    },
    isFav: (slug) => {
      const id = idBySlug.get(slug);
      return !!id && favIds.has(id);
    },
    fav: async (slug, on) => {
      const id = idBySlug.get(slug);
      if (!id) return;
      if (on) favIds.add(id);
      else favIds.delete(id);
      if (userId) {
        if (on) await supabase.from("favorites").insert({ student_id: userId, tutor_id: id });
        else await supabase.from("favorites").delete().eq("student_id", userId).eq("tutor_id", id);
      } else {
        try {
          localStorage.setItem("gza-favs", JSON.stringify([...favIds]));
        } catch {
          /* ignore */
        }
      }
    },
    go: (path) => {
      window.location.href = path;
    },
    subscribe: (email, lang) => {
      void supabase
        .from("newsletter_subscribers")
        .insert({ email: email.toLowerCase().slice(0, 254), language: lang === "en" ? "en" : "ka" });
    },
    pkgCard: (slug, budget) => {
      const t = prices.get(slug);
      const per = t ? best.get(t.id) : undefined;
      if (!t || per === undefined) return "";
      const p = (per / 100).toFixed(2);
      const hot = budget < t.price && budget * 100 >= per;
      return `<div class="pkq"${hot ? ' data-hot="1"' : ""}><b><span lang="ka">აპირებ ხანგრძლივად სწავლას?</span><span lang="en">Planning to stick with it?</span></b>
        <span><span lang="ka">პაკეტით ${t.ka.split(" ")[0]}სთან გაკვეთილი ${p} ₾ ჯდება.</span><span lang="en">With a package, lessons with ${t.en.split(" ")[0]} cost ${p} ₾ each.</span></span>
        <a class="btn btn--sm" href="/tutors/${slug}?tab=packages"><span lang="ka">პაკეტების ნახვა</span><span lang="en">See packages</span></a></div>`;
    },
    quiz: (a) => {
      void supabase.from("quiz_responses").insert({
        user_id: userId,
        cat: String(a.cat ?? "all").slice(0, 20),
        level: a.level ? String(a.level).slice(0, 20) : null,
        time_pref: a.time ? String(a.time).slice(0, 20) : null,
        budget: a.budget != null ? String(a.budget).slice(0, 20) : null,
        top_match_slug: a.slug.slice(0, 40),
        score: Math.round(a.score),
      });
    },
  };
}

function setupPace(prices: Map<string, { price: number; ka: string; en: string; id: string }>, offers: { tutor_id: string; tier: string; discount_pct: number }[]) {
  const cards = document.querySelectorAll<HTMLElement>("#pace .pace__c");
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("on"); io.unobserve(e.target); } }), { threshold: 0.6 });
  cards.forEach((c) => io.observe(c));
  const chips = document.getElementById("paceChips");
  const line = document.getElementById("paceLine");
  if (!chips || !line) return;
  const picks = ["nino", "levan", "tamar"].map((s) => [...prices.keys()].find((k) => k.startsWith(s))).filter(Boolean) as string[];
  const show = (slug: string, animate: boolean) => {
    const t = prices.get(slug)!;
    const o = offers.find((x) => x.tutor_id === t.id && x.tier === "monthly");
    const d = o?.discount_pct ?? 15;
    const total = 12 * t.price * (100 - d);
    const per = total / 12;
    const save = 12 * t.price * 100 - total;
    chips.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset["s"] === slug)));
    const f = (x: number) => (x / 100).toFixed(2).replace(/\.00$/, "");
    const render = (pp: number) => {
      line.innerHTML = `<span lang="ka">${t.ka.split(" ")[0]}სთან (${t.price} ₾): 12 გაკვეთილი = ${f(total)} ₾, ანუ <b class="num">${(pp / 100).toFixed(2)} ₾</b> თითო. დაზოგავ ${f(save)} ₾-ს.</span><span lang="en">With ${t.en.split(" ")[0]} (${t.price} ₾): 12 lessons = ${f(total)} ₾. That’s <b class="num">${(pp / 100).toFixed(2)} ₾</b> each, you save ${f(save)} ₾.</span>`;
    };
    const rm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!animate || rm) return render(per);
    const s0 = performance.now(), from = t.price * 100;
    const tick = (n: number) => { const k = Math.min(1, (n - s0) / 350); render(from + (per - from) * k); if (k < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  };
  chips.innerHTML = picks.map((s) => { const t = prices.get(s)!; return `<button type="button" class="chip" data-s="${s}" role="radio"><span lang="ka">${t.ka.split(" ")[0]}</span><span lang="en">${t.en.split(" ")[0]}</span></button>`; }).join("");
  chips.addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest("button"); if (b?.dataset["s"]) show(b.dataset["s"], true); });
  if (picks[0]) show(picks[0], false);
}
