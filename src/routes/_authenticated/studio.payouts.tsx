import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { L, toast, useLang } from "@/lib/gza";
import { studentsQuery, useStudio } from "@/lib/studio";
import { downloadCsv, gel, moneyQuery, payoutSettingsQuery, TYPE } from "@/lib/money";
import { Section } from "@/components/StudioUI";

export const Route = createFileRoute("/_authenticated/studio/payouts")({
  head: () => ({ meta: [{ title: "Payouts · Gza Studio" }, { name: "description", content: "Bank account, payout schedule and monthly statements." }, { property: "og:title", content: "Payouts · Gza Studio" }, { property: "og:description", content: "Get paid on your schedule." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Payouts,
});

const IBAN = /^GE\d{2}[A-Z]{2}\d{16}$/;

function Payouts() {
  const { tutor } = useStudio();
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const qc = useQueryClient();
  const s = useQuery(payoutSettingsQuery(tutor.id));
  const m = useQuery(moneyQuery(tutor.id));
  const st = useQuery(studentsQuery());
  const [iban, setIban] = useState(""); const [holder, setHolder] = useState("");
  const [sched, setSched] = useState("auto"); const [min, setMin] = useState(0);
  useEffect(() => { if (s.data) { setIban(s.data.iban ?? ""); setHolder(s.data.holder_name ?? ""); setSched(s.data.schedule); setMin(s.data.min_payout_gel); } }, [s.data]);
  const clean = iban.replace(/\s/g, "").toUpperCase();
  const valid = !clean || IBAN.test(clean);
  const changing = !!s.data?.iban && clean !== s.data.iban;

  const save = async () => {
    if (!valid) return toast(tr("IBAN არასწორია (GE + 20 სიმბოლო)", "Invalid IBAN (GE + 20 characters)"));
    if (changing) {
      const pw = window.prompt(tr("ანგარიშის შესაცვლელად შეიყვანე პაროლი", "Enter your password to change the bank account"));
      if (!pw) return;
      const { data: u } = await supabase.auth.getUser();
      const { error: e } = await supabase.auth.signInWithPassword({ email: u.user?.email ?? "", password: pw });
      if (e) return toast(tr("პაროლი არასწორია", "Wrong password"));
    }
    const { error } = await supabase.rpc("save_payout_settings", { _p: { iban: clean, holder_name: holder, schedule: sched, min_payout_gel: min, tax_type: s.data?.tax_type, tax_id: s.data?.tax_id, vat_registered: s.data?.vat_registered } });
    if (error) return toast(tr("ვერ შეინახა", "Couldn’t save"));
    toast(changing ? tr("შენახულია. შემდეგი გადარიცხვა 48 საათით შეჩერდება.", "Saved. Your next payout is held for 48 hours.") : tr("შენახულია", "Saved"));
    qc.invalidateQueries({ queryKey: ["payout-settings"] });
  };

  const names = new Map((st.data ?? []).map((x) => [x.student_id, x.full_name]));
  const months = new Map<string, number>();
  for (const r of m.data?.ledger ?? []) if (r.status === "released") months.set(r.date.slice(0, 7), (months.get(r.date.slice(0, 7)) ?? 0) + r.net);
  const statement = (ym: string) => downloadCsv(`gza-statement-${ym}.csv`, ["date", "student", "type", "gross", "commission", "net"],
    (m.data?.ledger ?? []).filter((r) => r.status === "released" && r.date.startsWith(ym)).map((r) => [r.date.slice(0, 10), names.get(r.student_id) ?? "", TYPE[r.type][1], r.gross, r.commission, r.net]));

  return (
    <div className="st-grid">
      <Section title={<L ka="გადახდის მეთოდი" en="Payout method" />}>
        <div style={{ display: "grid", gap: 12 }}>
          <label style={{ display: "grid", gap: 4 }}><b>IBAN</b>
            <input value={iban} onChange={(e) => setIban(e.target.value)} placeholder="GE00 TB00 0000 0000 0000 00" aria-invalid={!valid} />
            {!valid && <small style={{ color: "var(--danger, #c0392b)" }}><L ka="ქართული IBAN: GE, 2 ციფრი, ბანკის კოდი, 16 ციფრი" en="Georgian IBAN: GE, 2 digits, bank code, 16 digits" /></small>}
          </label>
          <label style={{ display: "grid", gap: 4 }}><b><L ka="ანგარიშის მფლობელი" en="Account holder" /></b>
            <input value={holder} onChange={(e) => setHolder(e.target.value)} />
            <small className="muted"><L ka="უნდა ემთხვეოდეს დადასტურებულ პირადობას." en="Must match your verified ID." /></small>
          </label>
          <div><b><L ka="განრიგი" en="Schedule" /></b>
            <div className="seg" style={{ marginTop: 6 }}>
              <button type="button" aria-pressed={sched === "auto"} onClick={() => setSched("auto")}><L ka="ყოველი გაკვეთილის შემდეგ (24 სთ)" en="After each lesson (24 h)" /></button>
              <button type="button" aria-pressed={sched === "weekly"} onClick={() => setSched("weekly")}><L ka="კვირაში ერთხელ (ორშ.)" en="Weekly (Mondays)" /></button>
            </div>
          </div>
          <label className="check"><input type="checkbox" checked={min === 50} onChange={(e) => setMin(e.target.checked ? 50 : 0)} /> <L ka="მინიმალური გადარიცხვა 50 ₾" en="Minimum payout 50 ₾" /></label>
          {s.data?.hold_until && Date.parse(s.data.hold_until) > Date.now() && <div className="chat__warn"><L ka={`ანგარიში შეიცვალა — გადარიცხვები შეჩერებულია ${new Date(s.data.hold_until).toLocaleString()}-მდე.`} en={`Bank account changed — payouts on hold until ${new Date(s.data.hold_until).toLocaleString()}.`} /></div>}
          <button className="btn btn--brand" type="button" onClick={save}><L ka="შენახვა" en="Save" /></button>
        </div>
      </Section>
      <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
        <Section title={<L ka="გადარიცხვების ისტორია" en="Payout history" />}>
          <p className="muted"><L ka="ბანკში გადარიცხვები ჩაირთვება, როცა ბანკთან ინტეგრაცია დასრულდება. მანამდე თანხები „ხელმისაწვდომში“ გროვდება." en="Bank transfers start once the bank integration is live. Until then, money collects as “Available”." /></p>
        </Section>
        <Section title={<L ka="თვიური ამონაწერები" en="Monthly statements" />}>
          {!months.size && <p className="muted"><L ka="ჯერ არაფერია." en="Nothing yet." /></p>}
          <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: 6 }}>
            {[...months].sort((a, b) => b[0].localeCompare(a[0])).map(([ym, v]) => (
              <li key={ym} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><span>{ym} · <b>{gel(v)}</b></span><button className="btn btn--sm" type="button" onClick={() => statement(ym)}>CSV</button></li>
            ))}
          </ul>
        </Section>
      </div>
    </div>
  );
}
