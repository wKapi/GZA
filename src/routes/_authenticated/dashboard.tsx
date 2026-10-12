import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { av } from "@/gza/avatar";
import { supabase } from "@/integrations/supabase/client";
import { TutorCard } from "@/components/TutorCard";
import { L, Shell, toast, useLang } from "@/lib/gza";
import { nextSlot, rulesQuery, tutorsQuery, useFavorites } from "@/lib/tutors";
import { Ring } from "@/components/Packages";
import { fmtDate, myPackagesQuery, pkgState, tierName } from "@/lib/packages";
import { fmtWhen, myBookingsQuery, rpcError, type Booking } from "@/lib/booking";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "My lessons · Gza" },
      { name: "description", content: "Your upcoming and past lessons, saved tutors and payments on Gza." },
      { property: "og:title", content: "My lessons · Gza" },
      { property: "og:description", content: "Your lessons, saved tutors and payments on Gza." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Dashboard,
});

type Tab = "up" | "past" | "saved" | "pay";
const STATUS: Record<string, [string, string]> = {
  pending_payment: ["გადახდის მოლოდინში", "Awaiting payment"],
  confirmed: ["დადასტურებული", "Confirmed"],
  completed: ["ჩატარდა", "Completed"],
  cancelled: ["გაუქმდა", "Cancelled"],
  disputed: ["განხილვაშია", "Under review"],
  expired: ["ვადა გაუვიდა", "Expired"],
};
const PSTATUS: Record<string, [string, string]> = {
  held: ["გზასთან ინახება", "Held by Gza"],
  released: ["გადაეცა მასწავლებელს", "Paid to tutor"],
  refunded: ["დაგიბრუნდა", "Refunded"],
  disputed: ["გაყინულია", "Frozen"],
};

