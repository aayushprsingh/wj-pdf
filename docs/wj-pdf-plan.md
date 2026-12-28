# wj-pdf: a PDF viewer component built on signals

Status: draft, not reviewed. The name `wj-pdf` is a working name.

## Problem

An Angular app that shows a PDF inside its own page has these options today:

- An iframe, or the browser's own viewer: the app cannot style it, follow its page or react to it.
- `ng2-pdf-viewer`: an Angular component around Mozilla's `PDFViewer` class. That class owns the DOM and
  the state, and the component copies values in and out.
- `ngx-extended-pdf-viewer`: a whole application with toolbar and editor, about 58 MB unpacked.

We want a component to embed, whose state is signals and whose DOM is ours. pdf.js only parses and draws.

## Goals

- `<wj-pdf-viewer [src] [(page)] [(zoom)]>` in a zoneless Angular app, with no iframe.
- Only the pages near the visible ones are in the DOM, whatever the length of the document.
- Selectable text, links, search, outline, thumbnails, rotation, passwords.
- The same engine under a React and a Vue component.

## Non-goals

- No built-in toolbar: the app builds it from the component's signals. The docs show one.
- No editing, annotation authoring or digital signatures.
- No use of `pdfjs-dist/web/pdf_viewer.mjs`.
- Fillable forms and printing are not in 1.0 (see Open decisions).

## Evidence

Measured on a throwaway spike (`docs/analysis/spike/`) in headless Chromium, with pages of 1000×900. Medians of 5 runs.
"Heavy" is 40 pages with 40,000 curves each; "big" is 500 pages of mixed sizes, 10.8 MB.

| Measure | Spike, render worker | Spike, main thread | ng2-pdf-viewer 11.1.0 |
| :-- | --: | --: | --: |
| Angular app, estimated transfer | 153 kB | 153 kB | 199 kB |
| big: first drawing visible | 242 ms | 285 ms | 289 ms |
| big: frame time while scrolling, p95 | 18 ms | 18 ms | 24 ms |
| heavy: first drawing visible | 696 ms | 324 ms | 670 ms |
| heavy: frame time while scrolling, p95 | 20 ms | 76 ms | 75 ms |
| heavy: sum of tasks over 50 ms while scrolling | 0 ms | **4259 ms** | 168 ms |

"First drawing visible" is the first ink on the canvas, not the finished page. In a separate run the spike finished the
first heavy page after about 1.1 s with the render worker. This was not measured for ng2-pdf-viewer. Times vary
between runs: the same first drawing took 909 ms in that run.

The pdf.js worker is a separate file of 379 kB gzip.

Also checked in the spike: internal links; place kept on zoom; search over 500 pages in about 1.1 s (first
version only, not in the shared engine); 20 document changes without growth of workers or JS heap; no
worker left after closing; no console errors under a strict Content Security Policy.

Two defects were found and fixed in the spike, and one is open:

1. Fixed: React lost its place after a zoom, because the reported page was briefly computed from new offsets and an old
   scroll position. The page now follows the anchor (D4). Angular, React and Vue pass the same checks.
2. Fixed: the first drawing of the heavy file took 1255 ms with the render worker. It takes 696 ms with one drawing at a
   time, the visible page first, and the canvas shown while it is drawn (D5).
3. **Open: without the render worker, heavy pages block the main thread while scrolling.** The sum was 192 ms before
   fix 2 and 4259 ms after it. Showing the canvas while it is drawn is not the cause: the sum is as high without it. The
   queue is the suspect, not verified. It matters where the render worker is not available (step 2). Step 5 must solve it.

Not tested: Firefox, Safari, touch, high-density screens, canvas and worker memory, screen readers, SSR,
slow networks, password, rotation, right-to-left text, selection across pages that leave the DOM.

## Architecture

- **D1. pdf.js is used through its core API only.** `getDocument`, page rendering and `TextLayer`. Links are
  our own anchors. The viewer, its CSS and its event bus are not used.
