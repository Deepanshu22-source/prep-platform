const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const syllabusMap = {
  "General Awareness": ["History", "Polity", "Geography", "Economics", "Physics", "Chemistry", "Biology", "Current Affairs", "Demography", "General Awareness"],
  "General Intelligence & Reasoning": ["Reasoning", "Mental Ability", "General Intelligence & Reasoning"],
  "Quantitative Aptitude": ["Mathematics", "Quantitative Aptitude", "Quant"],
  "English Language": ["English", "English Language"]
};

async function main() {
  const phase = await prisma.examPhase.findUnique({ where: { name: 'SSC CHSL (Tier 1)' }});
  if (!phase) return console.log("Phase not found");

  const oldSubjects = await prisma.subject.findMany({ where: { examPhaseId: phase.id }});

  for (const [majorName, minorNames] of Object.entries(syllabusMap)) {
    // 1. Ensure Major Subject exists
    let majorSubject = await prisma.subject.findFirst({
      where: { name: majorName, examPhaseId: phase.id }
    });
    if (!majorSubject) {
      majorSubject = await prisma.subject.create({
        data: { name: majorName, examPhaseId: phase.id }
      });
      console.log(`Created Major Subject: ${majorName}`);
    }

    // 2. Find old subjects that map to this Major Subject
    for (const minorName of minorNames) {
      const oldSubject = oldSubjects.find(s => s.name === minorName && s.id !== majorSubject.id);
      if (oldSubject) {
        // 3. Create a Section under the Major Subject
        let section = await prisma.section.findFirst({
          where: { name: minorName, subjectId: majorSubject.id }
        });
        if (!section) {
          section = await prisma.section.create({
            data: { name: minorName, subjectId: majorSubject.id }
          });
          console.log(`  Created Section: ${minorName} under ${majorName}`);
        }

        // 4. Move all Chapters to this new Section
        await prisma.chapter.updateMany({
          where: { subjectId: oldSubject.id },
          data: { subjectId: majorSubject.id, sectionId: section.id }
        });

        // 5. Move all Questions to this new Subject and Section
        await prisma.question.updateMany({
          where: { subjectId: oldSubject.id },
          data: { subjectId: majorSubject.id, sectionId: section.id }
        });

        console.log(`  Moved all data from ${oldSubject.name} to Section ${section.name}`);

        // 6. Delete old subject safely
        await prisma.subject.delete({ where: { id: oldSubject.id } });
        console.log(`  Deleted old subject: ${oldSubject.name}`);
      }
    }
  }

  // Also handle exact matches that just need Sections created for them
  for (const oldSubject of oldSubjects) {
     const majorKey = Object.keys(syllabusMap).find(k => k === oldSubject.name);
     if (majorKey) {
        // Just create a 'General' section or keep it null
     }
  }

  console.log("Migration Complete!");
}

main().catch(console.error).finally(() => prisma.$disconnect());
