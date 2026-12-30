# Agent Guidelines

## Core Concept

**A puzzle is always exactly one turn.** You activate each piece once, and the
run ends when the ball reaches the end zone. There is no End Turn, no turn
counter, no halves, and no running score. The cumulative probability of every
roll you commit to *is* the score, so anything that would let a player bank a
turn and start fresh would also reset that chain. Free Play was removed for this
reason — don't reintroduce it.

("Free Play" is also the shipped UI label for the standalone-puzzle tab, e.g.
`client/src/uiCopy.ts`. That's a different sense of the phrase — the tab label
picks one puzzle to play a single turn of, it does not reintroduce the removed
multi-turn mode above.)

## Repository Layout

```
client/               React + TypeScript + Vite frontend
  src/
    scenarios/        JSON puzzle scenario definitions (add new .json files here)
    useGameState.ts   Core game logic hook
    bfs.ts            Pathfinding, dodge/pass/block maths
    types.ts          Shared TypeScript types
    api.ts            API client (leaderboards, progress, reports)
    test/             Test fixtures shared across the vitest suites
shared/               Validation + auth + reporting used by ALL THREE targets
server/               Express API — local dev leaderboard + puzzle editor
netlify/functions/    Netlify serverless functions (production)
scripts/              Build-time codegen (scenario seed) and one-shot helpers
docs/agent-context/   Durable facts about shipped behavior — read these first
spec.md               Feature plans and shipped history, each with a Status line
```

### `shared/` is the anti-drift layer

`shared/` holds the logic that must behave identically in the browser, in
Express, and in Netlify Functions. It used to be copy-pasted across all three,
with a comment admitting it was "kept in sync manually" — and it had already
drifted (the client's scenario validator silently skipped stat ranges, so the
editor accepted drafts the server then rejected).

| Module | Used by |
|---|---|
| `scenarioValidation.js` | client editor, `client/src/App.tsx`, `client/src/scenarios/runtime.ts`, `server/editor.js`, `editor-scenarios.js`, `editor-series.js`, `netlify/functions/editorStore.js`, `netlify/functions/leaderboard.js` |
| `googleAuth.js` | `server/auth.js`, `netlify/functions/auth.js` |
| `sessionAuth.js` | `server/auth.js`, `netlify/functions/auth.js`, `server/identityRoutes.js`, `netlify/functions/identity-auth.js` |
| `identityFlow.js` | `server/identityRoutes.js`, `netlify/functions/identity-auth.js` |
| `authEmail.js` | both magic-link start routes (server-only) |
| `reporting.js` | client download fallback, both `/api/reports` implementations |
| `githubIssues.js` | both `/api/reports` implementations (server-only) |
| `contactMessage.js` | client `ContactModal.tsx`, both `/api/contact` implementations |
| `resendEmail.js` | both `/api/contact` implementations (server-only) |
| `scoreValidation.js` | both leaderboard implementations, `netlify/functions/progress.js` |
| `playerProfile.js` | public profile/avatar validation in Express and Netlify Functions |
| `rankingReset.js` | destructive ranking-reset target validation in Express and Netlify Functions |
| `rateLimit.js` | Netlify: `editor-content-sync.js`, `editor-content-history.js`, `editor-content-publish.js`, `analytics.js`, `contact.js`, `identity-auth.js`, `leaderboard.js`, `logins.js`, `profile.js`, `progress.js`, `reports.js`, `series-leaderboard.js`; Express: `analytics.js`, `identityRoutes.js`, `index.js`, `profiles.js` |
| `statistics.js` | `server/index.js`, `editor-statistics.js` |
| `loginTracking.js` | `server/index.js`, `netlify/functions/logins.js`, client `AdminLogins`/statistics |
| `loginAdminControl.js` | `server/index.js`, `editor-logins.js` — promote/demote from the login table |
| `adminManagement.js` | `server/editor.js`, `server/adminStore.js`, `editor-admins.js`, `netlify/functions/adminStore.js` |
| `analyticsValidation.js` | `server/analytics.js`, both `/api/analytics` implementations |
| `analyticsStatistics.js` | `server/analytics.js`, `editor-analytics.js`, client `AdminAnalytics.tsx` |
| `blockWeights.js` | `client/src/blockBranching.ts`, `shared/scoreValidation.js` |
| `contentReconcile.js` | `netlify/functions/contentStore.js`, `shared/contentGitSync.js` |
| `contentGitSync.js` | `netlify/functions/editor-content-sync.js` |
| `contentExportSelection.js` | `netlify/functions/editor-content-sync.js` |

