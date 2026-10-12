import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { L, toast, useLang } from "@/lib/gza";
import { fmtWhen } from "@/lib/booking";
import { STAGE, stageOf, studentsQuery, studioDataQuery, useStudio, type StudioBooking } from "@/lib/studio";
import { Ava, Section } from "@/components/StudioUI";
import { LessonPanel, StatusPill } from "@/components/LessonPanel";
import { Chat } from "@/components/Chat";

export const Route = createFileRoute("/_authenticated/studio/students/$id")({
  head: () => ({ meta: [{ title: "Student · Gza Studio" }, { name: "description", content: "Lessons, notes, packages and messages for one student." }, { property: "og:title", content: "Student · Gza Studio" }, { property: "og:description", content: "Student details." }] }),
  component: Student,
});

function Student() {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const { id } = Route.useParams();
  const { tutor, uid } = useStudio();
  const qc = useQueryClient();
  const st = useQuery(studentsQuery());
  const d = useQuery(studioDataQuery(tutor.id));
  const [tab, setTab] = useState<"overview" | "timeline" | "notes" | "packages" | "messages">("overview");
  const [open, setOpen] = useState<StudioBooking | null>(null);
  const notes = useQuery({
    queryKey: ["notes", tutor.id, id, "all"],
    queryFn: async () => (await supabase.from("student_notes").select("*").eq("tutor_id", tutor.id).eq("student_id", id).order("pinned", { ascending: false }).order("created_at", { ascending: false })).data ?? [],
  });
  const msgs = useQuery({
    queryKey: ["thread", tutor.id, id],
    queryFn: async () => (await supabase.from("messages").select("*").eq("tutor_id", tutor.id).eq("student_id", id).order("created_at").limit(500)).data ?? [],
  });
  const s = st.data?.find((x) => x.student_id === id);
  if (!st.data || !d.data) return <div className="skel" />;
  if (!s) return <div className="empty"><b><L ka="მოსწავლე ვერ მოიძებნა" en="Student not found" /></b><p><Link className="lnk" to="/studio/students"><L ka="← ყველა მოსწავლე" en="← All students" /></Link></p></div>;
  const bk = d.data.bookings.filter((b) => b.student_id === id);
  const pk = d.data.packages.filter((p) => p.student_id === id);
  const done = bk.filter((b) => ["completed", "confirmed", "disputed"].includes(b.status) && Date.parse(b.ends_at) < Date.now());
  const missed = bk.filter((b) => b.status === "cancelled" && b.cancelled_by === "student" && b.refund_gel === 0).length;
  const attendance = done.length + missed ? Math.round((done.length / (done.length + missed)) * 100) : 100;
  const stage = stageOf(s);
  const refreshNotes = () => qc.invalidateQueries({ queryKey: ["notes", tutor.id, id] });

  const nba = stage === "trial" ? tr("შესთავაზე 4-გაკვეთილიანი პაკეტი", "Propose a 4-lesson package")
    : stage === "risk" ? tr("მიწერე: „დიდი ხანია არ გვინახავს — დავჯავშნოთ?“", "Send: “It's been a while — want to book?”")
    : !s.next_lesson ? tr("შესთავაზე შემდეგი გაკვეთილის დრო", "Suggest a time for the next lesson")
    : tr("დაწერე შეჯამება ბოლო გაკვეთილის შემდეგ", "Write a summary after the last lesson");

  const timeline = [
    ...bk.map((b) => ({ t: b.starts_at, k: "b" as const, b })),
    ...(msgs.data ?? []).map((m) => ({ t: m.created_at, k: "m" as const, m })),
    ...(notes.data ?? []).map((n) => ({ t: n.created_at, k: "n" as const, n })),
    ...pk.map((p) => ({ t: p.created_at, k: "p" as const, p })),
  ].sort((a, b) => Date.parse(b.t) - Date.parse(a.t));

  return (
    <>
      <p className="crumb"><Link to="/studio/students"><L ka="მოსწავლეები" en="Students" /></Link> / {s.full_name}</p>
      <div className="card" style={{ display: "grid", gridTemplateColumns: "auto minmax(0,1fr)", gap: 16, alignItems: "center" }}>
        <Ava name={s.full_name} />
        <div style={{ minWidth: 0 }}>
          <h1 style={{ fontSize: "1.8rem" }}>{s.full_name}</h1>
          <p style={{ color: "var(--muted)" }}>{s.goal || "—"} · <L ka="პირველი გაკვეთილი" en="First lesson" /> {s.first_lesson ? fmtWhen(s.first_lesson, lang) : "—"}</p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
            <span className={`pill${stage === "risk" ? " pill--red" : ""}`}>{tr(STAGE[stage][0], STAGE[stage][1])}</span>
            <button className="btn btn--sm" type="button" onClick={() => setTab("messages")}><L ka="მიწერა" en="Message" /></button>
            <button className="btn btn--ghost btn--sm" type="button" onClick={() => setTab("notes")}><L ka="+ ჩანიშვნა" en="+ Note" /></button>
          </div>
        </div>
      </div>
      <div className="chips" role="tablist">
        {([["overview", "მიმოხილვა", "Overview"], ["timeline", "ქრონოლოგია", "Timeline"], ["notes", "ჩანიშვნები", "Notes"], ["packages", "პაკეტები", "Packages & payments"], ["messages", "შეტყობინებები", "Messages"]] as const).map(([k, ka, en]) => (
          <button key={k} type="button" role="tab" className="chip" aria-selected={tab === k} aria-pressed={tab === k} onClick={() => setTab(k)}>{tr(ka, en)}</button>
        ))}
      </div>

      {tab === "overview" && (
        <>
          <div className="kpis">
            <div className="kpi"><small><L ka="გაკვეთილები" en="Lessons" /></small><b>{done.length}</b></div>
            <div className="kpi"><small><L ka="საათები" en="Hours" /></small><b>{((done.length * 50) / 60).toFixed(1)}</b></div>
            <div className="kpi"><small><L ka="დასწრება" en="Attendance" /></small><b>{attendance}%</b></div>
            <div className="kpi"><small><L ka="შენი შემოსავალი" en="Your earnings" /></small><b>{Number(s.earned).toFixed(0)} ₾</b></div>
            <div className="kpi"><small><L ka="შეფასება" en="Rating given" /></small><b>{s.rating ? `${s.rating}★` : "—"}</b></div>
            <div className="kpi"><small><L ka="პაკეტი" en="Package" /></small><b>{s.has_package ? `${s.pkg_left}` : "—"}</b>{s.has_package && <em>{tr("დარჩა", "left")}</em>}</div>
          </div>
          <Section title={<L ka="შემდეგი საუკეთესო ნაბიჯი" en="Next best action" />}><p>{nba}</p></Section>
          <Section title={<L ka="გაკვეთილები" en="Lessons" />}>
            <div className="row-list">
              {bk.slice().reverse().slice(0, 12).map((b) => (
                <div className="row" key={b.id}>
                  <div><b>{fmtWhen(b.starts_at, lang)}</b> <StatusPill s={b.status} />{b.summary && <><br /><small>{b.summary.slice(0, 140)}</small></>}</div>
                  <button className="btn btn--ghost btn--sm" type="button" onClick={() => setOpen(b)}><L ka="გახსნა" en="Open" /></button>
                </div>
              ))}
            </div>
          </Section>
        </>
      )}

      {tab === "timeline" && (
        <Section title={<L ka="ქრონოლოგია" en="Timeline" />}>
          <div className="row-list">
            {timeline.slice(0, 80).map((e, i) => (
              <div className="row" key={i} style={{ gridTemplateColumns: "minmax(0,1fr)" }}>
                <div>
                  <small>{fmtWhen(e.t, lang)} · {e.k === "b" ? tr("ჯავშანი", "Booking") : e.k === "m" ? tr("შეტყობინება", "Message") : e.k === "n" ? tr("ჩანიშვნა", "Note") : tr("პაკეტი", "Package")}</small>
                  <div style={{ fontSize: "var(--t-sm)", overflowWrap: "anywhere" }}>
                    {e.k === "b" ? <><StatusPill s={e.b.status} /> {e.b.summary ?? ""}</> : e.k === "m" ? e.m.body.slice(0, 200) : e.k === "n" ? e.n.body.slice(0, 200) : `${e.p.lessons_total} ${tr("გაკვეთილი", "lessons")} · ${(e.p.total_tetri / 100).toFixed(2)} ₾`}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Section>
      )}

      {tab === "notes" && (
        <Section title={<L ka="პირადი ჩანიშვნები" en="Private notes" />} right={<small style={{ color: "var(--muted)" }}><L ka="მოსწავლე ვერ ხედავს" en="Never visible to the student" /></small>}>
          <form style={{ display: "grid", gap: 8, marginBottom: 16 }} onSubmit={async (e) => {
            e.preventDefault();
            const f = e.currentTarget; const body = String(new FormData(f).get("b") ?? "").trim();
            if (!body) return;
            const { error } = await supabase.from("student_notes").insert({ tutor_id: tutor.id, student_id: id, body: body.slice(0, 4000) });
            if (error) return toast(tr("ვერ შეინახა", "Couldn’t save"));
            f.reset(); refreshNotes();
          }}>
            <textarea className="inp-s" name="b" rows={3} maxLength={4000} placeholder={tr("მაგ. სუსტი მხარე: Writing Task 2", "e.g. Weak spot: Writing Task 2")} />
            <button className="btn btn--brand btn--sm" type="submit" style={{ justifySelf: "start" }}><L ka="დამატება" en="Add note" /></button>
          </form>
          <div className="row-list">
            {(notes.data ?? []).map((n) => (
              <div className="row" key={n.id}>
                <div><small>{fmtWhen(n.created_at, lang)}{n.pinned ? " · 📌" : ""}</small><p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{n.body}</p></div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button className="btn btn--ghost btn--sm" type="button" onClick={async () => { await supabase.from("student_notes").update({ pinned: !n.pinned }).eq("id", n.id); refreshNotes(); }}>{n.pinned ? tr("მოხსნა", "Unpin") : tr("მიმაგრება", "Pin")}</button>
                  <button className="btn btn--ghost btn--sm" type="button" onClick={async () => { if (!confirm(tr("წავშალოთ?", "Delete?"))) return; await supabase.from("student_notes").delete().eq("id", n.id); refreshNotes(); }}>×</button>
                </div>
              </div>
            ))}
          </div>
        </Section>
      )}

      {tab === "packages" && (
        <Section title={<L ka="პაკეტები" en="Packages" />}>
          {pk.length ? <div className="row-list">{pk.map((p) => (
            <div className="row" key={p.id}>
              <div><b>{p.lessons_used}/{p.lessons_total} <L ka="გამოყენებული" en="used" /></b> · <span className="pill">{p.status}</span><br /><small><L ka="ვადა" en="Use by" /> {fmtWhen(p.valid_until, lang)} · {(p.total_tetri / 100).toFixed(2)} ₾ · −{p.discount_pct}%</small></div>
            </div>
          ))}</div> : <p style={{ color: "var(--muted)" }}><L ka="პაკეტი ჯერ არ აქვს." en="No packages yet." /></p>}
        </Section>
      )}

      {tab === "messages" && (
        <div className="inbox" style={{ gridTemplateColumns: "1fr", height: 560 }} data-open="true">
          <Chat tutorId={tutor.id} studentId={id} name={s.full_name} me={uid} asTutor />
        </div>
      )}
      {open && <LessonPanel b={open} name={s.full_name} all={d.data.bookings} onClose={() => setOpen(null)} />}
    </>
  );
}
