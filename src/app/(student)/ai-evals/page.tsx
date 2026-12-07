"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Cpu,
  Database,
  Globe,
  IndianRupee,
  Loader2,
  Mic,
  ShieldCheck,
  Sparkles,
  Volume2,
  XCircle,
  Zap,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { AppleBadge, AppleCard } from "@/components/ui";
import { INDIC_LANGUAGES } from "@/lib/ai/indicLanguages";
import {
  getSavedVoiceEngine,
  setSavedVoiceEngine,
  speakVernacularText,
  stopActiveSpeech,
  type VoiceEngineMode,
} from "@/lib/ai/speechClient";

interface EvalsData {
  generatedAt: string;
  kpis: {
    totalVerifiedPyqs: number;
    activeIndianExams: number;
    supportedLanguagesCount: number;
    publishedOfficialCirculars: number;
    totalAiCalls: number;
    overallAvgLatencyMs: number;
    groundingRatePct: number;
    helpfulRatePct: number;
    totalFeedbackCount: number;
    totalSpendInr: number;
    avgCostPerTurnInr: number;
  };
  providers: {
    sarvamStt: {
      name: string;
      status: string;
      languages: string;
      rateLabel: string;
    };
    sarvamTts: {
      name: string;
      status: string;
      languages: string;
      rateLabel: string;
    };
    boundedAgent: {
      name: string;
      status: string;
      tools: string[];
      rateLabel: string;
    };
  };
  endpointsBreakdown: Array<{
    endpoint: string;
    calls: number;
    avgLatencyMs: number;
    inputTokens: number;
    outputTokens: number;
    totalCostInr: number;
    avgCostPerCallInr: number;
  }>;
  benchmark?: {
    benchmarkVersion: string;
    executedAt: string;
    reproduceCommand: string;
    totalCases: number;
    passedCases: number;
    overallPassRatePct: number;
    methodology: string;
    knownLimitations: string[];
    suites: Array<{
      suiteId: string;
      title: string;
      description: string;
      totalCases: number;
      passedCases: number;
      passRatePct: number;
      medianLatencyMs: number;
      avgLatencyMs: number;
    }>;
    cases: Array<{
      id: string;
      suite: string;
      language: string;
      promptSummary: string;
      passed: boolean;
      latencyMs: number;
      evidenceNote: string;
    }>;
  };
}

