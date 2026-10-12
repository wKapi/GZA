import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { L, Shell, useLang } from "@/lib/gza";
import { tutorsQuery } from "@/lib/tutors";
import { tetri, tetri2, offersQuery, quote, tierName, tiersQuery } from "@/lib/packages";
import { Dots } from "@/components/Packages";

export const Route = createFileRoute("/packages")({
  head: () => ({
    meta: [
      { title: "Lesson packages: 4, 8 or 12 lessons · Gza" },
      { name: "description", content: "Prepay 4, 8 or 12 lessons with one tutor on Gza and pay up to 20% less per lesson. Not a fit after the first lesson? We refund the rest." },
      { property: "og:title", content: "Lesson packages · Gza" },
      { property: "og:description", content: "Prepay a block of lessons with one tutor and pay less for each." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Packages,
});

function Packages() {
  const lang = useLang();
  const tiq = useQuery(tiersQuery());
  const tq = useQuery(tutorsQuery());
  const oq = useQuery(offersQuery());
  const nino = tq.data?.find((t) => t.slug.startsWith("nino"));
  const ninoMonthly = nino && oq.data?.find((o) => o.tutor_id === nino.id && o.tier === "monthly");
  const ex = nino ? quote(nino.price_gel, 12, ninoMonthly?.discount_pct ?? 15) : null;
  return (
    <Shell>
      <div className="wrap" style={{ maxWidth: 960, display: "grid", gap: 32 }}>
        <header style={{ display: "grid", gap: 12 }}>
          <span className="label" style={{ color: "var(--brand-ink)" }}><L ka="გაკვეთილების პაკეტები" en="Lesson packages" /></span>
          <h1><L ka={<>ისწავლე <em>რიტმით.</em></>} en={<>Learn on a <em>rhythm.</em></>} /></h1>
          <p style={{ fontSize: "var(--t-md)" }}>
            <L ka="წინასწარ გადაიხადე რამდენიმე გაკვეთილი ერთ მასწავლებელთან და თითოეულში ნაკლები გადაიხადე. პირველი გაკვეთილის შემდეგ არ მოგეწონა? დანარჩენს დაგიბრუნებთ."
              en="Prepay a block of lessons with one tutor and pay less for each. Not a fit after the first lesson? We refund the rest." />
          </p>
        </header>

        <div className="pkcmp">
          {(tiq.data ?? []).map((t) => (
            <div key={t.tier} className={`pkcmp__c${t.best_value ? " best" : ""}`} style={{ gap: 8 }}>
              {t.best_value && <span className="pkbadge"><L ka="საუკეთესო ფასი" en="Best value" /></span>}
              <b style={{ fontSize: "var(--t-lg)" }}>{tierName(t.tier, lang)}</b>
              <span><L ka={`${t.lessons} გაკვეთილი · კვირაში ${t.per_week}`} en={`${t.lessons} lessons · ${t.per_week} a week`} /></span>
              <Dots n={t.lessons} lit={t.lessons - 1} />
              <span><L ka={`გამოიყენე ${Math.round(t.validity_days / 7)} კვირაში`} en={`Use within ${Math.round(t.validity_days / 7)} weeks`} /></span>
              <b style={{ color: "var(--brand-ink)" }}><L ka={`ჩვეულებრივ −${t.default_discount}%`} en={`Usually ${t.default_discount}% off`} /></b>
            </div>
          ))}
        </div>

        {ex && nino && (
          <p className="hold">
            <L ka={`მაგალითი: ${nino.name_ka.split(" ")[0]}სთან (${nino.price_gel} ₾) 12 გაკვეთილი = ${tetri2(ex.total)} ₾, ანუ ${tetri2(ex.perLesson)} ₾ თითო. დაზოგავ ${tetri(ex.savings)} ₾-ს.`}
              en={`Example: with ${nino.name_en.split(" ")[0]} (${nino.price_gel} ₾), 12 lessons = ${tetri2(ex.total)} ₾. That’s ${tetri2(ex.perLesson)} ₾ each, and you save ${tetri(ex.savings)} ₾.`} />
          </p>
        )}

        <section style={{ display: "grid", gap: 10 }}>
          <h2><L ka="როგორ მუშაობს" en="How it works" /></h2>
          <ol className="ticks">
            <li><L ka="აირჩიე მასწავლებელი და პაკეტი. იხდი ერთხელ." en="Pick a tutor and a package. You pay once." /></li>
            <li><L ka="დაჯავშნე გაკვეთილები ბალანსიდან, გადახდის გარეშე, ან აირჩიე კვირის განრიგი." en="Book lessons from your balance with no payment step, or set a weekly schedule." /></li>
            <li><L ka="მასწავლებელი თანხას გაკვეთილ-გაკვეთილ იღებს, თითოეულიდან 24 საათში." en="The tutor is paid lesson by lesson, 24 hours after each one." /></li>
          </ol>
        </section>

        <section className="faq">
          <h2><L ka="წესები" en="The rules" /></h2>
          <details><summary><L ka="რა ხდება, თუ გავაუქმებ?" en="What if I cancel?" /></summary><p><L ka="12 სთ-ით ადრე გაკვეთილი ბრუნდება ბალანსზე. გვიან გაუქმებისას იხარჯება, მაგრამ პირველ ჯერს გპატიობთ." en="Cancel 12 h or more before and the lesson goes back to your balance. Later than that it’s used, but we forgive the first one." /></p></details>
          <details><summary><L ka="მასწავლებელმა თუ გააუქმა?" en="What if the tutor cancels?" /></summary><p><L ka="გაკვეთილი ბრუნდება და ვადა 7 დღით გრძელდება." en="The lesson comes back and you get 7 more days." /></p></details>
          <details><summary><L ka="ვადა ამოიწურება?" en="Do lessons expire?" /></summary><p><L ka="დიახ, ბოლო დღეს 23:59-ზე (თბილისის დრო). ერთხელ შეგიძლია 14 დღით გაგრძელება." en="Yes, at 23:59 Tbilisi time on the last day. You can extend once by 14 days." /></p></details>
          <details><summary><L ka="პირველი გაკვეთილი არ მომეწონა" en="The first lesson wasn’t a fit" /></summary><p><L ka="დანარჩენ გაკვეთილებს სრულად დაგიბრუნებთ." en="We refund all the remaining lessons." /></p></details>
          <details><summary><L ka="ავტომატურად განახლდება?" en="Does it renew automatically?" /></summary><p><L ka="არა. „თვიური“ ერთჯერადი გადახდაა." en="No. Monthly is a one-time payment, not a subscription." /></p></details>
        </section>

        <Link className="btn btn--brand btn--lg" to="/tutors" search={{ pkg: true }} style={{ justifySelf: "start" }}>
          <L ka="მასწავლებლები პაკეტებით" en="Browse tutors with packages" /> →
        </Link>
      </div>
    </Shell>
  );
}
