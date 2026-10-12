import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { L, Shell, toast, useLang } from "@/lib/gza";
import { fmtWhen, rpcError } from "@/lib/booking";
import { asQuiz, KINDS, openResource, type Homework } from "@/lib/teach";
import "@/gza/studio.css";

export const Route = createFileRoute("/_authenticated/homework")({
  head: () => ({ meta: [{ title: "My homework · Gza" }, { name: "description", content: "Homework and quizzes from your tutors." }, { property: "og:title", content: "My homework · Gza" }, { property: "og:description", content: "Your homework on Gza." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: MyHomework,
});

function MyHomework() {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const { user } = Route.useRouteContext();
  const q = useQuery({
    queryKey: ["my-homework", user.id],
    queryFn: async () => {
      const { data } = await supabase.from("homework").select("*, tutor:tutors(name_ka,name_en), resource:resources(*)").eq("student_id", user.id).order("created_at", { ascending: false });
      return data ?? [];
    },
  });
  const [open, setOpen] = useState<string | null>(null);
  const todo = (q.data ?? []).filter((h) => h.status === "assigned");
  const rest = (q.data ?? []).filter((h) => h.status !== "assigned");
  const Card = ({ h }: { h: (typeof todo)[number] }) => (
    <div className="lesson" style={{ display: "grid", gap: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <div style={{ minWidth: 0 }}>
          <b>{h.title}</b> <span className="rv__tag">{tr(...(KINDS[h.kind] ?? ["", h.kind]))}</span>
          <div style={{ fontSize: "var(--t-sm)", color: "var(--muted)" }}>{h.tutor ? tr(h.tutor.name_ka, h.tutor.name_en) : ""}{h.due_at ? ` · ${tr("ვადა", "Due")} ${fmtWhen(h.due_at, lang)}` : ""}{h.est_minutes ? ` · ~${h.est_minutes} ${tr("წთ", "min")}` : ""}</div>
        </div>
        <button className="btn btn--sm" type="button" onClick={() => setOpen(open === h.id ? null : h.id)}>{h.status === "assigned" ? tr("შესრულება", "Do it") : tr("ნახვა", "View")}</button>
      </div>
      {open === h.id && <Detail h={h} resource={h.resource} />}
    </div>
  );
  return (
    <Shell>
      <div className="wrap" style={{ maxWidth: 820, display: "grid", gap: 16 }}>
        <h1><L ka={<>ჩემი <em>დავალებები</em></>} en={<>My <em>homework</em></>} /></h1>
        {q.isLoading ? <div className="skel" style={{ minHeight: 200 }} /> : (
          <>
            <h2 style={{ fontSize: "1.3rem" }}><L ka="შესასრულებელი" en="To do" /></h2>
            {todo.length ? todo.map((h) => <Card key={h.id} h={h} />) : <div className="empty"><b><L ka="ყველაფერი შესრულებულია" en="All done" /></b></div>}
            {rest.length > 0 && <h2 style={{ fontSize: "1.3rem" }}><L ka="ჩაბარებული" en="Submitted" /></h2>}
            {rest.map((h) => <Card key={h.id} h={h} />)}
          </>
        )}
      </div>
    </Shell>
  );
}

function Detail({ h, resource }: { h: Homework; resource: Parameters<typeof openResource>[0] | null }) {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const qc = useQueryClient();
  const quiz = asQuiz(h.quiz);
  const [text, setText] = useState(h.submission ?? "");
  const [ans, setAns] = useState<string[]>(() => quiz.map((_, i) => String((h.answers as unknown[] | null)?.[i] ?? "")));
  const locked = h.status === "returned";
  const submit = async () => {
    if (!text.trim() && !quiz.length) return toast(tr("დაწერე პასუხი", "Write your answer"));
    const { data, error } = await supabase.rpc("submit_homework", { _hw: h.id, _text: text, _answers: ans });
    if (error) return toast(rpcError(error, lang));
    toast(quiz.length ? tr(`ჩაბარდა! ქვიზი: ${data}/${quiz.length}`, `Submitted! Quiz: ${data}/${quiz.length}`) : tr("ჩაბარდა!", "Submitted!"));
    qc.invalidateQueries({ queryKey: ["my-homework"] });
  };
  return (
    <div style={{ display: "grid", gap: 10 }}>
      {h.instructions && <p style={{ whiteSpace: "pre-wrap" }}>{h.instructions}</p>}
      {resource && (resource.kind === "text" ? <div className="card" style={{ whiteSpace: "pre-wrap" }}>{resource.body}</div>
        : <button className="btn btn--ghost btn--sm" type="button" style={{ justifySelf: "start" }} onClick={() => openResource(resource)}>📎 {resource.title}</button>)}
      {quiz.map((x, i) => (
        <fieldset key={i} style={{ border: "1px solid var(--line)", borderRadius: 12, padding: 12, display: "grid", gap: 6 }} disabled={locked}>
          <legend style={{ fontWeight: 600, padding: "0 4px" }}>{i + 1}. {x.q}</legend>
          {x.type === "mc" ? (x.options ?? []).map((o, k) => (
            <label key={k} className="check"><input type="radio" name={`q-${h.id}-${i}`} checked={ans[i] === String(k)} onChange={() => setAns(ans.map((v, j) => (j === i ? String(k) : v)))} /> <span>{o}</span></label>
          )) : <input className="inp-s" value={ans[i]} maxLength={200} onChange={(e) => setAns(ans.map((v, j) => (j === i ? e.target.value : v)))} />}
        </fieldset>
      ))}
      <textarea className="inp-s" rows={6} maxLength={20000} value={text} disabled={locked} onChange={(e) => setText(e.target.value)} placeholder={tr("შენი პასუხი…", "Your answer…")} style={{ borderRadius: 12, border: "1px solid var(--line-strong)", padding: 12, font: "inherit", background: "var(--surface)", color: "var(--fg)" }} />
      {!locked && <button className="btn btn--brand btn--sm" type="button" style={{ justifySelf: "start" }} onClick={submit}>{h.status === "submitted" ? tr("ხელახლა ჩაბარება", "Resubmit") : tr("ჩაბარება", "Submit")}</button>}
      {h.status === "returned" && (
        <div className="card" style={{ background: "var(--ok-soft)" }}>
          <b><L ka="მასწავლებლის შეფასება" en="Tutor feedback" /></b>
          {h.score != null && <p style={{ fontSize: "1.4rem", fontWeight: 800 }}>{h.score}{h.max_points ? ` / ${h.max_points}` : ""}</p>}
          {h.auto_score != null && <p>{tr("ქვიზი", "Quiz")}: {h.auto_score}/{quiz.length}</p>}
          <p style={{ whiteSpace: "pre-wrap" }}>{h.feedback}</p>
        </div>
      )}
    </div>
  );
}
