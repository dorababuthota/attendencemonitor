import { AlertTriangle, ArrowRight, BookOpen, CheckCircle2, Clock3, RefreshCw, ScrollText, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { useReferenceData } from "@/context/ReferenceDataContext";
import { useRegisters } from "@/hooks/queries";
import { calculateAttendance } from "@/lib/attendance";
import { addDays, formatDate, formatTimeRange, todayInKolkata, weekdayName, isoWeekday } from "@/lib/datetime";
import { friendlyError } from "@/lib/utils";
import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  LoadingBlock,
  PageHeader,
  SectionHeader,
  StatCard,
  StatusBadge,
} from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import type { RegisterStatus } from "@/types/domain";

export function MyRegistersPage() {
  const { profile } = useAuth();
  const { selectedAcademicYear, selectedAcademicYearId } = useReferenceData();
  const [from, setFrom] = useState(addDays(todayInKolkata(), -29));
  const [to, setTo] = useState(todayInKolkata());
  const [status, setStatus] = useState<RegisterStatus | "">("");
  const [search, setSearch] = useState("");

  const registers = useRegisters(
    {
      academicYearId: selectedAcademicYearId,
      facultyId: profile?.id,
      from,
      to,
      status: status || undefined,
    },
    Boolean(selectedAcademicYearId && profile?.id),
  );

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return [...(registers.data ?? [])]
      .filter((register) => {
        if (!needle) return true;
        return (
          register.subject_code.toLowerCase().includes(needle) ||
          register.subject_name.toLowerCase().includes(needle) ||
          register.class_name.toLowerCase().includes(needle) ||
          register.section_name.toLowerCase().includes(needle)
        );
      })
      .sort(
        (a, b) =>
          b.attendance_date.localeCompare(a.attendance_date) || a.period_no - b.period_no,
      );
  }, [registers.data, search]);

  const totals = useMemo(() => calculateAttendance(rows), [rows]);
  const pending = rows.filter((register) => register.status === "draft");
  const submitted = rows.filter((register) => register.status === "submitted");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Faculty · teaching history"
        title="Submitted registers"
        description="Every register you opened, newest first. Drafts are visible only to you until they are submitted; after submission the HOD owns any correction."
        actions={
          <>
            <Badge tone="brand" dot>
              {selectedAcademicYear?.label ?? "No year"}
            </Badge>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void registers.refetch()}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Refresh
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Registers"
          value={rows.length.toString()}
          hint={`${formatDate(from)} – ${formatDate(to)}`}
          icon={<ScrollText className="h-5 w-5" />}
          tone="brand"
        />
        <StatCard
          label="Submitted"
          value={submitted.length.toString()}
          hint="Finalized attendance"
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="brand"
        />
        <StatCard
          label="Draft registers"
          value={pending.length.toString()}
          hint="Not included in attendance %"
          icon={<Clock3 className="h-5 w-5" />}
          tone={pending.length ? "amber" : "slate"}
        />
        <StatCard
          label="Attendance rate"
          value={totals.total ? `${totals.percentage.toFixed(1)}%` : "—"}
          hint={`${totals.present}/${totals.total} finalized marks`}
          icon={<BookOpen className="h-5 w-5" />}
          tone={totals.percentage >= 85 ? "brand" : totals.percentage >= 70 ? "amber" : "rose"}
          progress={totals.percentage}
        />
      </div>

      <div className="surface grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-5 xl:items-end">
        <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-slate-500">From</span>
          <Input type="date" value={from} max={to} onChange={(event) => setFrom(event.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-slate-500">To</span>
          <Input type="date" value={to} min={from} onChange={(event) => setTo(event.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-slate-500">Status</span>
          <Select
            value={status}
            onChange={(event) => setStatus(event.target.value as RegisterStatus | "")}
          >
            <option value="">All registers</option>
            <option value="draft">Drafts</option>
            <option value="submitted">Submitted</option>
          </Select>
        </label>
        <label className="block xl:col-span-2">
          <span className="mb-1 block text-[11px] font-medium text-slate-500">Search</span>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Subject, class or section"
              className="pl-9"
            />
          </div>
        </label>
      </div>

      <Card>
        <SectionHeader
          title="Register history"
          description={`${rows.length} register${rows.length === 1 ? "" : "s"} matching the filters`}
        />
        {registers.isLoading ? (
          <LoadingBlock rows={6} />
        ) : registers.error ? (
          <ErrorState message={friendlyError(registers.error)} onRetry={() => void registers.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No registers in this range"
            description="Open a scheduled class from My classes to start attendance. Widen the date range if you expected to see older registers."
            icon={<ScrollText className="h-5 w-5" />}
            action={
              <Link to="/attendance">
                <Button size="sm" leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}>
                  Go to my classes
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="table-scroll px-5 pb-2">
            <table className="data-table min-w-[900px]">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Class</th>
                  <th>Subject</th>
                  <th>Period</th>
                  <th>Status</th>
                  <th>Present</th>
                  <th>Attendance</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((register) => (
                  <tr key={register.id}>
                    <td className="whitespace-nowrap">
                      <p className="text-xs font-medium text-slate-700">{formatDate(register.attendance_date)}</p>
                      <p className="text-[10px] text-slate-400">
                        {weekdayName(isoWeekday(register.attendance_date))}
                      </p>
                    </td>
                    <td className="text-xs">
                      {register.class_name}
                      <p className="text-[10px] text-slate-400">Section {register.section_name}</p>
                    </td>
                    <td className="text-xs">
                      <span className="font-semibold text-slate-700">{register.subject_code}</span>
                      <p className="max-w-[160px] truncate text-[10px] text-slate-400">
                        {register.subject_name}
                      </p>
                    </td>
                    <td className="whitespace-nowrap text-xs">
                      {register.period_label}
                      <p className="text-[10px] text-slate-400">
                        {formatTimeRange(register.start_time, register.end_time)}
                      </p>
                    </td>
                    <td>
                      <StatusBadge status={register.status} />
                    </td>
                    <td className="text-xs tabular-nums">
                      {register.status === "submitted"
                        ? `${register.present_count}/${register.total_count}`
                        : "—"}
                    </td>
                    <td>
                      {register.status === "submitted" ? (
                        register.total_count ? (
                          `${((register.present_count / register.total_count) * 100).toFixed(1)}%`
                        ) : (
                          "—"
                        )
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-amber-700">
                          <AlertTriangle className="h-3 w-3" /> Pending
                        </span>
                      )}
                    </td>
                    <td className="text-right">
                      <Link
                        to={`/attendance/${register.id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800"
                      >
                        Open <ArrowRight className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
