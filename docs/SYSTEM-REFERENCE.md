# CvSU Facility Services & Maintenance System — Reference

_Last updated: 12 Sep 2026 · rev `6a01a54`_

One document covering how the system works end to end: roles and the report lifecycle, every feature area, the data model, the external services it talks to, the authorization audit that shipped on 2026-08-17, the idle auto-logout added the same day, and the critic-feedback roadmap (all 8 phases) completed 2026-09-12.

**At a glance:** 4 user roles · 13 data models · 21 API routes · 7 routes hardened in the security pass · 10-minute idle auto-logout · 0 open critical findings · audit trail live · Analytics charts + PDF export live.

---

## 1. Overview

A **Next.js (App Router) + Prisma + Supabase** capstone application for reporting and resolving facility maintenance issues at CvSU. It's a single-page client — `src/app/page.tsx` — that swaps its entire view based on the logged-in user's role rather than routing between separate pages.

At its core it's a ticketing system: a student or faculty member files a report, it moves through a fixed review-and-repair workflow, and the General Services Office (GSO) tracks it — including which maintenance worker is assigned and when — until it's resolved.

---

## 2. Roles & Workflow

Four roles, each with its own dashboard. Reports move through a fixed sequence of statuses — GSO can jump straight to any status; faculty can only move a report into the two review stages.

| Role | Dashboard does | Can't do |
|---|---|---|
| **STUDENT** | Files reports (title, description, priority, department/location, optional photo/doc); tracks own tickets; rates & leaves feedback once resolved. | Pick a category; see other students' reports; see org-wide stats. |
| **FACULTY** | Reviews reports filed in their own department; forwards validated ones to GSO. | Touch reports outside their department; assign personnel or categories. |
| **GSO_STAFF** | Assigns the category, acknowledges, assigns a maintenance worker with a time slot, progresses status through to resolved. | Create departments or manage user accounts (admin-only). |
| **ADMIN** | Everything GSO can do, plus manages **all** user accounts (students, faculty, GSO, admin — view/filter/deactivate/reactivate; direct account creation is GSO/Admin-only, students/faculty self-register), departments, the personnel roster, and the audit log. | — |

**Report status flow:**

```
SUBMITTED → UNDER_REVIEW → FORWARDED_TO_GSO → ACKNOWLEDGED → IN_PROGRESS → RESOLVED → CLOSED
                                                                    ↘ REJECTED
```

---

## 3. Feature Areas

- **Reports** — full CRUD, public + staff-only internal comments, complete status-change history, image + **required** supporting document upload (enforced both client- and server-side), star-rating feedback once resolved.
- **Personnel management** — Admin maintains a worker roster by specialization. GSO assigns a worker to a report with a time window — server-side overlap checks block double-booking. Includes a weekly calendar view.
- **Analytics Dashboard** — real `recharts` charts (daily/monthly/bi-monthly volume, status breakdown, by department, by category), GSO/Admin only, plus a **Download PDF Report** button (`src/lib/pdf-export.ts`, jsPDF + html2canvas-pro) that produces exact-figure tables followed by chart snapshots — the printable/bi-monthly report the critic asked for.
- **Notifications** — in-app bell, fired on new reports, status changes (including when a report is auto-resolved via task completion, not just a manual status edit), comments, and personnel assignment.
- **Chatbot** — canned answers for common questions, falls back to an AI assistant for anything else. Login required.
- **Admin console** — manage all user accounts (all 4 roles, with reactivation), departments, the personnel roster, and the audit log.
- **Audit trail** — every admin/workflow mutation (user create/deactivate/reactivate, report status changes, personnel assignment/task lifecycle, personnel roster CRUD, department creation) writes to `AuditLog` via `src/lib/audit.ts`; viewable on the Admin dashboard's Audit Log tab (`GET /api/admin/audit-log`).
- **Idle auto-logout** — after 10 minutes of no mouse/keyboard/touch activity, the user is signed out automatically with no confirmation prompt. A `?idleDebug=1` dev-only shortcut shrinks this to 15s for quick manual testing (hard-gated off in production).

---

## 4. Data Model

**Models (13):** Department, User, Report, Image, Comment, StatusHistory, Notification, AuditLog, ChatSession, ChatMessage, Feedback, Personnel, TaskSchedule, PersonnelAssignment.

**Enums (7):**

