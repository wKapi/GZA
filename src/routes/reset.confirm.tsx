import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AuthLayout, Field } from "@/components/AuthLayout";
import { L, toast, useLang } from "@/lib/gza";

export const Route = createFileRoute("/reset/confirm")({
  head: () => ({
    meta: [
      { title: "Set a new password · Gza" },
      { name: "description", content: "Choose a new password for your Gza account." },
      { property: "og:title", content: "Set a new password · Gza" },
      { property: "og:description", content: "Choose a new password for your Gza account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Confirm,
});

function Confirm() {
  const navigate = useNavigate();
  const lang = useLang();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState<React.ReactNode>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 8) return setErr(<L ka="მინიმუმ 8 სიმბოლო." en="At least 8 characters." />);
    if (pw !== pw2) return setErr(<L ka="პაროლები არ ემთხვევა." en="Passwords don’t match." />);
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) return setErr(<L ka="ბმულს ვადა გაუვიდა. მოითხოვე ახალი." en="This link has expired. Request a new one." />);
    await supabase.auth.signOut();
    toast(lang === "ka" ? "პაროლი განახლდა" : "Password updated");
    navigate({ to: "/login", replace: true });
  }
  return (
    <AuthLayout>
      <h1>
        <L ka="ახალი პაროლი" en="Set a new password" />
      </h1>
      <form onSubmit={submit} style={{ display: "grid", gap: 14 }}>
        <Field label={<L ka="ახალი პაროლი" en="New password" />}>
          <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" maxLength={72} />
        </Field>
        <Field label={<L ka="გაიმეორე" en="Confirm password" />}>
          <input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" maxLength={72} />
        </Field>
        {err && <p className="form-err" role="alert">{err}</p>}
        <button className="btn btn--brand btn--lg auth__wide" type="submit">
          <L ka="შენახვა" en="Save password" />
        </button>
      </form>
    </AuthLayout>
  );
}
