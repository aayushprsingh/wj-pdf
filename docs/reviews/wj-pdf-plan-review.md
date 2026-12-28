# Goldfish Review Report

**Target:** `docs/wj-pdf-plan.md` (lines 1-332; feature range 1-130, detailed range 131-332)

**Result:** 3 Blockers, 28 Majors, 17 Nits. Revise the plan before creating the issues.

Every goal has a step, the milestones are in a sound order, and most of the architecture matches the prototype. Three
things stand in the way: a conclusion in Evidence that its test cannot support, a step 5 that cannot be accepted by its
own criterion, and an engine that no step builds.

## Reviewer Status

| Reviewer | Range | Status |
| --- | --- | --- |
| `egm-zoom-out` | whole file | completed |
| `egm-design` | 1-130 | completed |
| `egm-structural` | 1-130 | completed |
| `egm-implementation-readiness` | 131-332 | completed |
| `egm-codebase-details` | 131-332, and Evidence | completed |
| `egm-comprehension` | whole file, no context, no standard | completed |

One instance of each reviewer ran. Nobody ran the prototype or the benchmarks.

How to read the findings:

- Where reviewers gave different severities, the finding says so and the synthesizer chose one.
- "Checked by the synthesizer" means that the point was looked up again in the source files.
- `spike/` is `docs/analysis/spike/`. `scratch/` is the working copy of the spike, with `node_modules`, in the session's
  temporary folder: `docs/analysis/spike/`, a copy of it.

## Short answers to the questions asked

| Question | Answer |
| --- | --- |
| Are the dependencies right? | Not all. Step 10 must depend on 9 (M5). The gate of step 5 needs 4 and 6 (B2). Step 2 need not wait for step 1 (M4). |
| Are the parallel steps right? | Mostly, but the "Files" lists hide shared files, above all for steps 11, 12 and 13 (M17). Steps 7 and 8 can also be parallel, and the plan does not say so (N7). |
| Is any "Done when" not measurable? | Yes: steps 2, 5, 7, 13 and 14. Others can be measured but do not cover their "Do" (M23). |
| Is any goal without a step? | No. But some steps have no goal (M24), and some promises in Risks have no step (M13). |
| Do the claims in Evidence match the scripts? | The setup does. Four claims do not (B1, M1, M2, N1), and "strict" CSP is too strong (M13). |
| Does the plan contradict the prototype? | Yes: the place of the stylesheet (M16). The prototype also fails rules the plan sets: last page (M9), first `page` (M8), position of links (M10). |

## Prioritized Findings (Blockers -> Major -> Nits)

### Blockers

#### B1. The test behind the open defect proves nothing - Severity: Blocker

* **Reviewer Lens:** `egm-codebase-details`; `egm-design` and `egm-zoom-out` question the same comparison (Major)
* **Affected Scope:** Evidence, lines 60-62; Step 5
* **Quote:** "Showing the canvas while it is drawn is not the cause: the sum is as high without it. The queue is the suspect, not verified."
* **Discrepancy Description:** `measure3.mjs` switches only pdf.js's `partialFrames`. The types of pdf.js 6.5.438 say that
  this option "Only has an effect when the page is rendered in a renderer worker". The defect is about drawing *without*
  that worker, so both cases ran the same program. The canvas is attached before drawing in both (`engine.ts:91`). Fix 2
  brought in the queue and the early canvas together, so neither is ruled out. pdf.js already draws in slices of 15 ms,
  so the queue is not an obvious cause. Checked by the synthesizer in `api.d.ts:488-493`, `scratch/variant.mjs` and
  `scratch/patch.mjs`. The real cause is **unverified**.
* **Rationale & Recommendation:** Withdraw the sentence and name both suspects. Before step 5, test the four combinations
  without the render worker: queue on or off, canvas attached at the start or only when finished. Until then, mark D5 as
  provisional for drawing on the main thread. If every target browser turns out to have the render worker, consider
  dropping the second mode and its gate.

#### B2. Step 5 cannot meet its own "Done when" - Severity: Blocker

* **Reviewer Lens:** `egm-implementation-readiness`, `egm-codebase-details`; `egm-zoom-out`, `egm-comprehension` (Major)
* **Affected Scope:** Step 5, lines 202-211; Order, line 159
* **Quote:** "in the bench, on the heavy file, the first drawing is visible within 1.2 times ng2-pdf-viewer's time"
* **Discrepancy Description:**
  * Step 5 depends only on 3, so it has no loader (step 4) and no component (step 6) to run in a bench.
  * The bench of step 2 uses the spike, "not library code". No step moves it to the library, and no step lists the
    comparison page for ng2-pdf-viewer.
  * "Do" prescribes D5, the queue the plan itself suspects, and never mentions finding the cause. Line 62 says
    "Step 5 must solve it".
  * The limit is 1.2 x 670 = 804 ms. The plan reports 696 ms and 909 ms for the same drawing, so the same code can pass
    or fail.
