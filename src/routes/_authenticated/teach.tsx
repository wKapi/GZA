import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Field } from "@/components/AuthLayout";
import { L, Shell, toast, useLang } from "@/lib/gza";
import { fmtWhen, rpcError } from "@/lib/booking";
import { tetri2, quote, tierName, tiersQuery } from "@/lib/packages";

export const Route = createFileRoute("/_authenticated/teach")({
  head: () => ({
    meta: [
      { title: "Teach on Gza · Tutor dashboard" },
      { name: "description", content: "Apply to teach on Gza, manage your lessons, hours, profile and earnings." },
      { property: "og:title", content: "Teach on Gza" },
      { property: "og:description", content: "Apply to teach and manage your tutoring on Gza." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Teach,
});

export const CATS: [string, string, string][] = [
  ["lang", "ენები", "Languages"], ["exams", "გამოცდები", "Exams"], ["abroad", "სწავლა საზღვარგარეთ", "Study abroad"],
  ["career", "კარიერა", "Career"], ["code", "პროგრამირება", "Coding"],
];
const DAYS: [string, string][] = [["კვ", "Sun"], ["ორ", "Mon"], ["სა", "Tue"], ["ოთ", "Wed"], ["ხუ", "Thu"], ["პა", "Fri"], ["შა", "Sat"]];

function Teach() {
  const { user } = Route.useRouteContext();
  const q = useQuery({
    queryKey: ["teach", user.id],
    queryFn: async () => {
      const [{ data: tutor }, { data: apps }] = await Promise.all([
        supabase.from("tutors").select("*").eq("user_id", user.id).maybeSingle(),
        supabase.from("tutor_applications").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
      ]);
      return { tutor, apps: apps ?? [] };
    },
  });
  return (
    <Shell>
      <div className="wrap" style={{ maxWidth: 900 }}>
        {q.isLoading ? <div className="skel" style={{ minHeight: 300 }} /> : q.data?.tutor ? (
          <TutorDash tutor={q.data.tutor} />
        ) : (
          <Apply uid={user.id} apps={q.data?.apps ?? []} />
        )}
      </div>
    </Shell>
  );
}

type App = { id: string; status: string; admin_note: string | null; created_at: string };

function Apply({ uid, apps }: { uid: string; apps: App[] }) {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const qc = useQueryClient();
  const [cat, setCat] = useState("lang");
  const [busy, setBusy] = useState(false);
  const pending = apps.find((a) => a.status === "pending");
  const last = apps[0];

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) ?? "").trim();
    const price = Number(g("price"));
    if (!g("name_ka") || !g("name_en") || !g("headline") || g("bio").length < 50) return toast(tr("შეავსე ყველა ველი (ბიო მინ. 50 სიმბოლო).", "Fill in every field (bio at least 50 characters)."));
    if (!(price >= 10 && price <= 500)) return toast(tr("ფასი 10–500 ₾.", "Price must be 10–500 ₾."));
    setBusy(true);
    const { error } = await supabase.from("tutor_applications").insert({
      user_id: uid, name_ka: g("name_ka").slice(0, 80), name_en: g("name_en").slice(0, 80), category: cat as "lang",
      headline: g("headline").slice(0, 140), bio: g("bio").slice(0, 2000), credential: g("credential").slice(0, 200),
      languages: g("languages").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 6), price_gel: price,
    });
    setBusy(false);
    if (error) return toast(tr("ვერ გაიგზავნა. სცადე თავიდან.", "Couldn’t send. Please try again."));
    toast(tr("განაცხადი გაიგზავნა!", "Application sent!"));
    qc.invalidateQueries({ queryKey: ["teach"] });
  };

  if (pending) return (
    <div className="empty">
      <b><L ka="განაცხადი განხილვაშია" en="Your application is under review" /></b>
      <p><L ka="როგორც კი გადავხედავთ, აქ გამოჩნდება შენი მასწავლებლის პანელი." en="Once we review it, your tutor dashboard will appear here." /></p>
    </div>
  );
  return (
    <>
      <h1 style={{ marginBottom: 8 }}><L ka={<>ასწავლე <em>გზაზე</em></>} en={<>Teach on <em>Gza</em></>} /></h1>
      <p style={{ marginBottom: 24 }}><L ka="შეავსე განაცხადი. საკომისიო 15%, დანარჩენი შენია." en="Fill in the application. Gza keeps 15%, the rest is yours." /></p>
      {last?.status === "rejected" && (
        <p className="hold" style={{ marginBottom: 16 }}>
          <L ka="წინა განაცხადი არ დამტკიცდა." en="Your previous application wasn’t approved." />{last.admin_note ? ` ${last.admin_note}` : ""}
        </p>
      )}
      <form onSubmit={submit} style={{ display: "grid", gap: 14 }}>
        <Field label={<L ka="სახელი ქართულად" en="Name in Georgian" />}><input name="name_ka" maxLength={80} /></Field>
        <Field label={<L ka="სახელი ლათინურად" en="Name in English" />}><input name="name_en" maxLength={80} /></Field>
        <div style={{ display: "grid", gap: 6 }}>
          <span className="fld__l"><L ka="მიმართულება" en="Area" /></span>
          <div className="chips">
            {CATS.map(([k, ka, en]) => (
              <button key={k} type="button" className="chip" aria-pressed={cat === k} onClick={() => setCat(k)}>{tr(ka, en)}</button>
            ))}
          </div>
        </div>
        <Field label={<L ka="მოკლე სათაური" en="Headline" />}><input name="headline" maxLength={140} placeholder={tr("მაგ. IELTS 7.5+ ორ თვეში", "e.g. IELTS 7.5+ in two months")} /></Field>
        <Field label={<L ka="შენ შესახებ" en="About you" />}><textarea name="bio" rows={5} maxLength={2000} /></Field>
        <Field label={<L ka="კვალიფიკაცია" en="Credentials" />}><input name="credential" maxLength={200} /></Field>
        <Field label={<L ka="ენები (მძიმით)" en="Languages (comma-separated)" />}><input name="languages" placeholder="ka, en" maxLength={100} /></Field>
        <Field label={<L ka="ფასი 50 წუთზე (₾)" en="Price per 50 min (₾)" />}><input name="price" type="number" min={10} max={500} defaultValue={40} /></Field>
        <button className="btn btn--brand" type="submit" disabled={busy} style={{ justifySelf: "start" }}><L ka="გაგზავნა" en="Send application" /></button>
      </form>
    </>
  );
}

