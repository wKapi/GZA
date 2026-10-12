import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { av } from "@/gza/avatar";
import { supabase } from "@/integrations/supabase/client";
import { L, Seal, Shell, useLang, useSession } from "@/lib/gza";
import { fmtMin, rulesQuery, tutorsQuery } from "@/lib/tutors";
import { fmtWhen, rpcError } from "@/lib/booking";
import { fmtDate, tetri, tetri2, offersFor, offersQuery, tierName, tiersQuery } from "@/lib/packages";
import { Dots, PackageOptions, Ring } from "@/components/Packages";

export const Route = createFileRoute("/checkout/$slug")({
  validateSearch: (s: Record<string, unknown>): { tier?: string | undefined } =>
    typeof s["tier"] === "string" ? { tier: s["tier"].slice(0, 20) } : {},
  head: () => ({
    meta: [
      { title: "Buy a lesson package · Gza" },
      { name: "description", content: "Prepay 4, 8 or 12 lessons with one tutor and pay less per lesson. The tutor is paid lesson by lesson." },
      { property: "og:title", content: "Buy a lesson package · Gza" },
      { property: "og:description", content: "Prepay a block of lessons and pay less for each." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Checkout,
});

const STEPS: [string, string][] = [["პაკეტი", "Package"], ["დეტალები", "Details"], ["გადახდა", "Pay"], ["განრიგი", "Schedule"]];
const WD: [string, string][] = [["კვ", "Sun"], ["ორშ", "Mon"], ["სამ", "Tue"], ["ოთხ", "Wed"], ["ხუთ", "Thu"], ["პარ", "Fri"], ["შაბ", "Sat"]];

function Checkout() {
  const { slug } = Route.useParams();
  const search = Route.useSearch();
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const { user, ready } = useSession();
  const qc = useQueryClient();
  const tq = useQuery(tutorsQuery());
  const oq = useQuery(offersQuery());
  const tiq = useQuery(tiersQuery());
  const rq = useQuery(rulesQuery());
  const t = tq.data?.find((x) => x.slug === slug);
  const offers = t ? offersFor(t, oq.data ?? [], tiq.data ?? []) : [];
  const [tierSel, setTier] = useState(search.tier ?? "monthly");
  const sel = offers.find((o) => o.tier.tier === tierSel) ?? offers[offers.length - 1];
  const [step, setStep] = useState(0);
  const [goal, setGoal] = useState("");
  const [agree, setAgree] = useState(false);
  const [skip, setSkip] = useState(false);
  const [pattern, setPattern] = useState<string[]>([]);
  const [card, setCard] = useState({ num: "4242 4242 4242 4242", exp: "12/30", cvc: "123" });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pkgId, setPkgId] = useState<string | null>(null);
  const [rows, setRows] = useState<{ starts_at: string; booking_id: string | null }[]>([]);

  const choices = useMemo(() => {
    if (!t) return [];
    const out: { v: string; ka: string; en: string }[] = [];
    (rq.data ?? []).filter((r) => r.tutor_id === t.id).sort((a, b) => a.weekday - b.weekday || a.start_time.localeCompare(b.start_time)).forEach((r) => {
      const [sh, sm] = r.start_time.split(":").map(Number);
      const [eh, em] = r.end_time.split(":").map(Number);
      for (let m = sh! * 60 + sm!; m + 50 <= eh! * 60 + em!; m += 30)
        out.push({ v: `${r.weekday}:${m}`, ka: `${WD[r.weekday]![0]} ${fmtMin(m)}`, en: `${WD[r.weekday]![1]} ${fmtMin(m)}` });
    });
    return out;
  }, [t, rq.data]);

  if (tq.isLoading || !ready || oq.isLoading || tiq.isLoading) return <Shell><div className="wrap"><div className="skel" style={{ minHeight: 300 }} /></div></Shell>;
  if (!t || !sel)
    return (
      <Shell>
        <div className="wrap center">
          <h1><L ka="ეს პაკეტი ხელმისაწვდომი არ არის" en="This package isn’t available" /></h1>
          <Link className="btn btn--brand" to="/tutors" search={{ pkg: true }}><L ka="მასწავლებლები პაკეტებით" en="Tutors with packages" /></Link>
        </div>
      </Shell>
    );

  const name = tr(t.name_ka, t.name_en);
  const useBy = new Date(Date.now() + sel.tier.validity_days * 86_400_000).toISOString();
  const perWeek = sel.tier.per_week;
  const pat = Array.from({ length: perWeek }, (_, i) => pattern[i] ?? "");
  const next = `/checkout/${slug}?tier=${sel.tier.tier}`;

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (card.num.replace(/\s/g, "").length < 12) return setErr(tr("ბარათის ნომერი არასწორია.", "Card number looks wrong."));
    setBusy(true);
    const { data, error } = await supabase.rpc("buy_package_test", goal.trim() ? { _tutor: t!.id, _tier: sel!.tier.tier, _goal: goal.trim() } : { _tutor: t!.id, _tier: sel!.tier.tier });
    if (error || !data) { setBusy(false); return setErr(rpcError(error, lang)); }
    setPkgId(data);
    const chosen = [...new Set(pat.filter(Boolean))];
    if (!skip && chosen.length) {
      const { data: r } = await supabase.rpc("schedule_package_pattern", {
        _pkg: data,
        _pattern: chosen.map((v) => { const [w, m] = v.split(":").map(Number); return { weekday: w, minute: m }; }),
      });
      setRows(r ?? []);
    }
    setBusy(false);
    qc.invalidateQueries({ queryKey: ["my-packages"] });
    qc.invalidateQueries({ queryKey: ["busy", t!.id] });
    setStep(3);
  }

  const booked = rows.filter((r) => r.booking_id).length;

  return (
    <Shell>
      <div className="wrap" style={{ maxWidth: 760 }}>
        <ol className="stepper" aria-label={tr("ნაბიჯები", "Steps")}>
          {STEPS.map((s, i) => (
            <li key={i} aria-current={i === step ? "step" : undefined} data-done={i < step}>
              <span className="num">{i + 1}</span> {tr(s[0], s[1])}
            </li>
          ))}
        </ol>
        <div className="auth__card">
          <div className="sum">
            <span className="sum__ph" dangerouslySetInnerHTML={{ __html: av(t.avatar_key ?? "student") }} />
            <div>
              <b style={{ display: "flex", gap: 6, alignItems: "center" }}>{name} {t.is_verified && <Seal />}</b>
              <div style={{ color: "var(--muted)", fontSize: "var(--t-sm)" }}>
                {tierName(sel.tier.tier, lang)} · <L ka={`${sel.tier.lessons} გაკვეთილი · ${tetri2(sel.q.perLesson)} ₾ თითო`} en={`${sel.tier.lessons} lessons · ${tetri2(sel.q.perLesson)} ₾ each`} />
              </div>
              <div style={{ marginTop: 6, fontSize: "var(--t-sm)" }}><L ka={`გამოიყენე ${fmtDate(useBy, "ka")}-მდე`} en={`Use by ${fmtDate(useBy, "en")}`} /></div>
            </div>
            <div className="sum__p num">{tetri2(sel.q.total)} ₾</div>
          </div>

          {!user ? (
            <>
              <h1 style={{ fontSize: "var(--t-lg)" }}><L ka="პაკეტის საყიდლად შედი ანგარიშზე" en="Log in to buy this package" /></h1>
              <Link className="btn btn--brand btn--lg auth__wide" to="/login" search={{ next }}><L ka="შესვლა" en="Log in" /></Link>
              <Link className="btn btn--ghost auth__wide" to="/signup"><L ka="ანგარიშის შექმნა" en="Create an account" /></Link>
            </>
          ) : step === 0 ? (
            <>
              <h1 style={{ fontSize: "var(--t-lg)" }}><L ka="აირჩიე პაკეტი" en="Choose your package" /></h1>
              <PackageOptions single={t.price_gel} offers={offers} value={sel.tier.tier} onChange={setTier} />
              <p style={{ fontSize: "var(--t-sm)" }}>
                <L ka={`დაზოგავ ${tetri(sel.q.savings)} ₾. ფასი ფიქსირდება ყიდვისას.`} en={`You save ${tetri(sel.q.savings)} ₾. The price is locked when you buy.`} />
              </p>
              <button className="btn btn--brand btn--lg auth__wide" type="button" onClick={() => setStep(1)}><L ka="გაგრძელება" en="Continue" /></button>
            </>
          ) : step === 1 ? (
            <>
              <label className="fld">
                <span className="fld__l"><L ka="შენი მიზანი (არასავალდებულო)" en="Your goal (optional)" /></span>
                <textarea className="inp" style={{ height: 90, paddingTop: 12 }} maxLength={500} value={goal} onChange={(e) => setGoal(e.target.value)} />
              </label>
              <div className="pattern">
                <b><L ka={`სასურველი კვირის განრიგი (კვირაში ${perWeek})`} en={`Preferred weekly times (${perWeek} a week)`} /></b>
                {!skip && pat.map((v, i) => (
                  <select key={i} value={v} aria-label={tr(`დრო ${i + 1}`, `Time ${i + 1}`)} onChange={(e) => { const n = [...pat]; n[i] = e.target.value; setPattern(n); }}>
                    <option value="">{tr("აირჩიე დღე და დრო", "Pick a day and time")}</option>
                    {choices.map((c) => <option key={c.v} value={c.v}>{tr(c.ka, c.en)}</option>)}
                  </select>
                ))}
                <label className="check">
                  <input type="checkbox" checked={skip} onChange={(e) => setSkip(e.target.checked)} />
                  <span><L ka="დავჯავშნი თანდათან" en="I’ll book as I go" /></span>
                </label>
                {!skip && <small style={{ color: "var(--muted)" }}><L ka="თუ რომელიმე კვირა არ ერგება, ახალ დროს მერე აირჩევ." en="Some weeks may not fit. You can pick a new time for those afterwards." /></small>}
              </div>
              <label className="check">
                <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                <span>
                  <L ka="წავიკითხე პაკეტის წესები" en="I’ve read the package policy" />
                </span>
              </label>
              <details style={{ fontSize: "var(--t-sm)" }}>
                <summary style={{ cursor: "pointer" }}><L ka="პაკეტის წესები" en="Package policy" /></summary>
                <ul className="ticks">
                  <li><L ka="გაუქმება 12 სთ-ით ადრე: გაკვეთილი ბრუნდება ბალანსზე." en="Cancel 12 h or more before: the lesson goes back to your balance." /></li>
                  <li><L ka="გვიანი გაუქმება: გაკვეთილი იხარჯება. პირველ ჯერს გპატიობთ." en="Late cancellation: the lesson is used. We forgive the first one." /></li>
                  <li><L ka="მასწავლებელი თუ გააუქმებს, გაკვეთილი ბრუნდება და ვადა 7 დღით გრძელდება." en="If the tutor cancels, the lesson comes back and you get 7 more days." /></li>
                  <li><L ka="გამოუყენებელი გაკვეთილები ვადის ბოლოს (23:59, თბილისი) იწურება. ერთხელ შეგიძლია 14 დღით გაგრძელება." en="Unused lessons expire at 23:59 Tbilisi time on the last day. You can extend once by 14 days." /></li>
                  <li><L ka="პირველი გაკვეთილის შემდეგ თუ არ მოგეწონა, დანარჩენს დაგიბრუნებთ." en="Not a fit after the first lesson? We refund the rest." /></li>
                </ul>
              </details>
              {err && <p className="form-err" role="alert">{err}</p>}
              <button className="btn btn--brand btn--lg auth__wide" type="button" disabled={!agree} onClick={() => setStep(2)}><L ka="გადახდაზე გადასვლა" en="Continue to payment" /></button>
              <button className="btn btn--ghost auth__wide" type="button" onClick={() => setStep(0)}><L ka="უკან" en="Back" /></button>
            </>
          ) : step === 2 ? (
            <form onSubmit={pay} style={{ display: "grid", gap: 14 }}>
              <div className="testpay"><L ka="სატესტო გადახდა: ნამდვილი თანხა არ ჩამოიჭრება." en="Test payment: no real money is charged." /></div>
              <table className="sched"><tbody>
                <tr><td><L ka={`${sel.tier.lessons} × ${t.price_gel} ₾`} en={`${sel.tier.lessons} × ${t.price_gel} ₾`} /></td><td className="num">{tetri2(sel.q.full)} ₾</td></tr>
                <tr><td><L ka={`პაკეტის ფასდაკლება (${sel.discount}%)`} en={`Package discount (${sel.discount}%)`} /></td><td className="num">−{tetri2(sel.q.savings)} ₾</td></tr>
                <tr><td><L ka="ერთი გაკვეთილი" en="Per lesson" /></td><td className="num">{tetri2(sel.q.perLesson)} ₾</td></tr>
                <tr><th><L ka="სულ" en="Total" /></th><th className="num">{tetri2(sel.q.total)} ₾</th></tr>
              </tbody></table>
              <label className="fld"><span className="fld__l"><L ka="ბარათის ნომერი" en="Card number" /></span>
                <input inputMode="numeric" value={card.num} onChange={(e) => setCard({ ...card, num: e.target.value })} maxLength={23} /></label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <label className="fld"><span className="fld__l"><L ka="ვადა" en="Expiry" /></span>
                  <input value={card.exp} onChange={(e) => setCard({ ...card, exp: e.target.value })} maxLength={5} /></label>
                <label className="fld"><span className="fld__l">CVC</span>
                  <input inputMode="numeric" value={card.cvc} onChange={(e) => setCard({ ...card, cvc: e.target.value })} maxLength={4} /></label>
              </div>
              <p style={{ fontSize: "var(--t-sm)" }}>
                <L ka={`ახლა ჩამოგეჭრება ${tetri2(sel.q.total)} ₾. ${t.name_ka.split(" ")[0]} თანხას იღებს გაკვეთილ-გაკვეთილ, თითოეულიდან 24 საათში.`}
                  en={`You’re charged ${tetri2(sel.q.total)} ₾ now. ${t.name_en.split(" ")[0]} is paid lesson by lesson, 24 hours after each lesson.`} />
              </p>
              {err && <p className="form-err" role="alert">{err}</p>}
              <button className="btn btn--brand btn--lg auth__wide" type="submit" disabled={busy}>
                <L ka={`გადახდა ${tetri2(sel.q.total)} ₾`} en={`Pay ${tetri2(sel.q.total)} ₾`} />
              </button>
              <button className="btn btn--ghost auth__wide" type="button" onClick={() => setStep(1)}><L ka="უკან" en="Back" /></button>
            </form>
          ) : (
            <div style={{ display: "grid", gap: 14 }}>
              <div className="center">
                <Dots n={sel.tier.lessons} lit={1} />
                <h1 style={{ fontSize: "var(--t-xl)" }}>
                  <L ka={`შენი „${tierName(sel.tier.tier, "ka")}“ პაკეტი ${t.name_ka.split(" ")[0]}სთან მზადაა.`} en={`Your ${tierName(sel.tier.tier, "en")} package with ${t.name_en.split(" ")[0]} is ready.`} />
                </h1>
              </div>
              {rows.length > 0 && (
                <>
                  <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                    <Ring total={sel.tier.lessons} done={0} scheduled={booked} />
                    <span><L ka={`${booked} / ${sel.tier.lessons} დაგეგმილია`} en={`${booked} of ${sel.tier.lessons} scheduled`} /></span>
                  </div>
                  <table className="sched">
                    <thead><tr><th>#</th><th><L ka="დრო" en="When" /></th><th><L ka="სტატუსი" en="Status" /></th></tr></thead>
                    <tbody>
                      {rows.map((r, i) => (
                        <tr key={i}>
                          <td>{i + 1}</td>
                          <td>{fmtWhen(r.starts_at, lang)}</td>
                          <td>{r.booking_id ? <L ka="დაჯავშნილია" en="Booked" /> : <span className="warn7"><L ka="საჭიროა ახალი დრო" en="Needs a new time" /></span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
              {pkgId && <Link className="btn btn--brand btn--lg auth__wide" to="/package/$id" params={{ id: pkgId }}><L ka="ჩემი პაკეტი" en="Go to my package" /></Link>}
            </div>
          )}
        </div>
      </div>
    </Shell>
  );
}
