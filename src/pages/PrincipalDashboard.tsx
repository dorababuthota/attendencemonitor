import {
  ArrowUpRight,
  CalendarRange,
  CheckCircle2,
  ClipboardList,
  FileClock,
  GraduationCap,
  Percent,
  RefreshCw,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { useReferenceData } from "@/context/ReferenceDataContext";
import { useCorrections, useMonitor } from "@/hooks/queries";
import { calculateAttendance, groupAttendance, groupStrength, totalStrength } from "@/lib/attendance";
import { defaultRange, formatDate, todayInKolkata } from "@/lib/datetime";
import { formatPercent } from "@/lib/utils";
import {
  AttendanceBar,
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
import { AttendanceTrend, type TrendPoint } from "@/components/dashboard/AttendanceTrend";
import { MonitorFiltersBar, type MonitorFilterValue } from "@/components/filters/MonitorFiltersBar";
import type { RegisterSummary, StrengthRow } from "@/types/domain";

interface BranchRow {
  key: string;
  label: string;
  sublabel?: string;
  students: number;
  present: number;
  total: number;
  pending: number;
  registers: number;
}

function mergeBranchRows(registers: RegisterSummary[], strength: StrengthRow[]): BranchRow[] {
  const map = new Map<string, BranchRow>();
  for (const group of groupStrength(strength, "branch")) {
    map.set(group.key, {
      key: group.key,
      label: group.label,
      sublabel: group.sublabel,
      students: group.studentCount,
      present: 0,
      total: 0,
      pending: 0,
      registers: 0,
    });
  }
  for (const group of groupAttendance(registers, "branch")) {
    const existing = map.get(group.key) ?? {
      key: group.key,
      label: group.label,
      sublabel: group.sublabel,
      students: 0,
      present: 0,
      total: 0,
      pending: 0,
      registers: 0,
    };
    existing.present = group.present;
    existing.total = group.total;
    existing.pending = group.pending;
    existing.registers = group.registers;
    map.set(group.key, existing);
  }
  return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
}

function trendFromRegisters(registers: RegisterSummary[]): TrendPoint[] {
  const byDate = new Map<string, { present: number; absent: number }>();
  for (const register of registers) {
    if (register.status !== "submitted") continue;
    const entry = byDate.get(register.attendance_date) ?? { present: 0, absent: 0 };
    entry.present += Number(register.present_count ?? 0);
    entry.absent += Number(register.absent_count ?? 0);
    byDate.set(register.attendance_date, entry);
  }
  return Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, counts]) => {
      const total = counts.present + counts.absent;
      return {
        date,
        present: counts.present,
        absent: counts.absent,
        percentage: total ? (counts.present / total) * 100 : 0,
      };
    });
}

