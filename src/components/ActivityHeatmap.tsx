"use client";

import React, { useState, useMemo } from "react";
import { ActivityDay, ActivityStats } from "@/actions/userActivity";
import { Calendar, Check, ChevronDown, ChevronUp } from "lucide-react";

interface ActivityHeatmapProps {
  activityMap: Record<string, ActivityDay>;
  stats: ActivityStats;
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY_LABELS = ["Mon", "", "Wed", "", "Fri", "", "Sun"];

export default function ActivityHeatmap({ activityMap, stats }: ActivityHeatmapProps) {
  const [showYearGrid, setShowYearGrid] = useState(false);
  const [hoveredDay, setHoveredDay] = useState<{
    day: ActivityDay | null;
    x: number;
    y: number;
  } | null>(null);

  // 1. Current Week Data (7 Days: Mon–Sun) for Apple-Style Activity Bar
  const currentWeekDays = useMemo(() => {
    const now = new Date();
    const currentDayOfWeek = (now.getDay() + 6) % 7; // Monday = 0, Sunday = 6
    const monday = new Date(now);
    monday.setDate(now.getDate() - currentDayOfWeek);
    monday.setHours(0, 0, 0, 0);

    const dayShortNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const days = [];

    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const dayNum = String(d.getDate()).padStart(2, "0");
      const dateKey = `${y}-${m}-${dayNum}`;
      const isToday = i === currentDayOfWeek;
      const isFuture = i > currentDayOfWeek;
      const dayData = activityMap[dateKey] || { count: 0, level: 0, accuracy: 0 };

      days.push({
        label: dayShortNames[i],
        dayNumber: d.getDate(),
        dateKey,
        isToday,
        isFuture,
        count: dayData.count,
        level: dayData.level,
      });
    }
    return days;
  }, [activityMap]);

  // 2. Generate 53 weeks (columns) x 7 days (rows, Mon=0 to Sun=6) for on-demand archive
  const { weeks, monthHeaders } = useMemo(() => {
    const now = new Date();
    const currentDayOfWeek = (now.getDay() + 6) % 7;
    const endOfWeek = new Date(now);
    endOfWeek.setDate(now.getDate() + (6 - currentDayOfWeek));
    endOfWeek.setHours(23, 59, 59, 999);

    const startOfGrid = new Date(endOfWeek);
    startOfGrid.setDate(endOfWeek.getDate() - (53 * 7 - 1));
    startOfGrid.setHours(0, 0, 0, 0);

    const generatedWeeks: Array<Array<{ date: string; dateObj: Date; dayData: ActivityDay; isFuture: boolean }>> = [];
    const months: Array<{ name: string; weekIndex: number }> = [];
    let lastMonth = -1;

    const cur = new Date(startOfGrid);

    for (let w = 0; w < 53; w++) {
      const weekDays: Array<{ date: string; dateObj: Date; dayData: ActivityDay; isFuture: boolean }> = [];

      for (let d = 0; d < 7; d++) {
        const y = cur.getFullYear();
        const m = String(cur.getMonth() + 1).padStart(2, "0");
        const dayNum = String(cur.getDate()).padStart(2, "0");
        const dateKey = `${y}-${m}-${dayNum}`;

        const isFuture = cur > now;
        const fallbackDay: ActivityDay = {
          date: dateKey,
          count: 0,
          correct: 0,
          timeSpent: 0,
          accuracy: 0,
          level: 0
        };

        const dayData = activityMap[dateKey] || fallbackDay;

        if (d === 0) {
          const currentMonth = cur.getMonth();
          if (currentMonth !== lastMonth) {
            months.push({ name: MONTH_NAMES[currentMonth], weekIndex: w });
            lastMonth = currentMonth;
          }
        }

        weekDays.push({
          date: dateKey,
          dateObj: new Date(cur),
          dayData,
          isFuture
        });

        cur.setDate(cur.getDate() + 1);
      }

      generatedWeeks.push(weekDays);
    }

    return { weeks: generatedWeeks, monthHeaders: months };
  }, [activityMap]);

  // Color classes for intensity levels
  const getCellClasses = (level: number, isFuture: boolean) => {
    if (isFuture) {
      return "bg-black/30 border border-white/[0.03] opacity-20 cursor-default";
    }
    switch (level) {
      case 1:
        return "bg-[#30D158]/30 border border-[#30D158]/40 hover:border-[#30D158] hover:scale-125 hover:z-10";
      case 2:
        return "bg-[#30D158]/60 border border-[#30D158]/70 hover:border-[#30D158] hover:scale-125 hover:z-10";
      case 3:
        return "bg-[#30D158]/85 border border-[#30D158] hover:scale-125 hover:z-10";
      case 4:
        return "bg-[#30D158] border border-white/40 hover:scale-125 hover:z-10";
      case 0:
      default:
        return "bg-zinc-200 dark:bg-white/[0.06] border border-black/[0.05] dark:border-white/[0.06] hover:border-black/20 dark:hover:border-white/20 hover:scale-110";
    }
  };

