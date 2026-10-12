import { SupportDesk } from "@/components/SupportDesk";
import { ControlApplications, ControlBookings, ControlTutors } from "@/components/ControlOps";
import { ControlApprovals, ControlAudit, ControlSearch, ControlStaff, type Access } from "@/components/Control";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { L, Shell, toast, useLang } from "@/lib/gza";
import { fmtWhen, rpcError } from "@/lib/booking";
import { fmtDate, tierName, tiersQuery, type Tier } from "@/lib/packages";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Admin · Gza" },
      { name: "description", content: "Gza admin: review teacher applications and settle disputes." },
      { property: "og:title", content: "Admin · Gza" },
      { property: "og:description", content: "Gza admin tools." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Admin,
});

type Tab = "bookings" | "search" | "approvals" | "staff" | "audit" | "apps" | "tutors" | "disputes" | "stats" | "packages" | "support" | "flags";
const NAV: [Tab, string, string, string | null, string][] = [
  ["search", "ძიება", "Search", null, "Workspace"],
  ["approvals", "დასამტკიცებელი", "Approvals", null, "Workspace"],
  ["apps", "განაცხადები", "Applications", "applications:review", "Operations"],
  ["tutors", "მასწავლებლები", "Tutors", "tutors:manage", "Operations"],
  ["bookings", "ჯავშნები", "Bookings", "bookings:view", "Operations"],
  ["disputes", "დავები", "Disputes", "payments:refund", "Operations"],
  ["support", "მხარდაჭერა", "Support", "tickets:handle", "Operations"],
  ["flags", "მონიშნული შეფასებები", "Flagged reviews", "reviews:moderate", "Operations"],
  ["packages", "პაკეტები", "Packages", "packages:adjust", "Money"],
  ["stats", "სტატისტიკა", "Stats", "stats:view", "Money"],
  ["staff", "თანამშრომლები და როლები", "Staff & roles", null, "Access"],
  ["audit", "აუდიტის ჟურნალი", "Audit log", "audit:view", "Access"],
];
const GROUPS: Record<string, [string, string]> = { Workspace: ["სამუშაო", "Workspace"], Operations: ["ოპერაციები", "Operations"], Money: ["ფინანსები", "Money"], Access: ["წვდომა", "Access"] };

