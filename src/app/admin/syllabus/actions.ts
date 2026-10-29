"use server";

import { prisma } from "@/lib/prisma";
import { assertAdminSession } from "@/utils/auth";

export async function getExams() {
  return await prisma.examPhase.findMany({
    orderBy: { name: 'asc' }
  });
}

export async function getSyllabusTree(examName: string) {
  const phase = await prisma.examPhase.findUnique({
    where: { name: examName },
    include: {
      subjects: {
        include: {
          sections: {
            orderBy: { name: 'asc' }
          }
        },
        orderBy: { name: 'asc' }
      }
    }
  });
  return phase?.subjects || [];
}

export async function createSubject(examName: string, subjectName: string) {
  await assertAdminSession();
  const phase = await prisma.examPhase.findUnique({ where: { name: examName } });
  if (!phase) return;
  return await prisma.subject.create({
    data: { name: subjectName, examPhaseId: phase.id }
  });
}

export async function createSection(subjectId: string, sectionName: string) {
  await assertAdminSession();
  return await prisma.section.create({
    data: { name: sectionName, subjectId }
  });
}
