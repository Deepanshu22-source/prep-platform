// ============================================================================
// FILE: scripts/test_sla_analytics.ts
// PURPOSE: Automated Test Suite for Subphase 5.4: Latency & SLA Analytics Dashboard
// ============================================================================

import { prisma } from "../src/lib/prisma";
import {
  extractNoticeLatencies,
  computeSlaAnalytics,
  SLA_TARGET_MS,
} from "../src/lib/sentinel/sla-telemetry";
import { getSlaAnalyticsAction } from "../src/actions/examUpdates";
import { ExamUpdate } from "@prisma/client";

let passedTests = 0;
let failedTests = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    passedTests++;
  } else {
    console.error(`  ❌ FAIL: ${message}`);
    failedTests++;
  }
}

async function runSubphase54Tests() {
  console.log("=================================================================");
  console.log("🚀 SUBPHASE 5.4: LATENCY & SLA ANALYTICS DASHBOARD TEST SUITE");
  console.log("=================================================================\n");

  const seededNoticeIds: string[] = [];

  try {
    // -------------------------------------------------------------------------
    // TEST 1: Latency Extraction (`extractNoticeLatencies`)
    // -------------------------------------------------------------------------
    console.log("👉 Test 1: Latency Extraction (`extractNoticeLatencies`)");
    const mockFastNotice = {
      id: "mock-fast-1",
      title: "UPSC NDA (I) 2026 e-Admit Card Out",
      examName: "UPSC NDA 2026",
      category: "Defence Exams",
      updateType: "ADMIT_CARD",
      sourcePortal: "https://upsc.gov.in",
      officialUrl: "https://upsc.gov.in/notice-1.pdf",
      publishedAt: new Date(Date.now() - 45_000), // released 45s ago
      detectedAt: new Date(),                     // detected now (delta = 45s)
      createdAt: new Date(),
      status: "PUBLISHED",
      detectionSlaMs: 45_000,
      pdfMetadata: {
        inspectionLatencyMs: 1_200,
        mirrorLatencyMs: 800,
        webPush: { latencyMs: 350 },
        edgePurge: { latencyMs: 250 },
      },
    } as unknown as ExamUpdate;

    const fastRecord = extractNoticeLatencies(mockFastNotice);
    assert(fastRecord.detectionSlaMs === 45_000, "Extracted detection delta of 45,000ms");
    assert(fastRecord.pdfInspectionMs === 1_200, "Extracted PDF inspection latency of 1,200ms");
    assert(fastRecord.mirrorMs === 800, "Extracted mirror latency of 800ms");
    assert(fastRecord.broadcastRingMs === 600, "Summed broadcast ring latency (350 + 250 = 600ms)");
    assert(fastRecord.totalPipelineMs === 47_600, "Calculated total pipeline latency (47,600ms)");
    assert(fastRecord.isSlaCompliant === true, "Fast notice is SLA compliant (47.6s <= 300s)");
    assert(fastRecord.slaStatus === "FAST", "Status classified as 'FAST' (< 120s)");

    // Test a breached notice (> 5 minutes)
    const mockBreachedNotice = {
      id: "mock-breached-2",
      title: "Delay Notice on Portal",
      examName: "State PSC 2026",
      category: "Civil Services",
      updateType: "CORRIGENDUM",
      sourcePortal: "https://statepsc.gov.in",
      publishedAt: new Date(Date.now() - 360_000), // 6 minutes delta
      detectedAt: new Date(),
      createdAt: new Date(),
      status: "PUBLISHED",
      detectionSlaMs: 360_000,
      pdfMetadata: {},
    } as unknown as ExamUpdate;

    const breachedRecord = extractNoticeLatencies(mockBreachedNotice);
    assert(breachedRecord.isSlaCompliant === false, "Breached notice is NOT SLA compliant (> 300s)");
    assert(breachedRecord.slaStatus === "BREACHED", "Status classified as 'BREACHED'");

    // -------------------------------------------------------------------------
    // TEST 2: SLA Analytics Aggregator (`computeSlaAnalytics`)
    // -------------------------------------------------------------------------
    console.log("\n👉 Test 2: SLA Analytics Aggregator (`computeSlaAnalytics`)");
    const mockDataset = [
      mockFastNotice,
      mockBreachedNotice,
      {
        id: "mock-healthy-3",
        title: "SSC CGL 2026 Tier 1 Dates",
        examName: "SSC CGL 2026",
        category: "Staff Selection Commission",
        updateType: "EXAM_DATE",
        sourcePortal: "https://ssc.gov.in/dates",
        publishedAt: new Date(Date.now() - 150_000), // 2.5 mins delta
        detectedAt: new Date(),
        createdAt: new Date(),
        status: "PUBLISHED",
        detectionSlaMs: 150_000,
        pdfMetadata: {},
      } as unknown as ExamUpdate,
    ];

    const analytics = computeSlaAnalytics(mockDataset);
    assert(analytics.totalNotices === 3, "Total notices analyzed = 3");
    assert(analytics.compliantCount === 2, "Compliant count = 2 (Fast + Healthy)");
    assert(analytics.breachedCount === 1, "Breached count = 1");
    assert(analytics.complianceRate === 66.7, "Compliance rate = 66.7%");
    assert(analytics.targetSlaMs === SLA_TARGET_MS, "Target SLA benchmark is 300,000ms (5 mins)");
    assert(analytics.minEndToEndSlaMs <= analytics.avgEndToEndSlaMs, "min <= avg end-to-end latency");
    assert(analytics.avgEndToEndSlaMs <= analytics.maxEndToEndSlaMs, "avg <= max end-to-end latency");

    // Stage breakdown percentages sum to ~100%
    const totalPercentage = analytics.stageBreakdown.reduce((s, b) => s + b.percentage, 0);
    assert(totalPercentage >= 99 && totalPercentage <= 101, `Stage breakdown percentages sum to ${totalPercentage}%`);

    // -------------------------------------------------------------------------
    // TEST 3: Portal Speed Rankings & Benchmarks
    // -------------------------------------------------------------------------
    console.log("\n👉 Test 3: Portal Speed Rankings & Benchmarks");
    assert(analytics.portalBenchmarks.length === 3, "Generated benchmarks for 3 unique portals");
    const upscBenchmark = analytics.portalBenchmarks.find((p) => p.portal === "upsc.gov.in");
    assert(Boolean(upscBenchmark), "Normalized 'https://upsc.gov.in' to 'upsc.gov.in'");
    assert(upscBenchmark?.complianceRate === 100, "UPSC portal achieved 100% compliance rate");
    assert(upscBenchmark?.healthStatus === "EXCELLENT", "UPSC health status is 'EXCELLENT'");

    const pscBenchmark = analytics.portalBenchmarks.find((p) => p.portal === "statepsc.gov.in");
    assert(pscBenchmark?.healthStatus === "AT_RISK", "Breached portal flagged as 'AT_RISK'");

    // -------------------------------------------------------------------------
    // TEST 4: Empty Dataset Resilience
    // -------------------------------------------------------------------------
    console.log("\n👉 Test 4: Empty Dataset Resilience");
    const emptyAnalytics = computeSlaAnalytics([]);
    assert(emptyAnalytics.totalNotices === 0, "Handles empty notice list without error");
    assert(emptyAnalytics.complianceRate === 100.0, "Empty list returns 100.0% safe baseline");
    assert(emptyAnalytics.avgEndToEndSlaMs === 0, "Average latency is 0ms for empty dataset");
    assert(emptyAnalytics.stageBreakdown.length === 4, "Stage breakdown default structure retained");
    assert(emptyAnalytics.portalBenchmarks.length === 0, "Portal benchmarks empty array");

    // -------------------------------------------------------------------------
    // TEST 5: Database Operations & Server Action `getSlaAnalyticsAction`
    // -------------------------------------------------------------------------
    console.log("\n👉 Test 5: Database Operations & Server Action `getSlaAnalyticsAction`");
    // Seed 2 notices in PostgreSQL
    const dbNotice1 = await prisma.examUpdate.create({
      data: {
        title: "Railway RRB NTPC 2026 City Intimation Slip",
        examName: "Railway RRB NTPC 2026",
        category: "Railways (RRB)",
        updateType: "ADMIT_CARD",
        summaryEn: "Railway recruitment board has released the city slip for NTPC 2026 candidates.",
        sourcePortal: "https://rrbcdg.gov.in",
        officialUrl: `https://rrbcdg.gov.in/city-slip-${Date.now()}.pdf`,
        publishedAt: new Date(Date.now() - 60_000), // 60s ago
        detectedAt: new Date(),
        status: "PUBLISHED",
        detectionSlaMs: 60_000,
      },
    });
    seededNoticeIds.push(dbNotice1.id);

    const dbNotice2 = await prisma.examUpdate.create({
      data: {
        title: "CTET 2026 Provisional Key & Objections",
        examName: "CTET 2026",
        category: "Teaching Exams",
        updateType: "ANSWER_KEY",
        summaryEn: "CBSE has released provisional answer keys for the CTET 2026 examination.",
        sourcePortal: "https://ctet.nic.in",
        officialUrl: `https://ctet.nic.in/key-${Date.now()}.pdf`,
        publishedAt: new Date(Date.now() - 95_000), // 95s ago
        detectedAt: new Date(),
        status: "PUBLISHED",
        detectionSlaMs: 95_000,
      },
    });
    seededNoticeIds.push(dbNotice2.id);

    // Call server action
    const actionRes = await getSlaAnalyticsAction({ days: 30 });
    assert(actionRes.success === true, "getSlaAnalyticsAction returned success");
    assert(actionRes.data.totalNotices >= 2, `Analyzed total notices in DB (${actionRes.data.totalNotices})`);
    assert(actionRes.data.complianceRate >= 90.0, `SLA compliance rate is high (${actionRes.data.complianceRate}%)`);
    assert(
      actionRes.data.recentNotices.some((n) => n.id === dbNotice1.id),
      "Recent notices list includes seeded RRB notice"
    );

    // Filter by specific portal
    const rrbOnlyRes = await getSlaAnalyticsAction({ portal: "rrbcdg.gov.in" });
    assert(rrbOnlyRes.success === true, "Query with portal=rrbcdg.gov.in succeeded");
    assert(
      rrbOnlyRes.data.recentNotices.every((n) => n.sourcePortal.includes("rrbcdg")),
      "All filtered records belong to rrbcdg.gov.in"
    );

    // -------------------------------------------------------------------------
    // TEST 6: HTTP Dev Server Integration
    // -------------------------------------------------------------------------
    console.log("\n👉 Test 6: HTTP Dev Server Integration");
    const adminDeskRes = await fetch("http://localhost:3000/admin/live-updates");
    assert(adminDeskRes.status === 200, "GET /admin/live-updates returned HTTP 200 OK");
    const adminDeskHtml = await adminDeskRes.text();
    assert(
      adminDeskHtml.includes("SLA Telemetry"),
      "Admin live updates desk includes SLA Telemetry tab button"
    );

    const slaPageRes = await fetch("http://localhost:3000/admin/live-updates/sla");
    assert(slaPageRes.status === 200, "GET /admin/live-updates/sla returned HTTP 200 OK");
    const slaPageHtml = await slaPageRes.text();
    assert(
      slaPageHtml.includes("Competitive SLA Operations Desk"),
      "SLA page renders Operations Desk header"
    );
    assert(
      slaPageHtml.includes("5-Min SLA Compliance"),
      "SLA page renders 5-Min SLA Compliance metric card"
    );
    assert(
      slaPageHtml.includes("Pipeline Stage Latency Breakdown"),
      "SLA page renders Stage Waterfall Breakdown"
    );
    assert(
      slaPageHtml.includes("Government Portal Benchmark Leaderboard"),
      "SLA page renders Portal Benchmark Leaderboard"
    );
    assert(
      slaPageHtml.includes("Live Circular SLA Audit Trail"),
      "SLA page renders Live Circular SLA Audit Trail"
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("❌ Exception during Subphase 5.4 test execution:", msg);
    failedTests++;
  } finally {
    console.log("\n🧹 Cleaning up test database records...");
    if (seededNoticeIds.length > 0) {
      await prisma.examUpdate.deleteMany({
        where: { id: { in: seededNoticeIds } },
      });
    }
    console.log("   Cleanup completed.");
  }

  console.log("\n=================================================================");
  console.log(
    `🏁 SUBPHASE 5.4 TEST RUN RESULTS: ${passedTests} PASSED, ${failedTests} FAILED`
  );
  console.log("=================================================================\n");

  if (failedTests > 0) {
    process.exit(1);
  }
}

runSubphase54Tests();
