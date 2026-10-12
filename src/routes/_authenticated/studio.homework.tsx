import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { L, toast, useLang } from "@/lib/gza";
import { fmtWhen, rpcError } from "@/lib/booking";
import { studentsQuery, useStudio } from "@/lib/studio";
import { asQuiz, asRubric, KINDS, RUBRICS, type Criterion, type Homework, type QuizQ } from "@/lib/teach";
import { Ava, Section } from "@/components/StudioUI";

export const Route = createFileRoute("/_authenticated/studio/homework")({
  head: () => ({ meta: [{ title: "Homework · Gza Studio" }, { name: "description", content: "Assign homework and quizzes, review submissions." }, { property: "og:title", content: "Homework · Gza Studio" }, { property: "og:description", content: "Homework builder and review queue." }] }),
  component: HomeworkPage,
});

function HomeworkPage() {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const { tutor } = useStudio();
  const st = useQuery(studentsQuery());
  const q = useQuery({
    queryKey: ["homework", tutor.id],
    queryFn: async () => (await supabase.from("homework").select("*").eq("tutor_id", tutor.id).order("created_at", { ascending: false })).data ?? [],
  });
  const [tab, setTab] = useState<"queue" | "all" | "new">("queue");
  const [open, setOpen] = useState<Homework | null>(null);
  const names = new Map((st.data ?? []).map((s) => [s.student_id, s.full_name]));
  const nm = (id: string) => names.get(id) ?? tr("მოსწავლე", "Student");
  const all = q.data ?? [];
  const queue = all.filter((h) => h.status === "submitted");
  const done = all.filter((h) => h.status !== "assigned").length;
  const scored = all.filter((h) => h.score != null && h.max_points);
  const avg = scored.length ? Math.round(scored.reduce((s, h) => s + (Number(h.score) / h.max_points!) * 100, 0) / scored.length) : null;

  return (
    <>
      <div className="cal-bar">
        <div><h1><L ka={<>დავალებები და <em>ქვიზები</em></>} en={<>Homework & <em>quizzes</em></>} /></h1></div>
        <button className="btn btn--brand btn--sm" type="button" onClick={() => setTab("new")}><L ka="+ ახალი დავალება" en="+ New homework" /></button>
      </div>
      <div className="kpis" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))" }}>
        <div className="kpi"><small><L ka="შესამოწმებელი" en="To review" /></small><b>{queue.length}</b></div>
        <div className="kpi"><small><L ka="შესრულების მაჩვენებელი" en="Completion rate" /></small><b>{all.length ? Math.round((done / all.length) * 100) : 0}%</b></div>
        <div className="kpi"><small><L ka="საშუალო ქულა" en="Average score" /></small><b>{avg == null ? "—" : `${avg}%`}</b></div>
      </div>
      <div className="chips">
        {([["queue", "შესამოწმებელი", "Review queue"], ["all", "ყველა", "All"], ["new", "ახალი", "New"]] as const).map(([k, ka, en]) => (
          <button key={k} type="button" className="chip" aria-pressed={tab === k} onClick={() => setTab(k)}>{tr(ka, en)}{k === "queue" && queue.length ? ` · ${queue.length}` : ""}</button>
        ))}
      </div>
      {tab === "new" ? <Builder students={st.data ?? []} onDone={() => setTab("all")} /> : (
        (tab === "queue" ? queue : all).length ? (
          <div className="row-list">
            {(tab === "queue" ? queue : all).map((h) => {
              const late = h.due_at && h.submitted_at && Date.parse(h.submitted_at) > Date.parse(h.due_at);
              const overdue = h.status === "assigned" && h.due_at && Date.parse(h.due_at) < Date.now();
              return (
                <div className="row" key={h.id}>
                  <div className="who"><Ava name={nm(h.student_id)} sm /><div style={{ minWidth: 0 }}>
                    <b>{h.title}</b> <span className="pill">{tr(...(KINDS[h.kind] ?? ["", h.kind]))}</span>{" "}
                    <span className={`pill${h.status === "submitted" ? " pill--brand" : h.status === "returned" ? " pill--ok" : ""}`}>{h.status === "assigned" ? tr("მიცემული", "Assigned") : h.status === "submitted" ? tr("ჩაბარებული", "Submitted") : tr("დაბრუნებული", "Returned")}</span>
                    {late && <span className="pill pill--red" style={{ marginLeft: 4 }}><L ka="დაგვიანებით" en="Late" /></span>}
                    {overdue && <span className="pill pill--red" style={{ marginLeft: 4 }}><L ka="ვადაგადაცილებული" en="Overdue" /></span>}
                    <br /><small>{nm(h.student_id)}{h.due_at ? ` · ${tr("ვადა", "Due")} ${fmtWhen(h.due_at, lang)}` : ""}{h.score != null ? ` · ${h.score}${h.max_points ? `/${h.max_points}` : ""}` : ""}</small>
                  </div></div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button className="btn btn--sm" type="button" onClick={() => setOpen(h)}>{h.status === "submitted" ? tr("შეამოწმე", "Review") : tr("გახსნა", "Open")}</button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : <div className="empty"><b>{tab === "queue" ? tr("შესამოწმებელი არაფერია", "Nothing to review") : tr("დავალება ჯერ არ მიგიცია", "No homework yet")}</b></div>
      )}
      {open && <Review h={open} name={nm(open.student_id)} onClose={() => setOpen(null)} />}
    </>
  );
}

function Builder({ students, onDone }: { students: { student_id: string; full_name: string }[]; onDone: () => void }) {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const { tutor } = useStudio();
  const qc = useQueryClient();
  const res = useQuery({ queryKey: ["resources", tutor.id], queryFn: async () => (await supabase.from("resources").select("*").eq("tutor_id", tutor.id).order("created_at", { ascending: false })).data ?? [] });
  const [f, setF] = useState({ student: "", title: "", instructions: "", kind: "writing", grading: "none", max: "10", due: "", est: "", resource: "", rubric: "ielts-w" });
  const [quiz, setQuiz] = useState<QuizQ[]>([]);
  const set = (k: keyof typeof f, v: string) => setF({ ...f, [k]: v });
  const updQ = (i: number, v: Partial<QuizQ>) => setQuiz(quiz.map((x, j) => (j === i ? { ...x, ...v } : x)));
  if (!students.length) return <div className="empty"><b><L ka="დავალების მისაცემად ჯერ მოსწავლე უნდა გყავდეს." en="You need a student with a booking first." /></b></div>;

  const submit = async () => {
    if (!f.student || !f.title.trim()) return toast(tr("აირჩიე მოსწავლე და სათაური", "Pick a student and a title"));
    if (quiz.some((x) => !x.q.trim() || !x.answer.trim() || (x.type === "mc" && (x.options ?? []).filter(Boolean).length < 2))) return toast(tr("შეავსე ქვიზის ყველა კითხვა და სწორი პასუხი", "Fill in every quiz question and its answer"));
    const rubric: Criterion[] = f.grading === "rubric" ? RUBRICS.find((r) => r.key === f.rubric)!.criteria : [];
    const max = f.grading === "points" ? Number(f.max) || 10 : f.grading === "rubric" ? rubric.reduce((s, c) => s + c.max, 0) : null;
    const { error } = await supabase.from("homework").insert({
      tutor_id: tutor.id, student_id: f.student, title: f.title.slice(0, 200), instructions: f.instructions.slice(0, 10000), kind: f.kind,
      grading: f.grading, max_points: max, rubric, quiz: quiz.map((x) => ({ ...x, options: x.type === "mc" ? (x.options ?? []).filter(Boolean) : undefined })),
      resource_id: f.resource || null, est_minutes: f.est ? Number(f.est) : null, due_at: f.due ? new Date(`${f.due}:00+04:00`).toISOString() : null,
    });
    if (error) return toast(tr("ვერ შეინახა", "Couldn’t save"));
    toast(tr("დავალება გაიგზავნა", "Homework assigned")); qc.invalidateQueries({ queryKey: ["homework"] }); onDone();
  };

  return (
    <Section title={<L ka="ახალი დავალება" en="New homework" />}>
      <div style={{ display: "grid", gap: 12 }}>
        <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))" }}>
          <label className="fld"><span className="fld__l"><L ka="მოსწავლე" en="Student" /></span>
            <select value={f.student} onChange={(e) => set("student", e.target.value)}><option value="">—</option>{students.map((s) => <option key={s.student_id} value={s.student_id}>{s.full_name}</option>)}</select></label>
          <label className="fld"><span className="fld__l"><L ka="ტიპი" en="Type" /></span>
            <select value={f.kind} onChange={(e) => set("kind", e.target.value)}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{tr(...v)}</option>)}</select></label>
          <label className="fld"><span className="fld__l"><L ka="ვადა (თბილისი)" en="Due (Tbilisi)" /></span><input className="inp-s" type="datetime-local" value={f.due} onChange={(e) => set("due", e.target.value)} /></label>
          <label className="fld"><span className="fld__l"><L ka="სავარაუდო დრო (წთ)" en="Estimated time (min)" /></span><input className="inp-s" type="number" min={1} max={600} value={f.est} onChange={(e) => set("est", e.target.value)} /></label>
        </div>
        <label className="fld"><span className="fld__l"><L ka="სათაური" en="Title" /></span><input className="inp-s" maxLength={200} value={f.title} onChange={(e) => set("title", e.target.value)} placeholder={tr("მაგ. Task 2 ესე: გარემო", "e.g. Task 2 essay: environment")} /></label>
        <label className="fld"><span className="fld__l"><L ka="ინსტრუქცია" en="Instructions" /></span><textarea className="inp-s" rows={5} maxLength={10000} value={f.instructions} onChange={(e) => set("instructions", e.target.value)} /></label>
        <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))" }}>
          <label className="fld"><span className="fld__l"><L ka="შეფასება" en="Grading" /></span>
            <select value={f.grading} onChange={(e) => set("grading", e.target.value)}><option value="none">{tr("გარეშე", "None")}</option><option value="points">{tr("ქულები", "Points")}</option><option value="rubric">{tr("რუბრიკა", "Rubric")}</option></select></label>
          {f.grading === "points" && <label className="fld"><span className="fld__l"><L ka="მაქს. ქულა" en="Max points" /></span><input className="inp-s" type="number" min={1} max={1000} value={f.max} onChange={(e) => set("max", e.target.value)} /></label>}
          {f.grading === "rubric" && <label className="fld"><span className="fld__l"><L ka="რუბრიკა" en="Rubric" /></span><select value={f.rubric} onChange={(e) => set("rubric", e.target.value)}>{RUBRICS.map((r) => <option key={r.key} value={r.key}>{tr(r.ka, r.en)}</option>)}</select></label>}
          <label className="fld"><span className="fld__l"><L ka="რესურსი ბიბლიოთეკიდან" en="Resource from library" /></span>
            <select value={f.resource} onChange={(e) => set("resource", e.target.value)}><option value="">—</option>{(res.data ?? []).map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</select></label>
        </div>
        <div style={{ display: "grid", gap: 8 }}>
          <b><L ka="ქვიზი (არჩევითი, ავტომატურად სწორდება)" en="Quiz (optional, auto-graded)" /></b>
          {quiz.map((x, i) => (
            <div key={i} className="row" style={{ gridTemplateColumns: "minmax(0,1fr) auto", alignItems: "start" }}>
              <div style={{ display: "grid", gap: 6 }}>
                <input className="inp-s" value={x.q} maxLength={500} placeholder={tr(`კითხვა ${i + 1}`, `Question ${i + 1}`)} onChange={(e) => updQ(i, { q: e.target.value })} />
                {x.type === "mc" ? (
                  <>
                    {(x.options ?? []).map((o, k) => (
                      <label key={k} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <input type="radio" name={`ans-${i}`} checked={x.answer === String(k)} onChange={() => updQ(i, { answer: String(k) })} title={tr("სწორი პასუხი", "Correct answer")} />
                        <input className="inp-s" style={{ flex: 1 }} value={o} maxLength={200} placeholder={tr(`ვარიანტი ${k + 1}`, `Option ${k + 1}`)} onChange={(e) => updQ(i, { options: (x.options ?? []).map((y, j) => (j === k ? e.target.value : y)) })} />
                      </label>
                    ))}
                    <small style={{ color: "var(--muted)" }}><L ka="მონიშნე სწორი პასუხი" en="Select the correct option" /></small>
                  </>
                ) : <input className="inp-s" value={x.answer} maxLength={200} placeholder={tr("სწორი პასუხი", "Correct answer")} onChange={(e) => updQ(i, { answer: e.target.value })} />}
              </div>
              <button className="btn btn--ghost btn--sm" type="button" onClick={() => setQuiz(quiz.filter((_, j) => j !== i))} aria-label={tr("წაშლა", "Remove")}>×</button>
            </div>
          ))}
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn btn--ghost btn--sm" type="button" onClick={() => setQuiz([...quiz, { type: "mc", q: "", options: ["", "", "", ""], answer: "" }])}><L ka="+ არჩევითი კითხვა" en="+ Multiple choice" /></button>
            <button className="btn btn--ghost btn--sm" type="button" onClick={() => setQuiz([...quiz, { type: "short", q: "", answer: "" }])}><L ka="+ მოკლე პასუხი" en="+ Short answer" /></button>
          </div>
        </div>
        <button className="btn btn--brand" type="button" style={{ justifySelf: "start" }} onClick={submit}><L ka="მიეცი დავალება" en="Assign homework" /></button>
      </div>
    </Section>
  );
}