function Admin() {
  const { user } = Route.useRouteContext();
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>("search");
  const acc = useQuery({ queryKey: ["admin-me", user.id], queryFn: async () => {
    // wait for the signed-in session so the check isn't run as a visitor
    for (let i = 0; i < 20; i++) { const { data: s } = await supabase.auth.getSession(); if (s.session) break; await new Promise((r) => setTimeout(r, 150)); }
    const { data, error } = await (supabase.rpc as unknown as (f: string) => Promise<{ data: Access | null; error: unknown }>)("admin_me");
    if (error) throw error;
    if (!data?.roles.length) { const { data: again } = await (supabase.rpc as unknown as (f: string) => Promise<{ data: Access | null }>)("admin_me"); return again; }
    return data;
  }, retry: 2 });
  const access = acc.data;
  const isStaff = !!access?.roles.length;
  const q = useQuery({
    queryKey: ["admin", user.id],
    enabled: isStaff,
    queryFn: async () => {
      const rpcAny = supabase.rpc.bind(supabase) as unknown as (f: string) => Promise<{ data: { bookings: number; volume: number; commission: number } | null }>;
      const [a, d, st] = await Promise.all([
        supabase.from("tutor_applications").select("*").eq("status", "pending").order("created_at"),
        supabase.from("bookings").select("*, tutor:tutors(name_en)").eq("status", "disputed").order("starts_at"),
        access?.perms.includes("stats:view") ? rpcAny("admin_stats") : Promise.resolve({ data: null }),
      ]);
      return { apps: a.data ?? [], disputes: d.data ?? [], stats: st.data ?? { bookings: 0, volume: 0, commission: 0 } };
    },
  });
  const run = async (p: PromiseLike<{ error: unknown }>, ok: string) => {
    const { error } = await p;
    if (error) return toast(rpcError(error, lang));
    toast(ok); qc.invalidateQueries({ queryKey: ["admin"] });
  };
  const d = q.data;
  const nav = NAV.filter(([, , , perm]) => !perm || access?.perms.includes(perm));
  return (
    <Shell>
      <div className="wrap" style={{ maxWidth: 1180 }}>
        <h1 style={{ marginBottom: 16 }}><L ka="გზა კონტროლი" en="Gza Control" /></h1>
        {acc.isLoading || (isStaff && q.isLoading) ? <div className="skel" style={{ minHeight: 200 }} /> : !isStaff || !d || !access ? (
          <div className="empty"><b><L ka="ეს გვერდი მხოლოდ გზას გუნდისთვისაა." en="This page is for the Gza team only." /></b>{(acc.error || q.error) ? <small data-err>{String((acc.error || q.error) instanceof Error ? (acc.error || q.error as Error).message : JSON.stringify(acc.error || q.error))}</small> : null}</div>
        ) : (
          <div className="ctl">
            <nav className="ctl__nav" aria-label={tr("განყოფილებები", "Sections")}>
              {Object.keys(GROUPS).map((g) => nav.some((n) => n[4] === g) && (
                <div key={g}><div className="ctl__g">{tr(...GROUPS[g]!)}</div>
                  {nav.filter((n) => n[4] === g).map(([k, ka, en]) => (
                    <button key={k} type="button" className="ctl__i" aria-current={tab === k ? "page" : undefined} onClick={() => setTab(k)}>
                      {tr(ka, en)}{k === "apps" && d.apps.length ? ` (${d.apps.length})` : k === "disputes" && d.disputes.length ? ` (${d.disputes.length})` : ""}
                    </button>))}
                </div>))}
              <div className="ctl__me">{access.roles.join(", ")}</div>
            </nav>
            <div className="ctl__main">
            {tab === "search" ? <ControlSearch access={access} /> : tab === "approvals" ? <ControlApprovals /> : tab === "staff" ? <ControlStaff access={access} /> : tab === "audit" ? <ControlAudit /> :
            tab === "support" ? <SupportDesk admin /> : tab === "flags" ? <AdminFlags /> : tab === "packages" ? <AdminPackages /> : tab === "bookings" ? <ControlBookings /> : tab === "tutors" ? <ControlTutors /> : tab === "apps" ? <ControlApplications />
            : tab === "disputes" ? (d.disputes.length ? d.disputes.map((b) => (
              <div className="lesson" key={b.id}>
                <div><b>{b.tutor?.name_en}</b> · {fmtWhen(b.starts_at, lang)} · {b.price_gel} ₾
                  <div style={{ fontSize: "var(--t-sm)", color: "var(--muted)" }}>{b.cancel_reason}</div></div>
                <div className="lesson__act">
                  <button className="btn btn--sm" type="button" onClick={() => { const r = prompt(tr("მიზეზი (აუდიტისთვის)", "Reason (for the audit log)")); if (r && r.trim().length >= 3) run(supabase.rpc("resolve_dispute", { _booking: b.id, _refund: true, _reason: r }), tr("მოსწავლეს დაუბრუნდა", "Student refunded")); }}><L ka="დაბრუნება" en="Refund student" /></button>
                  <button className="btn btn--ghost btn--sm" type="button" onClick={() => { const r = prompt(tr("მიზეზი (აუდიტისთვის)", "Reason (for the audit log)")); if (r && r.trim().length >= 3) run(supabase.rpc("resolve_dispute", { _booking: b.id, _refund: false, _reason: r }), tr("მასწავლებელს გადაეცა", "Paid to tutor")); }}><L ka="მასწავლებელს" en="Pay tutor" /></button>
                </div>
              </div>
            )) : <div className="empty"><b><L ka="ღია დავები არ არის" en="No open disputes" /></b></div>)
            : (
              <div className="stats">
                <div className="stat"><b><L ka="ჯავშნები" en="Bookings" /></b><span>{d.stats.bookings}</span></div>
                <div className="stat"><b><L ka="ბრუნვა" en="Volume" /></b><span>{Number(d.stats.volume)} ₾</span></div>
                <div className="stat"><b><L ka="საკომისიო" en="Commission" /></b><span>{Number(d.stats.commission).toFixed(2)} ₾</span></div>
              </div>
            )}
            </div>
          </div>
        )}
      </div>
    </Shell>
  );
}

