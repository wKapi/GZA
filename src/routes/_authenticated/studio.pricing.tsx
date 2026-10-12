import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { L, toast, useLang } from "@/lib/gza";
import { studioDataQuery, useStudio } from "@/lib/studio";
import { Section } from "@/components/StudioUI";

export const Route = createFileRoute("/_authenticated/studio/pricing")({
  head: () => ({ meta: [{ title: "Pricing · Gza Studio" }, { name: "description", content: "Set your lesson price with projected income and market benchmarks." }, { property: "og:title", content: "Pricing · Gza Studio" }, { property: "og:description", content: "Price with confidence." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Pricing,
});

const pct = (xs: number[], p: number) => { if (!xs.length) return 0; const s = xs.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1) + 0.5))] ?? 0; };

function Pricing() {
  const { tutor } = useStudio();
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const qc = useQueryClient();
  const d = useQuery(studioDataQuery(tutor.id));
  const peers = useQuery({
    queryKey: ["peer-prices", tutor.category],
    queryFn: async () => (await supabase.from("tutors").select("price_gel").eq("category", tutor.category).eq("status", "live")).data ?? [],
  });
  const [price, setPrice] = useState(tutor.price_gel);
  const since = Date.now() - 28 * 86400_000;
  const done = (d.data?.bookings ?? []).filter((b) => ["completed", "confirmed"].includes(b.status) && new Date(b.starts_at).getTime() >= since && new Date(b.starts_at).getTime() <= Date.now());
  const perWeek = done.length / 4;
  const monthly = Math.round(price * perWeek * 4.33 * 0.85);
  const prices = (peers.data ?? []).map((p) => p.price_gel);
  const enough = prices.length >= 5;
  const [p25, p50, p75] = [pct(prices, 0.25), pct(prices, 0.5), pct(prices, 0.75)];
  const lo = Math.min(10, p25), hi = Math.max(p75 * 1.3, price + 10, 60);
  const pos = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`;
  const cool = tutor.price_changed_at ? new Date(new Date(tutor.price_changed_at).getTime() + 14 * 86400_000) : null;
  const locked = !!cool && cool.getTime() > Date.now();
  const rec = !enough ? null : Number(tutor.rating_avg) >= 4.8 && tutor.rating_count >= 10 && price < p75
    ? tr("მაღალი შეფასება გაქვს — შეგიძლია ფასი 75-ე პროცენტილამდე აწიო.", "Your rating is strong — you can move toward the 75th percentile.")
    : price > p75 && tutor.rating_count < 5
      ? tr("ფასი ბაზარზე მაღალია, შეფასებები კი ცოტა. მედიანასთან ახლოს მეტ საცდელ ჯავშანს მიიღებ.", "You're above market with few reviews yet. Closer to the median usually brings more trials.")
      : tr("ფასი ბაზრის დიაპაზონშია.", "Your price sits within the market range.");

  const save = async () => {
    const { error } = await supabase.rpc("set_my_price", { _price: price });
    if (error) return toast(error.message.includes("cooldown") ? tr("ფასს 14 დღეში ერთხელ ცვლი", "Price can change once every 14 days") : tr("ფასი 10–500 ₾", "Price must be 10–500 ₾"));
    toast(tr("ახალი ფასი ახალ ჯავშნებზე მოქმედებს. პაკეტები ძველ ფასზე რჩება.", "New price applies to new bookings. Existing packages keep their price."));
    qc.invalidateQueries({ queryKey: ["studio-tutor"] }); qc.invalidateQueries({ queryKey: ["tutors"] });
  };

  return (
    <div className="st-grid">
      <Section title={<L ka="შენი ფასი" en="Your price" />} right={<b style={{ fontSize: 28 }}>{price} ₾</b>}>
        <input type="range" min={10} max={200} step={1} value={price} disabled={locked} onChange={(e) => setPrice(Number(e.target.value))} aria-label={tr("ფასი", "Price")} style={{ width: "100%" }} />
        <p style={{ fontSize: 18 }}>
          <L ka={<>{price} ₾-ად, კვირაში {perWeek.toFixed(1)} გაკვეთილით, თვეში დაახლ. <b>{monthly.toLocaleString()} ₾</b> გამოიმუშავებ.</>}
            en={<>At {price} ₾, with your current {perWeek.toFixed(1)} lessons/week, you'd earn about <b>{monthly.toLocaleString()} ₾/month</b>.</>} />
        </p>
        <p className="muted" style={{ fontSize: 13 }}><L ka="ბოლო 4 კვირის გაკვეთილებით, 15% საკომისიოს შემდეგ." en="Based on the last 4 weeks of lessons, after the 15% commission." /></p>
        <ul className="muted" style={{ fontSize: 14 }}>
          <li><L ka="ახალი ფასი მხოლოდ ახალ ჯავშნებზე მოქმედებს." en="The new price applies to new bookings only." /></li>
          <li><L ka="ნაყიდი პაკეტები ძველ ფასზე რჩება." en="Packages already bought keep their locked price." /></li>
          <li><L ka="ფასის შეცვლა 14 დღეში ერთხელ." en="One price change every 14 days." /></li>
        </ul>
        {locked && <div className="chat__warn"><L ka={`შემდეგი ცვლილება შესაძლებელია ${cool!.toLocaleDateString()}-დან.`} en={`Next change possible from ${cool!.toLocaleDateString()}.`} /></div>}
        <button className="btn btn--brand" type="button" disabled={locked || price === tutor.price_gel} onClick={save}><L ka="ფასის შენახვა" en="Save price" /></button>
      </Section>
      <Section title={<L ka="ბაზრის შედარება" en="Market benchmark" />}>
        {!enough ? (
          <p className="muted"><L ka="ამ კატეგორიაში ჯერ საკმარისი მასწავლებელი არ არის ანონიმური შედარებისთვის." en="Not enough tutors in your category yet for an anonymous comparison." /></p>
        ) : (
          <>
            <div style={{ position: "relative", height: 44, margin: "18px 0" }}>
              <div style={{ position: "absolute", top: 18, left: 0, right: 0, height: 8, background: "var(--line)", borderRadius: 4 }} />
              <div style={{ position: "absolute", top: 18, left: pos(p25), width: `calc(${pos(p75)} - ${pos(p25)})`, height: 8, background: "color-mix(in oklab, var(--brand) 35%, transparent)", borderRadius: 4 }} />
              <div style={{ position: "absolute", top: 8, left: pos(p50), width: 2, height: 28, background: "var(--ink)" }} />
              <div style={{ position: "absolute", top: 12, left: `calc(${pos(price)} - 10px)`, width: 20, height: 20, borderRadius: 10, background: "var(--brand)", border: "3px solid var(--paper)" }} title={tr("შენ", "You")} />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }} className="muted">
              <span>25%: {p25} ₾</span><span><L ka="მედიანა" en="Median" />: {p50} ₾</span><span>75%: {p75} ₾</span>
            </div>
            <p style={{ marginTop: 12 }}>{rec}</p>
            <p className="muted" style={{ fontSize: 13 }}><L ka={`${prices.length} მასწავლებელი შენს კატეგორიაში, სახელების გარეშე.`} en={`${prices.length} tutors in your category, no names shown.`} /></p>
          </>
        )}
      </Section>
    </div>
  );
}