They are plain ESM `.js` with hand-written `.d.ts` siblings so TypeScript can
consume them. **Do not fork these into a package-local copy.** Vite is
configured with `server.fs.allow: ['..']` so the client can import them.

### Nothing in `shared/` may import a package

`shared/` must stay dependency-free. Module resolution walks up from the
*importing file*, and `shared/` is not an ancestor of `server/node_modules`,
`netlify/functions/node_modules`, or `client/node_modules` — so a bare import
there resolves from none of them. Moving `google-auth-library` into
`shared/googleAuth.js` passed lint, `tsc`, and every test, then failed the
Netlify deploy with `Could not resolve "google-auth-library"`.

Inject the dependency from the target instead. `makeGoogleTokenVerifier` takes
the `OAuth2Client` *class* as a parameter; `server/auth.js` and
`netlify/functions/auth.js` each import the library themselves, from a
directory where it resolves.

`npm run check:functions` bundles every function the way Netlify does and fails
on any package that can't be resolved from inside the repo. It runs as part of
`npm run verify` and in the Netlify build command.

> **Local-environment trap:** a stray `node_modules` in a parent directory (a
> home-directory install, for example) satisfies the walk-up on your machine
> while Netlify's clean `/opt/build/repo` checkout has no such ancestor. That is
> exactly how this reached production. `check:functions` deliberately refuses to
> look above the repo root, so it catches this locally.

## Setup

Each package has its own `node_modules`. Install separately:

```bash
cd client && npm install
cd server && npm install
cd netlify/functions && npm install
```

## Dev Server

Both services must run together — Vite proxies `/api/*` → `http://localhost:3001`.

```bash
# Terminal 1 — Express API (port 3001)
cd server && node index.js

# Terminal 2 — Vite frontend (port 5173)
cd client && npm run dev
```

In Gitpod, both services start automatically on container start.

## Verify

One command from the repo root runs lint, both test suites, and the build:

```bash
npm run verify
```

Individually:

```bash
npm run lint             # ESLint over client/
npm test                 # node --test over shared/, netlify/tests/, and server/, then vitest over client/
npm run build            # regenerates the scenario seed, then tsc -b && vite build
npm run check:functions  # bundles the Netlify functions as the deploy does
```

`.github/workflows/verify.yml` runs the same `npm run verify` on every PR and
every push to `main`/`staging`, and `.github/workflows/pitch-ui-smoke.yml` runs
the Playwright pitch-navigation spec automatically on PRs that touch pitch
split-point code. Still run `npm run verify` yourself before opening a PR
rather than waiting on the hosted run. Note that `lint`, `tsc`, and the tests
all pass on a module-resolution break that fails the deploy —
`check:functions` is the step that catches it.

**Verification cadence:** do not run `verify` after every edit or every user
request. During implementation, run a single related Vitest file or
`npm --prefix client run test:related -- <changed source files>` when feedback
is useful. Run `npm run verify` once, at the end, when the user asks for a PR or
the change is otherwise ready to hand off. If the user is batching a sequence
of changes, wait for their explicit PR/verification signal.

**Always report verification transparently.** Every implementation handoff and
PR summary must include a short `Checks` section that lists:

- every check actually run and whether it passed or failed;
- any relevant check deliberately not run (especially `verify` and Playwright),
  with the reason;
- failures or warnings that remain, without presenting a partial run as a full
  pass.

Use exact script names and case counts when available. Distinguish configuration
validation such as Playwright `--list` from executing the tests themselves.
Never say “all tests pass” unless the complete applicable suite actually ran.

### Layout regressions need the Playwright harness

`npm run verify` does **not** run it. vitest runs in jsdom, which has no layout
engine and measures every box as 0×0, so no unit test can catch a sizing
regression. `client/e2e/` asserts on measured geometry against real browsers:

```bash
npx playwright install                    # once — fetches Chromium and WebKit
npm --prefix client run test:e2e          # 10-case desktop + phone smoke gate
npm --prefix client run test:e2e:layout   # focused geometry/input boundaries
npm --prefix client run test:e2e:full     # opt-in scheduled/release matrix
```