* **Rationale & Recommendation:** Keep in step 5 what its specs can prove: order, one drawing at a time, cancelling,
  release of the canvas. Move the speed gate to step 6 or to a step just after it, and list `e2e/bench/**` with both pages
  there. Write the protocol: runs alternated in one session, number of runs, medians, a tolerance above the measured
  spread. Gate on frame p95 too, and count finished and cancelled pages, because a sum of long tasks also rewards drawing
  less. Say what happens if the target is missed.

#### B3. No step builds the shared engine - Severity: Blocker

* **Reviewer Lens:** `egm-codebase-details`; `egm-zoom-out`, `egm-implementation-readiness`, `egm-structural` (Major)
* **Affected Scope:** D2, lines 71-72; Steps 3 to 6
* **Quote:** "A component only creates the scroller and the page hosts."
* **Discrepancy Description:** Steps 3 to 5 create separate parts, and step 6 lists only `ng/` files. In the prototype,
  `PdfEngine` joins the parts: state, scale, visible range, scroll and resize listeners, late page sizes, `load`, `paint`,
  `goTo`, `keepPlace`. As written, this ends up in `ng/viewer.ts` and has to be taken out again at step 17. The `Watch`
  function, through which the engine reacts to changes (`engine.ts:7`), appears only under Alternatives, line 107.
* **Rationale & Recommendation:** Add `core/engine.ts` and `core/watch.ts`, with their specs, to a step before 6. Describe
  in Architecture what the engine offers a component, what each framework must supply, and when `watch` and the call after
  each render (`keepPlace`) run.

### Majors: evidence and the browser trial

#### M1. ng2-pdf-viewer drew on the main thread, and the table does not say so - Severity: Major

* **Reviewer Lens:** `egm-design`, `egm-zoom-out`; asked for by `egm-structural`
* **Affected Scope:** Evidence, lines 35-42
* **Quote:** "| Measure | Spike, render worker | Spike, main thread | ng2-pdf-viewer 11.1.0 |"
* **Discrepancy Description:** `main-ng2.ts` and ng2-pdf-viewer 11.1.0 set only `workerSrc`. pdf.js draws in a worker only
  when `rendererSrc` or a renderer port is set (`pdf.mjs:15527`). Checked by the synthesizer in the code, not observed in
  a run. So the 20 against 75 ms is mostly worker against main thread, not design against design. Like for like, the frame
  time is equal (76 against 75 ms) and the long tasks are far worse (4259 against 168 ms).
* **Rationale & Recommendation:** Label the column "main thread". Measure ng2-pdf-viewer with `rendererSrc` set too, or say
  that it was not tried. Say which gains come from pdf.js and which from this design.

#### M2. "Before" and "after" are different measures - Severity: Major

* **Reviewer Lens:** `egm-codebase-details`, `egm-design`, `egm-structural`, `egm-zoom-out`, `egm-comprehension`
* **Affected Scope:** Evidence, lines 44-46 and 58-61; also "first page" in steps 2 and 13
* **Quote:** "the first drawing of the heavy file took 1255 ms with the render worker. It takes 696 ms"
* **Discrepancy Description:**
  * The old engine attached the canvas only when finished (`first/engine-v1.ts:80`), so 1255 ms is a finished page and
    696 ms is the first ink. The comparable figure today is the "about 1.1 s" of line 45.
  * Scrolling starts at the first ink, so 192 and 4259 ms cover different phases. Both fixes were also applied together.
  * "While scrolling" includes 1.5 s after the last scroll step (`measure2.mjs:11`).
  * `measure3.mjs` cannot be repeated from the repository: what sets `window.fullAt` is only in `scratch/variant.mjs`.
  * The timings are of the Angular version only.
* **Rationale & Recommendation:** Write "improved", define "first ink" and "finished page" once, and use those names in
  every step. Measure both engines again from the same starting point. Save `variant.mjs`, `patch.mjs` and the raw output
  in `spike/` before the temporary folder is cleaned.

#### M3. The go or no-go of step 2 has no criterion - Severity: Major

* **Reviewer Lens:** `egm-zoom-out`, `egm-design`, `egm-structural`, `egm-implementation-readiness`, `egm-comprehension`
* **Affected Scope:** Step 2, lines 177-180; Risks, line 113
* **Quote:** "and a go or no-go. **On a no-go, stop and revise this plan.**"
* **Discrepancy Description:** No threshold, no list of browsers and nobody named to decide. The trial runs on the spike,
  which still has the open defect, and "falls back to the main thread" leads exactly there. A bad result could mean
  "Safari cannot do this" or "known defect".
* **Rationale & Recommendation:** Before step 2, write the target browsers with minimum versions, thresholds for first ink,
  frame p95, blocking and memory, and who decides. Do the test of B1 first, or say how step 2 discounts the defect. Add the
  defect to Risks.

#### M4. Step 2 cannot be run as described, and waits for work it does not need - Severity: Major

