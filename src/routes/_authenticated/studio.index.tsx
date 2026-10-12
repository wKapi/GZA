import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { L, toast, useLang } from "@/lib/gza";
import { tb } from "@/lib/booking";
import { stageOf, studentsQuery, studioDataQuery, useStudio, type StudioBooking } from "@/lib/studio";
import { Ava, hhmm, Section } from "@/components/StudioUI";
import { LessonPanel, StatusPill } from "@/components/LessonPanel";

export const Route = createFileRoute("/_authenticated/studio/")({
  head: () => ({ meta: [{ title: "Today · Gza Studio" }, { name: "description", content: "Today's lessons, tasks and numbers." }, { property: "og:title", content: "Today · Gza Studio" }, { property: "og:description", content: "Your teaching day at a glance." }] }),
  component: Today,
});

const DAY = 86400_000;

function Today() {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const { tutor } = useStudio();
  const qc = useQueryClient();
  const d = useQuery(studioDataQuery(tutor.id));
  const st = useQuery(studentsQuery());
  const [open, setOpen] = useState<StudioBooking | null>(null);
  const [goalEdit, setGoalEdit] = useState(false);
  if (!d.data) return <div className="skel" />;
  const { bookings, payments, reviews, rules, packages } = d.data;
  const names = new Map((st.data ?? []).map((s) => [s.student_id, s.full_name]));
  const nm = (id: string) => names.get(id) ?? tr("მოსწავლე", "Student");
  const now = Date.now();
  const nowTb = tb(new Date());
  const dayStart = Date.UTC(nowTb.getUTCFullYear(), nowTb.getUTCMonth(), nowTb.getUTCDate()) - 4 * 3600_000;
  const live = bookings.filter((b) => ["confirmed", "completed", "disputed"].includes(b.status));
  const today = live.filter((b) => { const t = Date.parse(b.starts_at); return t >= dayStart && t < dayStart + DAY; });
  const next = live.find((b) => b.status === "confirmed" && Date.parse(b.ends_at) > now);
  const startSoon = next && Date.parse(next.starts_at) - now < 15 * 60_000;
  const ids = new Set(bookings.map((b) => b.id));
  const byId = new Map(bookings.map((b) => [b.id, b]));

  const win = (from: number, to: number) => {
    const ls = live.filter((b) => { const t = Date.parse(b.starts_at); return t >= from && t < to && t < now; });
    const pay = (s: string) => payments.filter((p) => ids.has(p.booking_id) && p.status === s).reduce((a, p) => { const t = Date.parse(byId.get(p.booking_id)!.starts_at); return t >= from && t < to ? a + Number(p.tutor_payout_gel) : a; }, 0);
    const firsts = (st.data ?? []).filter((s) => s.first_lesson && Date.parse(s.first_lesson) >= from && Date.parse(s.first_lesson) < to).length;
    const stu = new Set(ls.map((b) => b.student_id));
    const rebooked = [...stu].filter((sid) => live.some((b) => b.student_id === sid && Date.parse(b.starts_at) >= to - 7 * DAY && Date.parse(b.created_at) >= from)).length;
    const rv = reviews.filter((r) => Date.parse(r.created_at) >= from && Date.parse(r.created_at) < to);
    return { released: pay("released"), held: pay("held"), taught: ls.length, newS: firsts, rebook: stu.size ? Math.round((rebooked / stu.size) * 100) : 0, rating: rv.length ? rv.reduce((a, r) => a + r.rating, 0) / rv.length : 0 };
  };
  const a = win(now - 7 * DAY, now), p = win(now - 14 * DAY, now - 7 * DAY);
  const arrow = (x: number, y: number) => (x > y ? <em className="up">▲ {tr("წინა 7 დღეს", "vs prev 7d")}</em> : x < y ? <em className="down">▼ {tr("წინა 7 დღეს", "vs prev 7d")}</em> : <em>— {tr("უცვლელი", "same")}</em>);

  const toSummarise = live.filter((b) => Date.parse(b.ends_at) < now && Date.parse(b.ends_at) > now - 14 * DAY && !b.summary);
  const unanswered = (st.data ?? []).filter((s) => s.unread > 0);
  const toReply = reviews.filter((r) => !r.tutor_reply_en);
  const atRisk = (st.data ?? []).filter((s) => stageOf(s) === "risk");
  const weeklyHours = rules.reduce((s, r) => s + (toMin(r.end_time) - toMin(r.start_time)) / 60, 0);

  // goal
  const monthStart = Date.UTC(nowTb.getUTCFullYear(), nowTb.getUTCMonth(), 1) - 4 * 3600_000;
  const monthEnd = Date.UTC(nowTb.getUTCFullYear(), nowTb.getUTCMonth() + 1, 1) - 4 * 3600_000;
  const monthPay = payments.filter((x) => ids.has(x.booking_id) && ["held", "released"].includes(x.status)).reduce((s, x) => { const t = Date.parse(byId.get(x.booking_id)!.starts_at); return t >= monthStart && t < monthEnd ? s + Number(x.tutor_payout_gel) : s; }, 0);
  const goal = tutor.earnings_goal_gel ?? 0;
  const perLesson = tutor.price_gel * 0.85;
  const needLessons = goal > monthPay ? Math.ceil((goal - monthPay) / perLesson) : 0;

  // streak: consecutive weeks (back from this week) with >=1 lesson
  let streak = 0;
  for (let w = 0; w < 52; w++) {
    const to = now - w * 7 * DAY, from = to - 7 * DAY;
    if (live.some((b) => { const t = Date.parse(b.starts_at); return t >= from && t < to && t < now; })) streak++; else if (w > 0) break;
  }
  const totalDone = live.filter((b) => Date.parse(b.ends_at) < now).length;

  const checklist: [boolean, string, string, string][] = [
    [tutor.bio_en.length >= 80, "ბიოგრაფია", "Bio (80+ characters)", "/teach"],
    [tutor.price_gel >= 10, "ფასი", "Price", "/teach"],
    [weeklyHours >= 5, "ხელმისაწვდომობა ≥ 5 სთ/კვირა", "Availability ≥ 5 h/week", "/studio/availability"],
    [!!tutor.intro_video_url, "გაცნობითი ვიდეო", "Intro video", "/teach"],
  ];
  const doneCount = checklist.filter((c) => c[0]).length;
  const h = nowTb.getUTCHours();
  const first = (lang === "ka" ? tutor.name_ka : tutor.name_en).split(" ")[0];
  const greet = h < 12 ? tr("დილა მშვიდობისა", "Good morning") : h < 18 ? tr("გამარჯობა", "Good afternoon") : tr("საღამო მშვიდობისა", "Good evening");

  // free gaps in today's availability
  const dow = nowTb.getUTCDay();
  const todayRules = rules.filter((r) => r.weekday === dow);

  return (
    <>
      <div className="cal-bar">
        <div style={{ display: "block" }}>
          <h1>{greet}, <em>{first}</em>.</h1>
          <p style={{ color: "var(--muted)" }}>{nowTb.toLocaleDateString(lang === "ka" ? "ka-GE" : "en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}</p>
        </div>
        {startSoon && next && <Link className="btn btn--brand" to="/lesson/$id" params={{ id: next.id }}><L ka="დაიწყე შემდეგი გაკვეთილი" en="Start next lesson" /></Link>}
      </div>

      {doneCount < checklist.length && (
        <Section title={<L ka="საჯარო გახდომის სია" en="Go-live checklist" />} right={<span className="pill pill--brand">{doneCount}/{checklist.length}</span>}>
          <div className="checklist">
            {checklist.map(([ok, ka, en, to]) => (
              <Link key={en} to={to} className={ok ? "done" : ""}><i>{ok ? "✓" : ""}</i>{tr(ka, en)}</Link>
            ))}
          </div>
        </Section>
      )}

      <div className="st-grid st-grid--2">
        <Section title={<L ka="დღის განრიგი" en="Today" />} right={<Link className="lnk" to="/studio/calendar"><L ka="კალენდარი →" en="Calendar →" /></Link>}>
          {today.length ? (
            <div className="tl">
              {today.map((b) => {
                const isNext = next?.id === b.id;
                const s = tb(b.starts_at);
                const canJoin = b.status === "confirmed" && now > Date.parse(b.starts_at) - 10 * 60_000 && now < Date.parse(b.ends_at) + 15 * 60_000;
                const pk = b.package_purchase_id ? packages.find((x) => x.id === b.package_purchase_id) : null;
                return (
                  <div key={b.id} className={`tl__row${isNext ? " tl__row--next" : ""}`}>
                    <div className="tl__time">{hhmm(s)}</div>
                    <div className="tl__body">
                      <div className="tl__who"><Ava name={nm(b.student_id)} sm /><div><b>{nm(b.student_id)}</b><small>{b.goal || "—"}</small></div></div>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <StatusPill s={b.status} />
                        {b.is_trial && <span className="pill pill--brand"><L ka="საცდელი" en="Trial" /></span>}
                        {pk && <span className="pill pill--brand">P {pk.lessons_used}/{pk.lessons_total}</span>}
                      </div>
                      {isNext && (
                        <div className="tl__act">
                          <button className="btn btn--sm" type="button" onClick={() => setOpen(b)}><L ka="მომზადება" en="Prep" /></button>
                          {canJoin ? <Link className="btn btn--brand btn--sm" to="/lesson/$id" params={{ id: b.id }}><L ka="შესვლა" en="Join" /></Link>
                            : <button className="btn btn--ghost btn--sm" type="button" disabled title={tr("ჩაირთვება 10 წუთით ადრე", "Opens 10 min before")}><L ka="შესვლა" en="Join" /></button>}
                          <Link className="btn btn--ghost btn--sm" to="/studio/inbox" search={{ s: b.student_id }}><L ka="მიწერა" en="Message" /></Link>
                        </div>
                      )}
                      {!isNext && <button className="lnk" type="button" style={{ justifySelf: "start", background: "none", border: 0, padding: 0, cursor: "pointer", color: "var(--acc)" }} onClick={() => setOpen(b)}><L ka="დეტალები" en="Details" /></button>}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="empty">
              <b><L ka="დღეს გაკვეთილი არ გაქვს" en="No lessons today" /></b>
              <p>{todayRules.length
                ? tr(`დღევანდელი ღია საათები: ${todayRules.map((r) => `${r.start_time.slice(0, 5)}–${r.end_time.slice(0, 5)}`).join(", ")}`, `Open today: ${todayRules.map((r) => `${r.start_time.slice(0, 5)}–${r.end_time.slice(0, 5)}`).join(", ")}`)
                : <Link className="lnk" to="/studio/availability"><L ka="+ გახსენი საათები მოსწავლეებისთვის" en="+ Open hours to students" /></Link>}</p>
            </div>
          )}
          {next && !today.includes(next) && (
            <p style={{ marginTop: 12, fontSize: "var(--t-sm)", color: "var(--muted)" }}>
              <L ka="შემდეგი:" en="Next:" /> <button type="button" className="lnk" style={{ background: "none", border: 0, padding: 0, cursor: "pointer", color: "var(--acc)" }} onClick={() => setOpen(next)}>{nm(next.student_id)} · {new Date(next.starts_at).toLocaleString(lang === "ka" ? "ka-GE" : "en-GB", { timeZone: "Asia/Tbilisi", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</button>
            </p>
          )}
        </Section>

        <Section title={<L ka="საქმეები" en="Action center" />}>
          <div className="aq">
            {toSummarise.length > 0 && (
              <div className="aq__i"><div><b><L ka={`${toSummarise.length} შეჯამება დასაწერი`} en={`${toSummarise.length} lesson summaries to write`} /></b><small>{nm(toSummarise[0]!.student_id)}</small></div>
                <button className="btn btn--sm" type="button" onClick={() => setOpen(toSummarise[0]!)}><L ka="დაწერე" en="Write" /></button></div>
            )}
            {unanswered.length > 0 && (
              <div className="aq__i"><div><b><L ka={`${unanswered.length} უპასუხო საუბარი`} en={`${unanswered.length} unanswered chats`} /></b><small>{unanswered.map((s) => s.full_name).slice(0, 3).join(", ")}</small></div>
                <Link className="btn btn--sm" to="/studio/inbox" search={{ s: unanswered[0]!.student_id }}><L ka="პასუხი" en="Reply" /></Link></div>
            )}
            {toReply.length > 0 && (
              <div className="aq__i"><div><b><L ka={`${toReply.length} შეფასება უპასუხოდ`} en={`${toReply.length} reviews to reply to`} /></b></div>
                <Link className="btn btn--sm" to="/teach"><L ka="გახსნა" en="Open" /></Link></div>
            )}
            {atRisk.length > 0 && (
              <div className="aq__i"><div><b><L ka={`${atRisk.length} მოსწავლე რისკის ქვეშ`} en={`${atRisk.length} students at risk`} /></b><small>{atRisk.map((s) => s.full_name).slice(0, 3).join(", ")}</small></div>
                <Link className="btn btn--sm" to="/studio/students" search={{ stage: "risk" }}><L ka="ნახვა" en="View" /></Link></div>
            )}
            {weeklyHours < 5 && (
              <div className="aq__i"><div><b><L ka="ცოტა ღია საათი" en="Few open hours" /></b><small>{weeklyHours.toFixed(1)} / 5 h</small></div>
                <Link className="btn btn--sm" to="/studio/availability"><L ka="დამატება" en="Add" /></Link></div>
            )}
            {!toSummarise.length && !unanswered.length && !toReply.length && !atRisk.length && weeklyHours >= 5 && (
              <p style={{ color: "var(--muted)" }}><L ka="ყველაფერი გაკეთებულია. 🎉" en="All caught up. 🎉" /></p>
            )}
          </div>
        </Section>
      </div>

      <div className="kpis">
        <div className="kpi"><small><L ka="გადმორიცხული" en="Earnings (released)" /></small><b>{a.released.toFixed(0)} ₾</b>{arrow(a.released, p.released)}</div>
        <div className="kpi"><small><L ka="ესქროუში" en="Pending in escrow" /></small><b>{a.held.toFixed(0)} ₾</b>{arrow(a.held, p.held)}</div>
        <div className="kpi"><small><L ka="ჩატარებული" en="Lessons taught" /></small><b>{a.taught}</b>{arrow(a.taught, p.taught)}</div>
        <div className="kpi"><small><L ka="ახალი მოსწავლე" en="New students" /></small><b>{a.newS}</b>{arrow(a.newS, p.newS)}</div>
        <div className="kpi"><small><L ka="ხელახალი ჯავშანი" en="Rebook rate" /></small><b>{a.rebook}%</b>{arrow(a.rebook, p.rebook)}</div>
        <div className="kpi"><small><L ka="საშ. შეფასება" en="Average rating" /></small><b>{a.rating ? a.rating.toFixed(1) : Number(tutor.rating_avg).toFixed(1)}</b>{arrow(a.rating, p.rating)}</div>
      </div>

      <div className="st-grid st-grid--2">
        <Section title={<L ka="თვის მიზანი" en="Monthly goal" />} right={<button className="btn btn--ghost btn--sm" type="button" onClick={() => setGoalEdit(!goalEdit)}><L ka="შეცვლა" en="Edit" /></button>}>
          {goalEdit ? (
            <form style={{ display: "flex", gap: 8, flexWrap: "wrap" }} onSubmit={async (e) => {
              e.preventDefault();
              const g = Number(new FormData(e.currentTarget).get("g")) || null;
              const { error } = await supabase.rpc("update_studio_settings", { _accepting: tutor.accepting_students, _notice: tutor.min_notice_hours, _window: tutor.window_days, _max_day: tutor.max_per_day, _buffer: tutor.buffer_min, _goal: g as number });
              if (error) return toast(tr("ვერ შეინახა", "Couldn’t save"));
              setGoalEdit(false); qc.invalidateQueries({ queryKey: ["studio-tutor"] });
            }}>
              <input className="inp-s" name="g" type="number" min={0} max={100000} defaultValue={goal || ""} placeholder="₾" style={{ width: 140 }} />
              <button className="btn btn--brand btn--sm" type="submit"><L ka="შენახვა" en="Save" /></button>
            </form>
          ) : goal ? (
            <div style={{ display: "grid", gap: 10 }}>
              <div className="goal"><i style={{ width: `${Math.min(100, (monthPay / goal) * 100)}%` }} /></div>
              <p><b>{monthPay.toFixed(0)} ₾</b> / {goal} ₾ · <span style={{ color: "var(--muted)" }}>{needLessons ? tr(`კიდევ ${needLessons} გაკვეთილი გჭირდება ამ თვეში`, `You need ${needLessons} more lessons this month`) : tr("მიზანი მიღწეულია!", "Goal reached!")}</span></p>
            </div>
          ) : <p style={{ color: "var(--muted)" }}><L ka="დასახე თვის შემოსავლის მიზანი და თვალი ადევნე პროგრესს." en="Set a monthly earnings goal and track your progress." /></p>}
        </Section>
        <Section title={<L ka="სერია და მიღწევები" en="Streak & milestones" />}>
          <p><b style={{ fontSize: "1.6rem", fontFamily: "var(--f-display)" }}>{streak}</b> <L ka="კვირა ზედიზედ გაკვეთილით" en="weeks in a row with a lesson" /></p>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
            {[[1, "პირველი გაკვეთილი", "First lesson"], [10, "10 გაკვეთილი", "10 lessons"], [100, "100 გაკვეთილი", "100 lessons"]].map(([n, ka, en]) => (
              <span key={String(n)} className={`pill${totalDone >= (n as number) ? " pill--ok" : ""}`}>{totalDone >= (n as number) ? "✓ " : ""}{tr(ka as string, en as string)}</span>
            ))}
            <span className={`pill${(st.data ?? []).length >= 10 ? " pill--ok" : ""}`}>{tr("10 მოსწავლე", "10 students")}</span>
          </div>
          <p style={{ marginTop: 14, fontSize: "var(--t-sm)", color: "var(--muted)" }}>💡 <L ka="რჩევა: გაკვეთილის შემდეგ 24 საათში დაწერილი შეჯამება ზრდის ხელახალ ჯავშნებს." en="Tip: summaries written within 24 h of a lesson lift rebooking." /></p>
        </Section>
      </div>

      {open && <LessonPanel b={open} name={nm(open.student_id)} all={bookings} onClose={() => setOpen(null)} />}
    </>
  );
}

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
