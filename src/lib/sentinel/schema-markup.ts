// ============================================================================
// FILE: src/lib/sentinel/schema-markup.ts
// PURPOSE: Dynamic Google Rich Snippets (JSON-LD) Generator conforming to
//          Google Search & Discover specifications:
//          - NewsArticle (for fast indexing in Google News & Top Stories)
//          - SpecialAnnouncement (for urgent government circulars & dates)
//          - GovernmentService (for official examination & recruitment portals)
//          - BreadcrumbList (for hierarchical SERP breadcrumb paths)
//          - WebApplication (for instant roll number qualification tool)
//          - CollectionPage / ItemList (for live updates radar feed)
// ============================================================================

export interface SchemaNoticeInput {
  id: string;
  examName: string;
  category: string;
  updateType: string;
  importance?: string;
  title: string;
  summaryEn: string;
  summaryHi?: string | null;
  sourcePortal: string;
  officialUrl: string;
  cloudMirrorUrl?: string | null;
  publishedAt?: Date | string | null;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

export interface SchemaExamInput {
  slug: string;
  title: string;
  shortTitle: string;
  metaDescription?: string | null;
  authorityName?: string | null;
  officialWebsiteUrl?: string | null;
  status?: string;
  statusBadgeText?: string | null;
  admitCardReleased?: boolean;
  admitCardDownloadUrl?: string | null;
  examDateText?: string | null;
  notificationDateText?: string | null;
}

/**
 * Returns canonical site origin without trailing slash.
 */
export function getCanonicalOrigin(): string {
  const envUrl = process.env.NEXT_PUBLIC_APP_URL || "https://prepplatform.in";
  return envUrl.replace(/\/+$/, "");
}

/**
 * Safely serializes an object into a JSON-LD string ready to be embedded
 * inside <script type="application/ld+json">, escaping HTML special characters
 * to avoid XSS and parsing errors.
 */
export function serializeJsonLd(schema: unknown): string {
  const json = JSON.stringify(schema, null, 2);
  return json
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

/**
 * Generates Schema.org NewsArticle JSON-LD for a published government notice.
 * Conforms to Google News and Google Discover requirements.
 */
export function generateNoticeNewsArticleSchema(
  notice: SchemaNoticeInput,
  origin: string = getCanonicalOrigin()
): Record<string, unknown> {
  const permalink = `${origin}/updates/${notice.id}`;
  const pubDate = notice.publishedAt
    ? new Date(notice.publishedAt).toISOString()
    : new Date().toISOString();
  const modDate = notice.updatedAt
    ? new Date(notice.updatedAt).toISOString()
    : pubDate;

  // Google recommends headlines <= 110 characters
  const rawHeadline = notice.title.trim();
  const headline =
    rawHeadline.length > 110
      ? `${rawHeadline.substring(0, 107)}...`
      : rawHeadline;

  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline,
    description: notice.summaryEn.trim(),
    datePublished: pubDate,
    dateModified: modDate,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": permalink,
    },
    author: {
      "@type": "GovernmentOrganization",
      name: notice.sourcePortal || notice.examName,
      url: notice.officialUrl,
    },
    publisher: {
      "@type": "Organization",
      name: "PrepPlatform Sentinel",
      url: origin,
      logo: {
        "@type": "ImageObject",
        url: `${origin}/icons/icon-512x512.png`,
      },
    },
    image: [
      `${origin}/icons/icon-512x512.png`,
      `${origin}/og-exam-notice.png`,
    ],
    articleSection: notice.category || notice.updateType,
    inLanguage: notice.summaryHi ? ["en-IN", "hi-IN"] : ["en-IN"],
    isAccessibleForFree: true,
  };

  if (rawHeadline.length > 110) {
    schema.alternativeHeadline = rawHeadline;
  }

  if (notice.cloudMirrorUrl || notice.officialUrl) {
    schema.associatedMedia = {
      "@type": "MediaObject",
      contentUrl: notice.cloudMirrorUrl || notice.officialUrl,
      encodingFormat: "application/pdf",
    };
  }

  return schema;
}

/**
 * Generates Schema.org SpecialAnnouncement JSON-LD.
 * Used by Google for breaking official announcements, admit card releases,
 * schedule changes, and public government notices.
 */
