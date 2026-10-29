# PrepPlatform — Apple Design System & Guidelines

## 1. Design Philosophy: Restful Focus for High-Stakes Exam Prep
Students preparing for NEET, JEE, RRB, and SSC are already experiencing high cognitive stress.
The PrepPlatform interface must feel like **Apple Fitness or Apple Books**:
* **Restful Midnight Canvas:** Gentle dark tones (`#060813`) that eliminate glare and eye fatigue during 4-hour study sessions.
* **Progressive Disclosure:** Ask only **one question per screen**. Never overwhelm the student with a cockpit of 10 settings at once.
* **Generous Whitespace:** 60–70% of the screen should be clean negative space.
* **Tactile Feedback:** Spring button clicks (`active:scale-[0.98]`), micro-confetti celebrations, and smooth Framer Motion transitions.

---

## 2. Master Color Tokens

| Token | Hex / Value | Usage |
| :--- | :--- | :--- |
| **Canvas Background** | `#060813` | Deepest root canvas; zero harsh black contrast. |
| **Card Surface** | `#12131A` | Standard card surface for questions, tiles, and widgets. |
| **Elevated Surface** | `#181926` | Hovered cards, selected states, and dropdown menus. |
| **Glass Panel** | `rgba(255,255,255,0.04)` | Floating docks, segmented controls, backdrop blur strips. |
| **Border Subtle** | `rgba(255,255,255,0.08)` | Standard card borders and dividers. |
| **Accent Primary** | `#FFFFFF` | Primary actions (solid white buttons, high contrast). |
| **Success / Correct**| `#34D399` / `#10B981` | Correct answers, verified keys, completed badges. |
| **Danger / Incorrect**| `#F43F5E` / `#E11D48` | Incorrect answers, negative marks, flagged issues. |
| **Warning / Reduced** | `#F59E0B` | Reduced syllabus tags, timer alerts. |

---

## 3. Typography & Math Rules

* **Headings:** Sans-serif bold (`font-bold tracking-tight text-white`), leading-snug.
* **Body Prose:** Soft off-white / zinc (`text-zinc-300 text-sm leading-relaxed`).
* **Metadata & Badges:** Monospace uppercase (`font-mono text-[11px] uppercase tracking-wider text-zinc-400`).
* **KaTeX / LaTeX Math:**
  * Inline equations: Wrapped in single dollar signs `$x^2 + y^2 = r^2$`.
  * Display equations: Wrapped in double dollar signs `$$\int_{0}^{\infty} e^{-x^2} dx = \frac{\sqrt{\pi}}{2}$$`.
  * Always render via `<MathText text={...} />` to avoid KaTeX hydration mismatches.

---

## 4. Reusable Component Primitives (`src/components/ui/`)

Always import and use these standard primitives instead of writing bespoke styles:

```tsx
import { 
  AppleButton, 
  AppleCard, 
  AppleBadge, 
  AppleModal, 
  AppleSegmentedControl 
} from "@/components/ui";

// 1. Primary Action Button
<AppleButton variant="primary" size="md" iconRight={<ArrowRight className="w-4 h-4" />}>
  Continue
</AppleButton>

// 2. Interactive Card
<AppleCard variant="interactive" padding="md" onClick={() => handleSelect()}>
  <h3>Chapter 1: Kinematics</h3>
</AppleCard>

// 3. Status Badge
<AppleBadge variant="emerald" dot>
  Verified Key
</AppleBadge>

// 4. Modal Sheet
<AppleModal isOpen={isOpen} onClose={() => setIsOpen(false)} title="Sprint Launcher">
  {/* Content */}
</AppleModal>
```

---

## 5. Strict Anti-Patterns (Never Do These)
1. **Never build "Dashboard Cockpits"** with 5 different colored badges on a single card.
2. **Never show more than 1 primary button** per viewport.
3. **Never dump full unpaged 400-question tests** on a student; always break them into 15–25 question sprints.
4. **Never show raw hardware checkbox screens** for casual daily practice; jump straight into the Apple Focus reading canvas.
