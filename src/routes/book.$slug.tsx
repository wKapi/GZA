import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { av } from "@/gza/avatar";
import { supabase } from "@/integrations/supabase/client";
import { L, Seal, Shell, useLang, useSession } from "@/lib/gza";
import { tutorsQuery } from "@/lib/tutors";
import { fmtWhen, rpcError } from "@/lib/booking";

export const Route = createFileRoute("/book/$slug")({
  validateSearch: (s: Record<string, unknown>): { slot?: string | undefined } =>
    typeof s["slot"] === "string" && !isNaN(Date.parse(s["slot"])) ? { slot: s["slot"] } : {},
  head: () => ({
    meta: [
      { title: "Book a trial lesson · Gza" },
      { name: "description", content: "Confirm your time, add your goal and pay. The tutor is paid only after the lesson." },
      { property: "og:title", content: "Book a trial lesson · Gza" },
      { property: "og:description", content: "Confirm your time and pay. The tutor is paid only after the lesson." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Book,
});

const STEPS: [string, string][] = [["დრო", "Time"], ["დეტალები", "Details"], ["გადახდა", "Pay"], ["მზადაა", "Done"]];

function Book() {
  const { slug } = Route.useParams();
  const { slot } = Route.useSearch();
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const { user, ready } = useSession();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const tq = useQuery(tutorsQuery());
  const t = tq.data?.find((x) => x.slug === slug);
  const [step, setStep] = useState(1);
  const [goal, setGoal] = useState("");
  const [bookingId, setBookingId] = useState<string | null>(null);
  const [price, setPrice] = useState<number | null>(null);
  const [holdUntil, setHoldUntil] = useState<number>(0);
  const [left, setLeft] = useState(600);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [card, setCard] = useState({ num: "4242 4242 4242 4242", exp: "12/30", cvc: "123" });

  useEffect(() => {
    if (!holdUntil || step !== 2) return;
    const iv = setInterval(() => {
      const l = Math.max(0, Math.round((holdUntil - Date.now()) / 1000));
      setLeft(l);
      if (!l) {
        clearInterval(iv);
        setErr(rpcError("hold_expired", lang));
      }
    }, 1000);
    return () => clearInterval(iv);
  }, [holdUntil, step, lang]);

  if (tq.isLoading || !ready) return <Shell><div className="wrap"><div className="skel" style={{ minHeight: 300 }} /></div></Shell>;
  if (!t || !slot)
    return (
      <Shell>
        <div className="wrap center">
          <h1><L ka="ჯერ აირჩიე დრო" en="Pick a time first" /></h1>
          <Link className="btn btn--brand" to="/tutors"><L ka="მასწავლებლები" en="See tutors" /></Link>
        </div>
      </Shell>
    );

  const next = `/book/${slug}?slot=${encodeURIComponent(slot)}`;
  const name = tr(t.name_ka, t.name_en);

  async function hold() {
    setErr(null);
    setBusy(true);
    const { data, error } = await supabase.rpc("book_slot", goal.trim() ? { _tutor: t!.id, _starts: slot!, _goal: goal.trim() } : { _tutor: t!.id, _starts: slot! });
    if (error || !data) {
      setBusy(false);
      return setErr(rpcError(error, lang));
    }
    const { data: b } = await supabase.from("bookings").select("price_gel, hold_expires_at").eq("id", data).single();
    setBusy(false);
    setBookingId(data);
    setPrice(b?.price_gel ?? t!.price_gel);
    setHoldUntil(b?.hold_expires_at ? Date.parse(b.hold_expires_at) : Date.now() + 600_000);
    setStep(2);
  }

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    if (!bookingId) return;
    setErr(null);
    if (card.num.replace(/\s/g, "").length < 12) return setErr(tr("ბარათის ნომერი არასწორია.", "Card number looks wrong."));
    setBusy(true);
    const { error } = await supabase.rpc("pay_booking_test", { _booking: bookingId });
    setBusy(false);
    if (error) return setErr(rpcError(error, lang));
    qc.invalidateQueries({ queryKey: ["busy", t!.id] });
    qc.invalidateQueries({ queryKey: ["my-bookings"] });
    setStep(3);
  }

  async function releaseAndBack() {
    if (bookingId) await supabase.rpc("cancel_booking", { _booking: bookingId, _reason: "changed_time" });
    qc.invalidateQueries({ queryKey: ["busy", t!.id] });
    navigate({ to: "/tutors/$slug", params: { slug } });
  }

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
              <div style={{ color: "var(--muted)", fontSize: "var(--t-sm)" }}><L ka={t.headline_ka} en={t.headline_en} /></div>
              <div style={{ marginTop: 6, fontWeight: 600 }}>{fmtWhen(slot, lang)} <small style={{ color: "var(--muted)", fontWeight: 400 }}>· 50 <L ka="წთ" en="min" /> · <L ka="თბილისის დრო" en="Tbilisi time" /></small></div>
            </div>
            <div className="sum__p num">{price ?? t.price_gel} ₾</div>
          </div>

          {!user ? (
            <>
              <h1 style={{ fontSize: "var(--t-lg)" }}><L ka="დასაჯავშნად შედი ანგარიშზე" en="Log in to book this lesson" /></h1>
              <p className="sub"><L ka="დრო შენთვის ჯერ არ არის დაკავებული." en="The time isn’t held for you yet." /></p>
              <Link className="btn btn--brand btn--lg auth__wide" to="/login" search={{ next }}><L ka="შესვლა" en="Log in" /></Link>
              <Link className="btn btn--ghost auth__wide" to="/signup"><L ka="ანგარიშის შექმნა" en="Create an account" /></Link>
            </>
          ) : step === 1 ? (
            <>
              <h1 style={{ fontSize: "var(--t-lg)" }}><L ka="რა გინდა რომ მიაღწიო?" en="What do you want to get out of it?" /></h1>
              <label className="fld">
                <span className="fld__l"><L ka="შენი მიზანი (არასავალდებულო)" en="Your goal (optional)" /></span>
                <textarea className="inp" style={{ height: 110, paddingTop: 12 }} maxLength={500} value={goal} onChange={(e) => setGoal(e.target.value)}
                  placeholder={tr("მაგ.: IELTS 7.0 მარტამდე, წერითი ნაწილი მიჭირს", "e.g. IELTS 7.0 by March, writing is my weak spot")} />
              </label>
              {err && <p className="form-err" role="alert">{err}</p>}
              <button className="btn btn--brand btn--lg auth__wide" type="button" onClick={hold} disabled={busy}>
                <L ka="გადახდაზე გადასვლა" en="Continue to payment" />
              </button>
              <Link className="btn btn--ghost auth__wide" to="/tutors/$slug" params={{ slug }}><L ka="სხვა დროის არჩევა" en="Change time" /></Link>
            </>
          ) : step === 2 ? (
            <form onSubmit={pay} style={{ display: "grid", gap: 14 }}>
              <div className="hold" role="status">
                <L ka="დრო შენთვისაა დაკავებული" en="This time is held for you" /> · <b className="num">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</b>
              </div>
              <div className="testpay"><L ka="სატესტო გადახდა: ნამდვილი თანხა არ ჩამოიჭრება." en="Test payment: no real money is charged." /></div>
              {price === 0 && <p className="form-ok"><L ka="გარანტიით ეს საცდელი უფასოა." en="This trial is free with your guarantee credit." /></p>}
              <label className="fld"><span className="fld__l"><L ka="ბარათის ნომერი" en="Card number" /></span>
                <input inputMode="numeric" value={card.num} onChange={(e) => setCard({ ...card, num: e.target.value })} maxLength={23} /></label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <label className="fld"><span className="fld__l"><L ka="ვადა" en="Expiry" /></span>
                  <input value={card.exp} onChange={(e) => setCard({ ...card, exp: e.target.value })} maxLength={5} /></label>
                <label className="fld"><span className="fld__l">CVC</span>
                  <input inputMode="numeric" value={card.cvc} onChange={(e) => setCard({ ...card, cvc: e.target.value })} maxLength={4} /></label>
              </div>
              <ul className="ticks" style={{ fontSize: "var(--t-sm)" }}>
                <li><L ka="თანხას გზა ინახავს. მასწავლებელი იღებს გაკვეთილიდან 24 საათში." en="Gza holds the money. The tutor is paid 24 h after the lesson." /></li>
                <li><L ka="უფასო გაუქმება 12 სთ-ით ადრე" en="Free cancellation up to 12 h before" /></li>
              </ul>
              {err && <p className="form-err" role="alert">{err}</p>}
              <button className="btn btn--brand btn--lg auth__wide" type="submit" disabled={busy || left === 0}>
                <L ka={`გადახდა ${price ?? t.price_gel} ₾`} en={`Pay ${price ?? t.price_gel} ₾`} />
              </button>
              <button className="btn btn--ghost auth__wide" type="button" onClick={releaseAndBack}><L ka="სხვა დროის არჩევა" en="Change time" /></button>
            </form>
          ) : (
            <div className="center" style={{ padding: "24px 0" }}>
              <svg viewBox="0 0 200 60" width="200" aria-hidden="true"><path className="route draw go" d="M5 45 C 50 45, 60 15, 100 15 S 150 45, 195 30" pathLength="1000" style={{ strokeWidth: 4 }} /></svg>
              <h1 style={{ fontSize: "var(--t-xl)" }}><L ka="დაჯავშნილია!" en="You’re booked!" /></h1>
              <p className="sub"><L ka={`${t.name_ka.split(" ")[0]} გელოდება: ${fmtWhen(slot, "ka")}.`} en={`${t.name_en.split(" ")[0]} will see you ${fmtWhen(slot, "en")}.`} /></p>
              <Link className="btn btn--brand btn--lg" to="/dashboard"><L ka="ჩემი გაკვეთილები" en="My lessons" /></Link>
            </div>
          )}
        </div>
      </div>
    </Shell>
  );
}
