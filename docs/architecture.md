# Osprey Quest: architecture and plan

Status: **The proof of concept is approved. The content editor, moved forward from Phase 3, is built and waiting for review.**
Source of truth for requirements: the build specification (written under the working name College Quest) ("the spec"). Section references (§) point to it.

## 1. What was found

- Empty repository: no existing code or conventions to preserve.
- Local tools: Node 22.24, npm 10.9, pnpm 10.28, PostgreSQL 16, Docker, Git.

## 2. Architecture

One Next.js application and one PostgreSQL database, deployed for one institution.

```text
Browser (student / parent / admin)
        | HTTPS, session cookie
Next.js server
  routes and pages     -> parse input, call a service, render
  services             -> business rules, permission checks, transactions, database access
  adapters             -> CRM (mock), email (off / SMTP / dev outbox)
        |
PostgreSQL
```

Rules that keep the layers honest:

1. Pages and API routes never use the database directly. A lint rule enforces this.
2. Every service function takes the acting user and checks permission itself. Hiding a link or guarding a route is not access control.
3. The browser never sends points, scores, badges, stages, or roles as facts. It sends intents such as "submit option B".
4. Game code depends on the `EnrollmentCrmAdapter` interface, never on Slate.

### Stack

Versions are those published on npm on 2026-12-30.

| Concern | Choice | Reason |
|---|---|---|
| App | Next.js 16.5, React 19.3 | Spec default |
| Language | TypeScript **6.0**, strict | `typescript-eslint` supports `<6.1`, so TypeScript 7 is held back |
| UI | Tailwind 4, a few native HTML components | Everything so far uses standard form controls. Add shadcn/ui when the admin editor needs dialogs and menus |
| Database | PostgreSQL 16 | Spec default |
| ORM | Prisma **7.10** | Better Auth 1.7 lists Prisma 5 to 7 as supported, not 8 |
| Authentication | Better Auth 1.7 | See below |
| Validation | Zod 4 | Shared by forms and server |
| Tests | Vitest 5, Playwright | Spec default |

**Why Better Auth.** It is maintained, MIT-licensed, stores sessions in our own database (so suspension can revoke them immediately), and includes origin checks, email verification, password reset, and rate limiting. NextAuth v4 is the older line and v5 is still published as a beta. Settings that must be changed from Better Auth's defaults are listed in `security-and-privacy.md`.

### Folder structure

Simpler than §12 suggests, because the app is still small: `src/app` (pages and actions), `src/components`, `src/server/services` (all rules and database access), `src/server/integrations` (email and CRM adapters), `src/lib`, `prisma/`, `tests/{unit,integration,e2e}`, `docs/`.

There is no separate repository layer. Services call Prisma directly, since a wrapper around it would add code without adding safety.

## 3. How the hard parts work

### Awarding points exactly once

1. *Start* creates a `MissionCompletion` row, unique on (user, mission, period, sequence).
2. *Complete* opens a transaction and changes that row from `IN_PROGRESS` to `COMPLETED` only if it is still `IN_PROGRESS`.
3. Only the request that changed the row continues. It rechecks eligibility and completion criteria, then writes the point transaction, badges, level, and engagement event in the same transaction.
4. A replay or simultaneous request changes no rows and receives the original result.

A unique idempotency key on the ledger is a second barrier if application code has a bug. An integration test will send simultaneous requests against real PostgreSQL.

### Points, levels, and badges

- Total points is the sum of the ledger. There is no separately editable total.
- The highest level reached is recorded. Raising a threshold later never demotes anyone (§8.4).
- Badge criteria are structured data from a fixed set of rule types (`src/lib/badge-rules.ts`), validated by Zod. Staff never enter code. `src/server/services/awards.ts` answers "who meets this rule?" for one player after they play, or for everyone when a badge is saved.

### Trails, versions, and editing

- A trail's words, questions, and settings are one validated document per version (`src/lib/trail-content.ts`), not many small tables. This departs from the entity list in §13.
- Editing always happens on a draft. Publishing replaces the live version, and a published version never changes afterward.
- Each game remembers the version it began on. Publishing an edit never changes a game in progress or an old result.
- Each save raises a revision number. A save based on an older revision is refused, so two writers can't silently overwrite each other.
- Every stop has a question, with an optional reading or video first. This follows the rule in §5.1 that viewing alone never earns points.
- Videos come only from YouTube or Vimeo, need a transcript, and load only after the viewer presses play.

### Trivia

- When a stop has several questions, the server picks one at random. It sends option text without marking the correct one.
- Each answer is locked when submitted. Only then are the correct option and explanation returned.
- Points come from two places: finishing a trail, earned once, and each correct answer. A replay adds answer points only for beating the best score so far, so a trail can never pay more than its stated most.
- Fish caught in flights are for fun and never earn points.

### Personalization

Suggested missions use simple, explainable rules: published, in date, matching stage, prerequisites met, not completed, then ordered by matching interests. No predictive scoring.

### Look and feel

- The game world is painted in code on a canvas (`src/components/scene`), in the style of mid-1990s 32-bit consoles: smooth color, soft light, transparency, and animals that move in many small steps. It uses Stockton's published palette and tints between those colors.
- Scenery that never changes is painted once and reused, so slower phones keep up.
- The osprey is original art. Stockton's logo, "S" symbol, and athletics marks must not be recreated or altered, so none are used.
- Everything the scene shows is also in text. Motion can be paused and follows the reduced-motion setting. Sound is off until turned on.
- Kanit (open license) is for headings and short labels. Longer text uses Helvetica, the closest free match to the official Swiss 721.
- Staff pages use a plain light theme.

