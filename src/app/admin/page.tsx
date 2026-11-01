"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import MathText from "@/components/MathText";
import { createClient } from "@/utils/supabase/client";
import { EXAM_CATEGORIES } from "@/components/SearchableDropdown";
import {
  Flag,
  Database,
  ShieldCheck,
  Edit3,
  Radio,
  Zap,
  BookOpen,
  HardDrive,
  Layers,
  Search,
  ArrowRight,
  Sparkles,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import {
  getAdminExecutiveOverviewAction,
  ExecutiveOverviewData,
} from "@/actions/admin";
import ShiftCoverageMatrix from "@/components/admin/ShiftCoverageMatrix";
import QuestionHealthAuditor from "@/components/admin/QuestionHealthAuditor";


function QuestionEditor({ 
  initialData, 
  questionIndex, 
  onSave, 
  onCancel 
}: { 
  initialData: any, 
  questionIndex: number, 
  onSave: (data: any) => void, 
  onCancel: () => void 
}) {
  const [editDraft, setEditDraft] = React.useState<any>(initialData);

  return (
    <div className="border-2 border-blue-400 rounded-xl p-6 bg-blue-50 shadow-lg">
      <div className="flex justify-between items-center mb-4 pb-4 border-b border-blue-200">
        <h3 className="font-black text-blue-900 text-lg">✏️ Editing Question {questionIndex + 1}</h3>
        <div className="space-x-3">
          <button onClick={onCancel} className="px-4 py-2 text-sm font-bold text-gray-600 bg-white border border-gray-300 rounded hover:bg-gray-100 shadow-sm">Cancel</button>
          <button onClick={() => onSave(editDraft)} className="px-4 py-2 text-sm font-bold text-white bg-blue-600 rounded hover:bg-blue-700 shadow-sm">Save Changes</button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="space-y-4">
          <div className="flex gap-4">
            <div className="w-1/2">
              <label className="block text-xs font-bold text-blue-800 uppercase mb-1">Question Type</label>
              <select 
                value={editDraft.type || "MCQ"} 
                onChange={e => setEditDraft({...editDraft, type: e.target.value})} 
                className="w-full p-2 border border-gray-300 rounded font-bold text-sm"
                style={{color: "black", backgroundColor: "white"}}
              >
                <option value="MCQ">Standard MCQ (4 Real Options)</option>
                <option value="NUMERICAL">Numerical / Integer Type (No Options)</option>
                <option value="SUBJECTIVE">Subjective / Descriptive</option>
              </select>
            </div>
            <div className="w-1/2">
              <label className="block text-xs font-bold text-blue-800 uppercase mb-1">Chapter / Topic</label>
              <input 
                type="text" 
                value={editDraft.chapter || ""} 
                onChange={e => setEditDraft({...editDraft, chapter: e.target.value})} 
                className="w-full p-2 border border-gray-300 rounded text-sm" 
                style={{color: "black", backgroundColor: "white"}} 
                placeholder="e.g. Percentage & Profit Loss"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-blue-800 uppercase mb-1">Passage (Optional)</label>
            <textarea value={editDraft.passage || ""} onChange={e => setEditDraft({...editDraft, passage: e.target.value})} className="w-full p-2 border border-blue-200 rounded text-sm min-h-[80px]" style={{color: "black", backgroundColor: "white"}} placeholder="English Passage..."/>
            <textarea value={editDraft.passage_hi || ""} onChange={e => setEditDraft({...editDraft, passage_hi: e.target.value})} className="w-full p-2 mt-2 border border-blue-200 rounded text-sm min-h-[80px] font-hindi" style={{color: "black", backgroundColor: "white"}} placeholder="Hindi Passage..."/>
          </div>
          
          <div>
            <label className="block text-xs font-bold text-blue-800 uppercase mb-1">Question Text *</label>
            <textarea value={editDraft.text || ""} onChange={e => setEditDraft({...editDraft, text: e.target.value})} className="w-full p-2 border border-gray-300 rounded text-sm min-h-[80px]" style={{color: "black", backgroundColor: "white"}} placeholder="English Question (Use $ for math)"/>
            <textarea value={editDraft.text_hi || ""} onChange={e => setEditDraft({...editDraft, text_hi: e.target.value})} className="w-full p-2 mt-2 border border-gray-300 rounded text-sm min-h-[80px] font-hindi" style={{color: "black", backgroundColor: "white"}} placeholder="Hindi Question..."/>
          </div>

          {editDraft.type === "NUMERICAL" ? (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
              <div className="text-xs font-bold text-amber-800 uppercase mb-1">🔢 Integer / Numerical Question (Official Exam Format)</div>
              <p className="text-xs text-amber-700 mb-3">This question does not have options A, B, C, D in the official exam paper. The candidate directly types the numeric answer.</p>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Official Correct Numerical Value *</label>
              <input 
                type="text" 
                value={editDraft.correctAnswer || ""} 
                onChange={e => setEditDraft({...editDraft, correctAnswer: e.target.value})} 
                className="w-full p-2 border border-amber-300 rounded text-sm font-bold font-mono" 
                style={{color: "black", backgroundColor: "white"}} 
                placeholder="e.g. 24 or 3.14"
              />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4">
                {['A', 'B', 'C', 'D'].map(opt => (
                  <div key={opt} className="space-y-2 bg-white p-3 rounded border border-gray-200">
                    <label className="block text-xs font-bold text-gray-500 uppercase">Real Option {opt}</label>
                    <input value={editDraft[`opt${opt}`] || ""} onChange={e => setEditDraft({...editDraft, [`opt${opt}`]: e.target.value})} className="w-full p-1 border-b border-gray-200 text-sm focus:outline-none focus:border-blue-500" style={{color: "black", backgroundColor: "white"}} placeholder="Official option"/>
                    <input value={editDraft[`opt${opt}_hi`] || ""} onChange={e => setEditDraft({...editDraft, [`opt${opt}_hi`]: e.target.value})} className="w-full p-1 border-b border-gray-200 text-sm font-hindi focus:outline-none focus:border-blue-500" style={{color: "black", backgroundColor: "white"}} placeholder="Hindi (if present)"/>
                  </div>
                ))}
              </div>

              <div className="flex gap-4">
                <div className="w-1/2">
                  <label className="block text-xs font-bold text-blue-800 uppercase mb-1">Official Correct Answer</label>
                  <select value={editDraft.correctAnswer} onChange={e => setEditDraft({...editDraft, correctAnswer: e.target.value})} className="w-full p-2 border border-gray-300 rounded font-bold" style={{color: "black", backgroundColor: "white"}}>
                    <option value="A">Option A</option>
                    <option value="B">Option B</option>
                    <option value="C">Option C</option>
                    <option value="D">Option D</option>
                  </select>
                </div>
                <div className="w-1/2">
                  <label className="block text-xs font-bold text-blue-800 uppercase mb-1">Ideal Time (Secs)</label>
                  <input type="number" value={editDraft.idealTime} onChange={e => setEditDraft({...editDraft, idealTime: parseInt(e.target.value)})} className="w-full p-2 border border-gray-300 rounded font-mono" style={{color: "black", backgroundColor: "white"}}/>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="bg-white border-2 border-dashed border-gray-300 rounded-lg p-6 overflow-y-auto max-h-[600px]">
          <div className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4 border-b border-gray-100 pb-2">LIVE LATEX PREVIEW</div>
          
          {editDraft.passage && (
            <div className="mb-4 p-4 bg-blue-50 rounded border border-blue-100">
              <div className="italic text-gray-800 text-sm"><MathText content={editDraft.passage} imageUrls={[]}/></div>
              {editDraft.passage_hi && <div className="italic text-gray-600 text-sm font-hindi mt-2 pt-2 border-t border-blue-100"><MathText content={editDraft.passage_hi} imageUrls={[]}/></div>}
            </div>
          )}

          <div className="text-gray-900 text-lg mb-4 [&_p]:inline">
            <MathText content={editDraft.text} imageUrls={editDraft.imageUrls || []} />
            {editDraft.text_hi && <div className="mt-3 pt-3 border-t border-gray-100 text-gray-600 font-hindi"><MathText content={editDraft.text_hi} imageUrls={[]}/></div>}
          </div>

          {editDraft.type === "NUMERICAL" ? (
            <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
              <span className="text-xs font-bold text-green-700 uppercase block mb-1">Official Answer (Numerical Value)</span>
              <div className="text-xl font-bold font-mono text-green-900">{editDraft.correctAnswer || "Not set"}</div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {['A', 'B', 'C', 'D'].map((opt) => (
                <div key={opt} className={`p-3 rounded-lg border ${editDraft.correctAnswer === opt ? 'border-green-400 bg-green-50' : 'border-gray-200'}`}>
                  <div className="text-sm text-gray-800"><MathText content={editDraft[`opt${opt}`]} imageUrls={[]}/></div>
                  {editDraft[`opt${opt}_hi`] && <div className="text-xs text-gray-500 font-hindi mt-1"><MathText content={editDraft[`opt${opt}_hi`]} imageUrls={[]}/></div>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AdminUploadDashboard() {

  const [uploadState, setUploadState] = useState<"IDLE" | "UPLOADING" | "REVIEW" | "PUBLISHED">("IDLE");
  const [extractedData, setExtractedData] = useState<any[]>([]);
  const [uploadingImageIdx, setUploadingImageIdx] = useState<number | null>(null);
  const [jobStatusMsg, setJobStatusMsg] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Executive Telemetry & Sentinel State
  const [overviewData, setOverviewData] = useState<ExecutiveOverviewData | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);

  useEffect(() => {
    let isMounted = true;
    getAdminExecutiveOverviewAction().then((res) => {
      if (isMounted && res.success && res.data) {
        setOverviewData(res.data);
      }
      if (isMounted) setLoadingOverview(false);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  // Human-in-the-Loop Editor States
  const [filterMode, setFilterMode] = useState<"ALL" | "FLAGGED">("ALL");
  const [editingIndex, setEditingIndex] = useState<number | null>(null);

  const startEditing = (idx: number) => {
    setEditingIndex(idx);
  };

  const cancelEditing = (draftData?: any) => {
    if (draftData?.isNewDraft) {
      const newData = [...extractedData];
      newData.splice(editingIndex!, 1);
      setExtractedData(newData);
    }
    setEditingIndex(null);
  };

  const saveEditing = (updatedDraft: any) => {
    const newData = [...extractedData];
    if (updatedDraft.isNewDraft) delete updatedDraft.isNewDraft;
    updatedDraft.isFlagged = false; // Mark as resolved once saved
    newData[editingIndex!] = updatedDraft;
    setExtractedData(newData);
    setEditingIndex(null);
  };

  const handleInsertBlankQuestion = (insertIdx: number) => {
    const blankQ = {
      isNewDraft: true, text: "", text_hi: "", passage: "", passage_hi: "",
      optA: "", optA_hi: "", optB: "", optB_hi: "", optC: "", optC_hi: "", optD: "", optD_hi: "",
      correctAnswer: "A", subject: "General", chapter: "Uncategorized", idealTime: 60, imageUrls: []
    };
    const newData = [...extractedData];
    newData.splice(insertIdx, 0, blankQ);
    setExtractedData(newData);
    setEditingIndex(insertIdx);
  };


  const [selectedCategory, setSelectedCategory] = useState("Staff Selection Commission (SSC)");
  const [selectedExam, setSelectedExam] = useState("SSC CGL (Tier 1)");
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  
  // NEW: Granular dropdown states instead of manual typing
  const [examMonth, setExamMonth] = useState("July");
  const [examDate, setExamDate] = useState("14");
  const [examShiftLevel, setExamShiftLevel] = useState("Shift 1");

  // Official Answer Key Reconciler State
  const [answerKeyText, setAnswerKeyText] = useState("");
  const [answerKeySeries, setAnswerKeySeries] = useState("A");
  const [showAnswerKeyDrawer, setShowAnswerKeyDrawer] = useState(false);

  const handleCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const cat = e.target.value;
    setSelectedCategory(cat);
    // Do not pre-fill the exam. If we pre-fill it, the HTML datalist automatically filters out all other exams!
    setSelectedExam(""); 
  };

  const handleSelectShiftForIngest = (exam: string, year: number, shiftName: string) => {
    setSelectedExam(exam);
    setSelectedYear(year);

    // Auto-detect month and date if in shift string
    const dateMatch = shiftName.match(/(\d{1,2})\s+([A-Za-z]{3})/);
    if (dateMatch) {
      setExamDate(dateMatch[1]);
      setExamMonth(dateMatch[2]);
    }
    const shiftMatch = shiftName.match(/(Shift\s+\d)/i);
    if (shiftMatch) {
      setExamShiftLevel(shiftMatch[1]);
    }

    if (typeof window !== "undefined") {
      window.scrollTo({ top: 120, behavior: "smooth" });
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadState("UPLOADING");
    setJobStatusMsg("Queuing job in background...");

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("category", selectedCategory);
      formData.append("exam", selectedExam);
      if (answerKeyText.trim()) {
        formData.append("answerKeyText", answerKeyText.trim());
        formData.append("answerKeySeries", answerKeySeries);
      }

      // Call our extraction route (which returns a job ID instantly)
      const response = await fetch("/api/extract-pdf", {
        method: "POST",
        body: formData,
      });

      const result = await response.json();

      if (result.success && result.jobId) {
        const jobId = result.jobId;
        
        // Start polling for job status
        const pollInterval = setInterval(async () => {
          try {
            const jobRes = await fetch(`/api/jobs/${jobId}`);
            const jobData = await jobRes.json();
            
            if (jobData.success && jobData.job) {
              setJobStatusMsg(jobData.job.message || "Processing...");
              
              if (jobData.job.status === "COMPLETED") {
                clearInterval(pollInterval);
                setExtractedData(jobData.job.result);
                setUploadState("REVIEW");
              } else if (jobData.job.status === "FAILED") {
                clearInterval(pollInterval);
                alert("Background extraction failed: " + jobData.job.error);
                setUploadState("IDLE");
              }
            }
          } catch (e) {
            console.error("Polling error", e);
          }
        }, 3000); // Poll every 3 seconds

      } else {
        alert("Failed to start extraction: " + JSON.stringify(result.error || "Unknown error"));
        setUploadState("IDLE");
      }
    } catch (error) {
      console.error(error);
      alert("Network error occurred during AI extraction.");
      setUploadState("IDLE");
    }
  };
  const handleRemoveImage = (qIdx: number, imgIdx: number) => {
    const newData = [...extractedData];
    if (newData[qIdx].imageUrls) {
      newData[qIdx].imageUrls.splice(imgIdx, 1);
    }
    setExtractedData(newData);
  };


  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, idx: number) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    try {
      setUploadingImageIdx(idx);
      const supabase = createClient();
      
      const newUrls: string[] = [];
      
      // Upload each file concurrently or sequentially
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const fileExt = file.name.split('.').pop();
        const fileName = `diagram_${Date.now()}_${idx}_${i}.${fileExt}`;

        const { error } = await supabase.storage.from('diagrams').upload(fileName, file);
        if (error) throw error;

        const { data: publicData } = supabase.storage.from('diagrams').getPublicUrl(fileName);
        newUrls.push(publicData.publicUrl);
      }

      // Mutate the local React state directly
      const newData = [...extractedData];
      if (!newData[idx].imageUrls) newData[idx].imageUrls = [];
      newData[idx].imageUrls = [...newData[idx].imageUrls, ...newUrls];
      setExtractedData(newData);
    } catch (err: any) {
      alert("Failed to upload image. Error: " + err.message);
    } finally {
      setUploadingImageIdx(null);
    }
  };

  const triggerFileInput = () => {
    if (uploadState === "IDLE" || uploadState === "PUBLISHED") {
      fileInputRef.current?.click();
    }
  };

  const handleIdealTimeChange = (idx: number, newVal: string) => {
    setExtractedData(prev => {
      if (!prev) return prev;
      const updated = [...prev];
      updated[idx] = { ...updated[idx], idealTime: newVal };
      return updated;
    });
  };

  const handlePublish = async () => {
    setUploadState("UPLOADING"); 
    
    // Call the server action to actually save to Supabase
    const { publishQuestionsToDb } = await import("@/actions/admin");
    const finalShiftString = `${examDate} ${examMonth}, ${examShiftLevel}`;
    const res = await publishQuestionsToDb(extractedData || [], selectedExam, selectedCategory, selectedYear, finalShiftString);
    
    if (res.success) {
      setUploadState("PUBLISHED");
      setTimeout(() => {
        setUploadState("IDLE");
        setExtractedData([]); // Clear the review screen
      }, 3000);
    } else {
      alert("Failed to save to database: " + res.error);
      setUploadState("REVIEW");
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 font-sans p-6 sm:p-10">
      <div className="max-w-7xl mx-auto">
        
        {/* EXECUTIVE APPLE HEADER & COMMAND DOCK */}
        <header className="flex flex-col xl:flex-row justify-between items-start xl:items-center mb-8 border-b border-gray-200 pb-6 gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-purple-600 bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200">
                Executive Operations
              </span>
              <span className="text-gray-300">•</span>
              <span className="text-xs font-mono text-gray-500">
                TCS iON CBT & REA Pipeline
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
              CEO Control Room
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
              Data Ingestion, AI Staging, and Platform Operations.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link 
              href="/admin/reports" 
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-gray-50 text-gray-700 hover:text-gray-900 text-xs font-bold rounded-xl border border-gray-200 shadow-xs transition-all active:scale-[0.98]"
            >
              <Flag className="w-3.5 h-3.5 text-rose-500" />
              <span>QA Reports</span>
              {overviewData?.pendingReports ? (
                <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-bold">
                  {overviewData.pendingReports}
                </span>
              ) : null}
            </Link>

            <Link 
              href="/admin/questions" 
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-gray-50 text-gray-700 hover:text-gray-900 text-xs font-bold rounded-xl border border-gray-200 shadow-xs transition-all active:scale-[0.98]"
            >
              <Edit3 className="w-3.5 h-3.5 text-indigo-500" />
              <span>Questions</span>
              <span className="text-[10px] font-mono font-medium text-gray-400">
                {overviewData?.totalQuestions ? `${(overviewData.totalQuestions / 1000).toFixed(0)}k` : "263k"}
              </span>
            </Link>

            <Link 
              href="/admin/review" 
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-gray-50 text-gray-700 hover:text-gray-900 text-xs font-bold rounded-xl border border-gray-200 shadow-xs transition-all active:scale-[0.98]"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>Shift Staging</span>
              {overviewData?.stagedShifts ? (
                <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-emerald-500 text-white text-[10px] font-bold">
                  {overviewData.stagedShifts}
                </span>
              ) : null}
            </Link>

            <Link 
              href="/admin/live-updates" 
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-gray-50 text-gray-700 hover:text-gray-900 text-xs font-bold rounded-xl border border-gray-200 shadow-xs transition-all active:scale-[0.98]"
            >
              <Radio className="w-3.5 h-3.5 text-red-500" />
              <span>Live Updates</span>
              {overviewData?.unapprovedUpdates ? (
                <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-red-500 text-white text-[10px] font-bold">
                  {overviewData.unapprovedUpdates}
                </span>
              ) : (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              )}
            </Link>

            <Link 
              href="/admin/seo" 
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-gray-50 text-gray-700 hover:text-gray-900 text-xs font-bold rounded-xl border border-gray-200 shadow-xs transition-all active:scale-[0.98]"
            >
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              <span>SEO CMS</span>
            </Link>

            <Link 
              href="/admin/syllabus" 
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-gray-50 text-gray-700 hover:text-gray-900 text-xs font-bold rounded-xl border border-gray-200 shadow-xs transition-all active:scale-[0.98]"
            >
              <BookOpen className="w-3.5 h-3.5 text-blue-500" />
              <span>Syllabus</span>
            </Link>

            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 text-purple-700 text-xs font-bold rounded-xl border border-purple-200 uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-purple-600" />
              <span>Admin</span>
            </span>
          </div>
        </header>


        {uploadState === "REVIEW" ? (
          // ==========================================
          // THE STAGING AREA (HUMAN-IN-THE-LOOP REVIEW)
          // ==========================================
          <div className="bg-white rounded-2xl shadow-sm border border-yellow-300 p-8">
            {/* Human Verification Notice */}
            <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-300 flex items-start gap-3">
              <span className="text-xl">🛡️</span>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-amber-900">Official PYQ Staging Area (Human-in-the-Loop Review)</h4>
                  <span className="text-[10px] font-mono font-bold uppercase bg-amber-200/80 text-amber-900 px-2 py-0.5 rounded">NOT IN LIVE DB YET</span>
                </div>
                <p className="text-xs text-amber-800 mt-1 leading-relaxed">
                  These <strong>{extractedData.length} questions</strong> have been extracted using official real options. Review the official answer keys, LaTeX equations, and question types below. <strong>Nothing will be published to the live database until you explicitly review and click the "Approve & Push to Live DB" button.</strong>
                </p>
              </div>
            </div>

            <div className="flex justify-between items-center mb-6">
              <div>
                <h2 className="text-2xl font-black text-gray-900">Review Official Extraction</h2>
                <p className="text-gray-500">Verify extracted real options, numerical answers, and LaTeX math formatting.</p>
                <div className="mt-4 flex space-x-2 bg-gray-100 p-1 rounded-lg inline-flex">
                  <button onClick={() => setFilterMode("ALL")} className={`px-4 py-1.5 text-sm font-bold rounded-md transition-all ${filterMode === 'ALL' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}>
                    View All ({extractedData.length})
                  </button>
                  <button onClick={() => setFilterMode("FLAGGED")} className={`px-4 py-1.5 text-sm font-bold rounded-md transition-all ${filterMode === 'FLAGGED' ? 'bg-red-500 shadow-sm text-white' : 'text-red-400 hover:text-red-600'}`}>
                    ⚠️ Needs Review ({extractedData.filter(q => q.isFlagged).length})
                  </button>
                </div>
              </div>
              <button 
                onClick={handlePublish}
                className="bg-green-600 hover:bg-green-700 text-white font-bold px-6 py-3 rounded-xl shadow-lg hover:shadow-xl transition-all cursor-pointer flex items-center gap-2"
              >
                <span>✓ Approve & Push ({extractedData.length} Qs) to Live DB</span>
              </button>
            </div>

            <div className="space-y-6">
              
              <div className="flex justify-center -my-2 opacity-50 hover:opacity-100 transition-opacity z-10 relative h-4 items-center">
                <button onClick={() => handleInsertBlankQuestion(0)} className="bg-blue-600 text-white text-xs font-bold px-4 py-1 rounded-full shadow hover:bg-blue-700">+ Insert Missing Question Here</button>
              </div>

              {extractedData.map((q, idx) => {
                if (filterMode === "FLAGGED" && !q.isFlagged && editingIndex !== idx) return null;
                return (
                <React.Fragment key={idx}>
                  {editingIndex === idx ? (
                    <QuestionEditor 
                      initialData={extractedData[idx]} 
                      questionIndex={idx}
                      onSave={saveEditing}
                      onCancel={() => cancelEditing(extractedData[idx])}
                    />
                  ) : (
                    
                <div className="relative border border-gray-200 rounded-xl p-6 bg-gray-50 flex flex-col md:flex-row gap-6">
                  
                  {q.isFlagged && <div className="absolute top-0 left-0 w-full bg-red-100 text-red-800 text-xs font-bold px-4 py-2 rounded-t-xl border-b border-red-200">⚠️ {q.flagReason}</div>}
                  {/* Left: Metadata */}
                  <div className="absolute top-4 right-4 flex gap-2">
                    <button onClick={() => startEditing(idx)} className="bg-white border border-gray-300 text-gray-700 text-xs font-bold px-3 py-1.5 rounded hover:bg-blue-50 shadow-sm">✏️ Edit</button>
                    <button onClick={() => { if (confirm("Delete this question?")) { const newData = [...extractedData]; newData.splice(idx, 1); setExtractedData(newData); } }} className="bg-white border border-gray-300 text-gray-700 text-xs font-bold px-3 py-1.5 rounded hover:bg-red-50 shadow-sm">🗑️ Delete</button>
                  </div>
                  <div className="md:w-1/4 border-r border-gray-200 pr-6 flex flex-col items-start gap-3">
                    <div>
                      <div className="text-xs font-bold text-gray-400 uppercase mb-1">Question {idx + 1}</div>
                      <div className="text-sm bg-blue-100 text-blue-800 inline-block px-2 py-1 rounded font-medium">{q.chapter || "Uncategorized"}</div>
                    </div>
                    
                    {/* Editable Ideal Time Input */}
                    <div className="w-full mt-2">
                      <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Ideal Time (secs)</label>
                      <input 
                        type="number"
                        value={q.idealTime || 60}
                        onChange={(e) => handleIdealTimeChange(idx, e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 font-mono text-sm shadow-sm"
                      />
                    </div>
                  </div>

                  {/* Right: Question & Options */}
                  <div className="md:w-3/4">
                    {/* NEW: Passage Rendering */}
                    {q.passage && (
                      <div className="mb-6 p-4 bg-blue-50 border border-blue-100 rounded-lg shadow-inner">
                        <div className="text-xs font-bold text-blue-800 uppercase mb-2">Reading Passage</div>
                        <div className="text-gray-800 text-sm italic leading-relaxed whitespace-pre-wrap font-serif">
                          <MathText content={q.passage} imageUrls={[]} />
                        </div>
                        {q.passage_hi && (
                           <div className="mt-3 pt-3 border-t border-blue-200 text-gray-700 text-sm italic leading-relaxed whitespace-pre-wrap font-hindi">
                             <MathText content={q.passage_hi} imageUrls={[]} />
                           </div>
                        )}
                      </div>
                    )}

                    <div className="text-gray-900 text-lg mb-6 [&_p]:inline">
                      <MathText content={q.text} imageUrls={q.imageUrls} />
                      {q.text_hi && (
                        <div className="mt-4 pt-4 border-t border-gray-100 text-gray-600 font-hindi">
                          <MathText content={q.text_hi} imageUrls={[]} />
                        </div>
                      )}
                      
                      {/* Image Previews & Uploader */}
                      {q.imageUrls && q.imageUrls.length > 0 && (
                        <div className="mt-4 mb-2 flex flex-wrap gap-4">
                          {q.imageUrls.map((url: string, i: number) => {
                            // Don't render it at the bottom if it was explicitly embedded via [IMAGE_X]
                            if (q.text && q.text.includes(`[IMAGE_${i+1}]`)) return null;
                            
                            return (
                              <div key={i} className="relative inline-block">
                                <img src={url} alt={`Diagram ${i+1}`} className="max-w-xs rounded border border-gray-200 shadow-sm bg-white" />
                              <button
                                onClick={() => handleRemoveImage(idx, i)}
                                className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center hover:bg-red-600 shadow border border-white text-sm font-bold z-10"
                                title="Remove image"
                              >
                                &times;
                              </button>
                            </div>
                            );
                          })}
                        </div>
                      )}
                      <div className="mt-4">
                        <label className="inline-flex items-center space-x-2 px-3 py-1.5 bg-gray-200 hover:bg-gray-300 text-gray-700 text-sm font-semibold rounded cursor-pointer transition-colors">
                          <span>{uploadingImageIdx === idx ? "Uploading..." : (q.imageUrls && q.imageUrls.length > 0) ? "📸 Add Another Diagram" : "📸 Attach Diagram(s)"}</span>
                          <input 
                            type="file" 
                            accept="image/*" 
                            multiple
                            className="hidden" 
                            onChange={(e) => handleImageUpload(e, idx)} 
                            disabled={uploadingImageIdx === idx}
                          />
                        </label>
                      </div>
                    </div>
                    {q.type === 'NUMERICAL' ? (
                      <div className="p-4 bg-green-50 border border-green-200 rounded-lg max-w-sm">
                        <span className="text-sm text-green-700 font-semibold mb-1 block">Numerical Answer:</span>
                        <div className="text-lg font-bold text-green-900">
                          {q.correctAnswer}
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {[q.optA, q.optB, q.optC, q.optD].map((opt, i) => (
                          <div 
                            key={i} 
                            className={`p-3 rounded-lg border text-sm font-medium flex items-center ${
                              // Highlight if it matches the correct answer or starts with the correct answer letter
                              (q.correctAnswer && (opt === q.correctAnswer || q.correctAnswer.includes(String.fromCharCode(65 + i)))) 
                                ? "bg-green-100 border-green-500 text-green-900" 
                                : "bg-white border-gray-200 text-gray-700"
                            }`}
                          >
                            <span className="font-bold mr-3 text-gray-400 shrink-0">({i + 1})</span>
                            <span className="[&_p]:inline flex-1">
                              <MathText content={
                                (opt && (opt.includes('\\') || opt.includes('^') || opt.includes('_')) && !opt.includes('$')) 
                                ? `$${opt}$` 
                                : (opt || "")
                              } />
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                </div>
              
                  )}
                  <div className="flex justify-center -my-2 opacity-50 hover:opacity-100 transition-opacity z-10 relative h-4 items-center">
                    <button onClick={() => handleInsertBlankQuestion(idx + 1)} className="bg-blue-600 text-white text-xs font-bold px-4 py-1 rounded-full shadow hover:bg-blue-700">+ Insert Missing Question Here</button>
                  </div>
                </React.Fragment>
              );
              })}

              
              {extractedData.length === 0 && (
                <div className="text-center p-10 text-gray-500 font-medium">
                  No multiple choice questions were found in this PDF.
                </div>
              )}
            </div>
          </div>
        ) : (
          // ==========================================
          // THE DEFAULT DASHBOARD
          // ==========================================
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* MAIN UPLOAD ZONE */}
            <div className="lg:col-span-2 space-y-6">
              <section className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8">
                <h2 className="text-xl font-bold text-gray-900 mb-2">AI Data Pipeline (PDF to DB)</h2>
                <p className="text-sm text-gray-500 mb-6">Upload raw PYQ PDFs. Our "Jev" model will extract MCQs, tag them by chapter, and place them in the Staging Area.</p>
                
                {/* Routing Dropdowns */}
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">1. Select Category</label>
                    <select 
                      value={selectedCategory} 
                      onChange={handleCategoryChange}
                      className="w-full p-3 border border-gray-300 rounded-lg bg-gray-50 font-medium text-gray-700"
                    >
                      {Object.keys(EXAM_CATEGORIES).map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">2. Target Exam</label>
                    <input 
                      type="text" 
                      list="exam-list"
                      value={selectedExam} 
                      onChange={e => setSelectedExam(e.target.value)}
                      className="w-full p-3 border border-gray-300 rounded-lg bg-gray-50 font-medium text-gray-700"
                      placeholder="Select or type new exam..."
                    />
                    <datalist id="exam-list">
                      {(EXAM_CATEGORIES as Record<string, string[]>)[selectedCategory]?.map((ex: string) => (
                        <option key={ex} value={ex} />
                      ))}
                    </datalist>
                  </div>
                </div>

                {/* NEW: Year and Shift Inputs */}
                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">3. Exam Year</label>
                    <input 
                      type="number" 
                      value={selectedYear} 
                      onChange={e => setSelectedYear(parseInt(e.target.value))}
                      className="w-full p-3 border border-gray-300 rounded-lg bg-gray-50 font-medium text-gray-700"
                      placeholder="e.g. 2023"
                    />
                  </div>
                  <div className="flex space-x-2">
                    <div className="w-1/3">
                      <label className="block text-xs font-bold text-gray-500 uppercase mb-2">4. Month</label>
                      <select 
                        value={examMonth} 
                        onChange={e => setExamMonth(e.target.value)}
                        className="w-full p-3 border border-gray-300 rounded-lg bg-gray-50 font-medium text-gray-700"
                      >
                        {["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].map(m => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                    </div>
                    <div className="w-1/3">
                      <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Date</label>
                      <select 
                        value={examDate} 
                        onChange={e => setExamDate(e.target.value)}
                        className="w-full p-3 border border-gray-300 rounded-lg bg-gray-50 font-medium text-gray-700"
                      >
                        {Array.from({length: 31}, (_, i) => i + 1).map(d => (
                          <option key={d} value={d}>{d}</option>
                        ))}
                      </select>
                    </div>
                    <div className="w-1/3">
                      <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Shift</label>
                      <select 
                        value={examShiftLevel} 
                        onChange={e => setExamShiftLevel(e.target.value)}
                        className="w-full p-3 border border-gray-300 rounded-lg bg-gray-50 font-medium text-gray-700"
                      >
                        {["Shift 1", "Shift 2", "Shift 3", "Shift 4", "Morning", "Evening"].map(s => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Optional Official Commission Answer Key Drawer */}
                <div className="border border-gray-200 rounded-xl p-4 bg-gray-50/50">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-base">🔑</span>
                      <div>
                        <div className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                          Official Commission Answer Key (Optional)
                        </div>
                        <div className="text-[11px] text-gray-500">
                          Reconciles question numbers with official keys (Series A/B/C/D) with 0% hallucination.
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAnswerKeyDrawer(!showAnswerKeyDrawer)}
                      className="text-xs font-bold text-blue-600 hover:text-blue-800 bg-blue-50 px-3 py-1.5 rounded-lg border border-blue-200 cursor-pointer"
                    >
                      {showAnswerKeyDrawer ? "Hide Key Input ▲" : "+ Attach Answer Key ▼"}
                    </button>
                  </div>

                  {showAnswerKeyDrawer && (
                    <div className="mt-3 pt-3 border-t border-gray-200 space-y-3">
                      <div className="flex items-center gap-4">
                        <label className="text-xs font-bold text-gray-600">Select Booklet Series:</label>
                        <div className="flex gap-2">
                          {["A", "B", "C", "D"].map(series => (
                            <button
                              key={series}
                              type="button"
                              onClick={() => setAnswerKeySeries(series)}
                              className={`px-3 py-1 text-xs font-bold rounded-lg border transition-all ${
                                answerKeySeries === series
                                  ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                                  : "bg-white text-gray-700 border-gray-300 hover:bg-gray-100"
                              }`}
                            >
                              Series {series}
                            </button>
                          ))}
                        </div>
                      </div>
                      <textarea
                        value={answerKeyText}
                        onChange={(e) => setAnswerKeyText(e.target.value)}
                        placeholder={`Paste official answer key text or table here, e.g.:\n1-B, 2-C, 3-A, 4-D, 5-42.5\nOR\nQ1: Option 2\nQ2: 125 (Numerical)\nQ3: C`}
                        rows={3}
                        className="w-full p-2.5 text-xs font-mono border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                  )}
                </div>

                {/* Hidden File Input */}
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleFileSelect} 
                  accept=".pdf,.html,.htm,application/pdf,text/html"
                  className="hidden" 
                />

                <div 
                  className={`border-2 border-dashed rounded-xl p-10 text-center transition-colors ${
                    uploadState === "PUBLISHED" ? "border-green-300 bg-green-50" : "border-blue-300 bg-blue-50/50 hover:bg-blue-50 cursor-pointer"
                  }`}
                  onClick={triggerFileInput}
                >
                  {uploadState === "IDLE" && (
                    <>
                      <div className="text-4xl mb-4">📄 / 🌐</div>
                      <h3 className="text-lg font-bold text-blue-900 mb-1">Click to Upload Official PYQ Paper</h3>
                      <p className="text-sm text-blue-600 mb-4">
                        Supports <strong>TCS iON HTML Response Sheets</strong> (.html / .htm, ₹0 cost) or <strong>Official PDF Papers</strong>
                      </p>
                      <div className="inline-block bg-white text-blue-700 text-sm font-bold px-6 py-2 rounded-lg border border-blue-200 shadow-sm pointer-events-none">
                        Select HTML Response Sheet or PDF
                      </div>
                    </>
                  )}

                  {uploadState === "UPLOADING" && (
                    <div className="py-6">
                      <div className="text-4xl mb-4 animate-bounce">🤖</div>
                      <h3 className="text-lg font-bold text-blue-900 mb-2">AI Background Job Running...</h3>
                      <p className="text-sm font-bold text-blue-700 animate-pulse">{jobStatusMsg || "Sending secure request to Google API"}</p>
                    </div>
                  )}

                  {uploadState === "PUBLISHED" && (
                    <div className="py-6">
                      <div className="text-5xl mb-4">✅</div>
                      <h3 className="text-lg font-bold text-green-900 mb-1">Live in Production!</h3>
                      <p className="text-sm text-green-700 mb-6">The questions have been injected into your live Supabase database.</p>
                      <button 
                        className="bg-green-600 hover:bg-green-700 text-white text-sm font-bold px-6 py-2 rounded-lg shadow-sm transition-colors"
                      >
                        Upload Another PDF
                      </button>
                    </div>
                  )}
                </div>
              </section>

              {/* ── 2. OFFICIAL SHIFT COVERAGE & GAPS MATRIX ──────────────────────── */}
              <ShiftCoverageMatrix
                initialExam={selectedExam || "SSC CGL (Tier 1)"}
                initialYear={selectedYear}
                availableExams={Object.values(EXAM_CATEGORIES).flat()}
                onSelectShiftForIngest={handleSelectShiftForIngest}
              />

              {/* ── 3. AUTOMATED QUESTION BANK & KATEX HEALTH SCANNER ──────────────── */}
              <QuestionHealthAuditor
                initialExam="ALL"
                availableExams={Object.values(EXAM_CATEGORIES).flat()}
              />

              <section className="bg-white rounded-2xl shadow-xs border border-gray-200 p-6 sm:p-8">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-lg font-bold text-gray-900">Recent Database Injections</h2>
                    <p className="text-xs text-gray-500">Live shift papers published or staged in your database.</p>
                  </div>
                  <Link
                    href="/admin/review"
                    className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1"
                  >
                    <span>View Staging ({overviewData?.stagedShifts || 0})</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-gray-200 text-xs font-bold text-gray-400 uppercase tracking-wider">
                        <th className="pb-3">Shift Paper</th>
                        <th className="pb-3">Target Exam</th>
                        <th className="pb-3 text-center">Questions</th>
                        <th className="pb-3 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="text-xs divide-y divide-gray-100">
                      {overviewData?.recentInjections && overviewData.recentInjections.length > 0 ? (
                        overviewData.recentInjections.map((item) => (
                          <tr key={item.id} className="hover:bg-gray-50/70 transition-colors">
                            <td className="py-3.5 font-bold text-gray-900">
                              {item.shiftName} ({item.year})
                              <span className="block text-[10px] font-mono text-gray-400 font-normal">{item.source}</span>
                            </td>
                            <td className="py-3.5 text-gray-600 font-medium">{item.examName}</td>
                            <td className="py-3.5 text-center font-mono font-bold text-gray-800">{item.totalQuestions || "—"}</td>
                            <td className="py-3.5 text-right">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                                item.status === "PUBLISHED"
                                  ? "bg-green-100 text-green-700"
                                  : "bg-amber-100 text-amber-700"
                              }`}>
                                {item.status}
                              </span>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr className="hover:bg-gray-50">
                          <td className="py-3.5 font-bold text-gray-900">
                            SSC CGL Tier 1 Official Shift 1 (2024)
                            <span className="block text-[10px] font-mono text-gray-400 font-normal">TCS iON HTML Sheet</span>
                          </td>
                          <td className="py-3.5 text-gray-600 font-medium">SSC CGL (Tier 1)</td>
                          <td className="py-3.5 text-center font-mono font-bold text-gray-800">100</td>
                          <td className="py-3.5 text-right">
                            <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase">
                              LIVE
                            </span>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>

            {/* RIGHT SIDEBAR STATS */}
            <div className="space-y-6">
              {/* 1. SUPABASE DATABASE & QUOTA SENTINEL */}
              <div className="bg-white rounded-2xl p-6 shadow-xs border border-gray-200">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-center text-purple-600">
                      <HardDrive className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider">
                        Storage & Quota Sentinel
                      </h3>
                      <p className="text-[10px] text-gray-500 font-mono">Supabase PostgreSQL 500 MB</p>
                    </div>
                  </div>
                  <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full ${
                    (overviewData?.storage?.usedPercentage || 0) > 85
                      ? "bg-red-100 text-red-700"
                      : (overviewData?.storage?.usedPercentage || 0) > 70
                      ? "bg-amber-100 text-amber-700"
                      : "bg-emerald-100 text-emerald-700"
                  }`}>
                    {(overviewData?.storage?.usedPercentage || 0) > 85 ? "QUOTA WARNING" : "OPTIMAL"}
                  </span>
                </div>

                <div className="space-y-3">
                  <div>
                    <div className="flex justify-between items-baseline mb-1 text-xs">
                      <span className="font-medium text-gray-600">Database Disk Used</span>
                      <span className="font-mono font-bold text-gray-900">
                        {overviewData?.storage?.dbSizeMb || 349.4} MB / 500 MB
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-gray-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          (overviewData?.storage?.usedPercentage || 0) > 85
                            ? "bg-red-500"
                            : (overviewData?.storage?.usedPercentage || 0) > 70
                            ? "bg-amber-500"
                            : "bg-emerald-500"
                        }`}
                        style={{ width: `${overviewData?.storage?.usedPercentage || 70}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                    <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-100">
                      <span className="text-gray-400 block font-mono">HEADROOM</span>
                      <span className="font-bold text-gray-800">
                        {Math.max(0, 500 - (overviewData?.storage?.dbSizeMb || 349.4)).toFixed(1)} MB Safe
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-100">
                      <span className="text-gray-400 block font-mono">DIAGRAM ASSETS</span>
                      <span className="font-bold text-gray-800">
                        {overviewData?.storage?.questionsWithDiagrams?.toLocaleString() || "9,495"} Attached
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 2. PRODUCTION REA & QUESTION BANK HEALTH */}
              <div className="bg-gradient-to-br from-zinc-900 via-slate-900 to-black text-white rounded-2xl p-6 shadow-xl border border-white/10">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Database className="w-4 h-4 text-emerald-400" />
                    <span className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-300">
                      Live Ingested Q Bank
                    </span>
                  </div>
                  <span className="flex items-center gap-1.5 text-[10px] font-mono text-emerald-400 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span>PRODUCTION</span>
                  </span>
                </div>

                <div className="text-3xl sm:text-4xl font-black mb-1 tracking-tight">
                  {overviewData?.totalQuestions?.toLocaleString() || "263,617"}
                </div>
                <p className="text-xs text-zinc-400 mb-5">
                  Verified questions across <strong>{overviewData?.totalExams || 42} official exam portals</strong>.
                </p>

                <div className="grid grid-cols-2 gap-2 mb-5 text-xs">
                  <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                    <span className="text-zinc-400 text-[10px] block font-mono">OFFICIAL EXAMS</span>
                    <span className="font-bold text-white">{overviewData?.totalExams || 42} Active</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                    <span className="text-zinc-400 text-[10px] block font-mono">STUDENT SESSIONS</span>
                    <span className="font-bold text-white">{overviewData?.totalAttempts?.toLocaleString() || "12,480"}</span>
                  </div>
                </div>

                <Link
                  href="/admin/questions"
                  className="w-full py-2.5 px-4 bg-white text-zinc-900 hover:bg-zinc-100 text-xs font-bold rounded-xl shadow-md transition-all flex items-center justify-center gap-2 active:scale-[0.98]"
                >
                  <Search className="w-3.5 h-3.5 text-zinc-700" />
                  <span>Search & Edit Live Questions →</span>
                </Link>
              </div>

              {/* 3. CROWDSOURCED QA & ERROR HOTLIST */}
              <div className="bg-white rounded-2xl p-6 shadow-xs border border-gray-200">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Flag className="w-4 h-4 text-rose-500" />
                    <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider">
                      Student QA Bounty Desk
                    </h3>
                  </div>
                  {overviewData?.pendingReports ? (
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                      {overviewData.pendingReports} PENDING
                    </span>
                  ) : (
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                      INBOX ZERO
                    </span>
                  )}
                </div>

                {overviewData?.urgentReports && overviewData.urgentReports.length > 0 ? (
                  <div className="space-y-2.5">
                    {overviewData.urgentReports.map((report) => (
                      <div
                        key={report.id}
                        className="p-3 rounded-xl bg-gray-50 border border-gray-100 space-y-1 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[9px] font-mono font-bold uppercase text-rose-600 bg-rose-50 px-1.5 py-0.2 rounded border border-rose-200">
                            {report.issueType.replace("_", " ")}
                          </span>
                          <span className="text-[10px] text-gray-400 font-mono">
                            {report.examName}
                          </span>
                        </div>
                        <p className="text-gray-700 text-[11px] font-mono line-clamp-1">
                          {report.questionSnippet}
                        </p>
                      </div>
                    ))}
                    <Link
                      href="/admin/reports"
                      className="block w-full py-2 text-center text-xs font-bold text-rose-600 hover:text-rose-700 bg-rose-50/70 hover:bg-rose-50 rounded-xl transition-colors border border-rose-200"
                    >
                      Open QA Desk ({overviewData.pendingReports}) →
                    </Link>
                  </div>
                ) : (
                  <div className="py-4 text-center">
                    <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto mb-1.5" />
                    <p className="text-xs font-bold text-gray-800">All student reports resolved</p>
                    <p className="text-[11px] text-gray-500">Students earn coins when their reported corrections are verified.</p>
                  </div>
                )}
              </div>
            </div>
            
          </div>
        )}
      </div>
    </div>
  );
}
