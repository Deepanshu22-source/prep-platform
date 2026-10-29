/**
 * Formats seconds into MM:SS format
 */
export function formatTime(totalSeconds: number): string {
  if (totalSeconds < 0) return "00:00";
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

/**
 * Calculates a mock percentile based on accuracy (for MVP display)
 */
export function calculateEstimatedPercentile(accuracyPct: number): string {
  if (accuracyPct < 0 || accuracyPct > 100) return "0.0";
  return Math.min(99.9, Math.max(15, (accuracyPct * 0.9) + 12)).toFixed(1);
}
