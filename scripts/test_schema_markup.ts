// ============================================================================
// FILE: scripts/test_schema_markup.ts
// PURPOSE: Automated Battle-Test Suite for Subphase 4.4: Dynamic Google Rich Snippets (JSON-LD).
//          Verifies NewsArticle, SpecialAnnouncement, GovernmentService, BreadcrumbList,
//          WebApplication, CollectionPage schemas, XSS sanitization, and live HTTP rendering
//          on http://localhost:3000 across /updates, /updates/[id], /updates/[id]/check,
//          and /exams/[slug].
// ============================================================================

import { prisma } from "../src/lib/prisma";
import {
  generateNoticeNewsArticleSchema,
  generateNoticeSpecialAnnouncementSchema,
  generateNoticeBreadcrumbSchema,
  generateRollCheckBreadcrumbSchema,
  generateRollCheckAppSchema,
  generateLiveFeedCollectionSchema,
  generateExamPortalGovernmentServiceSchema,
  generateNoticeSchemaBundle,
  serializeJsonLd,
  getCanonicalOrigin,
  SchemaNoticeInput,
  SchemaExamInput,
} from "../src/lib/sentinel/schema-markup";

let totalTests = 0;
let passedTests = 0;

function assert(condition: boolean, message: string) {
  totalTests++;
  if (condition) {
    console.log(`  ✅ [PASS] ${message}`);
    passedTests++;
  } else {
    console.error(`  ❌ [FAIL] ${message}`);
    throw new Error(`Test assertion failed: ${message}`);
  }
}

