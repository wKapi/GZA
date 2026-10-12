import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { L, useLang } from "@/lib/gza";
import { studentsQuery, useStudio } from "@/lib/studio";
import { COMMISSION, downloadCsv, gel, moneyQuery, STATUS, TYPE, type LedgerRow } from "@/lib/money";
import { Section } from "@/components/StudioUI";

export const Route = createFileRoute("/_authenticated/studio/earnings")({
  head: () => ({ meta: [{ title: "Earnings · Gza Studio" }, { name: "description", content: "Balances, ledger and 30-day income forecast." }, { property: "og:title", content: "Earnings · Gza Studio" }, { property: "og:description", content: "Every lari, explained." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Earnings,
});

function Earnings() {
  const { tutor } = useStudio();
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const q = useQuery(moneyQuery(tutor.id));
  const st = useQuery(studentsQuery());
  const names = new Map((st.data ?? []).map((s) => [s.student_id, s.full_name]));
  const [f, setF] = useState<"all" | LedgerRow["status"]>("all");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<LedgerRow | null>(null);
  const ledger = q.data?.ledger ?? [];
  const yearStart = Date.UTC(new Date().getUTCFullYear(), 0, 1);
  const sum = (rs: LedgerRow[]) => rs.reduce((s, r) => s + r.net, 0);
  const released = ledger.filter((r) => r.status === "released");
  const held = ledger.filter((r) => r.status === "held");
  const sched = ledger.filter((r) => r.status === "scheduled");
  // forecast: confirmed future single lessons not yet in ledger as scheduled + package allocations
  const in30 = Date.now() + 30 * 86400_000;
  const future = (q.data?.bookings ?? []).filter((b) => b.status === "confirmed" && Date.parse(b.starts_at) > Date.now() && Date.parse(b.starts_at) < in30);
  const fc = future.reduce((s, b) => s + (b.alloc_tetri ? b.alloc_tetri / 100 : b.price_gel) * (1 - COMMISSION), 0);
  const rows = ledger.filter((r) => (f === "all" || r.status === f) && (!search || (names.get(r.student_id) ?? "").toLowerCase().includes(search.toLowerCase())));
  const nm = (id: string) => names.get(id) ?? tr("მოსწავლე", "Student");

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="stats">
        {([
          ["ხელმისაწვდომი", "Available for payout", sum(released)],
          ["ესქროუში (24 სთ-ში)", "In escrow (releases within 24 h)", sum(held)],
          ["დაგეგმილი (პაკეტები)", "Scheduled (package lessons)", sum(sched)],
          ["ამ წელს გამომუშავებული", "Earned this year", sum(released.filter((r) => Date.parse(r.date) >= yearStart))],
        ] as const).map(([ka, en, v]) => <div className="stat" key={en}><small>{tr(ka, en)}</small><b>{gel(v)}</b></div>)}
      </div>
      <Section title={<L ka="პროგნოზი — მომდევნო 30 დღე" en="Forecast — next 30 days" />}>
        <p style={{ fontSize: 20 }}><b>{gel(fc * 0.9)} – {gel(fc)}</b></p>
        <p className="muted" style={{ fontSize: 13 }}><L ka={`${future.length} დაჯავშნილი გაკვეთილიდან. ქვედა ზღვარი ითვალისწინებს ~10% გაუქმებას.`} en={`From ${future.length} booked lessons. The lower bound allows for ~10% cancellations.`} /></p>
      </Section>
      <Section title={<L ka="ჟურნალი" en="Ledger" />} right={
        <button className="btn btn--sm" type="button" onClick={() => downloadCsv("gza-earnings.csv", ["date", "student", "type", "gross", "commission", "net", "status"], rows.map((r) => [r.date.slice(0, 10), nm(r.student_id), TYPE[r.type][1], r.gross, r.commission, r.net, STATUS[r.status][1]]))}>CSV</button>
      }>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
          {(["all", "released", "held", "scheduled", "refunded", "disputed"] as const).map((k) => (
            <button key={k} type="button" className="chip" aria-pressed={f === k} onClick={() => setF(k)}>{k === "all" ? tr("ყველა", "All") : tr(...STATUS[k])}</button>
          ))}
          <input style={{ flex: "1 1 160px" }} placeholder={tr("მოსწავლის ძებნა", "Search student")} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {!rows.length ? <p className="muted"><L ka="ჩანაწერები ჯერ არ არის." en="No entries yet." /></p> : (
          <div style={{ overflowX: "auto" }}>
            <table className="tbl" style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
              <thead><tr style={{ textAlign: "left" }}>{[["თარიღი", "Date"], ["მოსწავლე", "Student"], ["ტიპი", "Type"], ["ბრუტო", "Gross"], ["საკომისიო", "Commission"], ["წმინდა", "Net"], ["სტატუსი", "Status"]].map(([ka, en]) => <th key={en} style={{ padding: 6 }}>{tr(ka!, en!)}</th>)}</tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} onClick={() => setOpen(r)} style={{ cursor: "pointer", borderTop: "1px solid var(--line)" }}>
                    <td style={{ padding: 6 }}>{new Date(r.date).toLocaleDateString()}</td><td style={{ padding: 6 }}>{nm(r.student_id)}</td>
                    <td style={{ padding: 6 }}>{tr(...TYPE[r.type])}</td><td style={{ padding: 6 }}>{gel(r.gross)}</td>
                    <td style={{ padding: 6 }}>−{gel(r.commission)}</td><td style={{ padding: 6 }}><b>{gel(r.net)}</b></td>
                    <td style={{ padding: 6 }}><span className="pill">{tr(...STATUS[r.status])}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
      {open && (
        <div className="pal-scrim" onClick={() => setOpen(null)}>
          <div className="pal" role="dialog" aria-label={tr("დეტალები", "Details")} onClick={(e) => e.stopPropagation()} style={{ padding: 20 }}>
            <h3 style={{ marginTop: 0 }}>{nm(open.student_id)} · {tr(...TYPE[open.type])}</h3>
            <p>{new Date(open.date).toLocaleString()}</p>
            <p style={{ fontSize: 20, fontFamily: "var(--f-mono, monospace)" }}>{open.gross.toFixed(2)} − {Math.round((open.commission / (open.gross || 1)) * 100)}% = <b>{open.net.toFixed(2)} ₾</b></p>
            <p className="muted">{tr(...STATUS[open.status])}{open.status === "held" && open.releasesAt ? ` · ${tr("გათავისუფლდება", "releases")} ${new Date(open.releasesAt).toLocaleString()}` : ""}</p>
            <button className="btn" type="button" onClick={() => setOpen(null)}><L ka="დახურვა" en="Close" /></button>
          </div>
        </div>
      )}
    </div>
  );
}
