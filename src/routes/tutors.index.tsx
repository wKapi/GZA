import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { TutorCard } from "@/components/TutorCard";
import { L, Shell, useLang, useSession } from "@/lib/gza";
import { lowestPerLesson, offersFor, offersQuery, tiersQuery } from "@/lib/packages";
import { CATS, LANGS, nextSlot, rulesQuery, subjectsQuery, tutorsQuery, useFavorites, type Tutor } from "@/lib/tutors";

type Search = {
  q?: string | undefined;
  cat?: string | undefined;
  subject?: string | undefined;
  min?: number | undefined;
  max?: number | undefined;
  avail?: string | undefined;
  lang?: string | undefined;
  rating?: number | undefined;
  top?: boolean | undefined;
  pkg?: boolean | undefined;
  sort?: string | undefined;
  page?: number | undefined;
};

const str = (v: unknown) => (typeof v === "string" && v ? v.slice(0, 120) : undefined);
const num = (v: unknown) => (v === undefined || v === "" || isNaN(Number(v)) ? undefined : Number(v));

export const Route = createFileRoute("/tutors/")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    q: str(s["q"]),
    cat: str(s["cat"]),
    subject: str(s["subject"]),
    min: num(s["min"]),
    max: num(s["max"]),
    avail: str(s["avail"]),
    lang: str(s["lang"]),
    rating: num(s["rating"]),
    top: s["top"] === true || s["top"] === "true" || s["top"] === "1" ? true : undefined,
    pkg: s["pkg"] === true || s["pkg"] === "1" || s["pkg"] === 1 ? true : undefined,
    sort: str(s["sort"]),
    page: num(s["page"]),
  }),
  head: () => ({
    meta: [
      { title: "Find a tutor in Georgia · Gza" },
      { name: "description", content: "Search verified tutors and coaches by subject, price, language and availability. 1-on-1 online lessons in Georgian and English." },
      { property: "og:title", content: "Find a tutor in Georgia · Gza" },
      { property: "og:description", content: "Search verified tutors by subject, price, language and availability." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TutorsPage,
});

const AVAIL = [
  { id: "today", ka: "დღეს", en: "Today" },
  { id: "week", ka: "ამ კვირაში", en: "This week" },
  { id: "eve", ka: "საღამოობით", en: "Evenings" },
  { id: "wkd", ka: "შაბათ-კვირას", en: "Weekends" },
  { id: "morn", ka: "დილით", en: "Mornings" },
];
const SORTS = [
  { id: "rec", ka: "რეკომენდებული", en: "Recommended" },
  { id: "lo", ka: "ფასი: იაფიდან", en: "Price: low to high" },
  { id: "hi", ka: "ფასი: ძვირიდან", en: "Price: high to low" },
  { id: "rating", ka: "შეფასება", en: "Rating" },
  { id: "lessons", ka: "ყველაზე მეტი გაკვეთილი", en: "Most lessons" },
  { id: "per", ka: "ყველაზე დაბალი ფასი გაკვეთილზე", en: "Lowest price per lesson" },
];
const PER = 12;

function TutorsPage() {
  const s = Route.useSearch();
  const navigate = useNavigate({ from: "/tutors/" });
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const { user } = useSession();
  const tq = useQuery(tutorsQuery());
  const oq = useQuery(offersQuery());
  const tiq = useQuery(tiersQuery());
  const sq = useQuery(subjectsQuery());
  const rq = useQuery(rulesQuery());
  const { favs, toggle } = useFavorites(user?.id ?? null);
  const [sheet, setSheet] = useState(false);
  const [qv, setQv] = useState(s.q ?? "");
  const [subjFilter, setSubjFilter] = useState("");

  const set = (patch: Partial<Search>) => {
    const go = () =>
      navigate({ search: (prev: Search) => ({ ...prev, ...patch, page: patch.page ?? undefined }), replace: true, resetScroll: false });
    const d = document as Document & { startViewTransition?: (f: () => void) => void };
    if (d.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) d.startViewTransition(go);
    else go();
  };

  // debounce text query 250 ms
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const id = setTimeout(() => set({ q: qv.trim() || undefined }), 250);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qv]);

  const subjects = sq.data ?? [];
  const rules = rq.data ?? [];
  const selSubj = s.subject ? s.subject.split(",") : [];
  const selAvail = s.avail ? s.avail.split(",") : [];
  const selLang = s.lang ? s.lang.split(",") : [];
  const min = s.min ?? 20;
  const max = s.max ?? 120;

  const slotMap = useMemo(() => {
    const m = new Map<string, ReturnType<typeof nextSlot>>();
    (tq.data ?? []).forEach((t) => m.set(t.id, nextSlot(rules, t.id)));
    return m;
  }, [tq.data, rules]);

  const pkgMap = useMemo(() => {
    const m = new Map<string, number | null>();
    (tq.data ?? []).forEach((t) => m.set(t.id, lowestPerLesson(offersFor(t, oq.data ?? [], tiq.data ?? []))));
    return m;
  }, [tq.data, oq.data, tiq.data]);
  const eff = (t: Tutor) => Math.min(t.price_gel * 100, pkgMap.get(t.id) ?? Infinity);

  const list = useMemo(() => {
    const all = tq.data ?? [];
    const needle = (s.q ?? "").toLowerCase();
    const subjIds = subjects.filter((x) => selSubj.includes(x.slug)).map((x) => x.id);
    let r = all.filter((t) => {
      if (needle) {
        const hay = [t.name_ka, t.name_en, t.headline_ka, t.headline_en, t.credential_ka, t.credential_en,
          ...subjects.filter((x) => t.subject_ids.includes(x.id)).flatMap((x) => [x.name_ka, x.name_en])].join(" ").toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      if (s.cat && s.cat !== "all" && t.category !== s.cat) return false;
      if (subjIds.length && !t.subject_ids.some((id) => subjIds.includes(id))) return false;
      if (t.price_gel < min || t.price_gel > max) return false;
      if (selLang.length && !selLang.some((l) => t.languages.includes(l))) return false;
      if (s.rating && Number(t.rating_avg) < s.rating) return false;
      if (s.top && !t.is_top5) return false;
      if (s.pkg && pkgMap.get(t.id) == null) return false;
      for (const a of selAvail) {
        const ns = slotMap.get(t.id);
        if (a === "today" && !ns?.today) return false;
        if (a === "week" && (!ns || ns.inDays > 6)) return false;
        if (["eve", "wkd", "morn"].includes(a) && !t.time_windows.includes(a)) return false;
      }
      return true;
    });
    const recScore = (t: Tutor) =>
      (t.is_top5 ? 1000 : 0) + Number(t.rating_avg) * Math.log10(t.rating_count + 1) * 10 - (slotMap.get(t.id)?.inDays ?? 14);
    const sort = s.sort ?? "rec";
    r = [...r].sort((a, b) =>
      sort === "lo" ? a.price_gel - b.price_gel
      : sort === "hi" ? b.price_gel - a.price_gel
      : sort === "rating" ? Number(b.rating_avg) - Number(a.rating_avg) || b.rating_count - a.rating_count
      : sort === "lessons" ? b.lessons_count - a.lessons_count
      : sort === "per" ? eff(a) - eff(b)
      : recScore(b) - recScore(a),
    );
    return r;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tq.data, subjects, s, min, max, selSubj, selLang, selAvail, slotMap, pkgMap]);

  const page = s.page ?? 1;
  const shown = list.slice(0, page * PER);
  const toggleIn = (arr: string[], v: string) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const joined = (a: string[]) => (a.length ? a.join(",") : undefined);

  const chips: { label: string; clear: Partial<Search> }[] = [];
  if (s.q) chips.push({ label: `“${s.q}”`, clear: { q: undefined } });
  if (s.cat && s.cat !== "all") { const c = CATS.find((x) => x.id === s.cat); if (c) chips.push({ label: tr(c.ka, c.en), clear: { cat: undefined } }); }
  selSubj.forEach((sl) => { const x = subjects.find((y) => y.slug === sl); if (x) chips.push({ label: tr(x.name_ka, x.name_en), clear: { subject: joined(selSubj.filter((z) => z !== sl)) } }); });
  if (s.min || s.max) chips.push({ label: `${min}–${max} ₾`, clear: { min: undefined, max: undefined } });
  selAvail.forEach((a) => { const x = AVAIL.find((y) => y.id === a); if (x) chips.push({ label: tr(x.ka, x.en), clear: { avail: joined(selAvail.filter((z) => z !== a)) } }); });
  selLang.forEach((l) => chips.push({ label: l, clear: { lang: joined(selLang.filter((z) => z !== l)) } }));
  if (s.rating) chips.push({ label: `${s.rating}+ ★`, clear: { rating: undefined } });
  if (s.top) chips.push({ label: "TOP 5%", clear: { top: undefined } });

  const clearAll = () => {
    setQv("");
    navigate({ search: {}, replace: true, resetScroll: false });
  };

  const total = tq.data?.length ?? 0;
  const err = tq.error || sq.error || rq.error;

  return (
    <Shell>
      <div className="wrap">
        <div className="find__head">
          <span className="label">
            <L ka="მასწავლებლის პოვნა" en="Find a tutor" />
          </span>
          <h1>
            <L ka={<>{total} მასწავლებელი, ვინც <em>უკვე გაიარა.</em></>} en={<>{total} tutors who’ve <em>been there.</em></>} />
          </h1>
          <form className="find__q" role="search" onSubmit={(e) => { e.preventDefault(); set({ q: qv.trim() || undefined }); }}>
            <input
              className="inp"
              type="search"
              value={qv}
              onChange={(e) => setQv(e.target.value)}
              placeholder={tr("საგანი, სახელი ან კვალიფიკაცია", "Subject, tutor name or credential")}
              aria-label={tr("ძებნა", "Search")}
              maxLength={120}
            />
            <button className="btn btn--brand" type="submit">
              <L ka="ძებნა" en="Search" />
            </button>
          </form>
        </div>

        <div className="find">
          {sheet && <div className="scrim" onClick={() => setSheet(false)} />}
          <aside className={`filters${sheet ? " open" : ""}`} aria-label={tr("ფილტრები", "Filters")}>
            <div>
              <h3><L ka="კატეგორია" en="Category" /></h3>
              <div className="chips">
                {CATS.map((c) => (
                  <button key={c.id} type="button" className="chip" aria-pressed={(s.cat ?? "all") === c.id} onClick={() => set({ cat: c.id === "all" ? undefined : c.id })}>
                    <L ka={c.ka} en={c.en} />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <h3><L ka="საგანი" en="Subject" /></h3>
              <input className="inp" style={{ height: 40, marginBottom: 8 }} value={subjFilter} onChange={(e) => setSubjFilter(e.target.value)} placeholder={tr("საგნის ძებნა", "Find a subject")} aria-label={tr("საგნის ძებნა", "Find a subject")} />
              <div className="chips">
                {subjects
                  .filter((x) => !subjFilter || (x.name_ka + x.name_en).toLowerCase().includes(subjFilter.toLowerCase()))
                  .map((x) => (
                    <button key={x.id} type="button" className="chip" aria-pressed={selSubj.includes(x.slug)} onClick={() => set({ subject: joined(toggleIn(selSubj, x.slug)) })}>
                      <L ka={x.name_ka} en={x.name_en} />
                    </button>
                  ))}
              </div>
            </div>
            <div className="range">
              <h3><L ka="ფასი 50 წუთზე" en="Price per 50 min" /></h3>
              <div className="vals"><span className="num">{min} ₾</span><span className="num">{max} ₾</span></div>
              <input type="range" min={20} max={120} step={5} value={min} aria-label={tr("მინიმალური ფასი", "Minimum price")} onChange={(e) => set({ min: Math.min(Number(e.target.value), max) === 20 ? undefined : Math.min(Number(e.target.value), max) })} />
              <input type="range" min={20} max={120} step={5} value={max} aria-label={tr("მაქსიმალური ფასი", "Maximum price")} onChange={(e) => set({ max: Math.max(Number(e.target.value), min) === 120 ? undefined : Math.max(Number(e.target.value), min) })} />
            </div>
            <div>
              <h3><L ka="ხელმისაწვდომობა" en="Availability" /></h3>
              <div className="chips">
                {AVAIL.map((a) => (
                  <button key={a.id} type="button" className="chip" aria-pressed={selAvail.includes(a.id)} onClick={() => set({ avail: joined(toggleIn(selAvail, a.id)) })}>
                    <L ka={a.ka} en={a.en} />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <h3><L ka="საუბრობს" en="Language spoken" /></h3>
              <div className="chips">
                {LANGS.map((l) => (
                  <button key={l} type="button" className="chip" aria-pressed={selLang.includes(l)} onClick={() => set({ lang: joined(toggleIn(selLang, l)) })}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <h3><L ka="შეფასება" en="Rating" /></h3>
              <div className="chips" role="radiogroup">
                {[undefined, 4.5, 4.8, 5].map((r) => (
                  <button key={String(r)} type="button" role="radio" className="chip" aria-checked={s.rating === r} aria-pressed={s.rating === r} onClick={() => set({ rating: r })}>
                    {r ? `${r}+ ★` : tr("ნებისმიერი", "Any")}
                  </button>
                ))}
              </div>
            </div>
            <label className="check">
              <input type="checkbox" checked={!!s.top} onChange={(e) => set({ top: e.target.checked || undefined })} />
              <span><L ka="მხოლოდ TOP 5%" en="Top 5% only" /></span>
            </label>
            <label className="check">
              <input type="checkbox" checked={!!s.pkg} onChange={(e) => set({ pkg: e.target.checked || undefined })} />
              <span><L ka="სთავაზობს პაკეტებს" en="Offers packages" /></span>
            </label>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn--ghost btn--sm" type="button" onClick={clearAll}>
                <L ka="ყველაფრის გასუფთავება" en="Clear all" />
              </button>
              {sheet && (
                <button className="btn btn--sm" type="button" onClick={() => setSheet(false)}>
                  <L ka={`ჩვენება (${list.length})`} en={`Show ${list.length}`} />
                </button>
              )}
            </div>
          </aside>

          <div>
            <div className="find__bar">
              <span className="count" aria-live="polite">
                <L ka={`${list.length} მასწავლებელი მოიძებნა`} en={`${list.length} tutors found`} />
              </span>
              <span style={{ display: "flex", gap: 8 }}>
                <button className="btn btn--ghost btn--sm filters-btn" type="button" onClick={() => setSheet(true)}>
                  <L ka="ფილტრები" en="Filters" />
                </button>
                <select className="sel" value={s.sort ?? "rec"} onChange={(e) => set({ sort: e.target.value === "rec" ? undefined : e.target.value })} aria-label={tr("დალაგება", "Sort")}>
                  {SORTS.map((o) => (
                    <option key={o.id} value={o.id}>{tr(o.ka, o.en)}</option>
                  ))}
                </select>
              </span>
            </div>
            {chips.length > 0 && (
              <div className="active-chips" style={{ marginBottom: 16 }}>
                {chips.map((c) => (
                  <button key={c.label} type="button" onClick={() => set(c.clear)} aria-label={tr("მოხსნა: ", "Remove: ") + c.label}>
                    {c.label} ×
                  </button>
                ))}
              </div>
            )}

            {err ? (
              <div className="empty">
                <b><L ka="სია ვერ ჩაიტვირთა" en="We couldn’t load tutors" /></b>
                <button className="btn btn--sm" type="button" onClick={() => tq.refetch()}>
                  <L ka="თავიდან ცდა" en="Try again" />
                </button>
              </div>
            ) : tq.isLoading ? (
              <div className="rgrid">{[0, 1, 2].map((i) => <div key={i} className="skel" />)}</div>
            ) : list.length === 0 ? (
              <div className="empty">
                <b><L ka="ყველა ამ პირობით ჯერ არავინაა." en="Nobody matches all of that yet." /></b>
                {chips.length > 0 && (
                  <div className="active-chips">
                    {chips.slice(0, 3).map((c) => (
                      <button key={c.label} type="button" onClick={() => set(c.clear)}>{c.label} ×</button>
                    ))}
                  </div>
                )}
                <a className="btn btn--brand btn--sm" href="/#match">
                  <L ka="მოგიძებნით ჩვენ" en="Let us match you" />
                </a>
              </div>
            ) : (
              <>
                <div className="rgrid">
                  {shown.map((t) => (
                    <TutorCard key={t.id} t={t} pkgFrom={pkgMap.get(t.id) ?? null} slot={slotMap.get(t.id) ?? null} saved={favs.has(t.id)} onToggleSave={(on) => toggle({ tutorId: t.id, on })} />
                  ))}
                </div>
                {shown.length < list.length && (
                  <div style={{ textAlign: "center", marginTop: 32 }}>
                    <button className="btn btn--ghost btn--lg" type="button" onClick={() => set({ page: page + 1 })}>
                      <L ka="მეტის ჩვენება" en="Load more" />
                    </button>
                  </div>
                )}
              </>
            )}
            {!user && favs.size > 0 && (
              <p style={{ marginTop: 24, fontSize: "var(--t-sm)", color: "var(--muted)" }}>
                <L ka="შენახულები ამ ბრაუზერშია. " en="Your saved tutors live in this browser for now. " />
                <Link to="/signup" style={{ color: "var(--acc)" }}>
                  <L ka="შექმენი ანგარიში, რომ არ დაიკარგოს." en="Create an account to keep them." />
                </Link>
              </p>
            )}
          </div>
        </div>
      </div>
    </Shell>
  );
}