- **D2. One engine, thin components.** `core/` holds loading, layout, render queue, search and state, and
  imports no framework. A component only creates the scroller and the page hosts.
- **D3. Signals come from one file, `core/signals.ts`.** It re-exports Angular's. The React and Vue builds
  replace it with our own small implementation. This is D2 of wj-grid #796.
- **D4. The page is state, not a reading of the scroll position.** An anchor (page, part of the page) is the
  only truth. Scrolling writes it; zoom, resize and late page sizes restore the scroll position from it.
- **D5. One render queue per viewer.** One drawing at a time, nearest to the current page first. A page that
  leaves the window is cancelled and its canvas is set to width 0.
- **D6. Zoom is CSS first.** The old drawing is stretched at once, and pages are redrawn 150 ms after the
  scale stops changing.
- **D7. The app serves pdf.js's files.** `provideWjPdf({ assets: '/pdfjs/' })` says where. The docs give the
  `angular.json` entry that copies them. `pdfjs-dist` is a peer dependency, so worker and API versions match.
- **D8. Everything opened has a clean-up.** Loading returns a function that destroys the task and its worker.
- **D9. Own repository, one package per framework.** `@wojciechjablonski/pdf-angular`, then `pdf-react` and
  `pdf-vue`. Each package contains the shared source; no shared npm package. This is D5 of wj-grid #796.
- **D10. Angular 22.2 is the minimum**, as for wj-grid. `resource()` is stable from 22.0.

### Public API of 0.1

| Kind | Members |
| :-- | :-- |
| Inputs | `src: string \| URL \| Uint8Array \| null`, `password: string \| null`, `rotation: 0 \| 90 \| 180 \| 270` |
| Models | `page: number` (from 1), `zoom: number \| 'page-width' \| 'page-fit'` |
| Outputs | `loaded`, `failed`, `passwordRequired` (`'needed' \| 'wrong'`) |
| Readable signals | `status` (`'idle' \| 'loading' \| 'ready' \| 'failed'`), `pageCount`, `progress` (0 to 1, or `null` when the size is unknown) |

A `Uint8Array` is copied before it reaches pdf.js, which takes ownership of what it is given.

## Alternatives considered

| Alternative | Why not |
| :-- | :-- |
| Use or extend ng2-pdf-viewer | It already has signal inputs, but the state stays in Mozilla's `PDFViewer`. Virtual scroll and queue could not be shared with React and Vue as signals. |
| Wrap `pdf_viewer.mjs` ourselves | Less code, but the same two sources of truth, 169 kB of CSS and up to 52 kB more gzip. |
| PDFium in WebAssembly, as EmbedPDF does | Not evaluated. It would replace the pdf.js core that was asked for. |
| Put it in the wj-grid repository | wj-grid allows no dependency but Angular and `tslib`. |
| Angular only, no shared engine | Simpler at first. The spike shows the shared engine costs one signals file and one `watch` function. |

## Risks

| Risk | Mitigation |
| :-- | :-- |
| Safari and mobile: canvas memory limits, no or partial OffscreenCanvas | Step 2 tests them before the engine is written. Canvas area is capped, and the render worker falls back to the main thread. |
| The render worker of pdf.js is new | It is an option. Tests run with it on and off. |
| A pdf.js release changes the core API | Peer range limited to one major. CI runs the contract tests against the newest release each week. |
| Hostile PDFs | Link URLs are limited to `http`, `https`, `mailto` and `tel`. PDF scripting is never enabled. CSP is tested. |
| Text selection breaks when a page leaves the DOM | Pages that hold part of the selection stay mounted. |
| Maintenance of three packages | React and Vue start only after Angular 0.2, and must pass the same contract tests. |

## Open decisions

The plan assumes the value in the second column until the owner decides otherwise.

