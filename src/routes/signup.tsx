import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AuthLayout, Field, GoogleButton } from "@/components/AuthLayout";
import { L, useLang } from "@/lib/gza";

export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "Create your account · Gza" },
      { name: "description", content: "Join Gza for free. Pay only when you book a 1-on-1 lesson with a verified tutor." },
      { property: "og:title", content: "Create your account · Gza" },
      { property: "og:description", content: "Join Gza for free. Pay only when you book a lesson." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Signup,
});

export function strength(p: string) {
  if (p.length < 8) return p ? 1 : 0;
  let s = 1;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++;
  if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
  else if (p.length >= 12) s = Math.max(s, 2);
  return s;
}

function Signup() {
  const lang = useLang();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [intent, setIntent] = useState<"learn" | "teach">("learn");
  const [terms, setTerms] = useState(false);
  const [tips, setTips] = useState(false);
  const [err, setErr] = useState<React.ReactNode>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [cool, setCool] = useState(0);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (!name.trim()) return setErr(<L ka="შეიყვანე სახელი." en="Enter your full name." />);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()))
      return setErr(<L ka="ელფოსტა არასწორია." en="That email doesn’t look right." />);
    if (pw.length < 8) return setErr(<L ka="პაროლი მინიმუმ 8 სიმბოლო." en="Password needs at least 8 characters." />);
    if (!terms) return setErr(<L ka="დაეთანხმე წესებს." en="Please agree to the Terms and Privacy Policy." />);
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password: pw,
      options: {
        emailRedirectTo: window.location.origin + "/auth/callback",
        data: { full_name: name.trim(), language: lang, intent, tips },
      },
    });
    setBusy(false);
    if (error) {
      if (/registered|exists/i.test(error.message))
        return setErr(
          <>
            <L ka="ამ ელფოსტით ანგარიში უკვე არსებობს." en="That email already has an account." />{" "}
            <Link to="/login" className="lnk">
              <L ka="შესვლა?" en="Log in instead?" />
            </Link>
          </>,
        );
      return setErr(error.message);
    }
    if (data.user && data.user.identities?.length === 0)
      return setErr(
        <>
          <L ka="ამ ელფოსტით ანგარიში უკვე არსებობს." en="That email already has an account." />{" "}
          <Link to="/login" className="lnk">
            <L ka="შესვლა?" en="Log in instead?" />
          </Link>
        </>,
      );
    if (tips) await supabase.from("newsletter_subscribers").insert({ email: email.trim().toLowerCase(), language: lang });
    setSent(email.trim());
  }

  async function resend() {
    if (!sent || cool) return;
    await supabase.auth.resend({ type: "signup", email: sent, options: { emailRedirectTo: window.location.origin + "/auth/callback" } });
    setCool(60);
    const iv = setInterval(() => setCool((c) => (c <= 1 ? (clearInterval(iv), 0) : c - 1)), 1000);
  }

  if (sent)
    return (
      <AuthLayout>
        <svg viewBox="0 0 200 80" width="200" aria-hidden="true">
          <path className="route" d="M5 60 C 50 60, 60 30, 100 30 S 150 60, 195 40" style={{ strokeWidth: 3 }} />
          <rect x="78" y="14" width="48" height="34" rx="4" fill="var(--surface)" stroke="var(--fg)" strokeWidth="2" />
          <path d="M78 16l24 18 24-18" fill="none" stroke="var(--fg)" strokeWidth="2" />
        </svg>
        <h1>
          <L ka="შეამოწმე ფოსტა" en="Check your email" />
        </h1>
        <p className="sub">
          <L ka={`ბმული გავუგზავნეთ ${sent}-ს. გახსენი ამავე მოწყობილობაზე.`} en={`We sent a link to ${sent}. Open it on this device to finish.`} />
        </p>
        {/gmail\.com$/i.test(sent) && (
          <a className="btn btn--brand auth__wide" href="https://mail.google.com" target="_blank" rel="noreferrer">
            <L ka="Gmail-ის გახსნა" en="Open Gmail" />
          </a>
        )}
        <button className="btn btn--ghost auth__wide" type="button" onClick={resend} disabled={cool > 0}>
          {cool ? <L ka={`ხელახლა გაგზავნა (${cool}წ)`} en={`Resend email (${cool}s)`} /> : <L ka="ხელახლა გაგზავნა" en="Resend email" />}
        </button>
        <button className="btn btn--ghost auth__wide" type="button" onClick={() => setSent(null)}>
          <L ka="სხვა ელფოსტა" en="Use a different email" />
        </button>
      </AuthLayout>
    );

  const s = strength(pw);
  return (
    <AuthLayout>
      <h1>
        <L ka={<>დაიწყე შენი <em>გზა.</em></>} en={<>Start your <em>road.</em></>} />
      </h1>
      <p className="sub">
        <L ka="რეგისტრაცია უფასოა. იხდი მხოლოდ გაკვეთილის დაჯავშნისას." en="Free to join. Pay only when you book a lesson." />
      </p>
      <form onSubmit={submit} noValidate style={{ display: "grid", gap: 14 }}>
        <Field label={<L ka="სახელი და გვარი" en="Full name" />}>
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={100} />
        </Field>
        <Field label={<L ka="ელფოსტა" en="Email" />}>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={254} />
        </Field>
        <Field label={<L ka="პაროლი" en="Password" />}>
          <span className="pw">
            <input type={show ? "text" : "password"} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" maxLength={72} />
            <button type="button" onClick={() => setShow((v) => !v)}>
              {show ? <L ka="დამალვა" en="Hide" /> : <L ka="ჩვენება" en="Show" />}
            </button>
          </span>
          <span className="meter" data-s={s} aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        </Field>
        <div style={{ display: "grid", gap: 6 }}>
          <span className="fld__l">
            <L ka="მინდა" en="I want to" />
          </span>
          <div className="seg wide" role="group">
            <button type="button" aria-pressed={intent === "learn"} onClick={() => setIntent("learn")}>
              <L ka="ვისწავლო" en="Learn" />
            </button>
            <button type="button" aria-pressed={intent === "teach"} onClick={() => setIntent("teach")}>
              <L ka="ვასწავლო" en="Teach" />
            </button>
          </div>
        </div>
        <label className="check">
          <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} required />
          <span>
            <L ka="ვეთანხმები წესებს და კონფიდენციალურობის პოლიტიკას" en="I agree to the Terms and Privacy Policy" />
          </span>
        </label>
        <label className="check">
          <input type="checkbox" checked={tips} onChange={(e) => setTips(e.target.checked)} />
          <span>
            <L ka="თვეში ერთი წერილი სწავლის რჩევებით" en="Send me one study-tips email a month" />
          </span>
        </label>
        {err && <p className="form-err" role="alert">{err}</p>}
        <button className="btn btn--brand btn--lg auth__wide" type="submit" disabled={busy}>
          <L ka="ანგარიშის შექმნა" en="Create account" />
        </button>
      </form>
      <div className="auth__or">
        <L ka="ან" en="or" />
      </div>
      <GoogleButton onError={(m) => setErr(m)} />
      <p className="auth__links">
        <Link to="/login">
          <L ka="უკვე გაქვს ანგარიში? შესვლა" en="Already have an account? Log in" />
        </Link>
      </p>
    </AuthLayout>
  );
}