const REASONS: [string, string, string][] = [["spam", "სპამი", "Spam"], ["personal_data", "პირადი მონაცემები", "Personal data"], ["hate", "სიძულვილი", "Hate / abuse"], ["off_topic", "არარელევანტური", "Off-topic"], ["conflict_of_interest", "ინტერესთა კონფლიქტი", "Conflict of interest"]];

function AdminFlags() {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const qc = useQueryClient();
  const [i, setI] = useState(0);
  const [busy, setBusy] = useState(false);
  const q = useQuery({
    queryKey: ["admin-flags"],
    queryFn: async () => {
      const f = (await supabase.from("review_flags").select("*").eq("status", "open").order("created_at")).data ?? [];
      const r = f.length ? (await supabase.from("reviews").select("id,rating,body_en,body_ka,author_en").in("id", f.map((x) => x.review_id))).data ?? [] : [];
      return f.map((x) => ({ ...x, review: r.find((y) => y.id === x.review_id) }));
    },
  });
  const list = q.data ?? [];
  const cur = list[Math.min(i, list.length - 1)];
  const act = async (remove: boolean, cat: string | null) => {
    if (!cur || busy) return;
    setBusy(true);
    const { error } = await (supabase.rpc as unknown as (f: string, a: object) => Promise<{ error: unknown }>)("admin_moderate_flag", { _flag: cur.id, _remove: remove, _category: cat });
    setBusy(false);
    if (error) return toast(rpcError(error, lang));
    toast(remove ? tr("შეფასება წაიშალა", "Review removed") : tr("შეფასება რჩება", "Review kept"));
    qc.invalidateQueries({ queryKey: ["admin-flags"] });
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input,textarea,select")) return;
      if (e.key === "j") setI((x) => Math.min(x + 1, list.length - 1));
      else if (e.key === "k") setI((x) => Math.max(x - 1, 0));
      else if (e.key === "a") act(false, null);
      else if (/^[1-5]$/.test(e.key)) act(true, REASONS[Number(e.key) - 1]![0]);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });
  if (!cur) return <div className="empty"><L ka="რიგი ცარიელია." en="Queue is empty." /></div>;
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <p style={{ color: "var(--muted)", fontSize: 13 }}>{list.indexOf(cur) + 1} / {list.length} · <L ka="J/K — შემდეგი/წინა · A — დატოვება · 1–5 — წაშლა მიზეზით" en="J/K next/prev · A keep · 1–5 remove with reason" /></p>
      <div className="lesson" style={{ display: "block" }}>
        <p><b>{cur.review?.author_en} · {"★".repeat(cur.review?.rating ?? 0)}</b> — {cur.review?.body_en ?? cur.review?.body_ka}</p>
        <p style={{ color: "var(--muted)" }}><L ka="მასწავლებლის მიზეზი:" en="Tutor’s reason:" /> {cur.reason}</p>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
          <button className="btn btn--sm" type="button" disabled={busy} onClick={() => act(false, null)}><kbd>A</kbd> <L ka="დატოვება" en="Keep" /></button>
          {REASONS.map(([k, ka, en], n) => <button key={k} className="btn btn--ghost btn--sm" type="button" disabled={busy} onClick={() => act(true, k)}><kbd>{n + 1}</kbd> {tr(ka, en)}</button>)}
        </div>
      </div>
    </div>
  );
}