type Tutor = { id: string; slug: string; headline_en: string; bio_en: string; price_gel: number; status: string; rating_avg: number; rating_count: number };

function TutorDash({ tutor }: { tutor: Tutor }) {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const qc = useQueryClient();
  const [tab, setTab] = useState<"lessons" | "hours" | "profile" | "reviews" | "money" | "packages">("lessons");
  const data = useQuery({
    queryKey: ["tutor-dash", tutor.id],
    queryFn: async () => {
      const [b, p, r, a] = await Promise.all([
        supabase.from("bookings").select("*").eq("tutor_id", tutor.id).in("status", ["confirmed", "completed", "disputed", "cancelled"]).order("starts_at"),
        supabase.from("payments").select("*").order("created_at", { ascending: false }),
        supabase.from("reviews").select("*").eq("tutor_id", tutor.id).order("created_at", { ascending: false }),
        supabase.from("availability_rules").select("*").eq("tutor_id", tutor.id),
      ]);
      return { bookings: b.data ?? [], payments: p.data ?? [], reviews: r.data ?? [], rules: a.data ?? [] };
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["tutor-dash"] });
  const now = Date.now();
  const d = data.data;
  const upcoming = (d?.bookings ?? []).filter((b) => b.status === "confirmed" && Date.parse(b.ends_at) > now);
  const earned = (d?.payments ?? []).filter((p) => p.status === "released").reduce((s, p) => s + Number(p.tutor_payout_gel), 0);
  const held = (d?.payments ?? []).filter((p) => p.status === "held").reduce((s, p) => s + Number(p.tutor_payout_gel), 0);

  return (
    <>
      <h1 style={{ marginBottom: 8 }}><L ka={<>მასწავლებლის <em>პანელი</em></>} en={<>Tutor <em>dashboard</em></>} /></h1>
      <p style={{ marginBottom: 16 }}>
        <Link to="/tutors/$slug" params={{ slug: tutor.slug }} className="lnk"><L ka="საჯარო პროფილი" en="Public profile" /></Link>
        {" · "}★ {Number(tutor.rating_avg).toFixed(1)} ({tutor.rating_count})
        {tutor.status === "paused" && <> · <b><L ka="დაპაუზებულია" en="Paused" /></b></>}
      </p>
      <div className="lesson" style={{ marginBottom: 20, background: "var(--brand-soft)" }}>
        <div><b><L ka="გზა სტუდია" en="Gza Studio" /></b><div style={{ fontSize: "var(--t-sm)" }}><L ka="დღის გეგმა, კალენდარი, მოსწავლეები და შეტყობინებები ერთ ადგილას." en="Today, calendar, students and messages in one place." /></div></div>
        <Link className="btn btn--brand btn--sm" to="/studio"><L ka="სტუდიის გახსნა" en="Open Studio" /></Link>
      </div>
      <div className="chips" role="tablist" style={{ marginBottom: 24 }}>
        {([["lessons", "გაკვეთილები", "Lessons"], ["hours", "საათები", "Hours"], ["profile", "პროფილი", "Profile"], ["reviews", "შეფასებები", "Reviews"], ["packages", "პაკეტები", "Packages"], ["money", "შემოსავალი", "Earnings"]] as const).map(([k, ka, en]) => (
          <button key={k} role="tab" type="button" className="chip" aria-selected={tab === k} aria-pressed={tab === k} onClick={() => setTab(k)}>{tr(ka, en)}</button>
        ))}
      </div>
      {!d ? <div className="skel" style={{ minHeight: 200 }} /> : tab === "lessons" ? (
        upcoming.length ? upcoming.map((b) => (
          <div className="lesson" key={b.id}>
            <div style={{ minWidth: 0 }}>
              <b>{fmtWhen(b.starts_at, lang)}</b> {b.is_trial && <span className="rv__tag"><L ka="საცდელი" en="Trial" /></span>}
              {b.goal && <div style={{ fontSize: "var(--t-sm)", color: "var(--muted)" }}>{b.goal}</div>}
            </div>
            <div className="lesson__act">
              <Link className="btn btn--sm" to="/lesson/$id" params={{ id: b.id }}><L ka="შესვლა" en="Join" /></Link>
              <button className="btn btn--ghost btn--sm" type="button" onClick={async () => {
                if (!confirm(tr("გავაუქმოთ? მოსწავლეს სრულად დაუბრუნდება.", "Cancel? The student gets a full refund."))) return;
                const { error } = await supabase.rpc("cancel_booking", { _booking: b.id, _reason: "tutor" });
                if (error) return toast(rpcError(error, lang));
                toast(tr("გაუქმდა", "Cancelled")); refresh();
              }}><L ka="გაუქმება" en="Cancel" /></button>
            </div>
          </div>
        )) : <div className="empty"><b><L ka="მომავალი გაკვეთილები ჯერ არ არის" en="No upcoming lessons yet" /></b></div>
      ) : tab === "packages" ? (
        <PackagesSettings tutor={tutor} />
      ) : tab === "hours" ? (
        <Hours rules={d.rules} onSaved={refresh} />
      ) : tab === "profile" ? (
        <form style={{ display: "grid", gap: 14 }} onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const { error } = await supabase.rpc("update_my_tutor", {
            _headline: String(f.get("headline")), _bio: String(f.get("bio")), _price: Number(f.get("price")), _status: f.get("paused") ? "paused" : "live",
          });
          if (error) return toast(tr("ვერ შეინახა. ფასი 10–500 ₾.", "Couldn’t save. Price must be 10–500 ₾."));
          toast(tr("შენახულია", "Saved")); qc.invalidateQueries({ queryKey: ["teach"] }); qc.invalidateQueries({ queryKey: ["tutors"] });
        }}>
          <Field label={<L ka="სათაური" en="Headline" />}><input name="headline" defaultValue={tutor.headline_en} maxLength={140} /></Field>
          <Field label={<L ka="შენ შესახებ" en="About you" />}><textarea name="bio" rows={6} defaultValue={tutor.bio_en} maxLength={2000} /></Field>
          <Field label={<L ka="ფასი (₾)" en="Price (₾)" />}><input name="price" type="number" min={10} max={500} defaultValue={tutor.price_gel} /></Field>
          <label className="check"><input type="checkbox" name="paused" defaultChecked={tutor.status === "paused"} /> <L ka="დროებით დამალე პროფილი" en="Pause my profile (hide from search)" /></label>
          <button className="btn btn--brand" type="submit" style={{ justifySelf: "start" }}><L ka="შენახვა" en="Save" /></button>
        </form>
      ) : tab === "reviews" ? (
        d.reviews.length ? d.reviews.map((r) => (
          <div className="lesson" key={r.id} style={{ display: "block" }}>
            <b>{"★".repeat(r.rating)}</b> · {tr(r.author_ka, r.author_en)}
            <p>{tr(r.body_ka ?? "", r.body_en ?? "")}</p>
            {r.tutor_reply_en ? <p style={{ color: "var(--muted)" }}><L ka="შენი პასუხი:" en="Your reply:" /> {r.tutor_reply_en}</p> : (
              <button className="btn btn--ghost btn--sm" type="button" onClick={async () => {
                const t = prompt(tr("შენი პასუხი", "Your reply"));
                if (!t) return;
                const { error } = await supabase.rpc("reply_to_review", { _review: r.id, _reply: t.slice(0, 1000) });
                if (error) return toast(rpcError(error, lang));
                refresh();
              }}><L ka="პასუხი" en="Reply" /></button>
            )}
          </div>
        )) : <div className="empty"><b><L ka="შეფასებები ჯერ არ არის" en="No reviews yet" /></b></div>
      ) : (
        <div style={{ display: "grid", gap: 12 }}>
          <div className="lesson"><b><L ka="გადმოგერიცხა" en="Paid out" /></b><span>{earned.toFixed(2)} ₾</span></div>
          <div className="lesson"><b><L ka="ინახება (24სთ შემდეგ)" en="Held (released 24 h after lesson)" /></b><span>{held.toFixed(2)} ₾</span></div>
          {(() => {
            const pk = (d.payments ?? []).filter((p) => p.package_purchase_id && d.bookings.some((b) => b.id === p.booking_id));
            if (!pk.length) return null;
            const disc = pk.reduce((s, p) => s + (tutor.price_gel * 100 - (p.amount_tetri ?? 0)), 0) / 100;
            return (
              <div style={{ display: "grid", gap: 8 }}>
                <b><L ka="პაკეტის გაკვეთილები" en="Package lessons" /></b>
                {pk.map((p) => {
                  const b = d.bookings.find((x) => x.id === p.booking_id)!;
                  return (
                    <div className="lesson" key={p.id}>
                      <span><span className="rv__tag"><L ka="პაკეტი" en="Package" /></span> {fmtWhen(b.starts_at, lang)}</span>
                      <span className="num">{((p.amount_tetri ?? 0) / 100).toFixed(2)} ₾ <small style={{ color: "var(--muted)" }}>(<L ka="ერთჯერადი" en="single" /> {tutor.price_gel} ₾) · <L ka="შენ" en="you" /> {Number(p.tutor_payout_gel).toFixed(2)} ₾</small></span>
                    </div>
                  );
                })}
                <small><L ka={`პაკეტის ფასდაკლება: −${disc.toFixed(2)} ₾, შენ მიერ დაფარული`} en={`Package discount: −${disc.toFixed(2)} ₾ paid by you`} /></small>
              </div>
            );
          })()}
          <p style={{ fontSize: "var(--t-sm)", color: "var(--muted)" }}><L ka="ეს სატესტო გადახდებია — რეალური გადარიცხვები ბანკთან დაკავშირების შემდეგ." en="These are test payments — real payouts start once a bank is connected." /></p>
        </div>
      )}
    </>
  );
}