function Dashboard() {
  const { user } = Route.useRouteContext();
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>("up");
  const [reviewing, setReviewing] = useState<string | null>(null);
  const mpq = useQuery(myPackagesQuery(user.id));
  const [stars, setStars] = useState(5);
  const rvq = useQuery({ queryKey: ["reviewed", user.id], queryFn: async () => {
    const { data } = await supabase.rpc("my_reviewed_bookings");
    return new Set((data ?? []).map((r: { booking_id: string }) => r.booking_id));
  } });
  const reviewed = rvq.data ?? new Set<string>();
  const bq = useQuery(myBookingsQuery(user.id));
  const tq = useQuery(tutorsQuery());
  const rq = useQuery(rulesQuery());
  const { favs, toggle } = useFavorites(user.id);
  const tutor = (id: string) => tq.data?.find((t) => t.id === id);
  const now = Date.now();
  const bookings = (bq.data?.bookings ?? []).filter((b) => b.status !== "expired" && b.status !== "pending_payment");
  const upcoming = bookings.filter((b) => b.status === "confirmed" && Date.parse(b.ends_at) > now);
  const past = bookings.filter((b) => !upcoming.includes(b)).reverse();
  const credit = (bq.data?.credits ?? []).find((c) => !c.used_booking_id);

  const act = async (fn: () => PromiseLike<{ error: unknown }>, ok: string) => {
    const { error } = await fn();
    if (error) return toast(rpcError(error, lang));
    toast(ok);
    qc.invalidateQueries({ queryKey: ["my-bookings"] });
    qc.invalidateQueries({ queryKey: ["busy"] });
  };

  const cancel = (b: Booking) => {
    const free = Date.parse(b.starts_at) - now >= 12 * 3600_000;
    const msg = free
      ? tr("გავაუქმოთ? თანხა სრულად დაგიბრუნდება.", "Cancel this lesson? You’ll get a full refund.")
      : tr("12 საათზე ნაკლები დარჩა. გაუქმებისას თანხა არ ბრუნდება. გავაუქმოთ?", "Less than 12 h left, so this cancellation isn’t refunded. Cancel anyway?");
    if (!confirm(msg)) return;
    act(() => supabase.rpc("cancel_booking", { _booking: b.id, _reason: "student" }), tr("გაკვეთილი გაუქმდა", "Lesson cancelled"));
  };
  const dispute = (b: Booking) => {
    const r = prompt(tr("რა მოხდა?", "What went wrong?"));
    if (!r) return;
    act(() => supabase.rpc("open_dispute", { _booking: b.id, _reason: r.slice(0, 300) }), tr("მივიღეთ. თანხა გაყინულია განხილვამდე.", "Got it. The money is frozen while we review."));
  };

  const Row = ({ b }: { b: Booking }) => {
    const t = tutor(b.tutor_id);
    const start = Date.parse(b.starts_at);
    const ended = Date.parse(b.ends_at) <= now;
    const inDispute = ended && Date.parse(b.ends_at) > now - 24 * 3600_000;
    const mins = Math.round((start - now) / 60000);
    return (
      <div className="lesson">
        <span className="sum__ph" dangerouslySetInnerHTML={{ __html: av(t?.avatar_key ?? "student") }} />
        <div style={{ minWidth: 0 }}>
          <b>{t ? tr(t.name_ka, t.name_en) : "…"}</b>{" "}
          {b.is_trial && <span className="rv__tag"><L ka="საცდელი" en="Trial" /></span>}
          <div style={{ fontSize: "var(--t-sm)" }}>{fmtWhen(b.starts_at, lang)} · {b.price_gel} ₾</div>
          <div style={{ fontSize: "var(--t-xs)", color: "var(--muted)" }}>
            {tr(STATUS[b.status]![0], STATUS[b.status]![1])}
            {b.status === "cancelled" && b.refund_gel != null && ` · ${tr("დაბრუნდა", "refund")} ${b.refund_gel} ₾`}
            {b.status === "confirmed" && !ended && mins > 0 && ` · ${mins < 120 ? tr(`${mins} წუთში`, `in ${mins} min`) : mins < 2880 ? tr(`${Math.round(mins / 60)} სთ-ში`, `in ${Math.round(mins / 60)} h`) : tr(`${Math.round(mins / 1440)} დღეში`, `in ${Math.round(mins / 1440)} days`)}`}
          </div>
        </div>
        <div className="lesson__act">
          {b.status === "confirmed" && !ended && (
            <>
              <Link className="btn btn--sm" to="/lesson/$id" params={{ id: b.id }}
                title={tr("ოთახი იხსნება 10 წუთით ადრე", "The room opens 10 minutes before")}>
                <L ka="შესვლა" en="Join" />
              </Link>
              <button className="btn btn--ghost btn--sm" type="button" onClick={() => cancel(b)}><L ka="გაუქმება" en="Cancel" /></button>
            </>
          )}
          {b.status === "confirmed" && ended && (
            <button className="btn btn--sm" type="button" onClick={() => act(() => supabase.rpc("confirm_happened", { _booking: b.id }), tr("მადლობა!", "Thanks!"))}>
              <L ka="ჩატარდა" en="It happened" />
            </button>
          )}
          {(b.status === "confirmed" || b.status === "completed") && inDispute && (
            <button className="btn btn--ghost btn--sm" type="button" onClick={() => dispute(b)}><L ka="პრობლემა" en="Report a problem" /></button>
          )}
          {(b.status === "confirmed" || b.status === "completed") && ended && b.is_trial && !b.credit_id && !b.not_a_fit && !(bq.data?.credits ?? []).length && (
            <button className="btn btn--ghost btn--sm" type="button"
              onClick={() => confirm(tr("არ მოგეწონა? შემდეგი საცდელი უფასო იქნება.", "Not a fit? Your next trial will be free.")) &&
                act(() => supabase.rpc("mark_not_a_fit", { _booking: b.id }), tr("შემდეგი საცდელი უფასოა", "Your next trial is free"))}>
              <L ka="არ მომერგო" en="Not a fit" />
            </button>
          )}
          {b.status === "completed" && !reviewed.has(b.id) && (
            <button className="btn btn--sm" type="button" onClick={() => setReviewing(reviewing === b.id ? null : b.id)}><L ka="შეფასება" en="Leave a review" /></button>
          )}
          {b.status === "completed" && reviewed.has(b.id) && <span className="rv__tag"><L ka="შეფასებულია" en="Reviewed" /></span>}
          {t && (b.status === "completed" || b.status === "cancelled") && (
            <Link className="btn btn--ghost btn--sm" to="/tutors/$slug" params={{ slug: t.slug }}><L ka="ხელახლა დაჯავშნა" en="Book again" /></Link>
          )}
        </div>
        {reviewing === b.id && (
          <form style={{ gridColumn: "1 / -1", display: "grid", gap: 8, marginTop: 8 }}
            onSubmit={(e) => { e.preventDefault(); const body = (new FormData(e.currentTarget).get("body") as string) || null;
              act(() => supabase.rpc("submit_review", { _booking: b.id, _rating: stars, ...(body ? { _body: body } : {}) }), tr("მადლობა შეფასებისთვის!", "Thanks for your review!"))
                .then(() => { setReviewing(null); qc.invalidateQueries({ queryKey: ["reviewed"] }); qc.invalidateQueries({ queryKey: ["tutors"] }); }); }}>
            <div role="radiogroup" aria-label={tr("შეფასება", "Rating")}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={stars === n} className="btn btn--ghost btn--sm"
                  style={{ color: n <= stars ? "var(--brand, #FF5B1F)" : "var(--muted)" }} onClick={() => setStars(n)}>★</button>
              ))}
            </div>
            <textarea name="body" maxLength={1000} rows={3} className="input"
              placeholder={tr("როგორ ჩაიარა გაკვეთილმა?", "How did the lesson go?")} />
            <button className="btn btn--brand btn--sm" type="submit" style={{ justifySelf: "start" }}><L ka="გაგზავნა" en="Submit" /></button>
          </form>
        )}
      </div>
    );
  };

  const saved = (tq.data ?? []).filter((t) => favs.has(t.id));
  return (
    <Shell>
      <div className="wrap">
        <h1 style={{ marginBottom: 16 }}><L ka={<>ჩემი <em>გზა</em></>} en={<>My <em>road</em></>} /></h1>
        <div className="chips" style={{ marginBottom: 16 }}>
          <Link className="chip" to="/plan"><L ka="ჩემი გეგმა" en="My plan" /></Link>
          <Link className="chip" to="/homework"><L ka="დავალებები" en="Homework" /></Link>
          <Link className="chip" to="/inbox" search={{}}><L ka="შეტყობინებები" en="Messages" /></Link>
        </div>
        {credit && <p className="hold" style={{ marginBottom: 16 }}><L ka="გაქვს ერთი უფასო საცდელი გაკვეთილი." en="You have one free trial lesson." /></p>}
        {(mpq.data?.packages.length ?? 0) > 0 && (
          <section style={{ display: "grid", gap: 10, marginBottom: 24 }}>
            <h2 style={{ fontSize: "var(--t-lg)" }}><L ka="ჩემი პაკეტები" en="My packages" /></h2>
            {mpq.data!.packages.map((p) => {
              const t = (tq.data ?? []).find((x) => x.id === p.tutor_id);
              const st = pkgState(p, mpq.data!.bookings);
              const cls = st.ended ? "" : st.daysLeft <= 2 ? "warn2" : st.daysLeft <= 7 ? "warn7" : "";
              return (
                <div className="pkrow" key={p.id}>
                  <Ring total={p.lessons_total} done={st.done} scheduled={st.scheduled.length} dim={st.ended} />
                  <div className="pkrow__b">
                    <b>{t ? tr(t.name_ka, t.name_en) : ""}</b>
                    <span>{tierName(p.tier, lang)} · <L ka={`${p.lessons_total} გაკვეთილი`} en={`${p.lessons_total} lessons`} /></span>
                    <small>
                      {st.next && <><L ka="შემდეგი:" en="Next:" /> {fmtWhen(st.next.starts_at, lang)} · </>}
                      <span className={cls}>{st.ended ? <L ka={`დასრულდა ${fmtDate(p.valid_until, "ka")}`} en={`Ended ${fmtDate(p.valid_until, "en")}`} /> : <L ka={`გამოიყენე ${fmtDate(p.valid_until, "ka")}-მდე`} en={`Use by ${fmtDate(p.valid_until, "en")}`} />}</span>
                    </small>
                  </div>
                  <Link className="btn btn--sm" to="/package/$id" params={{ id: p.id }}>{st.ended ? <L ka="ნახვა" en="Open" /> : <L ka="შემდეგი გაკვეთილი" en="Book next lesson" />}</Link>
                </div>
              );
            })}
          </section>
        )}
        <div className="chips" role="tablist" style={{ marginBottom: 24 }}>
          {([["up", "მომავალი", "Upcoming"], ["past", "წარსული", "Past"], ["saved", "შენახული", "Saved"], ["pay", "გადახდები", "Payments"]] as const).map(([k, ka, en]) => (
            <button key={k} role="tab" type="button" className="chip" aria-selected={tab === k} aria-pressed={tab === k} onClick={() => setTab(k)}>{tr(ka, en)}</button>
          ))}
        </div>

        {bq.isLoading ? <div className="skel" style={{ minHeight: 200 }} /> : bq.error ? (
          <div className="empty"><b><L ka="ვერ ჩაიტვირთა" en="Couldn’t load" /></b><button className="btn btn--sm" type="button" onClick={() => bq.refetch()}><L ka="თავიდან" en="Try again" /></button></div>
        ) : tab === "up" ? (
          upcoming.length ? upcoming.map((b) => <Row key={b.id} b={b} />) : (
            <div className="empty"><b><L ka="მომავალი გაკვეთილი ჯერ არ გაქვს" en="No upcoming lessons yet" /></b>
              <Link className="btn btn--brand btn--sm" to="/tutors"><L ka="მასწავლებლის პოვნა" en="Find a tutor" /></Link></div>
          )
        ) : tab === "past" ? (
          past.length ? past.map((b) => <Row key={b.id} b={b} />) : <div className="empty"><b><L ka="ჯერ ცარიელია" en="Nothing here yet" /></b></div>
        ) : tab === "saved" ? (
          saved.length ? (
            <div className="rgrid">{saved.map((t) => <TutorCard key={t.id} t={t} slot={nextSlot(rq.data ?? [], t.id)} saved onToggleSave={(on) => toggle({ tutorId: t.id, on })} />)}</div>
          ) : <div className="empty"><b><L ka="შენახული მასწავლებელი არ გაქვს" en="No saved tutors yet" /></b><Link className="btn btn--sm" to="/tutors"><L ka="დათვალიერება" en="Browse tutors" /></Link></div>
        ) : (
          <table className="ptable">
            <thead><tr><th><L ka="თარიღი" en="Date" /></th><th><L ka="მასწავლებელი" en="Tutor" /></th><th><L ka="თანხა" en="Amount" /></th><th><L ka="სტატუსი" en="Status" /></th></tr></thead>
            <tbody>
              {(bq.data?.payments ?? []).map((p) => {
                const b = bq.data?.bookings.find((x) => x.id === p.booking_id);
                const t = b ? tutor(b.tutor_id) : undefined;
                return (
                  <tr key={p.id}>
                    <td>{new Date(p.created_at).toLocaleDateString(lang === "ka" ? "ka-GE" : "en-GB")}</td>
                    <td>{t ? tr(t.name_ka, t.name_en) : "—"}</td>
                    <td className="num">{p.amount_gel} ₾</td>
                    <td>{tr(PSTATUS[p.status]![0], PSTATUS[p.status]![1])}{p.provider === "test" && <small style={{ color: "var(--muted)" }}> · test</small>}</td>
                  </tr>
                );
              })}
              {!(bq.data?.payments ?? []).length && <tr><td colSpan={4} style={{ color: "var(--muted)" }}><L ka="გადახდები ჯერ არ არის" en="No payments yet" /></td></tr>}
            </tbody>
          </table>
        )}
      </div>
    </Shell>
  );
}