* **Reviewer Lens:** `egm-implementation-readiness`, `egm-codebase-details`, `egm-zoom-out`
* **Affected Scope:** Step 2, lines 172-180
* **Quote:** "run the spike in Playwright's Firefox and WebKit, on one real iPhone and one real Android phone"
* **Discrepancy Description:**
  * Blocking is measured with `longtask` entries. From the reviewers' knowledge (**unverified**), Firefox and WebKit do not
    support them, and would show 0.
  * The scripts start only Chromium, with Chromium flags. The spike in the repository lacks `public/`, and `measure2.mjs`
    opens `real.pdf`, which no script makes.
  * Playwright does not drive a real iPhone, and its WebKit is not Safari on iOS (from knowledge). How the phones load the
    page and report is not said.
  * Measuring the canvas area the spike uses does not find the limit of the browser.
  * The trial uses the spike, not library code, yet waits for step 1 and so for the name and repository decisions.
* **Rationale & Recommendation:** Run the trial first, without a dependency on step 1. Measure blocking by the longest gap
  between animation frames. Add a page that shows its own results for the phones, and one that grows a canvas until it
  fails. Say that the real iPhone decides for iOS.

### Majors: public API and behaviour

#### M5. The content of 0.1 contradicts itself - Severity: Major

* **Reviewer Lens:** all six (`egm-design`: Nit)
* **Affected Scope:** Public API of 0.1, lines 92-93; Steps 6, 9 and 10
* **Quote:** "**Depends on:** 7, 8; includes 9 if merged."
* **Discrepancy Description:** The API of 0.1 has `rotation` and `'page-fit'`, and M1 is "3 to 10", but step 10 may ship
  without step 9. Step 6 builds "the API of 0.1 without `rotation`", so with `page-fit`, which step 9 then adds.
* **Rationale & Recommendation:** Make step 10 depend on 9, or move both members to 0.2. In step 6 write "without `rotation`
  and `'page-fit'`", or move `page-fit` there.

#### M6. An app cannot build the promised toolbar, and `zoom` is not defined - Severity: Major

* **Reviewer Lens:** `egm-zoom-out`, `egm-design`, `egm-structural`, `egm-comprehension`; `egm-codebase-details`, `egm-implementation-readiness` in part
* **Affected Scope:** Non-goals, line 25; Public API, line 93; Steps 3 and 6
* **Quote:** "the app builds it from the component's signals"
* **Discrepancy Description:** With `zoom` at `'page-width'` no signal gives the real scale, so a "+" button has nothing to
  start from. Also missing: what 1 means (CSS pixels per PDF point, or 96/72 of that), the default, the limits, invalid
  values. `zoom` is two-way, but neither the plan nor the prototype says when the component writes it. Rules of the
  prototype that two steps could choose differently: `page-width` from page 1 only, all pages assumed as large as page 1
  until opened, a gap of 10 px, a margin of 24 px, a smallest scale of 0.1.
* **Rationale & Recommendation:** Add a readable `scale`. Define unit, default, limits and the page that `page-width` uses.
  Say when the component writes `zoom` (for example pinch or Ctrl and wheel), or make it an input. Keep or change each
  constant explicitly in step 3.

#### M7. The password and error flows are incomplete - Severity: Major

* **Reviewer Lens:** `egm-design`, `egm-implementation-readiness`, `egm-codebase-details`, `egm-structural`, `egm-comprehension`
* **Affected Scope:** Public API, lines 92-95; Steps 4, 6 and 10
* **Quote:** "`passwordRequired` (`'needed' \| 'wrong'`)"
* **Discrepancy Description:** Not said: the payloads of `loaded` and `failed`; the `status` while a password is awaited;
  whether a new `password` continues the load or starts again; what happens when the same wrong password is given twice,
  since the input does not change; whether the password stays for the next `src`; how the app learns that one page failed.
* **Rationale & Recommendation:** Add the payload types, a readable error, a status for waiting, and a small table of status
  and output for: password needed, password wrong, 404, damaged file, one failed page.

#### M8. `page` before loading and after a new `src` is not defined - Severity: Major

* **Reviewer Lens:** `egm-design`, `egm-implementation-readiness`, `egm-codebase-details`
* **Affected Scope:** Public API, line 93; Steps 6 and 18
* **Quote:** "A `page` out of range is clamped."
* **Discrepancy Description:** The prototype loses an initial `[(page)]="41"`: `goTo` returns while there are no sizes
  (`engine.ts:71`), loading sets page 1 (`engine.ts:63`), and an effect writes 1 back. The plan has no rule for this, nor
  for `page` after a new `src`. For React, wj-grid #796 D7 says that a given prop belongs to the app, while D4 here says
  that the anchor is the only truth.
* **Rationale & Recommendation:** Say that a page asked for before loading is kept, applied and then clamped; what a new
  `src` does; and who wins when a controlled `page` is not updated. Add contract tests for all three in step 6.

#### M9. "Current page" is not defined and fails at the end of the document - Severity: Major

