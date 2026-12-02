"use client";

import React, { useState, useEffect, useTransition, useCallback } from "react";
import {
  Bell,
  Check,
  X,
  Smartphone,
  Mail,
  Award,
  Ticket,
  Calendar,
  KeyRound,
  FileText,
  AlertCircle,
  Radio,
  ChevronDown,
  ChevronUp
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import {
  getStudentAlertPreferencesAction,
  saveStudentAlertPreferencesAction,
  savePushSubscriptionAction,
  unsubscribePushAction,
} from "@/actions/examUpdates";
import { EXAM_CATEGORIES } from "@/components/SearchableDropdown";
import { urlBase64ToUint8Array } from "@/lib/sentinel/web-push-formatter";

export default function NotificationPreferencesSection() {
  const { user, activeUserId, targetExam, setTargetExam } = useUser();
  const resolvedActorId = user?.id || activeUserId;
  const [isPending, startTransition] = useTransition();

  const [targetExams, setTargetExams] = useState<string[]>([targetExam]);
  const [notifyResults, setNotifyResults] = useState(true);
  const [notifyAdmitCards, setNotifyAdmitCards] = useState(true);
  const [notifyExamDates, setNotifyExamDates] = useState(true);
  const [notifyAnswerKeys, setNotifyAnswerKeys] = useState(true);
  const [notifySyllabusChanges, setNotifySyllabusChanges] = useState(true);
  const [inAppEnabled, setInAppEnabled] = useState(true);
  const [pushEnabled, setPushEnabled] = useState<boolean>(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return false;
    return Notification.permission === "granted";
  });
  const [emailEnabled, setEmailEnabled] = useState(false);
  const [emailAddress, setEmailAddress] = useState(user?.email || "");

  const [pushPermission, setPushPermission] = useState<NotificationPermission>(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return "default";
    return Notification.permission;
  });
  const [pushSupported] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return "serviceWorker" in navigator && "PushManager" in window;
  });
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Collapsible disclosure for granular topics
  const [showTopics, setShowTopics] = useState(false);

  // Active topics count
  const activeTopicsCount = [
    notifyResults,
    notifyAdmitCards,
    notifyExamDates,
    notifyAnswerKeys,
    notifySyllabusChanges
  ].filter(Boolean).length;

  // Central save helper for auto-persistence
  const persistPreferences = useCallback((overrides: {
    targetExams?: string[];
    notifyResults?: boolean;
    notifyAdmitCards?: boolean;
    notifyExamDates?: boolean;
    notifyAnswerKeys?: boolean;
    notifySyllabusChanges?: boolean;
    inAppEnabled?: boolean;
    pushEnabled?: boolean;
    emailEnabled?: boolean;
    emailAddress?: string | null;
  } = {}) => {
    setErrorMessage(null);
    startTransition(async () => {
      const examsToSave = overrides.targetExams ?? targetExams;
      const res = await saveStudentAlertPreferencesAction({
        userId: resolvedActorId || "guest-device",
        targetExams: examsToSave,
        notifyResults: overrides.notifyResults ?? notifyResults,
        notifyAdmitCards: overrides.notifyAdmitCards ?? notifyAdmitCards,
        notifyExamDates: overrides.notifyExamDates ?? notifyExamDates,
        notifyAnswerKeys: overrides.notifyAnswerKeys ?? notifyAnswerKeys,
        notifySyllabusChanges: overrides.notifySyllabusChanges ?? notifySyllabusChanges,
        notifyCorrigendums: true,
        inAppEnabled: overrides.inAppEnabled ?? inAppEnabled,
        pushEnabled: overrides.pushEnabled ?? pushEnabled,
        emailEnabled: overrides.emailEnabled ?? emailEnabled,
        emailAddress: (overrides.emailAddress !== undefined ? overrides.emailAddress : emailAddress) || null,
      });

      if (res.success) {
        setSavedSuccess(true);
        setTimeout(() => setSavedSuccess(false), 2000);
      } else {
        setErrorMessage(res.error || "Failed to save alert preferences.");
      }
    });
  }, [resolvedActorId, targetExams, targetExam, setTargetExam, notifyResults, notifyAdmitCards, notifyExamDates, notifyAnswerKeys, notifySyllabusChanges, inAppEnabled, pushEnabled, emailEnabled, emailAddress]);

  // Hydrate preferences from database (scoped to user or isolated guest UUID)
  useEffect(() => {
    if (!resolvedActorId) return;
    let isMounted = true;

    getStudentAlertPreferencesAction(resolvedActorId).then((res) => {
      if (isMounted && res.success && res.data) {
        const d = res.data;
        if (d.targetExams && d.targetExams.length > 0) {
          setTargetExams(d.targetExams);
        } else if (targetExam) {
          setTargetExams([targetExam]);
        }
        setNotifyResults(d.notifyResults ?? true);
        setNotifyAdmitCards(d.notifyAdmitCards ?? true);
        setNotifyExamDates(d.notifyExamDates ?? true);
        setNotifyAnswerKeys(d.notifyAnswerKeys ?? true);
        setNotifySyllabusChanges(d.notifySyllabusChanges ?? true);
        setInAppEnabled(d.inAppEnabled ?? true);
        setPushEnabled(d.pushEnabled ?? false);
        setEmailEnabled(d.emailEnabled ?? false);
        if (d.emailAddress) setEmailAddress(d.emailAddress);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [resolvedActorId, targetExam]);

  // Handle Push Toggle
  const handleTogglePush = async (enable: boolean) => {
    if (!enable) {
      setPushEnabled(false);
      persistPreferences({ pushEnabled: false });
      if (pushSupported && "serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = await reg?.pushManager.getSubscription();
        if (sub) {
          await sub.unsubscribe();
          await unsubscribePushAction(sub.endpoint);
        }
      }
      return;
    }

    if (!pushSupported) {
      setErrorMessage("Push alerts require a supported browser and HTTPS connection.");
      return;
    }

    try {
      const perm = await Notification.requestPermission();
      setPushPermission(perm);
      if (perm !== "granted") {
        setErrorMessage("Push notification permission was denied in your browser settings.");
        setPushEnabled(false);
        persistPreferences({ pushEnabled: false });
        return;
      }

      const res = await fetch("/api/push/subscribe");
      const { publicKey } = await res.json();
      if (!publicKey) throw new Error("VAPID public key not found.");

      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource
      });

      const subJson = sub.toJSON();
      if (!subJson.endpoint || !subJson.keys?.p256dh || !subJson.keys?.auth) {
        throw new Error("Invalid push subscription keys.");
      }

      await savePushSubscriptionAction({
        endpoint: subJson.endpoint,
        keys: {
          p256dh: subJson.keys.p256dh,
          auth: subJson.keys.auth,
        },
        targetExam: targetExams[0] || targetExam,
        userId: user?.id,
        userAgent: navigator.userAgent
      });

      setPushEnabled(true);
      persistPreferences({ pushEnabled: true });
      setErrorMessage(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMessage(`Could not enable push: ${msg}`);
      setPushEnabled(false);
      persistPreferences({ pushEnabled: false });
    }
  };

  // Add Target Exam
  const handleAddExam = (exam: string) => {
    if (!exam || targetExams.includes(exam)) return;
    const updated = [...targetExams, exam];
    setTargetExams(updated);
    persistPreferences({ targetExams: updated });
  };

  // Remove Target Exam
  const handleRemoveExam = (examToRemove: string) => {
    if (targetExams.length <= 1) {
      setErrorMessage("You must keep at least one targeted exam goal.");
      return;
    }
    const updated = targetExams.filter((e) => e !== examToRemove);
    setTargetExams(updated);
    if (targetExam === examToRemove && updated.length > 0) {
      setTargetExam(updated[0]);
    }
    persistPreferences({ targetExams: updated });
  };

  // Flatten popular exams for quick select
  const allAvailableExams = Object.entries(EXAM_CATEGORIES).flatMap(([cat, list]) =>
    list.map((e) => ({ exam: e, category: cat }))
  );

  return (
    <div className="space-y-4">
      {/* Group Header with Status Indicator */}
      <div className="flex items-center justify-between px-1">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 font-mono flex items-center gap-1.5">
            <Bell className="w-3.5 h-3.5 text-zinc-400" />
            <span>Real-time Exam Circulars</span>
          </h3>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
            Instant admit card, answer key, and exam date notices.
          </p>
        </div>

        {isPending ? (
          <span className="text-[10px] text-zinc-400 flex items-center gap-1 font-mono">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-ping" />
            Saving...
          </span>
        ) : savedSuccess ? (
          <span className="text-[10px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-mono font-semibold bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
            <Check className="w-3 h-3 text-emerald-500" />
            Saved
          </span>
        ) : null}
      </div>

      {errorMessage && (
        <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-300 text-xs font-medium flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* ── 1. TARGETED EXAMS INSET CARD ────────────────────────────────── */}
      <div className="bg-white dark:bg-[#0c0d14] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] shadow-xs p-4 space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-zinc-900 dark:text-white">
            Monitored Exam Circulars
          </label>
          <span className="text-[10px] font-mono bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-full font-bold">
            {targetExams.length} Active
          </span>
        </div>

        {/* Active Chips */}
        <div className="flex flex-wrap gap-1.5">
          {targetExams.map((exam) => (
            <span
              key={exam}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-zinc-100 dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08] text-xs font-medium text-zinc-900 dark:text-white"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
              <span>{exam}</span>
              <button
                type="button"
                onClick={() => handleRemoveExam(exam)}
                className="text-zinc-400 hover:text-rose-500 ml-0.5 p-0.5 cursor-pointer rounded transition-colors"
                title="Remove exam"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>

        {/* Add Exam Selector */}
        <div className="relative">
          <select
            className="w-full bg-zinc-50 dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.08] rounded-xl text-xs text-zinc-700 dark:text-zinc-300 py-2.5 px-3 focus:outline-none cursor-pointer appearance-none hover:border-black/20 dark:hover:border-white/20 transition-colors"
            onChange={(e) => {
              if (e.target.value) {
                handleAddExam(e.target.value);
                e.target.value = "";
              }
            }}
            defaultValue=""
          >
            <option value="" disabled className="bg-white text-zinc-900 dark:bg-[#0c0d14] dark:text-white">
              + Add another exam to monitor...
            </option>
            {allAvailableExams
              .filter((item) => !targetExams.includes(item.exam))
              .map((item) => (
                <option key={item.exam} value={item.exam} className="bg-white text-zinc-900 dark:bg-[#0c0d14] dark:text-white">
                  {item.exam} ({item.category})
                </option>
              ))}
          </select>
          <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-zinc-400 text-xs">
            ▾
          </div>
        </div>
      </div>

      {/* ── 2. DELIVERY CHANNELS INSET GROUP ────────────────────────────── */}
      <div className="bg-white dark:bg-[#0c0d14] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] shadow-xs divide-y divide-black/[0.04] dark:divide-white/[0.04] overflow-hidden">
        {/* Exam Pulse In-App Feed */}
        <div className="flex items-center justify-between px-4 py-3.5 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Radio className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-zinc-900 dark:text-white truncate">Exam Pulse Feed</div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">Official verified circulars on your dashboard</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const next = !inAppEnabled;
              setInAppEnabled(next);
              persistPreferences({ inAppEnabled: next });
            }}
            className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
              inAppEnabled ? "bg-emerald-500" : "bg-zinc-200 dark:bg-zinc-700"
            }`}
          >
            <span
              className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform block absolute top-0.5 ${
                inAppEnabled ? "right-0.5" : "left-0.5"
              }`}
            />
          </button>
        </div>

        {/* Mobile Push */}
        <div className="flex items-center justify-between px-4 py-3.5 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
              <Smartphone className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-zinc-900 dark:text-white truncate">Mobile Push Alerts</div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                {pushPermission === "granted" ? "Active on device" : "Instant notification when circular drops"}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleTogglePush(!pushEnabled)}
            className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
              pushEnabled ? "bg-emerald-500" : "bg-zinc-200 dark:bg-zinc-700"
            }`}
          >
            <span
              className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform block absolute top-0.5 ${
                pushEnabled ? "right-0.5" : "left-0.5"
              }`}
            />
          </button>
        </div>

        {/* Email Alerts */}
        <div className="px-4 py-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Mail className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-zinc-900 dark:text-white truncate">Email Dispatch</div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">Admit cards & results PDF dispatch</div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const next = !emailEnabled;
                setEmailEnabled(next);
                persistPreferences({ emailEnabled: next });
              }}
              className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                emailEnabled ? "bg-emerald-500" : "bg-zinc-200 dark:bg-zinc-700"
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform block absolute top-0.5 ${
                  emailEnabled ? "right-0.5" : "left-0.5"
                }`}
              />
            </button>
          </div>

          {emailEnabled && (
            <div className="pt-1">
              <input
                type="email"
                value={emailAddress}
                onChange={(e) => setEmailAddress(e.target.value)}
                onBlur={() => persistPreferences({ emailAddress })}
                placeholder="Enter alert email address"
                className="w-full bg-zinc-50 dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08] rounded-xl text-xs text-zinc-900 dark:text-zinc-100 py-2.5 px-3 focus:outline-none"
              />
            </div>
          )}
        </div>
      </div>

      {/* ── 3. COLLAPSIBLE TOPICS DISCLOSURE ─────────────────────────────── */}
      <div className="bg-white dark:bg-[#0c0d14] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] shadow-xs overflow-hidden">
        <button
          type="button"
          onClick={() => setShowTopics(!showTopics)}
          className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors cursor-pointer text-left"
        >
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-zinc-900 dark:text-white">
              Alert Topics & Categories
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 font-bold">
              {activeTopicsCount}/5 Active
            </span>
          </div>
          <div className="flex items-center gap-1 text-xs text-zinc-400 font-medium">
            <span>{showTopics ? "Hide" : "Customize"}</span>
            {showTopics ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </div>
        </button>

        {showTopics && (
          <div className="border-t border-black/[0.04] dark:border-white/[0.04] divide-y divide-black/[0.03] dark:divide-white/[0.03] px-2 py-1">
            {/* Results */}
            <div 
              onClick={() => {
                const next = !notifyResults;
                setNotifyResults(next);
                persistPreferences({ notifyResults: next });
              }}
              className="flex items-center justify-between p-2.5 rounded-xl hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <Award className="w-4 h-4 text-emerald-500 shrink-0" />
                <span className="text-xs text-zinc-800 dark:text-zinc-200 font-medium">Exam Results & Merit Lists</span>
              </div>
              <input
                type="checkbox"
                checked={notifyResults}
                readOnly
                className="accent-emerald-500 rounded cursor-pointer pointer-events-none"
              />
            </div>

            {/* Admit Cards */}
            <div 
              onClick={() => {
                const next = !notifyAdmitCards;
                setNotifyAdmitCards(next);
                persistPreferences({ notifyAdmitCards: next });
              }}
              className="flex items-center justify-between p-2.5 rounded-xl hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <Ticket className="w-4 h-4 text-amber-500 shrink-0" />
                <span className="text-xs text-zinc-800 dark:text-zinc-200 font-medium">Admit Cards & City Intimation</span>
              </div>
              <input
                type="checkbox"
                checked={notifyAdmitCards}
                readOnly
                className="accent-emerald-500 rounded cursor-pointer pointer-events-none"
              />
            </div>

            {/* Exam Dates */}
            <div 
              onClick={() => {
                const next = !notifyExamDates;
                setNotifyExamDates(next);
                persistPreferences({ notifyExamDates: next });
              }}
              className="flex items-center justify-between p-2.5 rounded-xl hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <Calendar className="w-4 h-4 text-sky-500 shrink-0" />
                <span className="text-xs text-zinc-800 dark:text-zinc-200 font-medium">Exam Dates & Shift Timelines</span>
              </div>
              <input
                type="checkbox"
                checked={notifyExamDates}
                readOnly
                className="accent-emerald-500 rounded cursor-pointer pointer-events-none"
              />
            </div>

            {/* Answer Keys */}
            <div 
              onClick={() => {
                const next = !notifyAnswerKeys;
                setNotifyAnswerKeys(next);
                persistPreferences({ notifyAnswerKeys: next });
              }}
              className="flex items-center justify-between p-2.5 rounded-xl hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <KeyRound className="w-4 h-4 text-purple-500 shrink-0" />
                <span className="text-xs text-zinc-800 dark:text-zinc-200 font-medium">Official Answer Keys & Objections</span>
              </div>
              <input
                type="checkbox"
                checked={notifyAnswerKeys}
                readOnly
                className="accent-emerald-500 rounded cursor-pointer pointer-events-none"
              />
            </div>

            {/* Syllabus & Circulars */}
            <div 
              onClick={() => {
                const next = !notifySyllabusChanges;
                setNotifySyllabusChanges(next);
                persistPreferences({ notifySyllabusChanges: next });
              }}
              className="flex items-center justify-between p-2.5 rounded-xl hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <FileText className="w-4 h-4 text-rose-500 shrink-0" />
                <span className="text-xs text-zinc-800 dark:text-zinc-200 font-medium">Syllabus Rationalization & Corrigendums</span>
              </div>
              <input
                type="checkbox"
                checked={notifySyllabusChanges}
                readOnly
                className="accent-emerald-500 rounded cursor-pointer pointer-events-none"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
