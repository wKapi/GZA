import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { L, Shell, useLang } from "@/lib/gza";
import { supabase } from "@/integrations/supabase/client";
import { Ava } from "@/components/StudioUI";
import { Chat } from "@/components/Chat";
import "@/gza/studio.css";

export const Route = createFileRoute("/_authenticated/inbox")({
  validateSearch: (s: Record<string, unknown>) => ({ t: typeof s["t"] === "string" ? s["t"] : undefined }) as { t?: string | undefined },
  head: () => ({ meta: [{ title: "Messages · Gza" }, { name: "description", content: "Chat with your tutors." }, { property: "og:title", content: "Messages · Gza" }, { property: "og:description", content: "Your conversations with tutors." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: StudentInbox,
});

function StudentInbox() {
  const lang = useLang();
  const { user } = Route.useRouteContext();
  const { t } = Route.useSearch();
  const nav = useNavigate({ from: "/inbox" });
  const q = useQuery({
    queryKey: ["my-threads", user.id],
    queryFn: async () => {
      const { data } = await supabase.rpc("my_threads");
      const ids = (data ?? []).map((x) => x.tutor_id);
      const { data: tutors } = ids.length ? await supabase.from("tutors").select("id,name_ka,name_en").in("id", ids) : { data: [] };
      return (data ?? []).map((x) => ({ ...x, tutor: tutors?.find((y) => y.id === x.tutor_id) })).sort((a, b) => Date.parse(b.last_msg ?? "1970") - Date.parse(a.last_msg ?? "1970"));
    },
  });
  const name = (x: { tutor?: { name_ka: string; name_en: string } | undefined }) => (x.tutor ? (lang === "ka" ? x.tutor.name_ka : x.tutor.name_en) : "Tutor");
  const cur = q.data?.find((x) => x.tutor_id === t);
  return (
    <Shell>
      <div className="wrap" style={{ display: "grid", gap: 16 }}>
        <h1><L ka={<>შენი <em>შეტყობინებები</em></>} en={<>Your <em>messages</em></>} /></h1>
        <div className="inbox" data-open={cur ? "true" : "false"} style={{ fontFamily: "var(--f-text)" }}>
          <div className="inbox__list">
            {(q.data ?? []).map((x) => (
              <button key={x.tutor_id} type="button" aria-current={x.tutor_id === t} onClick={() => nav({ search: { t: x.tutor_id } })}>
                <Ava name={name(x)} sm /><div><b>{name(x)}</b></div>
                {x.unread > 0 ? <span className="pill pill--brand">{x.unread}</span> : <span />}
              </button>
            ))}
            {q.data && !q.data.length && <p style={{ padding: 16, color: "var(--muted)" }}><L ka="დაჯავშნე გაკვეთილი, რომ მასწავლებელს მიწერო." en="Book a lesson to message a tutor." /></p>}
          </div>
          {cur ? <Chat key={cur.tutor_id} tutorId={cur.tutor_id} studentId={user.id} name={name(cur)} me={user.id} asTutor={false} onBack={() => nav({ search: { t: undefined } })} />
            : <div className="chat" style={{ display: "grid", placeItems: "center" }}><p style={{ color: "var(--muted)" }}><L ka="აირჩიე საუბარი" en="Pick a conversation" /></p></div>}
        </div>
      </div>
    </Shell>
  );
}