It is out of `verify` deliberately: the specs need browser binaries `npm
install` does not fetch, so a clean checkout would fail for a reason unrelated
to the change under test. **Do not run Playwright merely because code changed.**
Run one focused E2E command only when the change materially depends on browser
geometry, viewport, input capability, or a multi-screen browser flow. Never run
`test:e2e:full` as routine PR validation; reserve it for an explicit request,
release qualification, or a scheduled daily job. Full notes and the command
selection table are in `docs/agent-context/testing-and-pr-workflow.md`.

## TypeScript / JavaScript

- **Never leave unused variables or imports.** The build runs `tsc -b` with
  `noUnusedLocals` and `noUnusedParameters` — unused symbols are a build error.
- `tsc -b` is type-check only; Vite handles emit.
- ESLint enforces the React Hooks rules, including "no refs during render" and
  "useMemo takes an inline function".

## Adding Scenarios

Drop a new `.json` file in `client/src/scenarios/`. Two consumers pick it up:

- the client, automatically, via `import.meta.glob`;
- the Netlify functions, via `netlify/functions/scenarioSeed.js`, which is
  **generated** from those JSON files by `scripts/generate-scenario-seed.mjs`.

`npm run build` and the Netlify build command both regenerate the seed, so no
manual import registration is needed. (esbuild can't glob, so before the
generator existed this file was a hand-maintained import list — a new scenario
worked locally and then silently vanished from the Netlify seed.)

Never hand-edit `netlify/functions/scenarioSeed.js`.

## Environment Variables

| Variable | Used in | Purpose |
|---|---|---|
| `PORT` | `server/index.js` | Express port (default: `3001`) |
| `GOOGLE_CLIENT_ID` | `shared/googleAuth.js` | Server-side ID token verification |
| `VITE_GOOGLE_CLIENT_ID` | `AuthProvider.tsx` | Client-side Google Sign-In |
| `AUTH_SESSION_SECRET` | Auth functions | 32+ character secret signing Turn 16 sessions and Discord OAuth state |
| `AUTH_APP_URL` | Auth functions | Public origin receiving email/Discord login redirects |
| `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` | Auth functions | Discord OAuth application credentials |
| `DISCORD_REDIRECT_URI` | Auth functions | Exact Discord callback URL registered for the deployment |
| `NETLIFY_SITE_ID` / `SITE_ID` | Netlify functions | Netlify Blobs site ID |
| `NETLIFY_TOKEN` / `NETLIFY_AUTH_TOKEN` | Netlify functions | Netlify Blobs auth |
| `ADMIN_EMAILS` | `shared/googleAuth.js` | Optional comma-separated deployment administrators, unioned with the permanent owner and managed-admin list — see "Editor auth policy" below |
| `EDITOR_ALLOW_UNAUTHENTICATED` | `shared/googleAuth.js` | Set to `false` to fail closed when no allowlist is set. Defaults **true** everywhere |
| `GITHUB_ISSUES_TOKEN` | `shared/githubIssues.js` | Fine-grained token, `HandsUpBilly/BBT` + Issues:RW. Server-only — never a `VITE_` var |
| `GITHUB_CONTENT_SYNC_TOKEN` | `netlify/functions/editor-content-sync.js` | Fine-grained token, `HandsUpBilly/BBT` + Contents:RW + Pull requests:RW, for exporting live editor content as a GitHub PR. Without it, export returns 503. Server-only — never a `VITE_` var. See `docs/agent-context/content-sync.md` |
| `RESEND_API_KEY` | `shared/resendEmail.js` | Resend API key for the Contact form. Server-only — never a `VITE_` var |
| `CONTACT_EMAIL_TO` | `shared/resendEmail.js` | Destination inbox for contact messages. Never shown to the client — keeps the real address out of the bundle |
| `CONTACT_EMAIL_FROM` | `shared/resendEmail.js` | Verified sending address (e.g. `contact@turn-16.com`) — must match a domain verified with Resend |
| `AUTH_EMAIL_FROM` | `shared/authEmail.js` | Optional verified sender for magic links; falls back to `CONTACT_EMAIL_FROM` |
| `VITE_APP_VERSION` | `vite.config.ts` | Optional release-version override shown in About and attached to reports |
| `VITE_DEPLOYED_AT` | `vite.config.ts` | Optional ISO timestamp overriding the About dialog's build-time deployment stamp |
| `CONTEXT` | `client/vite.config.ts` | Set by Netlify to `production`, `deploy-preview`, `branch-deploy`, or `dev`; unset on a plain local build. Any value other than exactly `production` forces Admin nav visible client-side (`__BBT_FORCE_ADMIN_NAV__`) — see "Admin nav visibility vs. editor authorization" in `docs/agent-context/netlify-deploy.md` |

