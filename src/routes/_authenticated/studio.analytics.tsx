import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { L, useLang } from "@/lib/gza";
import { useStudio } from "@/lib/studio";
import { downloadCsv, gel, moneyQuery } from "@/lib/money";
import { Section } from "@/components/StudioUI";

export const Route = createFileRoute("/_authenticated/studio/analytics")({
  head: () => ({ meta: [{ title: "Analytics · Gza Studio" }, { name: "description", content: "Revenue, students, schedule heatmap and insights." }, { property: "og:title", content: "Analytics · Gza Studio" }, { property: "og:description", content: "See how your teaching is going." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Analytics,
});

const DAYS: [string, string][] = [["ორ", "Mon"], ["სა", "Tue"], ["ოთ", "Wed"], ["ხუ", "Thu"], ["პა", "Fri"], ["შა", "Sat"], ["კვ", "Sun"]];
const TB = 4 * 3600_000; // Tbilisi offset

function Analytics() {
  const { tutor } = useStudio();
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const q = useQuery(moneyQuery(tutor.id));
  const [days, setDays] = useState(30);
  const now = Date.now(), from = now - days * 86400_000, prevFrom = from - days * 86400_000;
  const bk = q.data?.bookings ?? [];
  const led = q.data?.ledger ?? [];
  const taught = bk.filter((b) => ["completed", "confirmed"].includes(b.status) && Date.parse(b.ends_at) < now);
  const inR = (t: string, a: number, b: number) => { const x = Date.parse(t); return x >= a && x < b; };
  const metrics = (a: number, b: number) => {
    const t = taught.filter((x) => inR(x.starts_at, a, b));
    const rev = led.filter((r) => inR(r.date, a, b) && r.status !== "refunded" && r.status !== "scheduled");
    const net = rev.reduce((s, r) => s + r.net, 0);
    return { lessons: t.length, hours: t.reduce((s, x) => s + x.duration_min, 0) / 60, students: new Set(t.map((x) => x.student_id)).size, net, avg: t.length ? rev.reduce((s, r) => s + r.gross, 0) / Math.max(1, rev.length) : 0,
      released: rev.filter((r) => r.status === "released").reduce((s, r) => s + r.net, 0) };
  };
  const cur = metrics(from, now), prev = metrics(prevFrom, from);
  const delta = (a: number, b: number) => (b ? `${a >= b ? "+" : ""}${Math.round(((a - b) / b) * 100)}%` : "—");

  // students
  const firstByStudent = new Map<string, number>();
  for (const b of taught) { const t = Date.parse(b.starts_at); if (!firstByStudent.has(b.student_id) || t < firstByStudent.get(b.student_id)!) firstByStudent.set(b.student_id, t); }
  const inRange = taught.filter((x) => inR(x.starts_at, from, now));
  const newS = new Set(inRange.filter((x) => firstByStudent.get(x.student_id)! >= from).map((x) => x.student_id)).size;
  const retS = cur.students - newS;
  const trials = taught.filter((x) => x.is_trial);
  const second = trials.filter((t) => taught.some((x) => x.student_id === t.student_id && Date.parse(x.starts_at) > Date.parse(t.starts_at))).length;
  const toPkg = trials.filter((t) => bk.some((x) => x.student_id === t.student_id && x.package_purchase_id)).length;

  // heatmap Mon..Sun x 8..22
  const heat = Array.from({ length: 7 }, () => Array(15).fill(0) as number[]);
  for (const b of inRange) { const d = new Date(Date.parse(b.starts_at) + TB); const wd = (d.getUTCDay() + 6) % 7; const h = d.getUTCHours() - 8; if (h >= 0 && h < 15) heat[wd]![h]!++; }
  const maxH = Math.max(1, ...heat.flat());
  const canc = bk.filter((b) => b.status === "cancelled" && inR(b.starts_at, from, now));
  const byWho = { student: canc.filter((b) => b.cancelled_by === "student").length, tutor: canc.filter((b) => b.cancelled_by === "tutor").length, other: canc.filter((b) => !["student", "tutor"].includes(b.cancelled_by ?? "")).length };
  const lead = inRange.length ? inRange.reduce((s, b) => s + (Date.parse(b.starts_at) - Date.parse(b.created_at)), 0) / inRange.length / 86400_000 : 0;
  const pkgRev = led.filter((r) => inR(r.date, from, now) && r.type === "package").reduce((s, r) => s + r.net, 0);
  const proj = bk.filter((b) => b.status === "confirmed" && Date.parse(b.starts_at) > now && Date.parse(b.starts_at) < now + 30 * 86400_000).reduce((s, b) => s + (b.alloc_tetri ? b.alloc_tetri / 100 : b.price_gel) * 0.85, 0);

  const insights: string[] = [];
  if (trials.length >= 3 && second / trials.length < 0.4) insights.push(tr("საცდელიდან მეორე გაკვეთილზე გადასვლა 40%-ზე დაბალია — საცდელის ბოლოს შესთავაზე კონკრეტული გეგმა.", "Fewer than 40% of trials book a second lesson — end each trial with a concrete plan."));
  if (byWho.tutor >= 2) insights.push(tr(`ამ პერიოდში ${byWho.tutor} გაკვეთილი შენ გააუქმე — ეს ხარისხის ქულას ამცირებს.`, `You cancelled ${byWho.tutor} lessons this period — this lowers your quality score.`));
  if (lead < 1 && inRange.length >= 5) insights.push(tr("მოსწავლეები ბოლო წუთს ჯავშნიან — შეამცირე მინიმალური შეტყობინების დრო მეტი ჯავშნისთვის.", "Students book last-minute — a shorter minimum notice may win more bookings."));
  if (!insights.length) insights.push(tr("ჯერ საკმარისი მონაცემი არ არის რჩევებისთვის.", "Not enough data yet for insights."));

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div role="group" aria-label={tr("პერიოდი", "Range")} style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {[[7, "7დ", "7d"], [30, "30დ", "30d"], [90, "90დ", "90d"], [365, "წელი", "Year"]].map(([d, ka, en]) => (
          <button key={String(d)} type="button" className="chip" aria-pressed={days === d} onClick={() => setDays(Number(d))}>{tr(String(ka), String(en))}</button>
        ))}
      </div>
      <div className="stats">
        {([
          ["შემოსავალი", "Revenue", gel(cur.net), delta(cur.net, prev.net)],
          ["გათავისუფლებული", "Released", gel(cur.released), ""],
          ["გაკვეთილები", "Lessons", String(cur.lessons), delta(cur.lessons, prev.lessons)],
          ["საათები", "Hours taught", cur.hours.toFixed(1), delta(cur.hours, prev.hours)],
          ["მოსწავლეები", "Unique students", String(cur.students), delta(cur.students, prev.students)],
          ["საშ. ფასი", "Avg price", gel(cur.avg), ""],
        ] as const).map(([ka, en, v, d]) => <div className="stat" key={en}><small>{tr(ka, en)}</small><b>{v}</b>{d && <small className="muted">{d} {tr("წინა პერიოდთან", "vs previous")}</small>}</div>)}
      </div>
      <div className="st-grid">
        <Section title={<L ka="მოსწავლეები" en="Students" />}>
          <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: 6 }}>
            <li><L ka="ახალი" en="New" />: <b>{newS}</b> · <L ka="დაბრუნებული" en="Returning" />: <b>{retS}</b></li>
            <li><L ka="საცდელი → მეორე გაკვეთილი" en="Trial → second lesson" />: <b>{trials.length ? Math.round((second / trials.length) * 100) : 0}%</b> ({second}/{trials.length})</li>
            <li><L ka="საცდელი → პაკეტი" en="Trial → package" />: <b>{trials.length ? Math.round((toPkg / trials.length) * 100) : 0}%</b></li>
          </ul>
        </Section>
        <Section title={<L ka="შემოსავალი" en="Revenue" />}>
          <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: 6 }}>
            <li><L ka="პაკეტები" en="Packages" />: <b>{gel(pkgRev)}</b> · <L ka="ერთჯერადი" en="Single" />: <b>{gel(cur.net - pkgRev)}</b></li>
            <li><L ka="პროგნოზი 30 დღე" en="Projected next 30 days" />: <b>{gel(proj)}</b></li>
          </ul>
        </Section>
      </div>
      <Section title={<L ka="განრიგის სითბური რუკა" en="Schedule heatmap" />} right={
        <button className="btn btn--sm" type="button" onClick={() => downloadCsv("gza-heatmap.csv", ["day", ...Array.from({ length: 15 }, (_, i) => `${i + 8}:00`)], heat.map((r, i) => [DAYS[i]![1], ...r]))}>CSV</button>
      }>
        <div style={{ overflowX: "auto" }}>
          <div style={{ display: "grid", gridTemplateColumns: "36px repeat(15, minmax(22px,1fr))", gap: 3, minWidth: 420 }} role="table" aria-label={tr("გაკვეთილები დღისა და საათის მიხედვით", "Lessons by weekday and hour")}>
            <span />{Array.from({ length: 15 }, (_, i) => <small key={i} className="muted" style={{ textAlign: "center" }}>{i + 8}</small>)}
            {heat.map((r, i) => [<small key={`d${i}`}>{tr(...DAYS[i]!)}</small>, ...r.map((v, j) => <span key={`${i}-${j}`} title={`${v}`} style={{ height: 22, borderRadius: 4, background: v ? `color-mix(in oklab, var(--brand) ${20 + (v / maxH) * 80}%, transparent)` : "var(--line)" }} />)])}
          </div>
        </div>
        <p className="muted" style={{ fontSize: 13 }}>
          <L ka={`გაუქმებები: მოსწავლე ${byWho.student}, შენ ${byWho.tutor}, სხვა ${byWho.other} · საშ. დაჯავშნის წინასწრება ${lead.toFixed(1)} დღე`} en={`Cancellations: student ${byWho.student}, you ${byWho.tutor}, other ${byWho.other} · average booking lead time ${lead.toFixed(1)} days`} />
        </p>
      </Section>
      <Section title={<L ka="რჩევები" en="Insights" />}>
        <ul>{insights.map((x) => <li key={x}>{x}</li>)}</ul>
      </Section>
    </div>
  );
}
