import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { L, toast, useLang } from "@/lib/gza";
import { studentsQuery, useStudio } from "@/lib/studio";
import { Ava, Section } from "@/components/StudioUI";

export const Route = createFileRoute("/_authenticated/studio/growth")({
  head: () => ({ meta: [{ title: "Growth · Gza Studio" }, { name: "description", content: "Waitlist, review requests and your personal link." }, { property: "og:title", content: "Growth · Gza Studio" }, { property: "og:description", content: "Grow your teaching." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Growth,
});


function Growth() {
  const { tutor } = useStudio();
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const qc = useQueryClient();
  const wl = useQuery({ queryKey: ["my-waitlist"], queryFn: async () => (await supabase.rpc("my_waitlist")).data ?? [] });
  const st = useQuery(studentsQuery());
  const nq = useQuery({ queryKey: ["nudges", tutor.id, "review_ask"], queryFn: async () => (await supabase.from("studio_nudges").select("student_id,sent_at").eq("tutor_id", tutor.id).eq("kind", "review_ask")).data ?? [] });
  const asked = (nq.data ?? []).map((n) => n.student_id);
  const waiting = (wl.data ?? []).filter((w) => w.status === "waiting");
  const askable = (st.data ?? []).filter((s) => s.lessons_done >= 3 && s.rating == null);
  const link = typeof window !== "undefined" ? `${window.location.origin}/tutors/${tutor.slug}` : "";

  const notify = async () => {
    const { data, error } = await supabase.rpc("notify_waitlist");
    if (error) return toast(tr("ვერ მოხერხდა", "Couldn’t do that"));
    toast(tr(`გახსნილია. ${data} მოსწავლე მოინიშნა შეტყობინებულად.`, `You're open. ${data} students marked as notified.`));
    qc.invalidateQueries({ queryKey: ["my-waitlist"] }); qc.invalidateQueries({ queryKey: ["studio-tutor"] });
  };
  const ask = async (id: string, name: string) => {
    const body = tr(`გამარჯობა ${name.split(" ")[0]}! თუ გაკვეთილები გამოგადგა, ერთ წუთს დაუთმობ შეფასებას „ჩემი გაკვეთილების“ გვერდზე? ძალიან დამეხმარება.`,
      `Hi ${name.split(" ")[0]}! If our lessons have helped, could you leave a short review from your My lessons page? It really helps.`);
    const { error } = await supabase.rpc("send_message", { _tutor: tutor.id, _student: id, _body: body });
    if (error) return toast(tr("ვერ გაიგზავნა", "Couldn’t send"));
    await supabase.from("studio_nudges").upsert({ tutor_id: tutor.id, student_id: id, kind: "review_ask", sent_at: new Date().toISOString() }); nq.refetch();
    toast(tr("თხოვნა გაიგზავნა", "Request sent"));
  };

  return (
    <div className="st-grid">
      <Section title={<L ka="მოლოდინის სია" en="Waitlist" />} right={<span className="pill">{waiting.length}</span>}>
        <p className="muted"><L ka="როცა ახალ მოსწავლეებს არ იღებ, მოსწავლეებს შეუძლიათ სიაში ჩაეწერონ შენს პროფილზე." en="When you're not accepting students, they can join this list from your profile." /></p>
        {!(wl.data ?? []).length && <p className="muted"><L ka="სია ცარიელია." en="No one is waiting yet." /></p>}
        <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: 8 }}>
          {(wl.data ?? []).map((w) => (
            <li key={w.id} style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <Ava name={w.full_name || "S"} sm />
              <div style={{ flex: 1 }}><b>{w.full_name || tr("მოსწავლე", "Student")}</b>{w.note && <div className="muted" style={{ fontSize: 13 }}>{w.note}</div>}</div>
              <span className="pill">{w.status === "waiting" ? tr("ელოდება", "Waiting") : tr("შეტყობინებული", "Notified")}</span>
            </li>
          ))}
        </ul>
        <button className="btn btn--brand" type="button" disabled={!waiting.length} onClick={notify}><L ka="ადგილების გახსნა და სიის შეტყობინება" en="Open slots and notify list" /></button>
      </Section>
      <Section title={<L ka="შეფასების თხოვნა" en="Ask for a review" />}>
        <p className="muted"><L ka="მოსწავლეები 3+ გაკვეთილით, რომლებსაც შეფასება ჯერ არ დაუწერიათ. თითოეულს ერთხელ." en="Students with 3+ lessons who haven't reviewed yet. Once per student." /></p>
        {!askable.length && <p className="muted"><L ka="ამჟამად არავინ." en="No one right now." /></p>}
        <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: 8 }}>
          {askable.map((s) => (
            <li key={s.student_id} style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <Ava name={s.full_name} sm /><span style={{ flex: 1 }}>{s.full_name} · {s.lessons_done} <L ka="გაკვ." en="lessons" /></span>
              {asked.includes(s.student_id) ? <span className="pill"><L ka="გაგზავნილია" en="Asked" /></span>
                : <button className="btn btn--sm" type="button" onClick={() => ask(s.student_id, s.full_name)}><L ka="თხოვნა" en="Ask" /></button>}
            </li>
          ))}
        </ul>
      </Section>
      <Section title={<L ka="შენი ბმული" en="Your personal link" />}>
        <p className="muted"><L ka="გააზიარე სოციალურ ქსელებში ან შენს მოსწავლეებთან." en="Share it on social media or with students you already teach." /></p>
        <div style={{ display: "flex", gap: 6 }}><input readOnly value={link} onFocus={(e) => e.target.select()} /><button className="btn btn--sm" type="button" onClick={() => { navigator.clipboard?.writeText(link); toast(tr("დაკოპირდა", "Copied")); }}><L ka="კოპირება" en="Copy" /></button></div>
        <p className="muted" style={{ fontSize: 13, marginTop: 8 }}><L ka="შემცირებული საკომისიო მოწვეულ მოსწავლეებზე მალე დაემატება." en="Lower commission for students you bring is coming later." /></p>
      </Section>
    </div>
  );
}
