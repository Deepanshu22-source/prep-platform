// ============================================================================
// SCRIPT: scripts/agent_qa_gate.ts
// ROLE: sentinel-qa
// PURPOSE: Unified Master Pre-Flight Gate for PrepPlatform.
//          Executes TypeScript check, UI primitives check, Question DB check,
//          and all 26 automated route smoke tests.
// ============================================================================

import { execSync } from "child_process";

interface CheckStep {
  name: string;
  command: string;
  role: string;
}

const CHECKS: CheckStep[] = [
  {
    name: "TypeScript Zero-Error Compilation",
    command: "npx tsc --noEmit",
    role: "sentinel-qa",
  },
  {
    name: "Apple UI Primitives & Design Tokens",
    command: "./node_modules/.bin/tsx scripts/agent_ui_audit.ts",
    role: "ui-architect",
  },
  {
    name: "Database Quota & Question Integrity",
    command: "./node_modules/.bin/tsx scripts/agent_question_audit.ts",
    role: "question-engine",
  },
  {
    name: "26-Route End-to-End Smoke Tests",
    command: "./node_modules/.bin/tsx scripts/smoke_test.ts",
    role: "sentinel-qa",
  },
];

async function runMasterGate() {
  console.log("=================================================================");
  console.log("🛡️  SENTINEL-QA: MASTER AGENT QUALITY & REGRESSION GATE");
  console.log("=================================================================");

  const results: { name: string; role: string; duration: number; passed: boolean }[] = [];
  let overallPassed = true;

  for (const check of CHECKS) {
    process.stdout.write(`\n⏳ Running [${check.role}] ${check.name}... `);
    const start = Date.now();
    try {
      execSync(check.command, { stdio: "pipe" });
      const duration = Date.now() - start;
      process.stdout.write(`✅ PASSED (${duration}ms)\n`);
      results.push({ name: check.name, role: check.role, duration, passed: true });
    } catch (err: any) {
      const duration = Date.now() - start;
      process.stdout.write(`❌ FAILED (${duration}ms)\n`);
      if (err.stdout) console.log(err.stdout.toString());
      if (err.stderr) console.error(err.stderr.toString());
      results.push({ name: check.name, role: check.role, duration, passed: false });
      overallPassed = false;
      break;
    }
  }

  console.log("\n=================================================================");
  console.log("📊  MASTER QUALITY AUDIT SUMMARY MATRIX");
  console.log("=================================================================");
  for (const r of results) {
    const status = r.passed ? "✅ PASS" : "❌ FAIL";
    console.log(` ${status} | [${r.role.padEnd(15)}] | ${r.name.padEnd(36)} (${r.duration}ms)`);
  }
  console.log("=================================================================");

  if (overallPassed) {
    console.log("🎉 ALL AGENT CHECKS PASSED — CODEBASE CERTIFIED FOR PRODUCTION!");
    console.log("=================================================================\n");
    process.exit(0);
  } else {
    console.error("🚨 MASTER QUALITY GATE FAILED — RESOLVE ERRORS BEFORE RELEASE!");
    console.log("=================================================================\n");
    process.exit(1);
  }
}

runMasterGate();