function AdminPackages() {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const qc = useQueryClient();
  const tiq = useQuery(tiersQuery());
  const pq = useQuery({
    queryKey: ["admin-packages"],
    queryFn: async () => {
      const { data } = await supabase.from("package_purchases").select("*, tutor:tutors(name_en)").order("created_at", { ascending: false }).limit(50);
      return data ?? [];
    },
  });
  const done = (ok: string) => { toast(ok); qc.invalidateQueries({ queryKey: ["package-tiers"] }); qc.invalidateQueries({ queryKey: ["admin-packages"] }); };
  return (
    <div style={{ display: "grid", gap: 20 }}>
      <h2 style={{ fontSize: "var(--t-lg)" }}><L ka="პაკეტის ტიპები" en="Package tiers" /></h2>
      {(tiq.data ?? []).map((t) => <TierRow key={t.tier} t={t} onSaved={() => done(tr("შენახულია", "Saved"))} />)}
      <h2 style={{ fontSize: "var(--t-lg)" }}><L ka="ბოლო პაკეტები" en="Recent packages" /></h2>
      {(pq.data ?? []).map((p) => (
        <div className="lesson" key={p.id}>
          <span><b>{tierName(p.tier, lang)}</b> · {(p.tutor as { name_en: string } | null)?.name_en} · {p.lessons_used}/{p.lessons_total} · {p.status} · <L ka="ვადა" en="until" /> {fmtDate(p.valid_until, lang)}{p.tutor_cancels >= 3 && <b className="warn2"> · <L ka="3+ გაუქმება მასწავლებლისგან" en="3+ tutor cancellations" /></b>}</span>
          <div className="lesson__act">
            <button className="btn btn--sm" type="button" onClick={async () => { const { error } = await supabase.rpc("admin_adjust_package", { _pkg: p.id, _days: 7, _goodwill: 0 }); if (error) toast(rpcError(error, lang)); else done(tr("+7 დღე", "+7 days")); }}>+7 <L ka="დღე" en="days" /></button>
            <button className="btn btn--ghost btn--sm" type="button" onClick={async () => { const { error } = await supabase.rpc("admin_adjust_package", { _pkg: p.id, _days: 0, _goodwill: 1 }); if (error) toast(rpcError(error, lang)); else done(tr("დაემატა საჩუქარი გაკვეთილი", "Goodwill lesson added")); }}><L ka="+1 საჩუქარი გაკვეთილი" en="+1 goodwill lesson" /></button>
          </div>
        </div>
      ))}
      {!pq.data?.length && <div className="empty"><b><L ka="პაკეტები ჯერ არ არის" en="No packages yet" /></b></div>}
    </div>
  );
}

function TierRow({ t, onSaved }: { t: Tier; onSaved: () => void }) {
  const lang = useLang();
  const [v, setV] = useState({ lessons: t.lessons, validity: t.validity_days, d: t.default_discount, min: t.min_discount, max: t.max_discount });
  const f = (k: keyof typeof v, ka: string, en: string) => (
    <label className="fld" style={{ width: 110 }}><span className="fld__l"><L ka={ka} en={en} /></span>
      <input type="number" value={v[k]} onChange={(e) => setV({ ...v, [k]: Number(e.target.value) })} /></label>
  );
  return (
    <form className="pkrow" onSubmit={async (e) => {
      e.preventDefault();
      const { error } = await supabase.rpc("admin_set_tier", { _tier: t.tier, _lessons: v.lessons, _validity: v.validity, _default: v.d, _min: v.min, _max: v.max });
      if (error) return toast(rpcError(error, lang));
      onSaved();
    }}>
      <b style={{ minWidth: 90 }}>{tierName(t.tier, lang)}</b>
      {f("lessons", "გაკვეთილი", "Lessons")}{f("validity", "დღე", "Days")}{f("d", "ნაგულისხმევი %", "Default %")}{f("min", "მინ %", "Min %")}{f("max", "მაქს %", "Max %")}
      <button className="btn btn--sm" type="submit"><L ka="შენახვა" en="Save" /></button>
    </form>
  );
}
