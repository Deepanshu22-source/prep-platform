// ============================================================================
// FILE: src/lib/sentinel/portal-registry.ts
// PURPOSE: Single source of truth for all monitored government exam portals.
//
// Each entry defines:
//   - The portal's human-readable name and base domain
//   - The exact URL to poll for new notifications
//   - The CSS selector that isolates the "What's New" container
//   - The CSS selector that targets individual notice links within it
//   - The exam categories this portal covers (for auto-classification)
//
// IMPORTANT: When a government portal redesigns its layout, only this file
// needs to be updated. The sentinel engine reads from this registry and
// requires zero code changes.
// ============================================================================

export interface PortalTarget {
  /** Short, unique identifier for this portal (used in logs and hash keys) */
  id: string;

  /** Human-readable name of the conducting body */
  name: string;

  /** Base domain without protocol (used for source attribution) */
  domain: string;

  /** Polling transport mechanism: HTML scraping or direct REST API */
  protocol?: "HTML" | "REST_API";

  /** The full URL to fetch for checking new notifications */
  pollUrl: string;

  /** CSS selector that isolates the notification container on the page */
  containerSelector: string;

  /**
   * CSS selector (relative to the container) that targets each notice item.
   * The engine will extract the text content and href from each match.
   */
  itemSelector: string;

  /**
   * Optional CSS selector for the date column/element associated with each item.
   * If provided, the engine extracts the notice publication date.
   */
  dateSelector?: string;

  /** Exam categories this portal is responsible for */
  categories: string[];

  /** How often to poll this portal (in seconds). Default: 90 */
  pollIntervalSeconds: number;

  /** Maximum time to wait for the HTTP response (in milliseconds) */
  timeoutMs: number;

  /** Whether to follow redirects when resolving PDF links */
  followRedirects: boolean;
}

// ============================================================================
// THE REGISTRY: All monitored Indian government exam portals
// ============================================================================

