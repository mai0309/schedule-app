// アプリの固定仕様（コード持ち）。運用しながら調整する値はここに集約する。

export const START_HOUR = 8; // タイムグリッドの左端
export const END_HOUR = 19; // タイムグリッドの右端
export const SLOT_MINUTES = 15; // 刻み

// ヒートマップの濃さの正規化上限（時間）。飽和したらここを調整するだけ。
export const HEATMAP_MAX_HOURS = 20;

// グリッドの総スロット数（8:00〜19:00 を15分刻み = 44）
export const SLOT_COUNT = ((END_HOUR - START_HOUR) * 60) / SLOT_MINUTES;
export const DAY_START_MIN = START_HOUR * 60;
export const DAY_END_MIN = END_HOUR * 60;

// "HH:MM:SS" / "HH:MM" → 0時からの分
export function timeToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

// 分 → "HH:MM"
export function minutesToTime(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

// 分 → "HH:MM:SS"（DB保存用）
export function minutesToDbTime(min: number): string {
  return `${minutesToTime(min)}:00`;
}

// スロットindex(0..SLOT_COUNT) → 分
export function slotToMinutes(slot: number): number {
  return DAY_START_MIN + slot * SLOT_MINUTES;
}

// 分 → グリッド上の左位置(%)。グリッド幅基準。
export function minutesToPercent(min: number): number {
  const clamped = Math.max(DAY_START_MIN, Math.min(DAY_END_MIN, min));
  return ((clamped - DAY_START_MIN) / (DAY_END_MIN - DAY_START_MIN)) * 100;
}

// 開始・終了の分 → 幅(%)
export function spanToWidthPercent(startMin: number, endMin: number): number {
  return minutesToPercent(endMin) - minutesToPercent(startMin);
}

// 時間ラベルの配列（8,9,...,19）
export function hourLabels(): number[] {
  const labels: number[] = [];
  for (let h = START_HOUR; h <= END_HOUR; h++) labels.push(h);
  return labels;
}

// ── 日付ユーティリティ（ローカルタイム基準、YYYY-MM-DD文字列で扱う） ──

export function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function todayStr(): string {
  return toDateStr(new Date());
}

// その年月(0-indexed month)の全日付文字列
export function daysInMonth(year: number, month: number): string[] {
  const result: string[] = [];
  const last = new Date(year, month + 1, 0).getDate();
  for (let d = 1; d <= last; d++) {
    result.push(toDateStr(new Date(year, month, d)));
  }
  return result;
}

const WEEKDAY_JP = ["日", "月", "火", "水", "木", "金", "土"];

export function weekdayJp(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  return WEEKDAY_JP[new Date(y, m - 1, d).getDay()];
}

export function weekdayIndex(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d).getDay();
}

// dateStr が今日より前か
export function isPast(dateStr: string): boolean {
  return dateStr < todayStr();
}

// レーン割り当て: 重なる予定を別の段(lane)に分ける。
// 各itemに lane と laneCount を付与して返す。
export function assignLanes<T extends { start: number; end: number }>(
  items: T[]
): (T & { lane: number; laneCount: number })[] {
  const sorted = [...items].sort((a, b) => a.start - b.start || a.end - b.end);
  const laneEnds: number[] = []; // 各レーンの現在の終端
  const withLane = sorted.map((item) => {
    let lane = laneEnds.findIndex((end) => end <= item.start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(item.end);
    } else {
      laneEnds[lane] = item.end;
    }
    return { ...item, lane };
  });
  // 重なりグループ内の最大レーン数を laneCount として全件に付与する。
  // 単純化のため全体の最大laneCountを使う（1日内の予定数は少ないため十分）。
  const laneCount = laneEnds.length;
  return withLane.map((item) => ({ ...item, laneCount }));
}
