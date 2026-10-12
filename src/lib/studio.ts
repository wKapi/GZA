import { queryOptions } from "@tanstack/react-query";
import { createContext, useContext } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type StudioTutor = Tables<"tutors">;
export type StudioBooking = Tables<"bookings">;
export type StudioStudent = {
  student_id: string; full_name: string; goal: string | null; lessons_done: number;
  last_lesson: string | null; next_lesson: string | null; first_lesson: string | null; earned: number;
  has_package: boolean; pkg_left: number | null; pkg_until: string | null; unread: number; last_msg: string | null; rating: number | null;
};

export const StudioCtx = createContext<{ tutor: StudioTutor; uid: string } | null>(null);
export function useStudio() {
  const v = useContext(StudioCtx);
  if (!v) throw new Error("StudioCtx missing");
  return v;
}

export const myTutorQuery = (uid: string) =>
  queryOptions({
    queryKey: ["studio-tutor", uid],
    queryFn: async () => {
      const { data, error } = await supabase.from("tutors").select("*").eq("user_id", uid).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export const studioDataQuery = (tutorId: string) =>
  queryOptions({
    queryKey: ["studio-data", tutorId],
    queryFn: async () => {
      const since = new Date(Date.now() - 120 * 86400_000).toISOString();
      const [b, p, r, a, bl, pk] = await Promise.all([
        supabase.from("bookings").select("*").eq("tutor_id", tutorId).gte("starts_at", since).order("starts_at"),
        supabase.from("payments").select("*"),
        supabase.from("reviews").select("*").eq("tutor_id", tutorId),
        supabase.from("availability_rules").select("*").eq("tutor_id", tutorId),
        supabase.from("time_blocks").select("*").eq("tutor_id", tutorId).gte("ends_at", since).order("starts_at"),
        supabase.from("package_purchases").select("*").eq("tutor_id", tutorId),
      ]);
      return {
        bookings: b.data ?? [], payments: p.data ?? [], reviews: r.data ?? [], rules: a.data ?? [],
        blocks: bl.data ?? [], packages: pk.data ?? [],
      };
    },
    staleTime: 15_000,
  });

export const studentsQuery = () =>
  queryOptions({
    queryKey: ["studio-students"],
    queryFn: async (): Promise<StudioStudent[]> => {
      const { data, error } = await supabase.rpc("studio_students");
      if (error) throw error;
      return (data ?? []) as StudioStudent[];
    },
    staleTime: 15_000,
  });

export type Stage = "trial" | "active" | "package" | "risk" | "alumni";
export function stageOf(s: StudioStudent): Stage {
  const now = Date.now();
  const last = s.last_lesson ? Date.parse(s.last_lesson) : 0;
  if (s.has_package && s.pkg_until && Date.parse(s.pkg_until) - now < 7 * 86400_000 && (s.pkg_left ?? 0) >= 3) return "risk";
  if (s.lessons_done === 0) return "trial";
  if (!s.next_lesson && now - last > 14 * 86400_000) return now - last > 60 * 86400_000 && !s.has_package ? "alumni" : "risk";
  if (s.has_package) return "package";
  return "active";
}
export const STAGE: Record<Stage, [string, string]> = {
  trial: ["საცდელი", "Trial"], active: ["აქტიური", "Active"], package: ["პაკეტი", "Package"],
  risk: ["რისკის ქვეშ", "At risk"], alumni: ["კურსდამთავრებული", "Alumni"],
};

export const shortName = (full: string) => {
  const [f, l] = full.trim().split(/\s+/);
  return l ? `${f} ${l[0]}.` : f || "Student";
};
export const initials = (full: string) => full.trim().split(/\s+/).map((x) => x[0]).slice(0, 2).join("").toUpperCase() || "S";

export function sumPayout(payments: Tables<"payments">[], ids: Set<string>, status: string[], from: number, to: number, bookings: StudioBooking[]) {
  const byId = new Map(bookings.map((b) => [b.id, b]));
  return payments.filter((p) => ids.has(p.booking_id) && status.includes(p.status)).reduce((s, p) => {
    const t = Date.parse(byId.get(p.booking_id)!.starts_at);
    return t >= from && t < to ? s + Number(p.tutor_payout_gel) : s;
  }, 0);
}