* **Reviewer Lens:** `egm-zoom-out`, `egm-design`, `egm-implementation-readiness`, `egm-codebase-details`, `egm-comprehension`
* **Affected Scope:** D4, lines 75-76; Step 3, lines 186-190
* **Quote:** "the reported page never changes because of a zoom or a resize"
* **Discrepancy Description:** The prototype reports the page at the top edge. If the last page is shorter than the
  viewport, the browser limits the scroll position after `goTo(last)`, and the scroll event writes an earlier page back.
  Recalculated by the synthesizer for the heavy file in a 1000x900 window: page 40 starts below the largest scroll
  position, so page 39 is reported. Zooming out near the end changes the anchor in the same way. The check of the spike
  uses the big file, whose last page is taller than the window. Calculated, not reproduced in a browser.
* **Rationale & Recommendation:** Define the page at the largest scroll position. Say that scrolls caused by `goTo` and
  `restore` do not write the anchor. Define "part" as a fraction of the height, and decide on the horizontal position.
  Test a short last page, in the browser as well as in a spec.

#### M10. Links need a position that step 3 does not offer - Severity: Major

* **Reviewer Lens:** `egm-zoom-out`, `egm-implementation-readiness`, `egm-codebase-details`
* **Affected Scope:** Step 3, line 187; Steps 8, 11 and 12
* **Quote:** "Internal links go to page and position."
* **Discrepancy Description:** Step 3 has only `goTo(page)`, and step 8 does not list `core/place.ts`. The prototype drops
  the position, and its `goTo` does nothing when the target is the current page. Search hits and outline entries need the
  same, so three steps would solve it separately.
* **Rationale & Recommendation:** Define `goTo(page, position?)` in step 3. Put the resolving of destinations in one named
  file in step 8, and have step 12 use it. List the kinds of destination supported, and what an annotation without target does.

#### M11. Pages kept for a selection break the limit on the DOM - Severity: Major

* **Reviewer Lens:** `egm-design`, `egm-structural`, `egm-implementation-readiness`, `egm-codebase-details`, `egm-comprehension` (`egm-zoom-out`: Nit)
* **Affected Scope:** Goals, line 19; Risks, line 117; Steps 6 and 7
* **Quote:** "Pages that hold part of the selection stay mounted."
* **Discrepancy Description:** A selection from page 2 to 300 keeps 299 pages mounted, against the goal and against the test
  of step 6 ("at most the visible pages plus two"). If pages in the middle were never mounted, the copied text has holes.
  It is not said whether a kept page keeps its canvas. The visible range of the prototype is one unbroken range.
* **Rationale & Recommendation:** Keep only the text layer of such pages and release the canvas. Set a limit, and say what
  is copied beyond it. Name the exception in the goal and in the test. Add the engine or layout file to step 7.

### Majors: architecture

#### M12. The render worker option and its fallback belong to no step - Severity: Major

* **Reviewer Lens:** `egm-implementation-readiness`, `egm-codebase-details`, `egm-structural`, `egm-zoom-out`, `egm-design`
* **Affected Scope:** D7, line 81; Risks, lines 113-114; Step 4
* **Quote:** "It is an option. Tests run with it on and off."
* **Discrepancy Description:** No field of `provideWjPdf` turns it on or off, and `provideWjPdf` is missing from the API
  table. How the default per browser is chosen is open. pdf.js has two switches: `rendererSrc` for the whole page and
  `disableWorkerRendering` for one document.
* **Rationale & Recommendation:** Add a "Provider" row to the API table, with name, values, scope and default. Give option,
  detection and fallback to step 4 in `core/config.ts`. Run the contract tests in both modes from step 6.

#### M13. Promises in Risks that no step keeps - Severity: Major

* **Reviewer Lens:** `egm-zoom-out`, `egm-structural`, `egm-implementation-readiness`, `egm-codebase-details` (`egm-comprehension`: Nit)
* **Affected Scope:** Risks, lines 114-116; Evidence, line 52
* **Quote:** "CSP is tested."
* **Discrepancy Description:** Three promises have no step: the weekly run against the newest pdf.js, the tests with the
  render worker on and off, and the CSP test (step 10 only documents it). The policy tried in the spike allows
  `style-src 'unsafe-inline'` and `'wasm-unsafe-eval'` (`measure2.mjs:3`), so "strict" is too strong.
* **Rationale & Recommendation:** Send the CSP header and test both modes in step 6. Give the weekly job to step 10. Quote
  the policy in Evidence, and say whether apps without `'unsafe-inline'` are supported.

#### M14. D3 leaves out the conditions of the decision it cites - Severity: Major

* **Reviewer Lens:** `egm-zoom-out`, `egm-design`, `egm-implementation-readiness`, `egm-codebase-details` (`egm-structural`: Nit)
* **Affected Scope:** D3, lines 73-74; Step 17, lines 303-309
* **Quote:** "the bundle contains no `@angular`"
* **Discrepancy Description:** D2 of wj-grid #796 also requires `.d.ts` files without `@angular/`, a batch, and that each
  instance notifies only its own component. The plan mentions none of them. In the prototype every viewer is notified of
  every write, and `load` makes several writes in a row. Fixed defect 1 was a half-changed state of this kind. How the
  signals file is swapped in the build is not said either.
