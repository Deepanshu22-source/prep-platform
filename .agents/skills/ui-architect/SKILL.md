---
name: ui-architect
description: >-
  Apple Human Interface Guidelines & Design System Specialist for PrepPlatform.
  Designs, refactors, and inspects UI views, modal sheets, and practice workspaces
  using @/components/ui primitives, progressive disclosure, and Midnight Obsidian styling.
---

# UI Architect Skill — PrepPlatform

Use this skill whenever you need to build, refactor, or audit any user interface in PrepPlatform.

## Core Design Directives

1. **Progressive Disclosure:**
   - Never present a student with a wall of options or settings.
   - 1 single question or action per screen/step (e.g. Stream Selection -> Specific Exam -> Instant Launch).
   - Keep forms bite-sized and contextual.

2. **Always Use `@/components/ui` Primitives:**
   - Never write raw `<button className="px-4 py-2 bg-emerald-500 ...">`.
   - Use `<AppleButton variant="primary | secondary | ghost | danger" size="sm | md | lg">`.
   - Never write raw card wrappers. Use `<AppleCard variant="default | frosted | interactive | outline">`.
   - Use `<AppleBadge variant="default | emerald | amber | rose | cyan">` for tags and statuses.
   - Use `<AppleModal>` for focused sheets and `<AppleSegmentedControl>` for mode switching.

3. **Midnight Obsidian Design Tokens:**
   - Background: Deep Obsidian `#060813`
   - Card Surfaces: Obsidian Slate `#12131A` or Frosted Glass with `backdrop-blur-xl`
   - Card Borders: Subtle `border-white/[0.08]` (hover `border-white/20` or `border-emerald-500/40`)
   - Accent Primary: Apple Emerald `#34D399` / `#10B981`
   - Accent Warning/Urgent: Golden Amber `#F59E0B`
   - Typography: Clean Inter / SF Pro for headers and copy, Geist Mono for counts, stats, and timers.

4. **Responsive & Ergonomic:**
   - Mobile-first (tap targets >= 44x44px).
   - Zero horizontal overflow.
   - Distraction-free: No intrusive banners, ads, or floating widgets during student study sessions.

## Verification Command

Run the UI component and typography audit:
```bash
./node_modules/.bin/tsx scripts/agent_ui_audit.ts
```
