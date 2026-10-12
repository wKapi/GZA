import type { ReactNode } from "react";
import { av } from "@/gza/avatar";
import { L, Shell } from "@/lib/gza";
import { lovable } from "@/integrations/lovable";

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <Shell>
      <div className="wrap auth">
        <div className="auth__card">{children}</div>
        <aside className="auth__panel" aria-hidden="true">
          <svg viewBox="0 0 400 300" preserveAspectRatio="none" className="auth__route">
            <path
              className="route draw go"
              d="M10 280 C 90 280, 60 180, 150 170 S 230 250, 270 150 S 250 40, 390 30"
              pathLength="1000"
              style={{ strokeWidth: 4, vectorEffect: "non-scaling-stroke" }}
            />
          </svg>
          <blockquote>
            <L
              ka="„ნინომ ერთ გაკვეთილზე ამიხსნა ის, რასაც ორი წელი ვერ ვიგებდი.“"
              en="“In one lesson Nino explained what I hadn’t understood for two years.”"
            />
            <small>
              <L ka="მარიამი, 22, ედინბურგი" en="Mariam, 22, Edinburgh" />
            </small>
          </blockquote>
          <div className="auth__faces">
            {["nino", "levan", "tamar"].map((k) => (
              <span key={k} dangerouslySetInnerHTML={{ __html: av(k) }} />
            ))}
          </div>
        </aside>
      </div>
    </Shell>
  );
}

export function GoogleButton({ onError }: { onError: (m: string) => void }) {
  return (
    <button
      type="button"
      className="btn btn--ghost auth__wide"
      onClick={async () => {
        const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin + "/auth/callback" });
        if (r.error) onError(r.error.message ?? String(r.error));
      }}
    >
      <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
        <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
        <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
        <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
      </svg>
      <L ka="Google-ით გაგრძელება" en="Continue with Google" />
    </button>
  );
}

export function Field({
  label,
  children,
  error,
}: {
  label: ReactNode;
  children: ReactNode;
  error?: ReactNode;
}) {
  return (
    <label className="fld">
      <span className="fld__l">{label}</span>
      {children}
      {error && (
        <span className="fld__err" role="alert">
          {error}
        </span>
      )}
    </label>
  );
}
