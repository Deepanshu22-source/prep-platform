# PrepPlatform Zero-Regression & Production Safety Protocol (SOP)

**Status:** Official Engineering Standard Operating Procedure (SOP)  
**Target:** PrepPlatform Core Platform, Next.js 15 App Router, Supabase PostgreSQL  
**Prime Directive:** *Never interrupt an active student's test session. No change in Feature A shall ever cause a regression in Feature B.*

---

## 1. Executive Summary & Root Cause Analysis

### Why Regressions Happened Previously
1. **SSR vs. Client Hydration Mismatch**: In an attempt to make phase switching 0ms, `useState(() => ...)` read from browser `sessionStorage`. On the server (SSR), `sessionStorage` was `undefined` (rendering count `0`), while on the client it hydrated with cached data (rendering `68`). React flagged this mismatch and triggered an emergency client-side tree regeneration.
2. **Cascade Failures**: When React regenerated the tree on the client, it re-encountered raw `<script>` tags in `<head>`, triggering console errors and blocking student interaction.
3. **Paper Clumping vs. Regulation Partitioning**: In competitive exams (RRB, SSC), thousands of questions were clumped under simple labels like `Shift 1` without dates, causing `/library` to show only 14 papers when 20,000 questions existed.

---

## 2. The 5-Pillar Safety Architecture

```mermaid
flowchart TD
    Change["Requested Change / Feature"] --> Step1["1. Blast Radius Analysis\n(Identify all dependent routes & components)"]
    Step1 --> Step2["2. Modular Implementation\n(Decouple logic, follow SSR hydration rules)"]
    Step2 --> Step3["3. Automated Pre-Flight Gate\n(npm run verify: tsc + build + smoke test)"]
    
    Step3 -->|Fails Any Check| Abort["⛔ Abort & Revert\nZero impact on production"]
    Step3 -->|100% Passes| Step4["4. Staging Preview Verification\n(Test on private Vercel preview URL)"]
    
    Step4 --> Step5["5. Zero-Downtime Live Deploy\n(Traffic switched seamlessly)"]
    Step5 --> Step6["6. Offline Exam Persistence\n(Student test state auto-saved every 1s)"]
```

---

## 3. Strict Coding Rules for Next.js 15 & React 19

### Rule 1: The Deterministic Initial Render Law
> [!IMPORTANT]
> **The initial render of every Client Component MUST be 100% identical between Server (SSR) and Client.**

- **NEVER** read from `window`, `localStorage`, `sessionStorage`, `document`, or `navigator` inside a `useState` initializer callback.
- **CORRECT PATTERN**:
  ```tsx
  // 1. Initialize with deterministic baseline state on both server and client
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // 2. Hydrate client-only cached data in useEffect (runs purely on the client after mount)
  useEffect(() => {
    const cached = clientRamCache.get(key) || sessionStorage.getItem(key);
    if (cached) {
      setData(cached);
      setLoading(false);
    }
  }, [key]);
  ```
- **Event Handlers Are Safe**: Client-only RAM swaps in user event handlers (e.g. `onClick={() => handlePhaseSwitch(p)}`) are 100% safe because they happen after mount and never participate in SSR hydration.

### Rule 2: Theme & Layout Scripts
- **NEVER** write raw `<script dangerouslySetInnerHTML={{ ... }} />` inside React layouts or components.
- **ALWAYS** use Next.js's managed `<Script>` primitive:
  ```tsx
  import Script from "next/script";

  <Script
    id="prep-theme-init"
    strategy="beforeInteractive"
    dangerouslySetInnerHTML={{ __html: `...` }}
  />
  ```

