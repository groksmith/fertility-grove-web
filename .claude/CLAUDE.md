# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Built on the **Next.js kit** (`claude-nextjs-kit`): its structure, skills, agents and guards, with this
project's facts and rules filled in. Where this project differs from the kit, the difference is
spelled out here — **this file wins** over the kit's defaults. It loads every session, so it
holds rules only; the why and how live in the named skill (→ `skill`).

## Project Overview

**Fertility Grove** member web app — a clickable, **front-end-only prototype** of the Fertility Grove
MVP (PRD v2.0): a private community for people going through infertility and their partners. It
covers the member app only; the moderator and admin panel (PRD §19–20) is out of scope. Output is
`standalone`, deployed to AWS Lambda behind CloudFront.

**The backend** (`fertility-grove-backend`, `api.fertilitygrove.click`, contract in `docs/api/`) serves
auth, onboarding, profile and settings, groups, posts, stories, follows, matching, mentoring,
messages, notifications, partners, Learn, guest browsing, AI credits (balance, packs, Stripe
checkout), the Grove Guide (answers streamed as server-sent events via `httpClient.stream`, chats,
ratings, appointment lists), the family space (shared items, family notes, activity; swagger only,
Jira FG-63), Help content (answers, community guidelines), the public sitemap and the member side of
moderation (reports, appeals, suspension; DTOs in
`src/lib/api/moderation.ts`). Each domain is a
`src/features/<name>/` module whose `service.ts` calls it through `@/lib/http`. What the web app
doesn't call yet — the support inbox — stays on the local store
in `src/lib/mock-server/` (marked `TODO(api)`; tracked as Jira FG-55). That store
is also the **client cache**: queries map API answers into its collections, so the approved screens
and their selectors read the same shapes as before.