  const formatTooltipDate = (dateStr: string) => {
    try {
      const parts = dateStr.split("-");
      const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      return d.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric"
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="p-4 sm:p-6 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] shadow-xs space-y-4 sm:space-y-6 font-sans">
      {/* 1. APPLE CONSISTENCY HEADER & 365-DAY ARCHIVE TOGGLE */}
      <div className="flex items-center justify-between gap-3 pb-3 sm:pb-4 border-b border-zinc-100 dark:border-white/[0.06]">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-emerald-600 dark:text-[#30D158] shrink-0" />
            <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white tracking-tight truncate">
              Weekly Practice Rhythm
            </h3>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 hidden xs:block truncate">
            Maintain your daily rhythm — steady practice builds long-term recall
          </p>
        </div>

        <button
          onClick={() => setShowYearGrid((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:text-black dark:hover:text-white bg-zinc-100 dark:bg-white/[0.06] hover:bg-zinc-200/70 dark:hover:bg-white/[0.1] border border-zinc-200/80 dark:border-white/[0.08] transition-all cursor-pointer shrink-0"
        >
          <span>{showYearGrid ? "Hide Matrix" : "365-Day Matrix"}</span>
          {showYearGrid ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* 2. APPLE 7-DAY HABIT TRACKER (Current Week: Mon - Sun) */}
      <div className="grid grid-cols-7 gap-1.5 sm:gap-3">
        {currentWeekDays.map((day) => {
          const isDone = day.count > 0;
          return (
            <div
              key={day.dateKey}
              className={`flex flex-col items-center justify-between py-2 sm:py-3 px-1 sm:px-2 rounded-2xl border transition-all text-center min-h-[94px] sm:min-h-[110px] ${
                day.isToday
                  ? "bg-emerald-500/[0.08] border-emerald-500/40 shadow-xs ring-1 ring-emerald-500/20"
                  : "bg-zinc-50/80 dark:bg-white/[0.02] border-zinc-200/60 dark:border-white/[0.06]"
              }`}
            >
              <div className="space-y-0.5">
                <span
                  className={`text-[10px] sm:text-[11px] font-bold tracking-wider uppercase block ${
                    day.isToday
                      ? "text-emerald-600 dark:text-[#30D158]"
                      : "text-zinc-500 dark:text-zinc-400"
                  }`}
                >
                  {day.label}
                </span>
                <span className="text-[10px] sm:text-[11px] font-mono text-zinc-400 dark:text-zinc-500">
                  {day.dayNumber}
                </span>
              </div>

              {/* Status Indicator */}
              <div className="my-1 sm:my-2">
                {day.isFuture ? (
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border border-dashed border-zinc-300 dark:border-white/20 flex items-center justify-center text-zinc-300 dark:text-white/20">
                    <span className="text-[10px]">•</span>
                  </div>
                ) : isDone ? (
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-emerald-500/15 border border-emerald-500 text-emerald-600 dark:text-[#30D158] flex items-center justify-center shadow-xs">
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  </div>
                ) : day.isToday ? (
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border-2 border-emerald-500 flex items-center justify-center">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                  </div>
                ) : (
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-zinc-100 dark:bg-white/[0.04] border border-zinc-200/80 dark:border-white/[0.06] flex items-center justify-center text-zinc-400 dark:text-zinc-500">
                    <span className="text-xs font-mono">—</span>
                  </div>
                )}
              </div>

              {/* Solved Count or Rest */}
              <div className="pb-0.5">
                {day.isFuture ? (
                  <span className="text-[10px] sm:text-[11px] text-zinc-400 dark:text-zinc-500 font-mono">
                    —
                  </span>
                ) : isDone ? (
                  <span className="text-[10px] sm:text-[11px] font-semibold text-emerald-600 dark:text-[#30D158] font-mono">
                    {day.count} Qs
                  </span>
                ) : (
                  <span className={`text-[10px] sm:text-[11px] font-medium ${
                    day.isToday ? "text-emerald-600 dark:text-emerald-400 font-semibold" : "text-zinc-400 dark:text-zinc-500"
                  }`}>
                    {day.isToday ? "Pending" : "Rest"}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 3. 365-DAY HEATMAP GRID (Collapsible on demand) */}
      {showYearGrid && (
        <div className="pt-4 border-t border-black/[0.08] dark:border-white/[0.08] space-y-4 animate-in fade-in duration-200">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-900 dark:text-white">
              Full 365-Day Matrix (53 Weeks)
            </span>
            <span className="text-xs text-zinc-500 dark:text-white/40">
              Hover square for details
            </span>
          </div>

          <div className="overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-zinc-800 scrollbar-track-transparent">
            <div className="inline-block min-w-[760px] select-none">
              {/* Month Headers */}
              <div className="flex text-[11px] font-mono text-zinc-500 mb-1.5 pl-8">
                {weeks.map((_, index) => {
                  const month = monthHeaders.find((m) => m.weekIndex === index);
                  return (
                    <div key={index} className="w-3.5 mr-1 text-left flex-shrink-0">
                      {month ? month.name : ""}
                    </div>
                  );
                })}
              </div>

              {/* Grid: 7 Rows (Mon-Sun) */}
              <div className="flex gap-1.5">
                {/* Day Labels on left */}
                <div className="flex flex-col gap-1 pr-1.5 text-[9px] font-mono text-zinc-500 leading-[14px]">
                  {DAY_LABELS.map((lbl, idx) => (
                    <div key={idx} className="h-3.5 flex items-center justify-end w-6">
                      {lbl}
                    </div>
                  ))}
                </div>

                {/* Weeks columns */}
                <div className="flex gap-1">
                  {weeks.map((week, wIdx) => (
                    <div key={wIdx} className="flex flex-col gap-1">
                      {week.map((item, dIdx) => (
                        <div
                          key={dIdx}
                          onMouseEnter={(e) => {
                            if (!item.isFuture) {
                              const rect = e.currentTarget.getBoundingClientRect();
                              setHoveredDay({
                                day: item.dayData,
                                x: rect.left + rect.width / 2,
                                y: rect.top,
                              });
                            }
                          }}
                          onMouseLeave={() => setHoveredDay(null)}
                          className={`w-3.5 h-3.5 rounded-sm transition-all duration-150 cursor-pointer ${getCellClasses(
                            item.dayData.level,
                            item.isFuture
                          )}`}
                        />
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Heatmap Legend */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-black/[0.06] dark:border-white/[0.06] text-xs text-zinc-500 dark:text-zinc-400 font-mono">
            <div className="flex items-center gap-1.5">
              <span>Past Year Accuracy:</span>
              <span className="text-[#30D158] font-bold">{stats.accuracyYear}%</span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-xs text-zinc-400 dark:text-white/40">Less</span>
              <div className="w-3 h-3 rounded-sm bg-zinc-200 dark:bg-white/[0.06] border border-black/[0.05] dark:border-white/[0.06]" title="0 questions" />
              <div className="w-3 h-3 rounded-sm bg-[#30D158]/30 border border-[#30D158]/40" title="1-9 questions" />
              <div className="w-3 h-3 rounded-sm bg-[#30D158]/60 border border-[#30D158]/70" title="10-19 questions" />
              <div className="w-3 h-3 rounded-sm bg-[#30D158]/85 border border-[#30D158]" title="20-39 questions" />
              <div className="w-3 h-3 rounded-sm bg-[#30D158] border border-white/40" title="40+ questions" />
              <span className="text-xs text-zinc-400 dark:text-white/40">More</span>
            </div>
          </div>
        </div>
      )}

      {/* 4. FLOATING HOVER TOOLTIP */}
      {hoveredDay && hoveredDay.day && (
        <div
          className="fixed pointer-events-none z-50 transform -translate-x-1/2 -translate-y-full mb-2 bg-white/95 dark:bg-[#12131A]/95 backdrop-blur-xl border border-black/[0.08] dark:border-white/[0.12] rounded-2xl px-3.5 py-2.5 text-xs shadow-xl animate-in fade-in zoom-in-95 duration-100"
          style={{
            left: `${hoveredDay.x}px`,
            top: `${hoveredDay.y - 8}px`
          }}
        >
          <div className="font-semibold text-zinc-900 dark:text-white mb-0.5">
            {formatTooltipDate(hoveredDay.day.date)}
          </div>
          {hoveredDay.day.count > 0 ? (
            <div className="space-y-0.5 text-xs">
              <div className="text-emerald-600 dark:text-[#30D158] font-semibold">
                {hoveredDay.day.count} {hoveredDay.day.count === 1 ? "question" : "questions"} solved
              </div>
              <div className="text-zinc-600 dark:text-white/60">
                {hoveredDay.day.correct} correct ({hoveredDay.day.accuracy}% accuracy)
              </div>
              {hoveredDay.day.timeSpent > 0 && (
                <div className="text-zinc-500 dark:text-white/40">
                  {Math.round(hoveredDay.day.timeSpent / 60)}m practice time
                </div>
              )}
            </div>
          ) : (
            <div className="text-zinc-500 dark:text-white/40 text-xs">
              No questions practiced on this day
            </div>
          )}
        </div>
      )}
    </div>
  );
}
