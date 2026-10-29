"use client";

import React, { useState, useEffect } from "react";
import { upsertSeoExam, getAllSeoExams, quickUpdateExamDates, getExamPhasesForSeo } from "@/actions/seo";
import Link from "next/link";
import { Zap, Calendar, ExternalLink, CheckCircle, AlertCircle, RefreshCw, FileText } from "lucide-react";

export default function AdminSeoPage() {
  const [exams, setExams] = useState<any[]>([]);
  const [examPhases, setExamPhases] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // Active view: "quick" (30-second date updater) or "full" (full creator)
  const [activeTab, setActiveTab] = useState<"quick" | "full">("quick");

  // Quick Updater State
  const [selectedQuickSlug, setSelectedQuickSlug] = useState("");
  const [quickForm, setQuickForm] = useState({
    status: "NOTIFICATION_EXPECTED",
    statusBadgeText: "",
    admitCardReleased: false,
    admitCardReleaseDate: "",
    admitCardDownloadUrl: "",
    examDateText: "",
    applicationStartText: "",
    applicationEndText: "",
    resultDateText: ""
  });

  // Full Creator / Editor Form State
  const [formData, setFormData] = useState({
    slug: "",
    title: "",
    shortTitle: "",
    metaDescription: "",
    about: "",
    authorityName: "",
    officialWebsiteUrl: "",
    status: "NOTIFICATION_EXPECTED",
    statusBadgeText: "",
    admitCardReleased: false,
    admitCardReleaseDate: "",
    admitCardDownloadUrl: "",
    admitCardSteps: ["Visit the official portal", "Click on Admit Card tab", "Enter Registration Number & DOB", "Download and print 2 copies"],
    documentsRequired: ["Original Photo ID (Aadhaar / Voter ID)", "2 Passport Size Photos", "Printed Admit Card"],
    notificationDateText: "",
    applicationStartText: "",
    applicationEndText: "",
    examDateText: "",
    resultDateText: "",
    vacancies: "",
    examPhaseId: "",
    fees: { generalOBC: "₹100", scStPh: "Exempted", femaleAll: "Exempted" },
    eligibility: { ageLimit: "18 - 32 Years", ageRelaxation: "SC/ST: 5 Yrs, OBC: 3 Yrs", qualification: "Bachelor's Degree / 12th Pass" },
    faqs: [
      { question: "When will the Admit Card be released?", answer: "Admit card is usually released 7-10 days before the exam date on the official website." },
      { question: "What is the official website to download the admit card?", answer: "Candidates can download their hall ticket directly from the official authority portal." },
      { question: "Is there negative marking in the exam?", answer: "Yes, standard negative marking is applied for incorrect answers as per the official scheme." }
    ]
  });

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    const [seoExams, phases] = await Promise.all([
      getAllSeoExams(),
      getExamPhasesForSeo()
    ]);
    setExams(seoExams);
    setExamPhases(phases);

    if (seoExams.length > 0 && !selectedQuickSlug) {
      selectExamForQuickUpdate(seoExams[0]);
    }
    setLoading(false);
  }

  function selectExamForQuickUpdate(exam: any) {
    setSelectedQuickSlug(exam.slug);
    setQuickForm({
      status: exam.status || "NOTIFICATION_EXPECTED",
      statusBadgeText: exam.statusBadgeText || "",
      admitCardReleased: exam.admitCardReleased || false,
      admitCardReleaseDate: exam.admitCardReleaseDate || "",
      admitCardDownloadUrl: exam.admitCardDownloadUrl || "",
      examDateText: exam.examDateText || "",
      applicationStartText: exam.applicationStartText || "",
      applicationEndText: exam.applicationEndText || "",
      resultDateText: exam.resultDateText || ""
    });
  }

  const handleQuickSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedQuickSlug) return;
    setLoading(true);
    setMessage(null);

    const res = await quickUpdateExamDates(selectedQuickSlug, quickForm);
    if (res.success) {
      setMessage({ text: "⚡ Live dates & status updated in under 1 second! Public page is refreshed.", type: "success" });
      const updatedExams = await getAllSeoExams();
      setExams(updatedExams);
    } else {
      setMessage({ text: "Failed to update: " + res.error, type: "error" });
    }
    setLoading(false);
  };

  const handleFullSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    const res = await upsertSeoExam({
      ...formData,
      slug: formData.slug.toLowerCase().replace(/\s+/g, "-")
    });

    if (res.success) {
      setMessage({ text: "✅ Exam page published to database successfully!", type: "success" });
      const updatedExams = await getAllSeoExams();
      setExams(updatedExams);
    } else {
      setMessage({ text: "Error saving exam: " + res.error, type: "error" });
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10 font-sans">
      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* TOP HEADER */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-6">
          <div>
            <div className="flex items-center space-x-3 mb-2">
              <span className="bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 text-xs font-black uppercase tracking-wider px-3 py-1 rounded-full flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-indigo-400" /> Live Exam CMS & SEO Engine
              </span>
              <span className="text-xs text-slate-500 font-mono">52-Exam Network</span>
            </div>
            <h1 className="text-3xl md:text-4xl font-black tracking-tight text-white">
              Exam Notification & SEO Manager
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              Update exam dates, admit card links, and lifecycle badges in 30 seconds. All changes reflect live on Google immediately.
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <Link 
              href="/admin" 
              className="px-4 py-2 bg-slate-900 border border-slate-700 hover:bg-slate-800 text-slate-300 font-bold text-sm rounded-xl transition-all"
            >
              ← Back to Admin
            </Link>
          </div>
        </div>

        {/* FEEDBACK ALERT */}
        {message && (
          <div className={`p-4 rounded-xl border flex items-center space-x-3 ${
            message.type === "success" 
              ? "bg-emerald-950/60 border-emerald-500/40 text-emerald-200" 
              : "bg-rose-950/60 border-rose-500/40 text-rose-200"
          }`}>
            {message.type === "success" ? <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" /> : <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />}
            <p className="text-sm font-semibold">{message.text}</p>
          </div>
        )}

        {/* TAB SWITCHER */}
        <div className="flex bg-slate-900 border border-slate-800 rounded-2xl p-1.5 max-w-md">
          <button
            onClick={() => setActiveTab("quick")}
            className={`flex-1 py-2.5 px-4 text-xs font-black rounded-xl uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
              activeTab === "quick" 
                ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/30" 
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Zap className="w-4 h-4" /> 30-Sec Quick Updater
          </button>
          <button
            onClick={() => setActiveTab("full")}
            className={`flex-1 py-2.5 px-4 text-xs font-black rounded-xl uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
              activeTab === "full" 
                ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/30" 
                : "text-slate-400 hover:text-white"
            }`}
          >
            <FileText className="w-4 h-4" /> Full Exam Creator
          </button>
        </div>

        {/* TAB 1: 30-SECOND QUICK UPDATER */}
        {activeTab === "quick" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            
            {/* LEFT 2 COLS: THE QUICK FORM */}
            <div className="lg:col-span-2 bg-slate-900/80 border border-slate-800 rounded-3xl p-6 md:p-8 backdrop-blur-xl">
              <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    <Zap className="w-5 h-5 text-amber-400" /> Real-Time Date & Admit Card Dispatch
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Select an active exam to push today's notification or admit card update.
                  </p>
                </div>

                {/* Exam Dropdown */}
                {exams.length > 0 && (
                  <select 
                    value={selectedQuickSlug}
                    onChange={e => {
                      const found = exams.find(x => x.slug === e.target.value);
                      if (found) selectExamForQuickUpdate(found);
                    }}
                    className="bg-slate-950 border border-slate-700 text-white font-bold text-sm rounded-xl px-4 py-2.5 outline-none focus:border-indigo-500"
                  >
                    {exams.map(x => (
                      <option key={x.slug} value={x.slug}>
                        {x.shortTitle} ({x.status})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {exams.length === 0 ? (
                <div className="text-center py-12 border border-dashed border-slate-800 rounded-2xl">
                  <p className="text-slate-400 font-medium mb-3">No SEO exam pages published yet.</p>
                  <button 
                    onClick={() => setActiveTab("full")}
                    className="px-5 py-2.5 bg-indigo-600 text-white text-xs font-bold rounded-xl uppercase tracking-wider"
                  >
                    Create First Exam Page →
                  </button>
                </div>
              ) : (
                <form onSubmit={handleQuickSave} className="space-y-6">
                  
                  {/* Status Lifecycle Switcher */}
                  <div className="bg-slate-950/60 border border-slate-800 p-5 rounded-2xl">
                    <label className="block text-xs font-black uppercase tracking-wider text-slate-400 mb-3">
                      Current Exam Lifecycle Stage
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {[
                        { key: "NOTIFICATION_EXPECTED", label: "🟡 Expected", desc: "Notification Soon" },
                        { key: "APPLICATION_ACTIVE", label: "🔵 Apply Online", desc: "Registration Open" },
                        { key: "ADMIT_CARD_OUT", label: "🟢 Admit Card OUT", desc: "Live Direct Link" },
                        { key: "EXAM_ONGOING", label: "🟠 Exam Underway", desc: "Shifts Active" },
                        { key: "RESULT_DECLARED", label: "⚪ Result Declared", desc: "Scorecard Out" }
                      ].map(stage => (
                        <button
                          type="button"
                          key={stage.key}
                          onClick={() => {
                            setQuickForm({
                              ...quickForm,
                              status: stage.key,
                              admitCardReleased: stage.key === "ADMIT_CARD_OUT" ? true : quickForm.admitCardReleased,
                              statusBadgeText: stage.key === "ADMIT_CARD_OUT" ? "🟢 Admit Card OUT NOW — Direct Download Link" : quickForm.statusBadgeText
                            });
                          }}
                          className={`p-3 text-left rounded-xl border transition-all ${
                            quickForm.status === stage.key
                              ? "bg-indigo-600/20 border-indigo-500 text-white shadow-md shadow-indigo-500/10"
                              : "bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700"
                          }`}
                        >
                          <p className="text-xs font-black">{stage.label}</p>
                          <p className="text-[10px] text-slate-500 mt-0.5">{stage.desc}</p>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Admit Card Controls */}
                  <div className="bg-slate-950/60 border border-slate-800 p-5 rounded-2xl space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-bold text-white">Admit Card Active Toggle</h3>
                        <p className="text-xs text-slate-400">Controls the prominent green download button on the public page.</p>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input 
                          type="checkbox" 
                          checked={quickForm.admitCardReleased}
                          onChange={e => setQuickForm({ ...quickForm, admitCardReleased: e.target.checked })}
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                      <div>
                        <label className="block text-xs font-bold text-slate-400 mb-1">Admit Card Date Text</label>
                        <input 
                          type="text" 
                          placeholder="e.g. 12th Oct 2026 (Live Now)" 
                          value={quickForm.admitCardReleaseDate}
                          onChange={e => setQuickForm({ ...quickForm, admitCardReleaseDate: e.target.value })}
                          className="w-full bg-slate-900 border border-slate-800 text-white text-sm rounded-xl p-3 outline-none focus:border-indigo-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-400 mb-1">Direct Official Download URL</label>
                        <input 
                          type="url" 
                          placeholder="https://ssc.gov.in/admit-card..." 
                          value={quickForm.admitCardDownloadUrl}
                          onChange={e => setQuickForm({ ...quickForm, admitCardDownloadUrl: e.target.value })}
                          className="w-full bg-slate-900 border border-slate-800 text-white text-sm rounded-xl p-3 outline-none focus:border-indigo-500"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Dates Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-400 mb-1">Exam Date(s)</label>
                      <input 
                        type="text" 
                        placeholder="e.g. 18th Nov - 2nd Dec 2026" 
                        value={quickForm.examDateText}
                        onChange={e => setQuickForm({ ...quickForm, examDateText: e.target.value })}
                        className="w-full bg-slate-900 border border-slate-800 text-white text-sm rounded-xl p-3 outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-400 mb-1">Application Window</label>
                      <input 
                        type="text" 
                        placeholder="e.g. 24 June - 24 July 2026" 
                        value={quickForm.applicationEndText}
                        onChange={e => setQuickForm({ ...quickForm, applicationEndText: e.target.value })}
                        className="w-full bg-slate-900 border border-slate-800 text-white text-sm rounded-xl p-3 outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-400 mb-1">Result Date</label>
                      <input 
                        type="text" 
                        placeholder="e.g. January 2027" 
                        value={quickForm.resultDateText}
                        onChange={e => setQuickForm({ ...quickForm, resultDateText: e.target.value })}
                        className="w-full bg-slate-900 border border-slate-800 text-white text-sm rounded-xl p-3 outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <button
                    disabled={loading}
                    type="submit"
                    className="w-full py-4 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 text-white font-black rounded-xl shadow-lg shadow-indigo-500/20 transition-all flex items-center justify-center space-x-2 text-base cursor-pointer"
                  >
                    <Zap className="w-5 h-5" />
                    <span>{loading ? "Publishing to Network..." : "Publish Live Update (1-Second Sync)"}</span>
                  </button>
                </form>
              )}
            </div>

            {/* RIGHT COL: ACTIVE PORTAL LIST */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 h-fit sticky top-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-white text-sm uppercase tracking-wider">
                  Live Public Portals ({exams.length})
                </h3>
                <button onClick={loadData} className="text-slate-500 hover:text-white p-1 rounded">
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>

              {exams.length === 0 ? (
                <p className="text-slate-500 text-xs italic">No published exams yet.</p>
              ) : (
                <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
                  {exams.map(ex => (
                    <div 
                      key={ex.id}
                      onClick={() => selectExamForQuickUpdate(ex)}
                      className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                        selectedQuickSlug === ex.slug
                          ? "bg-indigo-950/40 border-indigo-500/50 shadow-md"
                          : "bg-slate-950/40 border-slate-800 hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-black text-white text-sm">{ex.shortTitle}</span>
                        <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                          ex.status === "ADMIT_CARD_OUT"
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                            : ex.status === "APPLICATION_ACTIVE"
                            ? "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                            : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                        }`}>
                          {ex.status?.replace("_", " ")}
                        </span>
                      </div>
                      
                      <p className="text-[11px] text-slate-400 truncate">
                        Exam: {ex.examDateText || "TBA"} • AC: {ex.admitCardReleased ? "OUT" : "Expected"}
                      </p>

                      <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
                        <span className="text-slate-500 text-[10px] font-mono">/exams/{ex.slug}</span>
                        <Link 
                          href={`/exams/${ex.slug}`} 
                          target="_blank"
                          onClick={e => e.stopPropagation()}
                          className="text-indigo-400 hover:text-indigo-300 font-bold flex items-center gap-1 text-[11px]"
                        >
                          Preview <ExternalLink className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>
        )}

        {/* TAB 2: FULL EXAM CREATOR */}
        {activeTab === "full" && (
          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 md:p-10 max-w-4xl mx-auto backdrop-blur-xl">
            <h2 className="text-2xl font-black text-white mb-1">Full Exam Portal Creator</h2>
            <p className="text-slate-400 text-sm mb-8">
              Publish a new exam landing page connected to our live syllabus and Google Schema.
            </p>

            <form onSubmit={handleFullSave} className="space-y-6">
              
              {/* Slugs & Titles */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">URL Slug *</label>
                  <input 
                    required 
                    type="text" 
                    placeholder="e.g. ssc-cgl-2026" 
                    value={formData.slug} 
                    onChange={e => setFormData({ ...formData, slug: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white text-sm outline-none focus:border-indigo-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Short Title *</label>
                  <input 
                    required 
                    type="text" 
                    placeholder="e.g. SSC CGL 2026" 
                    value={formData.shortTitle} 
                    onChange={e => setFormData({ ...formData, shortTitle: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white text-sm outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Full Title (H1) */}
              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Full SEO Title (H1) *</label>
                <input 
                  required 
                  type="text" 
                  placeholder="e.g. SSC CGL 2026: Exam Date, Admit Card, Syllabus PDF & Exam Pattern" 
                  value={formData.title} 
                  onChange={e => setFormData({ ...formData, title: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white text-sm outline-none focus:border-indigo-500"
                />
              </div>

              {/* Meta Description */}
              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Meta Description (For Google Snippet) *</label>
                <textarea 
                  required 
                  rows={2}
                  placeholder="Official notification dates, admit card download steps, chapter-wise syllabus weightage and free mock test links."
                  value={formData.metaDescription} 
                  onChange={e => setFormData({ ...formData, metaDescription: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white text-sm outline-none focus:border-indigo-500"
                />
              </div>

              {/* Authority & Database Taxonomy Link */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Conducting Body</label>
                  <input 
                    type="text" 
                    placeholder="e.g. Staff Selection Commission" 
                    value={formData.authorityName} 
                    onChange={e => setFormData({ ...formData, authorityName: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white text-sm outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Official Website URL</label>
                  <input 
                    type="url" 
                    placeholder="https://ssc.gov.in" 
                    value={formData.officialWebsiteUrl} 
                    onChange={e => setFormData({ ...formData, officialWebsiteUrl: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white text-sm outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Link Database Syllabus</label>
                  <select 
                    value={formData.examPhaseId}
                    onChange={e => setFormData({ ...formData, examPhaseId: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white text-sm outline-none focus:border-indigo-500"
                  >
                    <option value="">None (Custom Syllabus)</option>
                    {examPhases.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.category})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* About Exam */}
              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">About Exam</label>
                <textarea 
                  rows={3}
                  placeholder="Overview of the recruitment drive, selection stages, and career scope."
                  value={formData.about} 
                  onChange={e => setFormData({ ...formData, about: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white text-sm outline-none focus:border-indigo-500"
                />
              </div>

              {/* Vacancies & Dates */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Total Vacancies</label>
                  <input 
                    type="text" 
                    placeholder="e.g. 17,727 Posts" 
                    value={formData.vacancies} 
                    onChange={e => setFormData({ ...formData, vacancies: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white text-sm outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Exam Date(s)</label>
                  <input 
                    type="text" 
                    placeholder="e.g. 18th Nov - 2nd Dec 2026" 
                    value={formData.examDateText} 
                    onChange={e => setFormData({ ...formData, examDateText: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white text-sm outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Admit Card Date</label>
                  <input 
                    type="text" 
                    placeholder="e.g. Expected 1st Week of Nov" 
                    value={formData.admitCardReleaseDate} 
                    onChange={e => setFormData({ ...formData, admitCardReleaseDate: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white text-sm outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <button
                disabled={loading}
                type="submit"
                className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-lg shadow-indigo-600/30 transition-all text-base cursor-pointer"
              >
                {loading ? "Publishing Page..." : "Publish Full Exam Hub"}
              </button>
            </form>
          </div>
        )}

      </div>
    </div>
  );
}
