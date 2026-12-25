# Changelog

All notable changes to **Master Whiteboard / Note Studio** are documented here.

## [Unreleased] - 2026-12-25

### Added
- **Google Search Everywhere (`server.ts`, `src/components/GoogleSearchModal.tsx`, `src/components/ImageSearchModal.tsx`, `src/components/FormulaLibrary.tsx`, `src/App.tsx`)**
  - Added rate-limited `POST /api/google-search` endpoint powered by Gemini Interactions API (`gemini-helium`) with Google Search grounding.
  - Added unified **Google Search Hub** button in the top header (`Web & Notes`, `Formulas`, `Images`) with direct `Insert Text`, `Stamp Card`, `Google.com` links, and local offline caching (`mw_google_cache_v1`).
  - Added persistent offline caching and direct Google links to both **Image Search** (`mw_image_search_cache_v1`) and **Formula Library** (`mw_saved_google_formulas_v1`).
- **Low-Latency Smooth Ink (`src/components/InkCanvas.tsx`)**
  - Enabled `{ desynchronized: true, alpha: true }` on the live drawing layer and cached both 2D canvas contexts across frames.
  - Cached canvas bounding rects on pointer down to eliminate per-move layout reflows at 120–240 Hz.
  - Batched live renders and drag/erase state commits via `requestAnimationFrame` and painted finalized strokes directly onto the base canvas on pointer up to remove commit flicker.
- **Enhanced Offline PWA Support (`vite.config.ts`, `src/main.tsx`, `src/components/OfflineIndicator.tsx`)**
  - Enabled immediate service worker activation (`skipWaiting`, `clientsClaim`, `registerSW({ immediate: true })`), `/ws/` fallback denylist, and Workbox caching for educational images (Wikimedia, Openverse, Googleusercontent) and static assets.
  - Updated offline banner to confirm local availability of boards, ink, calculator, graphs, geometry tools, and cached searches/formulas.
- **Multi-Graph Preview Frame (`src/components/labs/MathLab.tsx`)**
  - Dedicated live SVG preview frame showing multiple equations (`f1`, `f2`, ...) plotted together before adding to the board.
  - Per-curve custom color picker, visibility toggle (`Eye`/`EyeOff`), delete button, `+ Add Graph`, and domain bounds (`xMin`, `xMax`, `yMin`, `yMax`).
  - Grid, Legend, Dark Frame, Degrees, and Axes toggles.
  - Two insertion modes: **Add Frame to Board** (crisp movable/resizable SVG frame) and **Plot on Axes** (editable vector `InkStroke[]` curves with exact per-curve colors).
- **Advanced Ruler & Compass (`src/components/FloatingTools.tsx`, `src/App.tsx`)**
  - **Ruler:** Length slider (`0.5–20 cm`), quick angle presets (`-45°`, `0°`, `30°`, `45°`, `60°`, `90°`), stroke color swatches + custom color picker, mm/cm readout.
  - **Compass:** Smooth radius slider (`0.5–8 cm` with px readout), **Start Angle (`0–360°`)** and **Arc Span (`10–360°`)** controls, quick arc chips (`45°/60°/90°/120°/180°/270°/360°`), live SVG arc preview, custom color picker, Center Dot toggle.
- **Scientific Calculator Enhancements (`src/components/CalculatorPanel.tsx`)**
  - Persisted calculation history in `localStorage` (`mw_fx991ex_history_v1`, capped at 30 entries).
  - Quick **Hist** toggle button with count badge right in the header.
  - One-click **Plot** shortcut when the current expression contains `x` (opens Multi-Graph Preview Frame directly).
- **Modular Firebase Architecture & Security Rules**
  - `src/firebase/config.ts`: Modular Auth, multi-tab offline-persistent Firestore (`persistentLocalCache` + `persistentMultipleTabManager`), Storage (`getStorage`), and typed `handleFirestoreError`.
  - `src/contexts/AuthContext.tsx`: Global auth provider with auth-readiness gate and user-friendly error messages.
  - `src/services/boardCloudService.ts`: Firestore/Storage CRUD for boards, pages, version snapshots, sharing invites, and oversized asset offloading.
  - `src/hooks/useAutosaveSync.ts`: Offline-first debounced sync queue with retries and IndexedDB error surfacing.
  - `src/components/SyncStatusPill.tsx` & `src/components/BoardShareModal.tsx`: Real sync status indicator, Google sign-in, Private / Link View / Link Edit sharing, collaborator invites, and live collab room controls.
  - Updated `firebase-blueprint.json`, `security_spec.md`, `firestore.rules` (ESLint clean & deployed), and `storage.rules` (owner-scoped MIME/size limits).
- **Real-Time Collaboration (`server.ts`, `src/hooks/useCollabRoom.ts`)**
  - Attached `ws` WebSocket server on `/ws/collab` using `http.createServer(app)` with room isolation, max 50 rooms / 2h idle TTL pruning, cursor broadcasts, and idempotent stroke sync.
- **Error Boundary & Automated Tests**
  - `src/components/ErrorBoundary.tsx`: Recoverable app-level error boundary with Firestore error decoding.
  - `src/__tests__/core.test.ts`: Vitest unit tests covering equation extraction, math evaluation, SVG data URL encoding, and bounded history invariants.

### Fixed
- **Undo / Redo Race Conditions & Unbounded Redo (`src/App.tsx`):** Replaced stale state-updater side effects with pure ref-backed undo/redo stacks capped at 50 entries.
- **Per-Render Keyboard Listener Leak (`src/App.tsx`):** Replaced dependency-less `useEffect` with single-mount ref-backed `useKeyboardShortcuts` hook.
- **Unbounded Image Cache (`src/lib/inkEngine.ts`):** Replaced unbounded `imageCache` map with an 80-entry LRU cache that evicts broken images on error.
- **Silent Storage Write Failures (`src/lib/db.ts`):** Upgraded to IndexedDB v2 with `snapshots` and `sync_queue` stores plus `subscribeDbErrors` listener.
- **Package Hygiene (`package.json`):** Moved `eslint`, `@firebase/eslint-plugin-security-rules`, `@types/qrcode`, `@types/ws`, and `vitest` to `devDependencies`; removed unused `autoprefixer`; added `"test": "vitest run"`.

### Changed
- **Backward Compatibility:** `src/lib/firebase.ts` now re-exports from `../firebase/config` so existing consumers keep working seamlessly.
- **Version History (`src/App.tsx`):** Reads lossless IndexedDB v2 snapshots via `listPageSnapshotsAsync` when available.
