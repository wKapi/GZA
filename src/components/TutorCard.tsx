import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { av } from "@/gza/avatar";
import { L, Seal, Top5, toast, useLang } from "@/lib/gza";
import { TINT, type Tutor } from "@/lib/tutors";

type Slot = { ka: string; en: string; today: boolean } | null;

export function Avatar({ k, className }: { k: string | null; className?: string }) {
  return <span className={className} style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: av(k || "student") }} />;
}

export function TutorCard({
  t,
  slot,
  saved,
  onToggleSave,
  pkgFrom,
}: {
  pkgFrom?: number | null;
  t: Tutor;
  slot: Slot;
  saved: boolean;
  onToggleSave: (on: boolean) => void;
}) {
  const lang = useLang();
  const navigate = useNavigate();
  const [playing, setPlaying] = useState(false);
  const [txt, setTxt] = useState("");
  const [k, setK] = useState(0);
  const raf = useRef(0);

  useEffect(() => {
    if (!playing) {
      setTxt("");
      setK(0);
      return;
    }
    const full = lang === "ka" ? t.intro_subtitle_ka : t.intro_subtitle_en;
    const rm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let done: ReturnType<typeof setTimeout>;
    const step = (now: number) => {
      const el = (now - start) / 1000;
      const kk = Math.min(1, el / 8);
      setTxt(rm ? full : full.slice(0, Math.ceil(full.length * Math.min(1, el / 6))));
      setK(kk);
      if (kk < 1) raf.current = requestAnimationFrame(step);
      else done = setTimeout(() => setPlaying(false), 900);
    };
    raf.current = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf.current);
      clearTimeout(done);
    };
  }, [playing, lang, t]);

  const name = lang === "ka" ? t.name_ka : t.name_en;
  const go = () => navigate({ to: "/tutors/$slug", params: { slug: t.slug }, search: {} });

  return (
    <article
      className={`card${playing ? " playing" : ""}`}
      style={{ ["--tint" as string]: `var(${TINT[t.avatar_key ?? ""] ?? "--t3"})`, cursor: "pointer" }}
      onClick={(e) => {
        if (!(e.target as HTMLElement).closest("button,a")) go();
      }}
      onPointerEnter={(e) => e.pointerType === "mouse" && setPlaying(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setPlaying(false)}
    >
      <div className="card__media">
        <Avatar k={t.avatar_key} />
        {slot && (
          <span className={`card__avail ${slot.today ? "" : "later"}`}>
            <span className="pulse" aria-hidden="true" />
            <L ka={slot.ka} en={slot.en} />
          </span>
        )}
        <div className="vid" aria-hidden="true">
          <p>{txt}</p>
          <div className="track">
            <i style={{ width: `${k * 100}%` }} />
          </div>
        </div>
        <button
          className="card__play"
          type="button"
          aria-pressed={playing}
          aria-label={(lang === "ka" ? "გაცნობის ნახვა: " : "Watch intro: ") + name}
          onClick={() => setPlaying((p) => !p)}
        >
          <i aria-hidden="true">
            <svg width="12" height="12" viewBox="0 0 12 12">
              <path d="M3 1.5v9l7.5-4.5z" fill="currentColor" />
            </svg>
          </i>
          <span className="tc num">0:{String(playing ? Math.floor(k * 40) : 40).padStart(2, "0")}</span>
        </button>
      </div>
      <div className="card__body">
        <div className="card__top">
          <h3 className="card__name">
            <Link to="/tutors/$slug" params={{ slug: t.slug }} style={{ color: "inherit", textDecoration: "none" }}>
              <L ka={t.name_ka} en={t.name_en} />
            </Link>
            {t.is_verified && <Seal />}
          </h3>
          {t.is_top5 && <Top5 />}
        </div>
        <div className="card__cred">
          <b>
            <L ka={t.headline_ka} en={t.headline_en} />
          </b>{" "}
          · <L ka={t.credential_ka} en={t.credential_en} />
        </div>
        <div className="card__stats">
          <span>
            ★ <b>{Number(t.rating_avg).toFixed(1)}</b> <span style={{ color: "var(--muted)" }}>({t.rating_count})</span>
          </span>
          <span className="num">
            {t.lessons_count.toLocaleString("en-US")} <L ka="გაკვეთილი" en="lessons" />
          </span>
        </div>
        <div className="card__langs">
          {t.languages.map((l) => (
            <span key={l}>{l}</span>
          ))}
        </div>
        <div className="card__foot">
          <span className="price">
            <b className="num">{t.price_gel} ₾</b>{" "}
            <small>
              / 50 <L ka="წთ" en="min" />
            </small>
          </span>
          <span style={{ display: "flex", gap: 4, alignItems: "center" }}>
            <HeartButton
              saved={saved}
              onToggle={(on) => {
                onToggleSave(on);
                toast(
                  lang === "ka"
                    ? on ? "შენახულია სიაში" : "სიიდან ამოღებულია"
                    : on ? "Saved to your list" : "Removed from your list",
                );
              }}
            />
            <button className="btn btn--sm" type="button" onClick={go}>
              <L ka="საცდელი" en="Book trial" />
            </button>
          </span>
        </div>
        {pkgFrom != null && (
          <button className="pktag" type="button" onClick={() => navigate({ to: "/tutors/$slug", params: { slug: t.slug }, search: { tab: "packages" } })}>
            <L ka={`პაკეტები ${(pkgFrom / 100).toFixed(2)} ₾-დან / გაკვეთილი`} en={`Packages from ${(pkgFrom / 100).toFixed(2)} ₾ / lesson`} />
          </button>
        )}
      </div>
    </article>
  );
}

export function HeartButton({ saved, onToggle }: { saved: boolean; onToggle: (on: boolean) => void }) {
  const lang = useLang();
  return (
    <button
      className="icon-btn heart"
      type="button"
      aria-pressed={saved}
      aria-label={lang === "ka" ? "შენახვა" : "Save"}
      onClick={() => onToggle(!saved)}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        />
      </svg>
    </button>
  );
}