export function PackagesSettings({ tutor }: { tutor: Tutor }) {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const qc = useQueryClient();
  const tiq = useQuery(tiersQuery());
  const oq = useQuery({
    queryKey: ["my-offers", tutor.id],
    queryFn: async () => {
      const [{ data: o }, { data: t }] = await Promise.all([
        supabase.from("tutor_package_offers").select("*").eq("tutor_id", tutor.id),
        supabase.from("tutors").select("max_package_students, packages_paused, price_gel").eq("id", tutor.id).single(),
      ]);
      return { offers: o ?? [], t };
    },
  });
  const [st, setSt] = useState<Record<string, { on: boolean; d: number }>>({});
  const [max, setMax] = useState("");
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (!oq.data || !tiq.data) return;
    const m: Record<string, { on: boolean; d: number }> = {};
    tiq.data.forEach((t) => {
      const o = oq.data.offers.find((x) => x.tier === t.tier);
      m[t.tier] = { on: !!o?.enabled, d: o?.discount_pct ?? t.default_discount };
    });
    setSt(m);
    setMax(oq.data.t?.max_package_students ? String(oq.data.t.max_package_students) : "");
    setPaused(!!oq.data.t?.packages_paused);
  }, [oq.data, tiq.data]);
  if (!tiq.data || !oq.data) return <div className="skel" style={{ minHeight: 200 }} />;
  const price = oq.data.t?.price_gel ?? 0;
  return (
    <form style={{ display: "grid", gap: 14, maxWidth: 560 }} onSubmit={async (e) => {
      e.preventDefault();
      const { error } = await supabase.rpc("set_my_package_offers", {
        _offers: tiq.data.map((t) => ({ tier: t.tier, enabled: st[t.tier]?.on ?? false, discount: st[t.tier]?.d ?? 0 })),
        _max: max ? Number(max) : null as unknown as number,
        _paused: paused,
      });
      if (error) return toast(rpcError(error, lang));
      toast(tr("შენახულია", "Saved"));
      qc.invalidateQueries({ queryKey: ["my-offers"] });
      qc.invalidateQueries({ queryKey: ["package-offers"] });
      qc.invalidateQueries({ queryKey: ["tutors"] });
    }}>
      <p><L ka="სტუდენტები წინასწარ იხდიან რამდენიმე გაკვეთილს. ფასდაკლებას შენ ფარავ; საკომისიო 15% ითვლება თითო გაკვეთილზე." en="Students prepay a block of lessons. You fund the discount; the 15% commission is taken per lesson." /></p>
      {tiq.data.map((t) => {
        const v = st[t.tier] ?? { on: false, d: t.default_discount };
        const q = quote(price, t.lessons, v.d);
        return (
          <div key={t.tier} className="pkrow">
            <label className="check" style={{ minWidth: 160 }}>
              <input type="checkbox" checked={v.on} onChange={(e) => setSt({ ...st, [t.tier]: { ...v, on: e.target.checked } })} />
              <span><b>{tierName(t.tier, lang)}</b> · {t.lessons}</span>
            </label>
            <label className="fld" style={{ width: 110 }}>
              <span className="fld__l"><L ka="ფასდაკლება %" en="Discount %" /></span>
              <input type="number" min={t.min_discount} max={t.max_discount} value={v.d} onChange={(e) => setSt({ ...st, [t.tier]: { ...v, d: Math.max(t.min_discount, Math.min(t.max_discount, Number(e.target.value) || 0)) } })} />
            </label>
            <small className="num">{tetri2(q.perLesson)} ₾ / <L ka="გაკვ." en="lesson" /> · <L ka="სულ" en="total" /> {tetri2(q.total)} ₾</small>
          </div>
        );
      })}
      <label className="fld" style={{ maxWidth: 260 }}>
        <span className="fld__l"><L ka="მაქს. აქტიური პაკეტის სტუდენტი (ცარიელი = ულიმიტო)" en="Max active package students (blank = unlimited)" /></span>
        <input type="number" min={1} max={500} value={max} onChange={(e) => setMax(e.target.value)} />
      </label>
      <label className="check">
        <input type="checkbox" checked={paused} onChange={(e) => setPaused(e.target.checked)} />
        <span><L ka="ახალი პაკეტების შეჩერება" en="Pause new packages" /></span>
      </label>
      <button className="btn btn--brand" type="submit" style={{ justifySelf: "start" }}><L ka="შენახვა" en="Save" /></button>
    </form>
  );
}

