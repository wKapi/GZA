import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { L, toast, useLang } from "@/lib/gza";
import { useStudio } from "@/lib/studio";
import { Section } from "@/components/StudioUI";
import { AI_MONTHLY_LIMIT, aiAssist, type AiKind } from "@/lib/ai.functions";

export const Route = createFileRoute("/_authenticated/studio/assistant")({
  head: () => ({ meta: [{ title: "AI assistant · Gza Studio" }, { name: "description", content: "Drafts for summaries, homework, replies, translations, plans and feedback." }, { property: "og:title", content: "AI assistant · Gza Studio" }, { property: "og:description", content: "Drafts you edit and send." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Assistant,
});

const TOOLS: [AiKind, string, string, string, string][] = [
  ["summary", "გაკვეთილის შეჯამება", "Lesson summary", "შენი სწრაფი ჩანაწერები გაკვეთილზე…", "Your quick notes from the lesson…"],
  ["homework", "დავალების იდეები", "Homework ideas", "თემა და დონე, მაგ. „Present Perfect, B1“", "Topic and level, e.g. “Present Perfect, B1”"],
  ["reply", "პასუხის ვარიანტი", "Reply suggestion", "ჩასვი მოსწავლის შეტყობინება…", "Paste the student's message…"],
  ["translate", "თარგმნა KA ⇄ EN", "Translate KA ⇄ EN", "ტექსტი სათარგმნად…", "Text to translate…"],
  ["plan", "გეგმის მონახაზი", "Plan outline", "მიზანი, კვირები, დონე — მაგ. „IELTS 7, 8 კვირა, B2“", "Goal, weeks, level — e.g. “IELTS 7, 8 weeks, B2”"],
  ["feedback", "წერითი უკუკავშირი", "Writing feedback", "ჩასვი მოსწავლის ნაწერი…", "Paste the student's writing…"],
];
const ERR: Record<string, [string, string]> = {
  disabled: ["ასისტენტი გამორთულია — ჩართე პარამეტრებში.", "The assistant is off — turn it on in Settings."],
  limit: ["ამ თვის ლიმიტი ამოიწურა.", "You've reached this month's limit."],
  busy: ["ახლა ძალიან ბევრი მოთხოვნაა, სცადე წუთში.", "Too many requests right now, try again in a minute."],
  unavailable: ["ასისტენტი დროებით მიუწვდომელია.", "The assistant is temporarily unavailable."],
  not_tutor: ["მხოლოდ მასწავლებლებისთვის.", "Tutors only."],
};

function Assistant() {
  const { tutor } = useStudio();
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const run = useServerFn(aiAssist);
  const [kind, setKind] = useState<AiKind>("summary");
  const [tone, setTone] = useState<"friendly" | "professional" | "short">("friendly");
  const [text, setText] = useState("");
  const [out, setOut] = useState("");
  const [busy, setBusy] = useState(false);
  const month = new Date().toISOString().slice(0, 7);
  const usage = useQuery({ queryKey: ["ai-usage", tutor.id, month], queryFn: async () => ((await supabase.from("ai_usage").select("count").eq("tutor_id", tutor.id).eq("month", month)).data ?? []).reduce((s, r) => s + r.count, 0) });
  const [used, setUsed] = useState<number | null>(null);
  const t = TOOLS.find((x) => x[0] === kind)!;

  if (!tutor.ai_enabled) return (
    <Section title={<L ka="AI ასისტენტი" en="AI assistant" />}>
      <p><L ka="ასისტენტი გამორთულია. ჩართვამდე წაიკითხე, როგორ მუშაობს." en="The assistant is off. Read how it works before turning it on." /></p>
      <Link className="btn btn--brand" to="/studio/settings"><L ka="პარამეტრები" en="Open Settings" /></Link>
    </Section>
  );

  const go = async () => {
    setBusy(true); setOut("");
    try {
      const r = await run({ data: { kind, text, tone, lang } });
      if ("error" in r && r.error) return toast(tr(...(ERR[r.error] ?? ERR["unavailable"]!)));
      if ("text" in r) { setOut(r.text ?? ""); setUsed(r.used ?? null); }
    } catch { toast(tr(...ERR["unavailable"]!)); } finally { setBusy(false); }
  };

  return (
    <div className="st-grid">
      <Section title={<L ka="AI ასისტენტი" en="AI assistant" />} right={<span className="pill">{used ?? usage.data ?? 0}/{AI_MONTHLY_LIMIT}</span>}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
          {TOOLS.map(([k, ka, en]) => <button key={k} type="button" className="chip" aria-pressed={kind === k} onClick={() => { setKind(k); setOut(""); }}>{tr(ka, en)}</button>)}
        </div>
        {kind === "reply" && (
          <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
            {([["friendly", "მეგობრული", "Friendly"], ["professional", "პროფესიული", "Professional"], ["short", "მოკლე", "Short"]] as const).map(([k, ka, en]) => <button key={k} type="button" className="chip" aria-pressed={tone === k} onClick={() => setTone(k)}>{tr(ka, en)}</button>)}
          </div>
        )}
        <textarea rows={8} maxLength={6000} value={text} onChange={(e) => setText(e.target.value)} placeholder={tr(t[3], t[4])} style={{ width: "100%" }} />
        <p className="muted" style={{ fontSize: 12 }}><L ka="იგზავნება მხოლოდ ეს ტექსტი. შინაარსი არ ინახება და მოდელის სწავლებისთვის არ გამოიყენება." en="Only this text is sent. Content isn't stored or used for training." /></p>
        <button className="btn btn--brand" type="button" disabled={busy || text.trim().length < 3} onClick={go}>{busy ? <L ka="ვწერ…" en="Drafting…" /> : <L ka="დრაფტის შექმნა" en="Create draft" />}</button>
      </Section>
      <Section title={<><span className="pill pill--brand"><L ka="AI დრაფტი" en="AI draft" /></span></>} right={out ? <button className="btn btn--sm" type="button" onClick={() => { navigator.clipboard?.writeText(out); toast(tr("დაკოპირდა", "Copied")); }}><L ka="კოპირება" en="Copy" /></button> : undefined}>
        {out ? <textarea rows={14} value={out} onChange={(e) => setOut(e.target.value)} style={{ width: "100%" }} aria-label={tr("დრაფტი", "Draft")} />
          : <p className="muted"><L ka="დრაფტი აქ გამოჩნდება. გადახედე და შეცვალე გაგზავნამდე — არაფერი იგზავნება ავტომატურად." en="Your draft appears here. Review and edit before sending — nothing is sent automatically." /></p>}
      </Section>
    </div>
  );
}
