import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { busyQuery, slotInstant } from "@/lib/booking";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { rpcError } from "@/lib/booking";
import { PackageCompare, PackageOptions } from "@/components/Packages";
import { lowestPerLesson, tetri2, myPackagesQuery, offersFor, offersQuery, pkgState, tiersQuery, tierName } from "@/lib/packages";
import { useEffect, useMemo, useRef, useState } from "react";
import { av } from "@/gza/avatar";
import { HeartButton, TutorCard } from "@/components/TutorCard";
import { L, Seal, Shell, toast, Top5, useLang, useSession } from "@/lib/gza";
import {
  bio, CATS, fmtMin, nextSlot, reviewsQuery, rulesQuery, slotsFor, subjectsQuery, TINT, tbNow, tutorsQuery, useFavorites, weekdayName,
} from "@/lib/tutors";

export const Route = createFileRoute("/tutors/$slug")({
  validateSearch: (s: Record<string, unknown>): { tab?: "packages" | undefined } => (s["tab"] === "packages" ? { tab: "packages" } : {}),
  head: ({ params }) => {
    const n = params.slug.charAt(0).toUpperCase() + params.slug.slice(1);
    return {
      meta: [
        { title: `${n}: tutor profile · Gza` },
        { name: "description", content: `Meet ${n} on Gza: credentials, intro, reviews from verified lessons and open times for a trial lesson.` },
        { property: "og:title", content: `${n}: tutor profile · Gza` },
        { property: "og:description", content: `Credentials, reviews from verified lessons and open times for a trial with ${n}.` },
        { property: "og:type", content: "profile" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: Profile,
});

function Profile() {
  const { slug } = Route.useParams();
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const { user } = useSession();
  const tq = useQuery(tutorsQuery());
  const sq = useQuery(subjectsQuery());
  const rq = useQuery(rulesQuery());
  const t = tq.data?.find((x) => x.slug === slug);
  const rv = useQuery({ ...reviewsQuery(t?.id ?? ""), enabled: !!t });
  const bz = useQuery({ ...busyQuery(t?.id ?? ""), enabled: !!t });
  const navigate = useNavigate();
  const { favs, toggle } = useFavorites(user?.id ?? null);
  const rules = rq.data ?? [];
  const search = Route.useSearch();
  const qc = useQueryClient();
  const oq = useQuery(offersQuery());
  const tiq = useQuery(tiersQuery());
  const mp = useQuery({ ...myPackagesQuery(user?.id ?? ""), enabled: !!user });
  const [tab, setTab] = useState<"single" | "packages">(search.tab === "packages" ? "packages" : "single");
  const [tier, setTier] = useState("monthly");
  const bookRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (search.tab === "packages") { setTab("packages"); setTimeout(() => bookRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 300); }
  }, [search.tab]);

  const [week, setWeek] = useState(0);
  const [day, setDay] = useState<number | null>(null);
  const [slot, setSlot] = useState<{ d: Date; m: number } | null>(null);
  const [rFilter, setRFilter] = useState<"all" | 5 | 4 | "text">("all");
  const [rShown, setRShown] = useState(10);
  const availRef = useRef<HTMLElement>(null);

  const days = useMemo(() => {
    const b = tbNow();
    return Array.from({ length: 7 }, (_, i) => new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate() + week * 7 + i)));
  }, [week]);

  useEffect(() => {
    if (!t || day !== null) return;
    const i = days.findIndex((d) => slotsFor(rules, t.id, d).length);
    if (i >= 0) setDay(i);
  }, [t, rules, days, day]);

  if (tq.isLoading) return <Shell><div className="wrap"><div className="skel" style={{ minHeight: 360 }} /></div></Shell>;
  if (!t)
    return (
      <Shell>
        <div className="wrap center">
          <h1><L ka="მასწავლებელი ვერ მოიძებნა" en="We couldn’t find that tutor" /></h1>
          <Link className="btn btn--brand" to="/tutors"><L ka="ყველა მასწავლებელი" en="See all tutors" /></Link>
        </div>
      </Shell>
    );

  const cat = CATS.find((c) => c.id === t.category);
  const subj = (sq.data ?? []).filter((s) => t.subject_ids.includes(s.id));
  const reviews = rv.data ?? [];
  const hist = [5, 4, 3, 2, 1].map((n) => reviews.filter((r) => r.rating === n).length);
  const filtered = reviews.filter((r) => rFilter === "all" || (rFilter === "text" ? !!(r.body_en || r.body_ka) : r.rating === rFilter));
  const daySlots = day !== null && days[day] ? slotsFor(rules, t.id, days[day]!) : [];
  const similar = (tq.data ?? []).filter((x) => x.id !== t.id && (x.category === t.category || Math.abs(x.price_gel - t.price_gel) <= 10)).slice(0, 3);
  const tint = `var(${TINT[t.avatar_key ?? ""] ?? "--t3"})`;
  const name = tr(t.name_ka, t.name_en);
  const firstName = name.split(" ")[0];
  const slotLabel = slot
    ? `${weekdayName(slot.d, lang)} ${slot.d.getUTCDate()}/${slot.d.getUTCMonth() + 1} · ${fmtMin(slot.m)}`
    : null;

  const offers = offersFor(t, oq.data ?? [], tiq.data ?? []);
  const selTier = offers.find((o) => o.tier.tier === tier) ? tier : offers[offers.length - 1]?.tier.tier ?? "";
  const minPer = lowestPerLesson(offers);
  const myPkg = (mp.data?.packages ?? []).find((p) => p.tutor_id === t.id && pkgState(p, mp.data!.bookings).left > 0 && !pkgState(p, mp.data!.bookings).ended);
  const myLeft = myPkg ? pkgState(myPkg, mp.data!.bookings).left : 0;
  const buy = () => navigate({ to: "/checkout/$slug", params: { slug: t.slug }, search: { tier: selTier } });
  const useMine = async () => {
    if (!myPkg) return;
    if (!slot) { availRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    const { error } = await supabase.rpc("book_from_package", { _pkg: myPkg.id, _starts: slotInstant(slot.d, slot.m).toISOString() });
    if (error) return toast(rpcError(error, lang));
    toast(tr("დაჯავშნილია პაკეტიდან", "Booked from your package"));
    setSlot(null);
    qc.invalidateQueries({ queryKey: ["busy", t.id] });
    qc.invalidateQueries({ queryKey: ["my-packages"] });
  };

  const book = () => {
    if (!slot) {
      availRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    navigate({ to: "/book/$slug", params: { slug: t.slug }, search: { slot: slotInstant(slot.d, slot.m).toISOString() } });
  };
  const share = async () => {
    const url = window.location.href;
    if (navigator.share) await navigator.share({ title: name, url }).catch(() => {});
    else {
      await navigator.clipboard.writeText(url);
      toast(tr("ბმული დაკოპირდა", "Link copied"));
    }
  };

  return (
    <Shell>
      <div className="wrap">
        <nav className="crumb" aria-label="Breadcrumb">
          <Link to="/tutors"><L ka="მასწავლებლები" en="Tutors" /></Link> /
          <Link to="/tutors" search={{ cat: t.category }}>{cat && <L ka={cat.ka} en={cat.en} />}</Link> /
          <span aria-current="page">{name}</span>
        </nav>
        <div className="prof">
          <div className="prof__main">
            <div className="prof__hd" style={{ ["--tint" as string]: tint }}>
              <div className="prof__ph" dangerouslySetInnerHTML={{ __html: av(t.avatar_key ?? "student") }} />
              <div style={{ display: "grid", gap: 10 }}>
                <h1>{name} {t.is_verified && <Seal />} {t.is_top5 && <Top5 />}</h1>
                <p style={{ fontSize: "var(--t-md)" }}>
                  <b><L ka={t.headline_ka} en={t.headline_en} /></b> · <L ka={t.credential_ka} en={t.credential_en} />
                </p>
                <div className="prof__stats">
                  <span>★ <b>{Number(t.rating_avg).toFixed(1)}</b> ({t.rating_count})</span>
                  <span><b className="num">{t.lessons_count.toLocaleString("en-US")}</b> <L ka="გაკვეთილი" en="lessons taught" /></span>
                  <span><b>{t.rebook_pct}%</b> <L ka="სტუდენტი ბრუნდება" en="students rebook" /></span>
                  <span><L ka={`პასუხობს ${t.response_hours} სთ-ში`} en={`Responds within ${t.response_hours} h`} /></span>
                </div>
                <div className="card__langs">{t.languages.map((l) => <span key={l}>{l}</span>)}</div>
                <div style={{ display: "flex", gap: 8 }}>
                  <HeartButton saved={favs.has(t.id)} onToggle={(on) => { toggle({ tutorId: t.id, on }); toast(tr(on ? "შენახულია სიაში" : "სიიდან ამოღებულია", on ? "Saved to your list" : "Removed from your list")); }} />
                  <button className="icon-btn" type="button" onClick={share} aria-label={tr("გაზიარება", "Share")}>
                    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 14v6h14v-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  </button>
                </div>
              </div>
            </div>

            <IntroVideo t={t} tint={tint} />

            <section>
              <h2><L ka="ჩემ შესახებ" en="About me" /></h2>
              <p>{bio(t, lang)}</p>
            </section>

            <section>
              <h2><L ka="საგნები" en="Subjects and levels" /></h2>
              <div className="chips">
                {subj.map((s) => <span key={s.id} className="chip"><L ka={s.name_ka} en={s.name_en} /> · <L ka="დამწყები → მოწინავე" en="Beginner → Advanced" /></span>)}
              </div>
            </section>

            {offers.length > 0 && (
              <section>
                <h2><L ka="გაკვეთილების პაკეტები" en="Lesson packages" /></h2>
                <p><L ka="წინასწარ გადაიხადე რამდენიმე გაკვეთილი, თითოეულში ნაკლები გადაიხადე და შეინარჩუნე სტაბილური რიტმი." en="Prepay a block of lessons, pay less per lesson, and keep a steady rhythm." /></p>
                <PackageCompare offers={offers} />
              </section>
            )}

            <section>
              <h2><L ka="კვალიფიკაცია" en="Credentials" /></h2>
              <ul className="ticks">
                <li><L ka="პირადობა დადასტურებულია" en="Identity verified" /></li>
                <li><L ka="დიპლომები დადასტურებულია" en="Diplomas verified" /></li>
                <li><L ka="ჩააბარა საცდელი გაკვეთილი გზას შემფასებელთან" en="Passed live trial lesson with a Gza reviewer" /></li>
              </ul>
              <p style={{ fontSize: "var(--t-sm)", color: "var(--muted)" }}>
                <L ka="მასწავლებლის მითითებით:" en="Listed by the tutor:" /> <L ka={t.credential_ka} en={t.credential_en} />
              </p>
            </section>

            <section ref={availRef} id="availability">
              <h2><L ka="თავისუფალი დრო" en="Availability" /></h2>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <button className="icon-btn" type="button" disabled={week === 0} onClick={() => { setWeek((w) => w - 1); setDay(null); }} aria-label={tr("წინა კვირა", "Previous week")}>←</button>
                <div className="week" style={{ flex: 1 }}>
                  {days.map((d, i) => {
                    const n = slotsFor(rules, t.id, d).length;
                    return (
                      <button key={i} type="button" disabled={!n} aria-pressed={day === i} onClick={() => setDay(i)}>
                        <b>{weekdayName(d, lang).slice(0, lang === "ka" ? 3 : 3)}</b>
                        <span className="num">{d.getUTCDate()}/{d.getUTCMonth() + 1}</span>
                        <small>{n ? tr(`${n} დრო`, `${n} slots`) : tr("სავსე", "none")}</small>
                      </button>
                    );
                  })}
                </div>
                <button className="icon-btn" type="button" disabled={week >= 3} onClick={() => { setWeek((w) => w + 1); setDay(null); }} aria-label={tr("შემდეგი კვირა", "Next week")}>→</button>
              </div>
              <div className="slots">
                {daySlots.map((m) => {
                  const d = days[day!]!;
                  const on = !!slot && slot.m === m && slot.d.getTime() === d.getTime();
                  const taken = bz.data?.has(slotInstant(d, m).getTime());
                  if (taken) return <button key={m} type="button" disabled aria-label={tr("დაკავებულია", "Taken")}><s>{fmtMin(m)}</s></button>;
                  return <button key={m} type="button" aria-pressed={on} onClick={() => setSlot({ d, m })}>{fmtMin(m)}</button>;
                })}
              </div>
              <p style={{ fontSize: "var(--t-sm)", color: "var(--muted)" }}>
                <L ka="დრო ნაჩვენებია თბილისის დროით (Asia/Tbilisi)" en="Times shown in Tbilisi time (Asia/Tbilisi)" />
              </p>
            </section>

            <section>
              <h2><L ka="შეფასებები" en="Reviews" /></h2>
              <div className="rsum">
                <div>
                  <div className="big">{Number(t.rating_avg).toFixed(1)}</div>
                  <small style={{ color: "var(--muted)" }}><L ka={`${t.rating_count} დადასტურებული გაკვეთილი`} en={`${t.rating_count} verified lessons`} /></small>
                </div>
                <div className="hist">
                  {hist.map((c, i) => (
                    <div key={i}><span>{5 - i}★</span><i><b style={{ width: reviews.length ? `${(c / reviews.length) * 100}%` : 0 }} /></i><span className="num">{c}</span></div>
                  ))}
                </div>
              </div>
              <div className="chips">
                {(["all", 5, 4, "text"] as const).map((f) => (
                  <button key={String(f)} type="button" className="chip" aria-pressed={rFilter === f} onClick={() => setRFilter(f)}>
                    {f === "all" ? tr("ყველა", "All") : f === "text" ? tr("ტექსტით", "With text") : `${f}★`}
                  </button>
                ))}
              </div>
              <div>
                {filtered.slice(0, rShown).map((r) => (
                  <div className="rv" key={r.id}>
                    <div className="rv__h">
                      <b>{tr(r.author_ka, r.author_en)}</b>
                      <span style={{ color: "var(--muted)" }}>{new Date(r.created_at).toLocaleDateString(lang === "ka" ? "ka-GE" : "en-GB")}</span>
                      <span style={{ color: "var(--brand-ink)" }}>{"★".repeat(r.rating)}</span>
                    </div>
                    <p>{tr(r.body_ka ?? "", r.body_en ?? "")}</p>
                    <span className="rv__tag" style={{ justifySelf: "start" }}>
                      <L ka={`დადასტურებული გაკვეთილი · ${r.lessons_with_tutor} გაკვეთილი`} en={`Verified lesson · ${r.lessons_with_tutor} lessons`} />
                    </span>
                    {(r.tutor_reply_en || r.tutor_reply_ka) && (
                      <div className="rv__reply">
                        <b><L ka={`პასუხი: ${firstName}`} en={`Reply from ${firstName}`} /></b>
                        <p>{tr(r.tutor_reply_ka ?? "", r.tutor_reply_en ?? "")}</p>
                      </div>
                    )}
                  </div>
                ))}
                {filtered.length > rShown && (
                  <button className="btn btn--ghost btn--sm" type="button" onClick={() => setRShown((n) => n + 10)}>
                    <L ka="მეტის ჩვენება" en="Load more" />
                  </button>
                )}
              </div>
            </section>

            <section className="faq">
              <h2><L ka="ხშირი კითხვები" en="FAQ" /></h2>
              <details><summary><L ka="რა ხდება საცდელ გაკვეთილზე?" en="What happens in the trial?" /></summary><p><L ka="50 წუთი: ვარკვევთ შენს დონეს, მიზანს და ვადგენთ გეგმას." en="50 minutes: we find your level, agree on the goal and sketch a plan." /></p></details>
              <details><summary><L ka="შემიძლია გაუქმება?" en="Can I cancel?" /></summary><p><L ka="უფასოდ, გაკვეთილამდე 12 საათით ადრე." en="Free of charge up to 12 hours before the lesson." /></p></details>
              <details><summary><L ka="როგორ ვიხდი?" en="How do I pay?" /></summary><p><L ka="ბარათით დაჯავშნისას. მასწავლებელი თანხას გაკვეთილის შემდეგ იღებს." en="By card when you book. The tutor is paid only after the lesson." /></p></details>
            </section>

            {similar.length > 0 && (
              <section>
                <h2><L ka="მსგავსი მასწავლებლები" en="Similar tutors" /></h2>
                <div className="rgrid">
                  {similar.map((x) => (
                    <TutorCard key={x.id} t={x} pkgFrom={lowestPerLesson(offersFor(x, oq.data ?? [], tiq.data ?? []))} slot={nextSlot(rules, x.id)} saved={favs.has(x.id)} onToggleSave={(on) => toggle({ tutorId: x.id, on })} />
                  ))}
                </div>
              </section>
            )}
          </div>

          <aside className="book" ref={bookRef}>
            {!t.accepting_students && <Waitlist tutorId={t.id} signedIn={!!user} />}
            {offers.length > 0 && (
              <div className="seg">
                <button type="button" aria-pressed={tab === "single"} onClick={() => setTab("single")}><L ka="ერთი გაკვეთილი" en="Single lesson" /></button>
                <button type="button" aria-pressed={tab === "packages"} onClick={() => setTab("packages")}><L ka="პაკეტები" en="Packages" /></button>
              </div>
            )}
            {tab === "packages" && offers.length > 0 ? (
              <>
                <PackageOptions single={t.price_gel} offers={offers} value={selTier} onChange={setTier} />
                <p style={{ fontSize: "var(--t-sm)", color: "var(--muted)" }}><L ka="პირველი გაკვეთილი დაცულია: თუ არ მოგეწონა, დანარჩენს დაგიბრუნებთ." en="Your first lesson is protected: if it’s not a fit, we refund the rest." /></p>
                <button className="btn btn--brand btn--lg auth__wide" type="button" onClick={buy}>
                  <L ka={`„${tierName(selTier, "ka")}“ პაკეტის ყიდვა`} en={`Buy ${tierName(selTier, "en")} package`} />
                </button>
              </>
            ) : (
              <>
                <div className="p">{t.price_gel} ₾ <small>/ 50 <L ka="წთ" en="min" /></small></div>
                <div style={{ color: "var(--muted)", fontSize: "var(--t-sm)" }}><L ka="საცდელი გაკვეთილი · 50 წთ" en="Trial lesson · 50 min" /></div>
                <div style={{ fontWeight: 600 }}>{slotLabel ?? <L ka="აირჩიე დრო ქვემოთ" en="Pick a time below" />}</div>
                {myPkg && (
                  <button className="btn btn--lg auth__wide" type="button" onClick={useMine}>
                    <L ka={`ჩემი პაკეტიდან · დარჩა ${myLeft}`} en={`Use my package · ${myLeft} lessons left`} />
                  </button>
                )}
                <button className="btn btn--brand btn--lg auth__wide" type="button" onClick={book}>
                  <L ka="საცდელის დაჯავშნა" en="Book trial" />
                </button>
                <ul className="ticks" style={{ fontSize: "var(--t-sm)" }}>
                  <li><L ka="იხდი ახლა, მასწავლებელი იღებს გაკვეთილის შემდეგ" en="Pay now, tutor is paid after the lesson" /></li>
                  <li><L ka="უფასო გაუქმება 12 სთ-ით ადრე" en="Free cancellation up to 12 h before" /></li>
                  <li><L ka="არ მოგეწონა? შემდეგი საცდელი უფასოა" en="Not a fit? Your next trial is free" /></li>
                </ul>
              </>
            )}
          </aside>
        </div>
      </div>
      <div className="mbar">
        <b className="num">{minPer !== null ? <L ka={`${tetri2(minPer)} ₾-დან`} en={`From ${tetri2(minPer)} ₾`} /> : <>{t.price_gel} ₾ <small style={{ fontWeight: 400 }}>/ 50 <L ka="წთ" en="min" /></small></>}</b>
        {minPer !== null && <button className="btn" type="button" onClick={() => { setTab("packages"); bookRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }); }}><L ka="პაკეტები" en="Packages" /></button>}
        <button className="btn btn--brand" type="button" onClick={book}><L ka="საცდელი" en="Book trial" /></button>
      </div>
    </Shell>
  );
}

