import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Plan = Tables<"plans">;
export type Homework = Tables<"homework">;
export type Resource = Tables<"resources">;
export type PlanItem = { title: string; goal?: string; section?: string; done?: boolean };
export type Checkpoint = { label: string; score: number; date: string };
export type QuizQ = { type: "mc" | "short"; q: string; options?: string[]; answer: string };
export type Criterion = { name: string; max: number };

export const asItems = (v: unknown): PlanItem[] => (Array.isArray(v) ? (v as PlanItem[]) : []);
export const asChecks = (v: unknown): Checkpoint[] => (Array.isArray(v) ? (v as Checkpoint[]) : []);
export const asQuiz = (v: unknown): QuizQ[] => (Array.isArray(v) ? (v as QuizQ[]) : []);
export const asRubric = (v: unknown): Criterion[] => (Array.isArray(v) ? (v as Criterion[]) : []);

type Starter = { key: string; ka: string; en: string; target: [string, string]; items: [string, string][] };
const L = (n: number, ka: string, en: string): [string, string][] => Array.from({ length: n }, (_, i) => [`${ka} ${i + 1}`, `${en} ${i + 1}`]);
export const STARTERS: Starter[] = [
  { key: "ielts", ka: "IELTS — 12 გაკვეთილი", en: "IELTS 12-lesson plan", target: ["ბენდი 7.0", "Band 7.0"], items: [
    ["დიაგნოსტიკური ტესტი", "Diagnostic test"], ["Listening: სექციები 1–2", "Listening: sections 1–2"], ["Listening: სექციები 3–4", "Listening: sections 3–4"],
    ["Reading: სკიმინგი და სკანირება", "Reading: skimming & scanning"], ["Reading: True/False/Not given", "Reading: True/False/Not given"],
    ["Writing Task 1: გრაფიკები", "Writing Task 1: charts"], ["Writing Task 2: სტრუქტურა", "Writing Task 2: structure"], ["Writing Task 2: არგუმენტები", "Writing Task 2: arguments"],
    ["Speaking Part 1–2", "Speaking Parts 1–2"], ["Speaking Part 3", "Speaking Part 3"], ["სრული სანიმუშო გამოცდა", "Full mock test"], ["ანალიზი და ბოლო რჩევები", "Review & exam-day tips"] ] },
  { key: "german", ka: "გერმანული A1 — 8 გაკვეთილი", en: "German A1 in 8 lessons", target: ["A1 სერტიფიკატი", "A1 certificate"], items: [
    ["გაცნობა, ანბანი", "Introductions, alphabet"], ["რიცხვები, დრო", "Numbers, time"], ["ოჯახი, სამსახური", "Family, work"], ["საჭმელი, მაღაზია", "Food, shopping"],
    ["ქალაქი, მიმართულებები", "City, directions"], ["ყოველდღიური რუტინა", "Daily routine"], ["Perfekt — წარსული", "Perfekt — the past"], ["A1 სანიმუშო გამოცდა", "A1 mock exam"] ] },
  { key: "python", ka: "Python — საფუძვლები", en: "Python basics", target: ["პირველი პროექტი", "First project"], items: [
    ["ცვლადები და ტიპები", "Variables & types"], ["პირობები და ციკლები", "Conditions & loops"], ["ფუნქციები", "Functions"], ["სიები და ლექსიკონები", "Lists & dicts"],
    ["ფაილები", "Files"], ["მოდულები, pip", "Modules, pip"], ["მინი-პროექტი", "Mini project"], ["კოდის მიმოხილვა", "Code review"] ] },
  { key: "interview", ka: "გასაუბრებისთვის მზადება — 4 სესია", en: "Interview prep: 4 sessions", target: ["შეთავაზება", "Job offer"], items: [
    ["CV და ისტორია", "CV & your story"], ["ქცევითი კითხვები (STAR)", "Behavioural questions (STAR)"], ["ტექნიკური / საქმის კითხვები", "Technical / case questions"], ["სრული სიმულაცია", "Full mock interview"] ] },
  { key: "math", ka: "ეროვნული გამოცდა მათემატიკაში — 10 კვირა", en: "National exam maths: 10 weeks", target: ["80+ ქულა", "80+ points"], items: L(10, "კვირა", "Week") },
];
export const starterItems = (s: Starter, lang: "ka" | "en"): PlanItem[] => s.items.map(([ka, en]) => ({ title: lang === "ka" ? ka : en }));

export const RUBRICS: { key: string; ka: string; en: string; criteria: Criterion[] }[] = [
  { key: "ielts-w", ka: "IELTS Writing", en: "IELTS Writing", criteria: [
    { name: "Task response", max: 9 }, { name: "Coherence & cohesion", max: 9 }, { name: "Lexical resource", max: 9 }, { name: "Grammar range & accuracy", max: 9 }] },
  { key: "ielts-s", ka: "IELTS Speaking", en: "IELTS Speaking", criteria: [
    { name: "Fluency & coherence", max: 9 }, { name: "Lexical resource", max: 9 }, { name: "Grammar", max: 9 }, { name: "Pronunciation", max: 9 }] },
  { key: "general", ka: "ზოგადი (1–5)", en: "General (1–5)", criteria: [
    { name: "Content", max: 5 }, { name: "Accuracy", max: 5 }, { name: "Effort", max: 5 }] },
];

export const KINDS: Record<string, [string, string]> = {
  reading: ["კითხვა", "Reading"], writing: ["წერა", "Writing"], speaking: ["ლაპარაკი", "Speaking"],
  quiz: ["ქვიზი", "Quiz"], exercise: ["სავარჯიშოები", "Exercise set"], project: ["პროექტი", "Project"],
};

export async function openResource(r: Resource) {
  if (r.kind === "link" && r.url) { window.open(r.url, "_blank", "noopener"); return; }
  if (r.kind === "file" && r.file_path) {
    const { data } = await supabase.storage.from("library").createSignedUrl(r.file_path, 600);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank", "noopener");
  }
}

/** Tiny SVG line chart for checkpoint scores. */
export function trendPath(points: number[], w: number, h: number) {
  if (!points.length) return "";
  const max = Math.max(...points), min = Math.min(...points);
  const span = max - min || 1;
  return points.map((p, i) => `${i ? "L" : "M"}${points.length === 1 ? w / 2 : (i / (points.length - 1)) * w},${h - ((p - min) / span) * (h - 8) - 4}`).join(" ");
}
