import { NextResponse } from "next/server";
import { getOrGenerateQuestionHint } from "@/actions/autoExplanation";
import { prisma } from "@/lib/prisma";
import { isPlaceholderHint, type QuestionHint } from "@/lib/hintEngine";
import {
  normalizeTutorLanguage,
  type TutorLanguage,
} from "@/lib/ai/indicLanguages";
import {
  checkAiQuota,
  ensureActorUserRow,
  resolveAiActor,
} from "@/lib/ai/usageGuard";

interface CachedVernacularHint {
  hint: QuestionHint;
  createdAt: number;
}

const MAX_HINT_LRU = 180;
const HINT_LRU_TTL_MS = 60 * 60 * 1000; // 1 hour RAM cache -> 0 bytes DB bloat, 0ms repeat hits
const vernacularHintLru = new Map<string, CachedVernacularHint>();

function getCachedHint(key: string): QuestionHint | null {
  const entry = vernacularHintLru.get(key);
  if (!entry) return null;
  if (Date.now() - entry.createdAt > HINT_LRU_TTL_MS) {
    vernacularHintLru.delete(key);
    return null;
  }
  vernacularHintLru.delete(key);
  vernacularHintLru.set(key, entry);
  return entry.hint;
}

function setCachedHint(key: string, hint: QuestionHint): void {
  if (vernacularHintLru.size >= MAX_HINT_LRU) {
    const oldest = vernacularHintLru.keys().next().value;
    if (oldest) vernacularHintLru.delete(oldest);
  }
  vernacularHintLru.set(key, { hint, createdAt: Date.now() });
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const { questionId, guestId, language, force } = body;

    if (!questionId) {
      return NextResponse.json(
        { success: false, error: "questionId is required" },
        { status: 400 }
      );
    }

    const qId = String(questionId);
    const targetLang: TutorLanguage = normalizeTutorLanguage(language);
    const isEnglish = targetLang === "English";
    const forceRegen = Boolean(force);
    const lruKey = `${qId}:${targetLang}`;

    // 1A. Non-English LRU hit -> instant 0ms response, 0 quota burned!
    if (!isEnglish && !forceRegen) {
      const cachedVernacular = getCachedHint(lruKey);
      if (cachedVernacular) {
        return NextResponse.json({
          success: true,
          hint: cachedVernacular,
          source: "vernacular_cache",
        });
      }
    }

    // 1B. English DB hit -> instant 0ms response, 0 quota burned!
    let hasCachedEnglishHint = false;
    if (isEnglish && !forceRegen) {
      const existing = await prisma.question.findUnique({
        where: { id: qId },
        select: { aiExplanation: true },
      });
      const existingHint = (existing?.aiExplanation as any)?.hint;
      hasCachedEnglishHint = Boolean(
        existingHint && !isPlaceholderHint(existingHint)
      );
    }

    // 2. Enforce per-actor daily AI quota when invoking Gemini (works cleanly for both guests & signed-in users)
    let actorDbUserId: string | undefined;
    if (!hasCachedEnglishHint) {
      const actor = await resolveAiActor(req, guestId || null);
      const [quota, dbUserId] = await Promise.all([
        checkAiQuota(actor),
        ensureActorUserRow(actor),
      ]);
      actorDbUserId = dbUserId;
      if (!quota.allowed) {
        return NextResponse.json(
          {
            success: false,
            error: "Daily AI hint quota reached. Resets within 24 hours.",
            quota,
          },
          { status: 429 }
        );
      }
    }

    const res = await getOrGenerateQuestionHint(
      qId,
      forceRegen,
      actorDbUserId,
      targetLang,
      true
    );

    if (!isEnglish && res.success && res.hint) {
      setCachedHint(lruKey, res.hint);
    }

    return NextResponse.json(res);
  } catch (error: any) {
    console.error("API Hint Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Failed to process hint request",
      },
      { status: 500 }
    );
  }
}
