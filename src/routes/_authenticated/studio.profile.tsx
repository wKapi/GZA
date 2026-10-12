import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { L, toast, useLang } from "@/lib/gza";
import { useStudio } from "@/lib/studio";
import { LANGS } from "@/lib/tutors";
import { Section } from "@/components/StudioUI";

export const Route = createFileRoute("/_authenticated/studio/profile")({
  head: () => ({ meta: [{ title: "Profile studio · Gza Studio" }, { name: "description", content: "Edit your bilingual profile, check completeness and share your link." }, { property: "og:title", content: "Profile studio · Gza Studio" }, { property: "og:description", content: "Your public profile, polished." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Profile,
});

const FIELDS = [
  ["headline", "სათაური", "Headline", 140, 1],
  ["credential", "კვალიფიკაცია", "Credential", 160, 1],
  ["intro_subtitle", "ვიდეოს ქვესათაური", "Intro subtitle", 200, 2],
  ["bio", "შენ შესახებ", "About you", 2000, 8],
] as const;
const words = (s: string | undefined = "") => (s.trim() ? s.trim().split(/\s+/).length : 0);

function Profile() {
  const { tutor } = useStudio();
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const qc = useQueryClient();
  const t = tutor as unknown as Record<string, string>;
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(FIELDS.flatMap(([k]) => [[`${k}_ka`, t[`${k}_ka`] ?? ""], [`${k}_en`, t[`${k}_en`] ?? ""]])));
  const [video, setVideo] = useState(tutor.intro_video_url ?? "");
  const [langs, setLangs] = useState<string[]>(tutor.languages ?? []);
  const [busy, setBusy] = useState(false);
  const link = typeof window !== "undefined" ? `${window.location.origin}/tutors/${tutor.slug}` : `/tutors/${tutor.slug}`;

  const todos: [boolean, number, string, string][] = [
    [!!(v["headline_ka"] && v["headline_en"]), 15, "სათაური ორივე ენაზე", "Headline in both languages"],
    [words(v["bio_ka"]) >= 60 && words(v["bio_en"]) >= 60, 25, "ბიო ორივე ენაზე (60+ სიტყვა)", "Bio in both languages (60+ words)"],
    [!!video, 20, "გაცნობითი ვიდეო", "Intro video"],
    [!!(v["credential_ka"] && v["credential_en"]), 10, "კვალიფიკაცია", "Credential"],
    [langs.length >= 2, 10, "სწავლების ენები (2+)", "Teaching languages (2+)"],
    [tutor.is_verified, 20, "ვერიფიკაცია Gza-ს მიერ", "Verified by Gza"],
  ];
  const score = todos.reduce((s, [ok, w]) => s + (ok ? w : 0), 0);
  const missing = FIELDS.flatMap(([k, ka, en]) => (!!v[`${k}_ka`] !== !!v[`${k}_en`] ? [tr(ka, en)] : []));

  const save = async () => {
    setBusy(true);
    const { error } = await supabase.rpc("update_my_profile", { _p: { ...v, intro_video_url: video, languages: langs } });
    setBusy(false);
    if (error) return toast(tr("ვერ შეინახა", "Couldn’t save"));
    toast(tr("პროფილი განახლდა", "Profile updated"));
    qc.invalidateQueries({ queryKey: ["studio-tutor"] }); qc.invalidateQueries({ queryKey: ["tutors"] });
  };
  const copy = (s: string) => { navigator.clipboard?.writeText(s); toast(tr("დაკოპირდა", "Copied")); };
  const badge = `<a href="${link}" target="_blank" rel="noopener">${tr("დამიჯავშნე გზაზე", "Book me on Gza")} ★ ${Number(tutor.rating_avg).toFixed(1)}</a>`;

  return (
    <div className="st-grid">
      <Section title={<L ka="პროფილის რედაქტორი" en="Profile editor" />} right={<Link className="btn btn--sm" to="/tutors/$slug" params={{ slug: tutor.slug }}><L ka="ნახვა" en="View live" /></Link>}>
        {missing.length > 0 && <div className="chat__warn" style={{ marginBottom: 12 }}><L ka="თარგმანი აკლია:" en="Missing translation:" /> {missing.join(", ")}</div>}
        <div style={{ display: "grid", gap: 16 }}>
          {FIELDS.map(([k, ka, en, max, rows]) => (
            <fieldset key={k} style={{ border: 0, padding: 0, margin: 0 }}>
              <legend style={{ fontWeight: 700, marginBottom: 6 }}>{tr(ka, en)}</legend>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 10 }}>
                {(["ka", "en"] as const).map((lg) => (
                  <label key={lg} style={{ display: "grid", gap: 4 }}>
                    <small className="muted">{lg === "ka" ? "ქართული" : "English"} · {words(v[`${k}_${lg}`])} {tr("სიტყვა", "words")}</small>
                    {rows > 1
                      ? <textarea rows={rows} maxLength={max} value={v[`${k}_${lg}`]} onChange={(e) => setV({ ...v, [`${k}_${lg}`]: e.target.value })} />
                      : <input maxLength={max} value={v[`${k}_${lg}`]} onChange={(e) => setV({ ...v, [`${k}_${lg}`]: e.target.value })} />}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <label style={{ display: "grid", gap: 4 }}><b><L ka="გაცნობითი ვიდეოს ბმული" en="Intro video link" /></b>
            <input type="url" placeholder="https://youtube.com/…" value={video} onChange={(e) => setVideo(e.target.value)} />
            <small className="muted"><L ka="40 წამი იდეალურია. ბრაუზერში ჩაწერა მალე დაემატება." en="About 40 seconds is ideal. In-browser recording is coming later." /></small>
          </label>
          <div><b><L ka="სწავლების ენები" en="Teaching languages" /></b>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
              {LANGS.map((x) => <button key={x} type="button" className="chip" aria-pressed={langs.includes(x)} onClick={() => setLangs(langs.includes(x) ? langs.filter((y) => y !== x) : [...langs, x])}>{x}</button>)}
            </div>
          </div>
          <button className="btn btn--brand" type="button" disabled={busy} onClick={save}><L ka="შენახვა" en="Save profile" /></button>
        </div>
      </Section>
      <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
        <Section title={<L ka="სისრულე" en="Completeness" />} right={<b style={{ fontSize: 28 }}>{score}</b>}>
          <div style={{ height: 8, background: "var(--line)", borderRadius: 4, overflow: "hidden", marginBottom: 12 }}><div style={{ height: "100%", width: `${score}%`, background: "var(--brand)" }} /></div>
          <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: 6 }}>
            {todos.slice().sort((a, b) => Number(a[0]) - Number(b[0]) || b[1] - a[1]).map(([ok, w, ka, en]) => (
              <li key={en} style={{ display: "flex", justifyContent: "space-between", opacity: ok ? 0.55 : 1 }}><span>{ok ? "✓" : "○"} {tr(ka, en)}</span><small className="muted">+{w}</small></li>
            ))}
          </ul>
        </Section>
        <Section title={<L ka="გაზიარება" en="Share kit" />}>
          <div style={{ display: "grid", gap: 8 }}>
            <div style={{ display: "flex", gap: 6 }}><input readOnly value={link} onFocus={(e) => e.target.select()} /><button className="btn btn--sm" type="button" onClick={() => copy(link)}><L ka="კოპირება" en="Copy" /></button></div>
            <small className="muted"><L ka="ვებსაიტისთვის ბეჯი:" en="Website badge snippet:" /></small>
            <div style={{ display: "flex", gap: 6 }}><input readOnly value={badge} onFocus={(e) => e.target.select()} /><button className="btn btn--sm" type="button" onClick={() => copy(badge)}><L ka="კოპირება" en="Copy" /></button></div>
          </div>
        </Section>
      </div>
    </div>
  );
}
