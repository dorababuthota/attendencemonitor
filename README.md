# Attend — College Attendance Monitor

A production-ready attendance monitoring system for a multi-branch college.
Principals monitor the whole college, HODs manage their own branch, and faculty record
attendance for the classes on their timetable. Built with **React 18 + Vite + TypeScript +
Tailwind CSS** on top of **Supabase (PostgreSQL, Auth, RLS)**.

Attendance percentages are computed **only from submitted (finalized) registers**. Draft
registers are tracked separately as pending work so an in-progress register never inflates
or deflates a reported number.

There is **no demo mode**. Every deployment uses a real Supabase project, and staff accounts
are created either through the hidden one-time Principal setup or the server-side invitation
endpoint.

---

## Table of contents

- [Roles and access](#roles-and-access)
- [Feature overview](#feature-overview)
- [Tech stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Quick start](#quick-start)
- [Create the first Principal (hidden, one-time)](#create-the-first-principal-hidden-one-time)
- [Connect a Supabase project](#connect-a-supabase-project)
- [Environment variables](#environment-variables)
- [Database migrations](#database-migrations)
- [Seed and provisioning scripts](#seed-and-provisioning-scripts)
- [Development commands](#development-commands)
- [Testing](#testing)
- [Deploying to Vercel](#deploying-to-vercel)
- [Auth URL configuration](#auth-url-configuration)
- [Security model](#security-model)
- [Attendance rules](#attendance-rules)
- [Project structure](#project-structure)
- [Troubleshooting](#troubleshooting)

---

## Roles and access

| Capability | Principal | HOD | Faculty |
| --- | --- | --- | --- |
| College-wide dashboard and drill-down | ✅ | — | — |
| Branch dashboard and section drill-down | ✅ | ✅ (own branch) | — |
| Submit attendance | — | ✅ (own branch) | ✅ (own timetable) |
| Correct a submitted record / add reason | — | ✅ (own branch) | — |
| Manage students and enrollments | — | ✅ (own branch) | — |
| Manage subjects, assignments, timetable | — | ✅ (own branch) | — |
| Invite faculty (server-side) | — | ✅ (own branch) | — |
| Edit bell schedule and academic years | ✅ | — | — |
| Staff directory (read-only) | ✅ | — | — |

Staff **cannot** change their own role, branch, email or active status. Those fields are
managed by a service-role administrator or by the server-side invitation endpoint, and the
database rejects privilege changes made by ordinary authenticated users.

There can be **exactly one Principal account** per deployment. This is enforced in the
database, in the setup endpoint and in the provisioning script.

---

## Feature overview

**Principal**

- College overview with attendance rate, monitored students, finalized registers and pending
  registers.
- Filters for academic year, branch, study year, class, section and date range.
- Drill-down from branch → class/section → daily period records, with CSV export.
- Attendance trend chart (submitted registers only) and pending-register list.
- Correction log, academic-year management, editable bell schedule, staff directory.

**HOD**

- Branch dashboard with strength, attendance trend, pending registers and section drill-down.
- Student directory with PIN, name, mobile, academic year, study year, class, section and
  enrollment status; versioned historical enrollments.
- Subjects, faculty assignments and weekly timetables with duplicate/overlap prevention.
- Faculty invitation through the server-side `/api/staff/invite` endpoint.
- Corrections to submitted attendance with a mandatory reason and audit history.

**Faculty**

- "My classes" for a chosen date, driven by the timetable.
- Open or continue a register only for a scheduled subject/section/period.
- Register grid: serial number, PIN, name, present checkbox, mobile, remarks, search,
  Mark All Present, Clear All, present/absent counts.
- Atomic save-draft and submit; unchecked students are stored as absent.
- Submitted-register history with attendance rates.

**Bell schedule**

- Asia/Kolkata, 09:30–12:30 morning session, 12:30–13:15 lunch, editable afternoon.
- Four configurable 45-minute morning periods and editable one-hour afternoon slots.
- Overlap validation for periods and the lunch break, server- and client-side.

**User experience**

- Role-aware navigation, loading skeletons, empty states, success toasts and friendly errors.
- Responsive layout for desktop and mobile.

---

## Tech stack

- React 18, Vite 6, TypeScript (strict), React Router 6
- Tailwind CSS 3 with a shared component kit
- TanStack Query for server state
- react-hook-form + zod (forms/validation)
- Supabase JS client, PostgreSQL with Row Level Security
- Vitest, Testing Library, PGlite for database tests
- Vercel serverless functions for invitations and one-time Principal setup

---

## Prerequisites

- Node.js **20+** and npm
- A Supabase project
- Supabase CLI (for migrations) — optional but recommended
- Vercel account (for deployment) — optional
- `openssl` or Node (to generate the one-time setup key and staff passwords)

> The repo's dependencies load in Node 20. If your package manager warns that
> `@supabase/supabase-js` prefers Node 22, Node 20 still works for build and test.

---

## Quick start

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Create a Supabase project** at <https://supabase.com> and copy:

   - Project URL, e.g. `https://abcdefgh.supabase.co`
   - Public anon/publishable key
   - Service-role key (server only — never put this in a `VITE_` variable)

3. **Apply the migrations** (see [Database migrations](#database-migrations)).

4. **Seed the academic structure** (branches, one academic year, classes, sections):

   ```bash
   npm run seed:structure
   ```

   Edit the arrays at the top of `scripts/seed-structure.ts` first so the branch codes,
   class names and year match your college.

5. **Create `.env.local`** with the browser and server variables from
   [Environment variables](#environment-variables). Generate a setup key:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
   ```

6. **Create the first Principal** by opening the hidden page:

   ```text
   http://localhost:5173/setup-principal
   ```

   The page requires `PRINCIPAL_SETUP_KEY` and stops working permanently after the first
   Principal profile exists.

7. **Run the app and the local API together**:

   ```bash
   npm run dev        # Vite on :5173
   npm run dev:api    # invitation + setup API on :8787
   ```

   Vite proxies `/api` to `http://localhost:8787`.

8. Sign in as the Principal, then use **Staff directory** / **Faculty** to invite HODs and
   faculty, or use `npm run provision` (see below).

---

## Create the first Principal (hidden, one-time)

The bootstrap page is **not linked anywhere in the UI**. Its route is:

```text
/setup-principal
```

How it stays one-time:

- The server requires `PRINCIPAL_SETUP_KEY`. The key is only ever read from the server
  environment; it is never sent to the browser.
- `GET /api/setup/principal` reports whether a Principal already exists.
- `POST /api/setup/principal` re-checks the database before creating anything.
- Migration 6 adds a partial unique index so PostgreSQL itself allows **at most one**
  profile with `role = 'principal'`. A second concurrent request loses the race and its
  auth user is deleted.
- Once one Principal exists, the page renders “Setup already completed” and the POST
  endpoint returns `409`.

Keep the URL private, use a long random setup key, and remove `PRINCIPAL_SETUP_KEY` from
the hosting environment after setup is complete.

To deliberately start over, delete the Principal's `profiles` row and its `auth.users` row
in the Supabase dashboard. The page becomes available again. Do this only if you intend to
recreate the account.

---

## Connect a Supabase project

1. Create a project at <https://supabase.com>.
2. Copy the project URL and the public anon/publishable key.
3. Create `.env.local` for local development:

   ```bash
   VITE_SUPABASE_URL=https://<project-ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon-or-publishable-key>
   ```

4. Add the server-only variables (never prefix these with `VITE_`):

   ```bash
   SUPABASE_URL=https://<project-ref>.supabase.co
   SUPABASE_ANON_KEY=<anon-or-publishable-key>
   SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
   PRINCIPAL_SETUP_KEY=<long-random-one-time-key>
   APP_URL=http://localhost:5173
   API_PORT=8787
   ```

5. Push the migrations.
6. Seed the structure and create the first Principal (see above).
7. Start `npm run dev` and `npm run dev:api`.

---

## Environment variables

| Variable | Scope | Required | Purpose |
| --- | --- | --- | --- |
| `VITE_SUPABASE_URL` | Browser | Yes | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Browser | Yes | Public anon/publishable key; RLS is the authority |
| `SUPABASE_URL` | Server | Yes | Used by invite/setup/provision/seed |
| `SUPABASE_ANON_KEY` | Server | Yes | Server client for the invite function |
| `SUPABASE_SERVICE_ROLE_KEY` | Server | Yes | Admin operations; **never expose to the browser** |
| `PRINCIPAL_SETUP_KEY` | Server | Yes before first Principal | One-time bootstrap key for `/setup-principal` |
| `APP_URL` | Server | Yes | Deployment URL for invite redirects and CORS |
| `API_PORT` | Server | No | Local API port (default `8787`) |

A copy lives in [`.env.example`](./.env.example). If the browser variables are missing, the
app renders a configuration screen instead of failing at runtime.

---

## Database migrations

Versioned SQL lives in `supabase/migrations`:

1. `20261211000100_schema.sql` — tables, enums, constraints, indexes, versioned enrollments.
2. `20261211000200_functions.sql` — access helpers, profile guards, atomic RPCs.
3. `20261211000300_rls.sql` — Row Level Security and table privileges.
4. `20261211000400_views.sql` — reporting views (`security_invoker`).
5. `20261211000500_seed_schedule.sql` — default Asia/Kolkata bell schedule.
6. `20261211000600_single_principal.sql` — database-level one-Principal guarantee.

Apply with the Supabase CLI:

```bash
supabase link --project-ref <project-ref>
supabase db push
```

Or use the single-file SQL editor bundle:

```bash
npm run db:bundle
```

Open `supabase/apply_all.sql`, copy the whole file, paste it into the Supabase
**SQL Editor**, and run it once on a fresh project. The bundle is generated from the
versioned migrations in filename order; regenerate it after changing any migration.

Key atomic functions (all `security definer`, with authorization checks inside):

- `open_attendance_register` — idempotent per section/date/period, builds the roster.
- `save_attendance_register` — inserts unchecked roster students as absent, removes
  non-roster records, saves draft or submits.
- `correct_attendance_record` — HOD correction with reason and audit row.
- `save_student`, `save_academic_year`, `save_schedule_settings`.

---

## Seed and provisioning scripts

Both scripts require `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.

**Seed the academic structure** (branches, one active academic year, classes and sections).
It deliberately creates no staff, students, subjects or timetable rows. Safe to re-run —
existing rows are reused:

```bash
npm run seed:structure
```

**Provision a single staff account**:

```bash
npm run provision -- --email hod.cse@college.edu --name "Dr. Arjun Rao" --role hod --branch CSE
npm run provision -- --email ravi@college.edu --name "Prof. Ravi Iyer" --role faculty --branch CSE
```

Omit `--password` to generate a strong one printed once. Pass `--password` to set your own.
The hidden `/setup-principal` page is the preferred way to create the Principal; the script
refuses to create a second one.

---

## Development commands

| Command | Description |
| --- | --- |
| `npm run dev` | Vite dev server on port 5173 |
| `npm run dev:api` | Local invitation + setup API on port 8787 |
| `npm run build` | Typecheck (`tsc -b`) and production build |
| `npm run preview` | Serve the production build |
| `npm run lint` | ESLint with zero warnings allowed |
| `npm run typecheck` | Strict TypeScript project build |
| `npm run test` | Unit tests (Vitest + Testing Library) |
| `npm run test:db` | Database/RLS tests (PGlite) |
| `npm run seed:structure` | Seed branches, year, classes and sections |
| `npm run provision` | Provision a single staff account |
| `npm run db:bundle` | Regenerate `supabase/apply_all.sql` from the migrations |

---

## Testing

```bash
npm run lint
npm run typecheck
npm run test
npm run test:db
npm run build
```

- **Unit tests** cover datetime handling, attendance aggregation (submitted-only percentages),
  strength grouping, and bell-schedule validation.
- **Database tests** (`tests/db`) apply the real migrations to an in-process PostgreSQL (PGlite)
  and verify schema constraints, atomic RPCs, and Row Level Security — including cross-branch
  and anonymous denial, role/branch immutability, the single-Principal constraint,
  timetable/period/lunch overlap, idempotent register opening, unauthorized faculty access,
  unchecked-equals-absent behavior, pending vs finalized separation, and correction audit
  history.

PGlite is a development/testing convenience. Production uses a real Supabase PostgreSQL
instance with the same migrations.

---

## Deploying to Vercel

1. Push the repository to GitHub.
2. Import it into Vercel. The included [`vercel.json`](./vercel.json) sets the framework,
   build command, output directory and security headers, and preserves the `/api` function
   routes while rewriting other paths to `index.html` for client-side routing.
3. Add the environment variables from the table above in **Project → Settings → Environment
   Variables**. Use the production URL for `APP_URL`, and set a long random
   `PRINCIPAL_SETUP_KEY`.
4. Deploy. The static app is served from `dist`, and these files run as Vercel serverless
   functions:
   - `api/staff/invite.ts` — HOD invites faculty
   - `api/setup/principal.ts` — one-time Principal bootstrap
5. Open `https://your-app.vercel.app/setup-principal` once, create the Principal, then sign
   in normally.
6. Remove `PRINCIPAL_SETUP_KEY` from the Vercel environment and redeploy. The page is already
   disabled by the database, but removing the key eliminates the bootstrap surface entirely.

The Content-Security-Policy in `vercel.json` allows connections only to the app origin and
`https://*.supabase.co` / `wss://*.supabase.co`. If you use a custom Supabase domain, update
`connect-src` accordingly.

---

## Auth URL configuration

In the Supabase dashboard, under **Authentication → URL Configuration**:

- **Site URL**: your production URL, e.g. `https://your-app.vercel.app`.
- **Redirect URLs**: add
  - `https://your-app.vercel.app/**`
  - `http://localhost:5173/**` (local development)
  - any Vercel preview domains you use.

Invitations redirect to `${APP_URL}/login`. After accepting an invitation, the user sets a
password and then signs in. The invitation endpoint creates the `profiles` row with role
`faculty` and the HOD's branch; the service-role key stays on the server.

---

## Security model

- **RLS everywhere.** Reporting views use `security_invoker = true`; migrations revoke broad
  anon/authenticated privileges and grant only what each role needs.
- **Privilege immutability.** Triggers block self-changes to role, branch, email and active
  status. A Principal or HOD cannot escalate themselves by editing their profile.
- **Branch isolation.** HOD reads/writes are scoped to their branch; faculty are scoped to
  their timetable assignments. The database is the final authority.
- **One Principal.** A partial unique index guarantees at most one `principal` profile.
- **One-time setup.** `/setup-principal` is unlinked, requires a server-only setup key, and
  disables itself after the first Principal exists.
- **Atomic writes.** Register open/save/submit and corrections run in database functions so a
  partial register cannot be committed.
- **Server-only secrets.** The service-role key and setup key are used only by `api/`,
  `server/` and scripts, never exposed through `VITE_` variables.
- **Headers.** `vercel.json` sets CSP, `X-Frame-Options: DENY`, `nosniff`, a referrer policy,
  a restrictive permissions policy, and `no-store` for API responses.

---

## Attendance rules

- A register is unique per `(section, attendance_date, period)`.
- Opening a register is idempotent; it returns the existing register for that slot.
- Faculty may open only a slot that matches their timetable entry (subject, section, period,
  weekday) for the academic year.
- Saving a draft or submitting writes every roster student: checked = present, unchecked =
  absent. Students are resolved from versioned enrollments effective on the attendance date,
  so section changes never rewrite history.
- Submitted registers are immutable to faculty; only an HOD can correct a record, with a
  mandatory reason that is stored in the correction log.
- Percentages use submitted registers only; drafts are reported as pending registers.

---

## Project structure

```
.
├─ api/
│  ├─ staff/invite.ts          Vercel serverless invitation endpoint
│  └─ setup/principal.ts       Vercel one-time Principal bootstrap endpoint
├─ server/                     Invite + setup logic and local dev API
├─ scripts/                    seed-structure, provision-staff, migration bundler
├─ supabase/migrations/        Versioned schema, functions, RLS, views, schedule seed
├─ supabase/apply_all.sql      One-shot SQL editor bundle (generated)
├─ src/
│  ├─ components/              UI kit and layout (sidebar, topbar, guards)
│  ├─ context/                 Auth and reference-data providers
│  ├─ hooks/                   TanStack Query hooks
│  ├─ lib/                     env, supabase client, datetime, attendance math, utils
│  ├─ pages/                   Role dashboards and feature pages
│  ├─ services/                Backend contract + Supabase adapter + setup client
│  ├─ types/                   Domain types
│  └─ test/                    Vitest setup
├─ tests/db/                   PGlite migration/RLS/atomicity tests
├─ .env.example
├─ vercel.json
└─ vite.config.ts
```

The app talks to a single `Backend` interface (`src/services/backend-types.ts`), implemented
by `supabaseBackend`. Pages never branch on the data source.

---

## Troubleshooting

**"Configuration required" screen** — `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` are
missing. Add them to `.env.local` (or Vercel) and restart/redeploy.

**`/setup-principal` says setup is unavailable** — set `PRINCIPAL_SETUP_KEY` on the server
that runs the API (and `SUPABASE_SERVICE_ROLE_KEY`). In local development, restart
`npm run dev:api` after changing `.env.local`.

**Setup key rejected** — the key is compared with the server environment, not a database
value. Re-copy `PRINCIPAL_SETUP_KEY` and rebuild/redeploy the API function.

**"Setup already completed"** — a Principal profile already exists. Sign in with it. If you
must recreate it, delete the profile and auth user in Supabase first.

**"Your staff profile has not been provisioned yet"** — the auth user exists but has no
`profiles` row. Run `npm run provision` or have an HOD invite the faculty member.

**Invitation fails with 500** — `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are not set on
the server, or `APP_URL` is missing so redirects cannot be built.

**Invitation blocked (403)** — only an active HOD can invite, and only into their own branch.

**Empty register for a date** — no students were enrolled in that section on that date, or no
timetable slot exists for that weekday/period. Check Students and Timetable.

**Node version warning** — `@supabase/supabase-js` may prefer Node 22; Node 20 still builds
and tests successfully. Upgrade Node if you hit runtime issues.
