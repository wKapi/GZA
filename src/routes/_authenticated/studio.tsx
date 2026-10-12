import { createFileRoute, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { L, setLang, toast, toggleTheme, useLang } from "@/lib/gza";
import { myTutorQuery, studentsQuery, StudioCtx, type StudioTutor } from "@/lib/studio";
import "@/gza/studio.css";
import { applyDisplay, readDisplay } from "@/lib/display";

export const Route = createFileRoute("/_authenticated/studio")({
  head: () => ({
    meta: [
      { title: "Gza Studio · Your teaching business" },
      { name: "description", content: "Run your lessons, calendar, students and messages in one place." },
      { property: "og:title", content: "Gza Studio" },
      { property: "og:description", content: "The Gza teacher workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: StudioLayout,
});

const I = {
  today: "M3 12h4l3-8 4 16 3-8h4",
  cal: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  students: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-6 7-6s7 2 7 6M17 11a3 3 0 1 0 0-6M22 20c0-3-2-5-5-5",
  inbox: "M4 5h16v11H8l-4 4z",
  lessons: "M5 4h11l3 3v13H5zM9 10h7M9 14h7",
  plans: "M4 5h16M4 12h10M4 19h7M17 15l2 2 4-4",
  hw: "M9 11l3 3 8-8M20 12v7H4V5h11",
  lib: "M4 4h5v16H4zM10 4h4v16h-4zM15 5l4-1 3 15-4 1z",
  avail: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  money: "M3 7h18v10H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  home: "M3 11l9-7 9 7v9H3z",
};
const Ico = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

const NAV: { to: string; ka: string; en: string; icon: string }[] = [
  { to: "/studio", ka: "დღეს", en: "Today", icon: I.today },
  { to: "/studio/calendar", ka: "კალენდარი", en: "Calendar", icon: I.cal },
  { to: "/studio/students", ka: "მოსწავლეები", en: "Students", icon: I.students },
  { to: "/studio/inbox", ka: "შეტყობინებები", en: "Inbox", icon: I.inbox },
  { to: "/studio/lessons", ka: "გაკვეთილები", en: "Lessons", icon: I.lessons },
  { to: "/studio/plans", ka: "გეგმები", en: "Plans", icon: I.plans },
  { to: "/studio/homework", ka: "დავალებები", en: "Homework", icon: I.hw },
  { to: "/studio/library", ka: "ბიბლიოთეკა", en: "Library", icon: I.lib },
  { to: "/studio/availability", ka: "ხელმისაწვდომობა", en: "Availability", icon: I.avail },
];

const BIZ: { to: string; ka: string; en: string; icon: string }[] = [
  { to: "/studio/packages", ka: "პაკეტები", en: "Packages", icon: I.lib },
  { to: "/studio/pricing", ka: "ფასები", en: "Pricing", icon: I.money },
  { to: "/studio/growth", ka: "ზრდა", en: "Growth", icon: "M3 17l6-6 4 4 8-8M15 7h6v6" },
  { to: "/studio/reviews", ka: "შეფასებები", en: "Reviews", icon: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" },
  { to: "/studio/profile", ka: "პროფილის სტუდია", en: "Profile studio", icon: I.home },
];

const MONEY: { to: string; ka: string; en: string; icon: string }[] = [
  { to: "/studio/analytics", ka: "ანალიტიკა", en: "Analytics", icon: "M4 20V10M10 20V4M16 20v-7M22 20H2" },
  { to: "/studio/quality", ka: "ხარისხი", en: "Quality", icon: "M12 2l3 6 6 1-4.5 4 1 6.5L12 16l-5.5 3.5 1-6.5L3 9l6-1z" },
  { to: "/studio/earnings", ka: "შემოსავალი", en: "Earnings", icon: I.money },
  { to: "/studio/payouts", ka: "გადარიცხვები", en: "Payouts", icon: "M3 10h18M5 10v8M10 10v8M14 10v8M19 10v8M2 20h20M12 3l9 5H3z" },
  { to: "/studio/taxes", ka: "გადასახადები", en: "Taxes", icon: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6" },
];

const HELP: { to: string; ka: string; en: string; icon: string }[] = [
  { to: "/studio/assistant", ka: "AI ასისტენტი", en: "AI assistant", icon: "M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8zM19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z" },
  { to: "/studio/academy", ka: "აკადემია", en: "Academy", icon: "M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5" },
  { to: "/studio/support", ka: "მხარდაჭერა", en: "Support", icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7M12 17h.01" },
  { to: "/studio/settings", ka: "პარამეტრები", en: "Settings", icon: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12l2-1-2-4-2 1-2-2V4h-4v2L9 8 7 7l-2 4 2 1v2l-2 1 2 4 2-1 2 2v2h4v-2l2-2 2 1 2-4-2-1z" },
];

function StudioLayout() {
  const { user } = Route.useRouteContext();
  const q = useQuery(myTutorQuery(user.id));
  const lang = useLang();
  if (q.isLoading) return <div className="studio site" data-lang={lang}><div /><div className="st-content"><div className="skel" /></div></div>;
  if (!q.data) return <Locked lang={lang} />;
  return <Frame tutor={q.data} uid={user.id} />;
}

function Locked({ lang }: { lang: "ka" | "en" }) {
  return (
    <div className="site app" data-lang={lang}>
      <div className="locked">
        <span className="pill pill--brand"><L ka="გზა სტუდია" en="Gza Studio" /></span>
        <h1 style={{ fontFamily: "var(--f-display)", fontStretch: "75%" }}><L ka="შენი სტუდია დამტკიცების შემდეგ გაიხსნება" en="Your Studio opens when you're approved" /></h1>
        <p style={{ color: "var(--muted)" }}><L ka="აქ მართავ დღის გაკვეთილებს, კალენდარს, მოსწავლეებს და შეტყობინებებს." en="This is where you'll run today's lessons, your calendar, students and messages." /></p>
        <Link className="btn btn--brand" to="/teach"><L ka="განაცხადის სტატუსი" en="Application status" /></Link>
        <a href="/" className="lnk"><L ka="მთავარი" en="Home" /></a>
      </div>
    </div>
  );
}

function Frame({ tutor, uid }: { tutor: StudioTutor; uid: string }) {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const qc = useQueryClient();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [rail, setRail] = useState(false);
  const [pal, setPal] = useState(false);
  const [more, setMore] = useState(false);
  const st = useQuery(studentsQuery());
  const unread = (st.data ?? []).reduce((s, x) => s + x.unread, 0);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPal((v) => !v); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  useEffect(() => setMore(false), [path]);
  useEffect(() => applyDisplay(readDisplay()), []);

  // live unread badge
  useEffect(() => {
    const ch = supabase.channel(`studio-msg-${tutor.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages", filter: `tutor_id=eq.${tutor.id}` }, () => {
        qc.invalidateQueries({ queryKey: ["studio-students"] });
        qc.invalidateQueries({ queryKey: ["thread"] });
      }).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [tutor.id, qc]);

  const cur = [...NAV, ...BIZ, ...MONEY, ...HELP].slice().reverse().find((n) => path === n.to || path.startsWith(n.to + "/"));
  const toggleAcc = async () => {
    const { error } = await supabase.rpc("set_accepting", { _on: !tutor.accepting_students });
    if (error) return toast(tr("ვერ შეინახა", "Couldn’t save"));
    toast(!tutor.accepting_students ? tr("ახალ მოსწავლეებს იღებ", "You're accepting new students") : tr("ახალი მოსწავლეებისთვის დამალულია", "Hidden from new students"));
    qc.invalidateQueries({ queryKey: ["studio-tutor"] });
  };
  const badge = (to: string) => (to === "/studio/inbox" && unread ? <b className="badge">{unread}</b> : null);

  return (
    <StudioCtx.Provider value={{ tutor, uid }}>
      <div className={`studio site${rail ? " rail" : ""}`} data-lang={lang}>
        <aside className="st-side">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <Link to="/studio" className="st-logo"><L ka="გზა" en="gza" /><small><L ka="სტუდია" en="studio" /></small></Link>
            <button className="icon-btn" type="button" onClick={() => setRail(!rail)} aria-label={tr("გვერდითი მენიუს შეკეცვა", "Collapse sidebar")}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d={rail ? "M9 6l6 6-6 6" : "M15 6l-6 6 6 6"} /></svg>
            </button>
          </div>
          <nav className="st-nav" aria-label="Studio">
            <div>
              <h4><L ka="სამუშაო" en="Work" /></h4>
              {NAV.slice(0, 5).map((n) => (
                <Link key={n.to} to={n.to} activeOptions={{ exact: n.to === "/studio" }} title={tr(n.ka, n.en)}><Ico d={n.icon} /><span>{tr(n.ka, n.en)}</span>{badge(n.to)}</Link>
              ))}
            </div>
            <div>
              <h4><L ka="სწავლება" en="Teach" /></h4>
              {NAV.slice(5, 8).map((n) => (
                <Link key={n.to} to={n.to} title={tr(n.ka, n.en)}><Ico d={n.icon} /><span>{tr(n.ka, n.en)}</span></Link>
              ))}
            </div>
            <div>
              <h4><L ka="ანგარიში" en="Account" /></h4>
              <Link to="/studio/availability" title={tr("ხელმისაწვდომობა", "Availability")}><Ico d={I.avail} /><span>{tr("ხელმისაწვდომობა", "Availability")}</span></Link>
              <Link to="/tutors/$slug" params={{ slug: tutor.slug }} title={tr("საჯარო პროფილი", "Public profile")}><Ico d={I.home} /><span>{tr("საჯარო პროფილი", "Public profile")}</span></Link>
            </div>
            <div>
              <h4><L ka="ბიზნესი" en="Business" /></h4>
              {BIZ.map((n) => (
                <Link key={n.to} to={n.to} title={tr(n.ka, n.en)}><Ico d={n.icon} /><span>{tr(n.ka, n.en)}</span></Link>
              ))}
            </div>
            <div>
              <h4><L ka="ანალიტიკა და ფული" en="Insights & money" /></h4>
              {MONEY.map((n) => (
                <Link key={n.to} to={n.to} title={tr(n.ka, n.en)}><Ico d={n.icon} /><span>{tr(n.ka, n.en)}</span></Link>
              ))}
            </div>
            <div>
              <h4><L ka="დახმარება" en="Help" /></h4>
              {HELP.map((n) => (
                <Link key={n.to} to={n.to} title={tr(n.ka, n.en)}><Ico d={n.icon} /><span>{tr(n.ka, n.en)}</span></Link>
              ))}
            </div>
          </nav>
        </aside>
        <div className="st-main">
          <header className="st-top">
            <div className="st-top__t">{cur ? tr(cur.ka, cur.en) : tr("სტუდია", "Studio")}</div>
            <div className="st-top__r">
              <button className="st-k" type="button" onClick={() => setPal(true)} aria-label={tr("ძებნა და ბრძანებები", "Search and commands")}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3-3" /></svg>
                <span><L ka="ძებნა" en="Search" /></span><kbd>⌘K</kbd>
              </button>
              <button className="st-acc" type="button" aria-pressed={tutor.accepting_students} onClick={toggleAcc} title={tr("ახალი მოსწავლეების მიღება", "Accepting new students")}>
                <i /><span>{tutor.accepting_students ? tr("ვიღებ მოსწავლეებს", "Accepting students") : tr("არ ვიღებ", "Not accepting")}</span>
              </button>
              <div className="seg" role="group" aria-label="Language">
                <button type="button" aria-pressed={lang === "ka"} onClick={() => setLang("ka")}>ქარ</button>
                <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>ENG</button>
              </div>
              <button className="icon-btn" type="button" onClick={toggleTheme} aria-label="Theme">
                <svg width="20" height="20" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" /></svg>
              </button>
            </div>
          </header>
          {tutor.status === "paused" && (
            <div className="chat__warn" style={{ margin: "12px var(--gutter) 0" }}><L ka="პროფილი დაპაუზებულია — ახალი ჯავშნები არ მიიღება." en="You're paused — your profile is hidden from new bookings." /></div>
          )}
          <main className="st-content" id="main"><Outlet /></main>
        </div>
        <nav className="st-tabs" aria-label="Studio mobile">
          {NAV.slice(0, 4).map((n) => (
            <Link key={n.to} to={n.to} activeOptions={{ exact: n.to === "/studio" }}><Ico d={n.icon} />{tr(n.ka, n.en)}{badge(n.to)}</Link>
          ))}
          <button type="button" onClick={() => setMore(!more)} aria-expanded={more}><Ico d={I.more} />{tr("მეტი", "More")}</button>
        </nav>
        {more && (
          <div className="st-more">
            <Link to="/studio/lessons">{tr("გაკვეთილები", "Lessons")}</Link>
            <Link to="/studio/plans">{tr("გეგმები", "Plans")}</Link>
            <Link to="/studio/homework">{tr("დავალებები", "Homework")}</Link>
            <Link to="/studio/library">{tr("ბიბლიოთეკა", "Library")}</Link>
            <Link to="/studio/availability">{tr("ხელმისაწვდომობა და წესები", "Availability & rules")}</Link>
            {BIZ.map((n) => <Link key={n.to} to={n.to}>{tr(n.ka, n.en)}</Link>)}
            {[...MONEY, ...HELP].map((n) => <Link key={n.to} to={n.to}>{tr(n.ka, n.en)}</Link>)}
            <a href="/">{tr("მთავარი გვერდი", "Gza home")}</a>
          </div>
        )}
        {pal && <Palette onClose={() => setPal(false)} />}
      </div>
    </StudioCtx.Provider>
  );
}

function Palette({ onClose }: { onClose: () => void }) {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const nav = useNavigate();
  const st = useQuery(studentsQuery());
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const items = useMemo(() => {
    const base: { label: string; hint: string; keys: string; go: () => void }[] = [
      ...[...NAV, ...BIZ, ...MONEY, ...HELP].map((n) => ({ label: tr(n.ka, n.en), hint: tr("გვერდი", "Page"), keys: `${n.ka} ${n.en} open`, go: () => nav({ to: n.to }) })),
      { label: tr("დრო დაბლოკე", "Block time"), hint: tr("მოქმედება", "Action"), keys: "block blokireba დაბლოკვა", go: () => nav({ to: "/studio/calendar" }) },
      { label: tr("შემოსავალი", "Earnings"), hint: tr("გვერდი", "Page"), keys: "earnings money shemosavali შემოსავალი", go: () => nav({ to: "/studio/earnings" }) },
      ...(st.data ?? []).flatMap((s) => [
        { label: s.full_name, hint: tr("მოსწავლე", "Student"), keys: `${s.full_name} ${translit(s.full_name)}`, go: () => nav({ to: "/studio/students/$id", params: { id: s.student_id } }) },
        { label: `${tr("მიწერე", "Message")} ${s.full_name}`, hint: tr("მოქმედება", "Action"), keys: `message write miwere ${s.full_name} ${translit(s.full_name)}`, go: () => nav({ to: "/studio/inbox", search: { s: s.student_id } }) },
      ]),
    ];
    const t = q.trim().toLowerCase();
    if (!t) return base.slice(0, 10);
    return base.filter((x) => fuzzy(`${x.label} ${x.keys}`.toLowerCase(), t)).slice(0, 12);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, st.data, lang]);
  const run = (k: number) => { items[k]?.go(); onClose(); };
  return (
    <div className="pal-scrim" onClick={onClose}>
      <div className="pal" role="dialog" aria-label={tr("ბრძანებები", "Command palette")} onClick={(e) => e.stopPropagation()}>
        <input autoFocus value={q} placeholder={tr("მოძებნე მოსწავლე, გვერდი ან მოქმედება…", "Search students, pages or actions…")}
          onChange={(e) => { setQ(e.target.value); setI(0); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setI((v) => Math.min(items.length - 1, v + 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setI((v) => Math.max(0, v - 1)); }
            if (e.key === "Enter") run(i);
            if (e.key === "Escape") onClose();
          }} />
        <ul role="listbox">
          {items.map((x, k) => (
            <li key={k} role="option" aria-selected={k === i} onMouseEnter={() => setI(k)} onClick={() => run(k)}>
              <span>{x.label}</span><small>{x.hint}</small>
            </li>
          ))}
          {!items.length && <li><small>{tr("ვერაფერი მოიძებნა", "Nothing found")}</small></li>}
        </ul>
      </div>
    </div>
  );
}

function fuzzy(hay: string, needle: string) {
  if (hay.includes(needle)) return true;
  let j = 0;
  for (const c of hay) if (c === needle[j]) j++;
  return j === needle.length;
}
const MAP: Record<string, string> = { ა: "a", ბ: "b", გ: "g", დ: "d", ე: "e", ვ: "v", ზ: "z", თ: "t", ი: "i", კ: "k", ლ: "l", მ: "m", ნ: "n", ო: "o", პ: "p", ჟ: "zh", რ: "r", ს: "s", ტ: "t", უ: "u", ფ: "p", ქ: "k", ღ: "gh", ყ: "q", შ: "sh", ჩ: "ch", ც: "ts", ძ: "dz", წ: "ts", ჭ: "ch", ხ: "kh", ჯ: "j", ჰ: "h" };
const translit = (s: string) => s.replace(/./g, (c) => MAP[c] ?? c);

