// ============================================================================
// SCRIPT: scripts/agent_ui_audit.ts
// ROLE: ui-architect
// PURPOSE: Automated audit of UI component primitives, design tokens, and
//          adoption of @/components/ui primitives across PrepPlatform.
// ============================================================================

import fs from "fs";
import path from "path";

const UI_DIR = path.join(process.cwd(), "src/components/ui");
const APP_DIR = path.join(process.cwd(), "src/app");
const COMPONENTS_DIR = path.join(process.cwd(), "src/components");

const EXPECTED_PRIMITIVES = [
  "AppleButton.tsx",
  "AppleCard.tsx",
  "AppleBadge.tsx",
  "AppleModal.tsx",
  "AppleSegmentedControl.tsx",
  "index.ts"
];

function auditPrimitives() {
  console.log("=================================================================");
  console.log("🎨  UI-ARCHITECT DESIGN SYSTEM & PRIMITIVES AUDIT");
  console.log("=================================================================");

  // 1. Check Primitives Directory
  console.log("\n1. Verifying Core Primitives in src/components/ui/:");
  let missing = 0;
  for (const primitive of EXPECTED_PRIMITIVES) {
    const fullPath = path.join(UI_DIR, primitive);
    if (fs.existsSync(fullPath)) {
      const stats = fs.statSync(fullPath);
      console.log(`   ✅ ${primitive.padEnd(28)} (${stats.size} bytes)`);
    } else {
      console.error(`   ❌ MISSING: ${primitive}`);
      missing++;
    }
  }

  // 2. Check Primitive Exports
  console.log("\n2. Verifying Unified Export Barrel (src/components/ui/index.ts):");
  const indexPath = path.join(UI_DIR, "index.ts");
  if (fs.existsSync(indexPath)) {
    const content = fs.readFileSync(indexPath, "utf-8");
    const exports = ["AppleButton", "AppleCard", "AppleBadge", "AppleModal", "AppleSegmentedControl"];
    for (const exp of exports) {
      if (content.includes(exp)) {
        console.log(`   ✅ Exported: ${exp}`);
      } else {
        console.error(`   ❌ Not exported: ${exp}`);
        missing++;
      }
    }
  }

  // 3. Scan Adoption of @/components/ui
  console.log("\n3. Scanning Adoption Across Key Views:");
  const sampleFiles = [
    "src/app/(student)/exam/page.tsx",
    "src/components/exam/ApplePracticeWorkspace.tsx",
    "src/components/exam/ChapterSprintModal.tsx",
    "src/components/onboarding/OnboardingWizard.tsx",
    "src/app/(student)/results/page.tsx",
    "src/app/(student)/dashboard/page.tsx"
  ];

  for (const file of sampleFiles) {
    const filePath = path.join(process.cwd(), file);
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, "utf-8");
      const usesUiPrimitives = content.includes("@/components/ui");
      const hasObsidianBg = content.includes("#060813") || content.includes("bg-[#060813]");
      console.log(
        `   📄 ${file.padEnd(48)} | UI Primitives: ${usesUiPrimitives ? "✅ Yes" : "⏳ Planned"} | Obsidian Theme: ${hasObsidianBg ? "✅ Yes" : "⏳ Standard"}`
      );
    }
  }

  console.log("\n=================================================================");
  if (missing === 0) {
    console.log("✅ UI DESIGN SYSTEM SPECIFICATION PASS — 100% HEALTHY");
  } else {
    console.warn(`⚠️ UI AUDIT FOUND ${missing} ISSUE(S)`);
    process.exit(1);
  }
  console.log("=================================================================\n");
}

auditPrimitives();
