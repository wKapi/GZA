import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AuthLayout, Field } from "@/components/AuthLayout";
import { L } from "@/lib/gza";

export const Route = createFileRoute("/reset/")({
  head: () => ({
    meta: [
      { title: "Reset your password · Gza" },
      { name: "description", content: "Get a link to set a new Gza password." },
      { property: "og:title", content: "Reset your password · Gza" },
      { property: "og:description", content: "Get a link to set a new Gza password." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Reset,
});

function Reset() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (email.trim())
      await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + "/reset/confirm" });
    setDone(true);
  }
  return (
    <AuthLayout>
      <h1>
        <L ka="პაროლის აღდგენა" en="Reset your password" />
      </h1>
      {done ? (
        <p className="form-ok">
          <L ka="თუ ეს ელფოსტა რეგისტრირებულია, ბმული გზაშია." en="If that email has an account, a link is on its way." />
        </p>
      ) : (
        <form onSubmit={submit} style={{ display: "grid", gap: 14 }}>
          <Field label={<L ka="ელფოსტა" en="Email" />}>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={254} />
          </Field>
          <button className="btn btn--brand btn--lg auth__wide" type="submit">
            <L ka="ბმულის გაგზავნა" en="Send reset link" />
          </button>
        </form>
      )}
      <p className="auth__links">
        <Link to="/login">
          <L ka="← შესვლაზე დაბრუნება" en="← Back to log in" />
        </Link>
      </p>
    </AuthLayout>
  );
}
