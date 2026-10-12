import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export const COMMISSION = 0.15;

export type LedgerRow = {
  id: string; booking_id: string; student_id: string; date: string;
  type: "trial" | "single" | "package";
  gross: number; commission: number; net: number;
  status: "held" | "released" | "refunded" | "disputed" | "scheduled";
  releasesAt: string | null;
};

/** All of this tutor's bookings and payments, unbounded by date (for year totals and taxes). */
export const moneyQuery = (tutorId: string) =>
  queryOptions({
    queryKey: ["studio-money", tutorId],
    queryFn: async () => {
      const [bookings, payments] = await Promise.all([
        allRows<Tables<"bookings">>((a, z) => supabase.from("bookings").select("*").eq("tutor_id", tutorId).order("starts_at").order("id").range(a, z)),
        allRows<Tables<"payments">>((a, z) => supabase.from("payments").select("*, bk:bookings!inner(tutor_id)").eq("bk.tutor_id", tutorId).order("id").range(a, z) as never),
      ]);
      return { bookings, payments, ledger: buildLedger(bookings, payments) };
    },
    staleTime: 30_000,
  });

/** Reads every page (the server returns at most 1000 rows per request). */
export async function allRows<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await page(from, from + 999);
    if (error) throw error;
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < 1000) return out;
  }
}

function buildLedger(bookings: Tables<"bookings">[], payments: Tables<"payments">[]): LedgerRow[] {
  const byBooking = new Map(payments.map((p) => [p.booking_id, p]));
  const rows: LedgerRow[] = [];
  for (const b of bookings) {
    const p = byBooking.get(b.id);
    const type = b.package_purchase_id ? "package" : b.is_trial ? "trial" : "single";
    if (p) {
      const gross = Number(p.amount_gel);
      rows.push({
        id: p.id, booking_id: b.id, student_id: b.student_id, date: b.starts_at, type,
        gross, commission: Number(p.commission_gel), net: Number(p.tutor_payout_gel),
        status: p.status, releasesAt: p.status === "held" ? new Date(Date.parse(b.ends_at) + 24 * 3600_000).toISOString() : p.released_at,
      });
    } else if (b.package_purchase_id && b.alloc_tetri && b.status !== "cancelled" && b.status !== "expired") {
      const gross = b.alloc_tetri / 100;
      const commission = Math.round(gross * COMMISSION * 100) / 100;
      const done = b.status === "completed";
      rows.push({
        id: b.id, booking_id: b.id, student_id: b.student_id, date: b.starts_at, type,
        gross, commission, net: Math.round((gross - commission) * 100) / 100,
        status: done ? "released" : Date.parse(b.ends_at) < Date.now() ? "held" : "scheduled",
        releasesAt: done ? b.updated_at : new Date(Date.parse(b.ends_at) + 24 * 3600_000).toISOString(),
      });
    }
  }
  return rows.sort((a, b) => b.date.localeCompare(a.date));
}

export const gel = (n: number) => `${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₾`;

export function downloadCsv(name: string, header: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => { const s = String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const csv = "\uFEFF" + [header, ...rows].map((r) => r.map(esc).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export const TYPE: Record<LedgerRow["type"], [string, string]> = { trial: ["საცდელი", "Trial"], single: ["ერთჯერადი", "Single"], package: ["პაკეტის გაკვეთილი", "Package lesson"] };
export const STATUS: Record<LedgerRow["status"], [string, string]> = {
  held: ["დაკავებული", "Held"], released: ["გათავისუფლებული", "Released"], refunded: ["დაბრუნებული", "Refunded"], disputed: ["სადავო", "Disputed"], scheduled: ["დაგეგმილი", "Scheduled"],
};

export const payoutSettingsQuery = (tutorId: string) => ({
  queryKey: ["payout-settings", tutorId],
  queryFn: async () => (await supabase.from("tutor_payout_settings").select("*").eq("tutor_id", tutorId).maybeSingle()).data,
});
