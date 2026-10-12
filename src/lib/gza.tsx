import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

/* ---------- language (shared with the home page via localStorage "gza-lang") ---------- */
export type Lang = "ka" | "en";
let currentLang: Lang = "ka";
const listeners = new Set<() => void>();
let initialised = false;

function initLang() {
  if (initialised || typeof window === "undefined") return;
  initialised = true;
  try {
    const v = localStorage.getItem("gza-lang");
    if (v === "en" || v === "ka") currentLang = v;
    const th = localStorage.getItem("gza-theme");
    if (th === "dark" || th === "light") document.documentElement.dataset["theme"] = th;
  } catch {
    /* storage blocked */
  }
  document.documentElement.lang = currentLang;
}

export function setLang(l: Lang) {
  currentLang = l;
  try {
    localStorage.setItem("gza-lang", l);
  } catch {
    /* ignore */
  }
  document.documentElement.lang = l;
  listeners.forEach((f) => f());
}

export function useLang(): Lang {
  useEffect(() => {
    if (!initialised) {
      initLang();
      listeners.forEach((f) => f());
    }
  }, []);
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => currentLang,
    () => "ka" as Lang,
  );
}

/** Pick text by current language (for attributes, placeholders, toasts). */
export function useT() {
  const lang = useLang();
  return (ka: string, en: string) => (lang === "ka" ? ka : en);
}

/** Renders both languages; CSS shows only the active one (same as the home page). */
export function L({ ka, en }: { ka: ReactNode; en: ReactNode }) {
  return (
    <>
      <span lang="ka">{ka}</span>
      <span lang="en">{en}</span>
    </>
  );
}

export function toggleTheme() {
  const root = document.documentElement;
  const eff =
    root.dataset["theme"] ||
    (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const n = eff === "dark" ? "light" : "dark";
  root.dataset["theme"] = n;
  try {
    localStorage.setItem("gza-theme", n);
  } catch {
    /* ignore */
  }
}

/* ---------- session ---------- */
export function useSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      setReady(true);
    });
    supabase.auth.getSession().then(({ data: d }) => {
      setSession(d.session);
      setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  return { session, user: session?.user ?? null, ready };
}

/** Same-origin relative path only. */
export function safeNext(v: unknown): string {
  return typeof v === "string" && v.startsWith("/") && !v.startsWith("//") ? v : "/";
}

/* ---------- toasts ---------- */
export function toast(text: string) {
  if (typeof document === "undefined") return;
  let box = document.getElementById("app-toasts");
  if (!box) {
    box = document.createElement("div");
    box.id = "app-toasts";
    box.className = "toasts";
    box.setAttribute("aria-live", "polite");
    document.body.appendChild(box);
  }
  const t = document.createElement("div");
  t.className = "toast";
  t.innerHTML = '<i aria-hidden="true">✓</i><span></span>';
  (t.querySelector("span") as HTMLElement).textContent = text;
  box.appendChild(t);
  setTimeout(() => t.remove(), 3600);
}

/* ---------- shell ---------- */
export function Shell({ children }: { children: ReactNode }) {
  const lang = useLang();
  return (
    <div className="site app" data-lang={lang}>
      <SiteHeader />
      <main id="main">{children}</main>
      <footer className="app-foot">
        <div className="wrap">
          <span>© 2026 Gza · <L ka="გზა" en="the road" /></span>
          <a href="/">
            <L ka="მთავარი" en="Home" />
          </a>
        </div>
      </footer>
    </div>
  );
}

function SiteHeader() {
  const lang = useLang();
  const { user, ready } = useSession();
  const navigate = useNavigate();
  async function signOut() {
    await supabase.auth.signOut();
    toast(lang === "ka" ? "გამოხვედი ანგარიშიდან" : "You're signed out");
    navigate({ to: "/", replace: true });
  }
  return (
    <header className="hdr stuck">
      <div className="wrap hdr__in">
        <a className="logo" href="/" aria-label="Gza">
          <L ka="გზა" en="gza" />
          <i aria-hidden="true" />
        </a>
        <nav className="nav" aria-label="Main">
          <Link to="/tutors">
            <L ka="მასწავლებლები" en="Find a tutor" />
          </Link>
          <a href="/#how">
            <L ka="როგორ მუშაობს" en="How it works" />
          </a>
          <Link to="/teach">
            <L ka="გახდი მასწავლებელი" en="Teach on Gza" />
          </Link>
        </nav>
        <div className="tools">
          <div className="seg" role="group" aria-label="Language">
            <button type="button" aria-pressed={lang === "ka"} onClick={() => setLang("ka")} aria-label="ქართული">
              ქარ
            </button>
            <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")} aria-label="English">
              ENG
            </button>
          </div>
          <button className="icon-btn" type="button" onClick={toggleTheme} aria-label="Switch light or dark theme">
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" />
            </svg>
          </button>
          {ready && user ? (
            <>
            <Link className="btn btn--sm hide-m" to="/dashboard">
              <L ka="ჩემი გაკვეთილები" en="My lessons" />
            </Link>
            <Link className="btn btn--ghost btn--sm hide-m" to="/inbox">
              <L ka="შეტყობინებები" en="Messages" />
            </Link>
            <Link className="btn btn--ghost btn--sm hide-m" to="/teach">
              <L ka="ასწავლე" en="Teach" />
            </Link>
            <button className="btn btn--ghost btn--sm hide-m" type="button" onClick={signOut}>
              <L ka="გასვლა" en="Log out" />
            </button>
            </>
          ) : (
            <>
              <Link className="btn btn--ghost btn--sm hide-m" to="/login">
                <L ka="შესვლა" en="Log in" />
              </Link>
              <Link className="btn btn--sm hide-m" to="/signup">
                <L ka="დაიწყე" en="Get started" />
              </Link>
            </>
          )}
        </div>
      </div>
      <nav className="mbar" aria-label="Mobile">
        <Link to="/tutors"><L ka="ძებნა" en="Search" /></Link>
        {ready && user ? (
          <>
            <Link to="/dashboard"><L ka="გაკვეთილები" en="Lessons" /></Link>
            <Link to="/inbox"><L ka="ჩატი" en="Chat" /></Link>
            <Link to="/teach"><L ka="ასწავლე" en="Teach" /></Link>
            <button type="button" onClick={signOut}><L ka="გასვლა" en="Log out" /></button>
          </>
        ) : (
          <>
            <Link to="/login"><L ka="შესვლა" en="Log in" /></Link>
            <Link to="/signup"><L ka="დაიწყე" en="Sign up" /></Link>
          </>
        )}
      </nav>
    </header>
  );
}

export function Seal() {
  return (
    <svg className="vbadge" viewBox="0 0 20 20" aria-label="Verified">
      <path
        d="M10 1.5l2.2 1.6 2.7-.1.8 2.6 2.2 1.6-.9 2.6.9 2.6-2.2 1.6-.8 2.6-2.7-.1L10 18.5l-2.2-1.6-2.7.1-.8-2.6-2.2-1.6.9-2.6-.9-2.6 2.2-1.6.8-2.6 2.7.1z"
        fill="var(--acc)"
      />
      <path d="M6.5 10.2l2.3 2.2 4.7-4.9" fill="none" stroke="var(--on-acc)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Top5() {
  return (
    <span className="top5">
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="8" cy="8" r="7" fill="var(--brand)" />
        <path d="M8 3.8l1.2 2.6 2.8.3-2.1 1.9.6 2.8L8 10l-2.5 1.4.6-2.8L4 6.7l2.8-.3z" fill="#151413" />
      </svg>
      TOP 5%
    </span>
  );
}
