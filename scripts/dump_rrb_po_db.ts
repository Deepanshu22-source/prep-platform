import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';

const prisma = new PrismaClient();

async function main() {
  const phases = await prisma.examPhase.findMany({
    where: {
      name: { in: ['RRB PO (Prelims)', 'RRB PO (Mains)'] }
    },
    include: {
      subjects: {
        include: { chapters: true }
      },
      _count: { select: { questions: true } }
    }
  });

  fs.writeFileSync('rrb_po_db_structure.json', JSON.stringify(phases, null, 2));
  console.log('Saved rrb_po_db_structure.json:');
  for (const p of phases) {
    console.log(`• Phase: ${p.name} (${p.id}) | Current Qs: ${p._count.questions}`);
    for (const s of p.subjects) {
      console.log(`   - Subject: ${s.name} (${s.chapters.length} chapters)`);
    }
  }
}

main().finally(() => prisma.$disconnect());
