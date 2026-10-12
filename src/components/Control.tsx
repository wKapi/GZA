import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { L, toast, useLang } from "@/lib/gza";
import { rpcError } from "@/lib/booking";

/* eslint-disable @typescript-eslint/no-explicit-any */
type J = any;
const rpc = async (fn: string, args?: Record<string, unknown>) => {
  const { data, error } = await (supabase.rpc as any)(fn, args);
  if (error) throw error;
  return data as J;
};
const useTr = () => { const lang = useLang(); return { lang, tr: (ka: string, en: string) => (lang === "ka" ? ka : en) }; };
const when = (s: string) => new Date(s).toLocaleString("en-GB", { timeZone: "Asia/Tbilisi", dateStyle: "medium", timeStyle: "short" });

export type Access = { roles: string[]; perms: string[] };
export const accessQuery = { queryKey: ["admin-me"], queryFn: () => rpc("admin_me") as Promise<Access> };

function Block({ title, children }: { title: ReactNode; children: ReactNode }) {
  return <section style={{ display: "grid", gap: 10 }}><h2 style={{ fontSize: "var(--t-lg)" }}>{title}</h2>{children}</section>;
}

/* ---------- global search ---------- */
export function ControlSearch({ access }: { access: Access }) {
  const { tr } = useTr();
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const r = useQuery({ queryKey: ["admin-search", term], enabled: term.length >= 2, queryFn: () => rpc("admin_search", { _q: term }) });
  const [pii, setPii] = useState<Record<string, { email: string; phone: string | null }>>({});
  const reveal = async (id: string) => {
    const reason = prompt(tr("რატომ გჭირდებათ? (ჩაიწერება აუდიტში)", "Why do you need this? (saved to the audit log)")) ?? "";
    if (reason.trim().length < 5) return toast(tr("მიუთითეთ მიზეზი", "A reason is required"));
    try { const d = await rpc("admin_reveal", { _user: id, _reason: reason }); setPii({ ...pii, [id]: d }); } catch (e) { toast(rpcError(e, "en")); }
  };
  const d = r.data ?? {};
  const group = (key: string, ka: string, en: string, row: (x: J) => ReactNode) =>
    d[key] ? <Block title={<L ka={ka} en={en} />}>{d[key].length ? d[key].map((x: J) => <div className="lesson" key={x.id} style={{ display: "block" }}>{row(x)}</div>) : <span style={{ color: "var(--muted)" }}><L ka="ვერ მოიძებნა" en="Nothing found" /></span>}</Block> : null;
  return (
    <div style={{ display: "grid", gap: 20 }}>
      <form onSubmit={(e) => { e.preventDefault(); setTerm(q.trim()); }} style={{ display: "flex", gap: 8 }}>
        <input className="inp" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("სახელი, ელფოსტა, ID, მასწავლებელი, თემა…", "Name, email, ID, tutor, ticket subject…")} aria-label={tr("ძიება", "Search")} />
        <button className="btn btn--brand" type="submit"><L ka="ძიება" en="Search" /></button>
      </form>
      <p style={{ color: "var(--muted)", fontSize: "var(--t-sm)" }}><L ka="შედეგები ჩანს მხოლოდ იმ სფეროებში, რომლებზეც წვდომა გაქვთ. პირადი მონაცემები დაფარულია." en="You only see areas you have access to. Personal data is masked." /></p>
      {group("users", "მომხმარებლები", "Users", (u) => <>
        <b>{u.name || "—"}</b> · {pii[u.id]?.email ?? u.email} {pii[u.id]?.phone ? `· ${pii[u.id]!.phone}` : ""} · {u.intent}
        {access.perms.includes("users:view_pii") && !pii[u.id] && <button className="btn btn--ghost btn--sm" style={{ marginLeft: 8 }} type="button" onClick={() => reveal(u.id)}><L ka="ჩვენება" en="Reveal" /></button>}
        <div style={{ fontSize: "var(--t-sm)", color: "var(--muted)" }}>{u.id}</div>
      </>)}
      {group("bookings", "ჯავშნები", "Bookings", (b) => <><b>{b.tutor}</b> · {when(b.starts_at)} · {b.status} · {b.price_gel} ₾<div style={{ fontSize: "var(--t-sm)", color: "var(--muted)" }}>{b.id}</div></>)}
      {group("payments", "გადახდები", "Payments", (p) => <><b>{p.amount_gel} ₾</b> · {p.status} · {when(p.created_at)}{p.provider_ref && <div style={{ fontSize: "var(--t-sm)", color: "var(--muted)" }}>…{String(p.provider_ref).slice(-4)}</div>}</>)}
      {group("packages", "პაკეტები", "Packages", (p) => <><b>{p.tutor}</b> · {p.tier} · {p.used}/{p.total} · {p.status}</>)}
      {group("tickets", "მოთხოვნები", "Tickets", (t) => <><b>{t.subject}</b> · {t.category} · {t.status} · {when(t.created_at)}</>)}
    </div>
  );
}

