import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveExamPhaseRecord } from "@/lib/ai/examResolver";
import { callGeminiJson } from "@/lib/ai/geminiClient";
import {
  checkAiQuota,
  recordAiUsage,
  resolveAiActor,
} from "@/lib/ai/usageGuard";

export interface TopicDeterministicStat {
  chapterId: string;
  chapterName: string;
  subjectName: string;
  attempted: number;
  correct: number;
  wrong: number;
  unattempted: number;
  accuracyPct: number;
  avgTimeSec: number;
  classification: "STRONG" | "MODERATE" | "WEAK" | "LOW_SAMPLE";
}

export interface AiAnalystInsightPayload {
  hasAttempts: boolean;
  resolvedExamName: string;
  metrics: {
    attemptsCount: number;
    totalAnswered: number;
    totalCorrect: number;
    totalWrong: number;
    overallAccuracyPct: number;
    avgTimeSec: number;
    rushedMistakes: number;
    overtimeMistakes: number;
    swapMistakes: number;
  };
  strongTopics: TopicDeterministicStat[];
  weakTopics: TopicDeterministicStat[];
  lowSampleTopics: TopicDeterministicStat[];
  aiNarrative: {
    headline: string;
    diagnosis: string;
    mistakePatterns: string[];
    nextActions: Array<{
      title: string;
      reason: string;
      actionType: "LEARN" | "PRACTICE" | "STUDY_PLAN";
      actionUrl: string;
    }>;
  };
  cached: boolean;
}