* **Rationale & Recommendation:** Add the three conditions to D3 and to the "Done when" of step 17, with the core specs
  green on both signal files. Decide in step 3 whether the core calls `batch()` from the start, since adding it later
  touches every file. Say that core specs do not use `TestBed`.

#### M15. When and which pdf.js is loaded is decided too late, or not at all - Severity: Major

* **Reviewer Lens:** `egm-codebase-details`, `egm-design`, `egm-zoom-out`, `egm-implementation-readiness`
* **Affected Scope:** D7, lines 81-82; Steps 2, 4 and 15
* **Quote:** "pdf.js is imported only in the browser."
* **Discrepancy Description:**
  * Import: the prototype imports pdf.js statically. If steps 4 to 8 do the same, step 15 has to rework the loader, the
    canvas and the text layer, and does not list the last two.
  * Build: the modern build calls `getOrInsertComputed` (checked by the synthesizer in `build/pdf.mjs`). `egm-codebase-details`
    found it without a polyfill there and with one in the legacy build. The choice changes the asset paths, the size and
    the browsers supported, and the plan does not mention it.
  * Version: the peer dependency fixes the API, not the copied worker, whose name has no hash. After an upgrade a cached old
    worker fails with "The API version ... does not match the Worker version" (`pdf.mjs:15638`).
* **Rationale & Recommendation:** Make step 4 the one place that imports pdf.js, on demand. Choose the build in step 2. Put
  the version of pdf.js in the asset path, and report a mismatch as its own error.

#### M16. The shared stylesheet is in the Angular folder - Severity: Major

* **Reviewer Lens:** `egm-implementation-readiness`, `egm-codebase-details` (`egm-zoom-out`: Nit)
* **Affected Scope:** Steps 6, 7 and 9
* **Quote:** "`ng/viewer.css`"
* **Discrepancy Description:** The prototype has `core/viewer.css`, imported by all three versions, and it styles elements
  that the core creates. For rotation, pdf.js only sets an attribute on the text layer; the transforms are in the viewer CSS
  that D1 excludes, and step 9 lists no CSS file.
* **Rationale & Recommendation:** Use `core/viewer.css` in steps 6, 7 and 9. Note that the Angular component needs
  `ViewEncapsulation.None`, as in the prototype.

#### M17. Parallel steps touch the same files, and the lists do not show it - Severity: Major

* **Reviewer Lens:** `egm-codebase-details`, `egm-implementation-readiness`
* **Affected Scope:** Order, lines 159-160; every "Files" list
* **Quote:** "Steps 11, 12 and 13 can go in parallel."
* **Discrepancy Description:** Files that both steps of a pair need, listed or not:

  | Pair | Shared files |
  | --- | --- |
  | 4, 5 | `core/config.ts` (render worker, canvas limit), and the engine of B3 |
  | 7, 8 | engine or `ng/viewer.ts`, stylesheet, fixtures |
  | 9, 10 | API pages and README |
  | 11, 12, 13 | `public-api.ts`, the API report, docs; fixtures for 11 and 12 |
  | 15, 17 (M3 and M4 overlap) | `e2e/contract/**`, listed by both; `ci.yml`, `package.json` |
  | 18, 19 | documentation pages, listed by both; `package.json`, `ci.yml`, `packages/build.mjs`, release configuration |

  Files missing from a single step:

  | Step | Missing |
  | --- | --- |
  | 1 | configuration of release-please, API Extractor and Prettier |
  | 7 | `ng/viewer.ts` or the engine |
  | 8 | stylesheet, `core/place.ts` |
  | 10 | `ci.yml`, `angular.json` |
  | 11 | `ng/viewer.ts`, stylesheet, `public-api.ts` |
  | 12 | `public-api.ts`, the shared destination file |
  | 13 | `core/render-queue.ts`, `public-api.ts` |
  | 14 | `public-api.ts`, release files |
  | 15 | the files that import pdf.js |
  | 17 | `ci.yml`, `package.json` |

* **Rationale & Recommendation:** Complete the lists. For 11 to 13, give a merge order and regenerate the API report on each
  rebase. For 15 and 17, merge one before the other starts.

#### M18. Search, outline and thumbnails have no architecture - Severity: Major

* **Reviewer Lens:** `egm-structural`; `egm-zoom-out` (Nit), `egm-codebase-details` and `egm-implementation-readiness` in part
* **Affected Scope:** Goals, line 20; D5; Steps 11 to 13
* **Quote:** "Its drawings use the viewer's queue, after all its pages."
* **Discrepancy Description:** These goals have no decision. Open: where the text is kept, how a hit on a page outside the DOM
  is shown, how a companion component reaches the viewer, the types of `viewer.search`. D5 orders by distance only. The
  queue of the prototype is keyed by page number, so a page and its thumbnail would replace each other.
* **Rationale & Recommendation:** Add one decision on search and one on companion components, and a short "Planned API of
  0.2". Give the queue a job key and a priority in step 5.