/* ---------- approvals (four-eyes) ---------- */
export function ControlApprovals() {
  const { tr, lang } = useTr();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-requests"], queryFn: () => rpc("admin_requests") });
  const decide = async (id: string, ok: boolean) => {
    try { await rpc("admin_decide", { _req: id, _approve: ok }); toast(ok ? tr("დამტკიცდა", "Approved") : tr("უარყოფილია", "Rejected")); }
    catch (e: J) { toast(e?.message?.includes("own_request") ? tr("საკუთარ მოთხოვნას ვერ დაამტკიცებთ", "You can't approve your own request") : e?.message?.includes("expired") ? tr("ვადა გაუვიდა", "This request expired") : rpcError(e, lang)); }
    qc.invalidateQueries({ queryKey: ["admin-requests"] }); qc.invalidateQueries({ queryKey: ["admin-staff"] });
  };
  const rows: J[] = q.data ?? [];
  if (!rows.length) return <div className="empty"><b><L ka="მოთხოვნები არ არის" en="No requests" /></b><p><L ka="როლების ცვლილება საჭიროებს მეორე თანამშრომლის დადასტურებას. ვადა — 72 საათი." en="Role changes need a second staff member to approve. Requests expire after 72 hours." /></p></div>;
  return <div style={{ display: "grid", gap: 12 }}>{rows.map((r) => (
    <div className="lesson" key={r.id} style={{ display: "block" }}>
      <b>{r.payload.op === "grant" ? tr("როლის მინიჭება", "Grant role") : tr("როლის მოხსნა", "Remove role")}: {r.payload.role}</b> → {r.payload.email}
      <span className="pill" style={{ marginLeft: 8 }}>{r.state}</span>
      <p style={{ color: "var(--muted)", fontSize: "var(--t-sm)" }}>{r.requester || "—"} · {when(r.created_at)} · <L ka="მიზეზი:" en="Reason:" /> {r.reason}</p>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, fontSize: "var(--t-sm)" }}>
        <div><b><L ka="ახლა" en="Before" /></b><div>{(r.before?.roles ?? []).join(", ") || "—"}</div></div>
        <div><b><L ka="შემდეგ" en="After" /></b><div>{(r.after?.roles ?? []).join(", ") || "—"}</div></div>
      </div>
      {r.state === "pending" && !r.mine && <div className="lesson__act">
        <button className="btn btn--brand btn--sm" type="button" onClick={() => decide(r.id, true)}><L ka="დამტკიცება" en="Approve" /></button>
        <button className="btn btn--ghost btn--sm" type="button" onClick={() => decide(r.id, false)}><L ka="უარყოფა" en="Reject" /></button>
      </div>}
      {r.state === "pending" && r.mine && <p style={{ fontSize: "var(--t-sm)" }}><L ka="ელოდება სხვა თანამშრომლის დადასტურებას." en="Waiting for another staff member." /></p>}
    </div>
  ))}</div>;
}

