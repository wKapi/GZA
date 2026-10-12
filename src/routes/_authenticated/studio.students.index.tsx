import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { L, useLang } from "@/lib/gza";
import { STAGE, stageOf, studentsQuery, type Stage } from "@/lib/studio";
import { Ava } from "@/components/StudioUI";

const STAGES = ["trial", "active", "package", "risk", "alumni"] as const;

export const Route = createFileRoute("/_authenticated/studio/students/")({
  validateSearch: (s: Record<string, unknown>) => ({ stage: (STAGES as readonly string[]).includes(String(s["stage"])) ? (s["stage"] as Stage) : undefined }) as { stage?: Stage | undefined },
  head: () => ({ meta: [{ title: "Students · Gza Studio" }, { name: "description", content: "Everyone you teach, with stage, progress and packages." }, { property: "og:title", content: "Students · Gza Studio" }, { property: "og:description", content: "Your student list." }] }),
  component: Students,
});

const dt = (iso: string | null, lang: string) => (iso ? new Date(iso).toLocaleDateString(lang === "ka" ? "ka-GE" : "en-GB", { timeZone: "Asia/Tbilisi", day: "numeric", month: "short" }) : "—");

function Students() {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const { stage } = Route.useSearch();
  const nav = useNavigate();
  const st = useQuery(studentsQuery());
  const [q, setQ] = useState("");
  if (!st.data) return <div className="skel" />;
  const all = st.data.map((s) => ({ ...s, stage: stageOf(s) }));
  const list = all.filter((s) => (!stage || s.stage === stage) && s.full_name.toLowerCase().includes(q.toLowerCase()));
  const csv = () => {
    const rows = [["name", "stage", "goal", "lessons", "last", "next", "earned_gel"], ...list.map((s) => [s.full_name, s.stage, s.goal ?? "", s.lessons_done, s.last_lesson ?? "", s.next_lesson ?? "", Number(s.earned).toFixed(2)])];
    const blob = new Blob([rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "gza-students.csv"; a.click();
  };
  return (
    <>
      <div className="cal-bar">
        <div><h1><L ka={<>შენი <em>მოსწავლეები</em></>} en={<>Your <em>students</em></>} /></h1></div>
        <button className="btn btn--ghost btn--sm" type="button" onClick={csv}>⤓ CSV</button>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <input className="inp-s" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("ძებნა სახელით", "Search by name")} style={{ width: 220 }} />
        <div className="chips">
          <button type="button" className="chip" aria-pressed={!stage} onClick={() => nav({ to: "/studio/students", search: { stage: undefined } })}>{tr("ყველა", "All")} · {all.length}</button>
          {STAGES.map((k) => (
            <button key={k} type="button" className="chip" aria-pressed={stage === k} onClick={() => nav({ to: "/studio/students", search: { stage: k } })}>{tr(STAGE[k][0], STAGE[k][1])} · {all.filter((s) => s.stage === k).length}</button>
          ))}
        </div>
      </div>
      {list.length ? (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr>
              <th>{tr("მოსწავლე", "Student")}</th><th>{tr("ეტაპი", "Stage")}</th><th>{tr("მიზანი", "Goal")}</th><th>{tr("გაკვ.", "Lessons")}</th>
              <th>{tr("ბოლო", "Last")}</th><th>{tr("შემდეგი", "Next")}</th><th>{tr("პაკეტი", "Package")}</th><th>{tr("შემოსავალი", "Earned")}</th><th>★</th><th>✉</th>
            </tr></thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.student_id} className="click" onClick={() => nav({ to: "/studio/students/$id", params: { id: s.student_id } })}>
                  <td><div className="who"><Ava name={s.full_name} sm /><b>{s.full_name}</b></div></td>
                  <td><span className={`pill${s.stage === "risk" ? " pill--red" : s.stage === "package" ? " pill--brand" : s.stage === "active" ? " pill--ok" : ""}`}>{tr(STAGE[s.stage][0], STAGE[s.stage][1])}</span></td>
                  <td style={{ maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.goal || "—"}</td>
                  <td>{s.lessons_done}</td>
                  <td>{dt(s.last_lesson, lang)}</td>
                  <td>{dt(s.next_lesson, lang)}</td>
                  <td>{s.has_package ? `${s.pkg_left} ${tr("დარჩა", "left")}` : "—"}</td>
                  <td>{Number(s.earned).toFixed(0)} ₾</td>
                  <td>{s.rating ?? "—"}</td>
                  <td>{s.unread ? <span className="pill pill--brand">{s.unread}</span> : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty"><b><L ka="მოსწავლეები აქ გამოჩნდებიან პირველი ჯავშნის შემდეგ" en="Students appear here after their first booking" /></b></div>
      )}
    </>
  );
}
