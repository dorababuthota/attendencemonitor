import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  FileClock,
  GraduationCap,
  Percent,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { useReferenceData } from "@/context/ReferenceDataContext";
import { useFaculty, useMonitor } from "@/hooks/queries";
import { calculateAttendance, groupAttendance, groupStrength, totalStrength } from "@/lib/attendance";
import { addDays, formatDate, todayInKolkata } from "@/lib/datetime";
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
import { Input } from "@/components/ui/Input";
import { AttendanceTrend, type TrendPoint } from "@/components/dashboard/AttendanceTrend";
import type { RegisterSummary } from "@/types/domain";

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

export function HodDashboard() {
  const { profile } = useAuth();
  const {
    selectedAcademicYear,
    selectedAcademicYearId,
    isLoading: referenceLoading,
    error: referenceError,
    refresh,
  } = useReferenceData();
  const [to, setTo] = useState(todayInKolkata());
  const [from, setFrom] = useState(addDays(todayInKolkata(), -13));
  const branchId = profile?.branch_id ?? undefined;

  const monitor = useMonitor(
    {
      academicYearId: selectedAcademicYearId,
      branchId,
      from,
      to,
    },
    Boolean(selectedAcademicYearId && branchId),
  );
  const faculty = useFaculty(branchId);

  const registers = monitor.data?.registers ?? [];
  const strength = monitor.data?.strength ?? [];
  const totals = useMemo(() => calculateAttendance(registers), [registers]);
  const students = useMemo(() => totalStrength(strength), [strength]);
  const trend = useMemo(() => trendFromRegisters(registers), [registers]);
  const sectionRows = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        label: string;
        sublabel?: string;
        students: number;
        present: number;
        total: number;
        pending: number;
        classId: string;
      }
    >();
    for (const group of groupStrength(strength, "section")) {
      const row = group.rows[0];
      map.set(group.key, {
        key: group.key,
        label: group.label,
        sublabel: group.sublabel,
        students: group.studentCount,
        present: 0,
        total: 0,
        pending: 0,
        classId: row.class_id,
      });
    }
    for (const group of groupAttendance(registers, "section")) {
      const existing = map.get(group.key) ?? {
        key: group.key,
        label: group.label,
        sublabel: group.sublabel,
        students: 0,
        present: 0,
        total: 0,
        pending: 0,
        classId: "",
      };
      existing.present = group.present;
      existing.total = group.total;
      existing.pending = group.pending;
      map.set(group.key, existing);
    }
    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [registers, strength]);

  const today = todayInKolkata();
  const todayRegisters = registers.filter((register) => register.attendance_date === today);
  const todaySubmitted = todayRegisters.filter((register) => register.status === "submitted").length;
  const pending = registers.filter((register) => register.status === "draft").slice(0, 6);

  if (!selectedAcademicYear) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Head of Department"
          title={profile?.branch?.name ?? "Branch overview"}
          description="No academic year is configured yet. Ask the Principal to create one."
        />
        <Card>
          <EmptyState
            title="No academic year configured"
            description="Attendance reports are grouped by academic year. Once the Principal creates one, this dashboard becomes available."
            icon={<CalendarDays className="h-5 w-5" />}
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`HOD · ${profile?.branch?.code ?? "Branch"}`}
        title={profile?.branch?.name ?? "Branch overview"}
        description="Live branch health: finalized attendance, pending registers, and the sections that need attention this fortnight."
        actions={
          <>
            <Badge tone="brand" dot>
              {selectedAcademicYear.label}
            </Badge>
            <Link to="/attendance">
              <Button size="sm" leftIcon={<ClipboardCheck className="h-3.5 w-3.5" />}>
                Attendance registers
              </Button>
            </Link>
          </>
        }
      />

      <div className="surface flex flex-col gap-3 p-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-slate-500">From</span>
            <Input type="date" value={from} max={to} onChange={(event) => setFrom(event.target.value)} />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-slate-500">To</span>
            <Input type="date" value={to} min={from} onChange={(event) => setTo(event.target.value)} />
          </label>
          <p className="pb-2.5 text-[11px] text-slate-400">
            Showing {formatDate(from)} – {formatDate(to)}
          </p>
        </div>
        <Link to="/monitor" className="text-xs font-semibold text-brand-700 hover:text-brand-800">
          Open detailed monitor →
        </Link>
      </div>

      {referenceError ? (
        <Card>
          <ErrorState message={referenceError} onRetry={refresh} />
        </Card>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Attendance rate"
          value={totals.total ? formatPercent(totals.present, totals.total) : "—"}
          hint={totals.total ? `${totals.present}/${totals.total} marks in finalized registers` : "No finalized attendance"}
          icon={<Percent className="h-5 w-5" />}
          tone={totals.percentage >= 85 ? "brand" : totals.percentage >= 70 ? "amber" : "rose"}
          progress={totals.percentage}
        />
        <StatCard
          label="Branch strength"
          value={students.toLocaleString()}
          hint={`${sectionRows.length} active sections`}
          icon={<GraduationCap className="h-5 w-5" />}
          tone="blue"
        />
        <StatCard
          label="Today finalized"
          value={`${todaySubmitted}/${todayRegisters.length}`}
          hint="Submitted vs opened today"
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone={todayRegisters.length && todaySubmitted === todayRegisters.length ? "brand" : "amber"}
          progress={todayRegisters.length ? (todaySubmitted / todayRegisters.length) * 100 : 0}
        />
        <StatCard
          label="Pending registers"
          value={totals.pending.toLocaleString()}
          hint={`${faculty.data?.length ?? 0} active faculty in branch`}
          icon={<ClipboardList className="h-5 w-5" />}
          tone={totals.pending ? "amber" : "slate"}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <SectionHeader
            title="Attendance trend"
            description="Finalized registers only"
            action={<Badge tone="slate">{formatDate(from)} – {formatDate(to)}</Badge>}
          />
          {referenceLoading || monitor.isLoading ? <LoadingBlock rows={4} /> : <AttendanceTrend points={trend} />}
        </Card>

        <Card className="flex flex-col">
          <SectionHeader
            title="Pending registers"
            description="Drafts waiting for submission"
            action={<Badge tone={pending.length ? "amber" : "slate"}>{totals.pending}</Badge>}
          />
          {monitor.isLoading ? (
            <LoadingBlock rows={3} />
          ) : pending.length === 0 ? (
            <EmptyState
              compact
              title="All caught up"
              description="No draft registers in this date range."
              icon={<CheckCircle2 className="h-5 w-5" />}
            />
          ) : (
            <ul className="divide-y divide-slate-100 px-5 pb-2">
              {pending.map((register) => (
                <li key={register.id} className="py-3">
                  <Link to={`/attendance/${register.id}`} className="group flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800 group-hover:text-brand-700">
                        {register.class_name} {register.section_name}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {register.subject_code} · {register.period_label} · {formatDate(register.attendance_date)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">{register.faculty_name}</p>
                    </div>
                    <ArrowUpRight className="mt-1 h-4 w-4 text-slate-300 group-hover:text-brand-600" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card>
        <SectionHeader
          title="Section performance"
          description="Click a section to open its period-level register history"
          action={
            <Link to="/monitor" className="text-xs font-semibold text-brand-700 hover:text-brand-800">
              Full monitor →
            </Link>
          }
        />
        {monitor.isLoading ? (
          <LoadingBlock rows={4} />
        ) : sectionRows.length === 0 ? (
          <EmptyState
            compact
            title="No sections in this range"
            description="Add students and timetable entries, or widen the date range."
          />
        ) : (
          <div className="table-scroll px-5 pb-2">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Section</th>
                  <th>Students</th>
                  <th>Attendance</th>
                  <th>Pending</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {sectionRows.map((row) => (
                  <tr key={row.key}>
                    <td>
                      <p className="font-medium text-slate-800">{row.label}</p>
                      <p className="text-[11px] text-slate-400">{row.sublabel}</p>
                    </td>
                    <td className="tabular-nums">{row.students}</td>
                    <td>
                      <AttendanceBar present={row.present} total={row.total} />
                      <p className="mt-0.5 text-[10px] text-slate-400">
                        {row.total ? `${row.present}/${row.total} marks` : "No finalized marks"}
                      </p>
                    </td>
                    <td>{row.pending ? <StatusBadge status="draft" /> : <span className="text-xs text-slate-400">None</span>}</td>
                    <td className="text-right">
                      {row.classId ? (
                        <Link
                          to={`/monitor?from=${from}&to=${to}&classId=${row.classId}&sectionId=${row.key}`}
                          className="text-xs font-semibold text-brand-700 hover:text-brand-800"
                        >
                          Drill down →
                        </Link>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { to: "/students", title: "Students", description: "Enrollments, PINs and section changes", icon: GraduationCap },
          { to: "/faculty", title: "Faculty", description: "Invite staff and manage access", icon: Users },
          { to: "/timetable", title: "Timetable", description: "Weekly periods and faculty slots", icon: CalendarDays },
          { to: "/corrections", title: "Corrections", description: "Audited changes to submitted registers", icon: FileClock },
        ].map((action) => (
          <Link key={action.to} to={action.to} className="group">
            <Card className="h-full p-4 transition group-hover:border-brand-200 group-hover:shadow-lift">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <action.icon className="h-4 w-4" />
              </span>
              <p className="mt-3 text-sm font-semibold text-slate-900">{action.title}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{action.description}</p>
              <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-brand-700">
                Manage <ArrowUpRight className="h-3 w-3" />
              </span>
            </Card>
          </Link>
        ))}
      </div>

      <Card className="p-5">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
            <BookOpen className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900">Subjects and assignments</p>
            <p className="text-xs text-slate-500">
              Build the subject catalogue, then link faculty to sections before creating the timetable.
            </p>
          </div>
          <Link to="/subjects" className="ml-auto text-xs font-semibold text-brand-700 hover:text-brand-800">
            Open subjects →
          </Link>
        </div>
      </Card>
    </div>
  );
}
