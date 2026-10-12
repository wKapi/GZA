import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { L, Shell, useLang } from "@/lib/gza";
import { asChecks, asItems, openResource } from "@/lib/teach";
import { Trend } from "@/components/Trend";
import "@/gza/studio.css";

export const Route = createFileRoute("/_authenticated/plan")({
  head: () => ({ meta: [{ title: "My plan · Gza" }, { name: "description", content: "Your learning plan, progress and materials." }, { property: "og:title", content: "My plan · Gza" }, { property: "og:description", content: "Your learning plan on Gza." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: MyPlan,
});

function MyPlan() {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const { user } = Route.useRouteContext();
  const q = useQuery({
    queryKey: ["my-plan", user.id],
    queryFn: async () => {
      const [{ data: plans }, { data: shares }] = await Promise.all([
        supabase.from("plans").select("*, tutor:tutors(name_ka,name_en)").eq("student_id", user.id).order("updated_at", { ascending: false }),
        supabase.from("resource_shares").select("resource:resources(*)").eq("student_id", user.id),
      ]);
      return { plans: plans ?? [], res: (shares ?? []).map((s) => s.resource).filter(Boolean) };
    },
  });
  return (
    <Shell>
      <div className="wrap" style={{ maxWidth: 820, display: "grid", gap: 16 }}>
        <h1><L ka={<>ჩემი <em>გეგმა</em></>} en={<>My <em>plan</em></>} /></h1>
        <p><Link className="lnk" to="/homework"><L ka="დავალებები →" en="Homework →" /></Link></p>
        {q.isLoading ? <div className="skel" style={{ minHeight: 200 }} /> : !q.data?.plans.length ? (
          <div className="empty"><b><L ka="გეგმა ჯერ არ გაქვს" en="No plan yet" /></b><p><L ka="მასწავლებელი აქ დაგიმატებს შენს სასწავლო გეგმას." en="Your tutor will add your learning plan here." /></p></div>
        ) : q.data.plans.map((p) => {
          const items = asItems(p.items); const done = items.filter((x) => x.done).length;
          const checks = asChecks(p.checkpoints);
          return (
            <section key={p.id} className="card" style={{ display: "grid", gap: 12 }}>
              <div><h2 style={{ fontSize: "1.4rem" }}>{p.title}</h2><small style={{ color: "var(--muted)" }}>{p.tutor ? tr(p.tutor.name_ka, p.tutor.name_en) : ""}{p.target ? ` · ${tr("მიზანი", "Target")}: ${p.target}` : ""}{p.target_date ? ` · ${p.target_date}` : ""}</small></div>
              <div><b>{tr(`გაკვეთილი ${Math.min(done + 1, items.length)} / ${items.length}`, `Lesson ${Math.min(done + 1, items.length)} of ${items.length}`)}</b>
                <div className="goal" style={{ marginTop: 6 }}><i style={{ width: `${items.length ? (done / items.length) * 100 : 0}%` }} /></div></div>
              {checks.length > 0 && <Trend checks={checks} />}
              <div className="checklist">
                {items.map((x, i) => <div key={i} className={x.done ? "done" : ""}><i>{x.done ? "✓" : i + 1}</i><span>{x.title}{x.goal ? <small style={{ color: "var(--muted)" }}> — {x.goal}</small> : null}</span></div>)}
              </div>
            </section>
          );
        })}
        {(q.data?.res.length ?? 0) > 0 && (
          <section className="card" style={{ display: "grid", gap: 8 }}>
            <h2 style={{ fontSize: "1.3rem" }}><L ka="მასალები" en="Materials" /></h2>
            {q.data!.res.map((r) => r && (
              r.kind === "text" ? <details key={r.id}><summary>📝 {r.title}</summary><p style={{ whiteSpace: "pre-wrap" }}>{r.body}</p></details>
                : <button key={r.id} type="button" className="btn btn--ghost btn--sm" style={{ justifySelf: "start" }} onClick={() => openResource(r)}>{r.kind === "link" ? "🔗" : "📄"} {r.title}</button>
            ))}
          </section>
        )}
      </div>
    </Shell>
  );
}
