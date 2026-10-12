import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const AI_MONTHLY_LIMIT = 200;

const KINDS = ["summary", "homework", "reply", "translate", "plan", "feedback"] as const;
export type AiKind = (typeof KINDS)[number];

const SYSTEM: Record<AiKind, string> = {
  summary: "Turn the tutor's rough lesson notes into a short post-lesson summary for the student with three headed parts: Covered, Practise before next time, Next lesson. Keep it warm and under 120 words.",
  homework: "Suggest 3 concrete homework tasks for the given topic and level. For each: title, 1-2 sentence instructions, estimated minutes. Use a numbered list.",
  reply: "Draft a reply from a tutor to a student's message. Never include phone numbers, emails or off-platform payment suggestions. Keep it under 80 words.",
  translate: "Translate the text between Georgian and English (detect the source language and output only the translation in the other language). Keep tone and formatting.",
  plan: "Create a lesson-by-lesson plan outline: one line per lesson with a focus and a checkpoint every 4 lessons. Use a numbered list.",
  feedback: "Review the student's writing. List up to 8 specific corrections as 'original → suggestion (why)', then 2 sentences of encouraging overall feedback.",
};

export const aiAssist = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      kind: z.enum(KINDS),
      text: z.string().trim().min(3).max(6000),
      tone: z.enum(["friendly", "professional", "short"]).optional(),
      lang: z.enum(["ka", "en"]).default("en"),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: tutor } = await context.supabase.from("tutors").select("id, ai_enabled").eq("user_id", context.userId).maybeSingle();
    if (!tutor) return { error: "not_tutor" as const };
    if (!tutor.ai_enabled) return { error: "disabled" as const };
    const month = new Date().toISOString().slice(0, 7);
    const { data: usage } = await context.supabase.from("ai_usage").select("count").eq("tutor_id", tutor.id).eq("month", month);
    const used = (usage ?? []).reduce((s, r) => s + r.count, 0);
    if (used >= AI_MONTHLY_LIMIT) return { error: "limit" as const };

    const key = process.env["LOVABLE_API_KEY"];
    if (!key) return { error: "unavailable" as const };
    const langLine = data.kind === "translate" ? "" : ` Write in ${data.lang === "ka" ? "Georgian" : "English"}.`;
    const toneLine = data.kind === "reply" && data.tone ? ` Tone: ${data.tone}.` : "";
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: `You help tutors on Gza, a Georgian tutoring marketplace. ${SYSTEM[data.kind]}${langLine}${toneLine} Output plain text only.` },
          { role: "user", content: data.text },
        ],
      }),
    });
    if (res.status === 429) return { error: "busy" as const };
    if (res.status === 402) return { error: "unavailable" as const };
    if (!res.ok) return { error: "unavailable" as const };
    const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const out = json.choices?.[0]?.message?.content?.trim() ?? "";

    // count only (no content stored)
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin.from("ai_usage").select("count").eq("tutor_id", tutor.id).eq("month", month).eq("kind", data.kind).maybeSingle();
    await supabaseAdmin.from("ai_usage").upsert({ tutor_id: tutor.id, month, kind: data.kind, count: (row?.count ?? 0) + 1 });
    return { text: out, used: used + 1 };
  });
