import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { L, toast, toggleTheme, useLang } from "@/lib/gza";
import { useStudio } from "@/lib/studio";
import { Section } from "@/components/StudioUI";
import { applyDisplay, DISPLAY_KEY, readDisplay, type Display } from "@/lib/display";

export const Route = createFileRoute("/_authenticated/studio/settings")({
  head: () => ({ meta: [{ title: "Settings · Gza Studio" }, { name: "description", content: "AI assistant, display and accessibility settings." }, { property: "og:title", content: "Settings · Gza Studio" }, { property: "og:description", content: "Make Studio yours." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Settings,
});

function Settings() {
  const { tutor } = useStudio();
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const qc = useQueryClient();
  const [consent, setConsent] = useState(false);
  const [d, setD] = useState<Display>({ density: "comfortable", text: "normal", motion: false });
  useEffect(() => setD(readDisplay()), []);
  const upd = (p: Partial<Display>) => { const n = { ...d, ...p }; setD(n); localStorage.setItem(DISPLAY_KEY, JSON.stringify(n)); applyDisplay(n); };

  const setAi = async (on: boolean) => {
    const { error } = await supabase.rpc("set_ai_enabled", { _on: on });
    if (error) return toast(tr("ვერ შეინახა", "Couldn’t save"));
    toast(on ? tr("ასისტენტი ჩართულია", "Assistant on") : tr("ასისტენტი გამორთულია", "Assistant off"));
    qc.invalidateQueries({ queryKey: ["studio-tutor"] });
  };

  return (
    <div className="st-grid">
      <Section title={<L ka="AI ასისტენტი" en="AI assistant" />} right={<span className="pill">{tutor.ai_enabled ? tr("ჩართული", "On") : tr("გამორთული", "Off")}</span>}>
        <ul style={{ display: "grid", gap: 6, fontSize: 14 }}>
          <li><L ka="ყველაფერი, რასაც ასისტენტი წერს, არის დრაფტი — შენ ასწორებ და აგზავნი." en="Everything the assistant writes is a draft — you edit and send it." /></li>
          <li><L ka="იგზავნება მხოლოდ ის ტექსტი, რომელსაც თავად ჩასვამ." en="Only the text you paste is sent." /></li>
          <li><L ka="შინაარსი არ ინახება და მოდელის სწავლებისთვის არ გამოიყენება; ვითვლით მხოლოდ რაოდენობას." en="Content isn't stored or used for training; we only count usage." /></li>
          <li><L ka="თვეში 200 დრაფტის ლიმიტი." en="Limit of 200 drafts per month." /></li>
        </ul>
        {tutor.ai_enabled ? (
          <div style={{ display: "flex", gap: 8 }}>
            <Link className="btn btn--brand" to="/studio/assistant"><L ka="გახსნა" en="Open assistant" /></Link>
            <button className="btn" type="button" onClick={() => setAi(false)}><L ka="გამორთვა" en="Turn off" /></button>
          </div>
        ) : (
          <>
            <label className="check"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> <L ka="წავიკითხე და ვეთანხმები" en="I've read and agree" /></label>
            <button className="btn btn--brand" type="button" disabled={!consent} onClick={() => setAi(true)}><L ka="ჩართვა" en="Turn on" /></button>
          </>
        )}
      </Section>
      <Section title={<L ka="ეკრანი და ხელმისაწვდომობა" en="Display and accessibility" />}>
        <div style={{ display: "grid", gap: 14 }}>
          <div><b><L ka="თემა" en="Theme" /></b><div style={{ marginTop: 6 }}><button className="btn btn--sm" type="button" onClick={toggleTheme}><L ka="ღია / მუქი" en="Light / dark" /></button></div></div>
          <div><b><L ka="სიმჭიდროვე" en="Density" /></b>
            <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
              <button type="button" className="chip" aria-pressed={d.density === "comfortable"} onClick={() => upd({ density: "comfortable" })}><L ka="კომფორტული" en="Comfortable" /></button>
              <button type="button" className="chip" aria-pressed={d.density === "compact"} onClick={() => upd({ density: "compact" })}><L ka="კომპაქტური" en="Compact" /></button>
            </div>
          </div>
          <div><b><L ka="ტექსტის ზომა" en="Text size" /></b>
            <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
              <button type="button" className="chip" aria-pressed={d.text === "normal"} onClick={() => upd({ text: "normal" })}><L ka="ჩვეულებრივი" en="Normal" /></button>
              <button type="button" className="chip" aria-pressed={d.text === "large"} onClick={() => upd({ text: "large" })}><L ka="დიდი" en="Large" /></button>
            </div>
          </div>
          <label className="check"><input type="checkbox" checked={d.motion} onChange={(e) => upd({ motion: e.target.checked })} /> <L ka="ანიმაციების შემცირება" en="Reduce motion" /></label>
        </div>
      </Section>
    </div>
  );
}
