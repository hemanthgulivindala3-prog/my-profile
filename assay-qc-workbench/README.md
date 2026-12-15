# AssayQC Workbench — Bioanalytical Plate & Control Triage Console

A React + TypeScript workbench designed for **Bioanalytical QC Scientists** reviewing high-throughput 96-well assay runs (`ELISA`, `qPCR`, `LC-MS/MS`, `Cell Viability`) prior to releasing data into a Laboratory Information Management System (LIMS).

---

## 1. Problem & Intended User

### The Problem
In wet-lab and bioanalytical research pipelines, plate readers and mass spectrometers generate hundreds of wells of raw signal data (`OD450`, `Norm RFU`, `Peak Ratio`, `RLU`) across plates containing unknowns, blanks, calibrators, and positive/negative controls. Before releasing batch data downstream, a scientist must quickly answer:

1. **Is the assay window valid?** Does the plate meet its $Z'$-factor acceptance threshold ($\ge 0.500$) and standard curve linearity ($R^2$)?
2. **Are controls drifting over time?** Do recent QC standards violate **Westgard multi-rule criteria** (`1-3s` random error, `2-2s` systematic shift, `R-4s` dispersion, or `1-2s` warning)?
3. **Is a failure systemic or localized?** Is a failed $Z'$-factor caused by a bad reagent batch (requiring a full plate rerun) or a single pipetting bubble/outlier well (which can be documented and excluded to rescue the plate)?

### Intended Primary User
**Bioanalytical QC Lead / Research Scientist** triaging completed instrument runs at the bench or desk:
- Needs high-density, scannable analytical metrics (`tabular-nums`, explicit status & severity badges) rather than generic cards.
- Needs to search across both **plate metadata** and **individual sample IDs** inside a 96-well plate.
- Needs to inspect spatial plate effects (edge evaporation, column pipetting drift) and perform state-changing dispositions (**Exclude/Restore Well**, **Approve & Release**, **Flag for Rerun**) with an immutable audit trail.

---

## 2. Setup & Running Locally

### Prerequisites
- Node.js `>= 20`
- npm `>= 10`

### Commands
```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Run unit & component test suite (Vitest + React Testing Library)
npm test

# Type-check and build production bundle
npm run build

# Preview production build
npm run preview
```

---

## 3. Architecture & Data Flow

The codebase separates **pure domain math**, **simulated transport/persistence**, **state orchestration**, and **presentational UI components**:

```text
src/
├── types/
│   └── assay.ts                  # Strongly typed domain models (AssayRun, PlateWell, WestgardViolation)
├── domain/
│   ├── qcMetrics.ts              # Pure functions: Z'-factor, S/B ratio, Westgard rules, filter/sort/group selectors
│   └── qcMetrics.test.ts         # Unit tests for analytical calculations & selectors
├── data/
│   └── mockAssayRuns.ts          # Seeded deterministic 96-well plate generator + curated failure scenarios
├── services/
│   └── assayApi.ts               # Simulated async LIMS fetch (Healthy / Slow / 503 Error) + localStorage persistence
├── state/
│   └── useAssayWorkbench.ts      # useReducer + memoized derived selectors + aria-live announcements
├── components/
│   ├── KpiSummaryStrip.tsx       # Interactive summary cards acting as quick-filters
│   ├── RunQueuePanel.tsx         # Search, multi-facet filtering, sorting, and grouping queue
│   ├── RunDetailPanel.tsx        # Plate metrics, Westgard findings, disposition controls, audit log
│   ├── PlateHeatmap.tsx          # Interactive 96-well (A1–H12) grid with %CV / Z-Score / Role views
│   ├── LeveyJenningsChart.tsx    # Custom accessible SVG control chart (±1/2/3 SD bands)
│   ├── StatusBadge.tsx           # Color + icon + label badges for status, severity, and assay method
│   └── WorkbenchStates.tsx       # Loading skeleton, LIMS 503 error recovery, and empty filter states
└── App.tsx                       # Responsive dual-pane layout + keyboard Escape & skip-link support
```

### Unidirectional Data Flow
1. **`assayApi.fetchAssayRuns(mode)`** simulates an asynchronous LIMS sync (with selectable `Healthy`, `Slow`, and `Error 503` modes in the header so loading skeletons and error recovery can be tested directly).
2. **`useAssayWorkbench`** stores raw `AssayRun[]` and `RunFilterState` in a `useReducer` store—**derived QC metrics (`Z'`, `%CV`, `WestgardSeverity`, `priorityScore`) are never duplicated in state**; they are computed on demand via `useMemo` + `computeRunMetrics`.
3. When a scientist excludes or restores a well (e.g., positive control `A2` on `PLT-2026-0418`), the reducer toggles `well.excluded` and appends an audit log entry. Immediately, `computeRunMetrics` recalculates `Z'-factor`, `%CV`, and Westgard status across both the detail inspector and the triage queue without manual cache invalidation.
4. Decisions persist to `localStorage` (`Reset Demo` restores the baseline dataset).

---

## 4. Key Technical Decisions & Library Choices

