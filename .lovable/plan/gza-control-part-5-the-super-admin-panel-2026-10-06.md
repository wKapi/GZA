# Gza Control (Part 5) — the Super Admin panel

Part 5 replaces the current `/admin` page. Your upload only included the opening (roles and permissions) plus the acceptance checklist, so the plan follows the checklist. Built in phases; each phase is usable on its own.

## Phase 7a — Foundation (build first)
- Staff roles: super_admin (max 5), ops_manager, support_agent, verifier, trust_safety, finance, content_editor, marketing, analyst, auditor_readonly. People can hold several roles; per-person grant/deny overrides with expiry and reason.
- Permissions as `resource:action`; every admin action checks permission on the server and writes the audit log.
- Audit log: append-only (cannot be edited or deleted), with a hash chain and a nightly tamper check.
- Four-eyes approvals: expensive actions (big refunds, bans, role changes, config) create a request; a different person approves; expired requests do nothing; shows before/after.
- Personal data masked by default; "reveal" needs a reason and is logged.
- New Gza Control shell: sidebar by module, global search (users, bookings, payments, tickets, packages) respecting permissions, Staff & roles page, Audit log page, Approvals inbox.
- Existing admin tabs (applications, disputes, packages, support, flagged reviews, stats) move into the new shell.
- Your admin account becomes super_admin.

## Phase 7b — Operations
Applications pipeline (SLA, assignment, checklist, scorecard, 4 decisions), tutor management (pause, suspend with lesson handling, offboard, tier/commission override with approval), moderation queue with keyboard shortcuts, booking/package actions showing money consequences, support desk upgrades (SLA timers, KA/EN macros, notes, collision warning, CSAT, one appeal), read-only time-boxed impersonation.

## Phase 7c — Money
Double-entry ledger for every money movement, trial balance + imbalance alert, approval thresholds for refunds/payouts/adjustments, payout batch bank CSV, reconciliation and period close, commission changes with preview and effective date.

## Phase 7d — Safety and risk
Reports, strikes ladder, ban list checked at sign-up/application/checkout, message-guard review, review removal only by allowed categories, risk rules with 30-day simulation and % rollout.

## Phase 7e — Content, platform, compliance
CMS with drafts/schedule/rollback, translation manager, legal versions with re-acceptance, settings registry with history, feature flags/kill switches, maintenance mode, job monitor, data-request (DSR) workflow with 30-day SLA, metric definitions, analyst role without personal data.

## Not possible yet
- Paging on-call within a minute, email templates/test-send, scheduled reports: need an email/SMS sending setup.
- Real bank payouts and provider reconciliation: need BOG/TBC integration.
- Separate `admin.` subdomain: needs your custom domain; until then `/admin` is noindex.
- Separate staff login: v1 uses your existing account plus staff roles.

## Technical notes
- New tables: staff_roles, permissions, role_permissions, staff_role_assignments, permission_overrides, audit_log, approval_requests. Clients get no direct read on audit_log/staff_*; access only via SECURITY DEFINER RPCs that call `has_permission()`.
- audit_log: triggers block UPDATE/DELETE; each row stores sha256(prev_hash || row).
- Existing admin RPCs switch from `has_role('admin')` to `has_permission(...)` and log to audit.
