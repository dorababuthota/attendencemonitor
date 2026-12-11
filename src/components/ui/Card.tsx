import type { ReactNode } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Inbox,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { cn, initials, percent } from "@/lib/utils";
import { Button } from "@/components/ui/Button";

export function Card({
  children,
  className,
  as: Component = "div",
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "section" | "article";
}) {
  return <Component className={cn("surface", className)}>{children}</Component>;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div>
        {eyebrow ? (
          <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-brand-700">{eyebrow}</p>
        ) : null}
        <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-[1.75rem]">{title}</h1>
        {description ? <p className="mt-1 max-w-3xl text-sm leading-relaxed text-slate-500">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2 sm:justify-end">{actions}</div> : null}
    </div>
  );
}

export function SectionHeader({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between", className)}>
      <div>
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        {description ? <p className="mt-0.5 text-xs text-slate-500">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

export type Tone = "brand" | "amber" | "rose" | "blue" | "slate" | "violet";

const toneMap: Record<Tone, { icon: string; bar: string; ring: string; text: string }> = {
  brand: { icon: "bg-brand-50 text-brand-700", bar: "bg-brand-600", ring: "ring-brand-100", text: "text-brand-700" },
  amber: { icon: "bg-amber-50 text-amber-700", bar: "bg-amber-500", ring: "ring-amber-100", text: "text-amber-700" },
  rose: { icon: "bg-rose-50 text-rose-700", bar: "bg-rose-500", ring: "ring-rose-100", text: "text-rose-700" },
  blue: { icon: "bg-sky-50 text-sky-700", bar: "bg-sky-500", ring: "ring-sky-100", text: "text-sky-700" },
  slate: { icon: "bg-slate-100 text-slate-700", bar: "bg-slate-500", ring: "ring-slate-100", text: "text-slate-700" },
  violet: { icon: "bg-violet-50 text-violet-700", bar: "bg-violet-500", ring: "ring-violet-100", text: "text-violet-700" },
};

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "brand",
  progress,
  footer,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon: ReactNode;
  tone?: Tone;
  progress?: number;
  footer?: ReactNode;
}) {
  const color = toneMap[tone];
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">{value}</p>
          {hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
        </div>
        <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", color.icon)}>
          {icon}
        </span>
      </div>
      {typeof progress === "number" ? (
        <div className="mt-4">
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
            <div
              className={cn("h-full rounded-full transition-all", color.bar)}
              style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
            />
          </div>
        </div>
      ) : null}
      {footer ? <div className="mt-3">{footer}</div> : null}
    </Card>
  );
}

export function Badge({
  children,
  tone = "slate",
  className,
  dot = false,
}: {
  children: ReactNode;
  tone?: "brand" | "amber" | "rose" | "slate" | "sky" | "violet";
  className?: string;
  dot?: boolean;
}) {
  const tones: Record<string, string> = {
    brand: "bg-brand-50 text-brand-700 ring-brand-600/15",
    amber: "bg-amber-50 text-amber-700 ring-amber-600/15",
    rose: "bg-rose-50 text-rose-700 ring-rose-600/15",
    slate: "bg-slate-100 text-slate-600 ring-slate-500/15",
    sky: "bg-sky-50 text-sky-700 ring-sky-600/15",
    violet: "bg-violet-50 text-violet-700 ring-violet-600/15",
  };
  const dots: Record<string, string> = {
    brand: "bg-brand-500",
    amber: "bg-amber-500",
    rose: "bg-rose-500",
    slate: "bg-slate-400",
    sky: "bg-sky-500",
    violet: "bg-violet-500",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset",
        tones[tone],
        className,
      )}
    >
      {dot ? <span className={cn("h-1.5 w-1.5 rounded-full", dots[tone])} aria-hidden /> : null}
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: "draft" | "submitted" | "present" | "absent" }) {
  if (status === "submitted") return <Badge tone="brand" dot>Submitted</Badge>;
  if (status === "draft") return <Badge tone="amber" dot>Pending</Badge>;
  if (status === "present") return <Badge tone="brand" dot>Present</Badge>;
  return <Badge tone="rose" dot>Absent</Badge>;
}

export function RoleBadge({ role }: { role: "principal" | "hod" | "faculty" }) {
  if (role === "principal") return <Badge tone="violet">Principal</Badge>;
  if (role === "hod") return <Badge tone="sky">HOD</Badge>;
  return <Badge tone="slate">Faculty</Badge>;
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-800",
        className,
      )}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

export function AttendanceBar({ present, total }: { present: number; total: number }) {
  const value = percent(present, total);
  const color = value >= 85 ? "bg-brand-500" : value >= 70 ? "bg-amber-500" : "bg-rose-500";
  return (
    <div className="flex min-w-[110px] items-center gap-2">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100" aria-hidden>
        <div className={cn("h-full rounded-full", color)} style={{ width: `${Math.min(100, value)}%` }} />
      </div>
      <span className="tabular-nums text-xs font-semibold text-slate-600">
        {total ? `${value.toFixed(1)}%` : "—"}
      </span>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
  compact = false,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center text-center", compact ? "px-5 py-10" : "px-6 py-16")}>
      <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500">
        {icon ?? <Inbox className="h-5 w-5" />}
      </span>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title = "We couldn’t load this view",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center" role="alert">
      <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-rose-600">
        <AlertTriangle className="h-5 w-5" />
      </span>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">{message}</p>
      {onRetry ? (
        <Button variant="outline" size="sm" className="mt-4" leftIcon={<RefreshCw className="h-3.5 w-3.5" />} onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}

export function LoadingBlock({ label = "Loading…", rows = 3 }: { label?: string; rows?: number }) {
  return (
    <div className="space-y-3 p-5" role="status" aria-label={label}>
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex animate-pulse items-center gap-3">
          <div className="h-9 w-9 rounded-full bg-slate-100" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-1/3 rounded bg-slate-100" />
            <div className="h-3 w-2/3 rounded bg-slate-100" />
          </div>
        </div>
      ))}
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function PageLoader({ label = "Loading workspace…" }: { label?: string }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-slate-500">
      <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function InfoBanner({
  title,
  children,
  tone = "brand",
  icon,
}: {
  title: string;
  children: ReactNode;
  tone?: "brand" | "amber" | "rose" | "slate";
  icon?: ReactNode;
}) {
  const tones = {
    brand: "border-brand-200 bg-brand-50/70 text-brand-900",
    amber: "border-amber-200 bg-amber-50/80 text-amber-900",
    rose: "border-rose-200 bg-rose-50/80 text-rose-900",
    slate: "border-slate-200 bg-slate-50 text-slate-700",
  };
  return (
    <div className={cn("flex gap-3 rounded-xl border p-3.5 text-sm", tones[tone])}>
      <span className="mt-0.5 shrink-0">{icon ?? <CheckCircle2 className="h-4 w-4" />}</span>
      <div>
        <p className="text-xs font-semibold">{title}</p>
        <div className="mt-0.5 text-xs leading-relaxed opacity-90">{children}</div>
      </div>
    </div>
  );
}

export function LinkArrow({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700">
      {label}
      <ArrowRight className="h-3 w-3" aria-hidden />
    </span>
  );
}
