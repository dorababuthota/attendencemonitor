import { formatMonthDay } from "@/lib/datetime";
import { cn } from "@/lib/utils";

export interface TrendPoint {
  date: string;
  present: number;
  absent: number;
  percentage: number;
}

export function AttendanceTrend({ points }: { points: TrendPoint[] }) {
  const data = points.slice(-16);
  if (data.length === 0) {
    return (
      <div className="px-5 py-10 text-center text-xs text-slate-500">
        No finalized attendance in this date range yet.
      </div>
    );
  }
  return (
    <div className="px-5 pb-5 pt-2">
      <div className="flex h-40 items-end gap-1.5" role="img" aria-label="Daily attendance percentage">
        {data.map((point) => {
          const height = Math.max(4, Math.min(100, point.percentage));
          const tone =
            point.percentage >= 85
              ? "bg-brand-500"
              : point.percentage >= 70
                ? "bg-amber-400"
                : "bg-rose-400";
          return (
            <div key={point.date} className="group flex h-full flex-1 flex-col justify-end gap-1">
              <div className="relative flex flex-1 items-end">
                <div
                  className={cn("w-full rounded-t-md transition-all group-hover:opacity-80", tone)}
                  style={{ height: `${height}%` }}
                  title={`${formatMonthDay(point.date)} · ${point.percentage.toFixed(1)}% (${point.present}/${point.present + point.absent})`}
                />
              </div>
              <span className="truncate text-center text-[9px] text-slate-400">
                {formatMonthDay(point.date)}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex items-center gap-4 text-[10px] text-slate-500">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-brand-500" /> ≥ 85%
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-amber-400" /> 70–84%
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-rose-400" /> &lt; 70%
        </span>
        <span className="ml-auto">Finalized registers only</span>
      </div>
    </div>
  );
}
