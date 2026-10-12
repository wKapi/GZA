import { L, useLang } from "@/lib/gza";
import { tetri, tetri2, tierName, type TutorOffer } from "@/lib/packages";

export function Ring({ total, done, scheduled, size = 56, dim }: { total: number; done: number; scheduled: number; size?: number; dim?: boolean }) {
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  const a = (n: number) => `${(Math.min(n, total) / total) * c} ${c}`;
  return (
    <span className={`ring${dim ? " ring--dim" : ""}`} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} className="ring__bg" />
        <circle cx={size / 2} cy={size / 2} r={r} className="ring__sch" strokeDasharray={a(done + scheduled)} />
        <circle cx={size / 2} cy={size / 2} r={r} className="ring__done" strokeDasharray={a(done)} />
      </svg>
      <b className="num">{done}/{total}</b>
    </span>
  );
}

/** Radio list of package tiers, with the single lesson row on top for comparison. */
export function PackageOptions({
  single, offers, value, onChange,
}: { single: number; offers: TutorOffer[]; value: string; onChange: (tier: string) => void }) {
  const lang = useLang();
  return (
    <div className="pkopts" role="radiogroup" aria-label={lang === "ka" ? "პაკეტები" : "Packages"}>
      <div className="pkopt pkopt--single">
        <span><L ka="ერთი გაკვეთილი" en="Single lesson" /></span>
        <b className="num">{single} ₾</b>
      </div>
      {offers.map((o) => {
        const on = value === o.tier.tier;
        return (
          <button key={o.tier.tier} type="button" role="radio" aria-checked={on} className="pkopt" onClick={() => onChange(o.tier.tier)}>
            <span className="pkopt__h">
              <b>{tierName(o.tier.tier, lang)}</b> · <L ka={`${o.tier.lessons} გაკვეთილი`} en={`${o.tier.lessons} lessons`} />
              {o.tier.best_value && <span className="pkbadge"><L ka="საუკეთესო ფასი" en="Best value" /></span>}
            </span>
            <span className="pkopt__p num">{tetri2(o.q.perLesson)} ₾ <small>/ <L ka="გაკვეთილი" en="lesson" /></small></span>
            <span className="pkopt__m">
              <L ka={`სულ ${tetri2(o.q.total)} ₾`} en={`Total ${tetri2(o.q.total)} ₾`} />
              {o.q.savings > 0 && <span className="pksave"><L ka={`დაზოგე ${tetri(o.q.savings)} ₾ (${o.discount}%)`} en={`Save ${tetri(o.q.savings)} ₾ (${o.discount}%)`} /></span>}
            </span>
            <span className="pkopt__v"><L ka={`გამოიყენე ${Math.round(o.tier.validity_days / 7)} კვირაში`} en={`Use within ${Math.round(o.tier.validity_days / 7)} weeks`} /></span>
            <i className="pkopt__chk" aria-hidden="true">✓</i>
          </button>
        );
      })}
    </div>
  );
}

export function PackageCompare({ offers }: { offers: TutorOffer[] }) {
  const lang = useLang();
  return (
    <div className="pkcmp">
      {offers.map((o) => (
        <div key={o.tier.tier} className={`pkcmp__c${o.tier.best_value ? " best" : ""}`}>
          {o.tier.best_value && <span className="pkbadge"><L ka="საუკეთესო ფასი" en="Best value" /></span>}
          <b>{tierName(o.tier.tier, lang)}</b>
          <span><L ka={`${o.tier.lessons} გაკვეთილი · კვირაში ${o.tier.per_week}`} en={`${o.tier.lessons} lessons · ${o.tier.per_week} a week`} /></span>
          <span className="pkopt__p num">{tetri2(o.q.perLesson)} ₾</span>
          <small><L ka={`სულ ${tetri2(o.q.total)} ₾ · −${o.discount}%`} en={`${tetri2(o.q.total)} ₾ total · −${o.discount}%`} /></small>
        </div>
      ))}
    </div>
  );
}

export function Dots({ n, lit }: { n: number; lit: number }) {
  return (
    <svg viewBox={`0 0 ${n * 20 + 10} 30`} width={Math.min(260, n * 20 + 10)} aria-hidden="true">
      <path className="route" d={`M5 15 H ${n * 20 - 5}`} style={{ strokeWidth: 3 }} />
      {Array.from({ length: n }, (_, i) => (
        <circle key={i} cx={10 + i * 20} cy={15} r={i === n - 1 ? 6 : 4} className={i < lit ? "dot on" : i === n - 1 ? "dot last" : "dot"} />
      ))}
    </svg>
  );
}
