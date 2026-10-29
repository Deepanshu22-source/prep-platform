"use server";

import { prisma } from "@/lib/prisma";
import { assertAdminSession } from "@/utils/auth";
import { revalidatePath } from "next/cache";

function extractBaseExamName(name: string) {
  return name
    .replace(/\s*\((Tier|CBT|Paper)\s*([12]|I{1,3})\)/i, "")
    .replace(/\s*\((Prelims|Mains)\)/i, "")
    .replace(/\s*(Tier[- ]?(1|2|I|II)|Paper[- ]?(1|2|I|II)|CBT[- ]?(1|2)|Prelims|Mains)/i, "")
    .replace(/\s*202[0-9]/g, "")
    .trim();
}

export interface SiblingPhase {
  slug: string;
  name: string;
  label: string;
  active: boolean;
}

// Fetch a specific exam by slug for the dynamic public page, including live syllabus taxonomy
export async function getSeoExamBySlug(slug: string) {
  try {
    let exam = await prisma.seoLandingPage.findUnique({
      where: { slug },
      include: {
        examPhase: {
          include: {
            subjects: {
              include: {
                chapters: true,
                sections: {
                  include: { chapters: true }
                }
              }
            }
          }
        }
      }
    });

    // Fallback: If slug was requested without "-2026" (e.g. "neet-ug" instead of "neet-ug-2026")
    // or with slight variant, automatically match the canonical portal
    if (!exam) {
      exam = await prisma.seoLandingPage.findFirst({
        where: {
          OR: [
            { slug: `${slug}-2026` },
            { slug: slug.replace(/-2026$/, "") },
            { slug: { startsWith: slug } },
            { slug: { contains: slug } }
          ]
        },
        include: {
          examPhase: {
            include: {
              subjects: {
                include: {
                  chapters: true,
                  sections: {
                    include: { chapters: true }
                  }
                }
              }
            }
          }
        }
      });
    }

    if (!exam) return null;

    // Discover sibling phases for multi-tier / multi-stage exams (e.g. Tier 1 <-> Tier 2, Prelims <-> Mains)
    let phaseSiblings: SiblingPhase[] = [];
    try {
      const allPages = await prisma.seoLandingPage.findMany({
        select: { slug: true, shortTitle: true, title: true, examPhase: { select: { name: true } } }
      });
      const baseName = extractBaseExamName(exam.examPhase?.name || exam.shortTitle || exam.title);
      const matching = allPages.filter(p => {
        const pName = p.examPhase?.name || p.shortTitle || p.title;
        return extractBaseExamName(pName) === baseName;
      });

      if (matching.length > 1) {
        matching.sort((a, b) => {
          const aText = (a.examPhase?.name || a.shortTitle || a.title).toLowerCase();
          const bText = (b.examPhase?.name || b.shortTitle || b.title).toLowerCase();
          const getWeight = (t: string) => {
            if (t.includes("tier 1") || t.includes("tier-1") || t.includes("tier-i") || t.includes("paper 1") || t.includes("paper-1") || t.includes("cbt 1") || t.includes("prelims")) return 1;
            if (t.includes("tier 2") || t.includes("tier-2") || t.includes("tier-ii") || t.includes("paper 2") || t.includes("paper-2") || t.includes("cbt 2") || t.includes("mains")) return 2;
            return 3;
          };
          return getWeight(aText) - getWeight(bText);
        });

        const seenKeys = new Set<string>();
        for (const m of matching) {
          const key = (m.examPhase?.name || m.shortTitle).toLowerCase().replace(/[^a-z0-9]/g, "");
          if (seenKeys.has(key)) continue;
          seenKeys.add(key);
          const fullName = m.examPhase?.name || m.shortTitle || m.title;
          let label = fullName.replace(new RegExp(baseName, "i"), "").replace(/[()]/g, "").trim();
          if (!label) label = m.shortTitle;
          phaseSiblings.push({
            slug: m.slug,
            name: fullName,
            label,
            active: m.slug === exam.slug
          });
        }
      }
    } catch (siblingErr) {
      console.error("Error discovering sibling phases:", siblingErr);
    }

    return {
      ...exam,
      phaseSiblings
    };
  } catch (error) {
    console.error("Error fetching SEO Exam:", error);
    return null;
  }
}

// Fetch all exams for the Admin dashboard list
export async function getAllSeoExams() {
  try {
    const exams = await prisma.seoLandingPage.findMany({
      include: {
        examPhase: {
          select: {
            id: true,
            name: true,
            category: true,
            _count: { select: { subjects: true } }
          }
        }
      },
      orderBy: { updatedAt: "desc" }
    });
    return exams;
  } catch (error) {
    console.error("Error fetching all SEO Exams:", error);
    return [];
  }
}

// Fetch all available ExamPhases from DB to link with SEO pages
export async function getExamPhasesForSeo() {
  try {
    return await prisma.examPhase.findMany({
      select: { id: true, name: true, category: true },
      orderBy: { name: "asc" }
    });
  } catch (error) {
    console.error("Error fetching exam phases:", error);
    return [];
  }
}

// Quick 30-second live status & date updater from Admin panel
export async function quickUpdateExamDates(slug: string, updates: {
  status?: string;
  statusBadgeText?: string;
  admitCardReleased?: boolean;
  admitCardReleaseDate?: string;
  admitCardDownloadUrl?: string;
  examDateText?: string;
  applicationStartText?: string;
  applicationEndText?: string;
  resultDateText?: string;
}) {
  try {
    await assertAdminSession();
    const updated = await prisma.seoLandingPage.update({
      where: { slug },
      data: {
        ...updates,
        updatedAt: new Date()
      }
    });

    try {
      revalidatePath(`/exams/${slug}`);
      revalidatePath("/sitemap.xml");
      revalidatePath("/admin/seo");
    } catch {
      // Ignored outside Next.js request context
    }

    return { success: true, exam: updated };
  } catch (error: any) {
    console.error("Error in quickUpdateExamDates:", error);
    return { success: false, error: error.message };
  }
}

// Create or Full Update an exam from the Admin dashboard
export async function upsertSeoExam(data: {
  slug: string;
  title: string;
  shortTitle: string;
  metaDescription: string;
  about: string;
  authorityName?: string;
  officialWebsiteUrl?: string;
  status?: string;
  statusBadgeText?: string;
  admitCardReleased?: boolean;
  admitCardReleaseDate?: string;
  admitCardDownloadUrl?: string;
  admitCardSteps?: any;
  documentsRequired?: any;
  notificationDateText?: string;
  applicationStartText?: string;
  applicationEndText?: string;
  examDateText?: string;
  resultDateText?: string;
  vacancies?: string;
  dates?: any;
  fees?: any;
  eligibility?: any;
  syllabus?: any;
  faqs?: any;
  examPhaseId?: string;
}) {
  try {
    await assertAdminSession();
    const exam = await prisma.seoLandingPage.upsert({
      where: { slug: data.slug },
      update: {
        ...data,
        updatedAt: new Date()
      },
      create: data
    });

    try {
      revalidatePath(`/exams/${data.slug}`);
      revalidatePath("/sitemap.xml");
      revalidatePath("/admin/seo");
    } catch {
      // Ignored outside Next.js request context
    }

    return { success: true, exam };
  } catch (error: any) {
    console.error("Error saving SEO Exam:", error);
    return { success: false, error: error.message };
  }
}