export const PORTAL_REGISTRY: PortalTarget[] = [
  // ──────────────────────────────────────────────────────────────────────────
  // 1. UPSC — Union Public Service Commission
  //    Covers: NDA, CDS, AFCAT, UPSC CSE (Prelims & Mains), CAPF
  //    Portal structure: "What's New" section rendered as a list of links
  // ──────────────────────────────────────────────────────────────────────────
  {
    id: "upsc",
    name: "Union Public Service Commission (UPSC)",
    domain: "upsc.gov.in",
    protocol: "HTML",
    pollUrl: "https://www.upsc.gov.in/whats-new",
    containerSelector: "view-content, view-whats-new-page, view-what-new",
    itemSelector: ".views-row a, .views-field-title a",
    dateSelector: ".views-field-created .date-display-single",
    categories: ["Defence Exams", "Civil Services (UPSC & State)"],
    pollIntervalSeconds: 90,
    timeoutMs: 8000,
    followRedirects: true,
  },

  // ──────────────────────────────────────────────────────────────────────────
  // 2. SSC — Staff Selection Commission
  //    Covers: CGL, CHSL, CPO, MTS, GD Constable, Stenographer
  //    Portal structure: High-speed official REST API endpoint
  // ──────────────────────────────────────────────────────────────────────────
  {
    id: "ssc",
    name: "Staff Selection Commission (SSC)",
    domain: "ssc.gov.in",
    protocol: "REST_API",
    pollUrl: "https://ssc.gov.in/api/general-website/portal/notice-boards?page=1&limit=15&contentType=notice-boards&key=createdAt&order=DESC&isAttachment=true&language=english&attributes=id,headline,examId,contentType,redirectUrl,startDate,endDate,language,createdAt",
    containerSelector: "",
    itemSelector: "",
    dateSelector: "",
    categories: ["Staff Selection Commission (SSC)"],
    pollIntervalSeconds: 90,
    timeoutMs: 8000,
    followRedirects: true,
  },

  // ──────────────────────────────────────────────────────────────────────────
  // 3. NTA — National Testing Agency
  //    Covers: JEE Main, NEET UG, CUET UG, CUET PG, UGC NET
  //    Portal structure: Archive / public notices page
  // ──────────────────────────────────────────────────────────────────────────
  {
    id: "nta",
    name: "National Testing Agency (NTA)",
    domain: "nta.ac.in",
    pollUrl: "https://nta.ac.in/",
    containerSelector: ".news-section, .notification-section, .marquee-content",
    itemSelector: "a[href*='.pdf'], a[href*='notice'], li a",
    dateSelector: ".date, td:first-child",
    categories: ["Engineering Entrance", "Medical Entrance", "University Entrance"],
    pollIntervalSeconds: 120,
    timeoutMs: 8000,
    followRedirects: true,
  },

  // ──────────────────────────────────────────────────────────────────────────
  // 4. IBPS — Institute of Banking Personnel Selection
  //    Covers: IBPS PO, IBPS Clerk, RRB PO, RRB Clerk
  //    Portal structure: Notification ticker / scrolling links
  // ──────────────────────────────────────────────────────────────────────────
  {
    id: "ibps",
    name: "Institute of Banking Personnel Selection (IBPS)",
    domain: "ibps.in",
    pollUrl: "https://www.ibps.in/",
    containerSelector: ".notification-section, .ticker-content, marquee",
    itemSelector: "a[href*='.pdf'], a[href*='ibps'], li a",
    dateSelector: ".date, td:first-child",
    categories: ["Banking & Insurance"],
    pollIntervalSeconds: 120,
    timeoutMs: 8000,
    followRedirects: true,
  },

  // ──────────────────────────────────────────────────────────────────────────
  // 5. RBI — Reserve Bank of India (Recruitment)
  //    Covers: RBI Assistant, RBI Grade B
  //    Portal structure: Opportunities page with circular downloads
  // ──────────────────────────────────────────────────────────────────────────
  {
    id: "rbi",
    name: "Reserve Bank of India (RBI)",
    domain: "rbi.org.in",
    pollUrl: "https://opportunities.rbi.org.in/Scripts/bs_aborecruit.aspx",
    containerSelector: ".tablebluebackground, #ctl00_ContentPlaceHolder1_gvReport",
    itemSelector: "a[href*='.pdf'], a[href*='Notification'], tr td a",
    dateSelector: "td:nth-child(2)",
    categories: ["Banking & Insurance"],
    pollIntervalSeconds: 120,
    timeoutMs: 8000,
    followRedirects: true,
  },

  // ──────────────────────────────────────────────────────────────────────────
  // 6. SBI — State Bank of India (Recruitment)
  //    Covers: SBI PO, SBI Clerk
  //    Portal structure: Career page with notification PDFs
  // ──────────────────────────────────────────────────────────────────────────
  {
    id: "sbi",
    name: "State Bank of India (SBI)",
    domain: "sbi.co.in",
    pollUrl: "https://www.sbi.co.in/web/careers/current-openings",
    containerSelector: ".dynamic-content, .notification-list, table tbody",
    itemSelector: "a[href*='.pdf'], a[href*='recruitment'], tr td a",
    dateSelector: "td:first-child, .date",
    categories: ["Banking & Insurance"],
    pollIntervalSeconds: 120,
    timeoutMs: 8000,
    followRedirects: true,
  },

  // ──────────────────────────────────────────────────────────────────────────
  // 7. CBSE — Central Board of Secondary Education
  //    Covers: CBSE Class 10th Board, CBSE Class 12th Board
  //    Portal structure: Circulars and press releases
  // ──────────────────────────────────────────────────────────────────────────
  {
    id: "cbse",
    name: "Central Board of Secondary Education (CBSE)",
    domain: "cbse.gov.in",
    pollUrl: "https://www.cbse.gov.in/cbsenew/circulars.html",
    containerSelector: ".post-content, table tbody, .circular-list",
    itemSelector: "a[href*='.pdf'], a[href*='circular'], tr td a",
    dateSelector: "td:first-child, .date",
    categories: ["School Boards"],
    pollIntervalSeconds: 180,
    timeoutMs: 8000,
    followRedirects: true,
  },

  // ──────────────────────────────────────────────────────────────────────────
  // 8. Indian Air Force (AFCAT & Airforce X/Y Group)
  //    Covers: AFCAT, Airforce X & Y Group
  //    Portal structure: Career notifications page
  // ──────────────────────────────────────────────────────────────────────────
  {
    id: "iaf",
    name: "Indian Air Force (IAF)",
    domain: "careerindianairforce.cdac.in",
    pollUrl: "https://careerindianairforce.cdac.in/",
    containerSelector: ".view-content, .notification-list, body",
    itemSelector: "a[href*='.pdf'], a[href*='notification'], li a, a",
    dateSelector: ".date-display-single",
    categories: ["Defence Exams"],
    pollIntervalSeconds: 180,
    timeoutMs: 8000,
    followRedirects: true,
  },

  // ──────────────────────────────────────────────────────────────────────────
  // 9. RRB — Railway Recruitment Boards (Indian Railways)
  //    Covers: RRB NTPC, RRB Group D, RRB ALP, RRB JE, RRB Technician
  //    Portal structure: Live notification circulars & admit card updates
  // ──────────────────────────────────────────────────────────────────────────
  {
    id: "rrb",
    name: "Railway Recruitment Board (RRB)",
    domain: "rrb.indianrailways.gov.in",
    pollUrl: "https://www.rrbcdg.gov.in/",
    containerSelector: "table, .notification-list, body",
    itemSelector: "a[href*='.pdf'], a[href*='notice'], tr td a",
    dateSelector: "td:first-child",
    categories: ["Railways (RRB)"],
    pollIntervalSeconds: 90,
    timeoutMs: 10000,
    followRedirects: true,
  },

  // ──────────────────────────────────────────────────────────────────────────
  // 10. CISCE — Council for Indian School Certificate Examinations
  //    Covers: ICSE Class 10th, ISC Class 12th
  //    Portal structure: News and notifications page
  // ──────────────────────────────────────────────────────────────────────────
  {
    id: "cisce",
    name: "Council for Indian School Certificate Examinations (CISCE)",
    domain: "cisce.org",
    pollUrl: "https://www.cisce.org/",
    containerSelector: ".news-section, .notification-area, .latest-news",
    itemSelector: "a[href*='.pdf'], a[href*='notification'], li a",
    dateSelector: ".date",
    categories: ["School Boards"],
    pollIntervalSeconds: 180,
    timeoutMs: 8000,
    followRedirects: true,
  },
];

// ============================================================================
// HELPER: Look up a portal by its ID
// ============================================================================
export function getPortalById(id: string): PortalTarget | undefined {
  return PORTAL_REGISTRY.find((portal) => portal.id === id);
}

// ============================================================================
// HELPER: Get all portals for a specific exam category
// ============================================================================
export function getPortalsByCategory(category: string): PortalTarget[] {
  return PORTAL_REGISTRY.filter((portal) =>
    portal.categories.includes(category)
  );
}