function IntroVideo({ t, tint }: { t: { avatar_key: string | null; intro_subtitle_ka: string; intro_subtitle_en: string }; tint: string }) {
  const lang = useLang();
  const [on, setOn] = useState(false);
  const [k, setK] = useState(0);
  useEffect(() => {
    if (!on) return;
    const s = performance.now();
    let raf = 0;
    const step = (n: number) => {
      const kk = Math.min(1, (n - s) / 8000);
      setK(kk);
      if (kk < 1) raf = requestAnimationFrame(step);
      else setTimeout(() => { setOn(false); setK(0); }, 900);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [on]);
  const full = lang === "ka" ? t.intro_subtitle_ka : t.intro_subtitle_en;
  return (
    <section>
      <div className={`video${on ? " on" : ""}`} style={{ ["--tint" as string]: tint }}>
        <span dangerouslySetInnerHTML={{ __html: av(t.avatar_key ?? "student") }} />
        <div className="over"><p>{full.slice(0, Math.ceil(full.length * Math.min(1, k / 0.75)))}</p></div>
        {!on && (
          <button className="play" type="button" onClick={() => setOn(true)} aria-label={lang === "ka" ? "გაცნობის ნახვა" : "Play intro"}>
            <svg width="22" height="22" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.5v9l7.5-4.5z" fill="currentColor" /></svg>
          </button>
        )}
        <i className="bar" style={{ width: `${k * 100}%` }} />
      </div>
      <details>
        <summary style={{ cursor: "pointer", fontSize: "var(--t-sm)" }}><L ka="ტრანსკრიპტი · 0:40" en="Transcript · 0:40" /></summary>
        <p style={{ color: "var(--muted)" }}>{full}</p>
      </details>
    </section>
  );
}

function Waitlist({ tutorId, signedIn }: { tutorId: string; signedIn: boolean }) {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["my-wl", tutorId], enabled: signedIn, queryFn: async () => (await supabase.from("waitlist_entries").select("id").eq("tutor_id", tutorId)).data ?? [] });
  const on = (q.data ?? []).length > 0;
  const go = async () => {
    const { error } = on ? await supabase.rpc("leave_waitlist", { _tutor: tutorId }) : await supabase.rpc("join_waitlist", { _tutor: tutorId, _note: "" });
    if (error) return toast(tr("ვერ მოხერხდა", "Couldn’t do that"));
    toast(on ? tr("სიიდან ამოიწერე", "You left the waitlist") : tr("სიაში ხარ — მასწავლებელი ადგილს გაგიხსნის", "You're on the waitlist"));
    qc.invalidateQueries({ queryKey: ["my-wl", tutorId] });
  };
  return (
    <div className="chat__warn">
      <p><L ka="მასწავლებელი ახლა ახალ მოსწავლეებს არ იღებს." en="This tutor isn't taking new students right now." /></p>
      {signedIn
        ? <button className="btn auth__wide" type="button" onClick={go}>{on ? tr("სიიდან ამოწერა", "Leave waitlist") : tr("მოლოდინის სიაში ჩაწერა", "Join waitlist")}</button>
        : <Link className="btn auth__wide" to="/login"><L ka="შედი სიაში ჩასაწერად" en="Sign in to join the waitlist" /></Link>}
    </div>
  );
}
