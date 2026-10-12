import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { L, toast, useLang } from "@/lib/gza";
import { useStudio } from "@/lib/studio";
import { Section } from "@/components/StudioUI";

export const Route = createFileRoute("/_authenticated/studio/academy")({
  head: () => ({ meta: [{ title: "Academy · Gza Studio" }, { name: "description", content: "Short lessons on teaching online, trials, feedback, pricing and more." }, { property: "og:title", content: "Gza Academy" }, { property: "og:description", content: "Become a better online tutor." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Academy,
});

type Mod = { id: string; min: number; ka: string; en: string; pts: [string, string][] };
const MODS: Mod[] = [
  { id: "online", min: 4, ka: "ონლაინ სწავლება", en: "Teaching online", pts: [
    ["კამერა თვალის დონეზე, შუქი წინიდან.", "Camera at eye level, light in front of you."],
    ["ყურსასმენები ექოს აცილებს.", "Headphones prevent echo."],
    ["ყოველ 5–7 წუთში ჰკითხე მოსწავლეს რამე — ჩართულობა ონლაინ სწრაფად ეცემა.", "Ask the student something every 5–7 minutes — attention drops faster online."],
  ] },
  { id: "trial", min: 5, ka: "საცდელი გაკვეთილის სტრუქტურა", en: "Structuring a trial lesson", pts: [
    ["5 წთ: მიზანი და დონე.", "5 min: goal and level."],
    ["30 წთ: მოკლე, რეალური სავარჯიშო, რომ მოსწავლემ პროგრესი იგრძნოს.", "30 min: a short real exercise so the student feels progress."],
    ["10 წთ: 4-კვირიანი გეგმა და შემდეგი დრო.", "10 min: a 4-week plan and the next time."],
  ] },
  { id: "feedback", min: 4, ka: "უკუკავშირის მიცემა", en: "Giving feedback", pts: [
    ["ჯერ კონკრეტული ძლიერი მხარე, მერე ერთი-ორი გასაუმჯობესებელი.", "One specific strength first, then one or two things to improve."],
    ["შეცდომის ნაცვლად აჩვენე სწორი ვარიანტი.", "Show the correct version instead of only marking the error."],
    ["შეჯამება 24 საათში გაუგზავნე.", "Send the summary within 24 hours."],
  ] },
  { id: "pricing", min: 3, ka: "ფასის დადგენა", en: "Pricing", pts: [
    ["დაიწყე მედიანასთან ახლოს, აწიე 10+ შეფასების შემდეგ.", "Start near the median, raise after 10+ reviews."],
    ["პაკეტები ფასდაკლებით ერთგულ მოსწავლეებს ინარჩუნებს.", "Discounted packages keep loyal students."],
  ] },
  { id: "noshow", min: 3, ka: "გამოუცხადებლობა", en: "Handling no-shows", pts: [
    ["დაელოდე 10 წუთი, მიწერე შეტყობინებებში.", "Wait 10 minutes and message the student in Inbox."],
    ["გაკვეთილი მაინც დადასტურდება — გაუქმების წესები შენ გიცავს.", "The lesson still counts — the cancellation rules protect you."],
  ] },
  { id: "exams", min: 6, ka: "გამოცდებისთვის მზადება", en: "Exam prep strategies", pts: [
    ["დაიწყე სადიაგნოსტიკო ტესტით.", "Start with a diagnostic test."],
    ["ყოველ 4 გაკვეთილში — საკონტროლო ქულა გეგმაში.", "Every 4 lessons, log a checkpoint score in the plan."],
    ["ბოლო 2 კვირა — სრული ცდები დროით.", "Final 2 weeks: full timed mocks."],
  ] },
  { id: "whiteboard", min: 2, ka: "დაფის გამოყენება", en: "Using the whiteboard", pts: [
    ["გაკვეთილის ოთახში გახსენი „დაფა“ — ორივე ერთად ხატავთ.", "Open Whiteboard in the lesson room — you both draw together."],
    ["ბოლოს გადაიღე სურათი და დაურთე შეჯამებას.", "Save a picture at the end and attach it to the summary."],
  ] },
  { id: "safety", min: 4, ka: "უსაფრთხოება და საზღვრები", en: "Safety and boundaries", pts: [
    ["კომუნიკაცია მხოლოდ გზაზე — ტელეფონის ნომრები ავტომატურად მოინიშნება.", "Keep communication on Gza — phone numbers get flagged automatically."],
    ["არასრულწლოვანთან გაკვეთილზე მშობელი ახლოს უნდა იყოს.", "With minors, a parent should be nearby."],
    ["რამე არასწორია? „უსაფრთხოების პრობლემა“ მხარდაჭერაში.", "Something wrong? Use “Safety issue” in Support."],
  ] },
  { id: "taxes", min: 4, ka: "გადასახადების საფუძვლები", en: "Taxes basics", pts: [
    ["მცირე მეწარმის სტატუსი — ბრუნვის 1% ზღვრამდე.", "Small-business status: 1% of turnover up to a threshold."],
    ["დეკლარაცია ყოველთვიურად rs.ge-ზე; ფაილი „გადასახადების“ გვერდიდან.", "Declare monthly on rs.ge; download the file from Taxes."],
    ["ეს საინფორმაციოა, არა საგადასახადო რჩევა.", "Informational, not tax advice."],
  ] },
];

function Academy() {
  const { uid } = useStudio();
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["academy", uid], queryFn: async () => (await supabase.from("academy_progress").select("module")).data ?? [] });
  const done = new Set((q.data ?? []).map((x) => x.module));
  const [open, setOpen] = useState<string | null>(null);
  const finish = async (id: string) => {
    const { error } = await supabase.from("academy_progress").insert({ user_id: uid, module: id });
    if (error && !error.message.includes("duplicate")) return toast(tr("ვერ შეინახა", "Couldn’t save"));
    qc.invalidateQueries({ queryKey: ["academy"] });
    if (done.size + 1 === MODS.length) toast(tr("🎉 აკადემია დასრულებულია!", "🎉 Academy completed!"));
  };
  const all = done.size === MODS.length;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Section title={<L ka="გზის აკადემია" en="Gza Academy" />} right={<span className="pill">{done.size}/{MODS.length}</span>}>
        <div style={{ height: 8, background: "var(--line)", borderRadius: 4, overflow: "hidden" }}><div style={{ height: "100%", width: `${(done.size / MODS.length) * 100}%`, background: "var(--brand)" }} /></div>
        {all
          ? <p style={{ marginTop: 10 }}><span className="pill pill--brand"><L ka="დაასრულა გზის აკადემია: ონლაინ სწავლების საფუძვლები" en="Completed Gza Academy: Online Teaching Basics" /></span></p>
          : <p className="muted" style={{ marginTop: 10 }}><L ka="დაასრულე ყველა მოდული ბეჯისთვის." en="Finish every module to earn the badge." /></p>}
      </Section>
      <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))" }}>
        {MODS.map((m) => (
          <article key={m.id} className="card" style={{ padding: 16, display: "grid", gap: 8, alignContent: "start" }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}><b>{tr(m.ka, m.en)}</b><small className="muted">{m.min} {tr("წთ", "min")}{done.has(m.id) ? " · ✓" : ""}</small></div>
            {open === m.id ? (
              <>
                <ol style={{ paddingLeft: 18, display: "grid", gap: 6, margin: 0 }}>{m.pts.map((p) => <li key={p[1]}>{tr(...p)}</li>)}</ol>
                {!done.has(m.id) && <button className="btn btn--brand btn--sm" type="button" onClick={() => finish(m.id)}><L ka="დასრულებულად მონიშვნა" en="Mark complete" /></button>}
              </>
            ) : <button className="btn btn--sm" type="button" onClick={() => setOpen(m.id)}>{done.has(m.id) ? <L ka="გადახედვა" en="Review" /> : <L ka="დაწყება" en="Start" />}</button>}
          </article>
        ))}
      </div>
    </div>
  );
}
