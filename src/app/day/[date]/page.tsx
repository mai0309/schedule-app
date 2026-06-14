"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { TimeAxis, HourGridLines } from "@/components/TimeAxis";
import {
  DAY_END_MIN,
  DAY_START_MIN,
  assignLanes,
  minutesToPercent,
  minutesToTime,
  spanToWidthPercent,
  timeToMinutes,
  todayStr,
  weekdayJp,
} from "@/lib/time";
import { fetchSchedulesForDate, fetchUsers } from "@/lib/schedules";
import type { Schedule, User } from "@/lib/supabase";

const LABEL_W = "w-20 shrink-0";
const LANE_H = 26;

const COLORS = [
  "bg-indigo-500",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-rose-500",
  "bg-sky-500",
  "bg-violet-500",
  "bg-teal-500",
  "bg-orange-500",
  "bg-pink-500",
  "bg-cyan-500",
];

export default function DayPage() {
  const params = useParams<{ date: string }>();
  const date = params.date;

  const [users, setUsers] = useState<User[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [nowMin, setNowMin] = useState<number | null>(null);

  const load = useCallback(async () => {
    const [u, s] = await Promise.all([
      fetchUsers(),
      fetchSchedulesForDate(date),
    ]);
    setUsers(u);
    setSchedules(s);
  }, [date]);

  useEffect(() => {
    load();
  }, [load]);

  // 今日だけ現在時刻ラインを出す（1分ごとに更新）
  useEffect(() => {
    if (date !== todayStr()) {
      setNowMin(null);
      return;
    }
    const update = () => {
      const d = new Date();
      setNowMin(d.getHours() * 60 + d.getMinutes());
    };
    update();
    const t = setInterval(update, 60_000);
    return () => clearInterval(t);
  }, [date]);

  const byUser = useMemo(() => {
    const map: Record<number, Schedule[]> = {};
    for (const s of schedules) (map[s.user_id] ??= []).push(s);
    return map;
  }, [schedules]);

  const showNowLine =
    nowMin !== null && nowMin >= DAY_START_MIN && nowMin <= DAY_END_MIN;

  return (
    <div className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
      <div className="mb-6">
        <Link
          href="/calendar"
          className="text-xs text-zinc-400 hover:text-zinc-600"
        >
          ← カレンダー
        </Link>
        <h1 className="mt-1 text-xl font-semibold tracking-tight">
          {date}（{weekdayJp(date)}）の予定
        </h1>
      </div>

      <div className="rounded-xl border border-zinc-200 bg-white p-3 shadow-sm">
        <TimeAxis labelWidthClass={LABEL_W} />
        <div className="relative mt-1 divide-y divide-zinc-100">
          {/* 現在時刻ライン（全行を貫く） */}
          {showNowLine && (
            <div
              className="pointer-events-none absolute top-0 bottom-0 z-10"
              style={{
                left: `calc(5rem + (100% - 5rem) * ${
                  minutesToPercent(nowMin!) / 100
                })`,
              }}
            >
              <div className="h-full w-0.5 bg-red-500" />
            </div>
          )}

          {users.map((u, idx) => {
            const laned = assignLanes(
              (byUser[u.id] ?? []).map((s) => ({
                ...s,
                start: timeToMinutes(s.start_time),
                end: timeToMinutes(s.end_time),
              }))
            );
            const laneCount = laned.length ? laned[0].laneCount : 1;
            const height = Math.max(1, laneCount) * LANE_H + 8;
            const color = COLORS[idx % COLORS.length];
            return (
              <div key={u.id} className="flex items-stretch">
                <Link
                  href={`/me/${u.id}`}
                  className={`${LABEL_W} flex items-center py-1 text-sm font-medium text-zinc-600 hover:text-indigo-600 hover:underline`}
                >
                  {u.name}
                </Link>
                <div className="relative flex-1" style={{ height }}>
                  <HourGridLines />
                  {laned.map((s) => (
                    <div
                      key={s.id}
                      className={`absolute overflow-hidden rounded-md px-1.5 text-[11px] leading-tight text-white shadow-sm ${color}`}
                      style={{
                        left: `${minutesToPercent(s.start)}%`,
                        width: `${spanToWidthPercent(s.start, s.end)}%`,
                        top: s.lane * LANE_H + 4,
                        height: LANE_H - 4,
                      }}
                      title={`${minutesToTime(s.start)}-${minutesToTime(s.end)} ${s.title}`}
                    >
                      <span className="block truncate font-medium">
                        {s.title}
                      </span>
                      <span className="block truncate text-[9px] opacity-80">
                        {minutesToTime(s.start)}-{minutesToTime(s.end)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