export function generateNoticeSpecialAnnouncementSchema(
  notice: SchemaNoticeInput,
  origin: string = getCanonicalOrigin()
): Record<string, unknown> {
  const permalink = `${origin}/updates/${notice.id}`;
  const datePosted = notice.publishedAt
    ? new Date(notice.publishedAt).toISOString()
    : new Date().toISOString();

  // Expiry defaults to 60 days after publication
  const postDateObj = new Date(datePosted);
  const expiresDate = new Date(
    postDateObj.getTime() + 60 * 24 * 60 * 60 * 1000
  ).toISOString();

  return {
    "@context": "https://schema.org",
    "@type": "SpecialAnnouncement",
    name: notice.title.trim(),
    text: notice.summaryEn.trim(),
    datePosted,
    expires: expiresDate,
    category: "https://schema.org/GovernmentService",
    url: permalink,
    announcementLocation: {
      "@type": "GovernmentService",
      name: notice.examName,
      serviceType: "National Competitive Examination",
      provider: {
        "@type": "GovernmentOrganization",
        name: notice.sourcePortal || notice.category,
      },
    },
    webFeed: `${origin}/updates`,
  };
}

/**
 * Generates BreadcrumbList for a specific notice detail page.
 */
export function generateNoticeBreadcrumbSchema(
  notice: SchemaNoticeInput,
  origin: string = getCanonicalOrigin()
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: `${origin}`,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Live Exam Radar",
        item: `${origin}/updates`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: notice.examName,
        item: `${origin}/updates/${notice.id}`,
      },
    ],
  };
}

/**
 * Generates BreadcrumbList for the Roll Number Check micro-app.
 */
export function generateRollCheckBreadcrumbSchema(
  notice: SchemaNoticeInput,
  origin: string = getCanonicalOrigin()
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: `${origin}`,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Live Exam Radar",
        item: `${origin}/updates`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: notice.examName,
        item: `${origin}/updates/${notice.id}`,
      },
      {
        "@type": "ListItem",
        position: 4,
        name: "Instant Roll Number Check",
        item: `${origin}/updates/${notice.id}/check`,
      },
    ],
  };
}

/**
 * Generates WebApplication schema for the Roll Number Check micro-app.
 */
export function generateRollCheckAppSchema(
  notice: SchemaNoticeInput,
  origin: string = getCanonicalOrigin()
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: `Instant Roll Number Finder - ${notice.examName}`,
    description: `Zero-wait qualification search for ${notice.title} without downloading massive multi-megabyte PDF files.`,
    url: `${origin}/updates/${notice.id}/check`,
    applicationCategory: "EducationalApplication",
    operatingSystem: "All",
    browserRequirements: "Requires JavaScript. Requires HTML5.",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "INR",
    },
  };
}

/**
 * Generates CollectionPage / ItemList schema for the /updates live feed.
 */
export function generateLiveFeedCollectionSchema(
  notices: SchemaNoticeInput[],
  origin: string = getCanonicalOrigin()
): Record<string, unknown> {
  const topNotices = notices.slice(0, 30);
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Live Government Exam Circulars, Results & Admit Cards 2026",
    description:
      "Real-time official notifications, admit card downloads, and verified results directly from government conducting bodies.",
    url: `${origin}/updates`,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: topNotices.length,
      itemListElement: topNotices.map((n, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        name: n.title,
        url: `${origin}/updates/${n.id}`,
      })),
    },
  };
}

/**
 * Generates GovernmentService schema for Programmatic SEO Landing Pages (/exams/[slug]).
 */
export function generateExamPortalGovernmentServiceSchema(
  exam: SchemaExamInput,
  origin: string = getCanonicalOrigin()
): Record<string, unknown> {
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "GovernmentService",
    name: `${exam.shortTitle} 2026 Examination & Recruitment`,
    serviceType: "National Competitive Examination",
    description:
      exam.metaDescription ||
      `Official portal for ${exam.title} schedule, admit card, syllabus, and results.`,
    url: `${origin}/exams/${exam.slug}`,
    provider: {
      "@type": "GovernmentOrganization",
      name: exam.authorityName || "Government Examination Authority",
      url: exam.officialWebsiteUrl || undefined,
    },
    serviceOperator: {
      "@type": "GovernmentOrganization",
      name: exam.authorityName || "Government Examination Authority",
    },
  };

  if (exam.admitCardReleased && exam.admitCardDownloadUrl) {
    schema.serviceOutput = "Admit Card / Hall Ticket 2026";
    schema.offers = {
      "@type": "Offer",
      price: "0",
      priceCurrency: "INR",
      url: exam.admitCardDownloadUrl,
    };
  }

  return schema;
}

/**
 * Generates a bundle of all primary schemas for a notice detail page.
 */
export function generateNoticeSchemaBundle(
  notice: SchemaNoticeInput,
  origin: string = getCanonicalOrigin()
): {
  newsArticle: Record<string, unknown>;
  specialAnnouncement: Record<string, unknown>;
  breadcrumb: Record<string, unknown>;
} {
  return {
    newsArticle: generateNoticeNewsArticleSchema(notice, origin),
    specialAnnouncement: generateNoticeSpecialAnnouncementSchema(notice, origin),
    breadcrumb: generateNoticeBreadcrumbSchema(notice, origin),
  };
}