#### M19. Memory and high-density screens are not designed - Severity: Major

* **Reviewer Lens:** `egm-design`
* **Affected Scope:** D5, D6 and D8, lines 77-83
* **Quote:** "Everything opened has a clean-up."
* **Discrepancy Description:** Only canvases are released. The prototype never calls `cleanup()` on a page, and from the
  reviewer's knowledge (**unverified**) pdf.js then keeps the page's data until the document closes. The heap check changes
  documents; it does not scroll through a long one. The canvas of a cancelled redraw is not in the DOM, so the clean-up
  misses it. A move to a screen with another pixel ratio does not trigger a redraw. What the user sees when the limit on
  canvas area is reached is not said.
* **Rationale & Recommendation:** Add the clean-up of pages to D8, with a memory check that scrolls through the big file.
  Make the pixel ratio part of the drawing scale. Decide what happens above the limit: a blurred page, or only the visible
  part drawn sharply.

### Majors: tests, steps and release

#### M20. The pages the tests open, and the test environment, are not specified - Severity: Major

* **Reviewer Lens:** `egm-implementation-readiness`, `egm-codebase-details` (`egm-comprehension`: Nit)
* **Affected Scope:** lines 134-147; Step 1
* **Quote:** "an empty component renders in a test app built from the packed library"
* **Discrepancy Description:** The test app has no path. The contract tests must set `src`, `page` and `zoom` from outside in
  the same way for three frameworks; the spike did it with `window.app`, and the plan does not say how. Every step must end
  with contract tests green, but the first is written in step 6. Steps 4 and 5 need real workers and canvases, and "Vitest"
  does not say browser mode. The CI of wj-grid installs only Chromium, while step 6 needs three engines.
* **Rationale & Recommendation:** In step 1 add for example `e2e/hosts/angular/**` with a fixed interface, one small contract
  test, Vitest browser mode and the three engines in CI. Steps 18 and 19 add their own page. Copy both lint rules of
  wj-grid, since its configuration says that one alone misses an import in the middle of a file.

#### M21. Fixtures are missing, and one cannot be made with the tool of the spike - Severity: Major

* **Reviewer Lens:** `egm-implementation-readiness`, `egm-codebase-details` (`egm-zoom-out`: Nit)
* **Affected Scope:** Step 1, lines 168-169; Step 7, line 228
* **Quote:** "one encrypted, one rotated, one with an outline"
* **Discrepancy Description:** Later steps also need a damaged file (4), named and explicit destinations and a `javascript:`
  link (8), accents and hyphens (11), an entry without destination (12), a tagged file (14) and right-to-left text (15). The
  document API of `pdf-lib` offers no way to encrypt. "The real document" of step 7 is not in the repository and its licence
  is not stated.
* **Rationale & Recommendation:** Let each step list and add its own fixtures. Name a tool that encrypts. Choose a real
  document that may be committed.

#### M22. React and Vue must pass all contract tests with part of the API - Severity: Major

* **Reviewer Lens:** `egm-implementation-readiness`, `egm-codebase-details`, `egm-comprehension`
* **Affected Scope:** Steps 18 and 19
* **Quote:** "all contract tests, also in StrictMode"
* **Discrepancy Description:** By then the tests cover rotation, search, outline, thumbnails and accessibility. The
  components listed have only `src`, `page` and `zoom`: no other props or components, no way to read `status`, no way to set
  the assets path.
* **Rationale & Recommendation:** List the full API of each package, or name the contract files that apply to its first version.

#### M23. Several "Done when" are not measurable or do not cover the step - Severity: Major

* **Reviewer Lens:** `egm-implementation-readiness`; `egm-comprehension`, `egm-zoom-out`, `egm-codebase-details` in part
* **Affected Scope:** Steps 1, 4, 6, 7, 9, 10, 11, 13 and 14 (steps 2, 3, 5, 15, 17, 18 and 19 are in other findings)
* **Quote:** "the first page in the bench is not slower than without thumbnails"
* **Discrepancy Description:**

  | Step | Gap | Proposed gate |
  | --- | --- | --- |
  | 1 | leaves out the fixtures, the API report and the packed-library app | add them |
  | 4 | covers clean-up only | all listed tests pass, and the worker count |
  | 6 | no test of password, `status`, `progress` or `failed` | add them to the contract tests |
  | 7 | "cover the glyphs" has no limit; selection not covered | share of dark pixels inside the text boxes, as `measure.mjs:33` computes, and the selection test |
  | 9 | `page-fit` has no test | a contract test for it |
  | 10 | "budgets" without numbers; the examples are not covered | give the numbers; timings on shared CI machines may be too unstable |
  | 11 | machine and browser not named; only speed | say Chromium on CI, and add the contract tests |
  | 13 | "not slower" has no tolerance; list and marking not covered | for example a median within 10 %, and the contract tests |
  | 14 | any result of the screen readers passes; translation, axe and release 0.2 not covered | state what must be read, axe clean, release with the owner's go |

* **Rationale & Recommendation:** Use the last column, or an equivalent.

