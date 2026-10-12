import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { L, toast, useLang } from "@/lib/gza";
import { rpcError } from "@/lib/booking";

const rpc = supabase.rpc.bind(supabase) as unknown as (f: string, a?: object) => Promise<{ data: unknown; error: { message: string } | null }>;
const SLA_H = 48;

const CHECKS: [string, string, string][] = [
  ["identity", "პირადობა დადასტურებულია", "Identity checked"],
  ["credential", "კვალიფიკაცია დადასტურებულია", "Credential verified"],
  ["bio", "ბიო ორივე ენაზე გასაგებია", "Bio clear and appropriate"],
  ["price", "ფასი გონივრულია", "Price is reasonable"],
  ["contact", "ბიოში კონტაქტი არ არის", "No contact info in bio"],
];
const SCORES: [string, string, string][] = [
  ["expertise", "ცოდნა", "Expertise"], ["clarity", "სიცხადე", "Clarity"], ["profile", "პროფილი", "Profile quality"], ["fit", "შესაბამისობა", "Market fit"],
];
const APP_ST: Record<string, [string, string]> = { pending: ["ახალი", "New"], on_hold: ["შეჩერებული", "On hold"], changes_requested: ["ცვლილებები მოთხოვნილია", "Changes requested"] };

type App = {
  id: string; name_ka: string; name_en: string; category: string; headline: string; bio: string; credential: string | null;
  languages: string[]; price_gel: number; status: string; admin_note: string | null; created_at: string;
  assigned_to: string | null; checklist: Record<string, boolean>; scorecard: Record<string, number>;
};