| Decision | Assumed |
| :-- | :-- |
| Name | repository `wj-pdf`, packages `@wojciechjablonski/pdf-*`, selector `wj-pdf-viewer` |
| Repository | a new one, next to wj-grid |
| Fillable forms | after 1.0; they need pdf.js's `AnnotationLayer` |
| Printing | after 1.0; it needs every page drawn at print resolution |

## Detailed Implementation Plan

Each step is one GitHub issue, one branch and one pull request. Step numbers are replaced by issue numbers
once the issues exist. Every step ends with lint, format check, unit tests and contract tests green.

"Contract tests" are Playwright tests in `e2e/contract/` that know only the DOM and the public API, so that the
same files run against Angular, React and Vue.

Layout of the repository:

```text
projects/wj-pdf/src/core/      engine, no framework
projects/wj-pdf/src/ng/        Angular component
projects/wj-pdf-docs/          documentation and live examples
packages/react/  packages/vue/ components of milestone M4
e2e/contract/  e2e/bench/  e2e/fixtures/
```

### Order

| Milestone | Steps | Result |
| :-- | :-- | :-- |
| M0 Foundations | 1, 2 | repository, CI, and a yes or no on Safari and mobile |
| M1 Angular 0.1 | 3 to 10 | first release: read, scroll, zoom, select, follow links |
| M2 Angular 0.2 | 11 to 14 | search, outline, thumbnails, accessibility |
| M3 Angular 1.0 | 15, 16 | SSR, stable API |
| M4 React and Vue | 17 to 19 | the two other packages |

After step 3, steps 4 and 5 can go in parallel. After step 8, steps 9 and 10 can. Steps 11, 12 and 13 can go
in parallel. M4 needs M2, not M3.

### Step 1: Create the workspace and CI

- **Depends on:** the name and repository decisions.
- **Files:** `package.json`, `angular.json`, `tsconfig.json`, `eslint.config.js`, `CLAUDE.md`, `.github/workflows/ci.yml`,
  `projects/wj-pdf/**`, `e2e/fixtures/make-pdf.mjs`, `playwright.config.ts`.
- **Do:** Angular library with ng-packagr, Vitest and Playwright. Copy the conventions of wj-grid (Conventional
  Commits, release-please, API report). ESLint forbids `@angular/*` in `core/`, except in `core/signals.ts`. The
  fixtures are generated: 500 mixed pages, 40 heavy pages, one encrypted, one rotated, one with an outline.
- **Test:** an empty component renders in a test app built from the packed library.
- **Done when:** CI is green, and an Angular import added to a core file fails the lint.

### Step 2: Try Safari, Firefox and mobile

- **Depends on:** 1.
- **Files:** `e2e/bench/**`, `docs/analysis/browsers.md`. Uses the engine in `docs/analysis/spike/`, not library code.
- **Do:** run the spike in Playwright's Firefox and WebKit, on one real iPhone and one real Android phone. Measure
  first page, frame time, main-thread blocking and peak canvas area, with the render worker on and off.
- **Done when:** `browsers.md` gives the numbers, the cap on canvas area, the default for the render worker per
  browser, and a go or no-go. **On a no-go, stop and revise this plan.**

### Step 3: Signals, layout and anchor

- **Depends on:** 2.
- **Files:** `core/signals.ts`, `core/layout.ts`, `core/place.ts`, and their specs.
- **Do:** page offsets from sizes, scale and rotation; page at a position by binary search; visible range with one
  page of margin; the anchor of D4 with `scrolled(top)`, `goTo(page)` and `restore()`.
- **Test:** 0 and 1 page; mixed sizes; zoom from page 41 keeps page and part; a page size that arrives late above the
  current page does not move it; the last page is reached at the end of the scroll.
- **Done when:** the reported page never changes because of a zoom or a resize.

### Step 4: Load documents

- **Depends on:** 3.
- **Files:** `core/loader.ts`, `core/config.ts`, and their specs.
- **Do:** `src` of every type in the API; progress; password asked and wrong password; clean-up of D8; a load that
  is replaced before it ends reports nothing.