### Rule 3: Data Authenticity (Zero Cross-Contamination)
- **NEVER** mix questions from different exams, different subjects, or different shifts together.
- Preserve authentic paper formats:
  - **JEE Main**: 75 Qs per shift (or 90 in older years).
  - **NEET UG**: 180 Qs per paper (or 200 in 2021–2024).
  - **SSC CGL / CHSL**: 100 Qs per shift across 4 sections.
  - **CBSE Boards**: Subject-isolated (38 Qs for Maths, 33 Qs for Physics/Chemistry) with step-by-step marking rubrics.

---

## 4. The 5-Step Pre-Flight Verification Gate (`npm run verify`)

Before any code is pushed or published, it must pass all 3 automated gates:

```bash
npm run verify
```

This single command executes:

### Gate 1: TypeScript Strict Typecheck
```bash
npx tsc --noEmit
```
- Ensures zero broken imports, zero missing interface properties, and zero invalid function arguments across all 38 page routes.

### Gate 2: Next.js Production Build Validation
```bash
npm run build
```
- Pre-renders all static pages and verifies that every dynamic route compiles without SSR errors, hydration failures, or missing suspense boundaries.

### Gate 3: Automated Endpoint Smoke Test
```bash
./node_modules/.bin/tsx scripts/smoke_test.ts
```
- Performs headless automated HTTP requests to verify that:
  - Homepage (`/`) returns HTTP 200.
  - Library (`/library?exam=...`) returns HTTP 200 with valid chapter/paper counts.
  - Mock Engine (`/exam?type=full...`) successfully loads test questions.
  - SEO subpages (`/exams/[slug]/syllabus`, `/cut-off`) return HTTP 200.

---

## 5. Active Student Exam Session Protection

What happens if a student is taking an exam when a deployment or network interruption occurs?

### 1-Second Auto-Save Architecture
In `src/app/(student)/exam/page.tsx`:
- Every selected option, marked-for-review status, and elapsed second is committed to browser `localStorage` and `IndexedDB` every **1,000 milliseconds**.
- If the browser crashes, computer loses battery, or WiFi disconnects:
  - When the student reopens the page, the state restores automatically from local storage.
  - The exam timer recalculates remaining time and resumes with **zero lost answers**.

---

## 6. Environment Lifecycle: Dev ➔ Staging ➔ Production

| Environment | Purpose | URL | Audience |
| :--- | :--- | :--- | :--- |
| **Local Dev** | Rapid iteration & coding | `http://localhost:3000` | Developer & AI Pair |
| **Staging Preview** | Verification of exact production build | `https://preview-*.vercel.app` | Internal Team Review |
| **Production** | Live student test-taking | `https://prepplatform.in` | 120,000+ Aspirants |

**Deployment Rule:** Code is merged to the `main` branch **only after** it passes `npm run verify` and manual preview validation on staging.

---

## 7. Emergency 3-Minute Rollback Runbook

If an unexpected bug ever bypasses checks and affects live students:

1. **Do NOT attempt to write a quick hotfix directly on production.**
2. **Trigger Instant Rollback**:
   - In the hosting console (e.g. Vercel), click **Deployments** ➔ Find the previous stable build ➔ Click **"Instant Rollback"**.
   - Production traffic reverts to the known stable deployment within **3 seconds**.
3. **Debug Locally**: Reproduce the issue on local development, write a test case, run `npm run verify`, and re-deploy cleanly.

---

## 8. Summary Checklist for Every Future Modification

- [ ] **1. Isolation**: Are changes confined to the requested module without touching shared primitives?
- [ ] **2. SSR Safety**: Are all `useState` initializers deterministic and free of client-only globals?
- [ ] **3. Data Authenticity**: Are question counts, subjects, and exam phases kept strictly separate?
- [ ] **4. Gate 1**: Does `npx tsc --noEmit` pass with 0 errors?
- [ ] **5. Gate 2**: Does `npm run build` succeed without hydration warnings?
- [ ] **6. Gate 3**: Did `scripts/smoke_test.ts` return HTTP 200 across all core routes?
- [ ] **7. Student Session**: Is the exam auto-save mechanism untouched and functional?
