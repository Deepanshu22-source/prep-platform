// ============================================================================
// FILE: src/lib/sentinel/metadata-queue.ts
// PURPOSE: Atomic in-process mutex queue for ExamUpdate.pdfMetadata updates.
//          Guarantees that parallel broadcast dispatches (Telegram, WhatsApp,
//          Twitter, Reddit) sequentially merge their metadata without race
//          conditions or clobbering each other's keys.
// ============================================================================

import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";

// Per-ID Promise mutex queue
const updateQueues = new Map<string, Promise<unknown>>();

/**
 * Safely updates the `pdfMetadata` JSON column of an ExamUpdate record by acquiring
 * a per-record queue lock. Concurrent callers wait their turn, always read the latest
 * persisted state from PostgreSQL, apply their patch, and commit before releasing.
 *
 * @param id The ExamUpdate UUID
 * @param updater Pure transformer function that takes current metadata and returns updated metadata
 */
export async function safeUpdateExamMetadata(
  id: string,
  updater: (currentMeta: Record<string, unknown>) => Record<string, unknown>
): Promise<Record<string, unknown>> {
  const previousPromise = updateQueues.get(id) || Promise.resolve();

  let resolveNext: () => void;
  const nextPromise = new Promise<void>((resolve) => {
    resolveNext = resolve;
  });

  updateQueues.set(id, nextPromise);

  try {
    // Wait for previous update on this ID to complete (or catch if it threw)
    await previousPromise.catch(() => {});

    // Always fetch fresh record from DB inside the lock
    const fresh = await prisma.examUpdate.findUnique({
      where: { id },
      select: { pdfMetadata: true }
    });

    const currentMeta = (fresh?.pdfMetadata && typeof fresh.pdfMetadata === "object"
      ? fresh.pdfMetadata
      : {}) as Record<string, unknown>;

    const updatedMeta = updater(currentMeta);

    await prisma.examUpdate.update({
      where: { id },
      data: {
        pdfMetadata: updatedMeta as unknown as Prisma.InputJsonValue
      }
    });

    return updatedMeta;
  } finally {
    resolveNext!();
    if (updateQueues.get(id) === nextPromise) {
      updateQueues.delete(id);
    }
  }
}