Three rules keep the approved prototype UI visible while the backend fills in:
- **Samples while empty** (`src/lib/api/samples.ts`; launch content: Jira FG-65): when an unfiltered catalogue list
  (Learn articles, groups, success stories, the public feed, the member's For you feed, peer,
  mentor and group matches) answers empty, the prototype's seed items stand in, marked
  `sample: true`, tagged "Sample" (`SampleTag`) and **read-only**. Services answer
  `sampleOnly(kind)` for them, and their slugs never go to the API (`isApiId`); a sample post's
  group resolves through `groupOf`. Real items replace them. Personal lists (messages,
  notifications, the member's own posts, Sunlight history) never get samples.
- **Prototype values while empty** (`src/lib/api/prototype-fill.ts`): a field the API doesn't send
  yet (another member's Sunlight, "Who it's for", posts this week, a mentor's topics and places, an
  article's next review date) shows the prototype's value, never hidden, blank or 0, and cites its Jira
  task (`Jira FG-<n>`) or says "not in the PRD, no backend ask". The helpers return `{ value, sample }`; a real API value always wins. A filled block gets
  `SampleTag`, a filled inline count or date `SampleValue` (dotted underline + the sample note).
  When the backend sends them, the PO asks for all of it to go at once: delete the module and its
  call sites (grep `prototype-fill`).
- **Offline demo:** a `/demo` persona sets `State.demo`. Every service then routes to its feature's
  `demo.ts` (the prototype's local behaviour) via `isDemo()`, selectors match locally, and no
  member-only request is made. Signing out leaves the demo; a real sign-in always uses the API.

### Stack baseline (Nov 2026) — verify against package.json

| Area | Packages |
|---|---|
| Framework | `next` 16.4 (App Router, Turbopack for dev and build), `react` / `react-dom` 19.3 |
| Language, lint | `typescript` 7.0 (`tsc --noEmit`, `strict` + `noUncheckedIndexedAccess`), `@biomejs/biome` 2.6 |
| Styling | `tailwindcss` 4.3 + `@tailwindcss/postcss` |
| UI | Own primitives in `components/ui` (**no shadcn**), `lucide-react` 1.x |
| Data and forms | `@tanstack/react-query` 5 (cache-filling hooks over the store; no sonner), `react-hook-form` 7.92 + `@hookform/resolvers` 7 + `zod` 4.6 |
| Tests | `vitest` 5 (+ `vite` 8, `jsdom` 29, Testing Library, fast-check, axe-core), `@playwright/test` 1.65 |
| Runtime | Node 22 in dev and CI (22.13 locally — hence `jsdom` 29, not 30) |

Next 16 request APIs are async (`await cookies()` / `headers()` / `params` / `searchParams`); use the
`next typegen` helpers (`PageProps<"/route">`, `LayoutProps`, `RouteContext`). Read the relevant guide
in `node_modules/next/dist/docs/` before writing Next code (see `AGENTS.md`) — Next 16 differs from
what you may remember (`middleware` is `proxy`, `next lint` is gone). Leave the `AGENTS.md` block
`next dev` writes in place. TS 7 tsconfig rules, configs → `toolchain`.

## Reference Documents

- `docs/Fertility-Grove-MVP-PRD-v2.0.docx` — the product PRD, **source of truth** (local only, never
  committed — see `.git/info/exclude`). `docs/PRD-v2.0-frontend-additions.md` holds what the front
  end added on top of it.
- `PRODUCT.md` — users, purpose, positioning, scope.
- `DESIGN.md` — the design system: fixed palette, type, components, the art layers.
- `docs/figma/` — the Figma push tooling and screen inventories.

**Mirrored from the backend** (`fertility-grove-backend`, `dev`) by `yarn sync:docs` — read-only
inputs, never edit them here; the next sync overwrites them:
- `docs/prd/prd.md` — the PRD as the backend team keeps it, and `docs/prd/implementation-plan.md`.
- `docs/api/api-handoff.md` — the backend integration guide: endpoints, DTOs, enums, validation,
  edge cases, and what is not built yet, one section per feature.
- `docs/api/swagger.json` — the OpenAPI spec from the running API (api.fertilitygrove.click), the
  source of truth for request/response shapes.

Order of authority: **PRD → product-owner answers → code.** If the `.docx` and `docs/prd/prd.md`
disagree, ask which one wins (a PO question) rather than picking one.

**Working documents, one per audience** (rules → `handoff-docs`; guarded by `src/docs-rules.test.ts`,
each check skipped while its file does not exist): `docs/fe-tasks.md` (for us, temporary — delete each
task when done, the file when empty) · `docs/po-questions.md` (for the PO, plain words; no ids, `§`
references, codes or endpoints; `Q<n>`) · **backend and ops asks are Jira tasks** on the FG board
(`[Web][BE…]`, assigned to the backend lead; PRD rules only, each built on the PO's answer when there
is one; code cites them as `Jira FG-<n>`; the backend hands back by updating `api-handoff.md` on
`dev`, which `yarn sync:docs` pulls). There is no backend-asks file in the repo. Q numbers are never
reused; the PO file's header holds the next free one.

## Commands

```bash
yarn install         # yarn only (lockfile parity with CI); never npm
yarn dev             # Next dev server (port 3000)
scripts/dev-server.sh [port] [log]   # Same server, DETACHED — survives the shell that started it
yarn build           # Production build (also validates types)
yarn build:check     # Same build into .next-check — ⚠️ use this while a dev server is running
yarn typecheck       # tsc --noEmit
yarn lint            # biome check .  — src, tests, root configs (docs/ and scripts/ excluded)
yarn lint:ci         # biome ci .
yarn format          # biome check --write .
yarn analyze         # next analyze — Turbopack bundle analyzer
yarn test            # Vitest — unit/property/component/guard tests (src/**/*.test.{ts,tsx}), TZ pinned in vitest.config.mts
yarn test:watch      # Vitest watch mode
yarn test:coverage   # Vitest with V8 coverage
yarn test:e2e        # Playwright E2E (specs in tests/) — boots its own server on :3100
yarn test:e2e:ui     # Playwright UI mode
yarn sync:docs       # Pull the contract docs in docs/prd + docs/api from the backend (scripts/sync-docs.sh)
```

- Before calling work done: `yarn typecheck && yarn lint && yarn test`, plus `yarn test:e2e` for
  anything a page renders. CI (`.github/workflows/ci.yaml`) runs the same gates on every PR and on
  pushes to `development` / `master`. Check results by **exit code**, never by the tail of the output.
- Biome: 2-space indent, `lineWidth: 100`, double quotes, semicolons, trailing commas, `import type`
  for type-only imports, organised imports, `noTailwindRawColors`. **Project deviations from the kit:**
  `noNonNullAssertion` and `noArrayIndexKey` are off. A suppression goes on the line
  **above the element** (Biome 2 ignores one placed between JSX attributes), one rule per comment,
  with the reason.
- ⚠️ **`yarn build` and `yarn dev` share `.next/`, and the build wins.** Use `yarn build:check` while
  a dev server is up. Playwright boots its own server with `NEXT_DIST_DIR=.next-e2e` on `:3100` for
  the same reason — and so it never reuses another project's server on `:3000`.
- ⚠️ **A dev server started as `yarn dev &` dies with the shell that launched it.** Use
  `scripts/dev-server.sh`, which double-forks into its own session → `toolchain`.

### Testing strategy (layered)

A test pyramid, thinnest at the top. Match new tests to the layer that fits — don't push logic up
into E2E (→ `toolchain`, `playwright-testing`).

- **Unit + property (Vitest, `src/**/*.test.ts`, node env)** — the widest layer. The PRD rules in
  `src/lib/rules/` (validation, Sunlight and levels, credits, crisis detection, guest access,
  matching, the Grove Guide), with `fast-check` property tests for their invariants, and each
  feature's `schema.test.ts` (same PRD messages, in the same order). Co-locate the
  test beside its module (`sunlight.ts` → `sunlight.test.ts`). Import `describe` / `it` / `expect`
  from `"vitest"` (`globals: false`).
- **Component (Vitest + jsdom + Testing Library)** — opt in per file with
  `// @vitest-environment jsdom` on line 1; `axe-core` for a11y assertions. `vitest.setup.ts`
  registers Testing Library's cleanup.
- **E2E (Playwright, `tests/`)** — every spec answers `/api/v1/*` from `tests/fixtures/api.ts`
  (`mockApi`, offline and fixed); `tests/public/` runs signed-out pages; `tests/app/` starts signed in
  with `signIn(page)` (a stored session). Add a route's reads to the fixture when a page needs more.
  `*.responsive.spec.ts` run across mobile/tablet/desktop projects (Chromium); the public specs and
  the core member specs (`member-routes`, `api-data`) also run on `webkit-iphone` and `firefox`
  (PRD §21 browsers; CI installs all three engines). `tests/fixtures/page-health.ts` fails a page
  on any console error, CSP violation, uncaught exception or missing asset;
  `tests/fixtures/axe.ts` (`axeViolations`, the project's axe-core with WCAG 2.2 AA tags, reduced
  motion) runs on every public and member route — a new route goes in those lists.
- **Guards (Vitest, scan the source)** — `src/architecture.test.ts` (dependency flow below),
  `src/styles/theme.test.ts` (WCAG AA contrast of token pairs, no utility shadowing),
  `src/components/shared/FormField.test.tsx` (label/hint/error wiring, axe),
  `src/docs-rules.test.ts` (working documents), `src/repo-toolkit-only.test.ts` (repo-only skills
  and agents). Never silence a guard by widening it.

Runners are separated by directory: Vitest owns `src/**`, Playwright owns `tests/**`.

## Deployment

Push to `development` → `.github/workflows/deploy.staging.yaml`; push to `master` →
`deploy.production.yaml` (the repo's production branch is `master`; there is no `main`). Each deploy
writes `.env` from a secret, builds the `standalone` output, copies `runserver.sh` and `public/` into
it, zips it for AWS Lambda, syncs `.next/static` and `public/assets` to S3 behind CloudFront and
invalidates the cache. **A push to a deploy branch is a release.** `output: "standalone"` in
`next.config.ts`, `runserver.sh` and the `public/` copy (the image optimizer reads source files from
the Lambda's own `public/`) are what the Lambda runs; don't remove any of them. Names and secrets:
README "Deployment" → `toolchain`, `perf`.

## Backend API Conventions

Source of truth: `docs/api/swagger.json` (shapes) and `docs/api/api-handoff.md` (rules, wording).

- **Client:** `httpClient` (`src/lib/http/client.ts`) under `${NEXT_PUBLIC_API_URL}/api/v1`. Bearer
  access + refresh tokens (`lib/http/tokens.ts`: localStorage with "Keep me signed in", else
  sessionStorage), one refresh in flight, a dead refresh ends the session. `/auth/*` calls send
  cookies (the HttpOnly `device_id`); nothing else does. Server layouts use plain `fetch` to the
  public endpoints (`features/*/server.ts`).
- **Errors:** RFC 7807 → `ApiRequestError` once, in the client; show `errorMessage(e)` (the API's
  `detail`, never an exception's text). Services fold every outcome into the screens' `Result`
  (`lib/api/result.ts`: `attempt`, `failure`, `crisisOf`); field errors ride in `errs`.
- **Account-wide gates**, routed centrally: 403 `TERMS_NOT_ACCEPTED` → `/accept-terms?v=…`, 403
  `ONBOARDING_INCOMPLETE` → `/onboarding/{nextStep}`, `EMAIL_NOT_CONFIRMED` → the confirm-email
  dialog. Calls the gate itself makes pass `noGateRedirect`.
- **Crisis:** `X-Show-Crisis-Resources` (any response) or `showCrisisResources` / `heldForReview` →
  `Result.crisis` for the screen; `CrisisWatch` (shell, onboarding) shows the card for saves no
  screen handles.
- **Session:** `features/auth/session.ts` `loadSession()` fills `me`, the step, follows, joined
  groups and the partner link from `/auth/me`, `/onboarding`, `/profile/me/*`; the member layout
  waits for `session !== "loading"`. Writes re-run it (or `refresh(keys)` for queries).
- **Mapping:** API enums ↔ PRD words in `lib/api/enums.ts`; option codes ↔ labels in
  `lib/api/options.ts` (from `GET /onboarding/options`); people by handle (`lib/api/members.ts`);
  posts, comments, groups (`lib/api/content.ts`); articles (`lib/api/articles.ts`).

## Architecture

```
src/
  app/
    (dashboard)/        # Member app (AppShell) — feed, groups, posts, messages, settings…
    (public)/           # Signed-out pages — auth, legal, help, guest community, shared post
    onboarding/         # The 8-screen onboarding
    demo/ art/          # Prototype tools: persona picker, art sheet
    <route>/_components/  # Route-private components
    page.tsx            # Landing
  features/<name>/      # Domain modules: auth, onboarding, groups, posts, stories, social, mentors,
                        # messages, notifications, guide, credits, partner, family, settings, learn,
                        # demo, search, support
  components/
    ui/                 # The app's own primitives (button, field, input, dialog…) — import by path
    shared/             # Reusable composites + FormField, no domain state — barrel via index.ts
    common/             # Shell + app-level composites that use features / the store — by path
      landing/          # The landing page
    icons/              # Authored marks (the logo) — leaf files, by path
    art/                # The brand's painted art (tree, scenes, cosy layer) — leaf files, by path
  hooks/                # Cross-cutting React hooks (useCopy, useMounted) — no domain
  lib/
    http/               # The API client: client.ts, errors.ts, tokens.ts
    api/                # DTO → domain mappers, the cache hook, the query client, Result helpers
    mock-server/        # The client store (db.ts: state + useStore) and the not-yet-backed features' data
    rules/              # PRD rules as pure functions — never the mock server's state
    format.ts  hue.ts  navigation-guard.ts   # domain-agnostic helpers
  config/               # Catalog constants and sample values (options.ts)
  types/                # Domain model (domain.ts), shared until the API spec lands
  styles/               # theme.css — the design tokens (fixed palette → semantic → component)
public/
  assets/               # All static images, films and plates — never at public/ root or in src/
```

`src/app/icon.png` and `apple-icon.png` are Next metadata file conventions and stay in `app/`, as do
`sitemap.ts` (public pages plus the API's `/public/sitemap`, built by `lib/sitemap.ts`) and
`robots.ts` (keeps member routes out; a new member route goes in its list). Both use `env.siteUrl`
(`NEXT_PUBLIC_SITE_URL`, set per deploy).

**Dependency flow:** `app/ → features/ → lib/ → config/ → types/`, with `components/` below app:
`app` → features, all components, lib, config, hooks, types · `components/common` → features, ui,
shared, icons, art, lib, config, hooks, types · `components/shared` → ui, icons, art, lib, config,
hooks, types (**no features, no mock-server state**) · `components/ui` → lib, hooks, types ·
`components/icons` → lib · `components/art` → lib, config, types · `hooks` → lib, config, types ·
`features` → lib, config, types · `lib` → config, types. No cross-feature imports (`auth` — identity
and session — excepted); import a feature through its barrel, except the server-safe leaves
(`server.ts`) that server layouts use. `lib/rules` never reads the mock server's state (its `seed/`
is static data). **Enforced by `src/architecture.test.ts`** — fix a failure by moving code, never by
widening the table (→ `architecture-review`).

**Feature module** (→ `scaffold`; deviations from the kit are deliberate, see below):

```
src/features/<name>/
  schema.ts     # Zod 4 form schemas (messages from @/lib/rules/validation, word for word) + z.input types
  types.ts      # the shapes it returns — re-exports its part of @/types/domain
  api.ts        # the endpoints as typed httpClient calls + their DTOs
  hooks.ts      # TanStack queries that map answers into the store's cache (useCachedQuery)
  service.ts    # export const <name>Service = { … }: writes, each resolving to a Result
  selectors.ts  # pure derived views of the cached state (feed, unread counts, matches…)
  server.ts     # optional: server-safe reads for server layouts (generateMetadata)
  index.ts      # barrel — named re-exports
```

Screens call a feature's hook for what they show (`useFeed(sort)`, `usePost(id)`…), then read the
store with `useStore` + selectors as before: `useCachedQuery` (`lib/api/query.ts`) merges each answer
into the store (`lib/api/cache.ts`: `upsert`, `merge`, `replaceWhere`), so the approved screens didn't
change. Services refresh what a write changed with `refresh(keys)` (`lib/api/query-client.ts`). A
page whose data hasn't arrived renders its skeleton (`DetailSkeleton`, `ListSkeleton`,
`FormSkeleton`, `ReadingFrameSkeleton`, `ShellSkeleton`; `components/ui/skeleton.tsx`), never a blank
screen and not its "isn't available" state, while the query is pending. No `actions.ts`, no Server Actions: mutations go screen → service.

**Import conventions:**

```typescript
import { postService, feed, createPostSchema } from "@/features/posts";  // features: barrel
import { FormField, PageHeader } from "@/components/shared";             // shared: barrel
import { Button } from "@/components/ui/button";                         // ui: direct path
import { AppShell } from "@/components/common/AppShell";                 // common: direct path
import { Logo } from "@/components/icons/Logo";                          // icons: direct path
import { TreeArt } from "@/components/art/Tree";                         // art: direct path
import { useStore, type State } from "@/lib/mock-server";                // mock server: barrel
import { checks } from "@/lib/rules/validation";                         // lib: direct path
import type { Member } from "@/types/domain";                            // types: direct path
```

Use `@/` everywhere except between siblings in the same folder. Inside `components/shared/`, import
siblings relatively, never through the barrel (cycle).

**Naming:** components `PascalCase.tsx`, one component family per file in `shared/` (`Avatar.tsx`,
`PostChips.tsx`); `ui/` primitives are kebab-case like shadcn's (`button.tsx`, `dropdown-menu.tsx`).
Non-component modules lowercase / camelCase; hooks `useX`. Route folders kebab-case; route groups in
parentheses; route-private code in `_components/`. Services `<name>Service`. Tests
`<module>.test.ts(x)` beside the module; E2E `*.spec.ts`, responsive `*.responsive.spec.ts`.

**Key patterns** (one line each; detail in the skill):

- **Forms:** `useForm({ resolver: zodResolver(schema), defaultValues })` + `<FormField>` (the app's
  own `Field` around Input / PasswordInput / Textarea / Select) or `Controller` for custom controls;
  messages from `MSG` / `checks` via `superRefine`; service errors → `setError(field | "root")`.
  Errors appear on submit and stay until the next one (`reValidateMode: "onSubmit"`), focus doesn't
  jump (`shouldFocusError: false`) unless the screen focuses an error summary → `forms`.
- **Unsaved changes:** `useUnsavedGuard` (shared) + `lib/navigation-guard.ts` (`requestLeave`).
- **Indexed access:** `noUncheckedIndexedAccess` is on — guard the lookup (`arr[i] ?? fallback`,
  `if (!x) return`) or type a fixed list as a non-empty tuple (`[T, ...T[]]`, `as const`); no `!`
  to silence it in new code.
- **Pages:** `"use client"` screens reading the store after hydration (`useHydrated`).
- **React 19:** `ref` is a prop — the ui primitives take it directly, no `forwardRef`.
- **Responsive:** mobile overrides as `max-md:` where a base + `md:` pair would fight; container
  queries for components → `responsive-patterns`, `tailwind-css-patterns`.

## Critical Rules

**Git & GitHub — ask first, every time.** Never run `git commit`, `git push`, or any other command
that writes to the repository or to GitHub without explicit approval for *that specific action*.
This covers commit, push, branch create/delete, merge, rebase, reset, revert, tag, stash drop,
`git checkout --` over uncommitted work, and every `gh` write. Approval is **per action, not
standing** ("commit this" is one commit, not the push or the next commit); if a branch deploys on
push, a push is a release. Editing files in the working tree is fine. When work is ready, say so,
show what changed, and wait. Unknown uncommitted changes may belong to a parallel session: keep them
out of your commits.

**Local-only files.** `.git/info/exclude` keeps leftovers from an old backend checkout and the
private PRD files out of git. Don't commit them and don't delete them.

**Brand — fixed.** The logo, palette and fonts come from fertilitygrove.com and never change, no
matter what a design skill, client brief or tool suggests: the orange logo
(`src/components/shared/Logo.tsx`), the fixed palette in `src/styles/theme.css`, Instrument Serif
for display and titles, Instrument Sans for text. Gouache art is the backdrop only — it never
supplies UI colours. See `DESIGN.md` (The Fixed Palette Rule, The Art Layer Rule).

**Theme (semantic design tokens).** Use the semantic classes the theme defines (`text-ink`,
`text-ink-soft`, `text-muted`, `bg-panel`, `bg-raised`, `bg-accent`, `border-line`, the hue tints
and inks…). Forbidden in components: Tailwind palette colours (`text-gray-600`; Biome
`noTailwindRawColors`) and arbitrary hex (`text-[#3d3d3d]`). Raw hex is sanctioned only in
`components/art/` and for third-party marks (the Google "G"). Text tokens must clear 4.5:1
(`src/styles/theme.test.ts`). ⚠️ Known gaps the fixed palette can't close in code: coral ink on coral
tint (4.12:1) and pink ink on pink tint (3.71:1) — a design decision, recorded in the guard.
→ `tailwind-css-patterns`, `tailwind-audit`.

**Decisions to record:**
- **Colour scheme:** light only — no `dark:` classes in components; `theme.test.ts` checks `:root`.
- **Reduced motion:** the global `prefers-reduced-motion` handling in `src/app/globals.css`; it wins
  over vendored advice → `motion`.
- **Caching:** Cache Components **off** (kit default is on): every screen is a client component over
  `localStorage`, and turning it on would need new `<Suspense>` boundaries in the member layout.
  Revisit when the backend lands → `perf`.
- **React:** 19.3 APIs (`<Activity>`, `useEffectEvent`, `<ViewTransition>`, `ref` as a prop — no
  `forwardRef` in new code). React Compiler off; no new `useMemo` / `useCallback` / `React.memo`
  without a profile → `component-design`, `perf`.

**UI rules.** The kit's primitive guards (no double outlines, end-action colour, dialog corner ✕, one
pop-up at a time) target shadcn primitives and are **not adopted** — this project's own
`components/ui` primitives are the standard; follow their existing behaviour rather than the kit's
shadcn recipes.

**Icons:** lucide-react (decorative by default; a standalone icon gets `aria-label`). Allowed inline
`<svg>`: `components/art/Tree.tsx`, `components/common/AuthFrame.tsx` (the Google "G"),
`components/common/AppShell.tsx`, `components/common/landing/Landing.tsx`; plain `<img>`: none
→ `icon-audit`.

**Security headers.** CSP, HSTS, `X-Frame-Options`, `nosniff`, Referrer- and Permissions-Policy are
set in `next.config.ts` and checked by `tests/public/routes.spec.ts`. A new origin the browser loads
from (script, fetch, font, frame, media) must be **added** to the matching CSP directive — never
widened to a wildcard — or it is blocked with a "Content Security Policy" console error.

**Static assets.** Every image, film and plate lives under `public/assets/<subfolder>/` and is
referenced as `/assets/<path>` via `next/image` (or `<video>` for the growth film). Nothing at
`public/` root or inside `src/`. `tests/public/routes.spec.ts` fails on a missing asset.

**Copy.** Field rules and error messages come word for word from the PRD (`src/lib/rules/validation.ts`).
Nothing is medical advice; the crisis resources (988) stay reachable everywhere.

**Performance:** measure before optimizing — `yarn analyze`, Lighthouse on a production build → `perf`.

## Skills

Read the relevant `SKILL.md` **before** starting related work. After any change that adds, removes
or modifies a convention, update this file (and the skill) so it reflects the codebase.

Project skills (`.claude/skills/`) — this project's own:

| Skill | Use when |
|---|---|
| landing-page-design | Building, styling or writing copy for the landing page or any marketing section |
| figma-designer | Creating or editing anything in Figma (the Figma push tooling is in `docs/figma/tools`) |

From the kit (`.claude/skills/`):

| Skill | Use when | Skill | Use when |
|---|---|---|---|
| a11y | ARIA, keyboard, focus, screen-reader UX, contrast, WCAG 2.2 AA | playwright-testing | E2E, responsive specs, fixtures, flakes |
| architecture-review | Auditing dependency flow and pattern compliance | refactor | Minimal-change refactors that respect the architecture |
| component-design | Tier placement, design-system usage, React 19.3 idioms for a new component | responsive-patterns | `max-md:` overrides, container queries, fluid type, intrinsic layouts |
| handoff-docs | FE task list, PO questions, backend/ops asks | seo | Metadata, sitemap/robots, OpenGraph, JSON-LD, canonical, no-index |
| icon-audit | Icons, images, alt text, asset placement | tailwind-audit | Auditing Tailwind and colour/token compliance (incl. contrast) |
| implement-design | Figma → production code (needs the Figma MCP server) | tailwind-css-patterns | Writing Tailwind v4 here: tokens, scales, variants |
| motion | Transitions, View Transitions, scroll-driven motion, reduced motion | toolchain | Next 16 / TS 7 / Biome / Vitest 5 setup, configs, dev server, test layers, deploy notes |
| observability | Error boundaries, logger, error reporting, retry, error UX | ui-validate | Reviewing UI against the design-system, dialog, responsive and a11y rules |
| perf | Measurement, Cache Components, React Compiler, bundles, images, cold start |  |  |

**Adapted to this project:** `scaffold`, `forms`, `http`, `auth` and `tanstack` apply, read through
"Backend API Conventions" above (hooks fill the store's cache rather than being read directly; no
`requireSession()`/proxy gate — the member layout gates on the loaded session; no sonner);
`shadcn-ui` doesn't apply (own primitives in `components/ui`).

Third-party skills (vendored copies in `.claude/skills/`, MIT unless noted):

| Skill | Use when | Skill | Use when |
|---|---|---|---|
| animate | Building an animation from scratch | improve-animations | Read-only motion audit and fix plan |
| animation-performance | Janky animations; composite-only properties | mobile-native | Making a web app feel native on a phone |
| animation-vocabulary | Naming a motion effect | prototype | Divergent UI versions behind a picker (explicit only) |
| apple-design | Gestures, springs, materials, Apple-style foundations | react-best-practices | React/Next.js performance guidelines |
| ask-sonner | Sonner toasts (not used here yet) | redesign-existing-projects | Audit for generic AI patterns on existing screens |
| break-ui | Stress-testing UI with worst-case data | remove-animations | Taking out motion the UI doesn't need |
| choreograph | Several elements moving together | review-animations | Strict motion review |
| composition-patterns | Compound components over boolean props | skill-creator | Writing or improving a repo skill (it lives in `.claude/skills/`) |
| emil-design-eng | UI polish and details | ui-ux-pro-max | UX, accessibility and stack rules (its search script) |
| find-animation-opportunities | Where the UI should (and shouldn't) animate | web-design-guidelines | Review against the Web Interface Guidelines |
| frontend-design | Aesthetic direction for non-templated UI | minimalist-ui | Restraint: fewer borders, more space, quiet hierarchy |
| gestures | Drag, swipe and sheet interactions | full-output-enforcement | Complete, unabridged output |

Sources: `emilkowalski/skills` (animate, animation-performance, animation-vocabulary, apple-design,
ask-sonner, break-ui, choreograph, emil-design-eng, find-animation-opportunities, gestures,
improve-animations, mobile-native, prototype, remove-animations, review-animations);
`vercel-labs/agent-skills` (web-design-guidelines, react-best-practices, composition-patterns);
Anthropic (frontend-design, skill-creator: Apache 2.0, `LICENSE.txt`); `nextlevelbuilder/ui-ux-pro-max-skill`
(ui-ux-pro-max, design, design-system, ui-styling, brand, banner-design, slides); `Leonxlnx/taste-skill`
(design-taste-frontend and `-v1`, redesign-existing-projects, minimalist-ui, gpt-taste,
high-end-visual-design, industrial-brutalist-ui, stitch-design-taste, image-to-code,
imagegen-frontend-web, imagegen-frontend-mobile, brandkit, full-output-enforcement).

### Design work: these skills run by default

Any task that builds or changes UI uses the skills below **without being asked**. The dev never has
to name them. The aim is UI that is structured, consistent and deliberate, never generic AI output.
Read each `SKILL.md` and apply it; don't just mention it. Approved screens stay as approved (only
what the task changes is in scope).

1. **Before building:** `frontend-design` for direction (inside `DESIGN.md`'s fixed system);
   `ui-ux-pro-max`'s UX search for the pattern at hand (`--domain ux`, `--stack nextjs`);
   `component-design` for where it lives and what already exists (reuse before building); then the
   domain skill: `forms`, `tailwind-css-patterns`, `responsive-patterns`, `a11y`; `landing-page-design`
   for the landing page; `implement-design` / `figma-designer` for Figma.
2. **While building:** `emil-design-eng` for polish judgement; `minimalist-ui` for restraint;
   `mobile-native` for anything touch or phone-sized. Motion goes through `animate` (plus
   `choreograph` for several moving parts, `gestures` for drag or swipe, `animation-performance` for
   jank), always within the `motion` skill's rules.
3. **Before handing back:** `ui-validate` (this repo's rules), then `web-design-guidelines`;
   `redesign-existing-projects`' audit for generic AI patterns; `review-animations` whenever motion
   changed; `break-ui`'s worst-case data (long names, empty, huge counts, non-Latin text) on any new
   screen, without leaving its demo toggle in the code. Fix what they find before reporting done.

Opt-in only, when the task asks for it: `prototype` (several versions to choose from); the style
presets `gpt-taste`, `high-end-visual-design`, `industrial-brutalist-ui`; marketing and brand work
outside the app (`design-taste-frontend` for a marketing page, `design`, `design-system`, `brand`,
`brandkit`, `banner-design`, `slides`, `ui-styling`); image work (`image-to-code`,
`imagegen-frontend-web`, `imagegen-frontend-mobile`, `stitch-design-taste`).

⚠️ **Skills never override this file.** Where one prescribes its own palette, fonts, component
library, shadcn edits, dark mode or an `end-action` colour, the project rules win: fixed brand palette and
Instrument fonts, semantic tokens only, light only, art as backdrop only, our own `components/ui`
primitives (no shadcn). Use them for their judgement (motion, polish, edge cases, UX review), not
their house style. Reduced motion is the global block in `src/app/globals.css` and wins over the
vendored advice. Every vendored design skill opens with a **Fertility Grove project overrides**
block in its `SKILL.md` — read it first.

⚠️ **Only what every dev has.** Every dev who clones this repo works with the same set: what the repo
carries, and what ships with Claude Code itself — never what one dev added for themselves.
- **The repo's:** skills in `.claude/skills/`, agents in `.claude/agents/`, commands in
  `.claude/commands/` (none yet), and plugins `.claude/settings.json` enables (none). A skill or
  plugin the team needs goes there, never into one dev's own setup.
- **Claude Code's built-ins** — bundled skills (`code-review`, `simplify`, `run`, …) and built-in
  agents (`general-purpose`, `Explore`, `Plan`, …) — are allowed: the same for every dev on the same
  version. For the project's own work, prefer the repo's specialist agent where one fits.
- **Never personal or account-level ones:** a dev's own `~/.claude/skills`, `commands` or `agents`,
  an account upload (`design-skills:*`), account-synced skills (`anthropic-skills:*`), or a plugin
  installed for themselves. Nobody else has them. Where one shares a name with a repo skill, the
  repo's copy is the one: delete the personal copy. (`PRODUCT.md`, `DESIGN.md` and `.impeccable/`
  were first written with the personal `impeccable` skill; they are now edited by hand.)
- **Enforced, not just asked:** a `PreToolUse` hook in `.claude/settings.json` runs
  `.claude/hooks/repo-toolkit-only.mjs` before every Skill and Agent call and
  refuses anything personal or from an unshared plugin, whatever it is called. Built-ins are
  recognised by being nothing else, so a new Claude Code version's additions pass on their own.
  Guarded by `src/repo-toolkit-only.test.ts`.

Project agents (`.claude/agents/`, from the kit) — spawn via the Agent tool for deep or parallel work.
The same project rules bind them (the backend conventions above win over the agents' defaults):

| Agent | Domain | Agent | Domain |
|---|---|---|---|
| a11y | ARIA, keyboard, focus, screen-reader UX, WCAG audits | http | Client choice, services, errors, uploads |
| auth | Login, tokens, sessions, refresh, protected routes, 2FA | motion | Transitions, View Transitions, reduced motion |
| data | TanStack Query hooks, tables, pagination, filters | observability | Error boundaries, logger, error reporting, retry |
| design | Figma → code, design direction, visual fidelity | perf | Bundles, RSC boundaries, Web Vitals, cold start |
| feature | Scaffolding modules, refactoring, architecture | seo | Metadata, sitemap/robots, OpenGraph, JSON-LD |
| forms | Forms, multi-step, validation | styling | Tailwind, tokens, responsive, audits |
| testing | Playwright E2E, responsive tests, fixtures | ui | Components, tiers, primitives, dialogs and menus |
