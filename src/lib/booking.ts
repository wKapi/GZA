import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Booking = Tables<"bookings">;
export type Payment = Tables<"payments">;

const TZ_MS = 4 * 3600_000;
/** Tbilisi wall-clock day (as UTC Date at 00:00) + minutes → real instant. */
export const slotInstant = (day: Date, minute: number) => new Date(day.getTime() + minute * 60_000 - TZ_MS);
/** Real instant → Tbilisi wall-clock pieces. */
export const tb = (iso: string | Date) => new Date(new Date(iso).getTime() + TZ_MS);

export function fmtWhen(iso: string, lang: "ka" | "en") {
  const d = tb(iso);
  const wd = (lang === "ka"
    ? ["კვირა", "ორშაბათი", "სამშაბათი", "ოთხშაბათი", "ხუთშაბათი", "პარასკევი", "შაბათი"]
    : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"])[d.getUTCDay()];
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${wd} ${d.getUTCDate()}/${d.getUTCMonth() + 1} · ${hh}:${mm}`;
}

export const busyQuery = (tutorId: string) =>
  queryOptions({
    queryKey: ["busy", tutorId],
    queryFn: async (): Promise<Set<number>> => {
      const { data, error } = await supabase.rpc("tutor_busy", { _tutor: tutorId });
      if (error) throw error;
      return new Set((data ?? []).map((r) => new Date(r.starts_at).getTime()));
    },
    staleTime: 15_000,
  });

export const myBookingsQuery = (uid: string) =>
  queryOptions({
    queryKey: ["my-bookings", uid],
    queryFn: async () => {
      const [{ data: b, error }, { data: p, error: e2 }, { data: c, error: e3 }] = await Promise.all([
        supabase.from("bookings").select("*").eq("student_id", uid).order("starts_at", { ascending: true }),
        supabase.from("payments").select("*").order("created_at", { ascending: false }),
        supabase.from("credits").select("*").eq("student_id", uid),
      ]);
      if (error) throw error;
      if (e2) throw e2;
      if (e3) throw e3;
      return { bookings: b ?? [], payments: p ?? [], credits: c ?? [] };
    },
  });

const ERR: Record<string, [string, string]> = {
  not_signed_in: ["ჯერ შედი ანგარიშზე.", "Please log in first."],
  slot_taken: ["ეს დრო ახლახან დაიკავეს. აირჩიე სხვა.", "Someone just took that time. Pick another one."],
  slot_invalid: ["ეს დრო მიუწვდომელია.", "That time isn’t available."],
  slot_out_of_range: ["აირჩიე დრო მინიმუმ 1 საათით მოგვიანებით.", "Pick a time at least 1 hour from now."],
  hold_expired: ["10 წუთი ამოიწურა და დრო გათავისუფლდა.", "Your 10-minute hold ran out and the time was released."],
  not_cancellable: ["ამ გაკვეთილის გაუქმება აღარ შეიძლება.", "This lesson can no longer be cancelled."],
  own_profile: ["საკუთარ თავთან ვერ დაჯავშნი.", "You can’t book yourself."],
  already_reviewed: ["ეს გაკვეთილი უკვე შეაფასე.", "You’ve already reviewed this lesson."],
  bad_rating: ["აირჩიე 1-დან 5-მდე.", "Pick 1 to 5 stars."],
  packages_paused: ["მასწავლებელი ახალ პაკეტებს დროებით არ იღებს.", "This tutor has paused new packages."],
  packages_full: ["მასწავლებელს პაკეტის სტუდენტების ლიმიტი შეევსო.", "This tutor has no room for new package students."],
  package_unavailable: ["ეს პაკეტი აღარ არის ხელმისაწვდომი.", "This package isn’t offered any more."],
  package_active: ["ამ მასწავლებელთან უკვე გაქვს აქტიური პაკეტი.", "You already have an active package with this tutor."],
  package_ended: ["ეს პაკეტი დასრულდა.", "This package has ended."],
  no_lessons_left: ["პაკეტში გაკვეთილი აღარ დარჩა.", "No lessons left in this package."],
  after_validity: ["ეს დრო პაკეტის ვადის შემდეგაა.", "That time is after your package ends."],
  not_allowed: ["ეს მოქმედება ახლა შეუძლებელია.", "That isn’t possible right now."],
  bad_discount: ["ფასდაკლება უნდა იყოს 0-დან 20%-მდე.", "Discount must be between 0 and 20%."],
  day_full: ["ამ დღეს მასწავლებელს ადგილი აღარ აქვს.", "This tutor’s day is full."],
  not_accepting: ["მასწავლებელი ახლა ახალ მოსწავლეებს არ იღებს.", "This tutor isn’t taking new students right now."],
  already_used: ["გარანტია უკვე გამოყენებულია.", "You’ve already used the guarantee."],
};
export function rpcError(e: unknown, lang: "ka" | "en"): string {
  const m = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e);
  const k = Object.keys(ERR).find((x) => m.includes(x));
  const pair: [string, string] = k ? ERR[k]! : ["რაღაც შეცდა. სცადე თავიდან.", "Something went wrong. Please try again."];
  return lang === "ka" ? pair[0] : pair[1];
}
