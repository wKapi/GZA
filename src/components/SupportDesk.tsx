import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { L, toast, useLang } from "@/lib/gza";

const CATS: [string, string, string][] = [
  ["lesson", "გაკვეთილი", "Lesson"], ["payment", "გადახდა", "Payment"], ["account", "ანგარიში", "Account"],
  ["safety", "უსაფრთხოება", "Safety"], ["other", "სხვა", "Other"],
];
const ST: Record<string, [string, string]> = { open: ["ღია", "Open"], answered: ["პასუხი გაცემულია", "Answered"], closed: ["დახურული", "Closed"] };

/** Ticket list + thread. `admin` shows every ticket and replies as Gza support. */
export function SupportDesk({ admin = false }: { admin?: boolean }) {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const qc = useQueryClient();
  const [open, setOpen] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const tickets = useQuery({
    queryKey: ["tickets", admin],
    queryFn: async () => (await supabase.from("support_tickets").select("*").order("urgent", { ascending: false }).order("updated_at", { ascending: false }).limit(300)).data ?? [],
  });
  const thread = useQuery({
    queryKey: ["ticket-msgs", open], enabled: !!open,
    queryFn: async () => (await supabase.from("ticket_messages").select("*").eq("ticket_id", open!).order("created_at")).data ?? [],
  });
  const send = async (close: boolean) => {
    const { error } = await supabase.rpc("reply_ticket", { _ticket: open!, _body: reply, _close: close });
    if (error) return toast(tr("ვერ გაიგზავნა", "Couldn’t send"));
    setReply(""); qc.invalidateQueries({ queryKey: ["tickets"] }); qc.invalidateQueries({ queryKey: ["ticket-msgs"] });
  };
  const list = tickets.data ?? [];
  const cur = list.find((t) => t.id === open);

  return (
    <div style={{ display: "grid", gap: 10 }}>
      {!list.length && <p style={{ color: "var(--muted)" }}><L ka="მოთხოვნები არ არის." en="No tickets yet." /></p>}
      {list.map((t) => (
        <button key={t.id} type="button" className="lesson" style={{ display: "flex", justifyContent: "space-between", textAlign: "left", width: "100%", cursor: "pointer", gap: 8 }} onClick={() => setOpen(open === t.id ? null : t.id)} aria-expanded={open === t.id}>
          <span>{t.urgent && <b style={{ color: "var(--brand)" }}>! </b>}<b>{t.subject}</b> <small style={{ color: "var(--muted)" }}>· {tr(...(CATS.find((c) => c[0] === t.category)?.slice(1) as [string, string] ?? ["", t.category]))} · {new Date(t.created_at).toLocaleDateString()}</small></span>
          <span className="pill">{tr(...(ST[t.status] ?? ["", t.status]))}</span>
        </button>
      ))}
      {cur && (
        <div className="card" style={{ padding: 14 }}>
          {admin && <StaffBar t={cur} onMacro={(m) => setReply((r) => (r ? r + "\n\n" : "") + m)} />}
          {cur.reference && <p style={{ color: "var(--muted)", fontSize: 13 }}><L ka="მითითება:" en="Reference:" /> {cur.reference}</p>}
          <div style={{ display: "grid", gap: 8, marginBottom: 10 }}>
            {(thread.data ?? []).map((m) => (
              <div key={m.id} style={{ padding: 10, borderRadius: 10, background: m.from_admin ? "color-mix(in oklab, var(--brand) 12%, transparent)" : "var(--surface)" }}>
                <small style={{ color: "var(--muted)" }}>{m.from_admin ? tr("Gza მხარდაჭერა", "Gza support") : tr("მომხმარებელი", "User")} · {new Date(m.created_at).toLocaleString()}</small>
                <div style={{ whiteSpace: "pre-wrap" }}>{m.body}</div>
              </div>
            ))}
          </div>
          {cur.csat != null && <p className="pill">★ {cur.csat}/5{cur.csat_note ? ` — ${cur.csat_note}` : ""}</p>}
          {cur.appealed_at && <p className="pill"><L ka="გასაჩივრებულია" en="Appealed" /></p>}
          {!admin && cur.status === "closed" && <AfterClose t={cur} />}
          {cur.status !== "closed" && (
            <>
              <textarea rows={3} maxLength={4000} value={reply} onChange={(e) => setReply(e.target.value)} placeholder={tr("პასუხი…", "Reply…")} style={{ width: "100%" }} />
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                <button className="btn btn--brand btn--sm" type="button" disabled={!reply.trim()} onClick={() => send(false)}><L ka="გაგზავნა" en="Send" /></button>
                <button className="btn btn--sm" type="button" onClick={() => send(true)}><L ka="დახურვა" en="Close ticket" /></button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

const MACROS: [string, string, string][] = [
  ["მისალმება", "Greeting", "გამარჯობა! გმადლობთ, რომ დაგვიკავშირდით. / Hi! Thanks for reaching out."],
  ["ვამოწმებთ", "Looking into it", "ვამოწმებთ და 24 საათში გიპასუხებთ. / We're looking into this and will reply within 24 hours."],
  ["თანხის დაბრუნება", "Refund issued", "თანხა დაბრუნდა — ბანკში ასახვას 3–5 სამუშაო დღე სჭირდება. / Your refund is issued — it takes 3–5 business days to appear."],
  ["დახურვა", "Closing", "თუ კიდევ რამე დაგჭირდება, უბრალოდ გვიპასუხე. / If you need anything else, just reply here."],
];

type Ticket = { id: string; created_at: string; status: string; urgent: boolean; assigned_to?: string | null };
const rpc = supabase.rpc.bind(supabase) as unknown as (f: string, a?: object) => Promise<{ data: unknown; error: { message: string } | null }>;

/** Staff-only: SLA timer, claim (collision warning), macros, private notes. */
function StaffBar({ t, onMacro }: { t: Ticket; onMacro: (m: string) => void }) {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const qc = useQueryClient();
  const [note, setNote] = useState("");
  const me = useQuery({ queryKey: ["me-id"], queryFn: async () => (await supabase.auth.getUser()).data.user?.id ?? null });
  const notes = useQuery({ queryKey: ["ticket-notes", t.id], queryFn: async () => ((await rpc("admin_ticket_notes", { _ticket: t.id })).data as { id: string; body: string; created_at: string }[]) ?? [] });
  const slaH = t.urgent ? 1 : 24;
  const left = Date.parse(t.created_at) + slaH * 3600_000 - Date.now();
  const late = t.status === "open" && left < 0;
  const mine = t.assigned_to && t.assigned_to === me.data;
  const other = t.assigned_to && !mine;
  const claim = async (c: boolean) => { const { error } = await rpc("admin_ticket_claim", { _ticket: t.id, _claim: c }); if (error) return toast(error.message); qc.invalidateQueries({ queryKey: ["tickets"] }); };
  const addNote = async () => { const { error } = await rpc("admin_ticket_note", { _ticket: t.id, _body: note }); if (error) return toast(error.message); setNote(""); notes.refetch(); };
  return (
    <div style={{ display: "grid", gap: 8, marginBottom: 12, paddingBottom: 12, borderBottom: "1px solid var(--line)" }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        {t.status === "open" && <span className="pill" style={late ? { background: "var(--brand)", color: "var(--paper, #fff)" } : undefined}>
          {late ? tr("SLA დარღვეულია", "SLA breached") : `SLA ${Math.max(0, Math.floor(left / 3600_000))}${tr("სთ", "h")} ${Math.max(0, Math.floor((left % 3600_000) / 60_000))}${tr("წთ", "m")}`}</span>}
        {other && <span className="pill">⚠ <L ka="სხვა თანამშრომელი უკვე მუშაობს" en="Another agent is working on this" /></span>}
        {mine ? <button className="btn btn--ghost btn--sm" type="button" onClick={() => claim(false)}><L ka="გათავისუფლება" en="Release" /></button>
          : <button className="btn btn--sm" type="button" onClick={() => claim(true)}>{other ? tr("გადაბარება ჩემზე", "Take over") : tr("ავიღებ", "Claim")}</button>}
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {MACROS.map(([ka, en, body]) => <button key={en} type="button" className="chip" onClick={() => onMacro(body)}>{tr(ka, en)}</button>)}
      </div>
      <details>
        <summary style={{ cursor: "pointer", fontSize: 13 }}><L ka="შიდა შენიშვნები" en="Internal notes" /> ({notes.data?.length ?? 0})</summary>
        <div style={{ display: "grid", gap: 6, marginTop: 6 }}>
          {(notes.data ?? []).map((n) => <div key={n.id} style={{ fontSize: 13, padding: 8, borderRadius: 8, background: "var(--surface)" }}><small style={{ color: "var(--muted)" }}>{new Date(n.created_at).toLocaleString()}</small><div style={{ whiteSpace: "pre-wrap" }}>{n.body}</div></div>)}
          <div style={{ display: "flex", gap: 6 }}>
            <input value={note} maxLength={4000} onChange={(e) => setNote(e.target.value)} placeholder={tr("მხოლოდ გუნდი ნახავს…", "Only staff can see this…")} style={{ flex: 1 }} />
            <button className="btn btn--sm" type="button" disabled={!note.trim()} onClick={addNote}><L ka="დამატება" en="Add" /></button>
          </div>
        </div>
      </details>
    </div>
  );
}

export function NewTicket({ urgentPreset = false, onDone }: { urgentPreset?: boolean; onDone?: () => void }) {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const qc = useQueryClient();
  const [cat, setCat] = useState(urgentPreset ? "safety" : "lesson");
  const [busy, setBusy] = useState(false);
  return (
    <form style={{ display: "grid", gap: 10 }} onSubmit={async (e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      setBusy(true);
      const { error } = await supabase.rpc("open_ticket", { _category: cat, _subject: String(f.get("subject")), _reference: String(f.get("ref") ?? ""), _body: String(f.get("body")), _urgent: urgentPreset || cat === "safety" });
      setBusy(false);
      if (error) return toast(error.message.includes("rate") ? tr("დღეს ძალიან ბევრი მოთხოვნა", "Too many tickets today") : tr("შეავსე თემა და შეტყობინება", "Add a subject and a message"));
      toast(tr("მიღებულია — პასუხი 24 საათში", "Received — we reply within 24 hours"));
      (e.target as HTMLFormElement).reset(); qc.invalidateQueries({ queryKey: ["tickets"] }); onDone?.();
    }}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {CATS.map(([k, ka, en]) => <button key={k} type="button" className="chip" aria-pressed={cat === k} onClick={() => setCat(k)}>{tr(ka, en)}</button>)}
      </div>
      <input name="subject" required minLength={3} maxLength={140} placeholder={tr("თემა", "Subject")} />
      <input name="ref" maxLength={140} placeholder={tr("გაკვეთილი ან მოსწავლე (არასავალდებულო)", "Lesson or student reference (optional)")} />
      <textarea name="body" required minLength={5} rows={4} maxLength={4000} placeholder={tr("რა მოხდა?", "What happened?")} />
      <button className="btn btn--brand" type="submit" disabled={busy}><L ka="გაგზავნა" en="Send" /></button>
    </form>
  );
}

function AfterClose({ t }: { t: { id: string; csat: number | null; appealed_at: string | null } }) {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const qc = useQueryClient();
  const [score, setScore] = useState(0);
  const [note, setNote] = useState("");
  const [appeal, setAppeal] = useState("");
  const done = (ok: string) => { toast(ok); qc.invalidateQueries({ queryKey: ["tickets"] }); qc.invalidateQueries({ queryKey: ["ticket-msgs"] }); };
  return (
    <div style={{ display: "grid", gap: 10, marginTop: 8 }}>
      {t.csat == null && (
        <div style={{ display: "grid", gap: 6 }}>
          <b><L ka="როგორ შევასრულეთ?" en="How did we do?" /></b>
          <div style={{ display: "flex", gap: 4 }}>{[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" className="chip" aria-pressed={score === n} aria-label={`${n}/5`} onClick={() => setScore(n)}>{n <= score ? "★" : "☆"}</button>))}</div>
          <input value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} placeholder={tr("კომენტარი (არასავალდებულო)", "Comment (optional)")} />
          <button className="btn btn--sm" type="button" disabled={!score} style={{ justifySelf: "start" }} onClick={async () => {
            const { error } = await rpc("rate_ticket", { _ticket: t.id, _score: score, _note: note });
            if (error) return toast(tr("ვერ შეინახა", "Couldn’t save")); done(tr("მადლობა!", "Thank you!"));
          }}><L ka="შეფასება" en="Send rating" /></button>
        </div>)}
      {!t.appealed_at && (
        <details>
          <summary style={{ cursor: "pointer", fontSize: 13 }}><L ka="გადაწყვეტილებას არ ეთანხმები? გაასაჩივრე (ერთხელ)" en="Disagree with the outcome? Appeal (once)" /></summary>
          <textarea rows={3} maxLength={4000} value={appeal} onChange={(e) => setAppeal(e.target.value)} placeholder={tr("რატომ? (მინ. 10 სიმბოლო)", "Why? (min. 10 characters)")} style={{ width: "100%", marginTop: 6 }} />
          <button className="btn btn--sm" type="button" disabled={appeal.trim().length < 10} onClick={async () => {
            const { error } = await rpc("appeal_ticket", { _ticket: t.id, _body: appeal });
            if (error) return toast(tr("ვერ გაიგზავნა", "Couldn’t send")); setAppeal(""); done(tr("გასაჩივრება გაიგზავნა", "Appeal sent"));
          }}><L ka="გასაჩივრება" en="Send appeal" /></button>
        </details>)}
    </div>
  );
}
