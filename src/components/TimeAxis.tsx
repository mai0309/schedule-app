import { hourLabels, minutesToPercent } from "@/lib/time";

// グリッド上部の時間ラベル（8 9 10 … 19）
export function TimeAxis({ labelWidthClass }: { labelWidthClass: string }) {
  return (
    <div className="flex items-end">
      <div className={labelWidthClass} />
      <div className="relative h-5 flex-1">
        {hourLabels().map((h) => (
          <span
            key={h}
            className="absolute -translate-x-1/2 text-[10px] tabular-nums text-zinc-400"
            style={{ left: `${minutesToPercent(h * 60)}%` }}
          >
            {h}
          </span>
        ))}
      </div>
    </div>
  );
}

// トラック背景の縦罫線（各正時）
export function HourGridLines() {
  return (
    <div className="pointer-events-none absolute inset-0">
      {hourLabels().map((h) => (
        <div
          key={h}
          className="absolute top-0 bottom-0 w-px bg-zinc-100"
          style={{ left: `${minutesToPercent(h * 60)}%` }}
        />
      ))}
    </div>
  );
}