#### M24. Steps without a goal, and right-to-left without a test - Severity: Major

* **Reviewer Lens:** `egm-zoom-out`, `egm-structural`, `egm-comprehension`, `egm-implementation-readiness`
* **Affected Scope:** Goals, lines 16-21; Steps 14 and 15
* **Quote:** "Right-to-left pages and text."
* **Discrepancy Description:** Accessibility, translation, SSR, right-to-left and supported browsers are neither goals nor
  non-goals. Step 15 joins two unrelated subjects. Right-to-left has no test, no fixture and no "Done when", and could mean
  selection, search, the page around it or the order of pages.
* **Rationale & Recommendation:** Add the ones wanted to Goals with their version, and remove the others from 1.0. Make
  right-to-left its own step, with the behaviour expected, a fixture and a test.

#### M25. Releasing three packages is not planned - Severity: Major

* **Reviewer Lens:** `egm-codebase-details`, `egm-design`
* **Affected Scope:** Steps 1, 10 and 17 to 19
* **Quote:** "Copy the conventions of wj-grid (Conventional Commits, release-please, API report)."
* **Discrepancy Description:** The release-please setup of wj-grid is for one package, and its tags have no package name. D5 of
  #796 warns that only commits in the folder of a package count, so a fix in the core would not release React or Vue. D6
  says that npm lets a workflow publish only a package that already exists, so each first release is made by hand.
* **Rationale & Recommendation:** Give the release configuration for three packages to step 17. Mention the first publish by
  hand in steps 10, 18 and 19.

#### M26. Two reasons under Alternatives do not hold - Severity: Major

* **Reviewer Lens:** `egm-structural` (`egm-zoom-out`, `egm-design`: Nit)
* **Affected Scope:** Alternatives, lines 105-106; Open decisions, line 127
* **Quote:** "wj-grid allows no dependency but Angular and `tslib`."
* **Discrepancy Description:** The `CLAUDE.md` of wj-grid says this of the library, not of the repository, so a second project
  there could depend on pdf.js. The owner would decide on a wrong reason. PDFium is "Not evaluated", because pdf.js "was asked
  for", but Goals never state that as a condition.
* **Rationale & Recommendation:** Give reasons that apply to the repository (releases, CI time, issues) and leave the choice to
  the owner. State "built on pdf.js" as a condition in Goals.

#### M27. The global settings of pdf.js are shared with the whole page - Severity: Major

* **Reviewer Lens:** `egm-design`; `egm-codebase-details` and `egm-implementation-readiness` in part
* **Affected Scope:** D7, line 81; Step 4
* **Quote:** "`provideWjPdf({ assets: '/pdfjs/' })` says where."
* **Discrepancy Description:** The prototype writes `GlobalWorkerOptions`, which every user of the same copy of pdf.js in the
  page shares. A second library, or a second `provideWjPdf`, changes the worker of all viewers. The plan does not say what then
  happens.
* **Rationale & Recommendation:** State the rule in D7: settings for each document where pdf.js allows it, and what happens
  when the global ones are already set.

#### M28. The words the plan rests on are not explained - Severity: Major

* **Reviewer Lens:** `egm-comprehension` (`egm-structural`: Nit)
* **Affected Scope:** Evidence, lines 35 and 48; D3, D9 and D10; Step 1
* **Quote:** "The pdf.js worker is a separate file of 379 kB gzip."
* **Discrepancy Description:** A reader cannot tell the worker that reads the file from the "render worker" that draws, nor
  which one "no worker" counts. No version of pdf.js is given, though line 114 calls the render worker "new". wj-grid is not
  introduced or linked, "D2" and "D5" mean different decisions in the two documents, and step 1 needs its conventions.
  Issues made from single steps lose even the present context.
* **Rationale & Recommendation:** Add a short list of terms, the version tried (6.5.438), a line and a link for wj-grid and for
  #796, and the exact files to copy in step 1.

### Nits