### Flights between stops

- After each question, the player can steer the osprey to the next nest for about 15 seconds. `src/components/flight/flight-sim.ts` holds the rules, with no drawing, so they are tested directly. One test searches every choice of controls to confirm that generated courses can be flown without a hit.
- Flights never affect points, badges, or levels, so reflexes and disabilities give nobody an advantage or disadvantage.
- Every flight can be skipped, paused, or turned off for good. They never appear for people who pause motion or ask their device for less of it, or in staff previews.
- Publishers and administrators can turn flights off for the whole site under Settings.
- Fish counts and the personal best stay in the player's browser. Nothing about flights is sent to the server.

### Campus maps

- Players fly over a painted map, clear mist to find places, then find them again from clues. `src/components/campus/campus-flight.ts` holds the flying rules and is tested directly.
- The picture and the places are separate. `src/content/campus-maps.ts` lists each map. Places are in the database and edited on the site, with the same draft, review, and publish steps as trails. Several maps are supported: with more than one, players choose a campus first.
- The Galloway picture is painted by `scripts/campus-maps/paint.mjs` from positions measured on Stockton's parking map. The original map isn't used in the game, because its printed names would give away the clues and the university logo must not be altered.
- Everyone can play: buttons fly to places, a list answers clues, and people who ask for less motion go straight to each place.
- It uses no location data from the player's device, and earns no points.

### CRM boundary

`EnrollmentCrmAdapter` currently reports only whether a CRM is connected. Matching, stage updates, and engagement summaries are added with the approved connector. The MVP ships only `MockEnrollmentCrmAdapter`. Startup fails if any other adapter is configured, so nobody can mistake it for a live connection. A Slate adapter is Phase 5 and needs the approvals in §10. Slate allows only 50 import posts per 5 minutes, so that adapter must send batches in the background. See `slate-integration-plan.md`.

## 4. Delivery plan

| Phase | Result | Finished when |
|---|---|---|
| 0 | These documents | Approved |
| 1 | App shell, sign-in, roles, migrations, seed data | Permission tests pass and a student cannot reach admin |
| **Proof of concept** | Phase 1 plus **one playable trivia mission**: onboarding, play, points once, level progress, one badge | You have played it and approved going on |
| **Content editor** | Trails, stages, writer and publisher roles, people | Staff have used it to replace the sample content |
| 2 | Rest of the student MVP. Built: password reset, settings, history, leaderboard, privacy contact | Student flows in §14 pass end to end |
| 3 | Rest of the admin MVP. Built: badges and levels. Left: scheduled trails, participant search, audit log viewer | Admin flows in §14 pass end to end |
| 4 | Accessibility, security, performance, backups, pilot checklist | §15 passes; staging only after approval |
| 5 | Slate, parent enhancements, rewards | After pilot evidence |

The proof of concept takes one mission forward from Phase 2 so the game itself can be judged early. It is not throwaway code.

## 5. Gaps and conflicts in the spec

| # | Issue | Proposed handling |
|---|---|---|
| 1 | Password reset and email verification need outgoing email, which the spec does not mention | Local dev outbox for testing. On a server, email is off or SMTP |
| 2 | Leaderboards "may" be included (§5.7), but changing visibility is an MVP flow (§14) | Built: a weekly leaderboard that students must opt into |
| 3 | Counselors see "assigned" students, but no assignment entity exists | Add `CounselorAssignment`; the role sees nobody until assigned |
| 4 | §3.2 and §6.7 ask for a visible way to request deletion | **Decided by the project owner:** no button. The privacy page gives an office contact, and an administrator can remove someone's information on request. Identity goes; anonymous ledger rows stay. The privacy office must confirm both |
| 5 | Parent screens are §7, but the MVP flows in §14 omit parents | Parent role and separation in Phase 1; one sample parent mission; fuller experience in Phase 5 |
| 6 | Explore content and events have screens but no admin flow in §14 | Basic editing in Phase 3 |
| 7 | "Osprey" uses the institution's mascot, which §5.3 allows only with approval | The game is named Osprey Quest at the project owner's request. Confirm approval of the name and any mascot art before launch |

## 6. Assumptions

- One institution, one time zone setting, English only.
- Expected pilot size is in the thousands of accounts, so one server and one database are enough.
- Students self-register; admins assign journey stage. The default stage is Discover.
- Hosted on a private server that can run Node or Docker, PostgreSQL, and HTTPS.

## 7. Decisions needed

**Before the proof of concept**

1. Approve this plan and the proof-of-concept scope.
2. Which Git repository will hold the code?

**Before a pilot (not blocking now)**

3. Minimum participant age and any parental-consent process.
4. Email/SMTP service and sending address.
5. Server operating system, whether Docker is allowed, and the public web address.
6. Retention periods and deletion handling.
7. Whether staff must use institutional single sign-on or multi-factor authentication.
8. Approved name, branding, imagery, and content.

## 8. Main risks

| Risk | Response |
|---|---|
| Minors use the site before privacy review | Launch-blocking checklist; fictional data only until then |
| The result feels like a checklist, not a game | Judge the proof of concept on fun before building more |
| Scope is large | Pause for approval after the proof of concept and each phase |
| Content is thin at launch | Admin editor in Phase 3; the institution names a content owner |