export function PrincipalDashboard() {
  const { profile } = useAuth();
  const {
    selectedAcademicYear,
    selectedAcademicYearId,
    isLoading: referenceLoading,
    error: referenceError,
    refresh,
  } = useReferenceData();

  const [filters, setFilters] = useState<MonitorFilterValue>(() => ({
    branchId: "",
    studyYear: undefined,
    classId: "",
    sectionId: "",
    ...defaultRange(14),
  }));

  const monitor = useMonitor(
    {
      academicYearId: selectedAcademicYearId,
      branchId: filters.branchId || undefined,
      studyYear: filters.studyYear,
      classId: filters.classId || undefined,
      sectionId: filters.sectionId || undefined,
      from: filters.from,
      to: filters.to,
    },
    Boolean(selectedAcademicYearId),
  );

  const corrections = useCorrections({
    branchId: filters.branchId || undefined,
    from: filters.from,
    to: filters.to,
  });

  const registers = monitor.data?.registers ?? [];
  const strength = monitor.data?.strength ?? [];
  const totals = useMemo(() => calculateAttendance(registers), [registers]);
  const students = useMemo(() => totalStrength(strength), [strength]);
  const branches = useMemo(() => mergeBranchRows(registers, strength), [registers, strength]);
  const trend = useMemo(() => trendFromRegisters(registers), [registers]);
  const pending = useMemo(
    () =>
      registers
        .filter((register) => register.status === "draft")
        .sort((a, b) => b.attendance_date.localeCompare(a.attendance_date))
        .slice(0, 5),
    [registers],
  );
  const today = todayInKolkata();
  const todayRegisters = registers.filter((register) => register.attendance_date === today);
  const todaySubmitted = todayRegisters.filter((register) => register.status === "submitted").length;

  const query = (patch?: Record<string, string>) => {
    const next = {
      branchId: filters.branchId,
      studyYear: filters.studyYear ? String(filters.studyYear) : "",
      classId: filters.classId,
      sectionId: filters.sectionId,
      ...patch,
    };
    if (patch?.branchId !== undefined && patch.branchId !== filters.branchId) {
      next.classId = "";
      next.sectionId = "";
    }
    const params = new URLSearchParams({ from: filters.from, to: filters.to });
    if (next.branchId) params.set("branchId", next.branchId);
    if (next.studyYear) params.set("studyYear", next.studyYear);
    if (next.classId) params.set("classId", next.classId);
    if (next.sectionId) params.set("sectionId", next.sectionId);
    return `/monitor?${params.toString()}`;
  };

  if (!selectedAcademicYear) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Principal"
          title={`Good day, ${profile?.full_name.split(" ")[0] ?? "Principal"}`}
          description="Set up the academic year before attendance monitoring can begin."
        />
        <Card>
          <EmptyState
            title="No academic year configured"
            description="Create the first academic year, then add classes and sections in the database seed or ask your administrator."
            icon={<CalendarRange className="h-5 w-5" />}
            action={
              <Button onClick={refresh} leftIcon={<RefreshCw className="h-4 w-4" />}>
                Refresh
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Principal · college-wide"
        title={`Good day, ${profile?.full_name.split(" ")[0] ?? "Principal"}`}
        description="Finalized attendance is the only source of the percentages below. Draft registers are tracked separately so pending work never inflates the numbers."
        actions={
          <>
            <Badge tone="brand" dot>
              {selectedAcademicYear.label}
            </Badge>
            <Link to="/monitor">
              <Button variant="outline" size="sm" leftIcon={<ShieldCheck className="h-3.5 w-3.5" />}>
                Open monitor
              </Button>
            </Link>
          </>
        }
      />

      <MonitorFiltersBar
        value={filters}
        onChange={(patch) => setFilters((current) => ({ ...current, ...patch }))}
        onReset={() =>
          setFilters({
            branchId: "",
            studyYear: undefined,
            classId: "",
            sectionId: "",
            ...defaultRange(14),
          })
        }
      />

      {referenceError ? (
        <Card>
          <ErrorState message={referenceError} onRetry={refresh} />
        </Card>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Attendance rate"
          value={totals.total ? formatPercent(totals.present, totals.total) : "—"}
          hint={
            totals.total
              ? `${totals.present.toLocaleString()} present of ${totals.total.toLocaleString()} marks`
              : "No finalized attendance in range"
          }
          icon={<Percent className="h-5 w-5" />}
          tone={totals.percentage >= 85 ? "brand" : totals.percentage >= 70 ? "amber" : "rose"}
          progress={totals.percentage}
        />
        <StatCard
          label="Students monitored"
          value={students.toLocaleString()}
          hint={`${strength.length} active section enrolments`}
          icon={<GraduationCap className="h-5 w-5" />}
          tone="blue"
        />
        <StatCard
          label="Finalized registers"
          value={totals.submittedRegisters.toLocaleString()}
          hint={`${todaySubmitted} of ${todayRegisters.length} today finalized`}
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="brand"
        />
        <StatCard
          label="Pending registers"
          value={totals.pending.toLocaleString()}
          hint="Drafts excluded from attendance %"
          icon={<ClipboardList className="h-5 w-5" />}
          tone={totals.pending ? "amber" : "slate"}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <SectionHeader
            title="Daily attendance trend"
            description="Attendance recorded in submitted registers only"
            action={<Badge tone="slate">{formatDate(filters.from)} – {formatDate(filters.to)}</Badge>}
          />
          {referenceLoading || monitor.isLoading ? <LoadingBlock rows={4} /> : <AttendanceTrend points={trend} />}
        </Card>

        <Card className="flex flex-col">
          <SectionHeader
            title="Pending registers"
            description="Opened but not yet submitted"
            action={<Badge tone={totals.pending ? "amber" : "slate"}>{totals.pending}</Badge>}
          />
          {monitor.isLoading ? (
            <LoadingBlock rows={3} />
          ) : pending.length === 0 ? (
            <EmptyState
              compact
              title="Nothing pending"
              description="Every opened register in this range has been finalized."
              icon={<CheckCircle2 className="h-5 w-5" />}
            />
          ) : (
            <ul className="divide-y divide-slate-100 px-5 pb-4">
              {pending.map((register) => (
                <li key={register.id} className="py-3">
                  <Link
                    to={`/attendance/${register.id}`}
                    className="group flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800 group-hover:text-brand-700">
                        {register.branch_code} · {register.class_name} {register.section_name}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {register.subject_code} · {register.period_label} ·{" "}
                        {formatDate(register.attendance_date)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">{register.faculty_name}</p>
                    </div>
                    <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-slate-300 group-hover:text-brand-600" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-auto border-t border-slate-100 px-5 py-3">
            <Link to={query()} className="text-xs font-semibold text-brand-700 hover:text-brand-800">
              Review all registers in the monitor →
            </Link>
          </div>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <SectionHeader
            title="Branch performance"
            description="Click a branch to drill into its classes and daily period records"
          />
          {monitor.isLoading ? (
            <LoadingBlock rows={4} />
          ) : branches.length === 0 ? (
            <EmptyState
              compact
              title="No branch data in range"
              description="Try widening the date range or clearing the filters."
              icon={<Users className="h-5 w-5" />}
            />
          ) : (
            <div className="table-scroll px-5 pb-2">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Branch</th>
                    <th>Students</th>
                    <th>Attendance</th>
                    <th>Registers</th>
                    <th>Pending</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {branches.map((row) => (
                    <tr key={row.key}>
                      <td>
                        <p className="font-medium text-slate-800">{row.label}</p>
                        <p className="text-[11px] text-slate-400">{row.sublabel}</p>
                      </td>
                      <td className="tabular-nums">{row.students.toLocaleString()}</td>
                      <td>
                        <AttendanceBar present={row.present} total={row.total} />
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          {row.total ? `${row.present}/${row.total} marks` : "No finalized marks"}
                        </p>
                      </td>
                      <td className="tabular-nums">{row.registers}</td>
                      <td>
                        {row.pending ? <StatusBadge status="draft" /> : <span className="text-xs text-slate-400">None</span>}
                      </td>
                      <td className="text-right">
                        <Link
                          to={query({ branchId: row.key })}
                          className="text-xs font-semibold text-brand-700 hover:text-brand-800"
                        >
                          Drill down →
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card className="flex flex-col">
          <SectionHeader
            title="Latest corrections"
            description="HOD changes to submitted attendance"
            action={<FileClock className="h-4 w-4 text-slate-400" />}
          />
          {corrections.isLoading ? (
            <LoadingBlock rows={3} />
          ) : (corrections.data ?? []).length === 0 ? (
            <EmptyState
              compact
              title="No corrections"
              description="Corrections appear here with the HOD's reason and the previous value."
              icon={<FileClock className="h-5 w-5" />}
            />
          ) : (
            <ul className="divide-y divide-slate-100 px-5 pb-4">
              {(corrections.data ?? []).slice(0, 4).map((correction) => (
                <li key={correction.id} className="py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800">
                        {correction.student_pin} · {correction.student_name}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {formatDate(correction.attendance_date)} · Period {correction.period_no}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <StatusBadge status={correction.previous_status} />
                      <span className="text-slate-300">→</span>
                      <StatusBadge status={correction.new_status} />
                    </div>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">“{correction.reason}”</p>
                  <p className="mt-0.5 text-[10px] text-slate-400">by {correction.actor_name}</p>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-auto border-t border-slate-100 px-5 py-3">
            <Link to="/corrections" className="text-xs font-semibold text-brand-700 hover:text-brand-800">
              Open the full correction log →
            </Link>
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-900">College setup</p>
            <p className="mt-0.5 text-xs text-slate-500">
              The bell schedule is shared across branches. Academic years control every report.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/settings/academic-years">
              <Button variant="outline" size="sm" leftIcon={<CalendarRange className="h-3.5 w-3.5" />}>
                Academic years
              </Button>
            </Link>
            <Link to="/settings/schedule">
              <Button variant="outline" size="sm" leftIcon={<ShieldCheck className="h-3.5 w-3.5" />}>
                Bell schedule
              </Button>
            </Link>
          </div>
        </div>
      </Card>
    </div>
  );
}