| Id | Reviewer Lens | Scope and quote | Problem and fix |
| --- | --- | --- | --- |
| N1 | all but `egm-implementation-readiness` and `egm-zoom-out` | Evidence, line 32: "with pages of 1000×900" | It is the browser window (`measure2.mjs:8`). The heavy pages are 842x595 points. Write "in a 1000×900 window". |
| N2 | `egm-structural`, `egm-codebase-details` | Evidence, lines 37 and 48: "Angular app, estimated transfer" | The size of the renderer file, a further download, is missing. The 58 MB, 169 kB and 52 kB have no source. Add version and method. |
| N3 | `egm-design`, `egm-structural`, `egm-codebase-details`, `egm-comprehension` | D10: "`resource()` is stable from 22.0." | The shared engine cannot use `resource()` under D2, and no step does. Remove it, or give the reason for 22.2. |
| N4 | `egm-design`, `egm-structural`, `egm-comprehension` | D9: "This is D5 of wj-grid #796." | True for the packages, not for "Own repository", which is also still an open decision: mark it "assumed". In D2, add the exception for `core/signals.ts`. |
| N5 | `egm-structural`, `egm-codebase-details`, `egm-comprehension` | Evidence, line 59: "the canvas shown while it is drawn (D5)" | D5 does not say this. Add it, with the tie rule (next page before the previous one), and define "window". |
| N6 | `egm-zoom-out`, `egm-implementation-readiness`, `egm-codebase-details` | Steps 3 and 9: "page offsets from sizes, scale and rotation" | Both steps handle rotation in `core/layout.ts`. Say what is left for step 9. |
| N7 | `egm-zoom-out`, `egm-implementation-readiness`, `egm-comprehension` | Order: "After step 8, steps 9 and 10 can." | Steps 7 and 8 can be parallel too. Steps 11 to 13 wait for a release they do not need: say if this is deliberate. wj-grid D9 puts React before Vue; here both start after 17. |
| N8 | `egm-comprehension`, `egm-implementation-readiness` | Step 1: "the name and repository decisions" | Line 122 says that the plan assumes values until the owner decides. Say whether step 1 waits. |
| N9 | `egm-implementation-readiness`, `egm-comprehension` | Steps 8 and 16: "`ecc:security-reviewer` has no open finding" | The result of such a tool varies. Keep it, add a fixed check such as the list of refused schemes, and explain `egm` and `ecc` before the steps. |
| N10 | `egm-codebase-details`, `egm-zoom-out` | Step 11: "hits are painted with the CSS Custom Highlight API" | Highlights are registered by name for the whole page, so two viewers with one name overwrite each other. Drop the fallback if every target browser has the API. |
| N11 | `egm-design`, `egm-structural` | Public API: "`src: string \| URL \| Uint8Array \| null`" | No headers or credentials: protected files must be downloaded by the app. State the limit. |
| N12 | `egm-design` | Goals: "whatever the length of the document" | Only 500 pages were tried, and browsers limit the height of an element. State a supported size. |
| N13 | `egm-design`, `egm-implementation-readiness` | Risks: "Peer range limited to one major." | Give the lowest version, before step 10 publishes. Only 6.5.438 was tried. |
| N14 | `egm-codebase-details`, `egm-implementation-readiness` | Steps: "`core/signals.ts`, `core/layout.ts`, `core/place.ts`, and their specs" | Say once that `core/` and `ng/` are in `projects/wj-pdf/src/`. Mark files as new or changed. |
| N15 | `egm-zoom-out` | Step 10: "bench in CI with budgets" | A documentation site, a bench and a release in one pull request. Split off the bench. |
| N16 | `egm-codebase-details`, `egm-design` | Risks: "the render worker falls back to the main thread"; Non-goals: "Fillable forms and printing are not in 1.0" | If the render worker dies during a drawing, that drawing fails: say whether to retry. Say too that form fields are drawn as pictures, and that the browser's print has only the mounted pages. |
| N17 | `egm-comprehension`, `egm-design`, `egm-structural`, `egm-implementation-readiness` | Several short phrases | "costs one signals file and one `watch` function" leaves out the component of each framework. "The server renders the empty frame" suggests an iframe: write "container". Say whether `cafe` finds `café` (step 11), and whether a long task counts in full or only above 50 ms (it counts in full). |

## Depends on the owner's open decisions

Not findings, and not decided here.

- **Name:** step 1, D9, the selector, the packages and `provideWjPdf`.
- **Repository:** step 1, D9 and the layout. The reason given to the owner needs a correction first (M26).
- **Fillable forms and printing:** no step depends on them.

## Checked and correct

- Medians of 5 runs, 40 heavy pages with 40,000 curves each, 500 mixed pages, and the definition of "first drawing visible".
- The scripts check links, place on zoom, 20 changes of document with heap and workers, and no worker after closing, for all
  three frameworks. Search was timed only in the first version, as the plan says.
- D5's order and cancelling, D6's 150 ms, D8's clean-up and one page of margin match the prototype.
- pdf.js takes ownership of the bytes it is given.
- ng2-pdf-viewer 11.1.0 wraps `PDFViewer` and already has signal inputs (the latter checked by the synthesizer).
- D3 and the package part of D9 cite the right decisions of wj-grid #796, and wj-grid's minimum Angular is 22.2.
- The conventions, agents and commands that the plan names exist in wj-grid and in the installed plugins.

## Unverified

- Every measured number, including 1255, 192, 909 and 4259 ms and the 1.1 s. The scripts could produce most of them, but no
  output is saved and nobody ran them.
- The real cause of the blocking on the main thread (B1), and what ng2-pdf-viewer would do with `rendererSrc` set (M1).
- The sizes: 153, 199, 379, 169 and 52 kB, and 58 MB. No script for them is in the folder.
- Browser support for `longtask`, OffscreenCanvas and the Custom Highlight API: from the reviewers' knowledge.
- The behaviour at the end of the document (M9): calculated from the code.
- Everything on Firefox, Safari and phones, and whether Playwright reports workers inside workers there.
- Whether `plan-orchestrate` reports steps 1 and 17 as blocked (lines 330-331).
