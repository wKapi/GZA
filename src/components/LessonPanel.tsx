import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { L, toast, useLang } from "@/lib/gza";
import { fmtWhen, rpcError } from "@/lib/booking";
import { useStudio, type StudioBooking } from "@/lib/studio";
import { Ava } from "@/components/StudioUI";

export const STATUS: Record<string, [string, string, string]> = {
  confirmed: ["დადასტურებული", "Confirmed", "pill--acc"],
  completed: ["ჩატარებული", "Completed", "pill--ok"],
  cancelled: ["გაუქმებული", "Cancelled", ""],
  disputed: ["დავა", "Disputed", "pill--red"],
  pending_payment: ["ელოდება გადახდას", "Awaiting payment", "pill--brand"],
  expired: ["ვადაგასული", "Expired", ""],
};

export function StatusPill({ s }: { s: string }) {
  const v = STATUS[s] ?? [s, s, ""];
  return <span className={`pill ${v[2]}`}><L ka={v[0]} en={v[1]} /></span>;
}

export function LessonPanel({ b, name, all, onClose }: { b: StudioBooking; name: string; all: StudioBooking[]; onClose: () => void }) {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const { tutor } = useStudio();
  const qc = useQueryClient();
  const [sum, setSum] = useState(b.summary ?? "");
  const now = Date.now();
  const start = Date.parse(b.starts_at);
  const canJoin = b.status === "confirmed" && now > start - 10 * 60_000 && now < Date.parse(b.ends_at) + 15 * 60_000;
  const prev = all.filter((x) => x.student_id === b.student_id && Date.parse(x.starts_at) < start && x.summary).at(-1);
  const nth = all.filter((x) => x.student_id === b.student_id && ["confirmed", "completed", "disputed"].includes(x.status) && Date.parse(x.starts_at) <= start).length;
  const notes = useQuery({
    queryKey: ["notes", tutor.id, b.student_id],
    queryFn: async () => (await supabase.from("student_notes").select("*").eq("tutor_id", tutor.id).eq("student_id", b.student_id).order("pinned", { ascending: false }).order("created_at", { ascending: false }).limit(3)).data ?? [],
  });
  const refresh = () => { qc.invalidateQueries({ queryKey: ["studio-data"] }); qc.invalidateQueries({ queryKey: ["studio-students"] }); };

  return (
    <>
      <div className="scrim" onClick={onClose} />
      <aside className="panel" role="dialog" aria-label={tr("გაკვეთილი", "Lesson")}>
        <div className="panel__h">
          <div className="who"><Ava name={name} /><div style={{ minWidth: 0 }}><b>{name}</b><div><small style={{ color: "var(--muted)" }}>{fmtWhen(b.starts_at, lang)}</small></div></div></div>
          <button className="icon-btn" type="button" onClick={onClose} aria-label={tr("დახურვა", "Close")}>×</button>
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <StatusPill s={b.status} />
          {b.is_trial && <span className="pill pill--brand"><L ka="საცდელი" en="Trial" /></span>}
          {b.package_purchase_id && <span className="pill pill--brand"><L ka="პაკეტი" en="Package" /></span>}
          <span className="pill"><L ka={`${nth}-ე გაკვეთილი`} en={`Lesson ${nth}`} /></span>
        </div>
        <dl className="dl">
          <dt><L ka="მიზანი" en="Goal" /></dt><dd>{b.goal || "—"}</dd>
          <dt><L ka="ფასი" en="Price" /></dt><dd>{b.alloc_tetri ? (b.alloc_tetri / 100).toFixed(2) : b.price_gel} ₾</dd>
        </dl>
        <div className="tl__act">
          {canJoin && <Link className="btn btn--brand btn--sm" to="/lesson/$id" params={{ id: b.id }}><L ka="შესვლა" en="Join" /></Link>}
          <Link className="btn btn--sm" to="/studio/inbox" search={{ s: b.student_id }}><L ka="მიწერა" en="Message" /></Link>
          <Link className="btn btn--ghost btn--sm" to="/studio/students/$id" params={{ id: b.student_id }}><L ka="მოსწავლე" en="Student" /></Link>
          {b.status === "confirmed" && start > now && (
            <button className="btn btn--ghost btn--sm" type="button" onClick={async () => {
              if (!confirm(tr("გავაუქმოთ? მოსწავლეს სრულად დაუბრუნდება (პაკეტში — გაკვეთილი + 7 დღე).", "Cancel? The student gets a full refund (for packages: the lesson back + 7 days)."))) return;
              const { error } = await supabase.rpc("cancel_booking", { _booking: b.id, _reason: "tutor" });
              if (error) return toast(rpcError(error, lang));
              toast(tr("გაუქმდა", "Cancelled")); refresh(); onClose();
            }}><L ka="გაუქმება" en="Cancel" /></button>
          )}
        </div>
        <div style={{ display: "grid", gap: 8 }}>
          <h3 style={{ fontSize: "1.05rem" }}><L ka="მომზადება" en="Prep" /></h3>
          <small style={{ color: "var(--muted)" }}><L ka="წინა გაკვეთილის შეჯამება" en="Last lesson summary" /></small>
          <p style={{ fontSize: "var(--t-sm)" }}>{prev?.summary || tr("ჯერ არ არის", "None yet")}</p>
          <small style={{ color: "var(--muted)" }}><L ka="პირადი ჩანიშვნები" en="Private notes" /></small>
          {(notes.data ?? []).length ? notes.data!.map((n) => <p key={n.id} style={{ fontSize: "var(--t-sm)" }}>{n.pinned ? "📌 " : ""}{n.body}</p>) : <p style={{ fontSize: "var(--t-sm)" }}>—</p>}
        </div>
        {start <= now && ["confirmed", "completed", "disputed"].includes(b.status) && (
          <form style={{ display: "grid", gap: 8 }} onSubmit={async (e) => {
            e.preventDefault();
            const { error } = await supabase.rpc("write_summary", { _booking: b.id, _summary: sum });
            if (error) return toast(rpcError(error, lang));
            toast(tr("შეჯამება შენახულია", "Summary saved")); refresh();
          }}>
            <h3 style={{ fontSize: "1.05rem" }}><L ka="გაკვეთილის შეჯამება" en="Lesson summary" /></h3>
            <textarea className="inp-s" rows={5} maxLength={4000} value={sum} onChange={(e) => setSum(e.target.value)} placeholder={tr("რა გავიარეთ, რა გამოუვიდა, შემდეგი ნაბიჯი…", "What you covered, what went well, next step…")} />
            <button className="btn btn--brand btn--sm" type="submit" style={{ justifySelf: "start" }} disabled={!sum.trim()}><L ka="შენახვა" en="Save summary" /></button>
          </form>
        )}
      </aside>
    </>
  );
}
