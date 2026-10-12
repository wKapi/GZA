import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { L, toast, useLang } from "@/lib/gza";
import { studentsQuery, useStudio } from "@/lib/studio";
import { asChecks, asItems, STARTERS, starterItems, type Checkpoint, type Plan, type PlanItem } from "@/lib/teach";
import { Section } from "@/components/StudioUI";
import { Trend } from "@/components/Trend";

export const Route = createFileRoute("/_authenticated/studio/plans")({
  head: () => ({ meta: [{ title: "Plans · Gza Studio" }, { name: "description", content: "Lesson plans, templates and progress targets." }, { property: "og:title", content: "Plans · Gza Studio" }, { property: "og:description", content: "Build and assign lesson plans." }] }),
  component: Plans,
});

function Plans() {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const { tutor } = useStudio();
  const qc = useQueryClient();
  const st = useQuery(studentsQuery());
  const q = useQuery({
    queryKey: ["plans", tutor.id],
    queryFn: async () => (await supabase.from("plans").select("*").eq("tutor_id", tutor.id).order("updated_at", { ascending: false })).data ?? [],
  });
  const [edit, setEdit] = useState<Plan | null>(null);
  const names = new Map((st.data ?? []).map((s) => [s.student_id, s.full_name]));
  const refresh = () => qc.invalidateQueries({ queryKey: ["plans"] });

  const create = async (title: string, items: PlanItem[], target: string | null, student: string | null) => {
    const { data, error } = await supabase.from("plans").insert({ tutor_id: tutor.id, student_id: student, title, items, target, start_date: student ? new Date().toISOString().slice(0, 10) : null }).select().single();
    if (error) return toast(tr("ვერ შეიქმნა", "Couldn’t create"));
    refresh(); setEdit(data);
  };

  if (edit) return <Builder plan={edit} names={names} onDone={() => { setEdit(null); refresh(); }} />;
  const templates = (q.data ?? []).filter((p) => !p.student_id);
  const assigned = (q.data ?? []).filter((p) => p.student_id);

  return (
    <>
      <div className="cal-bar">
        <div><h1><L ka={<>სასწავლო <em>გეგმები</em></>} en={<>Lesson <em>plans</em></>} /></h1></div>
        <button className="btn btn--brand btn--sm" type="button" onClick={() => create(tr("ახალი გეგმა", "New plan"), [{ title: tr("გაკვეთილი 1", "Lesson 1") }], null, null)}><L ka="+ ახალი შაბლონი" en="+ New template" /></button>
      </div>
      <Section title={<L ka="მოსწავლეების გეგმები" en="Student plans" />}>
        {assigned.length ? <div className="row-list">{assigned.map((p) => {
          const it = asItems(p.items); const done = it.filter((x) => x.done).length;
          return (
            <div className="row" key={p.id}>
              <div><b>{p.title}</b> · {names.get(p.student_id!) ?? tr("მოსწავლე", "Student")}<br /><small>{tr(`გაკვეთილი ${done} / ${it.length}`, `Lesson ${done} of ${it.length}`)}{p.target ? ` · ${tr("მიზანი", "Target")}: ${p.target}` : ""}</small></div>
              <button className="btn btn--sm" type="button" onClick={() => setEdit(p)}><L ka="გახსნა" en="Open" /></button>
            </div>
          );
        })}</div> : <p style={{ color: "var(--muted)" }}><L ka="მიანიჭე შაბლონი მოსწავლეს — ის თავის გვერდზე დაინახავს პროგრესს." en="Assign a template to a student — they'll see their progress on their own page." /></p>}
      </Section>
      <Section title={<L ka="შენი შაბლონები" en="Your templates" />}>
        {templates.length ? <div className="row-list">{templates.map((p) => (
          <div className="row" key={p.id}>
            <div><b>{p.title}</b><br /><small>{asItems(p.items).length} {tr("ეტაპი", "items")}</small></div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "end" }}>
              <AssignBtn students={st.data ?? []} onPick={(sid) => create(p.title, asItems(p.items).map((x) => ({ ...x, done: false })), p.target, sid)} />
              <button className="btn btn--ghost btn--sm" type="button" onClick={() => setEdit(p)}><L ka="რედაქტირება" en="Edit" /></button>
            </div>
          </div>
        ))}</div> : <p style={{ color: "var(--muted)" }}><L ka="შაბლონი ჯერ არ გაქვს — დაიწყე ქვემოთ მოცემული მზა გეგმით." en="No templates yet — start from a ready-made plan below." /></p>}
      </Section>
      <Section title={<L ka="გზის მზა გეგმები" en="Gza starter plans" />}>
        <div className="row-list">{STARTERS.map((s) => (
          <div className="row" key={s.key}>
            <div><b>{tr(s.ka, s.en)}</b><br /><small>{s.items.length} {tr("გაკვეთილი", "lessons")} · {tr(...s.target)}</small></div>
            <button className="btn btn--ghost btn--sm" type="button" onClick={() => create(tr(s.ka, s.en), starterItems(s, lang), tr(...s.target), null)}><L ka="დააკოპირე" en="Use" /></button>
          </div>
        ))}</div>
      </Section>
    </>
  );
}