/* ---------- staff & roles ---------- */
export function ControlStaff({ access }: { access: Access }) {
  const { tr, lang } = useTr();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-staff"], queryFn: () => rpc("admin_staff_list") });
  const [f, setF] = useState({ email: "", role: "support_agent", op: "grant", reason: "" });
  const can = access.perms.includes("roles:manage");
  const d = q.data;
  if (!d) return <div className="skel" style={{ minHeight: 200 }} />;
  const roleName = (k: string) => { const r = d.roles.find((x: J) => x.key === k); return r ? (lang === "ka" ? r.name_ka : r.name_en) : k; };
  return (
    <div style={{ display: "grid", gap: 24 }}>
      <Block title={<L ka="თანამშრომლები" en="Staff" />}>
        {d.staff.map((s: J) => <div className="lesson" key={s.user_id} style={{ display: "block" }}><b>{s.name || "—"}</b> · {s.email}<div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 4 }}>{s.roles.map((r: string) => <span key={r} className="pill">{roleName(r)}</span>)}</div></div>)}
      </Block>
      {can && <Block title={<L ka="როლის შეცვლა" en="Change a role" />}>
        <form style={{ display: "grid", gap: 10, maxWidth: 520 }} onSubmit={async (e) => {
          e.preventDefault();
          try {
            const res = await rpc("admin_request_role", { _email: f.email, _role: f.role, _op: f.op, _reason: f.reason });
            toast(res === "applied" ? tr("შესრულდა (მეორე დამმტკიცებელი ჯერ არ არის)", "Applied (no second approver exists yet)") : tr("მოთხოვნა გაიგზავნა დასამტკიცებლად", "Sent for approval"));
            setF({ ...f, email: "", reason: "" });
            qc.invalidateQueries({ queryKey: ["admin-staff"] }); qc.invalidateQueries({ queryKey: ["admin-requests"] });
          } catch (er: J) {
            const m = er?.message ?? "";
            toast(m.includes("not_found") ? tr("ამ ელფოსტით ანგარიში არ არის", "No account with that email") : m.includes("super_admin_limit") ? tr("მაქსიმუმ 5 სუპერ ადმინი", "Max 5 super admins") : m.includes("last_super_admin") ? tr("ბოლო სუპერ ადმინს ვერ მოხსნით", "Can't remove the last super admin") : m.includes("reason") ? tr("მიუთითეთ მიზეზი", "A reason is required") : rpcError(er, lang));
          }
        }}>
          <label className="fld"><span className="fld__l"><L ka="ელფოსტა" en="Email" /></span><input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
          <div style={{ display: "flex", gap: 8 }}>
            <select className="inp" value={f.op} onChange={(e) => setF({ ...f, op: e.target.value })}><option value="grant">{tr("მინიჭება", "Grant")}</option><option value="revoke">{tr("მოხსნა", "Remove")}</option></select>
            <select className="inp" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>{d.roles.map((r: J) => <option key={r.key} value={r.key}>{lang === "ka" ? r.name_ka : r.name_en}</option>)}</select>
          </div>
          <label className="fld"><span className="fld__l"><L ka="მიზეზი" en="Reason" /></span><input required minLength={5} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></label>
          <button className="btn btn--brand" type="submit"><L ka="გაგზავნა" en="Submit" /></button>
        </form>
      </Block>}
      <Block title={<L ka="როლები და უფლებები" en="Roles and permissions" />}>
        {d.roles.map((r: J) => <div key={r.key} className="lesson" style={{ display: "block" }}><b>{lang === "ka" ? r.name_ka : r.name_en}</b>
          <div style={{ fontSize: "var(--t-sm)", color: "var(--muted)" }}>{r.key === "super_admin" ? tr("ყველაფერი", "Everything") : r.perms.join(" · ") || "—"}</div></div>)}
      </Block>
    </div>
  );
}

/* ---------- audit log ---------- */
export function ControlAudit() {
  const { tr } = useTr();
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const log = useQuery({ queryKey: ["admin-audit", term], queryFn: () => rpc("admin_audit", { _q: term || null }) });
  const last = useQuery({ queryKey: ["admin-last-check"], queryFn: () => rpc("admin_last_check") });
  const qc = useQueryClient();
  const c = last.data;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="lesson" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <span>{c ? (c.ok ? <>✓ <L ka="ჯაჭვი მთლიანია" en="Chain intact" /></> : <b className="warn2">⚠ <L ka="ცვლილება აღმოჩენილია ჩანაწერზე" en="Tampering detected at entry" /> #{c.broken_id}</b>) : <L ka="შემოწმება ჯერ არ ჩატარებულა" en="Not checked yet" />}
          {c && <span style={{ color: "var(--muted)", fontSize: "var(--t-sm)" }}> · {c.checked_rows} · {when(c.created_at)}</span>}</span>
        <button className="btn btn--sm" type="button" onClick={async () => { try { await rpc("admin_verify_chain"); } catch (e) { toast(String(e)); } qc.invalidateQueries({ queryKey: ["admin-last-check"] }); }}><L ka="შემოწმება ახლა" en="Check now" /></button>
      </div>
      <p style={{ color: "var(--muted)", fontSize: "var(--t-sm)" }}><L ka="ჟურნალი მხოლოდ ემატება — ჩანაწერის შეცვლა ან წაშლა შეუძლებელია. ყოველ ღამე მოწმდება." en="Entries can only be added — never edited or deleted. Checked every night." /></p>
      <form onSubmit={(e) => { e.preventDefault(); setTerm(q.trim()); }} style={{ display: "flex", gap: 8 }}>
        <input className="inp" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("მოქმედება, ID ან მიზეზი", "Action, ID or reason")} />
        <button className="btn" type="submit"><L ka="ფილტრი" en="Filter" /></button>
      </form>
      <div style={{ overflowX: "auto" }}>
        <table className="tbl" style={{ width: "100%", fontSize: "var(--t-sm)", borderCollapse: "collapse" }}>
          <thead><tr style={{ textAlign: "left" }}><th>#</th><th><L ka="დრო" en="Time" /></th><th><L ka="ვინ" en="Who" /></th><th><L ka="მოქმედება" en="Action" /></th><th><L ka="ობიექტი" en="Target" /></th><th><L ka="მიზეზი" en="Reason" /></th></tr></thead>
          <tbody>{(log.data ?? []).map((a: J) => <tr key={a.id} style={{ borderTop: "1px solid var(--line)" }}>
            <td>{a.id}</td><td>{when(a.created_at)}</td><td>{a.actor_name || (a.actor ? a.actor.slice(0, 8) : "system")}</td><td><code>{a.action}</code></td><td style={{ maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis" }}>{a.target}</td><td>{a.reason}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