export default function AiEvalsObservatoryPage() {
  const [data, setData] = useState<EvalsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [voiceEngine, setVoiceEngine] = useState<VoiceEngineMode>("sarvam_hd");
  const [testingLang, setTestingLang] = useState<string | null>(null);
  const [showAllCases, setShowAllCases] = useState(false);

  useEffect(() => {
    setVoiceEngine(getSavedVoiceEngine());
    fetch("/api/ai/evals")
      .then((r) => r.json())
      .then((res) => {
        if (res?.success) setData(res);
      })
      .catch(() => {})
      .finally(() => setLoading(false));

    return () => {
      stopActiveSpeech();
    };
  }, []);

  const handleEngineSwitch = (mode: VoiceEngineMode) => {
    setVoiceEngine(mode);
    setSavedVoiceEngine(mode);
  };

  const handleTestVoiceSample = async (langId: (typeof INDIC_LANGUAGES)[number]["id"]) => {
    if (testingLang === langId) {
      stopActiveSpeech();
      setTestingLang(null);
      return;
    }

    const samples: Record<string, string> = {
      English:
        "Shortcut: When distance is constant, speed ratio $3:4$ means time ratio is $4:3$.",
      Hindi:
        "शॉर्टकट ट्रिक: जब दूरी समान हो, तो चाल का अनुपात $3:4$ होने पर समय का अनुपात $4:3$ होता है।",
      Hinglish:
        "Topper trick: Jab distance constant ho, toh speed ratio $3:4$ ka ulta time ratio $4:3$ hota hai.",
      Bhojpuri:
        "रउआ देखीं एकदम आसान ट्रिक बा: जब दूरी बराबर होखे, त चाल के अनुपात $3:4$ से समय के अनुपात $4:3$ हो जाला।",
      Awadhi:
        "देखीं भइया एकदम सरल ट्रिक हवै: जब दूरी बराबर होय, तौ चाल के अनुपात $3:4$ से समय के अनुपात $4:3$ होइ जात हवै।",
      Urdu:
        "آسان شارٹ کٹ ٹرک: جب فاصلہ یکساں ہو، تو رفتار کی نسبت $3:4$ ہونے پر وقت کی نسبت $4:3$ ہو جاتی ہے۔",
      Marathi:
        "सोपी युक्ती: जेव्हा अंतर समान असते, तेव्हा वेगाचे गुणोत्तर $3:4$ असल्यास वेळेचे गुणोत्तर $4:3$ होते.",
      Bengali:
        "শর্টকাট ট্রিক: দূরত্ব স্থির থাকলে গতিবেগের অনুপাত $3:4$ হলে সময়ের অনুপাত $4:3$ হয়।",
      Tamil:
        "எளிய வழிமுறை: தூரம் மாறாமல் இருந்தால், வேக விகிதம் $3:4$ எனில் நேர விகிதம் $4:3$ ஆகும்.",
      Telugu:
        "సులభమైన ట్రిక్: దూరం స్థిరంగా ఉన్నప్పుడు, వేగ నిష్పత్తి $3:4$ అయితే సమయ నిష్పత్తి $4:3$ అవుతుంది.",
      Gujarati:
        "સરળ ટ્રિક: જ્યારે અંતર સમાન હોય, ત્યારે ઝડપનો ગુણોત્તર $3:4$ હોય તો સમયનો ગુણોત્તર $4:3$ થાય છે.",
      Kannada:
        "ಸುಲಭ ಟ್ರಿಕ್: ದೂರ ಸ್ಥಿರವಾಗಿದ್ದಾಗ, ವೇಗದ ಅನುಪಾತ $3:4$ ಇದ್ದರೆ ಸಮಯದ ಅನುಪಾತ $4:3$ ಆಗುತ್ತದೆ.",
      Malayalam:
        "എളുപ്പവഴി: ദൂരം തുല്യമായിരിക്കുമ്പോൾ വേഗതയുടെ അനുപാതം $3:4$ ആണെങ്കിൽ സമയത്തിന്റെ അനുപാതം $4:3$ ആയിരിക്കും.",
      Odia:
        "ସହଜ ଟ୍ରିକ୍: ଯେତେବେଳେ ଦୂରତା ସମାନ ରହେ, ବେଗର ଅନୁପାତ $3:4$ ହେଲେ ସମୟର ଅନୁପାତ $4:3$ ହୁଏ।",
      Punjabi:
        "ਆਸਾਨ ਟ੍ਰਿਕ: ਜਦੋਂ ਦੂਰੀ ਬਰਾਬਰ ਹੋਵੇ, ਤਾਂ ਚਾਲ ਦਾ ਅਨੁਪਾਤ $3:4$ ਹੋਣ ਤੇ ਸਮੇਂ ਦਾ ਅਨੁਪਾਤ $4:3$ ਹੁੰਦਾ ਹੈ।",
    };

    setTestingLang(langId);
    await speakVernacularText({
      text: samples[langId] || samples.English,
      language: langId,
      forceLocal: voiceEngine === "local_free",
      onEnd: () => setTestingLang((curr) => (curr === langId ? null : curr)),
    });
  };

  return (
    <div className="max-w-4xl mx-auto py-1 pb-24 space-y-5 font-sans">
      {/* 1. Header */}
      <div className="flex items-start sm:items-center justify-between gap-3 flex-wrap pb-4 border-b border-zinc-200/80 dark:border-white/[0.06]">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href="/tutor"
              className="w-8 h-8 rounded-xl bg-zinc-100 dark:bg-white/[0.06] border border-zinc-200 dark:border-white/[0.08] flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:opacity-80 transition-opacity shrink-0"
              aria-label="Back to AI Tutor"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
              AI Evals &amp; Bharat Telemetry
            </h1>
            <AppleBadge variant="emerald" size="sm" dot>
              Live PostgreSQL
            </AppleBadge>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Real-time grounding, latency, regional speech stack, and INR unit economics across PrepPlatform.
          </p>
        </div>

        {/* Global Voice Engine Preference Switch */}
        <div className="inline-flex items-center p-1 rounded-xl bg-zinc-100 dark:bg-white/[0.05] border border-zinc-200/80 dark:border-white/[0.08]">
          <button
            type="button"
            onClick={() => handleEngineSwitch("sarvam_hd")}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              voiceEngine === "sarvam_hd"
                ? "bg-white dark:bg-emerald-500 text-zinc-950 shadow-2xs"
                : "text-zinc-500 dark:text-zinc-400"
            }`}
          >
            Sarvam HD
          </button>
          <button
            type="button"
            onClick={() => handleEngineSwitch("local_free")}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              voiceEngine === "local_free"
                ? "bg-white dark:bg-emerald-500 text-zinc-950 shadow-2xs"
                : "text-zinc-500 dark:text-zinc-400"
            }`}
          >
            ₹0 Local Saver
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-xs text-zinc-500">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
          <span>Aggregating live PostgreSQL telemetry...</span>
        </div>
      ) : data ? (
        <>
          {/* 2. 4 Bento KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <AppleCard padding="sm" className="space-y-1">
              <div className="flex items-center justify-between text-zinc-400">
                <span className="text-[10px] font-mono uppercase font-bold">
                  Verified PYQs
                </span>
                <Database className="w-3.5 h-3.5 text-emerald-500" />
              </div>
              <div className="text-lg sm:text-xl font-extrabold font-mono text-zinc-900 dark:text-white">
                {data.kpis.totalVerifiedPyqs.toLocaleString("en-IN")}
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Across {data.kpis.activeIndianExams} Indian exams
              </div>
            </AppleCard>

            <AppleCard padding="sm" className="space-y-1">
              <div className="flex items-center justify-between text-zinc-400">
                <span className="text-[10px] font-mono uppercase font-bold">
                  DB Retrieval Rate
                </span>
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              </div>
              <div className="text-lg sm:text-xl font-extrabold font-mono text-emerald-600 dark:text-emerald-400">
                {data.kpis.groundingRatePct}%
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Turns with DB PYQ context
              </div>
            </AppleCard>

            <AppleCard padding="sm" className="space-y-1">
              <div className="flex items-center justify-between text-zinc-400">
                <span className="text-[10px] font-mono uppercase font-bold">
                  Avg Latency
                </span>
                <Zap className="w-3.5 h-3.5 text-amber-500" />
              </div>
              <div className="text-lg sm:text-xl font-extrabold font-mono text-zinc-900 dark:text-white">
                {data.kpis.overallAvgLatencyMs}ms
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {data.kpis.totalAiCalls} logged AI executions
              </div>
            </AppleCard>

            <AppleCard padding="sm" className="space-y-1">
              <div className="flex items-center justify-between text-zinc-400">
                <span className="text-[10px] font-mono uppercase font-bold">
                  Unit Cost
                </span>
                <IndianRupee className="w-3.5 h-3.5 text-sky-500" />
              </div>
              <div className="text-lg sm:text-xl font-extrabold font-mono text-zinc-900 dark:text-white">
                ₹{data.kpis.avgCostPerTurnInr.toFixed(2)}
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Avg / turn (₹{data.kpis.totalSpendInr.toFixed(2)} total)
              </div>
            </AppleCard>
          </div>

          {/* 2B. Verified 40-Case Repeatable AI Accuracy Benchmark Suite */}
          {data.benchmark && (
            <AppleCard padding="md" className="space-y-4">
              <div className="flex items-start sm:items-center justify-between gap-3 flex-wrap">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                    <h2 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white">
                      Verified {data.benchmark.totalCases}-Case AI Evaluation Benchmark
                    </h2>
                    <AppleBadge variant="emerald" size="sm">
                      {data.benchmark.passedCases}/{data.benchmark.totalCases} Passed ({data.benchmark.overallPassRatePct}%)
                    </AppleBadge>
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Measured on{" "}
                    {new Date(data.benchmark.executedAt).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}{" "}
                    &bull; Reproducible via{" "}
                    <code className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-white/[0.06] text-zinc-800 dark:text-zinc-200">
                      {data.benchmark.reproduceCommand}
                    </code>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAllCases((v) => !v)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-zinc-100 dark:bg-white/[0.05] hover:bg-zinc-200 dark:hover:bg-white/[0.1] border border-zinc-200 dark:border-white/[0.08] text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer"
                >
                  <span>
                    {showAllCases
                      ? "Hide Test Cases"
                      : `Inspect All ${data.benchmark.totalCases} Cases`}
                  </span>
                  {showAllCases ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              {/* 4 Suite Scorecards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {data.benchmark.suites.map((s) => (
                  <div
                    key={s.suiteId}
                    className="p-3.5 rounded-xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/80 dark:border-white/[0.07] space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-zinc-900 dark:text-white">
                        {s.title}
                      </span>
                      <span className="font-mono text-xs font-extrabold text-emerald-700 dark:text-emerald-400 shrink-0">
                        {s.passedCases}/{s.totalCases} ({s.passRatePct}%)
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {s.description}
                    </p>
                    <p className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400">
                      Median latency: <strong className="text-zinc-800 dark:text-zinc-200">{s.medianLatencyMs}ms</strong> &bull; Avg: {s.avgLatencyMs}ms
                    </p>
                  </div>
                ))}
              </div>

              {/* Methodology & Known Limitations */}
              <div className="p-3 rounded-xl bg-zinc-50/70 dark:bg-white/[0.02] border border-zinc-200/70 dark:border-white/[0.06] space-y-2 text-[11px] text-zinc-600 dark:text-zinc-300">
                <div>
                  <strong className="text-zinc-900 dark:text-white">Methodology:</strong>{" "}
                  {data.benchmark.methodology}
                </div>
                <div className="space-y-1">
                  <strong className="text-zinc-900 dark:text-white">Documented Limitations:</strong>
                  <ul className="list-disc pl-4 space-y-0.5 text-zinc-500 dark:text-zinc-400">
                    {data.benchmark.knownLimitations.map((lim, i) => (
                      <li key={i}>{lim}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Expandable Full 40-Case Audit Table */}
              {showAllCases && (
                <div className="overflow-x-auto max-h-96 overflow-y-auto border border-zinc-200/80 dark:border-white/[0.07] rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-zinc-100 dark:bg-[#111420] border-b border-zinc-200 dark:border-white/[0.08] text-[10px] font-mono uppercase text-zinc-500">
                      <tr>
                        <th className="py-2 px-3">ID</th>
                        <th className="py-2 px-2">Lang</th>
                        <th className="py-2 px-2">Test Prompt &amp; Evidence</th>
                        <th className="py-2 px-2 text-right">Latency</th>
                        <th className="py-2 px-3 text-right">Result</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-white/[0.05]">
                      {data.benchmark.cases.map((c) => (
                        <tr key={c.id}>
                          <td className="py-2 px-3 font-mono font-bold text-zinc-800 dark:text-zinc-200">
                            {c.id}
                          </td>
                          <td className="py-2 px-2 font-mono text-[11px] text-zinc-600 dark:text-zinc-300">
                            {c.language}
                          </td>
                          <td className="py-2 px-2 min-w-[220px]">
                            <div className="font-medium text-zinc-900 dark:text-zinc-100">
                              {c.promptSummary}
                            </div>
                            <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                              {c.evidenceNote}
                            </div>
                          </td>
                          <td className="py-2 px-2 font-mono text-[11px] text-right text-zinc-500">
                            {c.latencyMs}ms
                          </td>
                          <td className="py-2 px-3 text-right">
                            {c.passed ? (
                              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                PASS
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-rose-600 dark:text-rose-400">
                                <XCircle className="w-3.5 h-3.5" />
                                FAIL
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </AppleCard>
          )}

          {/* 3. Vernacular Speech & Agent Provider Matrix */}
          <AppleCard padding="md" className="space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-emerald-500" />
                <h2 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white">
                  Track 1 Vernacular &amp; Agentic Stack Status
                </h2>
              </div>
              <AppleBadge variant="sky" size="sm">
                {data.kpis.publishedOfficialCirculars} Govt Circulars Tracked
              </AppleBadge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/80 dark:border-white/[0.07] space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-900 dark:text-white">
                    <Mic className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Speech-to-Text</span>
                  </span>
                  <AppleBadge
                    variant={
                      data.providers.sarvamStt.status === "LIVE_SARVAM_HD" ||
                      data.providers.sarvamStt.status === "GEMINI_NEURAL_HD_ACTIVE"
                        ? "emerald"
                        : "amber"
                    }
                    size="sm"
                  >
                    {data.providers.sarvamStt.status === "LIVE_SARVAM_HD"
                      ? "Sarvam HD"
                      : data.providers.sarvamStt.status === "GEMINI_NEURAL_HD_ACTIVE"
                      ? "Gemini HD"
                      : "Auto-Fallback"}
                  </AppleBadge>
                </div>
                <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                  {data.providers.sarvamStt.name}
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {data.providers.sarvamStt.languages}
                </p>
                <p className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400">
                  {data.providers.sarvamStt.rateLabel}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/80 dark:border-white/[0.07] space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-900 dark:text-white">
                    <Volume2 className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Math-to-Speech TTS</span>
                  </span>
                  <AppleBadge
                    variant={
                      data.providers.sarvamTts.status === "LIVE_SARVAM_HD" ||
                      data.providers.sarvamTts.status === "GEMINI_NEURAL_HD_ACTIVE"
                        ? "emerald"
                        : "amber"
                    }
                    size="sm"
                  >
                    {data.providers.sarvamTts.status === "LIVE_SARVAM_HD"
                      ? "Sarvam HD"
                      : data.providers.sarvamTts.status === "GEMINI_NEURAL_HD_ACTIVE"
                      ? "Neural HD"
                      : "Local Ready"}
                  </AppleBadge>
                </div>
                <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                  {data.providers.sarvamTts.name}
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {data.providers.sarvamTts.languages}
                </p>
                <p className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400">
                  {data.providers.sarvamTts.rateLabel}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/80 dark:border-white/[0.07] space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-900 dark:text-white">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                    <span>5-Tool Agent</span>
                  </span>
                  <AppleBadge variant="emerald" size="sm">
                    Active
                  </AppleBadge>
                </div>
                <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                  {data.providers.boundedAgent.name}
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {data.providers.boundedAgent.tools.length} bounded tools + auto self-correction
                </p>
                <p className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400">
                  {data.providers.boundedAgent.rateLabel}
                </p>
              </div>
            </div>
          </AppleCard>

          {/* 4. Interactive 15-Language Math-to-Speech Audition Strip */}
          <AppleCard padding="md" className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-emerald-500" />
                <h2 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white">
                  Live {INDIC_LANGUAGES.length}-Language Math-to-Speech Test Bench
                </h2>
              </div>
              <span className="text-[11px] font-mono text-zinc-400">
                Converts LaTeX (a/b, x², 3:4 → 4:3) into natural Indic speech
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {INDIC_LANGUAGES.map((lang) => {
                const active = testingLang === lang.id;
                return (
                  <button
                    key={lang.id}
                    type="button"
                    onClick={() => handleTestVoiceSample(lang.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      active
                        ? "bg-emerald-500 text-zinc-950 border-emerald-500"
                        : "bg-zinc-50 dark:bg-white/[0.04] border-zinc-200 dark:border-white/[0.08] text-zinc-800 dark:text-zinc-200 hover:border-emerald-500/40"
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>{lang.nativeName}</span>
                    <span className="text-[10px] font-mono opacity-70">
                      ({lang.sarvamCode})
                    </span>
                  </button>
                );
              })}
            </div>
          </AppleCard>

          {/* 5. Per-Endpoint Telemetry Table */}
          <AppleCard padding="md" className="space-y-3">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-500" />
              <h2 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white">
                Endpoint Telemetry &amp; INR Unit Cost Breakdown
              </h2>
            </div>

            {data.endpointsBreakdown.length === 0 ? (
              <p className="text-xs text-zinc-500">
                No AI calls logged yet in this window. Run a query in AI Tutor to populate live telemetry.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-zinc-200 dark:border-white/[0.08] text-[10px] font-mono uppercase text-zinc-400">
                      <th className="py-2 pr-3">Endpoint</th>
                      <th className="py-2 px-2">Calls</th>
                      <th className="py-2 px-2">Avg Latency</th>
                      <th className="py-2 pl-2 text-right">Est. Cost / Call</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-white/[0.05]">
                    {data.endpointsBreakdown.map((row) => (
                      <tr key={row.endpoint}>
                        <td className="py-2.5 pr-3 font-mono font-bold text-zinc-900 dark:text-white">
                          <span className="inline-flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                            <span>{row.endpoint}</span>
                          </span>
                        </td>
                        <td className="py-2.5 px-2 font-mono text-zinc-600 dark:text-zinc-300">
                          {row.calls}
                        </td>
                        <td className="py-2.5 px-2 font-mono text-zinc-600 dark:text-zinc-300">
                          {row.avgLatencyMs}ms
                        </td>
                        <td className="py-2.5 pl-2 font-mono font-bold text-right text-emerald-700 dark:text-emerald-400">
                          ₹{row.avgCostPerCallInr.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </AppleCard>
        </>
      ) : (
        <AppleCard padding="md">
          <p className="text-xs text-rose-600 dark:text-rose-400">
            Could not load telemetry right now.
          </p>
        </AppleCard>
      )}
    </div>
  );
}
