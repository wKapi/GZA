import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { L, useLang } from "@/lib/gza";
import { useStudio } from "@/lib/studio";
import { moneyQuery } from "@/lib/money";
import { Section } from "@/components/StudioUI";

export const Route = createFileRoute("/_authenticated/studio/quality")({
  head: () => ({ meta: [{ title: "Quality · Gza Studio" }, { name: "description", content: "Your quality score, tier and how to improve." }, { property: "og:title", content: "Quality · Gza Studio" }, { property: "og:description", content: "Open formulas, clear next steps." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Quality,
});

type Comp = { key: string; ka: string; en: string; w: number; v: number | null; how: [string, string]; tip: [string, string] };

function Quality() {
  const { tutor } = useStudio();
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const m = useQuery(moneyQuery(tutor.id));
  const msgs = useQuery({
    queryKey: ["quality-msgs", tutor.id],
    queryFn: async () => (await supabase.from("messages").select("student_id,sender_id,created_at").eq("tutor_id", tutor.id).gte("created_at", new Date(Date.now() - 90 * 86400_000).toISOString()).order("created_at")).data ?? [],
  });
  const now = Date.now();
  const bk = m.data?.bookings ?? [];
  const taught = bk.filter((b) => ["completed", "confirmed"].includes(b.status) && Date.parse(b.ends_at) < now);
  const tutorSince = Date.parse(tutor.created_at) + 14 * 86400_000;

  // rebook: students taught again within 30 days of a lesson
  const byS = new Map<string, number[]>();
  for (const b of taught) byS.set(b.student_id, [...(byS.get(b.student_id) ?? []), Date.parse(b.starts_at)]);
  const eligible = [...byS.values()].filter((ts) => Math.min(...ts) < now - 30 * 86400_000 || ts.length > 1);
  const rebook = eligible.length ? eligible.filter((ts) => ts.sort((a, b) => a - b).some((t, i) => ts[i + 1] !== undefined && ts[i + 1]! - t <= 30 * 86400_000)).length / eligible.length : null;
  // bayesian rating: prior 4.5 with weight 5
  const rating = tutor.rating_count ? ((4.5 * 5 + Number(tutor.rating_avg) * tutor.rating_count) / (5 + tutor.rating_count) - 1) / 4 : null;
  const sched = bk.filter((b) => Date.parse(b.starts_at) > tutorSince && Date.parse(b.starts_at) < now && b.status !== "pending_payment" && b.status !== "expired");
  const tCanc = sched.filter((b) => b.status === "cancelled" && b.cancelled_by === "tutor").length;
  const reliability = sched.length ? 1 - tCanc / sched.length : null;
  // responsiveness: median first tutor reply after a student message
  const waits: number[] = [];
  const pending = new Map<string, number>();
  for (const x of msgs.data ?? []) {
    if (x.sender_id === x.student_id) { if (!pending.has(x.student_id)) pending.set(x.student_id, Date.parse(x.created_at)); }
    else if (pending.has(x.student_id)) { waits.push(Date.parse(x.created_at) - pending.get(x.student_id)!); pending.delete(x.student_id); }
  }
  waits.sort((a, b) => a - b);
  const med = waits.length ? waits[Math.floor(waits.length / 2)]! / 3600_000 : null;
  const resp = med == null ? null : med <= 2 ? 1 : Math.max(0, 1 - (med - 2) / 22);
  const done = taught.filter((b) => b.status === "completed");
  const follow = done.length ? done.filter((b) => b.summary_at && Date.parse(b.summary_at) - Date.parse(b.ends_at) <= 24 * 3600_000).length / done.length : null;
  const prof = ([!!tutor.intro_video_url, tutor.bio_ka.split(/\s+/).length >= 60 && tutor.bio_en.split(/\s+/).length >= 60, !!(tutor.headline_ka && tutor.headline_en), tutor.is_verified].filter(Boolean).length) / 4;
  const trials = taught.filter((b) => b.is_trial);
  const conv = trials.length ? trials.filter((t) => taught.some((x) => x.student_id === t.student_id && Date.parse(x.starts_at) > Date.parse(t.starts_at))).length / trials.length : null;

  const comps: Comp[] = [
    { key: "rebook", ka: "დაბრუნება", en: "Rebook rate", w: 25, v: rebook, how: ["მოსწავლეები, ვინც 30 დღეში ისევ ისწავლა", "% of students taught again within 30 days"], tip: ["ყოველი გაკვეთილის ბოლოს შემდეგი დრო შეუთანხმე.", "Agree the next time at the end of every lesson."] },
    { key: "rating", ka: "შეფასება", en: "Rating (smoothed)", w: 20, v: rating, how: ["ბაიესის საშუალო (4.5 ★, წონა 5)", "Bayesian average (prior 4.5 ★, weight 5)"], tip: ["სთხოვე შეფასება 3+ გაკვეთილის მქონე მოსწავლეებს „ზრდის“ გვერდიდან.", "Ask students with 3+ lessons for a review from Growth."] },
    { key: "rel", ka: "საიმედოობა", en: "Reliability", w: 15, v: reliability, how: ["1 − შენი გაუქმებები / დაგეგმილი (პირველი 14 დღე არ ითვლება)", "1 − your cancellations / scheduled (first 14 days excluded)"], tip: ["გამოიყენე დროის დაბლოკვა კალენდარში, გაუქმების ნაცვლად.", "Block time in your calendar instead of cancelling."] },
    { key: "resp", ka: "პასუხის სისწრაფე", en: "Responsiveness", w: 10, v: resp, how: ["პირველი პასუხის მედიანა (< 2 სთ = სრული)", "Median first reply (< 2 h = full)"], tip: ["ჩართე შეტყობინებები და უპასუხე 2 საათში.", "Turn on notifications and reply within 2 hours."] },
    { key: "follow", ka: "შეჯამებები", en: "Follow-through", w: 10, v: follow, how: ["შეჯამება 24 სთ-ში გაკვეთილის შემდეგ", "Summary written within 24 h of the lesson"], tip: ["დაწერე 3-ხაზიანი შეჯამება გაკვეთილისთანავე.", "Write a 3-line summary right after each lesson."] },
    { key: "prof", ka: "პროფილი", en: "Profile quality", w: 10, v: prof, how: ["ვიდეო, ორენოვანი ბიო, სათაური, ვერიფიკაცია", "Video, bilingual bio, headline, verification"], tip: ["დაასრულე პროფილის სტუდიაში მითითებული პუნქტები.", "Finish the to-dos in Profile studio."] },
    { key: "conv", ka: "საცდელის კონვერსია", en: "Trial conversion", w: 5, v: conv, how: ["საცდელი → მეორე გაკვეთილი", "Trial → second lesson"], tip: ["საცდელის ბოლოს აჩვენე 4-კვირიანი გეგმა.", "Show a 4-week plan at the end of each trial."] },
    { key: "punct", ka: "პუნქტუალობა", en: "Punctuality", w: 5, v: null, how: ["ჯერ არ იზომება", "Not measured yet"], tip: ["", ""] },
  ];
  const measured = comps.filter((c) => c.v != null);
  const wSum = measured.reduce((s, c) => s + c.w, 0);
  const score = wSum ? Math.round(measured.reduce((s, c) => s + c.w * c.v!, 0) / wSum * 100) : 0;
  const lessons = done.length;
  const tier = score >= 70 && lessons >= 20 ? ["სანდო", "Trusted"] : ["მზარდი", "Rising"];
  const coach = measured.slice().sort((a, b) => a.v! - b.v!).slice(0, 3);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="st-grid">
        <Section title={<L ka="ხარისხის ქულა" en="Quality score" />} right={<span className="pill pill--brand">{tr(tier[0]!, tier[1]!)}</span>}>
          <p style={{ fontSize: 56, fontWeight: 800, margin: 0, fontFamily: "var(--f-display)" }}>{wSum ? score : "—"}</p>
          <p className="muted" style={{ fontSize: 13 }}><L ka={`გაზომილია ${measured.length}/8 კომპონენტი; გაუზომავი არ ითვლება.`} en={`${measured.length} of 8 components measured; unmeasured ones don't count.`} /></p>
          <p style={{ fontSize: 14 }}>{tier[1] === "Trusted"
            ? <L ka="სანდო: მაღალი პოზიცია ძებნაში, პრიორიტეტული მხარდაჭერა." en="Trusted: higher in search, priority support." />
            : <L ka={`„სანდოსთვის“ საჭიროა ქულა ≥ 70 და 20+ გაკვეთილი (ახლა ${lessons}).`} en={`Trusted needs score ≥ 70 and 20+ lessons (you have ${lessons}).`} />}</p>
          <p className="muted" style={{ fontSize: 13 }}><L ka="Top 5% — ყოველთვიურად, 50+ გაკვეთილის მქონე მასწავლებლებს შორის." en="Top 5% is set monthly among tutors with 50+ lessons." /></p>
        </Section>
        <Section title={<L ka="რა გავაუმჯობესო" en="What to improve" />}>
          {!coach.length ? <p className="muted"><L ka="გაკვეთილების შემდეგ აქ რჩევები გამოჩნდება." en="Tips appear here once you've taught some lessons." /></p> : (
            <ol style={{ display: "grid", gap: 8, paddingLeft: 18 }}>
              {coach.map((c) => <li key={c.key}><b>{tr(c.ka, c.en)}</b> — {tr(...c.tip)} <span className="muted">(+{Math.round(c.w * (1 - c.v!) / wSum * 100)} {tr("ქულამდე", "pts max")})</span></li>)}
            </ol>
          )}
        </Section>
      </div>
      <Section title={<L ka="კომპონენტები და ფორმულები" en="Components and formulas" />}>
        <div style={{ display: "grid", gap: 10 }}>
          {comps.map((c) => (
            <div key={c.key} style={{ display: "grid", gridTemplateColumns: "minmax(140px,1fr) 2fr 56px", gap: 10, alignItems: "center" }}>
              <div><b>{tr(c.ka, c.en)}</b> <small className="muted">{c.w}%</small><div className="muted" style={{ fontSize: 12 }}>{tr(...c.how)}</div></div>
              <span style={{ height: 8, background: "var(--line)", borderRadius: 4, overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: `${(c.v ?? 0) * 100}%`, background: "var(--brand)" }} /></span>
              <span style={{ textAlign: "right" }}>{c.v == null ? "—" : `${Math.round(c.v * 100)}`}</span>
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}
