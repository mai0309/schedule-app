"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { TimeAxis, HourGridLines } from "@/components/TimeAxis";
import {
  SLOT_COUNT,
  assignLanes,
  daysInMonth,
  isPast,
  minutesToDbTime,
  minutesToPercent,
  minutesToTime,
  slotToMinutes,
  spanToWidthPercent,
  timeToMinutes,
  todayStr,
  weekdayJp,
  weekdayIndex,
} from "@/lib/time";
import {
  createSchedule,
  deleteSchedule,
  fetchSchedulesForUserInRange,
  fetchUser,
  updateSchedule,
} from "@/lib/schedules";
import type { Schedule, User } from "@/lib/supabase";

const LABEL_W = "w-20 shrink-0";
const LANE_H = 26; // 1レーンの高さ(px)

type BlockEditor =
  | { mode: "create"; date: string; startMin: number; endMin: number }
  | { mode: "edit"; schedule: Schedule }
  | null;

export default function PersonalPage() {
  const params = useParams<{ userId: string }>();
  const userId = Number(params.userId);

  const [user, setUser] = useState<User | null>(null);
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth()); // 0-indexed
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [editor, setEditor] = useState<BlockEditor>(null);

  const days = useMemo(() => daysInMonth(year, month), [year, month]);

  const load = useCallback(async () => {
    setLoading(true);
    const from = days[0];
    const to = days[days.length - 1];
    const data = await fetchSchedulesForUserInRange(userId, from, to);
    setSchedules(data);
    setLoading(false);
  }, [userId, days]);

  useEffect(() => {
    fetchUser(userId).then(setUser);
  }, [userId]);
  useEffect(() => {
    load();
  }, [load]);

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

  const byDate = useMemo(() => {
    const map: Record<string, Schedule[]> = {};
    for (const s of schedules) (map[s.date] ??= []).push(s);
    return map;
  }, [schedules]);

  async function handleSave(title: string) {
    if (!editor) return;
    if (editor.mode === "create") {
      await createSchedule({
        user_id: userId,
        date: editor.date,
        start_time: minutesToDbTime(editor.startMin),
        end_time: minutesToDbTime(editor.endMin),
        title,
      });
    } else {
      await updateSchedule(editor.schedule.id, { title });
    }
    setEditor(null);
    await load();
  }

  async function handleDelete() {
    if (!editor || editor.mode !== "edit") return;
    await deleteSchedule(editor.schedule.id);
    setEditor(null);
    await load();
  }

  return (
    <div className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <Link href="/" className="text-xs text-zinc-400 hover:text-zinc-600">
            ← トップ
          </Link>
          <h1 className="mt-1 text-xl font-semibold tracking-tight">
            {user ? `${user.name}さんの予定` : "予定"}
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
        グリッド上をドラッグして予定を追加 / 既存の予定をクリックして編集
      </p>

      <div className="rounded-xl border border-zinc-200 bg-white p-3 shadow-sm">
        <TimeAxis labelWidthClass={LABEL_W} />
        <div className="mt-1 divide-y divide-zinc-100">
          {days.map((date) => (
            <DayRow
              key={date}
              date={date}
              schedules={byDate[date] ?? []}
              editable={!isPast(date)}
              onCreate={(startMin, endMin) =>
                setEditor({ mode: "create", date, startMin, endMin })
              }
              onClickBlock={(s) => setEditor({ mode: "edit", schedule: s })}
            />
          ))}
        </div>
        {loading && (
          <p className="py-4 text-center text-xs text-zinc-400">読み込み中…</p>
        )}
      </div>

      <BlockDialog
        editor={editor}
        onClose={() => setEditor(null)}
        onSave={handleSave}
        onDelete={handleDelete}
      />
    </div>
  );
}