const MIN_SAMPLE_FOR_CLASSIFICATION = 3;

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const targetExam = String(body.targetExam || "SSC CGL (Tier 1)").trim();
    const forceRefresh = Boolean(body.forceRefresh);
    const guestId = body.guestId ? String(body.guestId).trim() : undefined;

    const actor = await resolveAiActor(req, guestId);
    const phase = await resolveExamPhaseRecord(targetExam);
    const examName = phase?.name || targetExam;

    // 1. Fetch attempts scoped to this exam phase (or fallback to all attempts for this user if none match phase id)
    let attempts = await prisma.attempt.findMany({
      where: {
        userId: actor.userId,
        ...(phase
          ? {
              telemetry: {
                some: { question: { examPhaseId: phase.id } },
              },
            }
          : {}),
      },
      select: {
        id: true,
        examName: true,
        totalScore: true,
        totalTime: true,
        createdAt: true,
        telemetry: {
          select: {
            timeSpent: true,
            answerSwaps: true,
            isCorrect: true,
            studentAnswer: true,
            question: {
              select: {
                id: true,
                idealTime: true,
                chapterId: true,
                chapter: { select: { id: true, name: true } },
                subject: { select: { id: true, name: true } },
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 40,
    });

    // Cold-start path (0 attempts yet): return deterministic high-weightage syllabus starter brief (0 LLM cost)
    if (attempts.length === 0) {
      const topChapters = phase
        ? await prisma.chapter.findMany({
            where: {
              subject: { examPhaseId: phase.id },
              OR: [{ status: null }, { status: { not: "REMOVED" } }],
            },
            select: {
              id: true,
              name: true,
              subject: { select: { name: true } },
              _count: { select: { questions: true } },
            },
            orderBy: { questions: { _count: "desc" } },
            take: 3,
          })
        : [];

      const coldPayload: AiAnalystInsightPayload = {
        hasAttempts: false,
        resolvedExamName: examName,
        metrics: {
          attemptsCount: 0,
          totalAnswered: 0,
          totalCorrect: 0,
          totalWrong: 0,
          overallAccuracyPct: 0,
          avgTimeSec: 0,
          rushedMistakes: 0,
          overtimeMistakes: 0,
          swapMistakes: 0,
        },
        strongTopics: [],
        weakTopics: [],
        lowSampleTopics: [],
        aiNarrative: {
          headline: `Ready to benchmark your ${examName} baseline`,
          diagnosis: `Complete at least 1 PYQ sprint or mock shift (minimum ${MIN_SAMPLE_FOR_CLASSIFICATION} questions per topic) so the AI Performance Analyst can compute verified weak-topic leaks, speed traps, and negative-mark patterns without guessing.`,
          mistakePatterns: [
            `Minimum ${MIN_SAMPLE_FOR_CLASSIFICATION}-question sample rule active — prevents false weak-topic alerts from single errors.`,
            `Tracks rushed guesses (<10s), overtime traps, and option-swap mistakes automatically.`,
          ],
          nextActions: [
            ...topChapters.slice(0, 2).map((ch) => ({
              title: `Start High-Weightage Drill: ${ch.name}`,
              reason: `${ch._count.questions} official PYQs in ${ch.subject.name}`,
              actionType: "PRACTICE" as const,
              actionUrl: `/exam?type=chapter&chapterId=${encodeURIComponent(
                ch.id
              )}&exam=${encodeURIComponent(examName)}`,
            })),
            {
              title: `Generate Your 7-Day AI Study Plan`,
              reason: `Build a daily ${examName} schedule weighted by PYQ frequency`,
              actionType: "STUDY_PLAN",
              actionUrl: `/study-plan`,
            },
          ],
        },
        cached: true,
      };

      return NextResponse.json({ success: true, report: coldPayload });
    }

    // 2. Deterministic aggregation in TypeScript (100% exact math)
    let totalAnswered = 0;
    let totalCorrect = 0;
    let totalWrong = 0;
    let totalTimeAnswered = 0;
    let rushedMistakes = 0;
    let overtimeMistakes = 0;
    let swapMistakes = 0;

    const chapterMap = new Map<
      string,
      {
        chapterId: string;
        chapterName: string;
        subjectName: string;
        attempted: number;
        correct: number;
        wrong: number;
        unattempted: number;
        timeSum: number;
      }
    >();

    for (const att of attempts) {
      for (const t of att.telemetry) {
        const chId = t.question?.chapterId || "unknown";
        const chName = t.question?.chapter?.name || "General Topic";
        const subjName = t.question?.subject?.name || "General";
        const ideal = t.question?.idealTime || 60;
        const isUnattempted =
          t.studentAnswer === null ||
          t.studentAnswer === undefined ||
          String(t.studentAnswer).trim() === "";

        if (!chapterMap.has(chId)) {
          chapterMap.set(chId, {
            chapterId: chId,
            chapterName: chName,
            subjectName: subjName,
            attempted: 0,
            correct: 0,
            wrong: 0,
            unattempted: 0,
            timeSum: 0,
          });
        }
        const entry = chapterMap.get(chId)!;

        if (isUnattempted) {
          entry.unattempted += 1;
          continue;
        }

        totalAnswered += 1;
        totalTimeAnswered += t.timeSpent || 0;
        entry.attempted += 1;
        entry.timeSum += t.timeSpent || 0;

        if (t.isCorrect) {
          totalCorrect += 1;
          entry.correct += 1;
        } else {
          totalWrong += 1;
          entry.wrong += 1;
          if ((t.timeSpent || 0) <= 10) rushedMistakes += 1;
          if ((t.timeSpent || 0) > ideal) overtimeMistakes += 1;
          if ((t.answerSwaps || 0) >= 1) swapMistakes += 1;
        }
      }
    }

    const overallAccuracyPct =
      totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;
    const avgTimeSec =
      totalAnswered > 0 ? Math.round(totalTimeAnswered / totalAnswered) : 0;

    const allTopicStats: TopicDeterministicStat[] = Array.from(
      chapterMap.values()
    )
      .filter((c) => c.attempted > 0)
      .map((c) => {
        const accuracyPct = Math.round((c.correct / c.attempted) * 100);
        const avgSec = Math.round(c.timeSum / c.attempted);
        let classification: TopicDeterministicStat["classification"] = "MODERATE";
        if (c.attempted < MIN_SAMPLE_FOR_CLASSIFICATION) {
          classification = "LOW_SAMPLE";
        } else if (accuracyPct < 60) {
          classification = "WEAK";
        } else if (accuracyPct >= 75) {
          classification = "STRONG";
        }
        return {
          chapterId: c.chapterId,
          chapterName: c.chapterName,
          subjectName: c.subjectName,
          attempted: c.attempted,
          correct: c.correct,
          wrong: c.wrong,
          unattempted: c.unattempted,
          accuracyPct,
          avgTimeSec: avgSec,
          classification,
        };
      });

    const weakTopics = allTopicStats
      .filter((t) => t.classification === "WEAK")
      .sort((a, b) => a.accuracyPct - b.accuracyPct || b.wrong - a.wrong)
      .slice(0, 4);

    const strongTopics = allTopicStats
      .filter((t) => t.classification === "STRONG")
      .sort((a, b) => b.accuracyPct - a.accuracyPct || b.attempted - a.attempted)
      .slice(0, 4);

    const lowSampleTopics = allTopicStats
      .filter((t) => t.classification === "LOW_SAMPLE")
      .slice(0, 4);

    // 3. Check PostgreSQL cache keyed by exact telemetry state (0 token cost on repeat views!)
    const cacheKey = `${actor.userId}::${phase?.id || examName}::${attempts.length}::${totalAnswered}`;
    if (!forceRefresh) {
      const cachedJob = await prisma.backgroundJob.findFirst({
        where: {
          type: "AI_ANALYST_CACHE",
          message: cacheKey,
          status: "COMPLETED",
        },
        orderBy: { createdAt: "desc" },
      });

      if (cachedJob?.result && typeof cachedJob.result === "object") {
        return NextResponse.json({
          success: true,
          report: {
            ...(cachedJob.result as any),
            cached: true,
          },
        });
      }
    }

    // 4. Generate grounded coaching narrative via Gemini (with deterministic fallback if quota exceeded)
    const quota = await checkAiQuota(actor);
    let aiNarrative: AiAnalystInsightPayload["aiNarrative"] | null = null;

    if (quota.allowed) {
      try {
        const prompt = `You are PrepPlatform AI Performance Analyst for ${examName}.
Analyze ONLY the verified deterministic numbers below (NEVER invent numbers or classify low-sample topics as weak):
- Attempts Analyzed: ${attempts.length}
- Total Answered: ${totalAnswered} (Correct: ${totalCorrect}, Wrong: ${totalWrong}, Overall Accuracy: ${overallAccuracyPct}%, Avg Pace: ${avgTimeSec}s/Q)
- Behavioral Error Counts: Rushed Guesses (<=10s): ${rushedMistakes}, Overtime Wrong: ${overtimeMistakes}, Option-Swap Mistakes: ${swapMistakes}
- Verified Weak Topics (>=3 Qs, <60% acc): ${
          weakTopics
            .map(
              (w) =>
                `${w.chapterName} (${w.accuracyPct}%, ${w.correct}/${w.attempted}, ${w.avgTimeSec}s/Q)`
            )
            .join("; ") || "None yet"
        }
- Verified Strong Topics (>=3 Qs, >=75% acc): ${
          strongTopics
            .map((s) => `${s.chapterName} (${s.accuracyPct}%, ${s.correct}/${s.attempted})`)
            .join("; ") || "None yet"
        }
- Low-Sample Topics (<3 Qs attempted): ${
          lowSampleTopics.map((l) => `${l.chapterName} (${l.attempted} Qs)`).join("; ") ||
          "None"
        }

Return strict JSON:
{
  "headline": "Short 8-12 word coaching headline citing their real accuracy or top priority",
  "diagnosis": "2 concise sentences explaining what is holding their score back and what is working well, citing exact numbers.",
  "mistakePatterns": [
    "1 sharp bullet on speed/rushed/overtime/swap behavior using exact counts",
    "1 sharp bullet on topic concentration or accuracy target"
  ]
}`;

        const res = await callGeminiJson<{
          headline?: string;
          diagnosis?: string;
          mistakePatterns?: string[];
        }>({
          tier: "fast",
          temperature: 0.2,
          maxOutputTokens: 600,
          prompt,
        });

        await recordAiUsage({
          userId: actor.userId,
          endpoint: "ANALYST",
          model: res.modelUsed,
          inputTokens: res.inputTokens,
          outputTokens: res.outputTokens,
          latencyMs: res.latencyMs,
          status: "SUCCESS",
        });

        const nextActions: AiAnalystInsightPayload["aiNarrative"]["nextActions"] = [];
        if (weakTopics[0]) {
          nextActions.push({
            title: `Learn ${weakTopics[0].chapterName} with AI Tutor`,
            reason: `Accuracy is ${weakTopics[0].accuracyPct}% (${weakTopics[0].correct}/${weakTopics[0].attempted} Qs) — fix core concept & shortcut first`,
            actionType: "LEARN",
            actionUrl: `/tutor?mode=TEACH&topic=${encodeURIComponent(
              weakTopics[0].chapterName
            )}`,
          });
          nextActions.push({
            title: `Re-Drill ${weakTopics[0].chapterName} PYQs`,
            reason: `Target 75%+ accuracy under 45s/Q`,
            actionType: "PRACTICE",
            actionUrl: `/exam?type=chapter&chapterId=${encodeURIComponent(
              weakTopics[0].chapterId
            )}&exam=${encodeURIComponent(examName)}`,
          });
        } else if (lowSampleTopics[0]) {
          nextActions.push({
            title: `Complete 10 Qs in ${lowSampleTopics[0].chapterName}`,
            reason: `Only ${lowSampleTopics[0].attempted} Qs solved — reach 3+ Qs to unlock verified mastery`,
            actionType: "PRACTICE",
            actionUrl: `/exam?type=chapter&chapterId=${encodeURIComponent(
              lowSampleTopics[0].chapterId
            )}&exam=${encodeURIComponent(examName)}`,
          });
        }
        nextActions.push({
          title: `Sync Weak Areas into 7-Day AI Study Plan`,
          reason: `Auto-prioritize your ${weakTopics.length || "upcoming"} focus topics by daily study hours`,
          actionType: "STUDY_PLAN",
          actionUrl: `/study-plan`,
        });

        aiNarrative = {
          headline:
            res.data?.headline ||
            `${overallAccuracyPct}% Accuracy across ${totalAnswered} ${examName} Questions`,
          diagnosis:
            res.data?.diagnosis ||
            `You answered ${totalCorrect} of ${totalAnswered} questions correctly at ${avgTimeSec}s/question.`,
          mistakePatterns:
            Array.isArray(res.data?.mistakePatterns) &&
            res.data!.mistakePatterns.length > 0
              ? res.data!.mistakePatterns.slice(0, 3)
              : [
                  `${rushedMistakes} rushed errors (<=10s) and ${overtimeMistakes} overtime errors detected.`,
                ],
          nextActions: nextActions.slice(0, 3),
        };
      } catch (err) {
        console.warn("[AI Performance Analyst] Fallback to deterministic summary:", err);
      }
    }

    if (!aiNarrative) {
      aiNarrative = {
        headline: `${overallAccuracyPct}% Accuracy across ${totalAnswered} Attempted PYQs`,
        diagnosis:
          weakTopics.length > 0
            ? `Your biggest score leak is ${weakTopics[0].chapterName} (${weakTopics[0].accuracyPct}% accuracy across ${weakTopics[0].attempted} Qs). Fixing this chapter first gives the fastest net-score jump.`
            : `Solid ${overallAccuracyPct}% baseline across ${totalAnswered} questions at ${avgTimeSec}s/question. Keep expanding chapter coverage to 3+ questions per topic.`,
        mistakePatterns: [
          `Speed audit: ${rushedMistakes} rushed wrong answers (<=10s) and ${overtimeMistakes} overtime wrong answers.`,
          swapMistakes > 0
            ? `${swapMistakes} mistakes happened after changing your initial option.`
            : `Zero option-swap penalties — your first instinct discipline is steady.`,
        ],
        nextActions: [
          ...(weakTopics[0]
            ? [
                {
                  title: `Learn ${weakTopics[0].chapterName} in AI Tutor`,
                  reason: `${weakTopics[0].accuracyPct}% accuracy (${weakTopics[0].correct}/${weakTopics[0].attempted})`,
                  actionType: "LEARN" as const,
                  actionUrl: `/tutor?mode=TEACH&topic=${encodeURIComponent(
                    weakTopics[0].chapterName
                  )}`,
                },
              ]
            : []),
          {
            title: `Update 7-Day Adaptive Study Plan`,
            reason: `Schedule daily drills around your ${overallAccuracyPct}% accuracy profile`,
            actionType: "STUDY_PLAN",
            actionUrl: `/study-plan`,
          },
        ],
      };
    }

    const fullReport: AiAnalystInsightPayload = {
      hasAttempts: true,
      resolvedExamName: examName,
      metrics: {
        attemptsCount: attempts.length,
        totalAnswered,
        totalCorrect,
        totalWrong,
        overallAccuracyPct,
        avgTimeSec,
        rushedMistakes,
        overtimeMistakes,
        swapMistakes,
      },
      strongTopics,
      weakTopics,
      lowSampleTopics,
      aiNarrative,
      cached: false,
    };

    // Persist cache entry (pruning older cache entries for this user to keep DB tiny!)
    prisma.backgroundJob
      .deleteMany({
        where: {
          type: "AI_ANALYST_CACHE",
          message: { startsWith: `${actor.userId}::` },
        },
      })
      .then(() =>
        prisma.backgroundJob.create({
          data: {
            type: "AI_ANALYST_CACHE",
            status: "COMPLETED",
            progress: 100,
            message: cacheKey,
            result: fullReport as any,
          },
        })
      )
      .catch(() => {});

    return NextResponse.json({ success: true, report: fullReport });
  } catch (error: any) {
    console.error("[POST /api/ai/performance] Error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to generate AI Performance Analysis." },
      { status: 500 }
    );
  }
}