| Enum | Values |
|---|---|
| `UserRole` | STUDENT · FACULTY · GSO_STAFF · ADMIN |
| `ReportStatus` | SUBMITTED · UNDER_REVIEW · FORWARDED_TO_GSO · ACKNOWLEDGED · IN_PROGRESS · RESOLVED · REJECTED · CLOSED |
| `Priority` | LOW · MEDIUM · HIGH · URGENT |
| `Category` | CARPENTRY · MASONRY · PLUMBING · ELECTRICAL · AUXILIARY (GSO-assigned, not chosen by the reporter) |
| `Specialization` | same five, plus GENERAL — describes a worker, not a report |
| `PersonnelStatus` | ACTIVE · ON_LEAVE · INACTIVE |
| `TaskStatus` | SCHEDULED · IN_PROGRESS · COMPLETED · CANCELLED |

**Ticket numbers** are generated as `CvSU-YYYY-MM-XXXX` with a retry loop against unique-constraint failures — safe under concurrent submissions, not a naive count. Every status change writes to `StatusHistory` (who, when, notes). `AuditLog` is now live (see Feature Areas) — as of 12 Sep 2026 every admin/workflow mutation writes an entry via `src/lib/audit.ts`.

---

## 5. Security Hardening — Audit of 17 Aug 2026

There's no global middleware; every API route enforces its own auth. All 19 route handlers were audited and every finding was fixed in commit `7661b5a`.

| Severity | Route | Problem → fix |
|---|---|---|
| 🔴 Critical | `POST /departments` | Anyone, logged in or not, could create departments → now **ADMIN only**. |
| 🔴 Critical | `GET /reports/[id]/comments` | No auth check at all, and the internal-comment filter *failed open* — unauthenticated requests got staff-only notes on any report → now requires auth, scoped by ownership/department. |
| 🟠 High | `GET /reports/[id]/comments` | Any logged-in user could read any report's comments (IDOR) → scoped to the reporter, their department (faculty), or GSO/admin. |
| 🟠 High | `GET /reports/[id]/assign-personnel` | Any authenticated user could see who's assigned to any report → restricted to GSO/admin or the report's own reporter. |
| 🟡 Medium | `POST /chat` | No auth — open to AI-cost abuse → now requires a session. |
| 🟡 Medium | `GET /statistics` | Students/faculty received full org-wide dashboard stats → now scoped to just their own count. |
| 🟡 Medium | `PUT /reports/[id]/status` | `assignedToId` was trusted straight from the request body → now validated against a real GSO/admin user. |
| ⚪ Bonus | `POST /auth/register` | Role enum didn't match the frontend or Prisma's schema — faculty signup silently 500'd → enum fixed, plus a `ZodError.errors` → `.issues` bug on the same route. |

**How it was verified:** logged in as each seeded role (student, faculty, GSO, admin) against the real dev database and hit every changed endpoint — confirmed unauthenticated and cross-role/cross-owner requests are now rejected, and confirmed every legitimate flow (admin creating a department, faculty/student registration, GSO assigning a worker, a student reading their own report) still works. All throwaway test data created during verification was deleted afterward; report count was confirmed back to its original 34.

---

## 6. Integrations

| Service | Used for | Notes |
|---|---|---|
| **NextAuth.js** | Login & session management | Credentials provider, bcrypt password check, JWT session (30-day), role + departmentId embedded in the token. Production refuses to start without `NEXTAUTH_SECRET` (no hardcoded fallback); session cookies are `Secure` in production. |
| **Supabase Postgres** | Primary database, via Prisma | Connection pooled with `connection_limit=1` after an earlier pool-exhaustion bug. |
| **Supabase Storage** | Report image/document uploads | Two **private** buckets — nothing is publicly reachable. Files are served only through the authenticated `GET /api/files/[bucket]/[path]` endpoint, which checks role/report ownership and redirects to a 5-minute signed URL. MIME **and** extension must both validate server-side; paths are namespaced by user ID. Legacy public URLs were migrated by `prisma/migrate-files-to-private.mjs` (20 Oct 2026). |
| **z-ai-web-dev-sdk** | Chatbot's AI responses | Falls back to canned answers first; now requires login. |
| **Vercel** | Hosting / deploy target | Build runs `prisma generate` first, after a stale-schema bug. |
| **bcryptjs** | Password hashing | 10 salt rounds, used at both registration and login. |
| **Zod** | Request validation | Used on nearly every POST/PUT body across the API. |

---

## 7. Stack & Other Details