### Editor auth policy

The effective allowlist is the permanent owner **union** `ADMIN_EMAILS` **union**
the managed-admin list the Admin Console maintains at runtime
(`effectiveAllowlist()` in `shared/googleAuth.js`, consumed by
`requireAdminGoogleUser`) — see "Managed administrators" in
`docs/agent-context/puzzle-editor.md`. A non-empty effective allowlist requires
a verified Google user whose email is on it. The client never receives these
lists: `/api/editor/access` returns only whether the current verified identity
passed the same server check, and Puzzle Creator navigation stays hidden until
that request succeeds. Set `EDITOR_ALLOW_UNAUTHENTICATED=false` to return 503
if an environment has no effective allowlist.

The permanent owner is included whenever Google token verification is
configured, so a normal deployment cannot enter the legacy empty-list bootstrap
state. An unauthenticated local environment may still be unrestricted when
`EDITOR_ALLOW_UNAUTHENTICATED` is not false; `/api/editor/access` deliberately
reflects that server decision so local Puzzle Creator development remains
usable without OAuth configuration.

`GET /api/editor/scenarios` is admin-gated too — it returns *drafts*, including
unpublished puzzles. Only `GET /api/scenarios` (published state) is public.

## Agent Context Docs

Before broad source inspection, read the smallest matching doc in
`docs/agent-context/`:

| Task area | Read |
|---|---|
| Home screen, app modes, navigation, identity gate | `frontend-flow.md` |
| Movement, dodges, pass, handoff, blocks, dice logging | `game-rules-engine.md` |
| Scenario JSON, published puzzles, series order | `scenarios-and-series.md` |
| Google login, guest identity, leaderboards, score integrity | `leaderboard-and-auth.md` |
| Admin Mode, puzzle editor, local save API | `puzzle-editor.md` |
| Puzzle editor Save Draft/Publish Draft CAS, GitHub content sync, revision history | `content-sync.md` |
| Netlify build, redirects, production functions | `netlify-deploy.md` |
| Verification commands, tests, PR conflicts | `testing-and-pr-workflow.md` |

Keep durable shipped behavior in these docs. Keep plans in `spec.md` — every
section there carries a **Status** line, so check it before treating a section
as outstanding work.

## Puzzle Editor: Saved and Player-Visible Scenarios

On Netlify, the editor reads/writes scenario/series state in Netlify Blobs
(`editor-scenarios.js`, `editor-series.js`, `editorStore.js`), in a single
CAS-protected `content-v3` catalog with separate draft and published
revisions per item — see `docs/agent-context/content-sync.md`. Save Draft
updates the draft revision only; a separate, explicit Publish Draft
(`POST /api/editor/content-publish`) promotes it to the published snapshot
that players see. The `published` field is retained as the per-item
**Enabled for players** flag, evaluated against the *published* snapshot.
Local dev (`server/editor.js`) has no publish step — saving writes straight
to `client/src/scenarios/*.json`, which is immediately live.

Players' clients fetch enabled saved state at runtime from the public
`GET /api/scenarios` endpoint — see `client/src/scenarios/runtime.ts`. If that
fetch fails, the app falls back to the build-time static bundle. Returning to
the home screen refetches, and the endpoint requires cache revalidation so a
publish is not hidden behind the former one-minute cache.

Scenario and series visibility has two independent authoring flags:
`published !== false` means **Enabled for everyone**, while
`adminEnabled === true` means **Enabled for admins**. Public content naturally
appears to admins too. Confirmed admins load the union from the protected
`GET /api/editor/scenarios` endpoint; `/api/scenarios` must continue to exclude
admin-only and Creator-only records so unpublished work is never leaked.

Player-facing views narrow `series.scenarioIds` to scenarios that survive the
`published !== false` filter — otherwise disabling a puzzle still listed in the
series would silently shorten a series run mid-play.

Local dev writes straight to `client/src/scenarios/*.json`. Both local and
Netlify `/api/editor/publish` routes remain admin-gated no-op compatibility
paths for older cached clients.

## Leaderboard Notes

**Eventual consistency.** Netlify Blobs is not immediately read-consistent after
a write. Both submit flows in `App.tsx` follow the same pattern — replicate it
for any new leaderboard-writing flow:

1. Submit the score.
2. Do local bookkeeping and switch to the leaderboard view.
3. `await new Promise(res => setTimeout(res, LEADERBOARD_CONSISTENCY_DELAY_MS))`.
4. Explicitly refetch into an `initialEntries` state.
5. Bump a `refreshKey` used as the component's React `key`, forcing a remount.

