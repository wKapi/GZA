import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { L, toast, useLang } from "@/lib/gza";
import { tb } from "@/lib/booking";
import { studentsQuery, studioDataQuery, useStudio, type StudioBooking } from "@/lib/studio";
import { hhmm } from "@/components/StudioUI";
import { LessonPanel } from "@/components/LessonPanel";

export const Route = createFileRoute("/_authenticated/studio/calendar")({
  head: () => ({ meta: [{ title: "Calendar · Gza Studio" }, { name: "description", content: "Your lessons, open hours and blocked time." }, { property: "og:title", content: "Calendar · Gza Studio" }, { property: "og:description", content: "Week and day view of your teaching." }] }),
  component: Calendar,
});

const DAY = 86400_000, TZ = 4 * 3600_000, H0 = 7, H1 = 23, ROW = 22; // px per 30 min
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

function Calendar() {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const { tutor } = useStudio();
  const qc = useQueryClient();
  const d = useQuery(studioDataQuery(tutor.id));
  const st = useQuery(studentsQuery());
  const [view, setView] = useState<"week" | "day">(() => (typeof window !== "undefined" && window.innerWidth < 760 ? "day" : "week"));
  const [anchor, setAnchor] = useState(() => { const t = tb(new Date()); return Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()); });
  const [layers, setLayers] = useState({ lessons: true, avail: true, blocks: true });
  const [open, setOpen] = useState<StudioBooking | null>(null);
  const [, tick] = useState(0);
  useEffect(() => { const i = setInterval(() => tick((x) => x + 1), 60_000); return () => clearInterval(i); }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input,textarea,select")) return;
      if (e.key === "t" || e.key === "T") goToday();
      if (e.key === "ArrowRight") move(1);
      if (e.key === "ArrowLeft") move(-1);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });

  const start = view === "week" ? anchor - ((new Date(anchor).getUTCDay() + 6) % 7) * DAY : anchor; // Monday
  const days = Array.from({ length: view === "week" ? 7 : 1 }, (_, i) => start + i * DAY);
  const move = (n: number) => setAnchor((a) => a + n * (view === "week" ? 7 : 1) * DAY);
  const goToday = () => { const t = tb(new Date()); setAnchor(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate())); };
  const names = new Map((st.data ?? []).map((s) => [s.student_id, s.full_name]));
  const nm = (id: string) => names.get(id) ?? tr("მოსწავლე", "Student");
  const todayKey = (() => { const t = tb(new Date()); return Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()); })();
  const y = (wallMin: number) => ((wallMin - H0 * 60) / 30) * ROW;
  const height = (H1 - H0) * 2 * ROW;

  const addBlock = async (dayKey: number, min: number) => {
    const s = new Date(dayKey + min * 60_000 - TZ);
    if (s.getTime() < Date.now()) return;
    const len = prompt(tr(`დაბლოკე ${hhmm(new Date(dayKey + min * 60_000))}-დან. რამდენი წუთი?`, `Block from ${hhmm(new Date(dayKey + min * 60_000))}. How many minutes?`), "60");
    if (!len) return;
    const m = Math.max(30, Math.min(24 * 60, Number(len) || 60));
    const { error } = await supabase.from("time_blocks").insert({ tutor_id: tutor.id, starts_at: s.toISOString(), ends_at: new Date(s.getTime() + m * 60_000).toISOString(), note: tr("დაბლოკილი", "Blocked") });
    if (error) return toast(tr("ვერ დაიბლოკა", "Couldn’t block"));
    toast(tr("დრო დაიბლოკა — მოსწავლეები ვეღარ დაჯავშნიან", "Time blocked — students can't book it"));
    qc.invalidateQueries({ queryKey: ["studio-data"] }); qc.invalidateQueries({ queryKey: ["busy"] });
  };
  const delBlock = async (id: string) => {
    if (!confirm(tr("წავშალოთ ბლოკი?", "Remove this block?"))) return;
    await supabase.from("time_blocks").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["studio-data"] }); qc.invalidateQueries({ queryKey: ["busy"] });
  };
  const exportIcs = () => {
    if (!d.data) return;
    const from = start - TZ, to = start + days.length * DAY - TZ;
    const f = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const ev = d.data.bookings.filter((b) => ["confirmed", "completed"].includes(b.status) && Date.parse(b.starts_at) >= from && Date.parse(b.starts_at) < to)
      .map((b) => `BEGIN:VEVENT\r\nUID:${b.id}@gza\r\nDTSTAMP:${f(new Date().toISOString())}\r\nDTSTART:${f(b.starts_at)}\r\nDTEND:${f(b.ends_at)}\r\nSUMMARY:Gza · ${nm(b.student_id)}\r\nEND:VEVENT`).join("\r\n");
    const blob = new Blob([`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Gza//Studio//EN\r\n${ev}\r\nEND:VCALENDAR`], { type: "text/calendar" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "gza-week.ics"; a.click();
  };

  if (!d.data) return <div className="skel" />;
  const { bookings, rules, blocks, packages } = d.data;
  const label = view === "week"
    ? `${new Date(start).toLocaleDateString(lang === "ka" ? "ka-GE" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" })} – ${new Date(start + 6 * DAY).toLocaleDateString(lang === "ka" ? "ka-GE" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}`
    : new Date(start).toLocaleDateString(lang === "ka" ? "ka-GE" : "en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

  return (
    <>
      <div className="cal-bar">
        <div>
          <button className="btn btn--ghost btn--sm" type="button" onClick={() => move(-1)} aria-label={tr("წინა", "Previous")}>←</button>
          <button className="btn btn--sm" type="button" onClick={goToday} title="T"><L ka="დღეს" en="Today" /></button>
          <button className="btn btn--ghost btn--sm" type="button" onClick={() => move(1)} aria-label={tr("შემდეგი", "Next")}>→</button>
          <b style={{ marginLeft: 6 }}>{label}</b>
        </div>
        <div>
          <div className="seg" role="group" aria-label="View">
            <button type="button" aria-pressed={view === "day"} onClick={() => setView("day")}>{tr("დღე", "Day")}</button>
            <button type="button" aria-pressed={view === "week"} onClick={() => setView("week")}>{tr("კვირა", "Week")}</button>
          </div>
        </div>
      </div>
      <div className="chips">
        {([["lessons", "გაკვეთილები", "Lessons"], ["avail", "ღია საათები", "Availability"], ["blocks", "დაბლოკილი", "Blocked time"]] as const).map(([k, ka, en]) => (
          <button key={k} type="button" className="chip" aria-pressed={layers[k]} onClick={() => setLayers({ ...layers, [k]: !layers[k] })}>{tr(ka, en)}</button>
        ))}
        <button type="button" className="chip" onClick={exportIcs}>⤓ ICS</button>
        <small style={{ color: "var(--muted)", alignSelf: "center" }}><L ka="თბილისის დრო · დააწკაპე ცარიელ ადგილზე დასაბლოკად" en="Tbilisi time · click empty space to block time" /></small>
      </div>
      <div className={`cal${view === "day" ? " cal--day" : ""}`}>
        <div className="cal__hd" />
        {days.map((k) => {
          const dt = new Date(k);
          const n = bookings.filter((b) => ["confirmed", "completed"].includes(b.status) && tb(b.starts_at).getTime() >= k && tb(b.starts_at).getTime() < k + DAY).length;
          return <div key={k} className={`cal__hd${k === todayKey ? " today" : ""}`}>{dt.toLocaleDateString(lang === "ka" ? "ka-GE" : "en-GB", { weekday: "short", day: "numeric", timeZone: "UTC" })}<div style={{ fontSize: ".68rem", color: "var(--muted)", fontWeight: 400 }}>{n}/{tutor.max_per_day}</div></div>;
        })}
        <div className="cal__hours" style={{ height }}>
          {Array.from({ length: H1 - H0 }, (_, i) => <span key={i} style={{ top: i * 2 * ROW }}>{String(H0 + i).padStart(2, "0")}:00</span>)}
        </div>
        {days.map((k) => {
          const dow = new Date(k).getUTCDay();
          const inDay = (iso: string) => { const t = tb(iso).getTime(); return t >= k && t < k + DAY; };
          const nowT = tb(new Date()).getTime();
          return (
            <div key={k} className="cal__col" style={{ height }} onClick={(e) => {
              if ((e.target as HTMLElement).closest(".cal__ev,.cal__blk")) return;
              const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
              const min = H0 * 60 + Math.floor((e.clientY - r.top) / ROW) * 30;
              addBlock(k, min);
            }}>
              {Array.from({ length: (H1 - H0) * 2 }, (_, i) => <div key={i} className="cal__slot" style={{ top: i * ROW, borderTopStyle: i % 2 ? "dashed" : "solid" }} />)}
              {layers.avail && rules.filter((r) => r.weekday === dow).map((r) => (
                <div key={r.id} className="cal__av" style={{ top: y(toMin(r.start_time)), height: y(toMin(r.end_time)) - y(toMin(r.start_time)) }} />
              ))}
              {layers.blocks && blocks.filter((b) => tb(b.starts_at).getTime() < k + DAY && tb(b.ends_at).getTime() > k).map((b) => {
                const s = Math.max(0, (tb(b.starts_at).getTime() - k) / 60_000), e = Math.min(24 * 60, (tb(b.ends_at).getTime() - k) / 60_000);
                return <div key={b.id} className="cal__blk" style={{ top: Math.max(0, y(s)), height: Math.max(ROW, y(e) - Math.max(0, y(s))) }} onClick={() => delBlock(b.id)} title={tr("დააწკაპე წასაშლელად", "Click to remove")}>🔒 {b.note}</div>;
              })}
              {layers.lessons && bookings.filter((b) => inDay(b.starts_at) && b.status !== "expired" && b.status !== "pending_payment").map((b) => {
                const s = tb(b.starts_at);
                const m = s.getUTCHours() * 60 + s.getUTCMinutes();
                const pk = b.package_purchase_id ? packages.find((x) => x.id === b.package_purchase_id) : null;
                const cls = b.status === "cancelled" ? "cancel" : b.status === "disputed" ? "disp" : b.status === "completed" || Date.parse(b.ends_at) < Date.now() ? "done" : pk ? "pkg" : b.is_trial ? "trial" : "";
                return (
                  <button key={b.id} type="button" className={`cal__ev ${cls}`} style={{ top: y(m), height: (50 / 30) * ROW - 2 }} onClick={() => setOpen(b)}>
                    <b>{nm(b.student_id).split(" ")[0]}</b> {hhmm(s)}{pk ? ` · P ${pk.lessons_used}/${pk.lessons_total}` : ""}
                  </button>
                );
              })}
              {k === todayKey && (() => { const m = (nowT - k) / 60_000; return m > H0 * 60 && m < H1 * 60 ? <div className="cal__now" style={{ top: y(m) }} /> : null; })()}
            </div>
          );
        })}
      </div>
      {open && <LessonPanel b={open} name={nm(open.student_id)} all={bookings} onClose={() => setOpen(null)} />}
    </>
  );
}
