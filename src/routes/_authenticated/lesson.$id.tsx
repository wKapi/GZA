import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { L, Shell, useLang } from "@/lib/gza";
import { fmtWhen } from "@/lib/booking";

export const Route = createFileRoute("/_authenticated/lesson/$id")({
  head: () => ({
    meta: [
      { title: "Lesson room · Gza" },
      { name: "description", content: "Your private 1-on-1 video lesson room on Gza." },
      { property: "og:title", content: "Lesson room · Gza" },
      { property: "og:description", content: "Private 1-on-1 video lesson room." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Room,
});

function Room() {
  const { id } = Route.useParams();
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(t); }, []);
  const q = useQuery({
    queryKey: ["lesson", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("bookings")
        .select("id,starts_at,ends_at,status,goal,tutor:tutors(name_ka,name_en,slug)").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const b = q.data;
  const opens = b ? Date.parse(b.starts_at) - 10 * 60000 : 0;
  const closes = b ? Date.parse(b.ends_at) + 15 * 60000 : 0;
  const open = !!b && b.status === "confirmed" && now >= opens && now <= closes;
  const hex = id.replace(/-/g, "");
  const key = btoa(String.fromCharCode(...(hex.match(/../g) ?? []).map((h) => parseInt(h, 16)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const boardUrl = `https://excalidraw.com/#room=${hex.slice(0, 20)},${key}`;
  const roomUrl = `https://meet.jit.si/gza-${id.replace(/-/g, "")}#config.prejoinPageEnabled=false&userInfo.displayName=%22Gza%22`;

  return (
    <Shell>
      <div className="wrap">
        <Link to="/dashboard" className="btn btn--ghost btn--sm" style={{ marginBottom: 16 }}>← <L ka="ჩემი გაკვეთილები" en="My lessons" /></Link>
        {q.isLoading ? <div className="skel" style={{ minHeight: 400 }} /> : !b ? (
          <div className="empty"><b><L ka="გაკვეთილი ვერ მოიძებნა" en="Lesson not found" /></b></div>
        ) : (
          <>
            <h1 style={{ marginBottom: 8 }}>
              <L ka={<>გაკვეთილის <em>ოთახი</em></>} en={<>Lesson <em>room</em></>} />
            </h1>
            <p style={{ marginBottom: 16 }}>
              {b.tutor ? tr(b.tutor.name_ka, b.tutor.name_en) : ""} · {fmtWhen(b.starts_at, lang)}
              {b.goal && <><br /><span style={{ color: "var(--muted)" }}><L ka="მიზანი:" en="Goal:" /> {b.goal}</span></>}
            </p>
            {open ? (
              <>
                <div style={{ position: "relative", aspectRatio: "16/9", borderRadius: "var(--r-lg, 16px)", overflow: "hidden", border: "1px solid var(--line)" }}>
                  <iframe title="Lesson video" src={roomUrl} allow="camera; microphone; fullscreen; display-capture; autoplay"
                    style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }} />
                </div>
                <p style={{ marginTop: 12, fontSize: "var(--t-sm)" }}>
                  <a href={roomUrl} target="_blank" rel="noreferrer"><L ka="არ იტვირთება? გახსენი ახალ ფანჯარაში" en="Not loading? Open in a new window" /></a>
                  {" · "}<a href={boardUrl} target="_blank" rel="noreferrer"><L ka="საერთო დაფა ✎" en="Shared whiteboard ✎" /></a>
                </p>
              </>
            ) : (
              <div className="empty">
                <b>{b.status !== "confirmed"
                  ? tr("ეს გაკვეთილი აქტიური აღარ არის.", "This lesson is no longer active.")
                  : now < opens
                    ? tr("ოთახი გაიხსნება დაწყებამდე 10 წუთით ადრე.", "The room opens 10 minutes before the start.")
                    : tr("გაკვეთილი დასრულდა.", "This lesson has ended.")}</b>
              </div>
            )}
          </>
        )}
      </div>
    </Shell>
  );
}
