"use client";

import React, { useState, useEffect, useTransition } from "react";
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
  AlertCircle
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
  const { user, targetExam, setTargetExam } = useUser();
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

  // Hydrate preferences from database
  useEffect(() => {
    if (!user?.id) return;
    let isMounted = true;

    getStudentAlertPreferencesAction(user.id).then((res) => {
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
  }, [user?.id, targetExam]);

  // Handle Push Toggle
  const handleTogglePush = async (enable: boolean) => {
    if (!enable) {
      setPushEnabled(false);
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
      setErrorMessage("Web push is not supported in this browser.");
      return;
    }

    try {
      const perm = await Notification.requestPermission();
      setPushPermission(perm);
      if (perm !== "granted") {
        setErrorMessage("Push notification permission was denied in your browser settings.");
        setPushEnabled(false);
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
      setErrorMessage(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMessage(`Failed to enable push: ${msg}`);
      setPushEnabled(false);
    }
  };

  // Add Target Exam
  const handleAddExam = (exam: string) => {
    if (!exam || targetExams.includes(exam)) return;
    const updated = [...targetExams, exam];
    setTargetExams(updated);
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
  };

  // Save Preferences
  const handleSave = () => {
    setErrorMessage(null);
    startTransition(async () => {
      const res = await saveStudentAlertPreferencesAction({
        userId: user?.id || "anonymous-student",
        targetExams,
        notifyResults,
        notifyAdmitCards,
        notifyExamDates,
        notifyAnswerKeys,
        notifySyllabusChanges,
        notifyCorrigendums: true,
        inAppEnabled,
        pushEnabled,
        emailEnabled,
        emailAddress: emailAddress || null,
      });

      if (res.success) {
        if (targetExams.length > 0 && targetExams[0] !== targetExam) {
          setTargetExam(targetExams[0]);
        }
        setSavedSuccess(true);
        setTimeout(() => setSavedSuccess(false), 3000);
      } else {
        setErrorMessage(res.error || "Failed to save notification preferences.");
      }
    });
  };

  // Flatten popular exams for dropdown
  const allAvailableExams = Object.entries(EXAM_CATEGORIES).flatMap(([cat, list]) =>
    list.map((e) => ({ exam: e, category: cat }))
  );

  return (
    <div className="mb-6">
      <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 px-1 mb-2 font-mono flex items-center gap-2">
        <Bell className="w-3.5 h-3.5 text-zinc-400" />
        <span>Target Exam Alerts & Circulars</span>
      </div>

      {savedSuccess && (
        <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-300 text-xs font-medium flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>Alert settings saved! You will only receive updates matching your goals.</span>
        </div>
      )}

      {errorMessage && (
        <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-300 text-xs font-medium flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="bg-white dark:bg-[#0c0d14] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] shadow-xs p-4 sm:p-5 divide-y divide-black/[0.04] dark:divide-white/[0.04] space-y-4">
        
        {/* 1. Target Exams Multi-Select Chips */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <div>
              <h4 className="text-xs font-semibold text-zinc-900 dark:text-white tracking-wide">Targeted Exam Goals</h4>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">
                Sentinel will filter circulars so you only receive alerts for these specific exams.
              </p>
            </div>
            <span className="text-[10px] font-mono bg-black/[0.04] dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-400 px-2 py-0.5 rounded-full border border-black/[0.08] dark:border-white/[0.08]">
              {targetExams.length} Selected
            </span>
          </div>

          {/* Active Chips */}
          <div className="flex flex-wrap gap-2 mb-3 pt-1">
            {targetExams.map((exam) => (
              <span
                key={exam}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.08] text-xs font-medium text-zinc-900 dark:text-white shadow-sm"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                {exam}
                <button
                  type="button"
                  onClick={() => handleRemoveExam(exam)}
                  className="ml-1 text-zinc-400 hover:text-black dark:hover:text-white p-0.5 rounded-md hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  title="Remove exam"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>

          {/* Quick Add Dropdown */}
          <div className="flex items-center gap-2">
            <select
              className="bg-black/[0.04] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08] rounded-xl text-xs text-zinc-900 dark:text-zinc-200 py-2 px-3 focus:outline-none cursor-pointer flex-1"
              onChange={(e) => {
                if (e.target.value) {
                  handleAddExam(e.target.value);
                  e.target.value = "";
                }
              }}
              defaultValue=""
            >
              <option value="" disabled className="bg-white text-zinc-900 dark:bg-[#060813] dark:text-white">+ Add another exam to monitor...</option>
              {allAvailableExams
                .filter((item) => !targetExams.includes(item.exam))
                .map((item) => (
                  <option key={item.exam} value={item.exam}>
                    {item.exam} ({item.category})
                  </option>
                ))}
            </select>
          </div>
        </div>

        {/* 2. Notification Channels */}
        <div className="pt-5">
          <h4 className="text-xs font-semibold text-zinc-900 dark:text-white tracking-wide mb-1">Delivery Channels</h4>
          <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mb-3">
            Choose where Sentinel delivers breaking circulars and instant roll number alerts.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* In-App Bell */}
            <label className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
              inAppEnabled ? "bg-black/[0.04] dark:bg-white/[0.06] border-emerald-500/30" : "bg-black/[0.02] dark:bg-white/[0.02] border-black/[0.06] dark:border-white/[0.06] opacity-60"
            }`}>
              <input
                type="checkbox"
                checked={inAppEnabled}
                onChange={(e) => setInAppEnabled(e.target.checked)}
                className="mt-0.5 accent-emerald-500 rounded cursor-pointer"
              />
              <div>
                <div className="text-xs font-medium text-zinc-900 dark:text-white flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" /> In-App Bell
                </div>
                <p className="text-[10px] text-zinc-600 dark:text-zinc-400 mt-0.5">Interactive nav counter with real-time updates.</p>
              </div>
            </label>

            {/* PWA Web Push */}
            <label className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
              pushEnabled ? "bg-black/[0.04] dark:bg-white/[0.06] border-emerald-500/30" : "bg-black/[0.02] dark:bg-white/[0.02] border-black/[0.06] dark:border-white/[0.06] opacity-60"
            }`}>
              <input
                type="checkbox"
                checked={pushEnabled}
                onChange={(e) => handleTogglePush(e.target.checked)}
                className="mt-0.5 accent-emerald-500 rounded cursor-pointer"
              />
              <div>
                <div className="text-xs font-medium text-zinc-900 dark:text-white flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" /> Mobile Push
                </div>
                <p className="text-[10px] text-zinc-600 dark:text-zinc-400 mt-0.5">
                  {pushPermission === "granted" ? "Lockscreen alerts enabled" : "Browser push notifications"}
                </p>
              </div>
            </label>

            {/* Email Digest */}
            <label className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
              emailEnabled ? "bg-black/[0.04] dark:bg-white/[0.06] border-emerald-500/30" : "bg-black/[0.02] dark:bg-white/[0.02] border-black/[0.06] dark:border-white/[0.06] opacity-60"
            }`}>
              <input
                type="checkbox"
                checked={emailEnabled}
                onChange={(e) => setEmailEnabled(e.target.checked)}
                className="mt-0.5 accent-emerald-500 rounded cursor-pointer"
              />
              <div>
                <div className="text-xs font-medium text-zinc-900 dark:text-white flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" /> Email Alerts
                </div>
                <p className="text-[10px] text-zinc-600 dark:text-zinc-400 mt-0.5">Critical result and admit card dispatch.</p>
              </div>
            </label>
          </div>

          {emailEnabled && (
            <div className="mt-3 flex items-center gap-2">
              <input
                type="email"
                value={emailAddress}
                onChange={(e) => setEmailAddress(e.target.value)}
                placeholder="Enter alert email address"
                className="flex-1 bg-black/[0.04] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08] rounded-xl text-xs text-zinc-900 dark:text-zinc-200 py-2 px-3 focus:outline-none"
              />
            </div>
          )}
        </div>

        {/* 3. Granular Alert Categories */}
        <div className="pt-5">
          <h4 className="text-xs font-semibold text-zinc-900 dark:text-white tracking-wide mb-1">Alert Categories</h4>
          <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mb-3">
            Select the types of government circulars you want to be notified about.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.06] cursor-pointer hover:border-black/20 dark:hover:border-white/20 transition-colors">
              <input
                type="checkbox"
                checked={notifyResults}
                onChange={(e) => setNotifyResults(e.target.checked)}
                className="accent-emerald-500 rounded cursor-pointer"
              />
              <Award className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
              <span className="text-xs text-zinc-700 dark:text-zinc-300 font-medium">Exam Results & Merit Lists</span>
            </label>

            <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.06] cursor-pointer hover:border-black/20 dark:hover:border-white/20 transition-colors">
              <input
                type="checkbox"
                checked={notifyAdmitCards}
                onChange={(e) => setNotifyAdmitCards(e.target.checked)}
                className="accent-emerald-500 rounded cursor-pointer"
              />
              <Ticket className="w-4 h-4 text-amber-500 dark:text-amber-400" />
              <span className="text-xs text-zinc-700 dark:text-zinc-300 font-medium">Admit Cards & City Intimation Slips</span>
            </label>

            <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.06] cursor-pointer hover:border-black/20 dark:hover:border-white/20 transition-colors">
              <input
                type="checkbox"
                checked={notifyExamDates}
                onChange={(e) => setNotifyExamDates(e.target.checked)}
                className="accent-emerald-500 rounded cursor-pointer"
              />
              <Calendar className="w-4 h-4 text-sky-500 dark:text-sky-400" />
              <span className="text-xs text-zinc-700 dark:text-zinc-300 font-medium">Exam Dates & Shift Timelines</span>
            </label>

            <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.06] cursor-pointer hover:border-black/20 dark:hover:border-white/20 transition-colors">
              <input
                type="checkbox"
                checked={notifyAnswerKeys}
                onChange={(e) => setNotifyAnswerKeys(e.target.checked)}
                className="accent-emerald-500 rounded cursor-pointer"
              />
              <KeyRound className="w-4 h-4 text-purple-500 dark:text-purple-400" />
              <span className="text-xs text-zinc-700 dark:text-zinc-300 font-medium">Official Answer Keys & Challenges</span>
            </label>

            <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.06] cursor-pointer hover:border-black/20 dark:hover:border-white/20 transition-colors sm:col-span-2">
              <input
                type="checkbox"
                checked={notifySyllabusChanges}
                onChange={(e) => setNotifySyllabusChanges(e.target.checked)}
                className="accent-emerald-500 rounded cursor-pointer"
              />
              <FileText className="w-4 h-4 text-rose-500 dark:text-rose-400" />
              <span className="text-xs text-zinc-700 dark:text-zinc-300 font-medium">Syllabus Changes, Corrigendums & Notifications</span>
            </label>
          </div>
        </div>

        {/* Save Button */}
        <div className="pt-5 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={handleSave}
            disabled={isPending}
            className="px-5 py-2.5 rounded-xl bg-black text-white hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 dark:text-black font-semibold text-xs transition-colors disabled:opacity-50 cursor-pointer shadow-sm flex items-center gap-2"
          >
            {isPending ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                <span>Saving Preferences...</span>
              </>
            ) : (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Save Alert Preferences</span>
              </>
            )}
          </button>
        </div>

      </div>
    </div>
  );
}
