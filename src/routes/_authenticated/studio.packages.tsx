import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { L, toast, useLang } from "@/lib/gza";
import { studentsQuery, useStudio } from "@/lib/studio";
import { Ava, Section } from "@/components/StudioUI";
import { PackagesSettings } from "./teach";

export const Route = createFileRoute("/_authenticated/studio/packages")({
  head: () => ({ meta: [{ title: "Packages · Gza Studio" }, { name: "description", content: "Package offers, settings and opportunities." }, { property: "og:title", content: "Packages · Gza Studio" }, { property: "og:description", content: "Sell lessons on a rhythm." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Packages,
});


function Packages() {
  const { tutor } = useStudio();
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const st = useQuery(studentsQuery());
  const nq = useQuery({ queryKey: ["nudges", tutor.id, "package_offer"], queryFn: async () => (await supabase.from("studio_nudges").select("student_id,sent_at").eq("tutor_id", tutor.id).eq("kind", "package_offer")).data ?? [] });
  const sent: Record<string, string> = Object.fromEntries((nq.data ?? []).map((n) => [n.student_id, n.sent_at]));
  const opps = (st.data ?? []).filter((s) => s.lessons_done >= 3 && !s.has_package);
  const extra = Math.round(tutor.price_gel * 8 * 0.9 * 0.85);

  const offer = async (id: string, name: string) => {
    const url = `${window.location.origin}/tutors/${tutor.slug}?tab=packages`;
    const body = tr(`${name.split(" ")[0]}, რადგან რეგულარულად ვმეცადინეობთ, პაკეტით უფრო იაფი გამოგივა და დროსაც დაგიცავს. აქ ნახე: ${url} (შეთავაზება 7 დღე მოქმედებს)`,
      `${name.split(" ")[0]}, since we meet regularly, a package saves you money and locks in your times. Take a look: ${url} (offer valid for 7 days)`);
    const { error } = await supabase.rpc("send_message", { _tutor: tutor.id, _student: id, _body: body });
    if (error) return toast(tr("ვერ გაიგზავნა", "Couldn’t send"));
    await supabase.from("studio_nudges").upsert({ tutor_id: tutor.id, student_id: id, kind: "package_offer", sent_at: new Date().toISOString() }); nq.refetch();
    toast(tr("შეთავაზება გაიგზავნა", "Offer sent"));
  };

  return (
    <div className="st-grid">
      <Section title={<L ka="პაკეტების შესაძლებლობები" en="Package opportunities" />} right={<span className="pill">{opps.length}</span>}>
        <p className="muted"><L ka="მოსწავლეები 3+ გაკვეთილით, პაკეტის გარეშე. რეკომენდებული: 8 გაკვეთილი." en="Students with 3+ lessons and no package. Suggested: 8 lessons." /></p>
        {!opps.length && <p className="muted"><L ka="ამჟამად არავინ." en="No one right now." /></p>}
        <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: 8 }}>
          {opps.map((s) => (
            <li key={s.student_id} style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <Ava name={s.full_name} sm />
              <div style={{ flex: 1 }}><b>{s.full_name}</b><div className="muted" style={{ fontSize: 13 }}>{s.lessons_done} <L ka="გაკვ." en="lessons" /> · <L ka={`დაახლ. +${extra} ₾`} en={`about +${extra} ₾`} /></div></div>
              {sent[s.student_id] ? <span className="pill"><L ka="გაგზავნილია" en="Sent" /> {new Date(sent[s.student_id]!).toLocaleDateString()}</span>
                : <button className="btn btn--sm btn--brand" type="button" onClick={() => offer(s.student_id, s.full_name)}><L ka="პაკეტის შეთავაზება" en="Offer package" /></button>}
            </li>
          ))}
        </ul>
      </Section>
      <Section title={<L ka="პაკეტების პარამეტრები" en="Package settings" />}>
        <PackagesSettings tutor={tutor} />
      </Section>
    </div>
  );
}