**Storage keeps everything; only reads truncate.** Trimming the stored array
deleted a player's personal best the moment they fell out of the visible table.

**Personal bests only.** `upsertPersonalBest` never lets a worse run replace a
better one.

**Submissions are validated, not trusted.** `shared/scoreValidation.js` bounds
the numbers and checks the claimed probability against the product of the
submitted move probabilities. It is explicitly **not** cheat-proof: a forged
clean run (`probability: 1, diceCount: 0, moves: []`) is accepted, because a
genuine no-roll solution scores exactly that. See spec.md "Leaderboard and
Report Integrity" for what a real fix needs.

**Failures are surfaced.** Submit errors used to be swallowed by a bare `catch`,
so a failed submission looked exactly like a success with a missing score. The
`SubmitModal` now takes an `error` prop and offers a retry.

## Identity / Auth Notes

- Google Sign-In uses Google Identity Services. JWT payloads are decoded
  client-side (`decodeJwtPayload` in `auth.ts`, UTF-8 aware) and verified
  server-side via `google-auth-library` in `shared/googleAuth.js`.
- **Tokens expire after ~1 hour.** `isTokenExpired` checks `exp` with a 60s skew
  allowance; an expired token is never sent, `sessionExpired` surfaces a
  "sign in again" banner, and the cached user is kept so the identity gate
  doesn't kick the player back to the login screen.
- Only `email_verified` addresses are trusted for the admin allowlist.
- Login persists via `localStorage` (`bbt.auth.v1`). There is no background
  re-auth: an expired token surfaces the "sign in again" banner for an explicit
  interactive re-login. Do not add a One Tap `prompt()` call — see
  `docs/agent-context/leaderboard-and-auth.md`.
- Guest names persist via `bbt.guestName.v1`.
- `IdentityGate` (in `App.tsx`) gates all UI behind `identityReady`.

## Accessibility Notes

- Pitch squares are keyboard-operable (`role="button"`, Enter/Space) with
  `aria-label`s describing the square, its occupant, and any pending rolls.
  Only *actionable* squares are in the tab order, so keyboard users aren't
  forced through 390 inert cells.
- All modals use `useModalFocus`, which traps Tab, wires Escape, and restores
  focus to whatever opened the dialog.

## Scenario Naming

Scenario `name`/`description` fields in `client/src/scenarios/*.json` are the
single source of truth for both the challenge-select screen and the leaderboard.
Don't reintroduce a screen-specific title override map — a prior `CHALLENGE_COPY`
override caused the two screens to show different names for the same puzzle and
was removed for this reason.

## Staging and production releases

- Start feature, content, bug fix and maintenance PRs from and against
  `staging`. Use the PR's Netlify Deploy Preview to review each change and
  `https://staging--turn-16.netlify.app` to review the combined game.
- Only a release PR from this repository's `staging` branch should target
  `main`. Reuse the existing release PR for the batch. Keep it in draft
  until Oliver approves the combined changes. Check for any production-only
  commits and integrate them into staging before qualifying the batch.
- Follow `docs/browser-ci.md` for qualification. Verify the current staging
  revision, the release PR checks and its preview. Recheck if either revision
  changes. Do not bypass failed or pending checks or enable auto-merge.
- Merge once per approved release, preserving staging history. Verify the
  live `/build-info.json` commit and smoke test the game before reporting
  a release. Publishing puzzles in the editor remains a separate operation.

## Git Workflow Gotchas Seen in This Repo

- When rebasing a long-lived feature branch onto `staging` after other PRs merged,
  conflicts in `App.tsx` are common (many features touch the same top-level
  component) — usually just import-line or hook-dependency-array merges; run
  `npm run verify` after resolving.
- Terminal has no `$EDITOR` configured — use `GIT_EDITOR=true git rebase --continue`
  (or `-m`/`-F`) instead of relying on an interactive commit-message editor.
- Use `git push --force-with-lease` (not plain `--force`) after a rebase.

## Player release notes

For player-facing changes, include a concise entry in the same PR under
`docs/release-notes/YYYY-MM-DD.md`. Combine changes on the same date.
Use a title and New, Improved or Fixed sections with bullets. Write for
players, excluding internal details and work that is still on other branches.
The build automatically collects the dated files. When promoting staging,
check that the latest entry in About matches the release.
