import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { L, toast, useLang } from "@/lib/gza";
import { studioDataQuery, useStudio } from "@/lib/studio";
import { Section } from "@/components/StudioUI";

export const Route = createFileRoute("/_authenticated/studio/reviews")({
  head: () => ({ meta: [{ title: "Reviews · Gza Studio" }, { name: "description", content: "Reply to, pin and flag your verified reviews." }, { property: "og:title", content: "Reviews · Gza Studio" }, { property: "og:description", content: "Your reviews in one place." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Reviews,
});

const PRAISE: [RegExp, string, string][] = [
  [/patien|მოთმინ/i, "მომთმენი", "Patient"], [/clear|explain|ახსნ|გასაგებ/i, "გასაგებად ხსნის", "Clear explanations"],
  [/structur|plan|სტრუქტ|გეგმ/i, "სტრუქტურა", "Structure"], [/fun|enjoy|სახალისო/i, "სახალისო", "Fun lessons"],
  [/result|score|pass|ქულ|ჩავაბარე/i, "შედეგები", "Results"], [/friendly|kind|თბილ|კეთილ/i, "თბილი", "Friendly"],
];

function Reviews() {
  const { tutor } = useStudio();
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const qc = useQueryClient();
  const q = useQuery(studioDataQuery(tutor.id));
  const flags = useQuery({ queryKey: ["review-flags", tutor.id], queryFn: async () => (await supabase.from("review_flags").select("review_id")).data ?? [] });
  const [tab, setTab] = useState<"need" | "done" | "all">("need");
  const [stars, setStars] = useState(0);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<string | null>(null);
  const all = (q.data?.reviews ?? []).slice().sort((a, b) => b.created_at.localeCompare(a.created_at));
  const flagged = new Set((flags.data ?? []).map((f) => f.review_id));
  const list = all.filter((r) => (tab === "need" ? !r.replied_at : tab === "done" ? !!r.replied_at : true) && (!stars || r.rating === stars));
  const dist = [5, 4, 3, 2, 1].map((s) => [s, all.filter((r) => r.rating === s).length] as const);
  const themes = PRAISE.map(([re, ka, en]) => [tr(ka, en), all.filter((r) => re.test(`${r.body_en ?? ""} ${r.body_ka ?? ""}`)).length] as const).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  const refresh = () => { qc.invalidateQueries({ queryKey: ["studio-data"] }); qc.invalidateQueries({ queryKey: ["review-flags"] }); };

  const send = async (id: string) => {
    const t = (draft[id] ?? "").trim();
    const { error } = await supabase.rpc("reply_to_review", { _review: id, _reply: t.slice(0, 500) });
    if (error) return toast(tr("ვერ გაიგზავნა", "Couldn’t send"));
    toast(tr("პასუხი გამოქვეყნდა", "Reply published")); setPreview(null); refresh();
  };
  const pin = async (id: string) => {
    const { error } = await supabase.rpc("pin_review", { _review: id });
    if (error) return toast(tr("ვერ მოხერხდა", "Couldn’t pin"));
    toast(tr("პროფილზე მიმაგრდა", "Pinned on your profile")); refresh();
  };
  const flag = async (id: string) => {
    const reason = window.prompt(tr("რატომ? (შეურაცხყოფა, პირადი მონაცემები, გაკვეთილთან კავშირი არ აქვს)", "Why? (abuse, personal data, unrelated to the lesson)"));
    if (!reason) return;
    const { error } = await supabase.rpc("flag_review", { _review: id, _reason: reason });
    if (error) return toast(tr("მიუთითე მიზეზი (მინ. 5 სიმბოლო)", "Add a reason (5+ characters)"));
    toast(tr("ადმინს გადაეცა. შეფასება ხილული რჩება.", "Sent to admin. The review stays visible.")); refresh();
  };

  return (
    <div className="st-grid">
      <Section title={<L ka="შეფასებები" en="Reviews" />} right={<span className="pill">★ {Number(tutor.rating_avg).toFixed(1)} · {all.length}</span>}>
        <div className="seg" role="tablist" style={{ marginBottom: 12 }}>
          {([["need", "საპასუხო", "Needs reply"], ["done", "პასუხგაცემული", "Replied"], ["all", "ყველა", "All"]] as const).map(([k, ka, en]) => (
            <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)}>{tr(ka, en)}</button>
          ))}
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
          {[0, 5, 4, 3, 2, 1].map((s) => <button key={s} type="button" className="chip" aria-pressed={stars === s} onClick={() => setStars(s)}>{s ? `${s}★` : tr("ყველა", "Any")}</button>)}
        </div>
        {!list.length && <p className="muted"><L ka="აქ ჯერ არაფერია." en="Nothing here yet." /></p>}
        <div style={{ display: "grid", gap: 12 }}>
          {list.map((r) => (
            <article key={r.id} className="card" style={{ padding: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                <b>{tr(r.author_ka, r.author_en).split(" ")[0]} · {"★".repeat(r.rating)}</b>
                <span className="muted" style={{ fontSize: 13 }}>
                  {r.booking_id && <span className="pill pill--ok"><L ka="დადასტურებული გაკვეთილი" en="Verified lesson" /></span>} {r.lessons_with_tutor} <L ka="გაკვ." en="lessons" /> · {new Date(r.created_at).toLocaleDateString()}
                </span>
              </div>
              <p>{tr(r.body_ka ?? r.body_en ?? "", r.body_en ?? r.body_ka ?? "")}</p>
              {r.replied_at ? (
                <p className="muted" style={{ borderLeft: "3px solid var(--brand)", paddingLeft: 10 }}><b><L ka="შენი პასუხი:" en="Your reply:" /></b> {r.tutor_reply_en ?? r.tutor_reply_ka}</p>
              ) : preview === r.id ? (
                <div className="chat__warn">
                  <p><b><L ka="გადახედვა — გამოქვეყნების შემდეგ ვერ შეცვლი ან წაშლი." en="Preview — once published it can't be edited or deleted." /></b></p>
                  <p>{draft[r.id]}</p>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button className="btn btn--brand" type="button" onClick={() => send(r.id)}><L ka="გამოქვეყნება" en="Publish" /></button>
                    <button className="btn" type="button" onClick={() => setPreview(null)}><L ka="რედაქტირება" en="Edit" /></button>
                  </div>
                </div>
              ) : (
                <div style={{ display: "grid", gap: 6 }}>
                  <textarea rows={2} maxLength={500} placeholder={tr("საჯარო პასუხი (500 სიმბოლო)", "Public reply (500 characters)")} value={draft[r.id] ?? ""} onChange={(e) => setDraft({ ...draft, [r.id]: e.target.value })} />
                  <small className="muted">{(draft[r.id] ?? "").length}/500</small>
                </div>
              )}
              <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                {!r.replied_at && preview !== r.id && <button className="btn btn--sm" type="button" disabled={!(draft[r.id] ?? "").trim()} onClick={() => setPreview(r.id)}><L ka="გადახედვა" en="Preview reply" /></button>}
                <button className="btn btn--sm" type="button" onClick={() => pin(r.id)} aria-pressed={r.featured}>{r.featured ? tr("მიმაგრებულია", "Pinned") : tr("მიმაგრება", "Pin on profile")}</button>
                {flagged.has(r.id) ? <span className="pill"><L ka="ადმინთან" en="With admin" /></span> : <button className="btn btn--sm" type="button" onClick={() => flag(r.id)}><L ka="მონიშვნა" en="Flag" /></button>}
              </div>
            </article>
          ))}
        </div>
      </Section>
      <Section title={<L ka="განაწილება" en="Rating breakdown" />}>
        <div style={{ display: "grid", gap: 6 }}>
          {dist.map(([s, n]) => (
            <div key={s} style={{ display: "grid", gridTemplateColumns: "28px 1fr 28px", gap: 8, alignItems: "center" }}>
              <span>{s}★</span>
              <span style={{ height: 8, background: "var(--line)", borderRadius: 4, overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: `${all.length ? (n / all.length) * 100 : 0}%`, background: "var(--brand)" }} /></span>
              <span className="muted">{n}</span>
            </div>
          ))}
        </div>
        <h3 style={{ marginTop: 16 }}><L ka="რას აქებენ მოსწავლეები" en="What students praise" /></h3>
        <p className="muted" style={{ fontSize: 13 }}><L ka="საკვანძო სიტყვების მიხედვით" en="Based on keywords in reviews" /></p>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {themes.length ? themes.map(([t, n]) => <span key={t} className="pill">{t} · {n}</span>) : <span className="muted"><L ka="ჯერ საკმარისი შეფასება არ არის" en="Not enough reviews yet" /></span>}
        </div>
      </Section>
    </div>
  );
}
