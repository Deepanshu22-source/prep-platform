import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('=======================================================================');
  console.log('🚆 SETTING UP RRB NTPC DATABASE SECTIONS: GRADUATE & UNDERGRADUATE');
  console.log('=======================================================================\n');

  // 1. Locate existing Railway RRB NTPC phases or create them
  const existingCbt1 = await prisma.examPhase.findFirst({
    where: { name: { in: ['Railway RRB NTPC (CBT 1)', 'RRB NTPC Graduate (CBT 1)'] } },
    include: { subjects: { include: { chapters: true } } }
  });

  const existingCbt2 = await prisma.examPhase.findFirst({
    where: { name: { in: ['Railway RRB NTPC (CBT 2)', 'RRB NTPC Graduate (CBT 2)'] } },
    include: { subjects: { include: { chapters: true } } }
  });

  if (!existingCbt1 || !existingCbt2) {
    throw new Error('Existing NTPC CBT 1 or CBT 2 phase not found.');
  }

  // 2. Rename existing to RRB NTPC Graduate (CBT 1 & 2)
  console.log('1. Configuring Graduate Phases...');
  const gradCbt1 = await prisma.examPhase.update({
    where: { id: existingCbt1.id },
    data: { name: 'RRB NTPC Graduate (CBT 1)', category: 'Railways (RRB)' },
    include: { subjects: { include: { chapters: true } } }
  });
  console.log(`   ✅ Phase ID ${gradCbt1.id}: RRB NTPC Graduate (CBT 1)`);

  const gradCbt2 = await prisma.examPhase.update({
    where: { id: existingCbt2.id },
    data: { name: 'RRB NTPC Graduate (CBT 2)', category: 'Railways (RRB)' },
    include: { subjects: { include: { chapters: true } } }
  });
  console.log(`   ✅ Phase ID ${gradCbt2.id}: RRB NTPC Graduate (CBT 2)\n`);

  // 3. Create or Update Undergraduate Phases
  console.log('2. Configuring Undergraduate Phases...');
  let ugCbt1 = await prisma.examPhase.findUnique({
    where: { name: 'RRB NTPC Undergraduate (CBT 1)' },
    include: { subjects: { include: { chapters: true } } }
  });

  if (!ugCbt1) {
    ugCbt1 = await prisma.examPhase.create({
      data: {
        name: 'RRB NTPC Undergraduate (CBT 1)',
        category: 'Railways (RRB)'
      },
      include: { subjects: { include: { chapters: true } } }
    });
    console.log(`   ✨ Created new ExamPhase: RRB NTPC Undergraduate (CBT 1) (ID: ${ugCbt1.id})`);

    // Clone subjects and chapters from gradCbt1
    for (const sub of gradCbt1.subjects) {
      const newSub = await prisma.subject.create({
        data: {
          name: sub.name,
          examPhaseId: ugCbt1.id
        }
      });
      for (const ch of sub.chapters) {
        await prisma.chapter.create({
          data: {
            name: ch.name,
            subjectId: newSub.id,
            status: ch.status
          }
        });
      }
      console.log(`      • Cloned Subject: ${sub.name} (${sub.chapters.length} chapters)`);
    }
  } else {
    console.log(`   ✅ Existing ExamPhase: RRB NTPC Undergraduate (CBT 1) (ID: ${ugCbt1.id})`);
  }

  let ugCbt2 = await prisma.examPhase.findUnique({
    where: { name: 'RRB NTPC Undergraduate (CBT 2)' },
    include: { subjects: { include: { chapters: true } } }
  });

  if (!ugCbt2) {
    ugCbt2 = await prisma.examPhase.create({
      data: {
        name: 'RRB NTPC Undergraduate (CBT 2)',
        category: 'Railways (RRB)'
      },
      include: { subjects: { include: { chapters: true } } }
    });
    console.log(`   ✨ Created new ExamPhase: RRB NTPC Undergraduate (CBT 2) (ID: ${ugCbt2.id})`);

    // Clone subjects and chapters from gradCbt2
    for (const sub of gradCbt2.subjects) {
      const newSub = await prisma.subject.create({
        data: {
          name: sub.name,
          examPhaseId: ugCbt2.id
        }
      });
      for (const ch of sub.chapters) {
        await prisma.chapter.create({
          data: {
            name: ch.name,
            subjectId: newSub.id,
            status: ch.status
          }
        });
      }
      console.log(`      • Cloned Subject: ${sub.name} (${sub.chapters.length} chapters)`);
    }
  } else {
    console.log(`   ✅ Existing ExamPhase: RRB NTPC Undergraduate (CBT 2) (ID: ${ugCbt2.id})`);
  }

  console.log('\n=======================================================================');
  console.log('🎉 ALL 4 RRB NTPC SECTIONS SUCCESSFULLY CONFIGURED IN POSTGRESQL');
  console.log('=======================================================================');
  console.log(`1. RRB NTPC Graduate (CBT 1)      : ${gradCbt1.id}`);
  console.log(`2. RRB NTPC Graduate (CBT 2)      : ${gradCbt2.id}`);
  console.log(`3. RRB NTPC Undergraduate (CBT 1) : ${ugCbt1.id}`);
  console.log(`4. RRB NTPC Undergraduate (CBT 2) : ${ugCbt2.id}`);
}

main()
  .catch((e) => {
    console.error('Fatal Error during section setup:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
