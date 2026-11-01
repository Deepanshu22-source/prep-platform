import { prisma } from "../src/lib/prisma";

interface ExplicitMergeRule {
  examName: string;
  subjectName: string;
  sourceChapter: string; // The stray duplicate
  targetChapter: string; // The canonical chapter with most questions
}

const MERGE_RULES: ExplicitMergeRule[] = [
  // ── JEE MAIN PHYSICS ────────────────────────────────────────────────────────
  { examName: "JEE Main", subjectName: "Physics", sourceChapter: "Dual Nature", targetChapter: "Dual Nature of Matter" },
  { examName: "JEE Main", subjectName: "Physics", sourceChapter: "Dual Nature of Radiation & Matter", targetChapter: "Dual Nature of Matter" },
  { examName: "JEE Main", subjectName: "Physics", sourceChapter: "Electrostatics & Capacitance", targetChapter: "Electrostatics" },
  { examName: "JEE Main", subjectName: "Physics", sourceChapter: "Kinematics & Projectile Motion", targetChapter: "Motion In Two Dimensions" },
  { examName: "JEE Main", subjectName: "Physics", sourceChapter: "Laws of Motion & Friction", targetChapter: "Laws of Motion" },
  { examName: "JEE Main", subjectName: "Physics", sourceChapter: "Motion in 2D", targetChapter: "Motion In Two Dimensions" },
  { examName: "JEE Main", subjectName: "Physics", sourceChapter: "Practical / Experimental Physics", targetChapter: "Experimental Physics" },
  { examName: "JEE Main", subjectName: "Physics", sourceChapter: "Properties of Fluids", targetChapter: "Mechanical Properties of Fluids" },
  { examName: "JEE Main", subjectName: "Physics", sourceChapter: "Thermal Properties", targetChapter: "Thermal Properties of Matter" },

  // ── JEE MAIN MATHEMATICS ────────────────────────────────────────────────────
  { examName: "JEE Main", subjectName: "Mathematics", sourceChapter: "3D Geometry", targetChapter: "Three Dimensional Geometry" },
  { examName: "JEE Main", subjectName: "Mathematics", sourceChapter: "Complex Numbers", targetChapter: "Complex Number" },
  { examName: "JEE Main", subjectName: "Mathematics", sourceChapter: "Conic Sections: Hyperbola", targetChapter: "Hyperbola" },
  { examName: "JEE Main", subjectName: "Mathematics", sourceChapter: "Integral Calculus: Area Under Curves", targetChapter: "Area Under Curves" },
  { examName: "JEE Main", subjectName: "Mathematics", sourceChapter: "Inverse Trigonometric Functions (ITF)", targetChapter: "Inverse Trigonometric Functions" },
  { examName: "JEE Main", subjectName: "Mathematics", sourceChapter: "Limits, Continuity & Differentiability", targetChapter: "Continuity and Differentiability" },
  { examName: "JEE Main", subjectName: "Mathematics", sourceChapter: "Matrices & Determinants", targetChapter: "Matrices" },
  { examName: "JEE Main", subjectName: "Mathematics", sourceChapter: "Permutations & Combinations", targetChapter: "Permutation Combination" },
  { examName: "JEE Main", subjectName: "Mathematics", sourceChapter: "Permutations and Combinations (P&C)", targetChapter: "Permutation Combination" },
  { examName: "JEE Main", subjectName: "Mathematics", sourceChapter: "Quadratic Equations", targetChapter: "Quadratic Equation" },

  // ── JEE MAIN CHEMISTRY ──────────────────────────────────────────────────────
  { examName: "JEE Main", subjectName: "Chemistry", sourceChapter: "Chemical Bonding & Molecular Structure", targetChapter: "Chemical Bonding and Molecular Structure" },
  { examName: "JEE Main", subjectName: "Chemistry", sourceChapter: "d- and f-Block", targetChapter: "d and f Block Elements" },
  { examName: "JEE Main", subjectName: "Chemistry", sourceChapter: "General Organic Chemistry (GOC)", targetChapter: "General Organic Chemistry" },
  { examName: "JEE Main", subjectName: "Chemistry", sourceChapter: "Organic Chemistry: Aldehydes & Ketones", targetChapter: "Aldehydes and Ketones" },
  { examName: "JEE Main", subjectName: "Chemistry", sourceChapter: "Atomic Structure", targetChapter: "Structure of Atom" },
  { examName: "JEE Main", subjectName: "Chemistry", sourceChapter: "Periodic Table", targetChapter: "Classification of Elements and Periodicity in Properties" },
  { examName: "JEE Main", subjectName: "Chemistry", sourceChapter: "Redox Reactions & Electrochemistry", targetChapter: "Redox Reactions" },
  { examName: "JEE Main", subjectName: "Chemistry", sourceChapter: "s Block Elements", targetChapter: "Classification of Elements and Periodicity in Properties" },
  { examName: "JEE Main", subjectName: "Chemistry", sourceChapter: "States of Matter", targetChapter: "Some Basic Concepts of Chemistry" },

  // ── SSC CGL (TIER 1) ────────────────────────────────────────────────────────
  { examName: "SSC CGL (Tier 1)", subjectName: "Quantitative Aptitude", sourceChapter: "Geometry: Circles & Tangents", targetChapter: "Geometry & Mensuration" },
];

