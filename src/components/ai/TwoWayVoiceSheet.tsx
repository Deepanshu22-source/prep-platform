"use client";

import React from "react";
import LiveVoiceOrbOverlay from "./LiveVoiceOrbOverlay";
import type { TutorLanguage } from "@/lib/ai/indicLanguages";

export interface TwoWayVoiceSheetProps {
  isOpen: boolean;
  onClose: () => void;
  domain: "PRACTICE_DOUBT" | "PERFORMANCE_COACH" | "CITIZEN_NOTICE";
  title: string;
  subtitle?: string;
  contextData: string;
  initialGreeting?: string;
  starterPrompts?: string[];
  guestId?: string | null;
  language?: TutorLanguage;
  onLanguageChange?: (lang: TutorLanguage) => void;
  questionId?: string;
  targetExam?: string;
}

export default function TwoWayVoiceSheet({
  isOpen,
  onClose,
  domain,
  title,
  contextData,
  guestId,
  language,
  onLanguageChange,
  questionId,
  targetExam,
}: TwoWayVoiceSheetProps) {
  return (
    <LiveVoiceOrbOverlay
      isOpen={isOpen}
      onClose={onClose}
      domain={domain}
      title={title}
      contextData={contextData}
      guestId={guestId}
      language={language}
      onLanguageChange={onLanguageChange}
      questionId={questionId}
      targetExam={targetExam}
    />
  );
}
