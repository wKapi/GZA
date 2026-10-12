import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { L, useLang } from "@/lib/gza";
import { fmtWhen } from "@/lib/booking";
import { studentsQuery, studioDataQuery, useStudio, type StudioBooking } from "@/lib/studio";
import { Ava } from "@/components/StudioUI";
import { LessonPanel, StatusPill } from "@/components/LessonPanel";

export const Route = createFileRoute("/_authenticated/studio/lessons")({
  head: () => ({ meta: [{ title: "Lessons · Gza Studio" }, { name: "description", content: "All your lessons, past and upcoming, with summaries." }, { property: "og:title", content: "Lessons · Gza Studio" }, { property: "og:description", content: "Your lesson list." }] }),
  component: Lessons,
});

function Lessons() {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const { tutor } = useStudio();
  const d = useQuery(studioDataQuery(tutor.id));
  const st = useQuery(studentsQuery());
  const [f, setF] = useState<"up" | "past" | "nosum" | "cancel">("up");
  const [open, setOpen] = useState<StudioBooking | null>(null);
  if (!d.data) return <div className="skel" />;
  const names = new Map((st.data ?? []).map((s) => [s.student_id, s.full_name]));
  const nm = (id: string) => names.get(id) ?? tr("მოსწავლე", "Student");
  const now = Date.now();
  const all = d.data.bookings.filter((b) => b.status !== "expired" && b.status !== "pending_payment");
  const list = (f === "up" ? all.filter((b) => b.status === "confirmed" && Date.parse(b.ends_at) > now)
    : f === "past" ? all.filter((b) => ["completed", "confirmed", "disputed"].includes(b.status) && Date.parse(b.ends_at) <= now).reverse()
    : f === "nosum" ? all.filter((b) => ["completed", "confirmed", "disputed"].includes(b.status) && Date.parse(b.ends_at) <= now && !b.summary).reverse()
    : all.filter((b) => b.status === "cancelled").reverse());
  return (
    <>
      <h1><L ka={<>ყველა <em>გაკვეთილი</em></>} en={<>All <em>lessons</em></>} /></h1>
      <div className="chips">
        {([["up", "მომავალი", "Upcoming"], ["past", "წარსული", "Past"], ["nosum", "შეჯამების გარეშე", "Needs summary"], ["cancel", "გაუქმებული", "Cancelled"]] as const).map(([k, ka, en]) => (
          <button key={k} type="button" className="chip" aria-pressed={f === k} onClick={() => setF(k)}>{tr(ka, en)}</button>
        ))}
      </div>
      {list.length ? (
        <div className="row-list">
          {list.map((b) => (
            <div className="row" key={b.id}>
              <div className="who"><Ava name={nm(b.student_id)} sm /><div style={{ minWidth: 0 }}><b>{nm(b.student_id)}</b> <StatusPill s={b.status} />{b.package_purchase_id && <span className="pill pill--brand" style={{ marginLeft: 4 }}>P</span>}<br /><small>{fmtWhen(b.starts_at, lang)}{b.goal ? ` · ${b.goal}` : ""}</small></div></div>
              <button className="btn btn--ghost btn--sm" type="button" onClick={() => setOpen(b)}>{f === "nosum" ? tr("დაწერე", "Write") : tr("გახსნა", "Open")}</button>
            </div>
          ))}
        </div>
      ) : <div className="empty"><b><L ka="აქ ჯერ არაფერია" en="Nothing here yet" /></b></div>}
      {open && <LessonPanel b={open} name={nm(open.student_id)} all={d.data.bookings} onClose={() => setOpen(null)} />}
    </>
  );
}
