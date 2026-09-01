# CvSU Facility Services & Maintenance System — Reference

_Last updated: 17 Aug 2026 · rev `1b03eb5`_

One document covering how the system works end to end: roles and the report lifecycle, every feature area, the data model, the external services it talks to, the authorization audit that shipped on 2026-08-17, and the idle auto-logout added the same day.

**At a glance:** 4 user roles · 13 data models · 19 API routes · 7 routes hardened in the security pass · 15-minute idle auto-logout · 0 open critical findings.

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
| **ADMIN** | Everything GSO can do, plus manages user accounts, departments, and the personnel roster. | — |

**Report status flow:**

```
SUBMITTED → UNDER_REVIEW → FORWARDED_TO_GSO → ACKNOWLEDGED → IN_PROGRESS → RESOLVED → CLOSED
                                                                    ↘ REJECTED
```

---

## 3. Feature Areas

- **Reports** — full CRUD, public + staff-only internal comments, complete status-change history, image/document upload, star-rating feedback once resolved.
- **Personnel management** — Admin maintains a worker roster by specialization. GSO assigns a worker to a report with a time window — server-side overlap checks block double-booking. Includes a weekly calendar view.
- **Notifications** — in-app bell, fired on new reports, status changes, comments, and personnel assignment.
- **Chatbot** — canned answers for common questions, falls back to an AI assistant for anything else. Login required.
- **Admin console** — create and manage user accounts, departments, and the personnel roster.
- **Idle auto-logout** — after 14 minutes of no mouse/keyboard/touch activity, a "Still there?" dialog warns the user with a live countdown; at 15 minutes with no response they're signed out automatically. A `?idleDebug=1` dev-only shortcut shrinks this to 15s/8s for quick manual testing (hard-gated off in production).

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

**Ticket numbers** are generated as `CvSU-YYYY-MM-XXXX` with a retry loop against unique-constraint failures — safe under concurrent submissions, not a naive count. Every status change writes to `StatusHistory` (who, when, notes); there's also a dedicated `AuditLog` model.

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
| **NextAuth.js** | Login & session management | Credentials provider, bcrypt password check, JWT session (30-day), role + departmentId embedded in the token. |
| **Supabase Postgres** | Primary database, via Prisma | Connection pooled with `connection_limit=1` after an earlier pool-exhaustion bug. |
| **Supabase Storage** | Report image/document uploads | Two auto-created buckets, MIME + size validated server-side, paths namespaced by user ID. |
| **z-ai-web-dev-sdk** | Chatbot's AI responses | Falls back to canned answers first; now requires login. |
| **Vercel** | Hosting / deploy target | Build runs `prisma generate` first, after a stale-schema bug. |
| **bcryptjs** | Password hashing | 10 salt rounds, used at both registration and login. |
| **Zod** | Request validation | Used on nearly every POST/PUT body across the API. |

---

## 7. Stack & Other Details

- **UI stack** — shadcn/ui + Radix primitives, Tailwind, next-themes (dark mode), recharts (dashboard charts), date-fns, TanStack Query for all client data fetching.
- **Installed but unused** — `@dnd-kit/*` and `@mdxeditor/editor` are dependencies but nothing in `src/` imports them — likely scaffold leftovers.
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

---

## 9. Open Items

- **No capstone rubric yet** as of the last check — classes started 10 Aug 2026, so it's worth confirming with your adviser now whether one has been issued. Without it there's no locked list of "required" vs. "polish" work.
