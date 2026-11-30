import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Starting database seed...");

  // 1. Create SSC CGL Exam Phase
  const sscPhase = await prisma.examPhase.upsert({
    where: { name: "SSC CGL (Tier 1)" },
    update: {},
    create: {
      name: "SSC CGL (Tier 1)",
      category: "Staff Selection Commission (SSC)",
    },
  });
  console.log("Created Phase:", sscPhase.name);

  // 2. Create Subjects for SSC CGL
  const subjects = [
    { name: "Quantitative Aptitude" },
    { name: "General Intelligence" },
    { name: "English Comprehension" },
    { name: "General Awareness" },
  ];

  for (const sub of subjects) {
    const subject = await prisma.subject.create({
      data: {
        name: sub.name,
        examPhaseId: sscPhase.id,
      },
    });
    console.log(" Created Subject:", subject.name);

    // Create some chapters for Quant
    if (sub.name === "Quantitative Aptitude") {
      await prisma.chapter.createMany({
        data: [
          { name: "Time, Speed & Distance", subjectId: subject.id },
          { name: "Geometry & Mensuration", subjectId: subject.id },
          { name: "Percentage & Ratio", subjectId: subject.id },
        ],
      });
      console.log("   Created Chapters for Quant");
    }
  }

  // 3. Create UPSC CSE Phase
  const upscPhase = await prisma.examPhase.upsert({
    where: { name: "UPSC CSE (Prelims)" },
    update: {},
    create: {
      name: "UPSC CSE (Prelims)",
      category: "Union Public Service Commission (UPSC)",
    },
  });
  console.log("Created Phase:", upscPhase.name);

  const upscGs = await prisma.subject.create({
    data: { name: "General Studies (GS)", examPhaseId: upscPhase.id },
  });
  const upscCsat = await prisma.subject.create({
    data: { name: "CSAT (Aptitude)", examPhaseId: upscPhase.id },
  });
  await prisma.chapter.createMany({
    data: [
      { name: "History of India (Ancient & Medieval)", subjectId: upscGs.id },
      { name: "Modern Indian History & National Movement", subjectId: upscGs.id },
      { name: "Indian Art, Culture & Heritage", subjectId: upscGs.id },
      { name: "Indian & World Geography", subjectId: upscGs.id },
      { name: "Indian Polity & Governance", subjectId: upscGs.id },
      { name: "Economic & Social Development", subjectId: upscGs.id },
      { name: "Environment, Ecology & Biodiversity", subjectId: upscGs.id },
      { name: "General Science & Technology", subjectId: upscGs.id },
      { name: "Current Events of National & International Importance", subjectId: upscGs.id },
      { name: "Reading Comprehension", subjectId: upscCsat.id },
      { name: "Logical Reasoning & Analytical Ability", subjectId: upscCsat.id },
      { name: "General Mental Ability & Data Interpretation", subjectId: upscCsat.id },
      { name: "Basic Numeracy & Number System", subjectId: upscCsat.id },
      { name: "Decision-Making & Problem Solving", subjectId: upscCsat.id },
    ],
  });
  console.log(" Created Subjects & Chapters for UPSC");

  console.log("Database seeded successfully! 🌱");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
