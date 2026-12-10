import { prisma } from "@/lib/prisma";

export const EXAM_ALIAS_MAP: Record<string, string> = {
  "SBI Clerk": "SBI Clerk (Prelims)",
  "IBPS Clerk": "IBPS Clerk (Prelims)",
  "IBPS Clerk Mains": "IBPS Clerk (Mains)",
  "RRB Clerk": "RRB Clerk (Prelims)",
  "RRB Clerk Prelims": "RRB Clerk (Prelims)",
  "IBPS RRB Clerk": "RRB Clerk (Prelims)",
  "RRB PO": "RRB PO (Prelims)",
  "RRB PO Prelims": "RRB PO (Prelims)",
  "IBPS RRB PO": "RRB PO (Prelims)",
  "IBPS RRB PO Prelims": "RRB PO (Prelims)",
  "RRB PO Mains": "RRB PO (Mains)",
  "IBPS RRB PO Mains": "RRB PO (Mains)",
  "RBI Assistant": "RBI Assistant (Prelims)",
  "RBI Assistant Prelims": "RBI Assistant (Prelims)",
  "RBI Assistant Mains": "RBI Assistant (Mains)",
  "SBI PO": "SBI PO (Prelims)",
  "SBI PO Mains": "SBI PO (Mains)",
  "IBPS PO": "IBPS PO (Prelims)",
  "SSC CGL": "SSC CGL (Tier 1)",
  "SSC CHSL": "SSC CHSL (Tier 1)",
  "SSC CPO": "SSC CPO (Paper 1)",
  "CBSE Class 10": "CBSE Class 10th Board",
  "Class 10th Board": "CBSE Class 10th Board",
  "CBSE 10th": "CBSE Class 10th Board",
  "CBSE Class 10th": "CBSE Class 10th Board",
  "CBSE Class 12 Science": "CBSE Class 12th Board (Science)",
  "CBSE Class 12th Board Science": "CBSE Class 12th Board (Science)",
  "CBSE 12th Science": "CBSE Class 12th Board (Science)",
  "CBSE Class 12 Biology": "CBSE Class 12th Board (Science)",
  "CBSE Class 12th Biology": "CBSE Class 12th Board (Science)",
  "CBSE Class 12 Chemistry": "CBSE Class 12th Board (Science)",
  "CBSE Class 12th Chemistry": "CBSE Class 12th Board (Science)",
  "CBSE Class 12 Physics": "CBSE Class 12th Board (Science)",
  "CBSE Class 12th Physics": "CBSE Class 12th Board (Science)",
  "CBSE Class 12 Mathematics": "CBSE Class 12th Board (Science)",
  "CBSE Class 12th Mathematics": "CBSE Class 12th Board (Science)",
  "CBSE Class 12 Maths": "CBSE Class 12th Board (Science)",
  "CBSE Class 12th Maths": "CBSE Class 12th Board (Science)",
  "CBSE Class 12 Commerce": "CBSE Class 12th Board (Commerce)",
  "CBSE Class 12th Board Commerce": "CBSE Class 12th Board (Commerce)",
  "CBSE 12th Commerce": "CBSE Class 12th Board (Commerce)",
  "ISC Class 12": "ISC Class 12th (Science)",
  "ISC Class 12 Science": "ISC Class 12th (Science)",
  "ISC Class 12 Commerce": "ISC Class 12th (Commerce)",
  "ICSE 10th": "ICSE Class 10th",
  "ICSE Class 10": "ICSE Class 10th",
  "NDA": "NDA (Paper 1 - Mathematics)",
  "NDA Paper 1": "NDA (Paper 1 - Mathematics)",
  "NDA (Paper 1)": "NDA (Paper 1 - Mathematics)",
  "NDA Maths": "NDA (Paper 1 - Mathematics)",
  "NDA (Maths)": "NDA (Paper 1 - Mathematics)",
  "NDA Mathematics": "NDA (Paper 1 - Mathematics)",
  "NDA Paper 2": "NDA (Paper 2 - General Ability Test)",
  "NDA (Paper 2)": "NDA (Paper 2 - General Ability Test)",
  "NDA GAT": "NDA (Paper 2 - General Ability Test)",
  "NDA (GAT)": "NDA (Paper 2 - General Ability Test)",
  "NDA General Ability Test": "NDA (Paper 2 - General Ability Test)",
  "Railway RRB NTPC (CBT 1)": "RRB NTPC Graduate (CBT 1)",
  "Railway RRB NTPC (CBT 2)": "RRB NTPC Graduate (CBT 2)",
  "Railway RRB NTPC": "RRB NTPC Graduate (CBT 1)",
  "RRB NTPC": "RRB NTPC Graduate (CBT 1)",
  "RRB NTPC Graduate": "RRB NTPC Graduate (CBT 1)",
  "RRB NTPC Undergraduate": "RRB NTPC Undergraduate (CBT 1)",
  "RRB NTPC UG": "RRB NTPC Undergraduate (CBT 1)",
  "RRB NTPC 12th Pass": "RRB NTPC Undergraduate (CBT 1)",
};

type ResolvedPhaseItem = { id: string; name: string; category: string };

const globalForExamResolver = globalThis as unknown as {
  examPhaseCache?: Map<string, { item: ResolvedPhaseItem; expiresAt: number }>;
};

const examPhaseCache =
  globalForExamResolver.examPhaseCache ||
  new Map<string, { item: ResolvedPhaseItem; expiresAt: number }>();
globalForExamResolver.examPhaseCache = examPhaseCache;

const PHASE_RESOLVE_TTL_MS = 60 * 60 * 1000; // 1 hour RAM cache for static ExamPhase records

export async function resolveExamPhaseRecord(targetExam?: string | null) {
  const rawExam = (targetExam || "SSC CGL (Tier 1)").trim();
  const normalizedTarget = decodeURIComponent(rawExam).replace(/_/g, " ").trim();
  const searchTarget =
    EXAM_ALIAS_MAP[normalizedTarget] ||
    EXAM_ALIAS_MAP[rawExam] ||
    normalizedTarget;

  const hit = examPhaseCache.get(searchTarget);
  if (hit && hit.expiresAt > Date.now()) {
    return hit.item;
  }

  const phase = await prisma.examPhase.findFirst({
    where: {
      OR: [
        { name: searchTarget },
        { name: normalizedTarget },
        { name: rawExam },
        { name: { equals: searchTarget, mode: "insensitive" } },
        { name: { equals: normalizedTarget, mode: "insensitive" } },
        { name: { contains: searchTarget, mode: "insensitive" } },
      ],
    },
    select: {
      id: true,
      name: true,
      category: true,
    },
  });

  if (phase) {
    examPhaseCache.set(searchTarget, {
      item: phase,
      expiresAt: Date.now() + PHASE_RESOLVE_TTL_MS,
    });
    return phase;
  }

  const fallback = await prisma.examPhase.findFirst({
    where: { name: "SSC CGL (Tier 1)" },
    select: { id: true, name: true, category: true },
  });
  if (fallback) {
    examPhaseCache.set(searchTarget, {
      item: fallback,
      expiresAt: Date.now() + PHASE_RESOLVE_TTL_MS,
    });
  }
  return fallback;
}
