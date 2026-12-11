import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Download,
  FileClock,
  GraduationCap,
  Percent,
  RefreshCw,
} from "lucide-react";
import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { useReferenceData } from "@/context/ReferenceDataContext";
import { useMonitor } from "@/hooks/queries";
import {
  calculateAttendance,
  groupAttendance,
  groupStrength,
  totalStrength,
} from "@/lib/attendance";
import { defaultRange, formatDate, formatTimeRange, isoWeekday, weekdayName } from "@/lib/datetime";
import { downloadTextFile, formatPercent, percent, toCsv } from "@/lib/utils";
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
import { MonitorFiltersBar } from "@/components/filters/MonitorFiltersBar";

interface Row {
  key: string;
  label: string;
  sublabel?: string;
  students: number;
  present: number;
  total: number;
  pending: number;
  registers: number;
  classId?: string;
}

export function MonitorPage() {
  const { profile } = useAuth();
  const { branches, classes, sections, selectedAcademicYear, selectedAcademicYearId, isLoading, error, refresh } =
    useReferenceData();
  const [searchParams, setSearchParams] = useSearchParams();
  const isPrincipal = profile?.role === "principal";
  const defaults = defaultRange(14);

  const branchId = isPrincipal
    ? searchParams.get("branchId") ?? ""
    : profile?.branch_id ?? "";
  const studyYearParam = searchParams.get("studyYear");
  const studyYear = studyYearParam ? Number(studyYearParam) : undefined;
  const classId = searchParams.get("classId") ?? "";
  const sectionId = searchParams.get("sectionId") ?? "";
  const from = searchParams.get("from") ?? defaults.from;
  const to = searchParams.get("to") ?? defaults.to;

  const filterValue = { branchId, studyYear, classId, sectionId, from, to };

  const apply = (patch: Partial<typeof filterValue>) => {
    const next = { ...filterValue, ...patch };
    if (patch.branchId !== undefined || patch.studyYear !== undefined) {
      next.classId = "";
      next.sectionId = "";
    }
    if (patch.classId !== undefined) next.sectionId = "";
    const params = new URLSearchParams();
    if (isPrincipal && next.branchId) params.set("branchId", next.branchId);
    if (next.studyYear) params.set("studyYear", String(next.studyYear));
    if (next.classId) params.set("classId", next.classId);
    if (next.sectionId) params.set("sectionId", next.sectionId);
    params.set("from", next.from);
    params.set("to", next.to);
    setSearchParams(params, { replace: true });
  };

  const monitor = useMonitor(
    {
      academicYearId: selectedAcademicYearId,
      branchId: branchId || undefined,
      studyYear,
      classId: classId || undefined,
      sectionId: sectionId || undefined,
      from,
      to,
    },
    Boolean(selectedAcademicYearId),
  );

  const registers = monitor.data?.registers ?? [];
  const strength = monitor.data?.strength ?? [];
  const totals = useMemo(() => calculateAttendance(registers), [registers]);
  const students = useMemo(() => totalStrength(strength), [strength]);

  const level = !branchId && isPrincipal ? "branch" : !classId ? "class" : !sectionId ? "section" : "registers";

  const rows = useMemo<Row[]>(() => {
    if (level === "branch") {
      const map = new Map<string, Row>();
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
        const row = map.get(group.key) ?? {
          key: group.key,
          label: group.label,
          sublabel: group.sublabel,
          students: 0,
          present: 0,
          total: 0,
          pending: 0,
          registers: 0,
        };
        row.present = group.present;
        row.total = group.total;
        row.pending = group.pending;
        row.registers = group.registers;
        map.set(group.key, row);
      }
      return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
    }

    if (level === "class") {
      const map = new Map<string, Row>();
      for (const group of groupStrength(strength, "class")) {
        const first = group.rows[0];
        map.set(group.key, {
          key: group.key,
          label: group.label,
          sublabel: group.sublabel,
          students: group.studentCount,
          present: 0,
          total: 0,
          pending: 0,
          registers: 0,
          classId: first?.class_id,
        });
      }
      for (const group of groupAttendance(registers, "class")) {
        const row = map.get(group.key) ?? {
          key: group.key,
          label: group.label,
          sublabel: group.sublabel,
          students: 0,
          present: 0,
          total: 0,
          pending: 0,
          registers: 0,
          classId: group.key,
        };
        row.present = group.present;
        row.total = group.total;
        row.pending = group.pending;
        row.registers = group.registers;
        map.set(group.key, row);
      }
      return Array.from(map.values()).sort(
        (a, b) => a.label.localeCompare(b.label) || (a.sublabel ?? "").localeCompare(b.sublabel ?? ""),
      );
    }

    const map = new Map<string, Row>();
    for (const group of groupStrength(strength, "section")) {
      const first = group.rows[0];
      map.set(group.key, {
        key: group.key,
        label: group.label,
        sublabel: group.sublabel,
        students: group.studentCount,
        present: 0,
        total: 0,
        pending: 0,
        registers: 0,
        classId: first?.class_id,
      });
    }
    for (const group of groupAttendance(registers, "section")) {
      const row = map.get(group.key) ?? {
        key: group.key,
        label: group.label,
        sublabel: group.sublabel,
        students: 0,
        present: 0,
        total: 0,
        pending: 0,
        registers: 0,
        classId: sections.find((section) => section.id === group.key)?.class_id,
      };
      row.present = group.present;
      row.total = group.total;
      row.pending = group.pending;
      row.registers = group.registers;
      map.set(group.key, row);
    }
    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [level, registers, strength, sections]);

  const registersByDate = useMemo(() => {
    const map = new Map<string, typeof registers>();
    for (const register of [...registers].sort(
      (a, b) =>
        b.attendance_date.localeCompare(a.attendance_date) || a.period_no - b.period_no,
    )) {
      const list = map.get(register.attendance_date) ?? [];
      list.push(register);
      map.set(register.attendance_date, list);
    }
    return Array.from(map.entries());
  }, [registers]);

  const branchName =
    branches.find((branch) => branch.id === branchId)?.name ?? profile?.branch?.name ?? "Branch";
  const className = classes.find((cls) => cls.id === classId)?.name;
  const sectionName = sections.find((section) => section.id === sectionId)?.name;

  const exportCsv = () => {
    const csv = toCsv(
      registers.map((register) => ({
        date: register.attendance_date,
        weekday: weekdayName(isoWeekday(register.attendance_date)),
        branch: register.branch_code,
        class: register.class_name,
        section: register.section_name,
        period: register.period_no,
        subject: register.subject_code,
        faculty: register.faculty_name,
        status: register.status,
        present: register.present_count,
        absent: register.absent_count,
        total: register.total_count,
        percentage: register.total_count
          ? percent(register.present_count, register.total_count).toFixed(1)
          : "",
      })),
    );
    downloadTextFile(`attendance-${from}-to-${to}.csv`, csv);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={isPrincipal ? "Principal · monitor" : `HOD · ${profile?.branch?.code ?? ""}`}
        title="Attendance monitor"
        description="Drill from the college to a section, then open any daily period register. Percentages use finalized registers only; drafts are shown as pending."
        actions={
          <>
            <Badge tone="brand" dot>
              {selectedAcademicYear?.label ?? "No year"}
            </Badge>
            <Button
              variant="outline"
              size="sm"
              onClick={exportCsv}
              leftIcon={<Download className="h-3.5 w-3.5" />}
              disabled={registers.length === 0}
            >
              Export CSV
            </Button>
            <Button variant="ghost" size="sm" onClick={refresh} leftIcon={<RefreshCw className="h-3.5 w-3.5" />}>
              Refresh
            </Button>
          </>
        }
      />

      <MonitorFiltersBar
        value={filterValue}
        onChange={apply}
        onReset={() => setSearchParams(new URLSearchParams(), { replace: true })}
      />

      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
        {isPrincipal ? (
          <button
            type="button"
            onClick={() => apply({ branchId: "", classId: "", sectionId: "" })}
            className={branchId ? "rounded-lg px-2 py-1 hover:bg-slate-100 hover:text-slate-800" : "rounded-lg bg-slate-100 px-2 py-1 font-semibold text-slate-800"}
          >
            All branches
          </button>
        ) : null}
        {branchId ? (
          <>
            <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
            <button
              type="button"
              onClick={() => apply({ classId: "", sectionId: "" })}
              className={classId ? "rounded-lg px-2 py-1 hover:bg-slate-100 hover:text-slate-800" : "rounded-lg bg-slate-100 px-2 py-1 font-semibold text-slate-800"}
            >
              {branchName}
            </button>
          </>
        ) : null}
        {classId ? (
          <>
            <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
            <button
              type="button"
              onClick={() => apply({ sectionId: "" })}
              className={sectionId ? "rounded-lg px-2 py-1 hover:bg-slate-100 hover:text-slate-800" : "rounded-lg bg-slate-100 px-2 py-1 font-semibold text-slate-800"}
            >
              {className ?? "Class"}
            </button>
          </>
        ) : null}
        {sectionId ? (
          <>
            <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
            <span className="rounded-lg bg-slate-100 px-2 py-1 font-semibold text-slate-800">
              Section {sectionName}
            </span>
          </>
        ) : null}
      </div>

      {error ? (
        <Card>
          <ErrorState message={error} onRetry={refresh} />
        </Card>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Attendance rate"
          value={totals.total ? formatPercent(totals.present, totals.total) : "—"}
          hint={`${totals.present}/${totals.total} finalized marks`}
          icon={<Percent className="h-5 w-5" />}
          tone={totals.percentage >= 85 ? "brand" : totals.percentage >= 70 ? "amber" : "rose"}
          progress={totals.percentage}
        />
        <StatCard
          label="Students in view"
          value={students.toLocaleString()}
          hint={`${strength.length} section enrolments`}
          icon={<GraduationCap className="h-5 w-5" />}
          tone="blue"
        />
        <StatCard
          label="Finalized registers"
          value={totals.submittedRegisters.toLocaleString()}
          hint={`${registers.length} opened in this range`}
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="brand"
        />
        <StatCard
          label="Pending registers"
          value={totals.pending.toLocaleString()}
          hint="Excluded from attendance %"
          icon={<ClipboardList className="h-5 w-5" />}
          tone={totals.pending ? "amber" : "slate"}
        />
      </div>

      {monitor.isLoading || isLoading ? (
        <Card>
          <LoadingBlock rows={6} />
        </Card>
      ) : level === "registers" ? (
        <div className="space-y-5">
          {registersByDate.length === 0 ? (
            <Card>
              <EmptyState
                title="No registers for this selection"
                description="No class was scheduled or no attendance was opened for this section in the selected date range."
                icon={<CalendarDays className="h-5 w-5" />}
              />
            </Card>
          ) : (
            registersByDate.map(([date, dayRegisters]) => {
              const dayTotals = calculateAttendance(dayRegisters);
              return (
                <Card key={date}>
                  <SectionHeader
                    title={formatDate(date, "long")}
                    description={`${dayRegisters.length} period register${dayRegisters.length === 1 ? "" : "s"} · ${dayTotals.submittedRegisters} finalized · ${dayTotals.pending} pending`}
                    action={
                      <Badge tone={dayTotals.percentage >= 85 ? "brand" : dayTotals.percentage >= 70 ? "amber" : "rose"}>
                        {dayTotals.total ? formatPercent(dayTotals.present, dayTotals.total) : "No finalized marks"}
                      </Badge>
                    }
                  />
                  <div className="table-scroll px-5 pb-2">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Period</th>
                          <th>Subject</th>
                          <th>Faculty</th>
                          <th>Status</th>
                          <th>Present</th>
                          <th>Absent</th>
                          <th>%</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {dayRegisters.map((register) => (
                          <tr key={register.id}>
                            <td>
                              <p className="font-medium text-slate-800">{register.period_label}</p>
                              <p className="text-[11px] text-slate-400">
                                {formatTimeRange(register.start_time, register.end_time)}
                              </p>
                            </td>
                            <td>
                              <p className="font-medium text-slate-700">{register.subject_code}</p>
                              <p className="max-w-[180px] truncate text-[11px] text-slate-400">
                                {register.subject_name}
                              </p>
                            </td>
                            <td className="text-xs">{register.faculty_name}</td>
                            <td>
                              <StatusBadge status={register.status} />
                            </td>
                            <td className="tabular-nums">{register.present_count}</td>
                            <td className="tabular-nums">{register.absent_count}</td>
                            <td>
                              <AttendanceBar present={register.present_count} total={register.total_count} />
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
                </Card>
              );
            })
          )}
        </div>
      ) : (
        <Card>
          <SectionHeader
            title={
              level === "branch"
                ? "Branches"
                : level === "class"
                  ? `Classes in ${branchName}`
                  : `Sections in ${className ?? "class"}`
            }
            description={
              level === "branch"
                ? "Open a branch to see its classes, sections and daily period records."
                : level === "class"
                  ? "Open a class to compare sections, then drill into daily periods."
                  : "Open a section to see every daily period register."
            }
            action={<Badge tone="slate">{formatDate(from)} – {formatDate(to)}</Badge>}
          />
          {rows.length === 0 ? (
            <EmptyState
              compact
              title="Nothing to compare"
              description="No active enrollments or registers match this selection. Try a wider date range or clear the filters."
              icon={<GraduationCap className="h-5 w-5" />}
            />
          ) : (
            <div className="table-scroll px-5 pb-3">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{level === "branch" ? "Branch" : level === "class" ? "Class" : "Section"}</th>
                    <th>Students</th>
                    <th>Attendance</th>
                    <th>Registers</th>
                    <th>Pending</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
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
                      <td className="tabular-nums">{row.registers}</td>
                      <td>
                        {row.pending ? (
                          <StatusBadge status="draft" />
                        ) : (
                          <span className="text-xs text-slate-400">None</span>
                        )}
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          onClick={() => {
                            if (level === "branch") apply({ branchId: row.key, classId: "", sectionId: "" });
                            else if (level === "class") apply({ classId: row.key, sectionId: "" });
                            else apply({ sectionId: row.key });
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800"
                        >
                          Drill down <ArrowRight className="h-3 w-3" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {level === "registers" ? (
        <Card className="p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                <FileClock className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900">Corrections for this section</p>
                <p className="text-xs text-slate-500">
                  Submitted attendance can only be changed by the HOD, with a reason and audit trail.
                </p>
              </div>
            </div>
            <Link to="/corrections">
              <Button variant="outline" size="sm" leftIcon={<FileClock className="h-3.5 w-3.5" />}>
                Open correction log
              </Button>
            </Link>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
