import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { L } from "@/lib/gza";
import { Section } from "@/components/StudioUI";
import { NewTicket, SupportDesk } from "@/components/SupportDesk";

export const Route = createFileRoute("/_authenticated/studio/support")({
  head: () => ({ meta: [{ title: "Support · Gza Studio" }, { name: "description", content: "Contact Gza support and track your tickets." }, { property: "og:title", content: "Support · Gza Studio" }, { property: "og:description", content: "Help within 24 hours." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Support,
});

function Support() {
  const [urgent, setUrgent] = useState(false);
  return (
    <div className="st-grid">
      <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
        <Section title={urgent ? <L ka="უსაფრთხოების პრობლემა" en="Report a safety issue" /> : <L ka="ახალი მოთხოვნა" en="New ticket" />}
          right={<button className="btn btn--sm" type="button" onClick={() => setUrgent(!urgent)} aria-pressed={urgent}>{urgent ? <L ka="ჩვეულებრივი" en="Normal ticket" /> : <L ka="⚠ უსაფრთხოება" en="⚠ Safety issue" />}</button>}>
          {urgent && <div className="chat__warn" style={{ marginBottom: 10 }}><L ka="უსაფრთხოების მოთხოვნები სიის თავში ხვდება. თუ საფრთხე გემუქრება, დარეკე 112." en="Safety tickets go to the top of the queue. If you're in danger, call 112." /></div>}
          <NewTicket key={String(urgent)} urgentPreset={urgent} />
          <p style={{ color: "var(--muted)", fontSize: 13, marginTop: 8 }}><L ka="ჩვეულებრივ ვპასუხობთ 24 საათში." en="We usually reply within 24 hours." /></p>
        </Section>
        <Section title={<L ka="სასარგებლო" en="Helpful links" />}>
          <ul style={{ display: "grid", gap: 6 }}>
            <li><Link to="/studio/academy"><L ka="გზის აკადემია" en="Gza Academy" /></Link></li>
            <li><Link to="/studio/lessons"><L ka="დავები და გაუქმებები — გაკვეთილები" en="Disputes and cancellations — Lessons" /></Link></li>
            <li><a href="/#faq"><L ka="ხშირი კითხვები" en="FAQ" /></a></li>
          </ul>
        </Section>
      </div>
      <Section title={<L ka="ჩემი მოთხოვნები" en="My tickets" />}><SupportDesk /></Section>
    </div>
  );
}