type Rule = { weekday: number; start_time: string; end_time: string };

function Hours({ rules, onSaved }: { rules: Rule[]; onSaved: () => void }) {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const [rows, setRows] = useState(() => rules.map((r) => ({ weekday: r.weekday, start: r.start_time.slice(0, 5), end: r.end_time.slice(0, 5) })));
  useEffect(() => setRows(rules.map((r) => ({ weekday: r.weekday, start: r.start_time.slice(0, 5), end: r.end_time.slice(0, 5) }))), [rules]);
  const save = async () => {
    if (rows.some((r) => r.start >= r.end)) return toast(tr("დასრულება დაწყების შემდეგ უნდა იყოს.", "End must be after start."));
    const { error } = await supabase.rpc("set_my_availability", { _rules: rows });
    if (error) return toast(tr("ვერ შეინახა", "Couldn’t save"));
    toast(tr("საათები შენახულია", "Hours saved")); onSaved();
  };
  return (
    <div style={{ display: "grid", gap: 10 }}>
      <p style={{ color: "var(--muted)" }}><L ka="თბილისის დროით. გაკვეთილები 50 წუთიანია, ყოველ 30 წუთში." en="Tbilisi time. Lessons are 50 minutes, starting every 30 minutes." /></p>
      {rows.map((r, i) => (
        <div key={i} style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <select value={r.weekday} onChange={(e) => setRows(rows.map((x, j) => j === i ? { ...x, weekday: Number(e.target.value) } : x))}>
            {DAYS.map(([ka, en], k) => <option key={k} value={k}>{tr(ka, en)}</option>)}
          </select>
          <input type="time" step={1800} value={r.start} onChange={(e) => setRows(rows.map((x, j) => j === i ? { ...x, start: e.target.value } : x))} />
          –
          <input type="time" step={1800} value={r.end} onChange={(e) => setRows(rows.map((x, j) => j === i ? { ...x, end: e.target.value } : x))} />
          <button className="btn btn--ghost btn--sm" type="button" onClick={() => setRows(rows.filter((_, j) => j !== i))} aria-label={tr("წაშლა", "Remove")}>×</button>
        </div>
      ))}
      <div style={{ display: "flex", gap: 8 }}>
        <button className="btn btn--ghost btn--sm" type="button" onClick={() => setRows([...rows, { weekday: 1, start: "18:00", end: "21:00" }])}><L ka="+ დამატება" en="+ Add hours" /></button>
        <button className="btn btn--brand btn--sm" type="button" onClick={save}><L ka="შენახვა" en="Save" /></button>
      </div>
    </div>
  );
}
