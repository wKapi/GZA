import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { L, useLang } from "@/lib/gza";
import { STAGE, stageOf, studentsQuery, studioDataQuery, useStudio } from "@/lib/studio";
import { Ava } from "@/components/StudioUI";
import { Chat } from "@/components/Chat";

export const Route = createFileRoute("/_authenticated/studio/inbox")({
  validateSearch: (s: Record<string, unknown>) => ({ s: typeof s["s"] === "string" ? s["s"] : undefined }) as { s?: string | undefined },
  head: () => ({ meta: [{ title: "Inbox · Gza Studio" }, { name: "description", content: "Messages with your students." }, { property: "og:title", content: "Inbox · Gza Studio" }, { property: "og:description", content: "Chat with students who booked you." }] }),
  component: Inbox,
});

function Inbox() {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const { tutor, uid } = useStudio();
  const { s } = Route.useSearch();
  const nav = useNavigate({ from: "/studio/inbox" });
  const st = useQuery(studentsQuery());
  const d = useQuery(studioDataQuery(tutor.id));
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "unread" | "pkg" | "risk">("all");
  const list = (st.data ?? [])
    .filter((x) => x.full_name.toLowerCase().includes(q.toLowerCase()))
    .filter((x) => filter === "all" || (filter === "unread" ? x.unread > 0 : filter === "pkg" ? x.has_package : stageOf(x) === "risk"))
    .sort((a, b) => Date.parse(b.last_msg ?? b.last_lesson ?? b.first_lesson ?? "1970") - Date.parse(a.last_msg ?? a.last_lesson ?? a.first_lesson ?? "1970"));
  const cur = (st.data ?? []).find((x) => x.student_id === s);
  const nextB = cur && d.data?.bookings.find((b) => b.student_id === cur.student_id && b.status === "confirmed" && Date.parse(b.starts_at) > Date.now());

  return (
    <div className={`inbox${cur ? " ctx" : ""}`} data-open={cur ? "true" : "false"}>
      <div className="inbox__list">
        <div style={{ padding: 12, display: "grid", gap: 8, borderBottom: "1px solid var(--line)" }}>
          <input className="inp-s" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("ძებნა", "Search")} aria-label={tr("ძებნა", "Search")} />
          <div className="chips">
            {([["all", "ყველა", "All"], ["unread", "წაუკითხავი", "Unread"], ["pkg", "პაკეტით", "With package"], ["risk", "რისკი", "At risk"]] as const).map(([k, ka, en]) => (
              <button key={k} type="button" className="chip" style={{ fontSize: ".72rem" }} aria-pressed={filter === k} onClick={() => setFilter(k)}>{tr(ka, en)}</button>
            ))}
          </div>
        </div>
        {list.map((x) => (
          <button key={x.student_id} type="button" aria-current={x.student_id === s} onClick={() => nav({ search: { s: x.student_id } })}>
            <Ava name={x.full_name} sm />
            <div><b>{x.full_name}</b><small>{x.goal || tr(STAGE[stageOf(x)][0], STAGE[stageOf(x)][1])}</small></div>
            {x.unread > 0 ? <span className="pill pill--brand">{x.unread}</span> : <span />}
          </button>
        ))}
        {!list.length && <p style={{ padding: 16, color: "var(--muted)" }}><L ka="საუბარი შესაძლებელია მოსწავლეებთან, ვინც დაგჯავშნა." en="You can chat with students who have booked you." /></p>}
      </div>
      {cur ? (
        <Chat key={cur.student_id} tutorId={tutor.id} studentId={cur.student_id} name={cur.full_name} me={uid} asTutor onBack={() => nav({ search: { s: undefined } })} />
      ) : (
        <div className="chat" style={{ placeItems: "center", display: "grid" }}><p style={{ color: "var(--muted)" }}><L ka="აირჩიე საუბარი" en="Pick a conversation" /></p></div>
      )}
      {cur && (
        <aside className="inbox__ctx">
          <div className="who"><Ava name={cur.full_name} /><b>{cur.full_name}</b></div>
          <span className="pill">{tr(STAGE[stageOf(cur)][0], STAGE[stageOf(cur)][1])}</span>
          <dl className="dl">
            <dt><L ka="მიზანი" en="Goal" /></dt><dd>{cur.goal || "—"}</dd>
            <dt><L ka="გაკვეთილები" en="Lessons" /></dt><dd>{cur.lessons_done}</dd>
            <dt><L ka="შემდეგი" en="Next" /></dt><dd>{nextB ? new Date(nextB.starts_at).toLocaleString(lang === "ka" ? "ka-GE" : "en-GB", { timeZone: "Asia/Tbilisi", weekday: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "—"}</dd>
            {cur.has_package && <><dt><L ka="პაკეტი" en="Package" /></dt><dd>{cur.pkg_left} {tr("დარჩა", "left")}</dd></>}
          </dl>
          <Link className="btn btn--sm" to="/studio/students/$id" params={{ id: cur.student_id }}><L ka="პროფილი" en="Open student" /></Link>
        </aside>
      )}
    </div>
  );
}