function Review({ h, name, onClose }: { h: Homework; name: string; onClose: () => void }) {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const qc = useQueryClient();
  const quiz = asQuiz(h.quiz);
  const rubric = asRubric(h.rubric);
  const answers = Array.isArray(h.answers) ? (h.answers as unknown[]) : [];
  const [rs, setRs] = useState<number[]>(() => rubric.map((c, i) => Number((h.rubric_scores as number[] | null)?.[i] ?? Math.round(c.max / 2))));
  const [score, setScore] = useState(String(h.score ?? (h.auto_score != null && h.max_points ? Math.round((h.auto_score / Math.max(1, quiz.length)) * h.max_points) : "")));
  const [fb, setFb] = useState(h.feedback ?? "");
  const send = async () => {
    const sc = h.grading === "rubric" ? rs.reduce((a, b) => a + b, 0) : h.grading === "points" ? (score === "" ? null : Number(score)) : null;
    const { error } = await supabase.rpc("return_homework", { _hw: h.id, _score: sc as number, _rubric: h.grading === "rubric" ? rs : (null as unknown as number[]), _feedback: fb });
    if (error) return toast(rpcError(error, lang));
    toast(tr("დაუბრუნდა მოსწავლეს", "Returned to student")); qc.invalidateQueries({ queryKey: ["homework"] }); onClose();
  };
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <aside className="panel" style={{ width: "min(720px,100%)" }} role="dialog" aria-label={h.title}>
        <div className="panel__h"><div><b style={{ fontSize: "1.2rem" }}>{h.title}</b><br /><small style={{ color: "var(--muted)" }}>{name}{h.submitted_at ? ` · ${fmtWhen(h.submitted_at, lang)}` : ""}</small></div>
          <button className="icon-btn" type="button" onClick={onClose} aria-label={tr("დახურვა", "Close")}>×</button></div>
        {h.instructions && <p style={{ whiteSpace: "pre-wrap", fontSize: "var(--t-sm)", color: "var(--muted)" }}>{h.instructions}</p>}
        <h3 style={{ fontSize: "1.05rem" }}><L ka="მოსწავლის პასუხი" en="Submission" /></h3>
        {h.status === "assigned" ? <p style={{ color: "var(--muted)" }}><L ka="ჯერ არ ჩაუბარებია." en="Not submitted yet." /></p> : (
          <>
            {h.submission && <div className="card" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{h.submission}</div>}
            {quiz.length > 0 && (
              <div className="row-list">
                <b>{tr("ქვიზი", "Quiz")}: {h.auto_score}/{quiz.length}</b>
                {quiz.map((x, i) => {
                  const a = answers[i] == null ? "" : String(answers[i]);
                  const ok = x.type === "short" ? a.trim().toLowerCase() === x.answer.trim().toLowerCase() : a === x.answer;
                  return <div key={i} className="row" style={{ gridTemplateColumns: "minmax(0,1fr) auto" }}><div><b>{x.q}</b><br /><small>{x.type === "mc" ? (x.options?.[Number(a)] ?? "—") : a || "—"}{!ok ? ` · ${tr("სწორი", "correct")}: ${x.type === "mc" ? x.options?.[Number(x.answer)] : x.answer}` : ""}</small></div><span className={`pill ${ok ? "pill--ok" : "pill--red"}`}>{ok ? "✓" : "✗"}</span></div>;
                })}
              </div>
            )}
          </>
        )}
        {h.status === "submitted" ? (
          <div style={{ display: "grid", gap: 10 }}>
            <h3 style={{ fontSize: "1.05rem" }}><L ka="შეფასება" en="Feedback" /></h3>
            {h.grading === "rubric" && rubric.map((c, i) => (
              <label key={c.name} className="range"><span className="vals"><span>{c.name}</span><b>{rs[i]}/{c.max}</b></span>
                <input type="range" min={0} max={c.max} step={c.max === 9 ? 0.5 : 1} value={rs[i]} onChange={(e) => setRs(rs.map((v, j) => (j === i ? Number(e.target.value) : v)))} /></label>
            ))}
            {h.grading === "points" && <label className="fld"><span className="fld__l"><L ka="ქულა" en="Score" /> / {h.max_points}</span><input className="inp-s" type="number" min={0} max={h.max_points ?? 1000} value={score} onChange={(e) => setScore(e.target.value)} style={{ width: 120 }} /></label>}
            <div className="chips">
              {[["კარგი სტრუქტურა!", "Great structure!"], ["მეტი მაგალითი დაამატე.", "Add more examples."], ["შეამოწმე დროები.", "Check your verb tenses."], ["ლექსიკა გაამრავალფეროვნე.", "Vary your vocabulary."]].map(([ka, en]) => (
                <button key={en} type="button" className="chip" style={{ fontSize: ".72rem" }} onClick={() => setFb((fb ? fb + "\n" : "") + tr(ka!, en!))}>+ {tr(ka!, en!)}</button>
              ))}
            </div>
            <textarea className="inp-s" rows={6} maxLength={10000} value={fb} onChange={(e) => setFb(e.target.value)} placeholder={tr("კომენტარი მოსწავლისთვის", "Comments for the student")} />
            <button className="btn btn--brand" type="button" style={{ justifySelf: "start" }} onClick={send}><L ka="დაუბრუნე მოსწავლეს" en="Return to student" /></button>
          </div>
        ) : h.status === "returned" ? (
          <div className="card"><b><L ka="შენი შეფასება" en="Your feedback" /></b>{h.score != null && <p>{h.score}{h.max_points ? ` / ${h.max_points}` : ""}</p>}<p style={{ whiteSpace: "pre-wrap" }}>{h.feedback}</p></div>
        ) : (
          <button className="btn btn--ghost btn--sm" type="button" style={{ justifySelf: "start" }} onClick={async () => { if (!confirm(tr("წავშალოთ დავალება?", "Delete this homework?"))) return; await supabase.from("homework").delete().eq("id", h.id); qc.invalidateQueries({ queryKey: ["homework"] }); onClose(); }}><L ka="წაშლა" en="Delete" /></button>
        )}
      </aside>
    </>
  );
}
