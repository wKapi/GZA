import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { L, toast, useLang } from "@/lib/gza";
import { rpcError } from "@/lib/booking";
import { Ava } from "@/components/StudioUI";

const QUICK: [string, string][] = [
  ["გამარჯობა {name}! ვადასტურებ ჩვენს გაკვეთილს.", "Hi {name}! Confirming our lesson."],
  ["ბოდიში, 5 წუთით ვაგვიანებ.", "Sorry, I'm running 5 minutes late."],
  ["შეგვიძლია გაკვეთილის გადატანა? შემომთავაზე დრო.", "Could we reschedule? Suggest a time that works."],
  ["შეხსენება: დავალება გაკვეთილამდე გამოაგზავნე.", "Reminder: please send your homework before the lesson."],
  ["წარმატებები გამოცდაზე! შენ შეძლებ.", "Good luck on exam day! You've got this."],
];

export function Chat({ tutorId, studentId, name, me, asTutor, onBack }: { tutorId: string; studentId: string; name: string; me: string; asTutor: boolean; onBack?: () => void }) {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const [warn, setWarn] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const key = ["thread", tutorId, studentId];
  const q = useQuery({
    queryKey: key,
    queryFn: async () => (await supabase.from("messages").select("*").eq("tutor_id", tutorId).eq("student_id", studentId).order("created_at").limit(500)).data ?? [],
  });
  useEffect(() => {
    const ch = supabase.channel(`thread-${tutorId}-${studentId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages", filter: asTutor ? `tutor_id=eq.${tutorId}` : `student_id=eq.${studentId}` }, () => qc.invalidateQueries({ queryKey: key }))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tutorId, studentId]);
  const unreadForMe = (q.data ?? []).some((m) => m.sender_id !== me && !m.read_at);
  useEffect(() => {
    if (!unreadForMe) return;
    supabase.rpc("mark_thread_read", { _tutor: tutorId, _student: studentId }).then(() => {
      qc.invalidateQueries({ queryKey: ["studio-students"] }); qc.invalidateQueries({ queryKey: ["my-threads"] });
    });
  }, [unreadForMe, tutorId, studentId, qc]);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight }); }, [q.data?.length]);

  const send = async (body: string) => {
    if (!body.trim()) return;
    const { data, error } = await supabase.rpc("send_message", { _tutor: tutorId, _student: studentId, _body: body });
    if (error) return toast(error.message.includes("no_booking") ? tr("მიწერა შესაძლებელია მხოლოდ ჯავშნის შემდეგ.", "You can message after a booking.") : rpcError(error, lang));
    setWarn(!!data); setText("");
    qc.invalidateQueries({ queryKey: key });
  };
  const fmt = (iso: string) => new Date(iso).toLocaleString(lang === "ka" ? "ka-GE" : "en-GB", { timeZone: "Asia/Tbilisi", hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" });
  const msgs = q.data ?? [];
  const lastMine = [...msgs].reverse().find((m) => m.sender_id === me);

  return (
    <div className="chat">
      <div className="chat__h">
        {onBack ? <button className="icon-btn" type="button" onClick={onBack} aria-label={tr("უკან", "Back")}>←</button> : <span />}
        <div className="who"><Ava name={name} sm /><b style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{name}</b></div>
        <span />
      </div>
      <div className="chat__msgs" ref={box}>
        {!msgs.length && <p style={{ color: "var(--muted)", textAlign: "center", margin: "auto" }}><L ka="დაიწყე საუბარი." en="Start the conversation." /></p>}
        {msgs.map((m) => (
          <div key={m.id} className={`msg${m.sender_id === me ? " me" : ""}${m.flagged ? " flag" : ""}`}>
            {m.body}
            <small>{fmt(m.created_at)}{m.id === lastMine?.id && m.read_at ? ` · ${tr("ნანახია", "Seen")}` : ""}</small>
          </div>
        ))}
      </div>
      <div>
        {warn && <div className="chat__warn"><L ka="გადახდები და გაკვეთილები გზაზე დატოვე — ასე დაცული ხარ." en="Keep payments and lessons on Gza to stay protected." /></div>}
        {asTutor && (
          <div className="chat__qr">
            {QUICK.map(([ka, en]) => (
              <button key={en} type="button" className="chip" style={{ fontSize: ".72rem" }} onClick={() => setText(tr(ka, en).replace("{name}", name.split(" ")[0]!))}>{tr(ka, en).replace("{name}", name.split(" ")[0]!).slice(0, 28)}…</button>
            ))}
          </div>
        )}
        <form className="chat__f" onSubmit={(e) => { e.preventDefault(); send(text); }}>
          <textarea value={text} maxLength={4000} rows={1} placeholder={tr("დაწერე შეტყობინება…", "Write a message…")} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(text); } }} />
          <button className="btn btn--brand" type="submit" disabled={!text.trim()}><L ka="გაგზავნა" en="Send" /></button>
        </form>
      </div>
    </div>
  );
}
