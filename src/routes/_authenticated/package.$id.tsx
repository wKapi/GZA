import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { av } from "@/gza/avatar";
import { supabase } from "@/integrations/supabase/client";
import { L, Shell, toast, useLang, useSession } from "@/lib/gza";
import { busyQuery, fmtWhen, rpcError, slotInstant } from "@/lib/booking";
import { fmtMin, rulesQuery, slotsFor, tbNow, tutorsQuery, weekdayName } from "@/lib/tutors";
import { fmtDate, tetri2, myPackagesQuery, pkgState, tierName } from "@/lib/packages";
import { Ring } from "@/components/Packages";

export const Route = createFileRoute("/_authenticated/package/$id")({
  head: () => ({
    meta: [
      { title: "My package · Gza" },
      { name: "description", content: "Your lesson package: lessons left, upcoming lessons and booking from your balance." },
      { property: "og:title", content: "My package · Gza" },
      { property: "og:description", content: "Lessons left, upcoming lessons and booking from your balance." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PackagePage,
});

function PackagePage() {
  const { id } = Route.useParams();
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const { user } = useSession();
  const qc = useQueryClient();
  const mp = useQuery({ ...myPackagesQuery(user?.id ?? ""), enabled: !!user });
  const tq = useQuery(tutorsQuery());
  const rq = useQuery(rulesQuery());
  const p = mp.data?.packages.find((x) => x.id === id);
  const t = tq.data?.find((x) => x.id === p?.tutor_id);
  const bz = useQuery({ ...busyQuery(p?.tutor_id ?? ""), enabled: !!p });
  const [picking, setPicking] = useState(false);
  const [dayIdx, setDayIdx] = useState(0);
  const [busy, setBusy] = useState(false);

  const days = useMemo(() => {
    const b = tbNow();
    return Array.from({ length: 21 }, (_, i) => new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate() + i)));
  }, []);

  if (mp.isLoading || tq.isLoading) return <Shell><div className="wrap"><div className="skel" style={{ minHeight: 300 }} /></div></Shell>;
  if (!p || !t)
    return <Shell><div className="wrap center"><h1><L ka="პაკეტი ვერ მოიძებნა" en="Package not found" /></h1><Link className="btn btn--brand" to="/dashboard"><L ka="ჩემი გაკვეთილები" en="My lessons" /></Link></div></Shell>;

  const st = pkgState(p, mp.data!.bookings);
  const lessons = mp.data!.bookings.filter((b) => b.package_purchase_id === p.id);
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["my-packages"] });
    qc.invalidateQueries({ queryKey: ["my-bookings"] });
    qc.invalidateQueries({ queryKey: ["busy", t.id] });
  };
  const run = async (fn: () => PromiseLike<{ error: unknown; data?: unknown }>, ok: (d: unknown) => string) => {
    setBusy(true);
    const { error, data } = await fn();
    setBusy(false);
    if (error) return toast(rpcError(error, lang));
    toast(ok(data));
    refresh();
  };
  const validUntil = Date.parse(p.valid_until);
  const day = days[dayIdx]!;
  const slots = slotsFor(rq.data ?? [], t.id, day).filter((m) => {
    const at = slotInstant(day, m).getTime();
    return !bz.data?.has(at) && at + 50 * 60_000 <= validUntil;
  });
  const cls = st.daysLeft <= 2 ? "warn2" : st.daysLeft <= 7 ? "warn7" : "";
  const name = tr(t.name_ka, t.name_en);

  return (
    <Shell>
      <div className="wrap" style={{ maxWidth: 820, display: "grid", gap: 20 }}>
        <Link to="/dashboard" className="lnk">← <L ka="ჩემი გაკვეთილები" en="My lessons" /></Link>
        <div className="pkrow">
          <span className="sum__ph" dangerouslySetInnerHTML={{ __html: av(t.avatar_key ?? "student") }} />
          <div className="pkrow__b">
            <h1 style={{ fontSize: "var(--t-lg)", margin: 0 }}>{name}</h1>
            <span>{tierName(p.tier, lang)} · <L ka={`${p.lessons_total} გაკვეთილი · ${tetri2(p.total_tetri / p.lessons_total)} ₾ თითო`} en={`${p.lessons_total} lessons · ${tetri2(p.total_tetri / p.lessons_total)} ₾ each`} /></span>
            {!st.ended && <span className={cls}><L ka={`გამოიყენე ${fmtDate(p.valid_until, "ka")}-მდე · დარჩა ${st.left}`} en={`Use by ${fmtDate(p.valid_until, "en")} · ${st.left} left to book`} /></span>}
          </div>
          <Ring total={p.lessons_total} done={st.done} scheduled={st.scheduled.length} size={72} dim={st.ended} />
        </div>

        {p.status === "refunded" ? (
          <p className="form-ok"><L ka={`პაკეტი დახურულია. დაგიბრუნდა ${tetri2(p.refunded_tetri)} ₾.`} en={`This package is closed. ${tetri2(p.refunded_tetri)} ₾ was refunded.`} /></p>
        ) : st.ended ? (
          <div className="auth__card">
            <p><L ka={`ეს პაკეტი დასრულდა ${fmtDate(p.valid_until, "ka")}. ${st.left} გაკვეთილი გამოუყენებელი დარჩა.`} en={`This package ended on ${fmtDate(p.valid_until, "en")}. ${st.left} lessons were not used.`} /></p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Link className="btn btn--brand btn--lg" to="/checkout/$slug" params={{ slug: t.slug }} search={{ tier: p.tier }}><L ka="ახალი პაკეტის ყიდვა" en="Buy a new package" /></Link>
              {!p.extension_used && st.left > 0 && !p.expired_released_at && (
                <button className="btn" disabled={busy} onClick={() => run(() => supabase.rpc("request_extension", { _pkg: p.id }), () => tr("ვადა 14 დღით გაგრძელდა", "Extended by 14 days"))}><L ka="14 დღით გაგრძელება" en="Extend by 14 days" /></button>
              )}
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {st.left > 0 && <button className="btn btn--brand" onClick={() => setPicking((v) => !v)}><L ka="შემდეგი გაკვეთილის დაჯავშნა" en="Book next lesson" /></button>}
            {!p.extension_used && (
              <button className="btn btn--ghost" disabled={busy} onClick={() => run(() => supabase.rpc("request_extension", { _pkg: p.id }), () => tr("ვადა 14 დღით გაგრძელდა", "Extended by 14 days"))}><L ka="14 დღით გაგრძელება (ერთხელ)" en="Extend 14 days (once)" /></button>
            )}
            {st.done === 1 && (
              <button className="btn btn--ghost" disabled={busy} onClick={() => confirm(tr("დარწმუნებული ხარ? დანარჩენ გაკვეთილებს გავაუქმებთ და თანხას დაგიბრუნებთ.", "Are you sure? We’ll cancel the remaining lessons and refund them.")) &&
                run(() => supabase.rpc("package_not_a_fit", { _pkg: p.id }), (d) => tr(`დაგიბრუნდა ${tetri2(Number(d))} ₾`, `${tetri2(Number(d))} ₾ refunded`))}>
                <L ka="არ მომერგო: დანარჩენის დაბრუნება" en="Not a fit: refund the rest" />
              </button>
            )}
          </div>
        )}

        {picking && !st.ended && (
          <section className="auth__card">
            <div className="week" style={{ overflowX: "auto" }}>
              {days.map((d, i) => {
                const n = slotsFor(rq.data ?? [], t.id, d).length;
                return (
                  <button key={i} type="button" disabled={!n || d.getTime() > validUntil} aria-pressed={dayIdx === i} onClick={() => setDayIdx(i)}>
                    <b>{weekdayName(d, lang).slice(0, 3)}</b><span className="num">{d.getUTCDate()}/{d.getUTCMonth() + 1}</span>
                  </button>
                );
              })}
            </div>
            <div className="slots">
              {slots.map((m) => (
                <button key={m} type="button" disabled={busy} onClick={() => run(() => supabase.rpc("book_from_package", { _pkg: p.id, _starts: slotInstant(day, m).toISOString() }), () => tr("დაჯავშნილია", "Booked"))}>{fmtMin(m)}</button>
              ))}
              {!slots.length && <small style={{ color: "var(--muted)" }}><L ka="ამ დღეს თავისუფალი დრო არ არის." en="No free times this day." /></small>}
            </div>
          </section>
        )}

        <section>
          <h2><L ka="გაკვეთილები" en="Lessons" /></h2>
          <table className="sched">
            <thead><tr><th>#</th><th><L ka="დრო" en="When" /></th><th><L ka="სტატუსი" en="Status" /></th><th /></tr></thead>
            <tbody>
              {lessons.map((b, i) => {
                const future = Date.parse(b.starts_at) > Date.now();
                return (
                  <tr key={b.id}>
                    <td>{i + 1}</td>
                    <td>{fmtWhen(b.starts_at, lang)}</td>
                    <td>{b.status === "cancelled" ? (b.refund_gel ? tr("გაუქმდა · დაბრუნდა ბალანსზე", "Cancelled · back to balance") : tr("გაუქმდა · გამოყენებულია", "Cancelled · used")) : future ? tr("დაჯავშნილია", "Booked") : tr("ჩატარდა", "Done")}</td>
                    <td>
                      {b.status === "confirmed" && future && (
                        <button className="btn btn--ghost btn--sm" disabled={busy} onClick={() => run(() => supabase.rpc("cancel_booking", { _booking: b.id }), (d) =>
                          d === -2 ? tr("ეს გაკვეთილი შეგინახეთ. შემდეგ ჯერზე გვიანი გაუქმება ჩაითვლება.", "We’ve kept this lesson for you. Late cancellations count next time.")
                          : d === -1 ? tr("გაკვეთილი დაბრუნდა ბალანსზე", "The lesson is back in your balance")
                          : tr("გაუქმდა. გვიანი გაუქმებისას გაკვეთილი იხარჯება.", "Cancelled. Late cancellations use the lesson."))}>
                          <L ka="გაუქმება" en="Cancel" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!lessons.length && <tr><td colSpan={4} style={{ color: "var(--muted)" }}><L ka="ჯერ არაფერია დაჯავშნილი." en="Nothing booked yet." /></td></tr>}
            </tbody>
          </table>
          {lessons.some((b) => b.status === "confirmed") && (
            <button className="btn btn--ghost btn--sm" type="button" onClick={() => downloadIcs(lessons.filter((b) => b.status === "confirmed"), name)}>
              <L ka="ყველას კალენდარში დამატება" en="Add all to calendar" />
            </button>
          )}
          <p style={{ fontSize: "var(--t-sm)", color: "var(--muted)" }}>
            <L ka="12 სთ-ით ადრე გაუქმება უფასოა. პირველ გვიან გაუქმებას გპატიობთ." en="Cancel free up to 12 h before. Your first late cancellation is forgiven." />
            {p.grace_used && <> <L ka="(უკვე გამოყენებულია)" en="(already used)" /></>}
          </p>
        </section>
      </div>
    </Shell>
  );
}

function downloadIcs(list: { id: string; starts_at: string; ends_at: string }[], who: string) {
  const f = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const ev = list.map((b) => `BEGIN:VEVENT\r\nUID:${b.id}@gza\r\nDTSTAMP:${f(new Date().toISOString())}\r\nDTSTART:${f(b.starts_at)}\r\nDTEND:${f(b.ends_at)}\r\nSUMMARY:Gza lesson with ${who.replace(/[,;\\]/g, " ")}\r\nURL:${location.origin}/lesson/${b.id}\r\nEND:VEVENT`).join("\r\n");
  const blob = new Blob([`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Gza//Lessons//EN\r\n${ev}\r\nEND:VCALENDAR\r\n`], { type: "text/calendar" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "gza-lessons.ics";
  a.click();
  URL.revokeObjectURL(a.href);
}