async function runUnification() {
  console.log("=================================================================");
  console.log("🛡️  CHAPTER UNIFICATION & DATA INTEGRITY ENGINE");
  console.log("=================================================================\n");

  const initialCount = await prisma.question.count();
  console.log(`Initial Question Count: ${initialCount} (Zero-loss baseline)\n`);

  // 1. Execute explicit question re-mappings
  let movedQuestions = 0;
  for (const rule of MERGE_RULES) {
    const exam = await prisma.examPhase.findFirst({
      where: { name: { contains: rule.examName, mode: "insensitive" } },
      include: {
        subjects: {
          where: { name: { contains: rule.subjectName, mode: "insensitive" } },
          include: { chapters: true }
        }
      }
    });

    if (!exam || !exam.subjects[0]) continue;
    const subject = exam.subjects[0];

    const sourceChapter = subject.chapters.find(c => c.name.toLowerCase() === rule.sourceChapter.toLowerCase());
    const targetChapter = subject.chapters.find(c => c.name.toLowerCase() === rule.targetChapter.toLowerCase());

    if (!sourceChapter || !targetChapter) {
      console.warn(`[SKIP] Could not find pair: "${rule.sourceChapter}" -> "${rule.targetChapter}" in ${rule.examName} > ${rule.subjectName}`);
      continue;
    }

    if (sourceChapter.id === targetChapter.id) continue;

    const count = await prisma.question.count({ where: { chapterId: sourceChapter.id } });
    if (count > 0) {
      const updated = await prisma.question.updateMany({
        where: { chapterId: sourceChapter.id },
        data: { chapterId: targetChapter.id }
      });
      movedQuestions += updated.count;
      console.log(`✅ [MOVED ${updated.count} Qs] "${sourceChapter.name}" -> "${targetChapter.name}" (${rule.examName} > ${rule.subjectName})`);
    }
  }

  console.log(`\nConsolidated ${movedQuestions} stray questions into canonical chapters.\n`);

  // 2. Clean up duplicate SSC CGL subject with 0 questions: "General Intelligence & Reasoning" (with &)
  const duplicateSscSubject = await prisma.subject.findFirst({
    where: {
      name: "General Intelligence & Reasoning",
      examPhase: { name: { contains: "SSC CGL (Tier 1)" } }
    },
    include: {
      chapters: {
        include: { _count: { select: { questions: true } } }
      }
    }
  });

  if (duplicateSscSubject) {
    const totalSubjectQs = duplicateSscSubject.chapters.reduce((acc, c) => acc + c._count.questions, 0);
    if (totalSubjectQs === 0) {
      console.log(`🧹 Removing empty duplicate SSC subject: "${duplicateSscSubject.name}" (${duplicateSscSubject.id})`);
      // Delete its chapters first
      await prisma.chapter.deleteMany({ where: { subjectId: duplicateSscSubject.id } });
      // Delete subject
      await prisma.subject.delete({ where: { id: duplicateSscSubject.id } });
      console.log(`✅ Deleted empty duplicate SSC subject.`);
    }
  }

  // 3. Clean up empty ghost chapters (chapters with 0 questions) across JEE Main, NEET UG, and SSC CGL
  const targetExams = ["JEE Main", "NEET UG", "SSC CGL (Tier 1)"];
  for (const exName of targetExams) {
    const examPhases = await prisma.examPhase.findMany({
      where: { name: { contains: exName, mode: "insensitive" } },
      include: {
        subjects: {
          include: {
            chapters: {
              where: { questions: { none: {} } }
            }
          }
        }
      }
    });

    for (const phase of examPhases) {
      for (const subj of phase.subjects) {
        if (subj.chapters.length > 0) {
          const idsToDelete = subj.chapters.map(c => c.id);
          const delRes = await prisma.chapter.deleteMany({
            where: { id: { in: idsToDelete } }
          });
          console.log(`🧹 [PURGED ${delRes.count} GHOST CHAPTERS] ${phase.name} > ${subj.name}`);
        }
      }
    }
  }

  // 4. Verify Final Database Integrity
  const finalCount = await prisma.question.count();
  console.log(`\n=================================================================`);
  console.log(`VERIFICATION AUDIT:`);
  console.log(`Initial Question Count: ${initialCount}`);
  console.log(`Final Question Count:   ${finalCount}`);
  if (initialCount === finalCount) {
    console.log(`🎉 ZERO DATA LOSS CERTIFIED: EXACT QUESTION PARITY PRESERVED!`);
  } else {
    console.error(`❌ CRITICAL: Question count mismatch! Diff: ${finalCount - initialCount}`);
    process.exit(1);
  }
  console.log(`=================================================================\n`);
}

runUnification()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => process.exit(0));
