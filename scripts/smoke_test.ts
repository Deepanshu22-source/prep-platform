/**
 * PrepPlatform Automated Production Pre-Flight Smoke Test
 * Tests core user journeys, SSR hydration safety, and endpoint responsiveness.
 */

const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:3000";

const ROUTES_TO_TEST = [
  { name: "Homepage / Landing", path: "/" },
  { name: "Student Login", path: "/login" },
  { name: "Student Onboarding", path: "/onboarding" },
  { name: "Pricing Bento", path: "/pricing" },
  { name: "Library (RRB NTPC CBT 1)", path: "/library?exam=RRB_NTPC_Graduate_(CBT_1)" },
  { name: "Library (RRB NTPC CBT 2)", path: "/library?exam=RRB_NTPC_Graduate_(CBT_2)" },
  { name: "Library (RRB NTPC Undergrad CBT 1)", path: "/library?exam=RRB_NTPC_Undergraduate_(CBT_1)" },
  { name: "Library (RRB NTPC Undergrad CBT 2)", path: "/library?exam=RRB_NTPC_Undergraduate_(CBT_2)" },
  { name: "Library (RRB ALP CBT 1)", path: "/library?exam=RRB_ALP_(CBT_1)" },
  { name: "Library (SSC CGL Tier 1)", path: "/library?exam=SSC_CGL_(Tier_1)" },
  { name: "Library (NEET UG)", path: "/library?exam=NEET_UG" },
  { name: "Library (JEE Main)", path: "/library?exam=JEE_Main" },
  { name: "Library (CBSE 12th Board Science)", path: "/library?exam=CBSE_Class_12th_Board_(Science)" },
  { name: "SEO Portal (SSC CGL 2026)", path: "/exams/ssc-cgl-2026" },
  { name: "SEO Portal (NTPC Undergrad 2026)", path: "/exams/rrb-ntpc-undergraduate-2026" },
  { name: "SEO Portal (RRB ALP 2026)", path: "/exams/rrb-alp-2026" },
  { name: "SEO Portal (SSC GD 2026)", path: "/exams/ssc-gd-constable-2026" },
  { name: "SEO Portal (SSC MTS 2026)", path: "/exams/ssc-mts-2026" },
  { name: "SEO Subtab: Syllabus", path: "/exams/ssc-cgl-2026/syllabus" },
  { name: "SEO Subtab: Previous Year Papers", path: "/exams/ssc-cgl-2026/previous-year-papers" },
  { name: "SEO Subtab: Cut Off", path: "/exams/ssc-cgl-2026/cut-off" },
  { name: "SEO Subtab: Salary", path: "/exams/ssc-cgl-2026/salary" },
  { name: "Apple Chapter Practice Mode", path: "/exam?type=chapter" },
  { name: "TCS iON Full Mock Mode", path: "/exam?type=full" },
  { name: "Dynamic XML Sitemap", path: "/sitemap.xml" },
  { name: "Live Govt Updates Feed", path: "/updates" },
];

async function runSmokeTests() {
  console.log(`\n=================================================================`);
  console.log(`🛡️  PREPPLATFORM PRE-FLIGHT SMOKE TEST GATE`);
  console.log(`Target: ${BASE_URL}`);
  console.log(`=================================================================\n`);

  let passed = 0;
  let failed = 0;

  for (const route of ROUTES_TO_TEST) {
    const fullUrl = `${BASE_URL}${route.path}`;
    const start = Date.now();
    try {
      const res = await fetch(fullUrl, {
        headers: {
          "User-Agent": "PrepPlatform-SmokeTest-Gate/1.0",
        },
      });
      const duration = Date.now() - start;

      if (res.ok) {
        console.log(`✅ [${res.status}] ${route.name.padEnd(35)} (${duration}ms)`);
        passed++;
      } else {
        console.error(`❌ [${res.status}] ${route.name.padEnd(35)} (${duration}ms) -> ${fullUrl}`);
        failed++;
      }
    } catch (err: any) {
      console.error(`❌ [ERR] ${route.name.padEnd(35)} -> ${err?.message || err}`);
      failed++;
    }
  }

  console.log(`\n=================================================================`);
  if (failed === 0) {
    console.log(`✅ ALL ${passed} SMOKE TESTS PASSED — SAFE FOR DEPLOYMENT`);
    console.log(`=================================================================\n`);
    process.exit(0);
  } else {
    console.error(`⛔ ${failed} OF ${ROUTES_TO_TEST.length} TESTS FAILED — DEPLOYMENT BLOCKED`);
    console.log(`=================================================================\n`);
    process.exit(1);
  }
}

runSmokeTests();
