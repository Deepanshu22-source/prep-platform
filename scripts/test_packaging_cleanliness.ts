/**
 * ============================================================================
 * TEST SUITE: Packaging & Code Cleanliness Bug Verification (Priority 4)
 * ============================================================================
 * Verifies:
 * 1. package.json: @prisma/client is in dependencies, not devDependencies.
 * 2. src/app/admin/page.tsx: Clean ES module imports, no inline require().
 * 3. src/actions/user.ts: upgradeToProAction and getCommunityLeaderboardAction.
 * 4. src/app/(student)/pricing/page.tsx: Calls real database action for upgrade.
 * 5. src/app/(student)/community/page.tsx: Connects to live database leaderboard.
 * 6. src/app/api/questions/route.ts: Live Prisma queries returning real DB questions.
 * ============================================================================
 */

import fs from "fs";
import path from "path";
import { prisma } from "../src/lib/prisma";
import { upgradeToProAction, getCommunityLeaderboardAction } from "../src/actions/user";
import { GET as getQuestionsRoute } from "../src/app/api/questions/route";

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    console.log(`\x1b[32m✔ PASS\x1b[0m - ${testName}`);
    passed++;
  } else {
    console.error(`\x1b[31m✘ FAIL\x1b[0m - ${testName} ${detail ? `(${detail})` : ""}`);
    failed++;
  }
}

async function runPackagingCleanlinessTests() {
  console.log("\n=======================================================");
  console.log("   PRIORITY 4 AUDIT: PACKAGING & CODE CLEANLINESS     ");
  console.log("=======================================================\n");

  const projectRoot = path.resolve(__dirname, "..");

  // --- Test 1: package.json dependencies check ---
  console.log("--- Group 1: package.json Audit ---");
  const pkgJsonPath = path.join(projectRoot, "package.json");
  const pkg = JSON.parse(fs.readFileSync(pkgJsonPath, "utf-8"));

  assert(
    pkg.dependencies && pkg.dependencies["@prisma/client"] !== undefined,
    "Item 16: @prisma/client is present in production dependencies"
  );
  assert(
    !pkg.devDependencies || pkg.devDependencies["@prisma/client"] === undefined,
    "Item 16: @prisma/client is NOT in devDependencies"
  );

  // --- Test 2: src/app/admin/page.tsx import cleanliness ---
  console.log("\n--- Group 2: Admin Page Cleanliness ---");
  const adminPagePath = path.join(projectRoot, "src/app/admin/page.tsx");
  const adminPageContent = fs.readFileSync(adminPagePath, "utf-8");

  assert(
    !adminPageContent.includes("require("),
    "Item 17: No inline require() statements in src/app/admin/page.tsx"
  );
  assert(
    adminPageContent.includes('import { EXAM_CATEGORIES } from "@/components/SearchableDropdown";'),
    "Item 17: Uses top-level ES module import for EXAM_CATEGORIES"
  );

  // --- Test 3: Live Questions API Route ---
  console.log("\n--- Group 3: Live Questions API Route ---");
  const questionsRoutePath = path.join(projectRoot, "src/app/api/questions/route.ts");
  const questionsRouteContent = fs.readFileSync(questionsRoutePath, "utf-8");

  assert(
    questionsRouteContent.includes('import { prisma } from "@/lib/prisma"'),
    "Item 18a: Questions route imports prisma client"
  );
  assert(
    !questionsRouteContent.includes("mockDatabaseResponse"),
    "Item 18a: Mock database question array completely removed"
  );

  // Call the GET handler directly with a Request object
  const mockReq = new Request("http://localhost:3000/api/questions?limit=5");
  const response = await getQuestionsRoute(mockReq);
  const json = await response.json();

  assert(response.status === 200, "Item 18a: GET /api/questions returns HTTP 200");
  assert(json.success === true, "Item 18a: API response success is true");
  assert(Array.isArray(json.data), "Item 18a: API response returns data array");
  assert(json.data.length > 0, `Item 18a: API returned ${json.data.length} real questions from PostgreSQL database`);
  if (json.data.length > 0) {
    const q1 = json.data[0];
    assert(typeof q1.id === "string" && q1.text && Array.isArray(q1.options), "Item 18a: Returned question has valid schema (id, text, options)");
  }

  // --- Test 4: Pricing Page Database Integration ---
  console.log("\n--- Group 4: Pricing Page Database Integration ---");
  const pricingPagePath = path.join(projectRoot, "src/app/(student)/pricing/page.tsx");
  const pricingPageContent = fs.readFileSync(pricingPagePath, "utf-8");

  assert(
    pricingPageContent.includes("upgradeToProAction"),
    "Item 18b: Pricing page uses real upgradeToProAction"
  );
  assert(
    !pricingPageContent.includes("setTimeout"),
    "Item 18b: Pricing page no longer uses simulated setTimeout checkout"
  );

  // Test upgradeToProAction with a test user
  const testUser = await prisma.user.upsert({
    where: { email: "cleanliness_test_user@prepplatform.com" },
    update: { isPro: false, proExpiry: null },
    create: {
      email: "cleanliness_test_user@prepplatform.com",
      name: "Cleanliness Test User",
      isPro: false,
      walletCoins: 150
    }
  });

  const upgradeResult = await upgradeToProAction(testUser.id);
  assert(upgradeResult.success === true, "Item 18b: upgradeToProAction executes successfully");

  const verifyUser = await prisma.user.findUnique({ where: { id: testUser.id } });
  assert(verifyUser?.isPro === true, "Item 18b: User isPro is persisted as true in database");
  assert(verifyUser?.proExpiry !== null, "Item 18b: User proExpiry is properly set in database");

  // --- Test 5: Community Leaderboard Integration ---
  console.log("\n--- Group 5: Community Leaderboard Integration ---");
  const communityPagePath = path.join(projectRoot, "src/app/(student)/community/page.tsx");
  const communityPageContent = fs.readFileSync(communityPagePath, "utf-8");

  assert(
    communityPageContent.includes("getCommunityLeaderboardAction"),
    "Item 18c: Community page imports getCommunityLeaderboardAction"
  );
  assert(
    communityPageContent.includes("useEffect"),
    "Item 18c: Community page fetches dynamic leaderboard in useEffect"
  );

  const leaderboard = await getCommunityLeaderboardAction();
  assert(Array.isArray(leaderboard), "Item 18c: getCommunityLeaderboardAction returns an array");
  assert(leaderboard.length > 0, `Item 18c: Leaderboard returned ${leaderboard.length} entries`);
  if (leaderboard.length > 0) {
    const top1 = leaderboard[0];
    assert(
      top1.rank === 1 && typeof top1.name === "string" && typeof top1.pts === "number",
      "Item 18c: Leaderboard item has valid structure (rank, name, pts, badge)"
    );
  }

  // Clean up test user
  await prisma.user.delete({ where: { id: testUser.id } });

  console.log("\n=======================================================");
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log("=======================================================\n");

  if (failed > 0) {
    process.exit(1);
  }
}

runPackagingCleanlinessTests()
  .catch((err) => {
    console.error("Test execution error:", err);
    process.exit(1);
  })
  .finally(() => {
    prisma.$disconnect();
  });
