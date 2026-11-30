/**
 * Lightweight native-feel haptic helper for supported mobile browsers & installed PWAs.
 * Gracefully no-ops on desktop or browsers without Vibration API (e.g., iOS Safari WebKit).
 */
export type HapticStyle = "light" | "medium" | "success" | "error";

const PATTERNS: Record<HapticStyle, number | number[]> = {
  light: 8,
  medium: 14,
  success: [10, 24, 12],
  error: [18, 28, 18],
};

export function triggerHaptic(style: HapticStyle = "light"): void {
  if (typeof window === "undefined" || typeof navigator === "undefined") return;
  try {
    if ("vibrate" in navigator && typeof navigator.vibrate === "function") {
      navigator.vibrate(PATTERNS[style]);
    }
  } catch {
    // Ignore blocked vibration calls before user activation
  }
}
