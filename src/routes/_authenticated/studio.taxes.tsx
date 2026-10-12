import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { L, toast, useLang } from "@/lib/gza";
import { studentsQuery, useStudio } from "@/lib/studio";
import { downloadCsv, gel, moneyQuery, payoutSettingsQuery } from "@/lib/money";
import { Section } from "@/components/StudioUI";

export const Route = createFileRoute("/_authenticated/studio/taxes")({
  head: () => ({ meta: [{ title: "Taxes · Gza Studio" }, { name: "description", content: "Tax profile and income summaries for Georgian reporting." }, { property: "og:title", content: "Taxes · Gza Studio" }, { property: "og:description", content: "Income reports, ready to file." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Taxes,
});

function Taxes() {
  const { tutor } = useStudio();
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const qc = useQueryClient();
  const s = useQuery(payoutSettingsQuery(tutor.id));
  const m = useQuery(moneyQuery(tutor.id));
  const st = useQuery(studentsQuery());
  const [type, setType] = useState("individual"); const [taxId, setTaxId] = useState(""); const [vat, setVat] = useState(false);
  const [year, setYear] = useState(new Date().getUTCFullYear());
  useEffect(() => { if (s.data) { setType(s.data.tax_type); setTaxId(s.data.tax_id ?? ""); setVat(s.data.vat_registered); } }, [s.data]);

  const rows = (m.data?.ledger ?? []).filter((r) => r.status === "released" && r.date.startsWith(String(year)));
  const months = Array.from({ length: 12 }, (_, i) => { const k = `${year}-${String(i + 1).padStart(2, "0")}`; const rs = rows.filter((r) => r.date.startsWith(k)); return { k, gross: rs.reduce((a, r) => a + r.gross, 0), net: rs.reduce((a, r) => a + r.net, 0), n: rs.length }; });
  const names = new Map((st.data ?? []).map((x) => [x.student_id, x.full_name]));
  const perStudent = new Map<string, number>();
  for (const r of rows) perStudent.set(r.student_id, (perStudent.get(r.student_id) ?? 0) + r.net);
  const total = rows.reduce((a, r) => a + r.net, 0);
  const years = [...new Set((m.data?.ledger ?? []).map((r) => Number(r.date.slice(0, 4))))].concat(new Date().getUTCFullYear()).filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => b - a);

  const save = async () => {
    const d = s.data;
    const { error } = await supabase.rpc("save_payout_settings", { _p: { iban: d?.iban ?? "", holder_name: d?.holder_name ?? "", schedule: d?.schedule ?? "auto", min_payout_gel: d?.min_payout_gel ?? 0, tax_type: type, tax_id: taxId, vat_registered: vat } });
    if (error) return toast(tr("ვერ შეინახა", "Couldn’t save"));
    toast(tr("შენახულია", "Saved")); qc.invalidateQueries({ queryKey: ["payout-settings"] });
  };

  return (
    <div className="st-grid">
      <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
        <Section title={<L ka="საგადასახადო პროფილი" en="Tax profile" />}>
          <div style={{ display: "grid", gap: 12 }}>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {([["individual", "ფიზიკური პირი", "Individual"], ["sole_proprietor", "ინდ. მეწარმე", "Sole proprietor"], ["company", "კომპანია", "Company"]] as const).map(([k, ka, en]) => (
                <button key={k} type="button" className="chip" aria-pressed={type === k} onClick={() => setType(k)}>{tr(ka, en)}</button>
              ))}
            </div>
            <label style={{ display: "grid", gap: 4 }}><b><L ka="საიდენტიფიკაციო / პირადი ნომერი" en="Tax ID / personal number" /></b><input value={taxId} maxLength={20} onChange={(e) => setTaxId(e.target.value)} /></label>
            <label className="check"><input type="checkbox" checked={vat} onChange={(e) => setVat(e.target.checked)} /> <L ka="დღგ-ის გადამხდელი" en="VAT registered" /></label>
            <button className="btn btn--brand" type="button" onClick={save}><L ka="შენახვა" en="Save" /></button>
          </div>
        </Section>
        <Section title={<L ka="საინფორმაციოდ" en="Good to know" />}>
          <p className="muted" style={{ fontSize: 14 }}><L ka="საქართველოში მცირე მეწარმის სტატუსით შემოსავალი შეიძლება 1%-ით დაიბეგროს გარკვეული ზღვრის ფარგლებში; დეკლარაცია ყოველთვიურად ივსება rs.ge-ზე. ეს მხოლოდ ინფორმაციაა და არა საგადასახადო რჩევა." en="In Georgia, small-business status can tax turnover at 1% up to a threshold, with monthly declarations on rs.ge. Informational only, not tax advice." /></p>
        </Section>
      </div>
      <Section title={<L ka="შემოსავლის შეჯამება" en="Income summary" />} right={
        <select value={year} onChange={(e) => setYear(Number(e.target.value))} aria-label={tr("წელი", "Year")}>{years.map((y) => <option key={y}>{y}</option>)}</select>
      }>
        <p style={{ fontSize: 22 }}><b>{gel(total)}</b> <span className="muted" style={{ fontSize: 14 }}><L ka="წმინდა, გათავისუფლებული" en="net, released" /></span></p>
        <table style={{ width: "100%", fontSize: 14, borderCollapse: "collapse" }}>
          <thead><tr style={{ textAlign: "left" }}><th><L ka="თვე" en="Month" /></th><th><L ka="გაკვ." en="Lessons" /></th><th><L ka="ბრუტო" en="Gross" /></th><th><L ka="წმინდა" en="Net" /></th></tr></thead>
          <tbody>{months.map((x) => <tr key={x.k} style={{ borderTop: "1px solid var(--line)" }}><td style={{ padding: 4 }}>{x.k}</td><td>{x.n}</td><td>{gel(x.gross)}</td><td>{gel(x.net)}</td></tr>)}</tbody>
        </table>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
          <button className="btn btn--sm" type="button" onClick={() => downloadCsv(`gza-income-${year}.csv`, ["month", "lessons", "gross_gel", "net_gel"], months.map((x) => [x.k, x.n, x.gross.toFixed(2), x.net.toFixed(2)]))}><L ka="წლიური CSV" en="Annual CSV" /></button>
          <button className="btn btn--sm" type="button" onClick={() => downloadCsv(`gza-rsge-${year}.csv`, ["თარიღი", "გადამხდელი", "თანხა_ლარი", "საიდ_ნომერი"], rows.map((r) => [r.date.slice(0, 10), names.get(r.student_id) ?? "", r.gross.toFixed(2), taxId]))}><L ka="rs.ge ფორმატი" en="rs.ge format" /></button>
        </div>
        <h3 style={{ marginTop: 16 }}><L ka="მოსწავლეების მიხედვით" en="Per student" /></h3>
        <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: 4 }}>
          {[...perStudent].sort((a, b) => b[1] - a[1]).map(([id, v]) => <li key={id} style={{ display: "flex", justifyContent: "space-between" }}><span>{names.get(id) ?? tr("მოსწავლე", "Student")}</span><b>{gel(v)}</b></li>)}
          {!perStudent.size && <li className="muted"><L ka="ჯერ არაფერია." en="Nothing yet." /></li>}
        </ul>
      </Section>
    </div>
  );
}
