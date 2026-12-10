import crypto from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { ModelTurnMessage } from "@/lib/ai/modelGateway";
import { normalizeTutorLanguage, type TutorLanguage } from "@/lib/ai/indicLanguages";
import {
  runBoundedTutorAgent,
  type TutorLearnerProfile,
} from "@/lib/ai/tutorAgent";
import {
  checkAiQuota,
  ensureActorUserRow,
  recordAiUsage,
  resolveAiActor,
} from "@/lib/ai/usageGuard";

export type TutorMode = "TEACH" | "EXPLAIN_PYQ" | "PRACTICE";
export type { TutorLanguage };

function unpackStoredSources(raw: any) {
  if (Array.isArray(raw)) {
    return { pyqs: raw, agentTrace: [], widgets: [] };
  }
  if (raw && typeof raw === "object") {
    return {
      pyqs: Array.isArray(raw.pyqs) ? raw.pyqs : [],
      agentTrace: Array.isArray(raw.agentTrace) ? raw.agentTrace : [],
      widgets: Array.isArray(raw.widgets) ? raw.widgets : [],
    };
  }
  return { pyqs: [], agentTrace: [], widgets: [] };
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const guestId = searchParams.get("guestId");
    const conversationId = searchParams.get("conversationId");
    const questionId = searchParams.get("questionId");

    const actor = await resolveAiActor(req, guestId);
    const quota = await checkAiQuota(actor);

    let questionContext: {
      id: string;
      text: string;
      year: number;
      shift: string | null;
      chapterId: string;
      chapter: string;
      subject: string;
      exam: string;
      correctAnswer: string;
      options: { label: string; text: string }[];
    } | null = null;

    if (questionId) {
      const q = await prisma.question.findUnique({
        where: { id: questionId },
        select: {
          id: true,
          text: true,
          year: true,
          shift: true,
          optA: true,
          optB: true,
          optC: true,
          optD: true,
          correctAnswer: true,
          chapter: { select: { id: true, name: true } },
          subject: { select: { name: true } },
          examPhase: { select: { name: true } },
        },
      });
      if (q) {
        const opts: { label: string; text: string }[] = [];
        if (q.optA) opts.push({ label: "A", text: q.optA });
        if (q.optB) opts.push({ label: "B", text: q.optB });
        if (q.optC) opts.push({ label: "C", text: q.optC });
        if (q.optD) opts.push({ label: "D", text: q.optD });
        questionContext = {
          id: q.id,
          text: q.text,
          year: q.year,
          shift: q.shift,
          chapterId: q.chapter.id,
          chapter: q.chapter.name,
          subject: q.subject.name,
          exam: q.examPhase.name,
          correctAnswer: q.correctAnswer,
          options: opts,
        };
      }
    }

    const existingUser = await prisma.user.findUnique({
      where: { id: actor.userId },
      select: { id: true },
    });

    if (!existingUser) {
      return NextResponse.json({
        success: true,
        conversations: [],
        messages: [],
        questionContext,
        quota,
      });
    }

    if (conversationId) {
      const conv = await prisma.aiConversation.findFirst({
        where: { id: conversationId, userId: existingUser.id },
        include: {
          messages: {
            orderBy: { createdAt: "asc" },
          },
        },
      });
      if (!conv) {
        return NextResponse.json(
          { success: false, error: "Conversation not found." },
          { status: 404 }
        );
      }

      const hydratedMessages = conv.messages.map((m) => {
        const unpacked = unpackStoredSources(m.sources);
        return {
          ...m,
          sources: unpacked.pyqs,
          agentTrace: unpacked.agentTrace,
          widgets: unpacked.widgets,
        };
      });

      return NextResponse.json({
        success: true,
        conversation: conv,
        messages: hydratedMessages,
        questionContext,
        quota,
      });
    }

    const conversations = await prisma.aiConversation.findMany({
      where: { userId: existingUser.id },
      orderBy: { updatedAt: "desc" },
      take: 20,
      select: {
        id: true,
        title: true,
        targetExam: true,
        mode: true,
        language: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      conversations,
      questionContext,
      quota,
    });
  } catch (error: any) {
    console.error("[GET /api/ai/tutor] Error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load AI Tutor history." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rawMessage = String(body.message || "").trim();
    const mode: TutorMode = ["TEACH", "EXPLAIN_PYQ", "PRACTICE"].includes(body.mode)
      ? body.mode
      : "TEACH";
    const language: TutorLanguage = normalizeTutorLanguage(body.language);
    const targetExam = String(body.targetExam || "SSC CGL (Tier 1)").trim();
    const conversationId = body.conversationId
      ? String(body.conversationId).trim()
      : null;
    const questionId = body.questionId ? String(body.questionId).trim() : undefined;
    const studentAnswer = body.studentAnswer
      ? String(body.studentAnswer).trim()
      : undefined;
    const imageDataUrl =
      typeof body.imageDataUrl === "string" &&
      body.imageDataUrl.trim().startsWith("data:image/")
        ? body.imageDataUrl.trim()
        : undefined;
    const guestId = body.guestId ? String(body.guestId).trim() : undefined;
    const wantsStream = body.stream === true && !imageDataUrl;

    let learnerProfile: TutorLearnerProfile | undefined;
    if (body.learnerProfile && typeof body.learnerProfile === "object") {
      const rawLp = body.learnerProfile;
      const validStyle = ["AUTO", "BASICS_FIRST", "FAST_SHORTCUT"].includes(
        rawLp.teachingStyle
      )
        ? (rawLp.teachingStyle as TutorLearnerProfile["teachingStyle"])
        : "AUTO";
      const avgPct =
        typeof rawLp.avgMasteryPct === "number" &&
        Number.isFinite(rawLp.avgMasteryPct)
          ? Math.max(0, Math.min(100, Math.round(rawLp.avgMasteryPct)))
          : null;
      const weakList = Array.isArray(rawLp.weakestTopics)
        ? rawLp.weakestTopics
            .filter(
              (t: any) =>
                t &&
                typeof t.chapterName === "string" &&
                typeof t.masteryPct === "number"
            )
            .slice(0, 4)
            .map((t: any) => ({
              chapterName: String(t.chapterName).slice(0, 80),
              masteryPct: Math.max(0, Math.min(100, Math.round(t.masteryPct))),
            }))
        : undefined;
      learnerProfile = {
        avgMasteryPct: avgPct,
        weakestTopics: weakList,
        teachingStyle: validStyle,
      };
    }

    if (!rawMessage && !questionId && !imageDataUrl) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Please enter a question, attach a rough-sheet photo, or select a PYQ to explain.",
        },
        { status: 400 }
      );
    }

    const actor = await resolveAiActor(req, guestId);
    let activeConvId = conversationId;
    const historyTurns: ModelTurnMessage[] = [];

    const [quota, dbUserId, existingConv] = await Promise.all([
      checkAiQuota(actor),
      ensureActorUserRow(actor, targetExam),
      activeConvId
        ? prisma.aiConversation.findFirst({
            where: { id: activeConvId, userId: actor.userId },
            include: {
              messages: {
                orderBy: { createdAt: "desc" },
                take: 6,
              },
            },
          })
        : Promise.resolve(null),
    ]);

    if (!quota.allowed) {
      await recordAiUsage({
        userId: actor.userId,
        endpoint: mode === "EXPLAIN_PYQ" ? "EXPLAIN_PYQ" : "TUTOR",
        model: "rate-limit-guard",
        status: "RATE_LIMITED",
      });
      return NextResponse.json(
        {
          success: false,
          error: actor.isGuest
            ? `Daily guest AI limit reached (${quota.dailyLimit} queries/day). Sign in for 80 daily AI sessions!`
            : `Daily AI Tutor limit reached (${quota.dailyLimit} queries/day). Your quota resets automatically within 24 hours.`,
          quota,
        },
        { status: 429 }
      );
    }

    if (activeConvId) {
      if (existingConv) {
        const ordered = [...existingConv.messages].reverse();
        for (const msg of ordered) {
          historyTurns.push({
            role: msg.role === "assistant" ? "model" : "user",
            text: msg.content.slice(0, 1400),
          });
        }
      } else {
        activeConvId = null;
      }
    }

    // Fast Streaming Path (`stream: true`): emits first token in ~0.7s and delivers `done` before DB write completes
    if (wantsStream) {
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        async start(controller) {
          const sendLine = (obj: Record<string, unknown>) => {
            controller.enqueue(encoder.encode(`${JSON.stringify(obj)}\n`));
          };

          try {
            const agentRes = await runBoundedTutorAgent({
              rawMessage,
              mode,
              language,
              targetExam,
              actorUserId: actor.userId,
              dbUserId,
              questionId,
              studentAnswer,
              imageDataUrl: undefined,
              learnerProfile,
              historyTurns,
              onStreamDelta: (delta) => {
                sendLine({ type: "delta", text: delta });
              },
            });

            const compactSources = agentRes.sources.map((s) => ({
              id: s.id,
              exam: s.exam,
              year: s.year,
              shift: s.shift,
              subject: s.subject,
              chapterId: s.chapterId,
              chapter: s.chapter,
              difficulty: s.difficulty,
              text: s.text.slice(0, 260),
              correctAnswer: s.correctAnswer,
            }));

            const isNewConv = !activeConvId;
            const finalConvId = activeConvId || crypto.randomUUID();
            const finalAssistantMsgId = crypto.randomUUID();
            const updatedQuota = {
              ...quota,
              usedToday: quota.usedToday + 1,
              remaining: Math.max(0, quota.remaining - 1),
            };

            // Deliver final payload to client immediately (0ms wait on DB persistence!)
            sendLine({
              type: "done",
              success: true,
              conversationId: finalConvId,
              messageId: finalAssistantMsgId,
              userPrompt: agentRes.userPrompt,
              answer: agentRes.answer,
              sources: compactSources,
              agentTrace: agentRes.agentTrace,
              widgets: agentRes.widgets,
              contextSufficient: agentRes.contextSufficient,
              resolvedExamName: agentRes.resolvedExamName,
              quota: updatedQuota,
            });

            const titleBase =
              questionId && agentRes.sources[0]
                ? `${agentRes.sources[0].chapter} (${agentRes.sources[0].year} PYQ)`
                : agentRes.userPrompt.replace(/\s+/g, " ").slice(0, 60);

            if (isNewConv) {
              await Promise.all([
                prisma.aiConversation.create({
                  data: {
                    id: finalConvId,
                    userId: dbUserId,
                    targetExam: agentRes.resolvedExamName,
                    mode,
                    language,
                    title: titleBase || "AI Agent Session",
                    messages: {
                      create: [
                        {
                          role: "user",
                          content: agentRes.userPrompt,
                          contextSufficient: agentRes.contextSufficient,
                        },
                        {
                          id: finalAssistantMsgId,
                          role: "assistant",
                          content: agentRes.answer,
                          sources: {
                            pyqs: compactSources,
                            agentTrace: agentRes.agentTrace,
                            widgets: agentRes.widgets,
                          } as any,
                          contextSufficient: agentRes.contextSufficient,
                        },
                      ],
                    },
                  },
                }),
                recordAiUsage({
                  userId: actor.userId,
                  endpoint: mode === "EXPLAIN_PYQ" ? "EXPLAIN_PYQ" : "TUTOR",
                  model: agentRes.modelUsed,
                  inputTokens: agentRes.inputTokens,
                  outputTokens: agentRes.outputTokens,
                  latencyMs: agentRes.latencyMs,
                  status: "SUCCESS",
                }),
              ]);
            } else {
              await Promise.all([
                prisma.aiConversation.update({
                  where: { id: finalConvId },
                  data: { mode, language, updatedAt: new Date() },
                }),
                prisma.aiMessage.create({
                  data: {
                    conversationId: finalConvId,
                    role: "user",
                    content: agentRes.userPrompt,
                    contextSufficient: agentRes.contextSufficient,
                  },
                }),
                prisma.aiMessage.create({
                  data: {
                    id: finalAssistantMsgId,
                    conversationId: finalConvId,
                    role: "assistant",
                    content: agentRes.answer,
                    sources: {
                      pyqs: compactSources,
                      agentTrace: agentRes.agentTrace,
                      widgets: agentRes.widgets,
                    } as any,
                    contextSufficient: agentRes.contextSufficient,
                  },
                }),
                recordAiUsage({
                  userId: actor.userId,
                  endpoint: mode === "EXPLAIN_PYQ" ? "EXPLAIN_PYQ" : "TUTOR",
                  model: agentRes.modelUsed,
                  inputTokens: agentRes.inputTokens,
                  outputTokens: agentRes.outputTokens,
                  latencyMs: agentRes.latencyMs,
                  status: "SUCCESS",
                }),
              ]);
            }
          } catch (streamErr: any) {
            sendLine({
              type: "error",
              error:
                streamErr?.message ||
                "AI Agent encountered a temporary issue. Please try again.",
            });
          } finally {
            controller.close();
          }
        },
      });

      return new Response(stream, {
        headers: {
          "Content-Type": "application/x-ndjson; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          "X-Accel-Buffering": "no",
        },
      });
    }

    // Run Bounded Multi-Tool Agent (Stage 1: Lite Planner + Parallel Tools + Self-Correction -> Stage 3: Flash Synthesis)
    const agentRes = await runBoundedTutorAgent({
      rawMessage,
      mode,
      language,
      targetExam,
      actorUserId: actor.userId,
      dbUserId,
      questionId,
      studentAnswer,
      imageDataUrl,
      learnerProfile,
      historyTurns,
    });

    const compactSources = agentRes.sources.map((s) => ({
      id: s.id,
      exam: s.exam,
      year: s.year,
      shift: s.shift,
      subject: s.subject,
      chapterId: s.chapterId,
      chapter: s.chapter,
      difficulty: s.difficulty,
      text: s.text.slice(0, 260),
      correctAnswer: s.correctAnswer,
    }));

    let assistantMessageId = "";

    if (!activeConvId) {
      const titleBase =
        questionId && agentRes.sources[0]
          ? `${agentRes.sources[0].chapter} (${agentRes.sources[0].year} PYQ)`
          : agentRes.userPrompt.replace(/\s+/g, " ").slice(0, 60);

      // Single nested DB transaction + parallel usage log instead of 2 sequential DB round-trips
      const [createdConv] = await Promise.all([
        prisma.aiConversation.create({
          data: {
            userId: dbUserId,
            targetExam: agentRes.resolvedExamName,
            mode,
            language,
            title: titleBase || "AI Agent Session",
            messages: {
              create: [
                {
                  role: "user",
                  content: agentRes.userPrompt,
                  contextSufficient: agentRes.contextSufficient,
                },
                {
                  role: "assistant",
                  content: agentRes.answer,
                  sources: {
                    pyqs: compactSources,
                    agentTrace: agentRes.agentTrace,
                    widgets: agentRes.widgets,
                  } as any,
                  contextSufficient: agentRes.contextSufficient,
                },
              ],
            },
          },
          include: {
            messages: {
              where: { role: "assistant" },
              select: { id: true },
              take: 1,
            },
          },
        }),
        recordAiUsage({
          userId: actor.userId,
          endpoint: mode === "EXPLAIN_PYQ" ? "EXPLAIN_PYQ" : "TUTOR",
          model: agentRes.modelUsed,
          inputTokens: agentRes.inputTokens,
          outputTokens: agentRes.outputTokens,
          latencyMs: agentRes.latencyMs,
          status: "SUCCESS",
        }),
      ]);
      activeConvId = createdConv.id;
      assistantMessageId = createdConv.messages[0]?.id || `msg-${Date.now()}`;
    } else {
      const [, , assistantMsg] = await Promise.all([
        prisma.aiConversation.update({
          where: { id: activeConvId },
          data: { mode, language, updatedAt: new Date() },
        }),
        prisma.aiMessage.create({
          data: {
            conversationId: activeConvId,
            role: "user",
            content: agentRes.userPrompt,
            contextSufficient: agentRes.contextSufficient,
          },
        }),
        prisma.aiMessage.create({
          data: {
            conversationId: activeConvId,
            role: "assistant",
            content: agentRes.answer,
            sources: {
              pyqs: compactSources,
              agentTrace: agentRes.agentTrace,
              widgets: agentRes.widgets,
            } as any,
            contextSufficient: agentRes.contextSufficient,
          },
        }),
        recordAiUsage({
          userId: actor.userId,
          endpoint: mode === "EXPLAIN_PYQ" ? "EXPLAIN_PYQ" : "TUTOR",
          model: agentRes.modelUsed,
          inputTokens: agentRes.inputTokens,
          outputTokens: agentRes.outputTokens,
          latencyMs: agentRes.latencyMs,
          status: "SUCCESS",
        }),
      ]);
      assistantMessageId = assistantMsg.id;
    }

    const updatedQuota = {
      ...quota,
      usedToday: quota.usedToday + 1,
      remaining: Math.max(0, quota.remaining - 1),
    };

    return NextResponse.json({
      success: true,
      conversationId: activeConvId,
      messageId: assistantMessageId,
      userPrompt: agentRes.userPrompt,
      answer: agentRes.answer,
      sources: compactSources,
      agentTrace: agentRes.agentTrace,
      widgets: agentRes.widgets,
      contextSufficient: agentRes.contextSufficient,
      resolvedExamName: agentRes.resolvedExamName,
      quota: updatedQuota,
    });
  } catch (error: any) {
    console.error("[POST /api/ai/tutor] Error:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          error?.message || "AI Agent encountered a temporary issue. Please try again.",
      },
      { status: 500 }
    );
  }
}
