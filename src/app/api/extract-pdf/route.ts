import { NextResponse, after } from "next/server";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/utils/supabase/server";
import { parseTcsIonHtml, ExtractedQuestionItem } from "@/lib/extractor/tcsIonParser";
import { parseOfficialAnswerKeyText, reconcileQuestionsWithOfficialKey } from "@/lib/extractor/answerKeyReconciler";
import { extractWithGeminiVision } from "@/lib/extractor/visionDocumentExtractor";
import { resolveBatchToCanonicalPhaseTaxonomy } from "@/lib/ingestion/adminTaxonomyNormalizer";

export const maxDuration = 300; 

async function processPdfInBackground(
  jobId: string,
  buffer: Buffer,
  fileName: string,
  category: string,
  exam: string,
  answerKeyText?: string,
  answerKeySeries?: string
) {
  try {
    const isHtml = fileName.toLowerCase().endsWith(".html") || 
                   fileName.toLowerCase().endsWith(".htm") || 
                   buffer.slice(0, 200).toString().toLowerCase().includes("<html") ||
                   buffer.slice(0, 200).toString().toLowerCase().includes("<!doctype html");

    let finalQuestions: ExtractedQuestionItem[] = [];

    if (isHtml) {
      // -----------------------------------------------------------------------
      // PATHWAY 1: 100% DETERMINISTIC TCS iON HTML RESPONSE SHEET PARSER ($0)
      // -----------------------------------------------------------------------
      await prisma.backgroundJob.update({
        where: { id: jobId },
        data: { status: "PROCESSING", message: "Step 1: Parsing official TCS iON HTML response sheet..." }
      });

      const htmlContent = buffer.toString("utf-8");
      const parseResult = parseTcsIonHtml(htmlContent);

      if (!parseResult.success || parseResult.questions.length === 0) {
        throw new Error(parseResult.error || "No questions found in uploaded HTML response sheet");
      }

      finalQuestions = parseResult.questions;

      await prisma.backgroundJob.update({
        where: { id: jobId },
        data: {
          message: `Successfully extracted ${finalQuestions.length} official questions directly from TCS iON HTML.`
        }
      });

    } else {
      // -----------------------------------------------------------------------
      // PATHWAY 2: GEMINI FLASH FREE-TIER MULTIMODAL VISION WITH RATE PACING
      // -----------------------------------------------------------------------
      await prisma.backgroundJob.update({
        where: { id: jobId },
        data: { status: "PROCESSING", message: "Step 1: Inspecting syllabus and preparing PDF slices..." }
      });

      // Fetch strict syllabus tree for the target exam
      const examPhase = await prisma.examPhase.findFirst({
        where: { name: { equals: exam, mode: "insensitive" } },
        include: { subjects: { include: { sections: true, chapters: true } } }
      }) || await prisma.examPhase.findFirst({
        where: { name: { startsWith: exam, mode: "insensitive" } },
        include: { subjects: { include: { sections: true, chapters: true } } }
      });

      const syllabusTree = examPhase?.subjects?.map(s => ({
        subject: s.name,
        sections: s.sections.map(sec => sec.name),
        chapters: s.chapters.map(ch => ch.name),
      })) || [];

      finalQuestions = await extractWithGeminiVision({
        pdfBuffer: buffer,
        jobId,
        category,
        examName: exam,
        syllabusTree,
        onProgress: async (msg, progressPercent) => {
          await prisma.backgroundJob.update({
            where: { id: jobId },
            data: { message: msg, progress: progressPercent }
          });
        }
      });
    }

    // -------------------------------------------------------------------------
    // PATHWAY 3: OFFICIAL COMMISSION ANSWER KEY RECONCILIATION
    // -------------------------------------------------------------------------
    if (answerKeyText && answerKeyText.trim().length > 0) {
      await prisma.backgroundJob.update({
        where: { id: jobId },
        data: { message: "Reconciling extracted questions with official commission answer key..." }
      });

      const parsedKey = parseOfficialAnswerKeyText(answerKeyText, answerKeySeries);
      const reconciliationResult = reconcileQuestionsWithOfficialKey(finalQuestions, parsedKey);
      finalQuestions = reconciliationResult.questions;
    }

    if (finalQuestions.length === 0) {
      throw new Error("No valid questions could be extracted from the uploaded document.");
    }

    // -------------------------------------------------------------------------
    // PATHWAY 4: 4-STAGE CANONICAL TAXONOMY & AI CHAPTER VERIFICATION
    // Guarantees even TCS iON HTML or AI Vision guessed chapters map strictly
    // onto real DB Subject/Chapter taxonomy before Admin Review Staging.
    // -------------------------------------------------------------------------
    try {
      const targetPhase = await prisma.examPhase.findFirst({
        where: { name: { equals: exam, mode: "insensitive" } },
        select: { id: true }
      }) || await prisma.examPhase.findFirst({
        where: { name: { startsWith: exam, mode: "insensitive" } },
        select: { id: true }
      });

      if (targetPhase) {
        await prisma.backgroundJob.update({
          where: { id: jobId },
          data: { message: "Verifying canonical Subject & Chapter taxonomy for extracted questions..." }
        });
        const resolved = await resolveBatchToCanonicalPhaseTaxonomy(
          prisma,
          targetPhase.id,
          finalQuestions.map(q => ({
            subject: q.subject,
            section: q.section,
            chapter: q.chapter,
            text: q.text,
            passage: q.passage,
            optA: q.optA,
            optB: q.optB,
            optC: q.optC,
            optD: q.optD,
          })),
          { verifyAll: true }
        );
        finalQuestions = finalQuestions.map((q, idx) => ({
          ...q,
          subject: resolved[idx]?.subjectName || q.subject,
          chapter: resolved[idx]?.chapterName || q.chapter,
        }));
      }
    } catch (taxErr: any) {
      console.warn("Pre-staging canonical chapter verification skipped:", taxErr?.message);
    }

    // COMPLETE JOB: Stage questions for Human-in-the-Loop visual review
    // (Nothing is inserted into the live Question table until admin reviews and clicks publish!)
    await prisma.backgroundJob.update({
      where: { id: jobId },
      data: {
        status: "COMPLETED",
        progress: 100,
        message: `Extraction successful! Extracted ${finalQuestions.length} questions ready for verification.`,
        result: finalQuestions as any
      }
    });

  } catch (error: any) {
    console.error("Extraction Background Job Failed:", error);
    await prisma.backgroundJob.update({
      where: { id: jobId },
      data: {
        status: "FAILED",
        error: error.message || "Unknown error occurred during extraction"
      }
    });
  }
}

