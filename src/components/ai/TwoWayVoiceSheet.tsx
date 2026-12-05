"use client";

import React from "react";
import LiveVoiceOrbOverlay from "./LiveVoiceOrbOverlay";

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
}

export default function TwoWayVoiceSheet({
  isOpen,
  onClose,
  domain,
  title,
  contextData,
  guestId,
}: TwoWayVoiceSheetProps) {
  return (
    <LiveVoiceOrbOverlay
      isOpen={isOpen}
      onClose={onClose}
      domain={domain}
      title={title}
      contextData={contextData}
      guestId={guestId}
    />
  );
}
