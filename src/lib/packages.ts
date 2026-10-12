import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Tier = Tables<"package_tiers">;
export type Offer = Tables<"tutor_package_offers">;
export type Purchase = Tables<"package_purchases">;

export const TIER_NAME: Record<string, [string, string]> = {
  starter: ["სტარტი", "Starter"],
  steady: ["რიტმი", "Steady"],
  monthly: ["თვიური", "Monthly"],
};
export const tierName = (tier: string, lang: "ka" | "en") => (TIER_NAME[tier] ?? [tier, tier])[lang === "ka" ? 0 : 1];

export const tiersQuery = () =>
  queryOptions({
    queryKey: ["package-tiers"],
    queryFn: async (): Promise<Tier[]> => {
      const { data, error } = await supabase.from("package_tiers").select("*").order("sort_order");
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 10 * 60_000,
  });

export const offersQuery = () =>
  queryOptions({
    queryKey: ["package-offers"],
    queryFn: async (): Promise<Offer[]> => {
      const { data, error } = await supabase.from("tutor_package_offers").select("*").eq("enabled", true);
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 60_000,
  });

/** All money math in tetri (1 ₾ = 100 tetri). */
export function quote(singleGel: number, lessons: number, discountPct: number) {
  const full = lessons * singleGel * 100;
  const total = lessons * singleGel * (100 - discountPct); // exact integer tetri
  return { total, perLesson: total / lessons, savings: full - total, full };
}
/** Formats an integer tetri amount as lari text (no symbol). Not the same as money.ts gel(), which takes lari. */
export const tetri = (tetri: number) => (tetri / 100).toFixed(2).replace(/\.00$/, "");
export const tetri2 = (tetri: number) => (tetri / 100).toFixed(2);

export type TutorOffer = { tier: Tier; discount: number; q: ReturnType<typeof quote> };
export function offersFor(tutor: { id: string; price_gel: number; packages_paused?: boolean }, offers: Offer[], tiers: Tier[]): TutorOffer[] {
  if (tutor.packages_paused) return [];
  return tiers
    .map((tier) => {
      const o = offers.find((x) => x.tutor_id === tutor.id && x.tier === tier.tier && x.enabled);
      return o ? { tier, discount: o.discount_pct, q: quote(tutor.price_gel, tier.lessons, o.discount_pct) } : null;
    })
    .filter((x): x is TutorOffer => !!x);
}
/** Lowest per-lesson price in tetri, or null when no packages. */
export function lowestPerLesson(list: TutorOffer[]) {
  return list.length ? Math.min(...list.map((o) => o.q.perLesson)) : null;
}

export const myPackagesQuery = (uid: string) =>
  queryOptions({
    queryKey: ["my-packages", uid],
    queryFn: async () => {
      const [{ data: p, error }, { data: b, error: e2 }] = await Promise.all([
        supabase.from("package_purchases").select("*").eq("student_id", uid).order("created_at", { ascending: false }),
        supabase.from("bookings").select("*").eq("student_id", uid).not("package_purchase_id", "is", null).order("starts_at"),
      ]);
      if (error) throw error;
      if (e2) throw e2;
      return { packages: p ?? [], bookings: b ?? [] };
    },
  });

export function pkgState(p: Purchase, bookings: Tables<"bookings">[]) {
  const mine = bookings.filter((b) => b.package_purchase_id === p.id && b.status !== "cancelled" && b.status !== "expired");
  const now = Date.now();
  const done = mine.filter((b) => Date.parse(b.ends_at) <= now).length;
  const scheduled = mine.filter((b) => Date.parse(b.ends_at) > now);
  const left = p.lessons_total - p.lessons_used;
  const ended = p.status !== "active" || Date.parse(p.valid_until) <= now;
  const daysLeft = Math.ceil((Date.parse(p.valid_until) - now) / 86_400_000);
  return { done, scheduled, left, ended, daysLeft, next: scheduled[0] ?? null };
}

export function fmtDate(iso: string, lang: "ka" | "en") {
  return new Date(iso).toLocaleDateString(lang === "ka" ? "ka-GE" : "en-GB", { day: "numeric", month: "short", timeZone: "Asia/Tbilisi" });
}

