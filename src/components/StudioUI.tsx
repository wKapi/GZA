import type { ReactNode } from "react";
import { initials } from "@/lib/studio";

export function Section({ title, right, children }: { title: ReactNode; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="card">
      <div className="card__h"><h2>{title}</h2>{right ?? <span />}</div>
      {children}
    </section>
  );
}

export function Ava({ name, sm }: { name: string; sm?: boolean }) {
  return <span className={`ava${sm ? " ava--sm" : ""}`} aria-hidden="true">{initials(name)}</span>;
}

export const hhmm = (d: Date) => `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
