"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  daysInMonth,
  todayStr,
  weekdayIndex,
} from "@/lib/time";
import { fetchSchedulesInRange } from "@/lib/schedules";
import type { Schedule } from "@/lib/supabase";

const WEEK = ["日", "月", "火", "水", "木", "金", "土"];

export default function CalendarPage() {
  const router = useRouter();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [schedules, setSchedules] = useState<Schedule[]>([]);

  const days = useMemo(() => daysInMonth(year, month), [year, month]);

  const load = useCallback(async () => {
    const data = await fetchSchedulesInRange(days[0], days[days.length - 1]);
    setSchedules(data);
  }, [days]);

  useEffect(() => {
    load();
  }, [load]);

  // 日付ごとの予定件数
  const countByDate = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of schedules) {
      map[s.date] = (map[s.date] ?? 0) + 1;
    }
    return map;
  }, [schedules]);

  function heatmapColor(count: number): string {
    if (count >= 11) return "rgba(239,68,68,0.85)";   // 赤
    if (count >= 6)  return "rgba(249,115,22,0.85)";  // オレンジ
    if (count >= 1)  return "rgba(250,204,21,0.9)";    // 黄（1〜5件）
    return "transparent";
  }

  function countTextColor(count: number): string {
    if (count >= 1) return "text-white";
    return "text-zinc-500";
  }

  function prevMonth() {
    const d = new Date(year, month - 1, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  }
  function nextMonth() {
    const d = new Date(year, month + 1, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  }

  const leadingBlanks = weekdayIndex(days[0]);

  return (
    <div className="mx-auto w-full max-w-2xl flex-1 px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <Link href="/" className="text-xs text-zinc-400 hover:text-zinc-600">
            ← トップ
          </Link>
          <h1 className="mt-1 text-xl font-semibold tracking-tight">
            月カレンダー
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={prevMonth}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="w-28 text-center text-sm font-medium tabular-nums">
            {year}年{month + 1}月
          </span>
          <Button variant="outline" size="icon" onClick={nextMonth}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <p className="mb-3 text-xs text-zinc-400">
        全員の予定件数で色分け（1〜5件=黄 / 6〜10件=橙 / 11件以上=赤）。日付をクリックすると全員の予定を表示。
      </p>

      <div className="rounded-xl border border-zinc-200 bg-white p-3 shadow-sm">
        <div className="mb-1 grid grid-cols-7 text-center text-[11px] text-zinc-400">
          {WEEK.map((w, i) => (
            <div
              key={w}
              className={i === 0 ? "text-red-400" : i === 6 ? "text-blue-400" : ""}
            >
              {w}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: leadingBlanks }).map((_, i) => (
            <div key={`b${i}`} />
          ))}
          {days.map((date) => {
            const count = countByDate[date] ?? 0;
            const isToday = date === todayStr();
            const dayNum = Number(date.split("-")[2]);
            const colored = count >= 5;
            return (
              <button
                key={date}
                onClick={() => router.push(`/day/${date}`)}
                className={`relative flex aspect-square flex-col items-start justify-start rounded-lg border p-1.5 text-left transition hover:ring-2 hover:ring-indigo-300 ${
                  isToday ? "border-indigo-500" : "border-zinc-100"
                }`}
                style={{ backgroundColor: heatmapColor(count) }}
              >
                <span
                  className={`text-xs tabular-nums ${
                    colored ? "text-white" : "text-zinc-600"
                  } ${isToday ? "font-bold" : ""}`}
                >
                  {dayNum}
                </span>
                {count > 0 && (
                  <span className={`mt-auto text-xs tabular-nums font-medium ${countTextColor(count)}`}>
                    {count}件
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
