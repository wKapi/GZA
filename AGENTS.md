<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture rules
- Home page stays the ported static markup + `src/gza/boot.ts`; it talks to the backend only through `src/gza/bridge.ts` (window.__gzaBridge) so the original script stays intact.
- App pages (auth, /tutors, /tutors/$slug) are React and reuse `gza.css` classes plus `src/gza/app.css`; bilingual text renders both languages via `<L>` and CSS hides the inactive one, avoiding hydration mismatches.
- Links from app pages back to `/` use plain `<a href>` (full reload) because the home script boots once per page load.
- Public catalogue data (tutors, subjects, availability, reviews) is read with the browser client under anon read policies; user data (favorites, profiles) is scoped to auth.uid().
- Booking and money state changes happen only in SECURITY DEFINER Postgres functions (book_slot, pay_booking_test, cancel_booking, confirm_happened, open_dispute, mark_not_a_fit, release_escrow) that check auth.uid(); clients only read bookings/payments, so status and amounts can't be forged and double-booking is blocked by a partial unique index.
- The payment provider is isolated behind `pay_booking_test` (payments.provider = 'test'); a real provider replaces that function plus a webhook route, without touching booking rules.
- Admin and tutor writes go through SECURITY DEFINER RPCs (review_application, update_my_tutor, set_my_availability, reply_to_review, resolve_dispute); tutors have no direct UPDATE on tutors so they can't edit ratings/verification.
- Gza Studio lives under `/_authenticated/studio*`; the layout loads the caller's tutor row and provides it via `StudioCtx` (no tutor row → locked preview). Tutor-only data (time_blocks, student_notes) is RLS-scoped to tutors.user_id; student names reach tutors only via the SECURITY DEFINER `studio_students()` RPC, never by opening profiles RLS.
- Messages are written only through `send_message` (requires a booking between the pair, flags phone/email/off-platform hints); clients read via RLS and subscribe with Realtime.
- Slot validity (notice, window, daily cap, buffer/overlap, blocks) lives in `_assert_slot`, shared by single and package bookings; `tutor_busy` expands bookings and blocks to 30-minute start slots.
- Teaching tools (resources, resource_shares, plans, homework) are tutor-owned via `is_my_tutor()`; assigning to a student requires `has_booking_with()`. Cross-table RLS checks go through SECURITY DEFINER helpers (`resource_shared_with_me`, `resource_tutor`) to avoid policy recursion. Students change homework only via `submit_homework` (auto-grades quizzes); tutors return via `return_homework`.
- Library files live in the private `library` bucket under `<tutor_id>/...`; students open shared files through short-lived signed URLs.
- Studio business tools (pricing, profile edits, review pin/flag, waitlist) write only via SECURITY DEFINER RPCs keyed on `my_tutor_id()`; price changes are rate-limited server-side via `tutors.price_changed_at`.
- Studio AI drafts go through the authenticated `aiAssist` server function (Lovable AI Gateway); it checks `tutors.ai_enabled` and a monthly cap, and records only counts in `ai_usage` via the admin client — never content.
- Support tickets are written only via `open_ticket`/`reply_ticket` RPCs; one `SupportDesk` component serves both Studio and the admin panel.
- Gza Control (/admin) permissions: staff roles live in `staff_role_assignments`; every admin RPC checks `has_permission(auth.uid(),'resource:action')` and calls `audit_write`. Staff/audit/approval tables have no client policies — read only via SECURITY DEFINER `admin_*` RPCs. Staff read policies use per-table `has_permission` (never blanket has_role admin) so each role sees only what it needs; staff never read private messages directly.
- `audit_log` is append-only (triggers block update/delete/truncate) with a sha256 hash chain verified by `_verify_chain()` nightly; role changes go through `approval_requests` (requester can't approve, 72h expiry), applied directly only when no second approver exists.
- Tutor lifecycle (live/paused/suspended/offboarded) and application decisions change only via admin RPCs (admin_set_tutor_status, admin_app_decide); public tutor reads show only live/paused. Ticket internal notes have no client policy — read via admin_ticket_notes.