- **UI stack** — shadcn/ui + Radix primitives, Tailwind, next-themes (dark mode), date-fns, TanStack Query for all client data fetching. Shared presentation logic lives in `src/lib/report-meta.ts` (status labels/colors, category icons — one source of truth instead of duplicated per-component maps) and `src/lib/permissions.ts` (role-check helpers like `isGSOOrAdmin`, used across the API routes instead of inline `role !== 'ADMIN'` checks).
- **Branding** — the CvSU mark is a single swappable asset, `public/logo.svg` (currently a green placeholder monogram), rendered everywhere via `src/components/layout/logo.tsx` and shared with the favicon (`src/app/layout.tsx`) — replacing that one file updates the whole app once the official seal is available. The brand green is tokenized as `--primary`/`--ring`/`--sidebar-primary` (same oklch hue, `144.4`) in `src/app/globals.css`, defined for **both** light and dark mode — dark mode previously fell back to shadcn's unthemed grayscale defaults, silently dropping the brand color. `src/components/layout/header.tsx` and `sidebar.tsx` were deleted as dead code (never imported — the live app shell is built inline in `src/app/page.tsx`) that duplicated this styling with hardcoded, non-dark-mode-aware colors.
- **Installed but unused** — `@dnd-kit/*` and `@mdxeditor/editor` are dependencies but nothing in `src/` imports them — likely scaffold leftovers. `recharts` and the shadcn `ChartContainer` wrapper are now wired up in `src/components/dashboard/analytics-charts.tsx` (see Feature Areas).
- **next-intl** — installed (i18n-ready) but not obviously wired into any dashboard — worth confirming if multi-language was ever planned.

---

## 8. Recent History