function AssignBtn({ students, onPick }: { students: { student_id: string; full_name: string }[]; onPick: (id: string) => void }) {
  const lang = useLang();
  if (!students.length) return null;
  return (
    <select aria-label="Assign" value="" onChange={(e) => e.target.value && onPick(e.target.value)} style={{ height: 36 }}>
      <option value="">{lang === "ka" ? "მიანიჭე…" : "Assign to…"}</option>
      {students.map((s) => <option key={s.student_id} value={s.student_id}>{s.full_name}</option>)}
    </select>
  );
}

function Builder({ plan, names, onDone }: { plan: Plan; names: Map<string, string>; onDone: () => void }) {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const [title, setTitle] = useState(plan.title);
  const [target, setTarget] = useState(plan.target ?? "");
  const [targetDate, setTargetDate] = useState(plan.target_date ?? "");
  const [items, setItems] = useState<PlanItem[]>(asItems(plan.items));
  const [checks, setChecks] = useState<Checkpoint[]>(asChecks(plan.checkpoints));
  const [ck, setCk] = useState({ label: "", score: "" });
  const upd = (i: number, v: Partial<PlanItem>) => setItems(items.map((x, j) => (j === i ? { ...x, ...v } : x)));
  const mv = (i: number, d: number) => { const j = i + d; if (j < 0 || j >= items.length) return; const n = [...items]; [n[i], n[j]] = [n[j]!, n[i]!]; setItems(n); };
  const save = async () => {
    const { error } = await supabase.from("plans").update({ title: title.slice(0, 200) || "Plan", target: target.slice(0, 200) || null, target_date: targetDate || null, items: items.slice(0, 80), checkpoints: checks }).eq("id", plan.id);
    if (error) return toast(tr("ვერ შეინახა", "Couldn’t save"));
    toast(tr("შენახულია", "Saved")); onDone();
  };
  const del = async () => { if (!confirm(tr("წავშალოთ გეგმა?", "Delete this plan?"))) return; await supabase.from("plans").delete().eq("id", plan.id); onDone(); };
  return (
    <>
      <div className="cal-bar">
        <div><button className="btn btn--ghost btn--sm" type="button" onClick={onDone}>← <L ka="გეგმები" en="Plans" /></button>
          {plan.student_id && <span className="pill pill--brand">{names.get(plan.student_id) ?? ""}</span>}</div>
        <div><button className="btn btn--ghost btn--sm" type="button" onClick={del}><L ka="წაშლა" en="Delete" /></button><button className="btn btn--brand btn--sm" type="button" onClick={save}><L ka="შენახვა" en="Save" /></button></div>
      </div>
      <Section title={<L ka="გეგმა" en="Plan" />}>
        <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))" }}>
          <label className="fld"><span className="fld__l"><L ka="სათაური" en="Title" /></span><input className="inp-s" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} /></label>
          <label className="fld"><span className="fld__l"><L ka="მიზანი" en="Target" /></span><input className="inp-s" value={target} maxLength={200} placeholder={tr("მაგ. ბენდი 7.0", "e.g. Band 7.0")} onChange={(e) => setTarget(e.target.value)} /></label>
          <label className="fld"><span className="fld__l"><L ka="მიზნის თარიღი" en="Target date" /></span><input className="inp-s" type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} /></label>
        </div>
      </Section>
      <Section title={<L ka="ეტაპები" en="Outline" />} right={<span className="pill">{items.filter((x) => x.done).length}/{items.length}</span>}>
        <div className="row-list">
          {items.map((it, i) => (
            <div className="row" key={i} style={{ gridTemplateColumns: "auto minmax(0,1fr) auto" }}>
              {plan.student_id ? <input type="checkbox" checked={!!it.done} onChange={(e) => upd(i, { done: e.target.checked })} aria-label={tr("ჩატარდა", "Done")} style={{ accentColor: "var(--brand)", width: 20, height: 20 }} /> : <b style={{ width: 24 }}>{i + 1}</b>}
              <div style={{ display: "grid", gap: 6 }}>
                <input className="inp-s" value={it.title} maxLength={200} onChange={(e) => upd(i, { title: e.target.value })} />
                <input className="inp-s" value={it.goal ?? ""} maxLength={300} placeholder={tr("მიზანი / რესურსები", "Goal / resources")} onChange={(e) => upd(i, { goal: e.target.value })} />
              </div>
              <div style={{ display: "flex", gap: 4 }}>
                <button className="btn btn--ghost btn--sm" type="button" onClick={() => mv(i, -1)} aria-label="Up">↑</button>
                <button className="btn btn--ghost btn--sm" type="button" onClick={() => mv(i, 1)} aria-label="Down">↓</button>
                <button className="btn btn--ghost btn--sm" type="button" onClick={() => setItems(items.filter((_, j) => j !== i))} aria-label={tr("წაშლა", "Remove")}>×</button>
              </div>
            </div>
          ))}
        </div>
        <button className="btn btn--ghost btn--sm" type="button" style={{ marginTop: 10 }} onClick={() => setItems([...items, { title: tr(`გაკვეთილი ${items.length + 1}`, `Lesson ${items.length + 1}`) }])}><L ka="+ ეტაპი" en="+ Add item" /></button>
      </Section>
      {plan.student_id && (
        <Section title={<L ka="საკონტროლო შედეგები" en="Checkpoints" />}>
          <Trend checks={checks} />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
            <input className="inp-s" value={ck.label} maxLength={60} placeholder={tr("მაგ. სანიმუშო ტესტი 1", "e.g. Mock test 1")} onChange={(e) => setCk({ ...ck, label: e.target.value })} />
            <input className="inp-s" type="number" step="0.5" value={ck.score} placeholder={tr("ქულა", "Score")} style={{ width: 100 }} onChange={(e) => setCk({ ...ck, score: e.target.value })} />
            <button className="btn btn--sm" type="button" onClick={() => { if (!ck.label || ck.score === "") return; setChecks([...checks, { label: ck.label, score: Number(ck.score), date: new Date().toISOString().slice(0, 10) }]); setCk({ label: "", score: "" }); }}><L ka="+ დამატება" en="+ Add" /></button>
            {checks.length > 0 && <button className="btn btn--ghost btn--sm" type="button" onClick={() => setChecks(checks.slice(0, -1))}><L ka="ბოლოს წაშლა" en="Remove last" /></button>}
          </div>
          <small style={{ color: "var(--muted)" }}><L ka="მოსწავლე ხედავს თავის ტრენდს. არ დაგავიწყდეს შენახვა." en="The student sees their trend. Remember to save." /></small>
        </Section>
      )}
    </>
  );
}
