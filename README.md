# danielminton.com v3

Personal portfolio and resume system for Daniel Minton.

One typed data file holds every career fact and the evidence behind it. The site, the one-page resume PDF, the JSON Resume export and the LinkedIn copy are all generated from that file. The home page is a single WebGL particle scene that changes state across five scroll chapters, with fewer than 260 words of copy. Every page also works without WebGL.

This README is the source of truth for the build. If code and README disagree, fix one of them in the same pull request.

---

## Contents

1. [Goals and non-goals](#1-goals-and-non-goals)
2. [Principles](#2-principles)
3. [Decision register](#3-decision-register)
4. [System overview](#4-system-overview)
5. [Stack and pinned versions](#5-stack-and-pinned-versions)
6. [Repository layout](#6-repository-layout)
7. [Content model](#7-content-model)
8. [Claim check](#8-claim-check)
9. [Routes](#9-routes)
10. [Home page: chapters](#10-home-page-chapters)
11. [The Stage (WebGL)](#11-the-stage-webgl)
12. [Motion and scroll](#12-motion-and-scroll)
13. [Load sequence](#13-load-sequence)
14. [Design tokens](#14-design-tokens)
15. [Resume pipeline](#15-resume-pipeline)
16. [Exports](#16-exports)
17. [Metadata, SEO and social](#17-metadata-seo-and-social)
18. [Performance budgets](#18-performance-budgets)
19. [Accessibility](#19-accessibility)
20. [Security and privacy](#20-security-and-privacy)
21. [Testing](#21-testing)
22. [CI and deployment](#22-ci-and-deployment)
23. [Commands](#23-commands)
24. [Local setup](#24-local-setup)
25. [Milestones](#25-milestones)
26. [Working with Claude](#26-working-with-claude)
27. [Open decisions](#27-open-decisions)
28. [References](#28-references)
29. [Appendix A: CLAUDE.md](#appendix-a-claudemd)
30. [Appendix B: Legacy versions](#appendix-b-legacy-versions)

---

## 1. Goals and non-goals

### Goals

| ID | Goal | Measured by |
|---|---|---|
| G1 | A hiring manager understands who Daniel is and what he has shipped within 10 seconds, on any device | H1 and proof line visible at first paint with no loading screen. LCP under 2.0 s on mobile |
| G2 | The visuals show engineering skill without hiding the facts | All content is semantic HTML. The canvas is decoration (`aria-hidden`) |
| G3 | Every public claim can be traced to evidence | Claim check passes in CI. The build fails on any claim without evidence |
| G4 | Site, PDF and LinkedIn copy never disagree | All three render from `content/career.yaml`. Nothing is retyped by hand |
| G5 | The site works as a code sample | Public repo, typed end to end, tested, documented, Lighthouse CI enforced |
| G6 | Meets the bar for an Awwwards Site of the Day plus the Developer award | Self-review against Awwwards criteria before submission (optional, after launch) |

### Non-goals

- No CMS. Content lives in the repo.
- No contact form backend. Contact is `mailto:` plus a Calendly link.
- No blog for v3.
- No React. Astro components plus plain TypeScript modules.
- No skill percentage bars or self-rated proficiency numbers.
- No audio in the first release. See D-14.
- No blocking preloader or loading counter.

---

## 2. Principles

1. **Evidence before claims.** A project, metric or role appears in public output only if `career.yaml` links it to evidence. Concepts are labeled as concepts.
2. **Outcomes first.** Case studies open with who had the problem and what changed, then the technology.
3. **One source of truth.** `content/career.yaml` for facts, this README for architecture, `docs/decisions/` for why.
4. **Recruiter path first, cinema second.** The home page reads fully with WebGL off. The scene loads after the text and never blocks it.
5. **Function over form, never simplified for its own sake.** Every effect has to earn its frame budget.
6. **Isolation.** The opossum system, debug tools and the Stage are separate modules that can be removed without touching content.
7. **Voice.** Short, direct sentences. No em dashes (U+2014). No filler vocabulary. Enforced by the claim check (R8).
8. **Privacy.** Nothing about current employers' clients, internal systems or confidential work appears in the repo or in the build output. Enforced by a private denylist (R5).

---

## 3. Decision register

Status values: **LOCKED** (decided, change needs an ADR), **PROPOSED** (default in use, awaiting confirmation), **OPEN** (not decided, build continues around it), **SUPERSEDED**.

| ID | Decision | Status | Notes |
|---|---|---|---|
| D-01 | Headline title: `Solutions Engineer` | LOCKED | ADR-0001. Positions the profile as a consultant with an engineering background. "Forward deployed" may appear in the subline as a second search term |
| D-02 | Framework: Astro, static output | LOCKED | Zero JS by default. The Stage is the only client bundle of size |
| D-03 | 3D: three.js `WebGLRenderer` (WebGL2) with `GPUComputationRenderer` GPGPU | LOCKED | WebGPU deferred. See D-15 |
| D-04 | Scroll: Lenis plus GSAP ScrollTrigger on one shared ticker | LOCKED | Wiring in section 12 |
| D-05 | Home structure: one persistent canvas, five chapters | LOCKED | Supersedes D-L1 |
| D-06 | Content: `content/career.yaml` validated by Zod, plus MDX case studies | LOCKED | |
| D-07 | Resume: HTML route `/resume` printed to PDF by Playwright, one US Letter page | LOCKED | Supersedes D-L3 |
| D-08 | Accent color `#FF2D20` on pure black `#000000` | PROPOSED | Pure black is required for `mix-blend-mode: screen` compositing of rendered video assets |
| D-09 | Typefaces: Geist (display and body), JetBrains Mono (labels, data) | PROPOSED | Supersedes Bebas Neue (D-L4). Awwwards 3D winners in late 2026 pair a large sans-serif with small monospace labels; condensed poster faces read dated next to them |
| D-10 | Styling: plain CSS with custom-property tokens, no Tailwind | PROPOSED | The site is mostly canvas plus a few components. Tokens in one file |
| D-11 | Deploy: GitHub Actions builds, runs every check, then `vercel deploy --prebuilt` | LOCKED | Vercel Git auto-deploy disabled so nothing ships without passing checks |
| D-12 | Lint and format: Biome | PROPOSED | One tool, fast, no ESLint plus Prettier config drift |
| D-13 | Opossum system as an isolated module behind `PUBLIC_FEATURE_OPOSSUM` | LOCKED | Carried forward from the v2 plan |
| D-14 | Generative audio (Tone.js) | SUPERSEDED to DEFERRED | Was locked for v2. Deferred until after launch. If added: opt-in toggle, never autoplay, lazy import |
| D-15 | WebGPU renderer | DEFERRED | Revisit after launch. Any WebGPU path must keep a WebGL2 fallback |
| D-16 | Project status of EvidenceLock and RouteGlass | OPEN | Until evidence exists, they may appear only with `status: concept` or `in-progress` and a visible label. See section 10 for fallback content |
| D-17 | Node runtime: Node 26 LTS | LOCKED | Runs `.ts` scripts directly (type stripping). No `tsx` dependency |
| D-18 | Package manager: pnpm | LOCKED | Lockfile committed. `--frozen-lockfile` in CI |
| D-19 | Skills shown as grouped lists only | LOCKED | No proficiency percentages anywhere |
| D-20 | No loading screen | LOCKED | Three of five Awwwards winners reviewed gate the page behind a counter. This site does not |

### Superseded decisions from the v2 plan

| ID | Old decision | Replaced by | Reason |
|---|---|---|---|
| D-L1 | Four acts, nine scenes | D-05 | Same story in a quarter of the build time. One canvas avoids nine scene lifecycles |
| D-L2 | React only for an Act IV dashboard shell | Removed | No React anywhere. One fewer runtime |
| D-L3 | One-page PDF built with ReportLab, Ubuntu font, dark teal accent | D-07 | One template and one set of fonts for web and PDF. No drift between them |
| D-L4 | Bebas Neue display face | D-09 | See D-09 |
| D-L5 | Tone.js four-stem audio arc | D-14 | Scope |

Each change of status gets an ADR in `docs/decisions/` using the template in section 26.

---

## 4. System overview

```mermaid
flowchart LR
  subgraph Source
    Y[content/career.yaml]
    M[content/projects/*.mdx]
    E[content/evidence/*]
  end
  subgraph Gate
    C[check-claims.ts<br/>R1 to R9]
  end
  subgraph Build[astro build]
    H["/ (home): 5 chapters"]
    W["/work/[slug]: case studies"]
    R["/resume: print layout"]
    J["/resume.json"]
    L["/llms.txt"]
    O["/og/[slug].png"]
  end
  subgraph Post[post-build scripts]
    P[resume-pdf.ts<br/>Playwright print]
    S[render-posters.ts<br/>Stage stills]
    K[export-linkedin.ts]
  end
  Y --> C
  M --> C
  E --> C
  C -->|pass| Build
  R --> P --> PDF[dist/daniel-minton-resume.pdf]
  H --> S --> POST[public/posters/*.avif]
  Y --> K --> LI[out/linkedin.md]
  Build --> V[Vercel static output]
  PDF --> V
```

### Runtime layers on the home page

```
Layer 3  DOM chapters (semantic HTML, all content, keyboard and screen reader)
Layer 2  Poster images (AVIF stills per chapter, used at tier 0 and before the Stage loads)
Layer 1  Stage canvas (fixed, full-viewport, aria-hidden, pointer-events: none)
Layer 0  #000000 page ground
```

The DOM never depends on the Stage. The Stage reads scroll state from the DOM and never writes to it.

---

## 5. Stack and pinned versions

Versions verified against the npm registry on 2026-12-04. Pin exact versions in `package.json`. Upgrade on purpose, one package per PR, with a note in the PR.

### Runtime and tooling

| Package | Version | Role |
|---|---|---|
| Node | 26 LTS (26.14.0 at time of writing) | Runtime. `.nvmrc` holds `26` |
| pnpm | 12.26.0 | Package manager. Pinned via `packageManager` in `package.json` |
| typescript | 6.0.3 | Type checking. Not 7.x: `@astrojs/check` 0.9.12 peers on TypeScript 5 or 6 |
| @biomejs/biome | 2.6.10 | Lint and format |

### Site

| Package | Version | Role |
|---|---|---|
| astro | 7.4.14 | Static site framework. Requires Node 22.23.4 or newer |
| @astrojs/mdx | 8.1.6 | MDX case studies |
| @astrojs/sitemap | 3.7.7 | `sitemap-index.xml` |
| @astrojs/check | 0.9.12 | `astro check` type and template checks |
| zod | 4.6.7 | Content schema |
| yaml | 2.9.1 | Parse `career.yaml` in scripts outside Astro |

### Graphics and motion

| Package | Version | Role |
|---|---|---|
| three | 0.187.0 | Renderer, `GPUComputationRenderer` from `three/examples/jsm/misc/GPUComputationRenderer.js` |
| @types/three | 0.187.0 | Types. Keep in lockstep with `three` |
| gsap | 3.15.1 | Tweens, ScrollTrigger, SplitText. Standard no-charge license; plugins ship in the public package |
| lenis | 1.3.30 | Smooth scroll. Import CSS from `lenis/dist/lenis.css` |
| stats-gl | 4.2.3 | Dev only. GPU and CPU frame timing |
| lil-gui | 0.21.0 | Dev only. Live uniform tuning |

### Build scripts and tests

| Package | Version | Role |
|---|---|---|
| playwright | 1.65.2 | PDF printing, poster rendering |
| @playwright/test | 1.65.2 | End-to-end tests |
| pdf-lib | 1.17.1 | Assert page count, write PDF metadata |
| pdfjs-dist | 6.5.438 | Extract text from the PDF in tests (pdf-lib cannot read text) |
| vitest | 5.1.2 | Unit tests |
| @vitest/browser, @vitest/browser-playwright | 5.1.2 | Vitest browser mode (Chromium) for Stage tests that need a real WebGL2 context |
| @axe-core/playwright | 4.14.1 | Accessibility assertions in e2e |
| @lhci/cli | 0.16.1 | Lighthouse CI budgets |
| satori | 0.64.3 | OG image layout |
| @resvg/resvg-js | 2.6.2 | OG SVG to PNG |
| vercel | 68.6.0 | CLI for `pull`, `build`, `deploy --prebuilt` |

### Fonts

| Package | Version | Use |
|---|---|---|
| @fontsource-variable/geist | 5.3.0 | Web font (woff2) |
| @fontsource-variable/jetbrains-mono | 5.3.0 | Web font (woff2) |

Satori cannot read woff2. OG rendering loads static TTF files from `src/assets/fonts/og/`. Both families are SIL Open Font License; keep the license files next to the TTFs.

### Not used, on purpose

React, Next.js, Tailwind, Framer Motion, R3F, Theatre.js, analytics scripts from third parties, `detect-gpu` (it fetches benchmark data from a CDN at runtime; the tier heuristic plus runtime governor in section 11 replaces it).

---

## 6. Repository layout

```
.
├── .github/
│   └── workflows/
│       ├── ci.yml                 # PRs: check, build, e2e, lighthouse, preview deploy
│       └── deploy.yml             # main: same gates, production deploy
├── content/
│   ├── career.yaml                # every fact, with evidence (section 7)
│   ├── projects/
│   │   └── <slug>.mdx             # case studies, outcome first
│   └── evidence/
│       └── <slug>/                # public evidence assets: screenshots, diagrams
├── docs/
│   ├── decisions/                 # ADR-0001-*.md
│   ├── archive/
│   │   └── v2-copy.md             # verbatim copy of the v2 site, for reuse
│   └── references.md              # visual references and notes
├── public/
│   ├── posters/                   # generated chapter stills (git-ignored, built in CI)
│   ├── favicon.svg
│   └── robots.txt
├── scripts/
│   ├── check-claims.ts            # gate, section 8
│   ├── resume-pdf.ts              # section 15
│   ├── render-posters.ts          # section 13
│   ├── export-linkedin.ts         # section 16
│   └── lib/
│       ├── load-career.ts         # shared loader used by scripts and Astro
│       └── serve-dist.ts          # tiny static server for post-build scripts
├── src/
│   ├── boot.ts                    # tier check, poster IntersectionObserver, lazy imports (section 13)
│   ├── content.config.ts          # Astro collections: career (file loader), projects (glob)
│   ├── lib/
│   │   └── career/
│   │       ├── schema.ts          # Zod schema, single definition
│   │       ├── select.ts          # pure selectors: publicRoles(), resumeRoles(), shippedProjects()
│   │       └── format.ts          # date ranges, durations, text helpers
│   ├── layouts/
│   │   ├── Base.astro             # head, tokens, ClientRouter, persistent canvas slot
│   │   └── Print.astro            # /resume only, no canvas, print CSS
│   ├── components/
│   │   ├── Chapter.astro          # one home chapter section
│   │   ├── ProofLine.astro        # mono evidence line under a chapter
│   │   ├── StatusTag.astro        # shipped / in progress / concept
│   │   ├── Header.astro
│   │   └── Footer.astro
│   ├── pages/
│   │   ├── index.astro
│   │   ├── work/[slug].astro
│   │   ├── resume.astro
│   │   ├── resume.json.ts
│   │   ├── llms.txt.ts
│   │   ├── og/[slug].png.ts
│   │   └── 404.astro
│   ├── stage/                     # everything WebGL, section 11
│   │   ├── index.ts               # public API: mount, setProgress, dispose
│   │   ├── renderer.ts
│   │   ├── tiers.ts               # tier heuristic + runtime governor
│   │   ├── sim/
│   │   │   ├── velocity.frag.glsl
│   │   │   └── position.frag.glsl
│   │   ├── points/
│   │   │   ├── points.vert.glsl
│   │   │   └── points.frag.glsl
│   │   ├── targets/
│   │   │   ├── rng.ts             # seeded PRNG (mulberry32)
│   │   │   ├── intake.ts
│   │   │   ├── signal.ts
│   │   │   ├── ledger.ts
│   │   │   ├── evidence.ts
│   │   │   └── still-here.ts
│   │   ├── opossum/               # isolated, removable (D-13)
│   │   │   ├── index.ts
│   │   │   └── silhouette.ts
│   │   └── debug.ts               # stats-gl + lil-gui, dev or ?debug only
│   ├── motion/
│   │   ├── scroll.ts              # Lenis + ScrollTrigger wiring, single ticker
│   │   └── split.ts               # SplitText heading reveals
│   ├── styles/
│   │   ├── tokens.css
│   │   ├── base.css
│   │   └── print.css
│   └── assets/
│       └── fonts/og/              # TTFs for satori + OFL license files
├── tests/
│   ├── unit/                      # vitest: schema, selectors, claim rules, targets
│   └── e2e/                       # playwright: pages, fallbacks, resume page count
├── astro.config.ts
├── biome.json
├── lighthouserc.json
├── playwright.config.ts
├── vitest.config.ts
├── vercel.json
├── tsconfig.json
├── .nvmrc
├── .env.example
├── CLAUDE.md
└── README.md
```

---

## 7. Content model

### 7.1 File: `content/career.yaml`

One document. Top-level keys: `person`, `roles`, `projects`, `claims`, `skills`, `links`.

### 7.2 Schema (`src/lib/career/schema.ts`)

```ts
import { z } from "zod";

const isoMonth = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/); // "2025-06"

export const Visibility = z.enum(["public", "resume", "private"]);
// public  = site + resume + exports
// resume  = the /resume page, its PDF and /resume.json. All three are public URLs (and /resume is in the
//           sitemap), so resume items ARE publicly reachable; they are only kept off the home page,
//           llms.txt and the LinkedIn export
// private = excluded from build output only. The repo is public, so "private" is NOT secret.
//           Anything confidential stays out of the repo entirely (see section 20).

export const Status = z.enum(["shipped", "in-progress", "concept"]);

export const Evidence = z.object({
  kind: z.enum(["repo", "url", "artifact", "attestation"]),
  // repo        public GitHub URL
  // url         public page (live product, press, listing)
  // artifact    file in content/evidence/<slug>/ (screenshot, diagram, redacted doc)
  // attestation someone who can confirm the claim. ref is an opaque id ("att-01");
  //             the name behind it lives outside the repo (Claude Project), never in git
  ref: z.string().min(1),
  note: z.string().max(200).optional(),     // internal working note; never printed in any output
  visibility: Visibility.default("public"),
});

export const Claim = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  text: z.string().max(160),                 // the sentence as it appears in output
  metric: z.object({
    value: z.string(),                       // "50+", "9 years"
    basis: z.string().min(10),               // how it was counted
  }).optional(),
  evidence: z.array(Evidence).min(1),
  visibility: Visibility.default("public"),
});

export const Role = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  org: z.string(),
  title: z.string(),
  location: z.string(),
  employment: z.enum(["full-time", "contract", "founder", "part-time"]),
  start: isoMonth,
  end: isoMonth.optional(),                  // omit only when current: true
  current: z.boolean().default(false),
  note: z.string().max(120).optional(),      // "Full-time 2011 to 2020; select client work since"
  summary: z.string().max(240),
  claims: z.array(z.string()),               // Claim ids
  visibility: Visibility.default("public"),
}).refine(r => r.current ? !r.end : !!r.end, { message: "end is required unless current" });

export const Project = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string(),
  oneLiner: z.string().max(80),
  status: Status,
  chapter: z.enum(["intake", "signal", "ledger", "evidence", "still-here"]).optional(),
  role: z.string().optional(),               // Role id this work belongs to
  stack: z.array(z.string()).max(8),
  outcome: z.string().max(200),
  claims: z.array(z.string()),
  caseStudy: z.boolean().default(false),     // true = content/projects/<slug>.mdx must exist
  visibility: Visibility.default("public"),
});

export const Career = z.object({
  person: z.object({
    name: z.string(),
    headline: z.string().max(60),            // D-01
    subline: z.string().max(90),
    location: z.string(),
    email: z.string().email(),
    summary: z.string().max(320),            // resume summary, 3 lines max at 10.5pt
  }),
  roles: z.array(Role),
  projects: z.array(Project),
  claims: z.array(Claim),
  skills: z.array(z.object({
    group: z.string(),                       // "Interface", "Services", "Data", "AI", "Infrastructure"
    items: z.array(z.string()).max(8),
  })),
  links: z.array(z.object({
    label: z.string(),
    url: z.string().url(),
  })),
});

export type Career = z.infer<typeof Career>;
```

Deviation: `Role.end` also accepts the literal `"TODO"` (date pending) so the build runs; R9 flags it, and renderers print it as-is.

### 7.3 Example entries

```yaml
person:
  name: Daniel Minton
  headline: Solutions Engineer
  subline: Source-grounded AI, network visibility and operational software
  location: San Francisco Bay Area
  email: daniel_minton@icloud.com
  summary: >-
    TODO: three lines, outcome first.

roles:
  - id: neon-panda
    org: Neon Panda Technology Management
    title: Founder and Principal Engineer
    location: Tampa Bay, FL
    employment: founder
    start: "2011-10"
    current: true
    note: Full-time 2011 to 2020; select client builds since
    summary: TODO
    claims: [np-clients]

projects:
  - slug: evidencelock
    name: EvidenceLock
    oneLiner: AI that cites before it claims
    status: concept            # D-16. Change only with evidence attached
    chapter: evidence
    stack: [Claude API, PostgreSQL, pgvector]
    outcome: TODO
    claims: []
    visibility: private        # stays out of public output until status changes

claims:
  - id: np-clients
    text: Built and ran client operations software for 50+ B2B clients over nine years.
    metric:
      value: "50+"
      basis: TODO count of distinct paying client accounts from invoicing records, 2011 to 2020
    evidence:
      - kind: attestation
        ref: att-01             # opaque id; name kept outside the repo
        visibility: private
```

### 7.4 Case study files (`content/projects/<slug>.mdx`)

Frontmatter carries only `slug`. Everything else comes from `career.yaml` by slug, so facts live in one place.

Required sections, in order, 600 words maximum:

1. **Who had the problem** (one paragraph)
2. **What it cost them** (with a claim id if a number appears)
3. **Constraints** (bullets)
4. **What I built** (architecture diagram as SVG in `content/evidence/<slug>/`)
5. **Outcome** (claim ids only, no free-floating numbers)
6. **What I would do next**
7. **Evidence** (rendered automatically from the claims)

---

## 8. Claim check

`scripts/check-claims.ts` runs before every build and in CI. Exit code 1 on any error. Warnings print but do not fail.

| Rule | Check | Level |
|---|---|---|
| R1 | Every claim has at least one evidence item | error |
| R2 | Every `repo` and `url` evidence returns HTTP 200 (HEAD, then GET on 405). Skipped with `--offline` | error in CI |
| R3 | A project with `status: shipped` has at least one evidence item of kind `repo`, `url` or `artifact` with `visibility: public` | error |
| R4 | A claim with a `metric` has a `basis` of 10 or more characters that does not start with `TODO` | error |
| R5 | No denylisted term appears in `content/` or in any file under `dist/` after build. Terms come from `CONTENT_DENYLIST` (comma-separated), set in `.env.local` and as a CI secret. The terms never live in the repo | error |
| R6 | Role dates: `end` is after `start`; at most one role has `current: true` with `employment: full-time`; ISO month format | error |
| R7 | Every claim id referenced by a role or project exists; every `caseStudy: true` project has an MDX file; no orphaned MDX files | error |
| R8 | Voice: no U+2014 em dash in `content/` or `dist/**/*.html`; banned words (`passionate`, `leverage`, `synergy`, `cutting-edge`, `rockstar`, `ninja`, `seamless`, `world-class`) | error |
| R9 | Any `TODO` left in a `public` or `resume` field | error in CI on `main`, warning on branches |
| R10 | Skills fit the resume caps in 15.1 (max 5 groups, max 8 items each). Names any group or item `/resume` and the PDF leave out, so the cut is a choice made in `career.yaml`, not a silent slice | error in CI on `main`, warning on branches |

As built: the check runs in two passes. `check-claims.ts [--offline]` runs before `astro build` on `content/` and `career.yaml` (all rules). `check-claims.ts --dist` runs last in `pnpm build` and applies R5 and R8 to the fresh `dist/` (every file, plus the PDF's extracted text layer) and to `out/` when it exists; it fails if `dist/` or the PDF is missing. R8 in the dist pass covers `.html`, `.txt`, `.json`, `.md`, `.xml` and the PDF text, not only HTML.

Unit tests in `tests/unit/claims.test.ts` cover each rule with one passing and one failing fixture.

---

## 9. Routes

| Route | Source | Canvas | Purpose |
|---|---|---|---|
| `/` | `pages/index.astro` | yes | Five chapters, under 260 words |
| `/work/[slug]` | `pages/work/[slug].astro` + MDX | yes, dimmed to 30% opacity, frozen on the project's chapter target | Case studies for `caseStudy: true` projects with `visibility: public` |
| `/resume` | `pages/resume.astro` + `Print.astro` | no | Web view of the resume and the PDF source |
| `/daniel-minton-resume.pdf` | generated | n/a | The PDF |
| `/resume.json` | `pages/resume.json.ts` | n/a | JSON Resume v1.0.0 |
| `/llms.txt` | `pages/llms.txt.ts` | n/a | Plain-text summary for AI agents and recruiter tools |
| `/og/[slug].png` | `pages/og/[slug].png.ts` | n/a | 1200 x 630 social images |
| `/sitemap-index.xml` | `@astrojs/sitemap` | n/a | |
| `/404` | `pages/404.astro` | yes, chapter 05 state | |

Navigation between `/` and `/work/*` uses Astro's `ClientRouter`. The canvas element carries `transition:persist="stage"` so the WebGL context survives navigation. Navigating to `/resume` disposes the Stage in an `astro:before-swap` listener because `Print.astro` has no canvas.

---

## 10. Home page: chapters

Each chapter is a `<section data-chapter="<id>">`, `min-height: 150svh`, inside one `<div id="chapters">`. A single ScrollTrigger on `#chapters` produces a global progress `p` from 0 to 4 (section 12.1). Chapter `i` is fully settled at `p = i`. Between chapters, the Stage blends only in the middle 40% of each segment (`smoothstep(0.3, 0.7, fract(p))`), so each state holds still while its text is being read.

Content is never hidden by CSS while waiting for JavaScript. Every heading and paragraph is visible at first paint.

| # | id | Heading (6 words max) | Stage state | Proves | Proof line (mono, 12 words max) | Fallback if evidence missing |
|---|---|---|---|---|---|---|
| 01 | `intake` | TODO | Unstructured field: particles drift in curl noise with no target. One accent particle | Years of real client operations | `Neon Panda · 50+ B2B clients · 2011 to present` | none needed |
| 02 | `signal` | TODO | Particles collapse onto graph nodes; edges light along one accent route | Network engineering, systems thinking | `Network engineering · JPMorgan Chase · 2025 to 2026` | RouteGlass shown only if D-16 resolves to built |
| 03 | `ledger` | TODO | Particles snap to a lattice. Every slot filled, none left over. One accent cell | Reconciliation discipline, payments, document automation | TODO | none needed |
| 04 | `evidence` | TODO | Particles form rows like lines of text; accent threads connect two rows to a source block | AI work that cites its sources; trust and safety work | TODO | If EvidenceLock is not built, this chapter shows Ohana Recovery trust and safety work instead |
| 05 | `still-here` | TODO | Lights out. Nearly all particles fade to the far field; two accent clusters form eyes. With the opossum flag on, a faint silhouette forms around them | Identity, contact | `Resume · GitHub · LinkedIn · Email` | none needed |

Copy limits per chapter: heading 6 words, body 40 words, proof line 12 words. Whole page under 260 words including navigation.

Chapter 01 must not be labeled "noise". The closest reference site uses that word for its first chapter.

---

## 11. The Stage (WebGL)

### 11.1 Public API (`src/stage/index.ts`)

```ts
export type ChapterId = "intake" | "signal" | "ledger" | "evidence" | "still-here";

export interface Stage {
  /** Create the renderer on an existing canvas. Resolves after shaders compile. */
  mount(canvas: HTMLCanvasElement, opts: { tier: Tier; seed: number }): Promise<void>;
  /**
   * Called by motion/scroll.ts. p is global progress 0..4.
   * targetA = chapters[floor(p)], targetB = chapters[min(floor(p) + 1, 4)],
   * uBlend = smoothstep(0.3, 0.7, p - floor(p)).
   */
  setProgress(p: number): void;
  /** Freeze on one chapter's target (used by /work and /404). */
  hold(chapter: ChapterId, opacity: number): void;
  /** Advance one frame. Called from the shared GSAP ticker, never its own requestAnimationFrame. */
  tick(timeMs: number, deltaMs: number): void;
  /** Release every GPU resource. Safe to call twice. */
  dispose(): void;
}
```

The Stage owns no DOM except the canvas and never reads layout. It receives numbers.

### 11.2 Renderer

- `new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance", stencil: false, depth: false })`
- Clear color `#000000`.
- `setPixelRatio(Math.min(devicePixelRatio, tier.dprCap))`.
- Resize via `ResizeObserver` on the canvas, debounced to one call per animation frame.
- Before the first visible frame: `await renderer.compileAsync(scene, camera)` to avoid shader compile stutter.
- `webglcontextlost`: stop the ticker callback, show posters. `webglcontextrestored`: re-mount at the same tier.

### 11.3 Quality tiers (`src/stage/tiers.ts`)

| Tier | Particles | Texture size | DPR cap | Entry condition |
|---|---|---|---|---|
| 0 | 0 (posters only) | none | n/a | No WebGL2, or `prefers-reduced-motion: reduce`, or `navigator.connection.saveData`, or no float or half-float render target support, or Stage init throws |
| 1 | 16,384 | 128 x 128 | 1.25 | `(pointer: coarse)` or `navigator.hardwareConcurrency <= 4` |
| 2 | 65,536 | 256 x 256 | 1.5 | Default desktop |
| 3 | 262,144 | 512 x 512 | 2.0 | `navigator.deviceMemory >= 8` and `hardwareConcurrency >= 8` and `(pointer: fine)` |

**Runtime governor.** Track frame delta in a ring buffer of 120 frames. If the median exceeds 20 ms after the first 2 seconds, drop one tier by rebuilding the simulation at the smaller size, then reset the buffer. Never raise the tier during a session. At tier 1 with a median above 33 ms, fall to tier 0.

**Render target type.** If `renderer.extensions.has("EXT_color_buffer_float")`, use `FloatType`. Otherwise, if `EXT_color_buffer_half_float` is available, call `gpuCompute.setDataType(HalfFloatType)`. Otherwise tier 0. Keep all simulation positions inside a radius of 8 world units so half-float precision (about 0.008 at magnitude 8) stays below one pixel at the default camera distance.

### 11.4 Simulation (GPGPU)

`GPUComputationRenderer` with two variables, both RGBA:

| Variable | xyz | w |
|---|---|---|
| `texturePosition` | position | role: 0 ink, 1 accent |
| `textureVelocity` | velocity | per-particle random 0..1, set once |

Targets: five `DataTexture`s (one per chapter), same size as the simulation, generated on the CPU at mount from `targets/*.ts` with a seeded PRNG (`mulberry32(seed)`). `w` carries the target role, so which particles are accent changes per chapter.

Velocity shader uniforms:

| Uniform | Type | Meaning |
|---|---|---|
| `uTargetA`, `uTargetB` | sampler2D | Current and next chapter targets |
| `uBlend` | float | 0..1 between A and B, already eased by `setProgress` |
| `uSpring` | float | Pull toward the blended target. 0 in chapter 01 (pure drift) |
| `uDamping` | float | 0.90 to 0.96 |
| `uNoiseAmp`, `uNoiseFreq` | float | Curl noise strength and scale |
| `uTime`, `uDelta` | float | Seconds |

Per step:

```
target   = mix(targetA.xyz, targetB.xyz, uBlend)
force    = (target - pos) * uSpring + curlNoise(pos * uNoiseFreq + uTime * 0.05) * uNoiseAmp
vel      = (vel + force * uDelta) * uDamping
pos      = pos + vel * uDelta
role     = mix(targetA.w, targetB.w, step(0.5, uBlend))
```

Clamp `uDelta` to 1/30 s so a tab returning from background does not explode the field.

### 11.5 Target generators (`src/stage/targets/`)

Each exports `generate(count: number, rng: () => number): Float32Array` returning `count * 4` floats.

| File | Shape | Accent rule |
|---|---|---|
| `intake.ts` | Uniform random inside a flattened ellipsoid, radius 7 | exactly 1 particle |
| `signal.ts` | 7 to 9 node clusters (Gaussian, sigma 0.35) plus particles distributed along edges | particles on one chosen 3-edge route |
| `ledger.ts` | Regular 3D lattice sized to `count`; leftover particles placed in the lattice, never outside | one cell's particles |
| `evidence.ts` | 6 horizontal rows of short dashes (text lines) on the left, one rectangle outline on the right, two thin threads joining | the two threads and the rectangle |
| `still-here.ts` | 98% of particles on a far sphere at radius 7.5 with role 0 and dimmed alpha; 2% split into two tight clusters (eyes) | the two eye clusters |

If `PUBLIC_FEATURE_OPOSSUM=true`, `still-here.ts` asks `opossum/silhouette.ts` for points sampled from the logo SVG path and places 6% of particles on it at low alpha. Removing the `opossum/` folder and the flag returns chapter 05 to eyes only. No other file imports from `opossum/`.

### 11.6 Points material

- `THREE.Points` with a `BufferGeometry` whose only attribute is `reference` (vec2 UV into the simulation texture).
- Vertex shader samples `texturePosition`, sets `gl_PointSize = uSize * uPixelRatio * (1.0 / -mvPosition.z)`, clamped to 1 to 6 px.
- Fragment shader draws a soft disc (`smoothstep` on `length(gl_PointCoord - 0.5)`), color `uInk` or `uAccent` by role, additive blending, `depthWrite: false`.
- Colors come from the CSS tokens at mount: read `--ink-2` and `--accent` with `getComputedStyle`, convert to linear `Color`.

### 11.7 Debug (`src/stage/debug.ts`)

Loaded only when `import.meta.env.DEV` is true or the URL has `?debug`. Mounts `stats-gl` and a `lil-gui` panel bound to every uniform in 11.4 plus tier override. Tree-shaken from production bundles; e2e test asserts `lil-gui` is absent from `dist/`.

### 11.8 Disposal

`dispose()` calls `dispose()` on every geometry, material, render target, `DataTexture` and the `GPUComputationRenderer`, then `renderer.dispose()` and `renderer.forceContextLoss()`. A Vitest browser-mode test (Chromium via Playwright, real WebGL2) mounts and disposes 20 times and asserts `renderer.info.memory.geometries` and `.textures` return to 0.

---

## 12. Motion and scroll

### 12.1 Wiring order (`src/motion/scroll.ts`)

```ts
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export function startScroll(stage: Stage | null) {
  const lenis = new Lenis({ autoRaf: false, lerp: 0.1, smoothWheel: true });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((time, deltaMs) => {
    lenis.raf(time * 1000);
    stage?.tick(time * 1000, deltaMs);
  });
  gsap.ticker.lagSmoothing(0);

  const chapterCount = document.querySelectorAll("[data-chapter]").length; // 5
  ScrollTrigger.create({
    trigger: "#chapters",
    start: "top top",
    end: "bottom bottom",
    onUpdate: (self) => stage?.setProgress(self.progress * (chapterCount - 1)),
  });
  return lenis;
}
```

Rules:
- One `requestAnimationFrame` loop for the whole page: the GSAP ticker. Lenis and the Stage both run inside it.
- Lenis is created before any ScrollTrigger.
- `src/motion/` is a lazy chunk (section 13). Poster swaps do not depend on it: `src/boot.ts` swaps posters with an `IntersectionObserver` on each `[data-chapter]` (threshold 0.5), which works at every tier and with reduced motion.
- With `prefers-reduced-motion: reduce`, the motion chunk is never loaded: native scroll, no SplitText, no Stage.
- On `ClientRouter` navigation: `ScrollTrigger.getAll().forEach(t => t.kill())`, `lenis.destroy()`, then rebuild after `astro:page-load`.

### 12.2 Text motion (`src/motion/split.ts`)

SplitText on chapter headings 02 to 05 only, and only for headings that are still below the viewport when the motion chunk loads. Headings already on screen are left alone, so nothing visible ever disappears to animate back in.

`SplitText.create(el, { type: "lines", mask: "lines", autoSplit: true, onSplit(self) { return gsap.from(self.lines, { yPercent: 100, ease: "power3.out", duration: 0.9, stagger: 0.06, scrollTrigger: { trigger: el, start: "top 80%", once: true } }); } })`. With `autoSplit`, the tween is built inside `onSplit` so it is rebuilt when lines re-split on resize. Body copy never animates.

---

## 13. Load sequence

No loading screen. The page is readable at first paint.

Three JavaScript chunks, loaded in this order:

| Chunk | Contents | Loaded | Budget (gzip) |
|---|---|---|---|
| `boot` | `src/boot.ts`: tier check, poster swap via `IntersectionObserver`, lazy imports | module script in `Base.astro` | 15 KB |
| `motion` | GSAP, ScrollTrigger, SplitText, Lenis, `src/motion/*` | after `load`, tier 1 or higher | 60 KB |
| `stage` | three.js, `GPUComputationRenderer`, `src/stage/*` | after `motion`, tier 1 or higher | 210 KB |

Sequence:

1. HTML, `tokens.css` and two preloaded woff2 files (Geist variable, JetBrains Mono variable) render the chapters. The LCP element is the chapter 01 heading, which is text.
2. The chapter 01 poster (`/posters/intake-1600.avif`, with an 800 px variant via `srcset`) sits behind the text as an `<img>` with `fetchpriority="low"` and `decoding="async"`.
3. `boot` runs the tier check and starts the poster `IntersectionObserver`. Tier 0 stops here.
4. After `load`, `requestIdleCallback` (timeout 1500 ms) imports `motion`, starts Lenis and ScrollTrigger.
5. `boot` imports `stage`. `stage.mount()` builds targets, compiles shaders, renders one frame offscreen.
6. Canvas fades from opacity 0 to 1 over 600 ms; the current poster fades out over the same tween. From here the Stage replaces posters until it is disposed.
7. Any error from step 4 onward is caught, logged once with `console.warn`, and the page stays on posters with native scroll.

**Posters** are generated by `scripts/render-posters.ts`: Playwright opens the built home page at tier 2 with `?poster=<chapter>`, which holds the Stage on that chapter's settled target, and saves 1600 x 1000 and 800 x 1000 AVIF stills to `public/posters/`. The same seed is used, so posters match the live scene.

---

## 14. Design tokens

`src/styles/tokens.css`. All values PROPOSED under D-08 and D-09.

```css
:root {
  /* ground and ink */
  --ground: #000000;
  --ink-0: #ffffff;         /* headings */
  --ink-1: #d9d9d9;         /* body */
  --ink-2: #8c8c8c;         /* labels, particles */
  --ink-3: #4d4d4d;         /* rules, borders */
  --accent: #ff2d20;        /* the one point that matters */

  /* type */
  --font-display: "Geist Variable", system-ui, sans-serif;
  --font-body: "Geist Variable", system-ui, sans-serif;
  --font-mono: "JetBrains Mono Variable", ui-monospace, monospace;

  --step--1: clamp(0.75rem, 0.72rem + 0.15vw, 0.8125rem);  /* mono labels */
  --step-0:  clamp(1rem, 0.96rem + 0.2vw, 1.125rem);       /* body */
  --step-1:  clamp(1.25rem, 1.1rem + 0.6vw, 1.625rem);
  --step-2:  clamp(2rem, 1.5rem + 2.4vw, 3.5rem);
  --step-3:  clamp(3rem, 2rem + 5vw, 7.5rem);             /* chapter headings */

  --leading-tight: 0.95;
  --leading-body: 1.55;
  --tracking-display: -0.03em;
  --tracking-mono: 0.04em;

  /* space */
  --space-1: 0.25rem;
  --space-2: 0.5rem;
  --space-3: 1rem;
  --space-4: 1.5rem;
  --space-5: 2.5rem;
  --space-6: 4rem;
  --space-7: 8rem;
  --gutter: clamp(1rem, 4vw, 3rem);

  /* motion */
  --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
  --dur-fast: 160ms;
  --dur-base: 320ms;
  --dur-slow: 600ms;
}
```

Contrast on `--ground` (WCAG 2.2 relative luminance, computed):

| Token | Ratio | Allowed use |
|---|---|---|
| `--ink-0` #ffffff | 21.0:1 | any text |
| `--ink-1` #d9d9d9 | 14.88:1 | any text |
| `--ink-2` #8c8c8c | 6.25:1 | any text (AA) |
| `--accent` #ff2d20 | 5.65:1 | any text (AA); keep to marks, links and one highlight per view |
| `--ink-3` #4d4d4d | 2.48:1 | decorative rules only. Never text, never a border that carries meaning (non-text UI needs 3:1) |

Recompute if any token changes.

Mono labels are lowercase with `--tracking-mono`. Headings are sentence case. No all-caps body text.

---

## 15. Resume pipeline

### 15.1 Source

`/resume` renders only from `career.yaml` via selectors in `src/lib/career/select.ts`:

- `resumeRoles()`: roles with visibility `public` or `resume`, reverse chronological.
- `resumeProjects()`: projects with `status: shipped`, or `in-progress` with the label printed, max 3.
- Skills: grouped lists, max 5 groups, max 8 items each.

### 15.2 Layout (`Print.astro` + `print.css`)

- `@page { size: Letter; margin: 0.5in 0.55in; }`
- Body 10.5 pt Geist, line height 1.3. Headings 11 pt, weight 600. Name 20 pt. Mono labels 8.5 pt.
- Single column. Standard section names: Experience, Projects, Skills, Links. ATS parsers depend on standard names and real text.
- Black text on white for print. The accent is used only for the name rule (1 pt line).
- No images, no icons, no columns, no tables for layout.
- On screen, `/resume` shows the same layout centered on the dark ground with a "Download PDF" link.
- As built: line height is 1.25, not 1.3, so the current content fits one page (about 98% of the 10in); role location and dates sit on the title line, and project name and one-liner share a line. Role and project titles are body size (10.5 pt) at weight 600; only section headings (h2) are 11 pt. A `·` after each role title gives the PDF text layer a real separator between employer and location. The contact line carries location and email only; links print once, as readable URLs, in the Links section.

### 15.3 Printing (`scripts/resume-pdf.ts`)

1. Serve `dist/` on a random free port with `scripts/lib/serve-dist.ts`.
2. Launch Chromium via Playwright, `page.goto("/resume", { waitUntil: "networkidle" })`, `await page.evaluate(() => document.fonts.ready)`.
3. `page.emulateMedia({ media: "print" })`.
4. `page.pdf({ format: "Letter", printBackground: true, preferCSSPageSize: true, tagged: true, outline: false })`.
5. Load the buffer with `pdf-lib`. Fail the build if `getPageCount() !== 1`. Set `setTitle("Daniel Minton, Resume")`, `setAuthor("Daniel Minton")`, `setSubject(person.headline)`, `setKeywords([...])`, `setProducer("danielminton.com build")`.
6. Write `dist/daniel-minton-resume.pdf`.
7. The e2e test extracts text with `pdfjs-dist` (`getDocument` then `getTextContent` on page 1) and asserts the name, headline and every resume role title are present as text. This proves the PDF is real text an ATS can parse, not an image.

---

## 16. Exports

| Command | Output | Rules |
|---|---|---|
| `pnpm export:linkedin` | `out/linkedin.md` (git-ignored) | Headline 220 characters max. About 2,600 characters max. Each position description 2,000 characters max. Script fails if any limit is exceeded. Only `public` items |
| build: `/resume.json` | JSON Resume v1.0.0 | `basics`, `work`, `projects`, `skills`. Only `public` and `resume` items |
| build: `/llms.txt` | Plain text | Name, headline, subline, links, public roles, shipped projects with one-liners. Under 2 KB |

---

## 17. Metadata, SEO and social

- `<title>`: `Daniel Minton · Forward Deployed Engineer` on `/`; `<Project> · Daniel Minton` on case studies.
- Meta description from `person.subline` or `project.oneLiner`.
- JSON-LD `Person` on `/`: `name`, `jobTitle`, `url`, `sameAs` (GitHub, LinkedIn), `knowsAbout` from skills.
- OG images: `/og/home.png` and `/og/<slug>.png`, 1200 x 630, generated at build with satori and resvg: black ground, name in Geist, headline, accent rule, chapter 05 poster at 40% opacity on the right.
- `robots.txt` allows all and points to the sitemap. `/resume` is indexable. `?debug` and `?poster` pages send `noindex` via a meta tag when those params are present.
- Canonical URL `https://danielminton.com` with no trailing slash (`trailingSlash: "never"` in `astro.config.ts`).

---

## 18. Performance budgets

Enforced by Lighthouse CI (`lighthouserc.json`) on `/`, `/resume` and one case study, mobile preset, 3 runs, median.

| Metric | Budget | Applies to |
|---|---|---|
| LCP | 2.0 s or less | all |
| CLS | 0.02 or less | all |
| TBT | 150 ms or less | all |
| Lighthouse Performance | 90 or higher | all |
| Lighthouse Accessibility | 100 | all |
| Lighthouse Best Practices | 100 | all |
| Lighthouse SEO | 100 | all |
| `boot` chunk (gzip) | 15 KB or less | all pages with the Stage |
| `motion` chunk (gzip) | 60 KB or less | GSAP, ScrollTrigger, SplitText, Lenis |
| `stage` chunk (gzip) | 210 KB or less | three.js, GPUComputationRenderer, Stage |
| JS on `/resume` | 0 KB | print page ships no JavaScript |
| Total font bytes | 120 KB or less | two variable woff2 files |
| Posters | 90 KB or less each at 1600 w | AVIF |
| Frame time | median 16.7 ms or less at tier 2 on a 2021 M1 MacBook Air; 33 ms or less at tier 1 on a 2021 iPhone 13 | manual check per release |

Bundle sizes are checked by a script that reads `dist/_astro/*.js` sizes after gzip and fails over budget.

---

## 19. Accessibility

Target: WCAG 2.2 AA.

- Canvas: `aria-hidden="true"`, `role="presentation"`, `pointer-events: none`, never focusable.
- All content in the DOM in reading order. Chapter sections use `<section aria-labelledby>`.
- One `<h1>` per page. Chapter headings are `<h2>`.
- Skip link to `#main`.
- Visible focus ring: 2 px `--accent` outline, 3 px offset, on every interactive element.
- `prefers-reduced-motion: reduce` turns off Lenis, SplitText, Stage motion (tier 0 posters) and view transition animations.
- Text never drawn into the canvas.
- Link text names the destination. External links carry `rel="noopener"` and an accessible "opens in new tab" hint if `target="_blank"` is used (avoid it by default).
- Automated: `@axe-core/playwright` in e2e for `/`, `/resume`, one case study. Zero violations allowed.
- Manual per release: VoiceOver on macOS Safari and iOS Safari, keyboard-only pass.

---

## 20. Security and privacy

### Headers (`vercel.json`)

```json
{
  "git": { "deploymentEnabled": false },
  "cleanUrls": true,
  "trailingSlash": false,
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        { "key": "Content-Security-Policy", "value": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'; upgrade-insecure-requests" },
        { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" },
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "Permissions-Policy", "value": "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
        { "key": "Cross-Origin-Opener-Policy", "value": "same-origin" }
      ]
    },
    {
      "source": "/_astro/(.*)",
      "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }]
    }
  ]
}
```

`script-src 'self'` with no `'unsafe-inline'` means no inline scripts. Astro bundles component scripts as external modules by default; any inline script the build emits must be moved to a module or covered by Astro's CSP hashing feature. Check the flag name for CSP support in the installed Astro version's docs before enabling it. The e2e suite fails on any CSP violation logged to the console.

### Privacy rules

- No third-party scripts, fonts, iframes or trackers. Calendly is a plain link.
- If analytics are added: Vercel Web Analytics only (first-party, cookieless). Decide in an ADR.
- **The repo is public, so `career.yaml` is public.** `visibility: private` only keeps an item out of the built site, PDF and exports. It does not make it secret.
- Anything confidential never enters git: names of people who vouch for claims (attestations use opaque ids like `att-01`), current employers, clients, internal systems, compensation, job-search strategy. That material lives in the Claude Project only.
- The private denylist (R5) is the safety net: its terms are checked against `content/` and every file in `dist/`, and the terms themselves live only in `.env.local` and a CI secret.
- An e2e test greps `dist/` for the text of every `private` claim and fails on a match.
- `.env.local`, `out/` and `public/posters/` are git-ignored.

---

## 21. Testing

| Layer | Tool | What |
|---|---|---|
| Schema | vitest | `career.yaml` parses; fixtures for every refinement |
| Claim rules | vitest | R1 to R10, one pass and one fail fixture each |
| Selectors | vitest | visibility filtering, ordering, caps |
| Targets | vitest | each generator returns `count * 4` finite floats, all within radius 8, deterministic for a fixed seed, correct accent count |
| Stage lifecycle | vitest browser mode (Playwright, Chromium) | mount/dispose 20 times on a real WebGL2 context, `renderer.info.memory.geometries` and `.textures` back to 0 |
| Pages | @playwright/test | every route returns 200, no console errors, no CSP violations |
| Fallbacks | @playwright/test | WebGL disabled (`--disable-webgl`): all chapter text visible, posters shown. Reduced motion emulated: no canvas mounted |
| Resume | @playwright/test | PDF is exactly one page; PDF text contains name, headline, every role title |
| Privacy | @playwright/test | no private claim text and no denylisted term anywhere in `dist/` |
| Accessibility | @axe-core/playwright | zero violations on `/`, `/resume`, one case study |
| Performance | @lhci/cli | budgets in section 18 |
| Visual | manual | device matrix below, once per release |

### Device matrix (manual, per release)

| Device | Browser | Expected tier |
|---|---|---|
| MacBook (Apple silicon) | Safari, Chrome, Firefox | 2 or 3 |
| Windows laptop, integrated GPU | Chrome, Edge | 2 |
| iPhone (iOS current and current minus 1) | Safari | 1 |
| Android mid-range | Chrome | 1 |
| Any | Low Power Mode or Save-Data on | 0 |

---

## 22. CI and deployment

### 22.1 Pipeline

```mermaid
flowchart LR
  A[push / PR] --> B[install<br/>pnpm --frozen-lockfile]
  B --> C[playwright install chromium]
  C --> D[pnpm check<br/>claims, astro check, biome, vitest]
  D --> E[vercel pull]
  E --> F[vercel build<br/>runs pnpm build]
  F --> G[e2e on astro preview]
  G --> H[lighthouse ci]
  H --> I{branch}
  I -->|PR| J[vercel deploy --prebuilt<br/>preview URL comment]
  I -->|main| K[vercel deploy --prebuilt --prod]
```

### 22.2 Workflow essentials

- Runner: `ubuntu-latest`. Node from `.nvmrc` via `actions/setup-node`. pnpm via `pnpm/action-setup` reading `packageManager`.
- Cache: pnpm store and `~/.cache/ms-playwright`.
- Secrets: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `CONTENT_DENYLIST`.
- `pnpm build` = `node scripts/check-claims.ts && astro build && node scripts/render-posters.ts && node scripts/resume-pdf.ts && node scripts/check-claims.ts --dist`. As built (M1): `render-posters.ts` does not exist yet, so the step is absent until the Stage milestone.
- `vercel.json` sets `"git": { "deploymentEnabled": false }` so Vercel never deploys a commit that skipped these gates.
- Concurrency group per branch with `cancel-in-progress: true`.

### 22.3 Domains

| Domain | Points to |
|---|---|
| `danielminton.com` | production |
| `www.danielminton.com` | 308 redirect to apex |
| PR previews | Vercel preview URLs |

---

## 23. Commands

| Command | Does |
|---|---|
| `pnpm dev` | Astro dev server with the Stage and `?debug` panel |
| `pnpm build` | Claim check, site build, posters, resume PDF, claim check of `dist/` |
| `pnpm preview` | Serve `dist/` |
| `pnpm check` | `check:claims --offline`, `astro check`, `biome check .`, `vitest run` |
| `pnpm check:claims` | Claim check with network (R2) |
| `pnpm test:e2e` | Playwright suite against `pnpm preview` (port 4322, never a running dev server) |
| `pnpm lhci` | Lighthouse CI against `pnpm preview` |
| `pnpm resume:pdf` | Rebuild only the PDF from an existing `dist/` |
| `pnpm posters` | Rebuild only the posters from an existing `dist/` |
| `pnpm export:linkedin` | Write `out/linkedin.md` |

As built (M1): `pnpm lhci` and `pnpm posters` are not defined yet. They land with the Lighthouse and poster work (M2, M3); `@lhci/cli` is not installed until then. `pnpm preview` runs `astro preview --ignore-lock`, because Astro 7 sends preview to the background when it detects a coding agent, and Playwright's `webServer` runs the same command.

---

## 24. Local setup

```bash
# prerequisites: Node 26 LTS, corepack enabled
corepack enable
git clone https://github.com/DanielMinton/<repo>.git
cd <repo>
pnpm install
pnpm exec playwright install chromium
cp .env.example .env.local        # set CONTENT_DENYLIST and PUBLIC_FEATURE_OPOSSUM
pnpm dev
```

`.env.example`:

```
CONTENT_DENYLIST=
PUBLIC_FEATURE_OPOSSUM=false
```

`tsconfig.json` extends `astro/tsconfigs/strictest` and sets `"erasableSyntaxOnly": true` so Node can run the `scripts/*.ts` files directly.

WebStorm: enable the Astro plugin, set the Node interpreter to the `.nvmrc` version, set Biome as the formatter and linter, and mark `dist/`, `out/` and `public/posters/` as excluded.

---

## 25. Milestones

Each milestone ends deployable. Order is fixed: the resume ships before the scene.

| # | Milestone | Definition of done |
|---|---|---|
| M0 | Recovery and cutover | Deleted GitHub repos checked for restore (Settings, Repositories, Deleted repositories; 90-day window). v2 copy archived in `docs/archive/v2-copy.md`. Legacy site replaced by a holding page |
| M1 | Content and resume | `career.yaml` complete with evidence. Claim check passing with no `TODO` in public fields. `/resume` and the one-page PDF live. LinkedIn export generated |
| M2 | Site shell | Home page with all five chapters as HTML, tokens, fonts, posters as static placeholders (tier 0 for everyone). Lighthouse budgets passing. Recruiter-ready |
| M3 | Stage | GPGPU particles, five targets, tiers, governor, disposal tests, generated posters replacing placeholders |
| M4 | Case studies and metadata | MDX case studies for every `caseStudy: true` project, OG images, JSON-LD, `resume.json`, `llms.txt`, sitemap |
| M5 | Hardening | Device matrix pass, axe clean, VoiceOver pass, CSP clean. Optional Awwwards submission |

---

## 26. Working with Claude

### Split of responsibilities

| Where | Owns |
|---|---|
| Claude Project | Positioning, copy, `career.yaml` content, case study drafts, decision reasoning, interview prep. Holds private context that never enters the repo |
| Claude Code in WebStorm | Everything in the repo: implementation, tests, CI, refactors. Reads `CLAUDE.md` and this README |

### Loop

1. Decide in the Claude Project. Write the outcome as an ADR or a `career.yaml` change.
2. Paste the ADR or diff into a Claude Code session with the README section number it touches.
3. Claude Code implements, runs `pnpm check` and the relevant tests, and updates this README in the same change if architecture moved.
4. PR, CI gates, preview URL, merge.

### ADR template (`docs/decisions/ADR-NNNN-title.md`)

```md
# ADR-NNNN: Title

Status: PROPOSED | LOCKED | SUPERSEDED by ADR-XXXX
Date: YYYY-MM-DD
Decision ID: D-NN

## Context
## Decision
## Consequences
## Alternatives rejected
```

---

## 27. Open decisions

| ID | Question | Default until answered | Blocks |
|---|---|---|---|
| D-08 | Confirm accent `#FF2D20` | `#FF2D20` | nothing |
| D-09 | Confirm Geist replacing Bebas Neue | Geist | M2 visual sign-off |
| D-16 | Are EvidenceLock and RouteGlass built, partly built, or concepts? | concept, `visibility: private` | Chapter 02 and 04 content, M4 case studies |
| (new) | Analytics or none | none | nothing |

---

## 28. References

Awwwards 3D collection, 3D Site of the Day winners reviewed 2026-12-04. Word counts and libraries measured on the live home pages.

| Site | Award | Words on home | Stack observed | Take | Leave |
|---|---|---|---|---|---|
| [temrysh.com](https://temrysh.com/) (Artem Gavrysh, product engineer) | scored 8.20 | 258 | Vite, one canvas | One persistent particle scene that changes state per chapter; small mono labels; client line in mono | His chapter names and story arc |
| [carterogunsola.com](https://carterogunsola.com/) | SOTD + Developer, 7.51 | 37 | Astro, three.js r185, Lenis | Same stack as this build; extreme restraint | Loading counter |
| [guillaumecolombel.fr](https://guillaumecolombel.fr/) | SOTD + Developer, 7.56 | 57 | three.js r185, GSAP, WebGPU | Line work, quiet layout | WebGPU without fallback |
| [drone.riotters.com](https://drone.riotters.com/) | SOTD + Developer, 7.68 | 443 | Next.js, R3F, OGL, three.js r187 | Point-cloud look for chapter 02 | Word count, section sprawl |
| [arcmarumo.com](https://www.arcmarumo.com/) | SOTD + Developer, 7.26 | 52 | three.js r185 | CRT and terminal texture | CRT loading screen |

Every 3D Site of the Day found in the 12 most recent collection pages also carried the Developer award.

Earlier references kept from the v2 plan: Active Theory (activetheory.net), Resn (resn.co.nz), atlab.io.

---

## Appendix A: CLAUDE.md

Place this at the repo root as `CLAUDE.md`. Claude Code reads it at the start of every session.

```md
# CLAUDE.md

Read README.md before changing architecture. README section numbers are the shared vocabulary.

## Stack
Astro 7 static, three.js 0.187 WebGLRenderer + GPUComputationRenderer, GSAP 3.15 (ScrollTrigger, SplitText),
Lenis 1.3, Zod 4, Playwright 1.65, Vitest 5, Biome 2, TypeScript 6, Node 26 LTS, pnpm 12.
No React, no Tailwind, no Next.js, no R3F. Do not add dependencies without asking.

## Commands
pnpm dev | pnpm check | pnpm build | pnpm test:e2e | pnpm lhci | pnpm resume:pdf | pnpm export:linkedin
Run pnpm check before saying a change is done. Run pnpm test:e2e for anything touching pages, resume or Stage.

## Hard rules
1. Facts come only from content/career.yaml through src/lib/career/select.ts. Never hardcode a role, date, metric or project name in a component.
2. Never invent content. If copy is missing, leave TODO and say so. The claim check fails on TODO in public fields, which is intended.
3. No em dashes (U+2014) anywhere: code comments, copy, commit messages.
4. The DOM never depends on the Stage. The Stage never reads layout or writes DOM.
5. One requestAnimationFrame loop: the GSAP ticker. Never call requestAnimationFrame elsewhere.
6. Lenis is created before any ScrollTrigger. lenis.on("scroll", ScrollTrigger.update). gsap.ticker.lagSmoothing(0).
7. Every GPU object created must be disposed in Stage.dispose(). Add it to the disposal test.
8. Shaders compile with renderer.compileAsync before the canvas fades in.
9. Float render targets: check EXT_color_buffer_float, fall back to HalfFloatType, else tier 0. Positions stay within radius 8.
10. Nothing from src/stage/opossum/ is imported outside src/stage/targets/still-here.ts.
11. Debug tools load only in DEV or with ?debug. They must not appear in dist/.
12. No inline scripts (CSP script-src 'self').
13. Respect prefers-reduced-motion everywhere: no Lenis, no SplitText, no Stage.
14. Performance budgets in README section 18 are hard limits. If a change breaks one, stop and report.
15. Content is never hidden by CSS while waiting for JavaScript. No opacity: 0 on text in the initial HTML.
16. The repo is public. Never write names of attestors, employers' clients, internal systems, compensation
    or job-search notes into any file. visibility: private hides from output, it does not make anything secret.
17. Three JS chunks only: boot, motion, stage (README section 13). Do not move GSAP or three.js into boot.

## Pitfalls already known
- iOS Safari: no float render targets on some devices. Use the extension check, never assume.
- GSAP + Lenis: wrong init order causes ScrollTrigger drift. Follow rule 6 exactly.
- ClientRouter: kill all ScrollTriggers and destroy Lenis before swap; rebuild on astro:page-load.
- Canvas persistence: transition:persist="stage" on the canvas. Dispose the Stage when navigating to /resume.
- Shader compile stutter: compileAsync, then render one frame before showing the canvas.
- Tab return: clamp simulation delta to 1/30 s.

## Done means
Code + tests + README updated in the same change if architecture moved + pnpm check green.
```

---

## Appendix B: Legacy versions

| Version | Where | Status |
|---|---|---|
| v1 | danielminton.com (Next.js) | Retired. Replaced by a holding page in M0. Content not carried forward |
| v2 | portfolio-v2 on Vercel (React 18, Vite 5, GSAP, Three.js, Tailwind 4) | Retired after v3 launch. Copy archived in `docs/archive/v2-copy.md` and reused where claims have evidence |