- **Earlier** — Feedback & category rework: student feedback/ratings, revised categories, GSO category assignment, admin user management.
- **01 Aug** — Personnel management shipped: worker roster, assignment with server-side double-booking prevention.
- **01 Aug** — Role-gated personnel actions: add/edit/delete hidden from non-admin users.
- **Mid-Aug** — Login/register redesign: registration restricted to `@cvsu.edu.ph` addresses.
- **Mid-Aug** — Bugfixes: Carpentry icon rendering, personnel availability check, GSO worker status updates.
- **17 Aug** — Full authorization audit: all 19 API routes reviewed; every finding fixed, tested live, and pushed (`7661b5a`).
- **17 Aug** — Idle auto-logout added: 15-minute inactivity timeout with a 60-second warning, verified live with a real headless-browser run (`1b03eb5`).
- **11 Sep** — Foundational cleanup pass, in response to technical-critic demo feedback (see Open Items): fixed the Admin dashboard's test-account list (was showing a faculty email that didn't match the seed data), removed an orphaned migration script referencing role values that no longer exist, consolidated duplicated status/category-icon maps into `src/lib/report-meta.ts` (also fixed a stale `Category` list in the report filter that listed categories the schema doesn't have), added `src/lib/permissions.ts` and applied it across the personnel/reports/admin API routes, and expanded `prisma/seed.ts` to generate ~110 realistic demo reports (all 8 statuses, all 5 categories, ~6 months of history, personnel assignments, comments, and feedback) alongside the existing real data.
- **11–12 Sep** — Analytics Dashboard charts shipped: real `recharts` visualizations plus a PDF export (`src/lib/pdf-export.ts`) covering exact-figure tables and a bi-monthly summary — the printable GSO report the critic asked for.
- **12 Sep** — Complete User Management: Admin can now view/filter/deactivate/reactivate accounts across all 4 roles, not just GSO/Admin (`src/app/api/admin/users/route.ts`).
- **12 Sep** — Audit trail shipped: `src/lib/audit.ts` + `GET /api/admin/audit-log`, wired into every admin/workflow mutation, with an Admin dashboard tab to view it.
- **12 Sep** — Report-lifecycle clarity: `documentUrl` is now required server-side (was client-only), the report-auto-resolved-via-task-completion path now notifies the reporter like the manual-status-change path already did, and the faculty status-update UI is relabeled "Review & Forward to GSO" instead of a generic "Update Status" that read like a formal approval step.
- **12 Sep** — UI/UX branding: introduced a single swappable logo asset (`public/logo.svg` + `src/components/layout/logo.tsx`), shared with the favicon; fixed dark mode silently dropping the CvSU green brand color (it was falling back to shadcn's default grayscale — now tokenized with the same hue in both themes); deleted `src/components/layout/header.tsx` and `sidebar.tsx` as dead code (unused, non-dark-mode-aware duplicates of the real app shell in `page.tsx`). Icon cleanup was already complete as of Phase 0 — no stray emoji or inconsistent icons found on recheck.
- **12 Sep** — Use case diagram (`docs/use-case-diagram.html`) drawn directly against the implemented code rather than left as a conceptual sketch — closes Phase 7, the last item on the critic's roadmap.
- **20 Oct** — **Security hardening pass** (found by independent code audit):
  - `NEXTAUTH_SECRET` is now hard-required in production — the old hardcoded fallback string was forgeable; cookies get `Secure` in production; `NEXTAUTH_DEBUG=1` opts into auth debug logging.
  - Upload validation tightened: MIME **and** extension must both be valid (previously an HTML file renamed `.pdf` passed), and both Supabase buckets are now **private**. Files are served via the new authenticated `GET /api/files/[bucket]/[path]` endpoint (role/ownership checked → 5-min signed URL); 57 legacy public URLs migrated, zero public references remain. Anonymous-report documents are no longer world-readable.
  - Feedback API now rejects ratings unless the report is RESOLVED/CLOSED (was UI-only enforcement).
  - Registration validates `departmentId` exists (was a FK-violation 500).
  - Personnel assignment conflict check moved inside a **serializable** transaction with retry — closes the check-then-insert double-booking race.
  - Fixed a pre-existing 500 on reassignment: `PersonnelAssignment` has `@@unique([reportId])`, but reassigning a report with an active assignment tried mark-COMPLETED-then-create; it now deletes the old row (past `TaskSchedule`s are closed and kept) before creating the new one — verified live (reassign → 201, overlap → 409).
  - **Second-tier cleanup:** removed 6 unused dependencies (`@dnd-kit/*`, `@mdxeditor/editor`, `next-intl`, `embla-carousel-react` — ~0 imports in `src/`); `/api/statistics` now role-gates first (students/faculty run a single count instead of building and discarding org-wide stats) and computes avg resolution time with a SQL aggregate instead of loading every resolved report into memory; `noImplicitAny` enabled in tsconfig (codebase already passed with zero errors); added an in-memory sliding-window rate limiter (`src/lib/rate-limit.ts`) on registration (10/10 min per IP) and AI chat calls (20/5 min per user — canned answers stay unlimited), verified live (11th rapid register → 429, zero users created).
  - **Personnel "On Task" staleness fixed:** the availability query counted any `IN_PROGRESS` task regardless of age, and resolving/closing a report through the status route never closed the worker's task (only the task-completion button did). Now a task is "current" only while its time window is open, and RESOLVED/CLOSED closes open schedules/assignments in the same transaction — verified live (resolve → worker drops to Available, schedule+assignment → COMPLETED; genuinely-current tasks still show On Task).
- **20 Oct** — Data hygiene: removed the non-CvSU "College of Technology" (COT) department from seed + live DB (attached user/reports reassigned to CEIT); deleted a keyboard-mash test report; CCJ confirmed real and kept; demo/test accounts intentionally kept.
- **20 Oct** — Build health: `tsc --noEmit` and `eslint .` both exit **0** for the first time — scaffold dirs (`examples/`, `skills/`, `mini-services/`, …) excluded in tsconfig + gitignore, dead `ui/carousel.tsx` deleted, `report-list` converted from effect-fetching to TanStack Query, `useIsMobile` rewritten with `useSyncExternalStore`, stale eslint-disable directives removed, corrupted (NUL-byte) `.gitignore` rewritten. `DEPLOYMENT.md` updated from SQLite to the actual Supabase Postgres setup.

---

## 9. Open Items

- **Technical critic feedback received (04 Sep 2026)** — a 20-point revision list from the demo review, worked as an 8-phase backlog:
  - ✅ Phase 0 (11 Sep) — foundational cleanup, dedup, dummy data.
  - ✅ Phase 1 (11–12 Sep) — Analytics Dashboard charts.
  - ✅ Phase 2 (12 Sep) — complete User Management (all 4 roles).
  - ✅ Phase 3 (12 Sep) — audit trail.
  - ✅ Phase 4 (12 Sep) — report-lifecycle clarity (document requirement, dual-path RESOLVED notification, faculty label).
  - ✅ Phase 5 (11–12 Sep) — printable/bi-monthly GSO reports (shipped alongside Phase 1 as the PDF export button).
  - ✅ Phase 6 (12 Sep) — UI/UX branding: swappable logo slot, dark-mode brand color fix, icon cleanup reconfirmed, dead duplicate layout components removed.
  - ✅ Phase 7 (12 Sep) — defense-prep docs: `docs/use-case-diagram.html` is a precise UML use case diagram (4 actors, 22 use cases) built directly against the implemented API routes and role checks, not a conceptual sketch — open it in any browser. Covers all 4 roles including the Phase 2/3 additions (full user management, audit log) that an earlier AI-generated draft of this diagram missed. All 8 phases of the critic's roadmap are now complete.
  - All of the above is **uncommitted in the working tree** as of 12 Sep 2026 — verified with a clean `tsc --noEmit`, clean `eslint .` (no new findings), and a successful `next build`.
- **No capstone rubric yet** as of the last check — classes started 10 Aug 2026, so it's worth confirming with your adviser now whether one has been issued. Without it there's no locked list of "required" vs. "polish" work.
