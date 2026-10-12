import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { L, toast, useLang } from "@/lib/gza";
import { fmtWhen } from "@/lib/booking";
import { studioDataQuery, useStudio } from "@/lib/studio";
import { Section } from "@/components/StudioUI";

export const Route = createFileRoute("/_authenticated/studio/availability")({
  head: () => ({ meta: [{ title: "Availability · Gza Studio" }, { name: "description", content: "Weekly hours, time off and booking rules." }, { property: "og:title", content: "Availability · Gza Studio" }, { property: "og:description", content: "Set when students can book you." }] }),
  component: Availability,
});

const DAYS: [string, string][] = [["ორ", "Mon"], ["სა", "Tue"], ["ოთ", "Wed"], ["ხუ", "Thu"], ["პა", "Fri"], ["შა", "Sat"], ["კვ", "Sun"]];
const DOW = [1, 2, 3, 4, 5, 6, 0];
const H0 = 7, H1 = 23;
const SLOTS = (H1 - H0) * 2;
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

function Availability() {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const { tutor } = useStudio();
  const qc = useQueryClient();
  const d = useQuery(studioDataQuery(tutor.id));
  const [grid, setGrid] = useState<boolean[][]>(() => DOW.map(() => Array(SLOTS).fill(false)));
  const paint = useRef<boolean | null>(null);
  useEffect(() => {
    if (!d.data) return;
    const g = DOW.map(() => Array(SLOTS).fill(false) as boolean[]);
    d.data.rules.forEach((r) => {
      const di = DOW.indexOf(r.weekday);
      for (let m = toMin(r.start_time); m < toMin(r.end_time); m += 30) { const i = (m - H0 * 60) / 30; if (i >= 0 && i < SLOTS) g[di]![i] = true; }
    });
    setGrid(g);
  }, [d.data]);
  useEffect(() => { const up = () => { paint.current = null; }; window.addEventListener("pointerup", up); return () => window.removeEventListener("pointerup", up); }, []);
  const set = (di: number, i: number, v: boolean) => setGrid((g) => g.map((row, x) => (x === di ? row.map((c, y) => (y === i ? v : c)) : row)));
  const hours = grid.flat().filter(Boolean).length / 2;

  const saveHours = async () => {
    const rules: { weekday: number; start: string; end: string }[] = [];
    grid.forEach((row, di) => {
      let s = -1;
      row.concat(false).forEach((on, i) => {
        if (on && s < 0) s = i;
        if (!on && s >= 0) { if (i - s >= 2) rules.push({ weekday: DOW[di]!, start: fmt(H0 * 60 + s * 30), end: fmt(H0 * 60 + i * 30) }); s = -1; }
      });
    });
    const { error } = await supabase.rpc("set_my_availability", { _rules: rules });
    if (error) return toast(tr("ვერ შეინახა", "Couldn’t save"));
    toast(tr("საათები შენახულია", "Hours saved"));
    qc.invalidateQueries({ queryKey: ["studio-data"] }); qc.invalidateQueries({ queryKey: ["busy"] });
  };
  const copyDay = (from: number) => setGrid((g) => g.map(() => [...g[from]!]));

  const [rules, setRules] = useState({ notice: tutor.min_notice_hours, window: tutor.window_days, max: tutor.max_per_day, buffer: tutor.buffer_min, accepting: tutor.accepting_students });
  const saveRules = async () => {
    const { error } = await supabase.rpc("update_studio_settings", { _accepting: rules.accepting, _notice: rules.notice, _window: rules.window, _max_day: rules.max, _buffer: rules.buffer, _goal: tutor.earnings_goal_gel as number });
    if (error) return toast(tr("ვერ შეინახა", "Couldn’t save"));
    toast(tr("წესები შენახულია", "Booking rules saved"));
    qc.invalidateQueries({ queryKey: ["studio-tutor"] });
  };

  const [off, setOff] = useState({ from: "", to: "", note: "" });
  const addOff = async () => {
    if (!off.from || !off.to || off.to < off.from) return toast(tr("აირჩიე თარიღები", "Pick the dates"));
    const s = new Date(`${off.from}T00:00:00+04:00`), e = new Date(new Date(`${off.to}T00:00:00+04:00`).getTime() + 86400_000);
    const { error } = await supabase.from("time_blocks").insert({ tutor_id: tutor.id, starts_at: s.toISOString(), ends_at: e.toISOString(), note: off.note.slice(0, 200) || tr("დასვენება", "Time off") });
    if (error) return toast(tr("ვერ დაემატა (მაქს. 60 დღე)", "Couldn’t add (max 60 days)"));
    toast(tr("დასვენება დაემატა", "Time off added")); setOff({ from: "", to: "", note: "" });
    qc.invalidateQueries({ queryKey: ["studio-data"] }); qc.invalidateQueries({ queryKey: ["busy"] });
  };

  const preview = (() => {
    const parts = [tr(`დაჯავშნა შესაძლებელია მინიმუმ ${rules.notice} საათით ადრე`, `Students can book at least ${rules.notice} h ahead`), tr(`${rules.window} დღემდე წინ`, `up to ${rules.window} days out`), tr(`დღეში მაქს. ${rules.max} გაკვეთილი`, `max ${rules.max} lessons a day`)];
    if (rules.buffer) parts.push(tr(`${rules.buffer} წთ შესვენება გაკვეთილებს შორის`, `${rules.buffer} min break between lessons`));
    if (!rules.accepting) parts.push(tr("ახალ მოსწავლეებს არ იღებ", "not accepting new students"));
    return parts.join(" · ");
  })();

  if (!d.data) return <div className="skel" />;
  const futureBlocks = d.data.blocks.filter((b) => Date.parse(b.ends_at) > Date.now());

  return (
    <>
      <h1><L ka={<>შენი <em>საათები</em></>} en={<>Your <em>hours</em></>} /></h1>
      <Section title={<L ka="კვირის შაბლონი" en="Weekly template" />} right={<span className="pill pill--ok">{hours} {tr("სთ/კვირა", "h/week")}</span>}>
        <p style={{ color: "var(--muted)", fontSize: "var(--t-sm)", marginBottom: 12 }}><L ka="გადაატარე თითი ან მაუსი საათების მოსანიშნად (თბილისის დრო, 30 წუთი). გაკვეთილი 50 წუთია — ბლოკი მინ. 1 საათი." en="Drag across the grid to paint open hours (Tbilisi time, 30-minute steps). Lessons are 50 min — blocks need at least 1 hour." /></p>
        <div style={{ overflowX: "auto" }}>
          <div style={{ display: "grid", gridTemplateColumns: `48px repeat(7, minmax(44px,1fr))`, gap: 2, minWidth: 420, userSelect: "none", touchAction: "none" }}>
            <span />
            {DAYS.map(([ka, en], di) => (
              <button key={en} type="button" className="chip" style={{ fontSize: ".72rem", padding: "2px 4px" }} title={tr("დააკოპირე ყველა დღეზე", "Copy to all days")} onClick={() => confirm(tr("დავაკოპიროთ ეს დღე ყველა დღეზე?", "Copy this day to every day?")) && copyDay(di)}>{tr(ka, en)}</button>
            ))}
            {Array.from({ length: SLOTS }, (_, i) => (
              <div key={i} style={{ display: "contents" }}>
                <span style={{ fontSize: ".66rem", color: "var(--muted)", textAlign: "right", paddingRight: 4, lineHeight: "16px" }}>{i % 2 === 0 ? fmt(H0 * 60 + i * 30) : ""}</span>
                {DOW.map((_, di) => (
                  <div key={di}
                    onPointerDown={(e) => { (e.target as HTMLElement).releasePointerCapture?.(e.pointerId); paint.current = !grid[di]![i]; set(di, i, paint.current); }}
                    onPointerEnter={() => { if (paint.current !== null) set(di, i, paint.current); }}
                    style={{ height: 16, borderRadius: 3, cursor: "pointer", background: grid[di]![i] ? "var(--ok)" : "var(--surface-2)" }} />
                ))}
              </div>
            ))}
          </div>
        </div>
        <button className="btn btn--brand btn--sm" type="button" onClick={saveHours} style={{ marginTop: 14 }}><L ka="საათების შენახვა" en="Save hours" /></button>
      </Section>

      <Section title={<L ka="დაჯავშნის წესები" en="Booking rules" />}>
        <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))" }}>
          <label className="fld"><span className="fld__l"><L ka="მინიმალური წინასწარობა" en="Minimum notice" /></span>
            <select value={rules.notice} onChange={(e) => setRules({ ...rules, notice: Number(e.target.value) })}>{[2, 6, 12, 24, 48].map((v) => <option key={v} value={v}>{v} {tr("სთ", "h")}</option>)}</select></label>
          <label className="fld"><span className="fld__l"><L ka="რამდენი დღით წინ" en="Booking window" /></span>
            <select value={rules.window} onChange={(e) => setRules({ ...rules, window: Number(e.target.value) })}>{[14, 30, 60, 90].map((v) => <option key={v} value={v}>{v} {tr("დღე", "days")}</option>)}</select></label>
          <label className="fld"><span className="fld__l"><L ka="მაქს. გაკვეთილი დღეში" en="Max lessons per day" /></span>
            <select value={rules.max} onChange={(e) => setRules({ ...rules, max: Number(e.target.value) })}>{Array.from({ length: 12 }, (_, i) => i + 1).map((v) => <option key={v} value={v}>{v}</option>)}</select></label>
          <label className="fld"><span className="fld__l"><L ka="შესვენება გაკვეთილებს შორის" en="Buffer between lessons" /></span>
            <select value={rules.buffer} onChange={(e) => setRules({ ...rules, buffer: Number(e.target.value) })}>{[0, 10, 15].map((v) => <option key={v} value={v}>{v} {tr("წთ", "min")}</option>)}</select></label>
        </div>
        <label className="check" style={{ marginTop: 14 }}><input type="checkbox" checked={rules.accepting} onChange={(e) => setRules({ ...rules, accepting: e.target.checked })} /> <span><L ka="ვიღებ ახალ მოსწავლეებს (არსებული მოსწავლეები ყოველთვის დაჯავშნიან)" en="Accepting new students (existing students can always book)" /></span></label>
        <div className="chat__warn" style={{ margin: "14px 0 0", background: "var(--acc-soft)", color: "var(--fg)" }}><b><L ka="როგორ ხედავენ მოსწავლეები: " en="How students see it: " /></b>{preview}</div>
        <button className="btn btn--brand btn--sm" type="button" onClick={saveRules} style={{ marginTop: 14 }}><L ka="წესების შენახვა" en="Save rules" /></button>
      </Section>

      <Section title={<L ka="დასვენება და გამონაკლისები" en="Time off & exceptions" />}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
          <label className="fld"><span className="fld__l"><L ka="დან" en="From" /></span><input className="inp-s" type="date" value={off.from} onChange={(e) => setOff({ ...off, from: e.target.value })} /></label>
          <label className="fld"><span className="fld__l"><L ka="მდე" en="To" /></span><input className="inp-s" type="date" value={off.to} onChange={(e) => setOff({ ...off, to: e.target.value })} /></label>
          <label className="fld" style={{ flex: 1, minWidth: 160 }}><span className="fld__l"><L ka="შენიშვნა" en="Note" /></span><input className="inp-s" value={off.note} maxLength={200} onChange={(e) => setOff({ ...off, note: e.target.value })} placeholder={tr("მაგ. შვებულება", "e.g. Vacation")} /></label>
          <button className="btn btn--sm" type="button" onClick={addOff}><L ka="+ დამატება" en="+ Add time off" /></button>
        </div>
        <div className="row-list" style={{ marginTop: 14 }}>
          {futureBlocks.length ? futureBlocks.map((b) => (
            <div className="row" key={b.id}>
              <div><b>{b.note || tr("დაბლოკილი", "Blocked")}</b><br /><small>{fmtWhen(b.starts_at, lang)} → {fmtWhen(b.ends_at, lang)}</small></div>
              <button className="btn btn--ghost btn--sm" type="button" onClick={async () => { await supabase.from("time_blocks").delete().eq("id", b.id); qc.invalidateQueries({ queryKey: ["studio-data"] }); qc.invalidateQueries({ queryKey: ["busy"] }); }}><L ka="წაშლა" en="Remove" /></button>
            </div>
          )) : <p style={{ color: "var(--muted)" }}><L ka="დაგეგმილი დასვენება არ არის." en="No time off planned." /></p>}
        </div>
      </Section>
    </>
  );
}
