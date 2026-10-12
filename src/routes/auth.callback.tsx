import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { L, safeNext, Shell } from "@/lib/gza";
import { syncLocalFavs } from "@/lib/tutors";

export const Route = createFileRoute("/auth/callback")({
  validateSearch: (s: Record<string, unknown>): { next?: string } => (typeof s["next"] === "string" ? { next: s["next"] } : {}),
  head: () => ({
    meta: [
      { title: "Signing you in · Gza" },
      { name: "description", content: "Finishing sign-in to Gza." },
      { property: "og:title", content: "Signing you in · Gza" },
      { property: "og:description", content: "Finishing sign-in to Gza." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Callback,
});

function Callback() {
  const { next } = Route.useSearch();
  const navigate = useNavigate();
  useEffect(() => {
    let done = false;
    const finish = async (uid: string) => {
      if (done) return;
      done = true;
      await syncLocalFavs(uid);
      const { data } = await supabase.from("profiles").select("intent").eq("id", uid).maybeSingle();
      navigate({ to: next ? safeNext(next) : data?.intent === "teach" ? "/" : "/tutors", replace: true });
    };
    const { data } = supabase.auth.onAuthStateChange((_e, s) => s && finish(s.user.id));
    supabase.auth.getSession().then(({ data: d }) => d.session && finish(d.session.user.id));
    const fail = setTimeout(() => !done && navigate({ to: "/login", replace: true }), 8000);
    return () => {
      data.subscription.unsubscribe();
      clearTimeout(fail);
    };
  }, [navigate, next]);
  return (
    <Shell>
      <div className="wrap center">
        <svg viewBox="0 0 200 60" width="200" aria-hidden="true">
          <path className="route march" d="M5 45 C 50 45, 60 15, 100 15 S 150 45, 195 30" style={{ strokeWidth: 3, strokeDasharray: "6 10" }} />
        </svg>
        <h1 style={{ fontSize: "var(--t-lg)" }}>
          <L ka="შესვლა…" en="Signing you in…" />
        </h1>
      </div>
    </Shell>
  );
}