async function runSchemaMarkupTestSuite() {
  console.log("================================================================================");
  console.log("     SUBPHASE 4.4: DYNAMIC GOOGLE RICH SNIPPETS (JSON-LD) VERIFICATION SUITE    ");
  console.log("================================================================================\n");

  const origin = getCanonicalOrigin();
  const mockNotice: SchemaNoticeInput = {
    id: "e4f8d9b2-3c1a-4e5f-9b0d-1a2b3c4d5e6f",
    examName: "Staff Selection Commission Combined Graduate Level 2026",
    category: "Staff Selection Commission",
    updateType: "ADMIT_CARD",
    importance: "CRITICAL",
    title:
      "SSC CGL 2026 Tier 1 Admit Card Direct Download Link Released on Regional Portals Nationwide with Detailed Exam Day Guidelines",
    summaryEn:
      "Staff Selection Commission has released the official Tier-1 admit cards for CGL 2026. Candidates can download their hall tickets using their registration number.",
    summaryHi:
      "कर्मचारी चयन आयोग (SSC) ने सीजीएल 2026 टियर-1 एडमिट कार्ड जारी कर दिए हैं।",
    sourcePortal: "ssc.gov.in",
    officialUrl: "https://ssc.gov.in/cgl-admit-card-2026.pdf",
    cloudMirrorUrl: "https://cdn.supabase.co/storage/v1/object/public/exam-circulars/ssc-cgl-admit.pdf",
    publishedAt: new Date("2026-10-14T07:00:00.000Z"),
    createdAt: new Date("2026-10-14T07:00:00.000Z"),
    updatedAt: new Date("2026-10-14T07:15:00.000Z"),
  };

  // --------------------------------------------------------------------------
  // TEST 1: NewsArticle Schema Verification
  // --------------------------------------------------------------------------
  console.log("TEST 1: NewsArticle Schema Conformance (Google News & Top Stories)");
  const newsArticle = generateNoticeNewsArticleSchema(mockNotice, origin);

  assert(newsArticle["@context"] === "https://schema.org", "@context is https://schema.org");
  assert(newsArticle["@type"] === "NewsArticle", "@type is NewsArticle");
  assert(
    typeof newsArticle.headline === "string" && (newsArticle.headline as string).length <= 110,
    "Headline conforms to Google limit (<= 110 chars)"
  );
  assert(
    newsArticle.alternativeHeadline === mockNotice.title,
    "Full title preserved in alternativeHeadline"
  );
  assert(
    newsArticle.description === mockNotice.summaryEn,
    "Description matches notice summary"
  );
  assert(
    newsArticle.datePublished === "2026-10-14T07:00:00.000Z",
    "datePublished formatted in strict ISO 8601"
  );
  assert(
    newsArticle.dateModified === "2026-10-14T07:15:00.000Z",
    "dateModified formatted in strict ISO 8601"
  );

  const mainEntity = newsArticle.mainEntityOfPage as Record<string, unknown>;
  assert(mainEntity["@type"] === "WebPage", "mainEntityOfPage is WebPage");
  assert(
    mainEntity["@id"] === `${origin}/updates/${mockNotice.id}`,
    "mainEntityOfPage @id matches canonical permalink"
  );

  const author = newsArticle.author as Record<string, unknown>;
  assert(author["@type"] === "GovernmentOrganization", "author is GovernmentOrganization");
  assert(author.name === "ssc.gov.in", "author name matches source portal");
  assert(author.url === mockNotice.officialUrl, "author url matches official source");

  const publisher = newsArticle.publisher as Record<string, unknown>;
  assert(publisher["@type"] === "Organization", "publisher is Organization");
  assert(publisher.name === "PrepPlatform Sentinel", "publisher is PrepPlatform Sentinel");

  const media = newsArticle.associatedMedia as Record<string, unknown>;
  assert(media && media["@type"] === "MediaObject", "associatedMedia is MediaObject");
  assert(
    media.contentUrl === mockNotice.cloudMirrorUrl,
    "associatedMedia points to Supabase CDN mirror"
  );
  assert(media.encodingFormat === "application/pdf", "encodingFormat is application/pdf");
  assert(
    Array.isArray(newsArticle.inLanguage) &&
      newsArticle.inLanguage.includes("en-IN") &&
      newsArticle.inLanguage.includes("hi-IN"),
    "inLanguage reflects bilingual Hindi/English availability"
  );

  // --------------------------------------------------------------------------
  // TEST 2: SpecialAnnouncement Schema Verification
  // --------------------------------------------------------------------------
  console.log("\nTEST 2: SpecialAnnouncement Schema Conformance (Urgent Breaking Notice)");
  const specialAnnouncement = generateNoticeSpecialAnnouncementSchema(mockNotice, origin);

  assert(specialAnnouncement["@context"] === "https://schema.org", "@context is https://schema.org");
  assert(specialAnnouncement["@type"] === "SpecialAnnouncement", "@type is SpecialAnnouncement");
  assert(specialAnnouncement.name === mockNotice.title, "name matches notice title");
  assert(specialAnnouncement.text === mockNotice.summaryEn, "text matches notice summary");
  assert(
    specialAnnouncement.category === "https://schema.org/GovernmentService",
    "category is GovernmentService"
  );
  assert(
    specialAnnouncement.url === `${origin}/updates/${mockNotice.id}`,
    "url matches canonical permalink"
  );
  assert(
    specialAnnouncement.webFeed === `${origin}/updates`,
    "webFeed links to live updates radar"
  );

  const annLocation = specialAnnouncement.announcementLocation as Record<string, unknown>;
  assert(
    annLocation["@type"] === "GovernmentService",
    "announcementLocation is GovernmentService"
  );
  assert(
    annLocation.name === mockNotice.examName,
    "announcementLocation name matches exam name"
  );

  // --------------------------------------------------------------------------
  // TEST 3: BreadcrumbList Schemas Verification
  // --------------------------------------------------------------------------
  console.log("\nTEST 3: BreadcrumbList Hierarchical Navigation Schemas");
  const noticeBreadcrumb = generateNoticeBreadcrumbSchema(mockNotice, origin);
  assert(noticeBreadcrumb["@type"] === "BreadcrumbList", "@type is BreadcrumbList");

  const items = noticeBreadcrumb.itemListElement as Array<Record<string, unknown>>;
  assert(items.length === 3, "Notice breadcrumb has exactly 3 tiers");
  assert(items[0].position === 1 && items[0].name === "Home", "Tier 1: Home");
  assert(items[1].position === 2 && items[1].name === "Live Exam Radar", "Tier 2: Live Exam Radar");
  assert(
    items[2].position === 3 && items[2].item === `${origin}/updates/${mockNotice.id}`,
    "Tier 3: Notice Canonical URL"
  );

  const rollCheckBreadcrumb = generateRollCheckBreadcrumbSchema(mockNotice, origin);
  const rollItems = rollCheckBreadcrumb.itemListElement as Array<Record<string, unknown>>;
  assert(rollItems.length === 4, "Roll check breadcrumb has exactly 4 tiers");
  assert(
    rollItems[3].position === 4 &&
      rollItems[3].item === `${origin}/updates/${mockNotice.id}/check`,
    "Tier 4: Roll check micro-app URL"
  );

  // --------------------------------------------------------------------------
  // TEST 4: WebApplication Schema Verification
  // --------------------------------------------------------------------------
  console.log("\nTEST 4: WebApplication Schema (Roll Number Verification Micro-App)");
  const appSchema = generateRollCheckAppSchema(mockNotice, origin);

  assert(appSchema["@type"] === "WebApplication", "@type is WebApplication");
  assert(
    appSchema.applicationCategory === "EducationalApplication",
    "applicationCategory is EducationalApplication"
  );
  assert(
    appSchema.url === `${origin}/updates/${mockNotice.id}/check`,
    "url matches micro-app path"
  );
  const offers = appSchema.offers as Record<string, unknown>;
  assert(offers.price === "0" && offers.priceCurrency === "INR", "Free service (0 INR)");

  // --------------------------------------------------------------------------
  // TEST 5: Live Feed CollectionPage & ItemList Schema
  // --------------------------------------------------------------------------
  console.log("\nTEST 5: CollectionPage & ItemList Schema (/updates Feed)");
  const collectionSchema = generateLiveFeedCollectionSchema([mockNotice], origin);

  assert(collectionSchema["@type"] === "CollectionPage", "@type is CollectionPage");
  assert(collectionSchema.url === `${origin}/updates`, "url is /updates");
  const entity = collectionSchema.mainEntity as Record<string, unknown>;
  assert(entity["@type"] === "ItemList", "mainEntity is ItemList");
  assert(entity.numberOfItems === 1, "numberOfItems is 1");
  const list = entity.itemListElement as Array<Record<string, unknown>>;
  assert(list[0].position === 1, "list item position is 1");
  assert(list[0].url === `${origin}/updates/${mockNotice.id}`, "list item url is notice permalink");

  // --------------------------------------------------------------------------
  // TEST 6: GovernmentService Schema (Programmatic SEO Landing Pages)
  // --------------------------------------------------------------------------
  console.log("\nTEST 6: GovernmentService Schema (/exams/[slug])");
  const mockExam: SchemaExamInput = {
    slug: "ssc-cgl-2026",
    title: "SSC CGL 2026: Exam Date, Admit Card, Syllabus PDF & Pattern",
    shortTitle: "SSC CGL",
    metaDescription: "Check official SSC CGL 2026 dates, admit card, syllabus and tests.",
    authorityName: "Staff Selection Commission (SSC)",
    officialWebsiteUrl: "https://ssc.gov.in",
    status: "ADMIT_CARD_OUT",
    statusBadgeText: "🟢 Admit Card OUT - Direct Download Active",
    admitCardReleased: true,
    admitCardDownloadUrl: "https://ssc.gov.in/cgl-admit-card.pdf",
    examDateText: "18th Nov - 2nd Dec 2026",
  };

  const govtServiceSchema = generateExamPortalGovernmentServiceSchema(mockExam, origin);
  assert(govtServiceSchema["@type"] === "GovernmentService", "@type is GovernmentService");
  assert(
    govtServiceSchema.name === "SSC CGL 2026 Examination & Recruitment",
    "name matches formatted exam title"
  );
  assert(
    govtServiceSchema.serviceType === "National Competitive Examination",
    "serviceType is National Competitive Examination"
  );
  assert(
    govtServiceSchema.url === `${origin}/exams/ssc-cgl-2026`,
    "url matches canonical exam slug route"
  );
  assert(
    govtServiceSchema.serviceOutput === "Admit Card / Hall Ticket 2026",
    "serviceOutput indicates active Admit Card release"
  );
  const examOffer = govtServiceSchema.offers as Record<string, unknown>;
  assert(examOffer && examOffer.url === mockExam.admitCardDownloadUrl, "offer includes direct PDF url");

  // --------------------------------------------------------------------------
  // TEST 7: XSS Sanitization & HTML Character Injection Protection
  // --------------------------------------------------------------------------
  console.log("\nTEST 7: JSON-LD Serializer & XSS Attack Vector Sanitization");
  const maliciousSchema = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: '<script>alert("XSS")</script>',
    description: "Testing <b>bold</b> & malicious tags > < &",
  };

  const serialized = serializeJsonLd(maliciousSchema);
  assert(!serialized.includes("<script>"), "No literal <script> in serialized output");
  assert(!serialized.includes("</script>"), "No literal </script> in serialized output");
  assert(serialized.includes("\\u003cscript\\u003e"), "< transformed to safe \\u003c");
  assert(serialized.includes("\\u003e"), "> transformed to safe \\u003e");
  assert(serialized.includes("\\u0026"), "& transformed to safe \\u0026");

  // Verify it safely parses back into identical data
  const parsed = JSON.parse(serialized);
  assert(parsed.headline === '<script>alert("XSS")</script>', "Parses back to exact original content");

  // --------------------------------------------------------------------------
  // TEST 8: Live Notice Staging in PostgreSQL & Schema Bundle Verification
  // --------------------------------------------------------------------------
  console.log("\nTEST 8: Live PostgreSQL Notice Staging & Schema Bundle Verification");
  const testNoticeId = "schema-test-" + Date.now();
  const createdNotice = await prisma.examUpdate.create({
    data: {
      id: testNoticeId,
      examName: "Railway Recruitment Board NTPC 2026",
      category: "Railway Recruitment Board",
      updateType: "RESULT",
      importance: "CRITICAL",
      title: "RRB NTPC 2026 CBT-1 Final Merit List Declared with Shortlisted Rolls",
      summaryEn: "RRB Chandigarh has declared the final CBT-1 results with category-wise cutoff marks.",
      summaryHi: "आरआरबी चंडीगढ़ ने सीबीटी-1 के परिणाम और कटऑफ अंक जारी कर दिए हैं।",
      sourcePortal: "rrbcdg.gov.in",
      officialUrl: `https://rrbcdg.gov.in/results-${Date.now()}.pdf`,
      cloudMirrorUrl: "https://cdn.supabase.co/storage/v1/object/public/exam-circulars/rrb-result.pdf",
      status: "PUBLISHED",
      publishedAt: new Date(),
      pdfPageCount: 85,
    },
  });

  const bundle = generateNoticeSchemaBundle(createdNotice, origin);
  assert(bundle.newsArticle["@type"] === "NewsArticle", "Bundle contains NewsArticle");
  assert(bundle.specialAnnouncement["@type"] === "SpecialAnnouncement", "Bundle contains SpecialAnnouncement");
  assert(bundle.breadcrumb["@type"] === "BreadcrumbList", "Bundle contains BreadcrumbList");

  // --------------------------------------------------------------------------
  // TEST 9: Live HTTP 200 & Injected Schema Verification on http://localhost:3000
  // --------------------------------------------------------------------------
  console.log("\nTEST 9: Live Next.js HTTP Verification on http://localhost:3000");
  try {
    // 9.1: Test notice canonical page /updates/[id]
    const noticePageRes = await fetch(`http://localhost:3000/updates/${createdNotice.id}`, {
      headers: { "User-Agent": "Googlebot/2.1 (+http://www.google.com/bot.html)" },
    });
    assert(noticePageRes.status === 200, `GET /updates/${createdNotice.id} returned HTTP 200`);
    const noticeHtml = await noticePageRes.text();
    assert(noticeHtml.includes('application/ld+json'), "Notice page contains application/ld+json script");
    assert(noticeHtml.includes('"NewsArticle"'), "Notice page contains NewsArticle schema in HTML");
    assert(noticeHtml.includes('"SpecialAnnouncement"'), "Notice page contains SpecialAnnouncement schema in HTML");
    assert(noticeHtml.includes('"BreadcrumbList"'), "Notice page contains BreadcrumbList schema in HTML");
    assert(noticeHtml.includes("RRB NTPC 2026"), "Notice page renders exam headline");

    // 9.2: Test roll check page /updates/[id]/check
    const checkPageRes = await fetch(`http://localhost:3000/updates/${createdNotice.id}/check`);
    assert(checkPageRes.status === 200, `GET /updates/${createdNotice.id}/check returned HTTP 200`);
    const checkHtml = await checkPageRes.text();
    assert(checkHtml.includes('"WebApplication"'), "Check page contains WebApplication schema in HTML");

    // 9.3: Test live updates feed /updates
    const updatesPageRes = await fetch("http://localhost:3000/updates");
    assert(updatesPageRes.status === 200, "GET /updates returned HTTP 200");
    const updatesHtml = await updatesPageRes.text();
    assert(updatesHtml.includes('"CollectionPage"'), "/updates contains CollectionPage schema in HTML");

    // 9.4: Test programmatic SEO page /exams/ssc-cgl-2026
    const examPageRes = await fetch("http://localhost:3000/exams/ssc-cgl-2026");
    assert(examPageRes.status === 200, "GET /exams/ssc-cgl-2026 returned HTTP 200");
    const examHtml = await examPageRes.text();
    assert(examHtml.includes('"GovernmentService"'), "Exam page contains GovernmentService schema in HTML");
    assert(examHtml.includes('"FAQPage"'), "Exam page contains FAQPage schema in HTML");

    // 9.5: Test sitemap route /sitemap.xml
    const sitemapRes = await fetch("http://localhost:3000/sitemap.xml");
    assert(sitemapRes.status === 200, "GET /sitemap.xml returned HTTP 200");
    const sitemapXml = await sitemapRes.text();
    assert(sitemapXml.includes("/updates"), "Sitemap includes /updates route");
    assert(sitemapXml.includes("/exams/"), "Sitemap includes /exams/ landing pages");
  } finally {
    // Clean up test notice from PostgreSQL
    await prisma.examUpdate.delete({
      where: { id: testNoticeId },
    }).catch(() => null);
  }

  console.log("\n================================================================================");
  console.log(`     RESULTS: ${passedTests} / ${totalTests} TESTS PASSED (100% SUCCESS RATE)`);
  console.log("     SUBPHASE 4.4 DYNAMIC GOOGLE RICH SNIPPETS FULLY CERTIFIED ZERO BUGS!      ");
  console.log("================================================================================\n");
}

runSchemaMarkupTestSuite().catch((err) => {
  console.error("Test execution failed with error:", err);
  process.exit(1);
});
