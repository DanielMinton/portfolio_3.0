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