function DayRow({
  date,
  schedules,
  editable,
  onCreate,
  onClickBlock,
}: {
  date: string;
  schedules: Schedule[];
  editable: boolean;
  onCreate: (startMin: number, endMin: number) => void;
  onClickBlock: (s: Schedule) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ a: number; b: number } | null>(null);
  const isToday = date === todayStr();

  const laned = useMemo(
    () =>
      assignLanes(
        schedules.map((s) => ({
          ...s,
          start: timeToMinutes(s.start_time),
          end: timeToMinutes(s.end_time),
        }))
      ),
    [schedules]
  );
  const laneCount = laned.length ? laned[0].laneCount : 1;
  const trackHeight = Math.max(1, laneCount) * LANE_H + 8;

  function slotFromEvent(e: React.PointerEvent) {
    const rect = trackRef.current!.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    return Math.max(0, Math.min(SLOT_COUNT, Math.round(ratio * SLOT_COUNT)));
  }

  function onPointerDown(e: React.PointerEvent) {
    if (!editable) return;
    if ((e.target as HTMLElement).dataset.block) return; // ブロック上では新規作成しない
    const slot = slotFromEvent(e);
    setDrag({ a: slot, b: slot });
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!drag) return;
    setDrag({ ...drag, b: slotFromEvent(e) });
  }
  function onPointerUp() {
    if (!drag) return;
    let start = Math.min(drag.a, drag.b);
    let end = Math.max(drag.a, drag.b);
    if (end === start) end = start + 1; // クリックだけなら15分
    setDrag(null);
    onCreate(slotToMinutes(start), slotToMinutes(end));
  }

  const dow = weekdayIndex(date);
  const dayNum = Number(date.split("-")[2]);

  return (
    <div className="flex items-stretch">
      <div
        className={`${LABEL_W} flex flex-col justify-center py-1 text-xs tabular-nums ${
          isToday ? "font-semibold text-zinc-900" : "text-zinc-500"
        }`}
      >
        <span>
          {dayNum}日
          <span
            className={
              dow === 0 ? "text-red-400" : dow === 6 ? "text-blue-400" : ""
            }
          >
            ({weekdayJp(date)})
          </span>
        </span>
      </div>
      <div
        ref={trackRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        className={`relative flex-1 ${
          editable ? "cursor-crosshair" : "bg-zinc-50/60"
        }`}
        style={{ height: trackHeight, touchAction: "none" }}
      >
        <HourGridLines />

        {laned.map((s) => (
          <button
            key={s.id}
            data-block="1"
            onClick={() => onClickBlock(s)}
            className="absolute overflow-hidden rounded-md bg-indigo-500 px-1.5 text-left text-[11px] leading-tight text-white shadow-sm transition hover:bg-indigo-600"
            style={{
              left: `${minutesToPercent(s.start)}%`,
              width: `${spanToWidthPercent(s.start, s.end)}%`,
              top: s.lane * LANE_H + 4,
              height: LANE_H - 4,
            }}
          >
            <span className="block truncate font-medium">{s.title}</span>
            <span className="block truncate text-[9px] text-indigo-100">
              {minutesToTime(s.start)}-{minutesToTime(s.end)}
            </span>
          </button>
        ))}

        {drag && (
          <div
            className="pointer-events-none absolute rounded-md border border-indigo-400 bg-indigo-300/40"
            style={{
              left: `${minutesToPercent(
                slotToMinutes(Math.min(drag.a, drag.b))
              )}%`,
              width: `${spanToWidthPercent(
                slotToMinutes(Math.min(drag.a, drag.b)),
                slotToMinutes(Math.max(drag.a, drag.b) || Math.min(drag.a, drag.b) + 1)
              )}%`,
              top: 4,
              height: LANE_H - 4,
            }}
          />
        )}
      </div>
    </div>
  );
}

function BlockDialog({
  editor,
  onClose,
  onSave,
  onDelete,
}: {
  editor: BlockEditor;
  onClose: () => void;
  onSave: (title: string) => void;
  onDelete: () => void;
}) {
  const [title, setTitle] = useState("");

  useEffect(() => {
    if (editor?.mode === "edit") setTitle(editor.schedule.title);
    else setTitle("");
  }, [editor]);

  const open = editor !== null;
  const range =
    editor?.mode === "create"
      ? `${minutesToTime(editor.startMin)} - ${minutesToTime(editor.endMin)}`
      : editor?.mode === "edit"
        ? `${editor.schedule.start_time.slice(0, 5)} - ${editor.schedule.end_time.slice(0, 5)}`
        : "";

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>
            {editor?.mode === "edit" ? "予定を編集" : "予定を追加"}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <p className="text-sm tabular-nums text-zinc-500">{range}</p>
          <Input
            autoFocus
            placeholder="予定の内容（例: 役員会議）"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && title.trim()) onSave(title.trim());
            }}
          />
        </div>
        <DialogFooter className="sm:justify-between">
          {editor?.mode === "edit" ? (
            <Button variant="ghost" size="sm" onClick={onDelete}>
              <Trash2 className="mr-1 h-4 w-4" /> 削除
            </Button>
          ) : (
            <span />
          )}
          <Button
            size="sm"
            disabled={!title.trim()}
            onClick={() => onSave(title.trim())}
          >
            保存
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
