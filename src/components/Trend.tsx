import { trendPath, type Checkpoint } from "@/lib/teach";

export function Trend({ checks }: { checks: Checkpoint[] }) {
  if (!checks.length) return null;
  const pts = checks.map((c) => Number(c.score));
  return (
    <div style={{ display: "grid", gap: 6 }}>
      <svg viewBox="0 0 300 80" style={{ width: "100%", maxWidth: 420, height: 80 }} aria-label="Progress chart">
        <path d={trendPath(pts, 300, 80)} fill="none" stroke="var(--brand)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {checks.map((c, i) => <span key={i} className="pill">{c.label}: <b>{c.score}</b></span>)}
      </div>
    </div>
  );
}