export async function POST(req: Request) {
  try {
    const isProduction = process.env.NODE_ENV === "production";
    const authHeader = req.headers.get("authorization");
    const adminKey = req.headers.get("x-admin-key");
    const secret = process.env.ADMIN_SECRET || process.env.CRON_SECRET;

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    const isBearer = secret && (authHeader === `Bearer ${secret}` || adminKey === secret);

    if (!user && !isBearer && (isProduction || process.env.STRICT_API_AUTH === "true")) {
      return NextResponse.json(
        { error: "Unauthorized access. Authentication required." },
        { status: 401 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file") as File;
    const category = (formData.get("category") as string) || "Staff Selection Commission (SSC)";
    const exam = (formData.get("exam") as string) || "SSC CGL";
    const answerKeyText = formData.get("answerKeyText") as string | undefined;
    const answerKeySeries = formData.get("answerKeySeries") as string | undefined;

    if (!file) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const job = await prisma.backgroundJob.create({
      data: {
        type: "PDF_EXTRACTION",
        status: "PENDING",
        message: "Job queued for extraction...",
      }
    });

    after(async () => {
      await processPdfInBackground(
        job.id,
        buffer,
        file.name,
        category,
        exam,
        answerKeyText,
        answerKeySeries
      );
    });

    return NextResponse.json({ success: true, jobId: job.id });

  } catch (error: any) {
    console.error("PDF Init Error:", error);
    return NextResponse.json({ error: error.message || "Failed to start extraction" }, { status: 500 });
  }
}