- **Test:** URL, bytes (the caller's array is still usable afterwards), 404, damaged file, right and wrong password,
  change of `src` while loading.
- **Done when:** 20 changes of document leave no worker beyond those of the open one.

### Step 5: Render queue

- **Depends on:** 3.
- **Files:** `core/render-queue.ts`, `core/page-canvas.ts`, and their specs.
- **Do:** D5 and D6. The first drawing of a page is shown while it grows; a redraw replaces the old canvas only when
  finished. The canvas is limited to the area found in step 2.
- **Test:** order by distance from the current page; cancel while waiting and while drawing; one failed page does
  not stop the queue; canvas released when the page leaves.
- **Done when:** in the bench, on the heavy file, the first drawing is visible within 1.2 times ng2-pdf-viewer's time with
  the render worker on, and with it off the tasks over 50 ms while scrolling sum to no more than ng2-pdf-viewer's.

### Step 6: Angular component

- **Depends on:** 4, 5.
- **Files:** `ng/viewer.ts`, `ng/provide.ts`, `ng/viewer.css`, `public-api.ts`, `e2e/contract/viewer.spec.ts`.
- **Do:** the API of 0.1 without `rotation`. `page` and `zoom` written by the component are not taken as new
  requests when they come back. A `page` out of range is clamped.
- **Test (contract):** two-way `page` and `zoom`; jump to 400; zoom keeps the place; at most the visible pages plus two
  in the DOM; no iframe; no worker after destroy.
- **Done when:** the contract tests pass zoneless, in the three browser engines.

### Step 7: Text layer and selection

- **Depends on:** 6.
- **Files:** `core/text-layer.ts`, `ng/viewer.css`, `e2e/contract/text.spec.ts`.
- **Do:** pdf.js `TextLayer` over the canvas, scaled by CSS. Pages holding part of the selection stay mounted.
- **Test:** text copied from the real document equals the expected text; a selection from page 2 to page 6 survives scrolling.
- **Done when:** the text boxes cover the glyphs at zoom 0.5, 1 and 3.

### Step 8: Links

- **Depends on:** 6.
- **Files:** `core/links.ts`, its spec, `e2e/contract/links.spec.ts`.
- **Do:** real `<a>` elements. Internal links go to page and position. External ones open in a new tab with
  `rel="noopener noreferrer"`, only for the schemes listed in Risks.
- **Test:** named and explicit destinations; a `javascript:` link is not rendered; keyboard focus and Enter.
- **Done when:** the contract tests pass and `ecc:security-reviewer` has no open finding.

### Step 9: Rotation and page fit

- **Depends on:** 7, 8.
- **Files:** `core/layout.ts`, `core/page-canvas.ts`, `core/text-layer.ts`, `core/links.ts`, `ng/viewer.ts`, contract tests.
- **Do:** `rotation` added to the page's own rotation, and `zoom="page-fit"`.
- **Test:** text and links line up at the four rotations, also on a page rotated in the file.
- **Done when:** a rotation keeps the current page.

### Step 10: Documentation site and release 0.1

- **Depends on:** 7, 8; includes 9 if merged.
- **Files:** `projects/wj-pdf-docs/**`, `README.md`, `docs/releasing.md`, `e2e/bench/**`.
- **Do:** install page with the assets entry and the CSP; live examples (basic, own toolbar, password, bytes from an
  API); bench in CI with budgets.
- **Done when:** a new Angular app following only the install page shows a PDF. Publishing on npm needs the owner's go.

### Step 11: Search

- **Depends on:** 10.
- **Files:** `core/search.ts`, `ng/search.ts`, specs, `e2e/contract/search.spec.ts`.
- **Do:** `viewer.search` with `query`, `matchCase`, `wholeWord`, `hits`, `current`, `next()`, `previous()`. Text is read
  page by page and kept; hits are painted with the CSS Custom Highlight API, and with elements where it is missing.
- **Test:** hits across lines and hyphens; accents; a new query cancels the old one; next wraps around.
- **Done when:** 500 pages take less than 2 s and no task blocks the main thread over 50 ms.

### Step 12: Outline

- **Depends on:** 10.
- **Files:** `core/outline.ts`, `ng/outline.ts`, specs, contract tests.
- **Do:** `<wj-pdf-outline [viewer]>` as an ARIA tree. The entry of the current page is marked.
- **Test:** nested entries, entry without destination, document without outline, arrow keys.
- **Done when:** the contract tests pass.

### Step 13: Thumbnails

- **Depends on:** 10.
- **Files:** `core/thumbnails.ts`, `ng/thumbnails.ts`, specs, contract tests.
- **Do:** `<wj-pdf-thumbnails [viewer]>`, a virtual list. Its drawings use the viewer's queue, after all its pages.
- **Test:** 500 pages; the current page is marked and scrolled into view; pages of the viewer are drawn first.
- **Done when:** the first page in the bench is not slower than without thumbnails.

### Step 14: Accessibility and release 0.2

- **Depends on:** 11, 12, 13.
- **Files:** `core/struct-tree.ts`, `core/i18n.ts`, `ng/**`, `docs/accessibility.md`.
- **Do:** page landmarks and labels; keyboard scrolling; the structure tree of tagged PDFs; texts that the app can translate.
- **Test:** axe without violations; keyboard only through document, links and outline.
- **Done when:** NVDA and VoiceOver were tried by hand and `accessibility.md` says what they read.

### Step 15: SSR and right-to-left

- **Depends on:** 14.
- **Files:** `ng/viewer.ts`, `core/config.ts`, `e2e/ssr/**`, contract tests.
- **Do:** pdf.js is imported only in the browser. The server renders the empty frame. Right-to-left pages and text.
- **Done when:** an SSR app builds, renders and hydrates without warnings.

### Step 16: Stable API and release 1.0

- **Depends on:** 15.
- **Files:** `public-api.ts`, the API report, `docs/stability.md`, the documentation.
- **Do:** review every public name; say what is stable; state the supported range of pdf.js and browsers.
- **Done when:** `egm:egm-synthesizer` and `ecc:typescript-reviewer` have no open blocker. Publishing needs the owner's go.

### Step 17: Build the engine without Angular

- **Depends on:** 14.
- **Files:** `core/signals.own.ts`, `packages/build.mjs`, `e2e/contract/**`.
- **Do:** our own signals in place of Angular's (D3); contract tests take the framework as a parameter.
- **Test:** the core specs run against both signal files.
- **Done when:** the bundle contains no `@angular`.

### Step 18: React package

- **Depends on:** 17.
- **Files:** `packages/react/**`, documentation pages.
- **Do:** `<PdfViewer src page onPageChange zoom onZoomChange>`, controlled and uncontrolled, React 19.
- **Test:** all contract tests, also in StrictMode; a controlled `page` with a late parent update does not move the view.
- **Done when:** the contract tests pass. Publishing needs the owner's go.

### Step 19: Vue package

- **Depends on:** 17.
- **Files:** `packages/vue/**`, documentation pages.
- **Do:** `<PdfViewer :src v-model:page v-model:zoom>`, Vue 3.5.
- **Test:** all contract tests.
- **Done when:** the contract tests pass. Publishing needs the owner's go.

## How to use this plan

- **egm:** `/egm:egm-review` on this file. The line of "Detailed Implementation Plan" is the split it looks for.
- **ecc:** `plan-orchestrate` on this file gives one command per step. Steps 1 and 17 may be reported as
  blocked, because they read as build work: run them with `/ecc:orch-add-feature`.
- **GitHub:** one milestone for each of M0 to M4, one issue per step. "Do" becomes *Scope*.
