# PrepPlatform — Master Technical Architecture

## 1. System Overview
PrepPlatform is an authentic exam preparation and diagnostic evaluation platform for 52 Indian national competitive examinations (Railways, Medical, Engineering, SSC, CBSE Boards, Banking, Defence, UPSC).

The platform enforces two distinct interaction models:
1. **Authentic Official Simulation (`type === "full"`):** Exact 1:1 TCS iON CBT / NTA simulation layout, strict timers, section locks, and hardware agreements for official full mock tests.
2. **Apple Practice Focus Canvas (`type !== "full"`):** Serene, distraction-free reading canvas with SF Pro typography, KaTeX math rendering, bite-sized sprints (15, 25, 50 Qs), and instant step-by-step AI derivations for daily chapter practice.

---

## 2. Directory Structure & Layer Separation

```
prep_platform/
├── docs/                      # Master Architecture, Design System, Roadmap
├── prisma/                    # Schema, migrations, seeders
├── public/                    # Static assets, SVG diagrams, PWA manifests
├── scripts/                   # Authoritative operational & smoke test scripts
│   ├── smoke_test.ts          # 26-route pre-flight deployment gate
│   └── archive/               # Preserved historical scratch scripts
└── src/
    ├── actions/               # Server Actions (Mutations, DB queries, Auth)
    ├── app/                   # Next.js App Router (Pages, Layouts, API routes)
    │   ├── (student)/         # Authenticated student portal (Dashboard, Library, Exam, Results)
    │   └── onboarding/        # Fast 2-click Target Exam Calibration
    ├── components/
    │   ├── ui/                # Core Apple Design Primitives (<AppleCard>, <AppleButton>, etc.)
    │   ├── exam/              # Practice & Simulation Workspaces
    │   ├── motion/            # Micro-interaction wrappers
    │   └── onboarding/        # Progressive disclosure wizard
    ├── context/               # Global React Contexts (UserContext, ThemeContext)
    ├── lib/                   # Shared utilities (Prisma client, board exam heuristics)
    └── types/                 # Shared TypeScript interfaces
```

---

## 3. Data Flow & Performance Architecture

### RAM / Session Taxonomy Cache
To eliminate page load latency when switching between exam phases (e.g., RRB NTPC CBT 1 vs CBT 2), `src/actions/library.ts` and `src/app/(student)/library/page.tsx` utilize a two-tier cache:
* **Tier 1 (In-Memory RAM Cache):** `clientTaxonomyCache: Map<string, any[]>` for 0.00ms instantaneous client navigation.
* **Tier 2 (SessionStorage):** `prepplatform_lib_v4_${targetExam}` for persistent hydration across tab switches.

### Continuous Chapter Progress Ledger
Chapter practice progress is saved incrementally to `localStorage` under `pp_ch_progress_${chapterId}`:
```ts
interface ChapterProgressLedger {
  solved: number;      // Total questions answered in this chapter
  lastOffset: number;  // Offset where the student paused
  timestamp: number;   // Epoch timestamp for sync
}
```
This enables the 1-click **`Resume from Question X →`** launcher without triggering blocking database queries on page load.

---

## 4. Verification & Testing Standards
Every release must pass two mandatory gates:
1. `npx tsc --noEmit`: 0 TypeScript compiler errors.
2. `scripts/smoke_test.ts`: All 26 pre-flight route tests must return HTTP 200 OK.
