import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AuthLayout, Field, GoogleButton } from "@/components/AuthLayout";
import { L, safeNext, useLang } from "@/lib/gza";
import { syncLocalFavs } from "@/lib/tutors";

export const Route = createFileRoute("/login")({
  validateSearch: (s: Record<string, unknown>): { next?: string } => (typeof s["next"] === "string" ? { next: s["next"] } : {}),
  head: () => ({
    meta: [
      { title: "Log in · Gza" },
      { name: "description", content: "Log in to Gza to book lessons and keep your saved tutors." },
      { property: "og:title", content: "Log in · Gza" },
      { property: "og:description", content: "Log in to Gza to book lessons and keep your saved tutors." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Login,
});

function Login() {
  const { next } = Route.useSearch();
  const navigate = useNavigate();
  const lang = useLang();
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [err, setErr] = useState<React.ReactNode>(null);
  const [ok, setOk] = useState<React.ReactNode>(null);
  const [fails, setFails] = useState(0);
  const [lockUntil, setLockUntil] = useState(0);
  const [, tick] = useState(0);

  useEffect(() => {
    if (!lockUntil) return;
    const iv = setInterval(() => (Date.now() > lockUntil ? (setLockUntil(0), setFails(0)) : tick((x) => x + 1)), 1000);
    return () => clearInterval(iv);
  }, [lockUntil]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: safeNext(next), replace: true });
    });
  }, [navigate, next]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setOk(null);
    if (lockUntil) return;
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw });
    if (error) {
      const f = fails + 1;
      setFails(f);
      if (f >= 5) setLockUntil(Date.now() + 60_000);
      return setErr(<L ka="ელფოსტა ან პაროლი არასწორია." en="Email or password is not right." />);
    }
    if (data.user) await syncLocalFavs(data.user.id);
    navigate({ to: safeNext(next), replace: true });
  }

  async function magic() {
    setErr(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()))
      return setErr(<L ka="ჯერ ჩაწერე ელფოსტა." en="Type your email first." />);
    await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext(next))}`, shouldCreateUser: false },
    });
    setOk(<L ka="თუ ეს ელფოსტა რეგისტრირებულია, ბმული გზაშია." en="If that email has an account, a link is on its way." />);
  }

  const left = lockUntil ? Math.ceil((lockUntil - Date.now()) / 1000) : 0;
  return (
    <AuthLayout>
      <h1>
        <L ka={<>კეთილი იყოს შენი <em>დაბრუნება.</em></>} en={<>Welcome <em>back.</em></>} />
      </h1>
      <form onSubmit={submit} noValidate style={{ display: "grid", gap: 14 }}>
        <Field label={<L ka="ელფოსტა" en="Email" />}>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={254} />
        </Field>
        <Field label={<L ka="პაროლი" en="Password" />}>
          <span className="pw">
            <input type={show ? "text" : "password"} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" maxLength={72} />
            <button type="button" onClick={() => setShow((v) => !v)}>
              {show ? <L ka="დამალვა" en="Hide" /> : <L ka="ჩვენება" en="Show" />}
            </button>
          </span>
        </Field>
        {left > 0 && (
          <p className="form-err" role="alert">
            {lang === "ka" ? `ბევრი მცდელობა. სცადე ${left} წამში.` : `Too many tries. Try again in ${left} s.`}
          </p>
        )}
        {err && !left && <p className="form-err" role="alert">{err}</p>}
        {ok && <p className="form-ok">{ok}</p>}
        <button className="btn btn--brand btn--lg auth__wide" type="submit" disabled={left > 0}>
          <L ka="შესვლა" en="Log in" />
        </button>
      </form>
      <div className="auth__or">
        <L ka="ან" en="or" />
      </div>
      <GoogleButton onError={(m) => setErr(m)} />
      <button className="btn btn--ghost auth__wide" type="button" onClick={magic}>
        <L ka="ბმულის გამოგზავნა ელფოსტაზე" en="Email me a magic link" />
      </button>
      <p className="auth__links">
        <Link to="/reset">
          <L ka="დაგავიწყდა პაროლი?" en="Forgot password?" />
        </Link>
        <Link to="/signup">
          <L ka="ახალი ხარ? შექმენი ანგარიში" en="New here? Create an account" />
        </Link>
      </p>
    </AuthLayout>
  );
}