export function ControlApplications() {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const qc = useQueryClient();
  const [filter, setFilter] = useState<"all" | "mine" | "late">("all");
  const me = useQuery({ queryKey: ["me-id"], queryFn: async () => (await supabase.auth.getUser()).data.user?.id ?? null });
  const q = useQuery({
    queryKey: ["ctl-apps"],
    queryFn: async () => ((await supabase.from("tutor_applications").select("*").in("status", ["pending", "on_hold", "changes_requested"]).order("created_at")).data ?? []) as unknown as App[],
  });
  const age = (a: App) => (Date.now() - Date.parse(a.created_at)) / 3600_000;
  const list = (q.data ?? []).filter((a) => filter === "all" || (filter === "mine" ? a.assigned_to === me.data : age(a) > SLA_H && a.status === "pending"));
  const refresh = () => { qc.invalidateQueries({ queryKey: ["ctl-apps"] }); qc.invalidateQueries({ queryKey: ["admin"] }); };
  const call = async (f: string, args: object, ok?: string) => {
    const { error } = await rpc(f, args);
    if (error) return toast(error.message.includes("reason_required") ? tr("მიუთითე მიზეზი", "A reason is required") : rpcError(error, lang));
    if (ok) toast(ok);
    refresh();
  };
  const decide = (a: App, d: string) => {
    const needs = d === "reject" || d === "changes_requested";
    const note = needs || d === "on_hold" ? prompt(d === "changes_requested" ? tr("რა უნდა შეცვალოს? (ნახავს განმცხადებელი)", "What should they change? (applicant sees this)") : tr("მიზეზი", "Reason")) : "";
    if (note === null) return;
    const ok = { approve: tr("დამტკიცდა — პროფილი გამოქვეყნდა", "Approved — profile is live"), reject: tr("უარყოფილია", "Rejected"), changes_requested: tr("ცვლილებები მოთხოვნილია", "Changes requested"), on_hold: tr("შეჩერებულია", "Put on hold") }[d];
    call("admin_app_decide", { _app: a.id, _decision: d, _note: note }, ok);
  };
  if (q.isLoading) return <div className="skel" style={{ minHeight: 200 }} />;
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {([["all", "ყველა", "All"], ["mine", "ჩემი", "Assigned to me"], ["late", `${SLA_H}სთ+`, `Over ${SLA_H}h SLA`]] as const).map(([k, ka, en]) => (
          <button key={k} type="button" className="chip" aria-pressed={filter === k} onClick={() => setFilter(k)}>{tr(ka, en)}</button>))}
      </div>
      {!list.length && <div className="empty"><b><L ka="განაცხადები არ არის" en="No applications here" /></b></div>}
      {list.map((a) => {
        const h = age(a); const late = h > SLA_H && a.status === "pending";
        const done = CHECKS.filter(([k]) => a.checklist?.[k]).length;
        const vals = SCORES.map(([k]) => a.scorecard?.[k] ?? 0).filter(Boolean);
        const avg = vals.length ? (vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(1) : "—";
        const mine = a.assigned_to && a.assigned_to === me.data;
        return (
          <div className="lesson" key={a.id} style={{ display: "grid", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
              <div><b>{a.name_en} · {a.name_ka}</b> <span className="rv__tag">{a.category}</span> · {a.price_gel} ₾</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <span className="pill">{tr(...(APP_ST[a.status] ?? ["", a.status]))}</span>
                <span className="pill" style={late ? { background: "var(--brand)", color: "var(--paper, #fff)" } : undefined}>{Math.floor(h)}{tr("სთ", "h")} / {SLA_H}{tr("სთ", "h")}</span>
                {a.assigned_to ? <span className="pill">{mine ? tr("ჩემზეა", "Mine") : tr("სხვაზეა", "Assigned")}</span> : null}
              </div>
            </div>
            <p style={{ margin: 0 }}><b>{a.headline}</b></p>
            <p style={{ whiteSpace: "pre-wrap", margin: 0 }}>{a.bio}</p>
            {a.credential && <p style={{ color: "var(--muted)", margin: 0 }}>{a.credential}</p>}
            <p style={{ color: "var(--muted)", margin: 0 }}>{a.languages.join(", ")}</p>
            {a.admin_note && <p style={{ fontSize: 13, margin: 0 }}><L ka="ბოლო შენიშვნა:" en="Last note:" /> {a.admin_note}</p>}
            <div className="ops-grid">
              <fieldset className="ops-box"><legend><L ka="შემოწმება" en="Checklist" /> {done}/{CHECKS.length}</legend>
                {CHECKS.map(([k, ka, en]) => (
                  <label key={k} className="check"><input type="checkbox" checked={!!a.checklist?.[k]} onChange={(e) => call("admin_app_update", { _app: a.id, _checklist: { ...a.checklist, [k]: e.target.checked } })} /> <span>{tr(ka, en)}</span></label>))}
              </fieldset>
              <fieldset className="ops-box"><legend><L ka="შეფასება" en="Scorecard" /> · {avg}</legend>
                {SCORES.map(([k, ka, en]) => (
                  <label key={k} style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}><span>{tr(ka, en)}</span>
                    <select value={a.scorecard?.[k] ?? 0} onChange={(e) => call("admin_app_update", { _app: a.id, _scorecard: { ...a.scorecard, [k]: Number(e.target.value) } })}>
                      {[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n || "—"}</option>)}
                    </select></label>))}
              </fieldset>
            </div>
            <div className="lesson__act" style={{ flexWrap: "wrap" }}>
              {mine ? <button className="btn btn--ghost btn--sm" type="button" onClick={() => call("admin_app_update", { _app: a.id, _claim: false })}><L ka="გათავისუფლება" en="Unassign" /></button>
                : <button className="btn btn--ghost btn--sm" type="button" onClick={() => call("admin_app_update", { _app: a.id, _claim: true }, tr("მოგენიჭა", "Assigned to you"))}><L ka="ავიღებ" en="Assign to me" /></button>}
              <button className="btn btn--brand btn--sm" type="button" disabled={done < CHECKS.length} title={done < CHECKS.length ? tr("ჯერ შეავსე შემოწმება", "Complete the checklist first") : undefined} onClick={() => decide(a, "approve")}><L ka="დამტკიცება" en="Approve" /></button>
              <button className="btn btn--sm" type="button" onClick={() => decide(a, "changes_requested")}><L ka="ცვლილებების მოთხოვნა" en="Request changes" /></button>
              <button className="btn btn--sm" type="button" onClick={() => decide(a, "on_hold")}><L ka="შეჩერება" en="Hold" /></button>
              <button className="btn btn--ghost btn--sm" type="button" onClick={() => decide(a, "reject")}><L ka="უარყოფა" en="Reject" /></button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

const T_ST: Record<string, [string, string]> = { live: ["აქტიური", "Live"], paused: ["დაპაუზებული", "Paused"], suspended: ["შეჩერებული", "Suspended"], offboarded: ["გასული", "Offboarded"], draft: ["მონახაზი", "Draft"] };

export function ControlTutors() {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const qc = useQueryClient();
  const [term, setTerm] = useState("");
  const [st, setSt] = useState("all");
  const q = useQuery({
    queryKey: ["ctl-tutors"],
    queryFn: async () => {
      const [t, b] = await Promise.all([
        supabase.from("tutors").select("id,slug,name_en,name_ka,category,status,status_reason,rating_avg,rating_count,lessons_count,price_gel,is_verified").order("name_en"),
        supabase.from("bookings").select("tutor_id").gt("starts_at", new Date().toISOString()).in("status", ["pending_payment", "confirmed"]),
      ]);
      const up = new Map<string, number>();
      for (const x of b.data ?? []) up.set(x.tutor_id, (up.get(x.tutor_id) ?? 0) + 1);
      return (t.data ?? []).map((x) => ({ ...x, upcoming: up.get(x.id) ?? 0 }));
    },
  });
  const set = async (id: string, status: string, upcoming: number) => {
    const warn = upcoming && status !== "live" ? tr(`\n${upcoming} მომავალი გაკვეთილი დარჩება — მოსწავლეებს დაუკავშირდი ან გააუქმე.`, `\n${upcoming} upcoming lesson(s) remain — contact students or cancel them.`) : "";
    const reason = prompt(tr("მიზეზი (აუდიტში ჩაიწერება)", "Reason (recorded in audit)") + warn);
    if (!reason?.trim()) return;
    const { data, error } = await rpc("admin_set_tutor_status", { _tutor: id, _status: status, _reason: reason });
    if (error) return toast(rpcError(error, lang));
    toast(tr(`სტატუსი შეიცვალა${data ? ` · ${data} მომავალი გაკვეთილი` : ""}`, `Status changed${data ? ` · ${data} upcoming lesson(s) need handling` : ""}`));
    qc.invalidateQueries({ queryKey: ["ctl-tutors"] });
  };
  const list = (q.data ?? []).filter((t) => (st === "all" || t.status === st) && (!term || `${t.name_en} ${t.name_ka} ${t.slug}`.toLowerCase().includes(term.toLowerCase())));
  if (q.isLoading) return <div className="skel" style={{ minHeight: 200 }} />;
  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder={tr("სახელი ან ბმული…", "Name or slug…")} style={{ flex: "1 1 200px" }} />
        {["all", "live", "paused", "suspended", "offboarded"].map((k) => <button key={k} type="button" className="chip" aria-pressed={st === k} onClick={() => setSt(k)}>{k === "all" ? tr("ყველა", "All") : tr(...T_ST[k]!)} </button>)}
      </div>
      {!list.length && <div className="empty"><b><L ka="ვერაფერი მოიძებნა" en="No tutors match" /></b></div>}
      {list.map((t) => (
        <div className="lesson" key={t.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
          <div style={{ minWidth: 0 }}>
            <b>{tr(t.name_ka, t.name_en)}</b> <span className="rv__tag">{t.category}</span> <span className="pill">{tr(...(T_ST[t.status] ?? ["", t.status]))}</span>
            <div style={{ fontSize: "var(--t-sm)", color: "var(--muted)" }}>★ {Number(t.rating_avg).toFixed(1)} ({t.rating_count}) · {t.lessons_count} {tr("გაკვ.", "lessons")} · {t.price_gel} ₾ · {t.upcoming} {tr("მომავალი", "upcoming")}</div>
            {t.status_reason && t.status !== "live" && <div style={{ fontSize: 13 }}>{t.status_reason}</div>}
          </div>
          <div className="lesson__act" style={{ flexWrap: "wrap" }}>
            <a className="btn btn--ghost btn--sm" href={`/tutors/${t.slug}`} target="_blank" rel="noreferrer"><L ka="პროფილი" en="Profile" /></a>
            {t.status !== "live" && t.status !== "offboarded" && <button className="btn btn--sm" type="button" onClick={() => set(t.id, "live", t.upcoming)}><L ka="აღდგენა" en="Reinstate" /></button>}
            {t.status === "live" && <button className="btn btn--sm" type="button" onClick={() => set(t.id, "paused", t.upcoming)}><L ka="პაუზა" en="Pause" /></button>}
            {(t.status === "live" || t.status === "paused") && <button className="btn btn--sm" type="button" onClick={() => set(t.id, "suspended", t.upcoming)}><L ka="შეჩერება" en="Suspend" /></button>}
            {t.status !== "offboarded" && <button className="btn btn--ghost btn--sm" type="button" onClick={() => set(t.id, "offboarded", t.upcoming)}><L ka="გასვლა" en="Offboard" /></button>}
          </div>
        </div>
      ))}
    </div>
  );
}

type Bk = { id: string; starts_at: string; status: string; price_gel: number; is_trial: boolean; package: boolean; tutor: string; tutor_ka: string; student: string; pay_status: string | null; paid: number; commission: number; payout: number };

export function ControlBookings() {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const qc = useQueryClient();
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ["ctl-bookings", term],
    queryFn: async () => {
      const { data, error } = await rpc("admin_booking_lookup", { _q: term.trim() });
      if (error) throw error;
      return data as Bk[];
    },
  });
  const cancel = async (b: Bk, refund: boolean) => {
    const reason = prompt(tr("მიზეზი (აუდიტში ჩაიწერება)", "Reason (recorded in audit)"));
    if (!reason?.trim()) return;
    const { data, error } = await rpc("admin_cancel_booking", { _booking: b.id, _refund: refund, _reason: reason });
    if (error) {
      const m = error.message;
      return toast(m.includes("already_paid_out") ? tr("თანხა უკვე გადაეცა მასწავლებელს", "Money was already paid out to the tutor")
        : m.includes("not_cancellable") ? tr("ამ ჯავშნის გაუქმება აღარ შეიძლება", "This booking can no longer be cancelled") : rpcError(error, lang));
    }
    toast(tr(`გაუქმდა · დაბრუნდა ${data} ₾`, `Cancelled · ${data} ₾ refunded`));
    setOpen(null);
    qc.invalidateQueries({ queryKey: ["ctl-bookings"] });
  };
  const live = (s: string) => ["pending_payment", "confirmed", "disputed"].includes(s);
  return (
    <div style={{ display: "grid", gap: 10 }}>
      <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder={tr("მასწავლებელი, მოსწავლე ან ჯავშნის ID…", "Tutor, student or booking ID…")} />
      {q.isLoading ? <div className="skel" style={{ minHeight: 160 }} /> : !q.data?.length ? <div className="empty"><b><L ka="ჯავშნები არ მოიძებნა" en="No bookings found" /></b></div> : q.data.map((b) => (
        <div className="lesson" key={b.id} style={{ display: "grid", gap: 8 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
            <div><b>{tr(b.tutor_ka, b.tutor)}</b> · {b.student || "—"} <span className="rv__tag">{b.id.slice(0, 8)}</span>
              <div style={{ fontSize: "var(--t-sm)", color: "var(--muted)" }}>{new Date(b.starts_at).toLocaleString(lang === "ka" ? "ka-GE" : "en-GB")} · {b.price_gel} ₾{b.is_trial ? tr(" · საცდელი", " · trial") : ""}{b.package ? tr(" · პაკეტი", " · package") : ""}</div></div>
            <div style={{ display: "flex", gap: 6 }}><span className="pill">{b.status}</span>{b.pay_status && <span className="pill">{b.pay_status}</span>}</div>
          </div>
          {live(b.status) && (open === b.id ? (
            <div className="ops-box" style={{ display: "grid", gap: 6 }}>
              <b><L ka="ფინანსური შედეგი" en="Money impact" /></b>
              <div style={{ fontSize: "var(--t-sm)" }}>
                {b.pay_status === "released" ? <L ka="თანხა უკვე გადაეცა — დაბრუნება შეუძლებელია." en="Already paid out — refund not possible here." />
                  : b.pay_status ? tr(`გადახდილი ${b.paid} ₾ → მოსწავლეს ბრუნდება ${b.paid} ₾; მასწავლებელი კარგავს ${b.payout} ₾; საკომისიო ${b.commission} ₾ უქმდება.`, `Paid ${b.paid} ₾ → student gets ${b.paid} ₾ back; tutor loses ${b.payout} ₾; ${b.commission} ₾ commission is reversed.`)
                  : b.package ? <L ka="გაკვეთილი დაუბრუნდება პაკეტს." en="The lesson goes back to the student's package." />
                  : <L ka="გადახდა არ ყოფილა — თანხა არ მოძრაობს." en="No payment yet — no money moves." />}
              </div>
              <div className="lesson__act" style={{ flexWrap: "wrap" }}>
                <button className="btn btn--brand btn--sm" type="button" disabled={b.pay_status === "released"} onClick={() => cancel(b, true)}><L ka="გაუქმება და დაბრუნება" en="Cancel and refund" /></button>
                <button className="btn btn--sm" type="button" onClick={() => cancel(b, false)}><L ka="გაუქმება დაბრუნების გარეშე" en="Cancel without refund" /></button>
                <button className="btn btn--ghost btn--sm" type="button" onClick={() => setOpen(null)}><L ka="დახურვა" en="Close" /></button>
              </div>
            </div>
          ) : <div><button className="btn btn--ghost btn--sm" type="button" onClick={() => setOpen(b.id)}><L ka="გაუქმება…" en="Cancel…" /></button></div>)}
        </div>
      ))}
    </div>
  );
}

/** Keyboard-driven moderation for flagged reviews: J/K move, D dismiss, H hide. */
export function useModKeys(count: number, act: (i: number, k: "dismiss" | "hide") => void) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input,textarea,select")) return;
      const k = e.key.toLowerCase();
      if (k === "j") setI((x) => Math.min(count - 1, x + 1));
      else if (k === "k") setI((x) => Math.max(0, x - 1));
      else if (k === "d" && count) act(i, "dismiss");
      else if (k === "h" && count) act(i, "hide");
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [count, i, act]);
  return [Math.min(i, Math.max(0, count - 1)), setI] as const;
}