| Choice | Why Selected | Tradeoff |
| --- | --- | --- |
| **React 19 + TypeScript (strict)** | Strict compile-time guarantees across domain states (`RunStatus`, `WestgardSeverity`, `WellRole`) prevent invalid UI states (`noUnusedLocals`, `strict: true`). | Slightly more upfront boilerplate for action/state types. |
| **Tailwind CSS v4 (`@tailwindcss/vite`)** | Fast, consistent spacing/color tokens, `tabular-nums` alignment for scientific data, zero runtime CSS-in-JS overhead. | Longer utility class strings in JSX, mitigated by extracting reusable badge/state components. |
| **`useReducer` + Custom Hook (no Redux/Zustand)** | State has a single cohesive owner (the workbench) with clear domain actions (`APPROVE_RUN`, `FLAG_RERUN`, `TOGGLE_WELL_EXCLUSION`). Zero external state boilerplate. | If the app grew to multi-route shared caches or real-time WebSocket streams, migrating server state to TanStack Query would be cleaner. |
| **Bespoke SVG Charts (`LeveyJenningsChart`, `PlateHeatmap`)** | Zero charting library bundle bloat, exact scientific styling (`±2 SD` / `±3 SD` bands, 8×12 microplate grid), and full keyboard/ARIA control (`role="gridcell"`, `aria-label`). | Custom SVG requires maintaining coordinate math manually vs. using Recharts/Visx for complex multi-series zoom/pan. |
| **Vitest + React Testing Library** | Native Vite integration, fast jsdom test execution, and user-centric accessibility queries (`getByRole`, `getByLabelText`). | Does not cover visual pixel regression or real browser layout (where Playwright would complement it). |
| **Lucide React** | Crisp, tree-shakeable SVG icons paired with text labels so status is never conveyed by color alone. | None significant. |

---

## 5. Assumptions & Tradeoffs

- **Client-side QC recalculation**: Excluding a well recomputes `Z'`, `S/B`, and `%CV` in the browser for instant scientific feedback. In a regulated GxP/21 CFR Part 11 environment, final release calculations and electronic signatures would also be validated server-side.
- **Mocked LIMS persistence**: `localStorage` preserves triage decisions across reloads without requiring a backend. Multi-user concurrency and optimistic locking (`ETag` / version checks) are out of scope.
- **96-well plate layout**: Assumes standard 8×12 SBS microplate format (`A1–H12`). High-density 384-well plates would require virtualized rendering or zoomable quadrants.

---

## 6. Accessibility & Responsiveness

- **Semantic landmarks & navigation**: `<header>`, `<main>`, `<section>` regions, skip-to-workbench link, and an `aria-live="polite"` region announcing triage actions and filter resets.
- **Keyboard support**: All 96 microplate cells (`role="gridcell"`, with Arrow-key directional navigation across rows and columns), Levey-Jennings points, queue rows, and controls are keyboard-focusable with visible `:focus-visible` outlines; `Escape` returns from mobile detail view to the queue.
- **WCAG color + text**: Badges pair icons and explicit text (`QC Reject`, `QC Warning`, `QC Pass`) rather than relying solely on red/amber/green hues; honors `prefers-reduced-motion`.
- **Responsive layout**: Dual-pane split inspector on `lg+` screens; stacked queue-to-detail navigation on tablet/mobile; horizontally scrollable microplate grid so touch targets stay usable.

---

## 7. What I Would Build Next, Refactor & Scale

### Next Features
1. **Server State & Real LIMS Integration**: Replace `assayApi.ts` with TanStack Query + cursor-paginated endpoints, WebSocket push updates when an instrument finishes a plate, and optimistic mutation rollback on HTTP 409 conflicts.
2. **4PL / 5PL Standard Curve Fitting View**: Plot calibrator concentration vs. signal with residuals so scientists can diagnose `Std-Curve` failures visually.
3. **Batch Multi-Select & Keyboard Triage Shortcuts**: `J`/`K` navigation through the queue and `A`/`R` quick disposition shortcuts with an undo toast.
4. **384-Well Support & CSV/PDF QC Report Export**: Generate 21 CFR Part 11-ready summary reports containing the plate heatmap, Westgard chart, and signed audit trail.
5. **E2E & Visual Regression Testing**: Add Playwright + axe-core automated accessibility audits in CI.

### What I Would Refactor First
- **Extract Audit & Disposition Helpers**: `useAssayWorkbench.ts` currently constructs audit log entries inline inside multiple reducer branches (`APPROVE_RUN`, `FLAG_RERUN`, `TOGGLE_WELL_EXCLUSION`). Extracting a typed `appendAuditEntry` helper and separating filter/UI state from server-backed run mutations would shrink the reducer and simplify unit testing.
- **URL-Synchronized Selection & Filters**: Syncing `selectedRunId` and `RunFilterState` to URL search parameters would make specific plate reviews shareable and support browser back/forward navigation.

### How the Architecture Would Evolve at Larger Scale
- **Feature-Based Modules + Server Cache**: Split into domain packages (`features/plate-queue`, `features/plate-inspector`, `features/control-charts`) backed by TanStack Query so plate well payloads (`wells[]`) can be lazy-loaded per selected plate rather than fetched eagerly for the entire queue.
- **Virtualization & Web Workers**: For 1,000+ plates or 384/1536-well plates, virtualize the queue list (`@tanstack/react-virtual`) and move heavy curve-fitting/statistical aggregations off the main thread into a Web Worker.
