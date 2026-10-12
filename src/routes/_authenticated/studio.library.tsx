import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { L, toast, useLang } from "@/lib/gza";
import { studentsQuery, useStudio } from "@/lib/studio";
import { openResource, type Resource } from "@/lib/teach";
import { Section } from "@/components/StudioUI";

export const Route = createFileRoute("/_authenticated/studio/library")({
  head: () => ({ meta: [{ title: "Library · Gza Studio" }, { name: "description", content: "Your files, links and notes for teaching." }, { property: "og:title", content: "Library · Gza Studio" }, { property: "og:description", content: "Teaching resource library." }] }),
  component: Library,
});

const ICON: Record<string, string> = { link: "🔗", text: "📝", file: "📄" };

function Library() {
  const lang = useLang();
  const tr = (ka: string, en: string) => (lang === "ka" ? ka : en);
  const { tutor } = useStudio();
  const qc = useQueryClient();
  const st = useQuery(studentsQuery());
  const q = useQuery({
    queryKey: ["resources", tutor.id],
    queryFn: async () => {
      const [{ data: r }, { data: s }, { data: h }] = await Promise.all([
        supabase.from("resources").select("*").eq("tutor_id", tutor.id).order("created_at", { ascending: false }),
        supabase.from("resource_shares").select("*"),
        supabase.from("homework").select("resource_id").eq("tutor_id", tutor.id).not("resource_id", "is", null),
      ]);
      return { res: r ?? [], shares: s ?? [], used: h ?? [] };
    },
  });
  const [kind, setKind] = useState<"link" | "text" | "file">("link");
  const [f, setF] = useState({ title: "", url: "", body: "", folder: "", tags: "" });
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [folder, setFolder] = useState("");
  const [share, setShare] = useState<Resource | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ["resources"] });

  const add = async () => {
    if (!f.title.trim() && !file) return toast(tr("სათაური აუცილებელია", "A title is required"));
    setBusy(true);
    let file_path: string | null = null;
    if (kind === "file") {
      if (!file) { setBusy(false); return toast(tr("აირჩიე ფაილი", "Choose a file")); }
      if (file.size > 50 * 1024 * 1024) { setBusy(false); return toast(tr("მაქს. 50 MB", "Max 50 MB")); }
      file_path = `${tutor.id}/${crypto.randomUUID()}-${file.name.replace(/[^\w.\-]+/g, "_").slice(-80)}`;
      const up = await supabase.storage.from("library").upload(file_path, file, { contentType: file.type });
      if (up.error) { setBusy(false); return toast(tr("ატვირთვა ვერ მოხერხდა", "Upload failed")); }
    }
    if (kind === "link" && !/^https?:\/\//i.test(f.url)) { setBusy(false); return toast(tr("ბმული უნდა იწყებოდეს https://", "Link must start with https://")); }
    const { error } = await supabase.from("resources").insert({
      tutor_id: tutor.id, kind, title: (f.title.trim() || file?.name || "Untitled").slice(0, 200),
      url: kind === "link" ? f.url.slice(0, 2000) : null, body: kind === "text" ? f.body.slice(0, 20000) : null,
      file_path, file_size: file?.size ?? null, mime: file?.type ?? null, folder: f.folder.trim().slice(0, 80) || null,
      tags: f.tags.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 10),
    });
    setBusy(false);
    if (error) return toast(tr("ვერ შეინახა", "Couldn’t save"));
    toast(tr("დაემატა ბიბლიოთეკაში", "Added to library")); setF({ title: "", url: "", body: "", folder: f.folder, tags: "" }); setFile(null); refresh();
  };
  const del = async (r: Resource) => {
    if (!confirm(tr("წავშალოთ?", "Delete?"))) return;
    if (r.file_path) await supabase.storage.from("library").remove([r.file_path]);
    await supabase.from("resources").delete().eq("id", r.id); refresh();
  };

  const res = q.data?.res ?? [];
  const folders = [...new Set(res.map((r) => r.folder).filter(Boolean))] as string[];
  const s = search.toLowerCase();
  const list = res.filter((r) => (!folder || r.folder === folder) && (!s || r.title.toLowerCase().includes(s) || r.tags.some((t) => t.toLowerCase().includes(s)) || (r.body ?? "").toLowerCase().includes(s)));

  return (
    <>
      <h1><L ka={<>შენი <em>ბიბლიოთეკა</em></>} en={<>Your <em>library</em></>} /></h1>
      <Section title={<L ka="დამატება" en="Add a resource" />}>
        <div className="seg" role="group" style={{ marginBottom: 12, display: "inline-flex" }}>
          {(["link", "text", "file"] as const).map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>{ICON[k]} {tr(k === "link" ? "ბმული" : k === "text" ? "ტექსტი" : "ფაილი", k === "link" ? "Link" : k === "text" ? "Text" : "File")}</button>)}
        </div>
        <div style={{ display: "grid", gap: 10 }}>
          <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))" }}>
            <input className="inp-s" value={f.title} maxLength={200} placeholder={tr("სათაური", "Title")} onChange={(e) => setF({ ...f, title: e.target.value })} />
            <input className="inp-s" value={f.folder} maxLength={80} placeholder={tr("საქაღალდე (არჩევითი)", "Folder (optional)")} list="folders" onChange={(e) => setF({ ...f, folder: e.target.value })} />
            <datalist id="folders">{folders.map((x) => <option key={x} value={x} />)}</datalist>
            <input className="inp-s" value={f.tags} maxLength={200} placeholder={tr("თეგები, მძიმით", "Tags, comma-separated")} onChange={(e) => setF({ ...f, tags: e.target.value })} />
          </div>
          {kind === "link" && <input className="inp-s" value={f.url} maxLength={2000} placeholder="https://" onChange={(e) => setF({ ...f, url: e.target.value })} />}
          {kind === "text" && <textarea className="inp-s" rows={5} maxLength={20000} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} placeholder={tr("ტექსტი, ლექსიკა, სავარჯიშო…", "Text, vocabulary list, exercise…")} />}
          {kind === "file" && <>
            <input type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,image/*,audio/*,video/*" />
            <small style={{ color: "var(--muted)" }}><L ka="ატვირთე მხოლოდ ის, რის გაზიარების უფლებაც გაქვს. მაქს. 50 MB." en="Only upload material you have the right to share. Max 50 MB." /></small>
          </>}
          <button className="btn btn--brand btn--sm" type="button" disabled={busy} onClick={add} style={{ justifySelf: "start" }}>{busy ? "…" : tr("დამატება", "Add")}</button>
        </div>
      </Section>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <input className="inp-s" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tr("ძებნა სათაურით, თეგით, ტექსტით", "Search title, tag, text")} style={{ width: 260 }} />
        <div className="chips">
          <button type="button" className="chip" aria-pressed={!folder} onClick={() => setFolder("")}>{tr("ყველა", "All")}</button>
          {folders.map((x) => <button key={x} type="button" className="chip" aria-pressed={folder === x} onClick={() => setFolder(x)}>📁 {x}</button>)}
        </div>
      </div>
      {list.length ? (
        <div className="row-list">
          {list.map((r) => {
            const shared = (q.data?.shares ?? []).filter((x) => x.resource_id === r.id).length;
            const used = (q.data?.used ?? []).filter((x) => x.resource_id === r.id).length;
            return (
              <div className="row" key={r.id}>
                <div>
                  <b>{ICON[r.kind]} {r.title}</b>{r.folder && <span className="pill" style={{ marginLeft: 6 }}>📁 {r.folder}</span>}
                  <br /><small>{r.tags.map((t) => `#${t}`).join(" ")}{shared ? ` · ${tr(`გაზიარებულია ${shared}`, `shared with ${shared}`)}` : ""}{used ? ` · ${tr(`გამოყენებულია ${used} დავალებაში`, `used in ${used} homework`)}` : ""}</small>
                  {r.kind === "text" && <p style={{ fontSize: "var(--t-sm)", whiteSpace: "pre-wrap", maxHeight: 60, overflow: "hidden" }}>{r.body}</p>}
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "end" }}>
                  {r.kind !== "text" && <button className="btn btn--ghost btn--sm" type="button" onClick={() => openResource(r)}><L ka="გახსნა" en="Open" /></button>}
                  <button className="btn btn--sm" type="button" onClick={() => setShare(r)}><L ka="გაზიარება" en="Share" /></button>
                  <button className="btn btn--ghost btn--sm" type="button" onClick={() => del(r)} aria-label={tr("წაშლა", "Delete")}>×</button>
                </div>
              </div>
            );
          })}
        </div>
      ) : <div className="empty"><b><L ka="ბიბლიოთეკა ცარიელია" en="Your library is empty" /></b></div>}
      {share && (
        <>
          <div className="scrim" onClick={() => setShare(null)} />
          <aside className="panel" role="dialog" aria-label={tr("გაზიარება", "Share")}>
            <div className="panel__h"><b>{share.title}</b><button className="icon-btn" type="button" onClick={() => setShare(null)} aria-label="Close">×</button></div>
            <p style={{ color: "var(--muted)", fontSize: "var(--t-sm)" }}><L ka="მოსწავლე ნახავს მას თავის „ჩემი გეგმა“ გვერდზე." en="The student will see it on their My plan page." /></p>
            {(st.data ?? []).map((s) => {
              const on = (q.data?.shares ?? []).some((x) => x.resource_id === share.id && x.student_id === s.student_id);
              return (
                <label key={s.student_id} className="check">
                  <input type="checkbox" checked={on} onChange={async () => {
                    const r = on ? await supabase.from("resource_shares").delete().eq("resource_id", share.id).eq("student_id", s.student_id)
                      : await supabase.from("resource_shares").insert({ resource_id: share.id, student_id: s.student_id });
                    if (r.error) toast(tr("ვერ შეიცვალა", "Couldn’t update")); refresh();
                  }} /> <span>{s.full_name}</span>
                </label>
              );
            })}
            {!(st.data ?? []).length && <p><L ka="მოსწავლეები ჯერ არ გყავს." en="No students yet." /></p>}
          </aside>
        </>
      )}
    </>
  );
}
