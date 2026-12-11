import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  FilePlus2,
  RefreshCw,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { useReferenceData } from "@/context/ReferenceDataContext";
import { useFaculty, useRegisters, useSubjects, useTimetable } from "@/hooks/queries";
import { backend } from "@/services";
import { addDays, formatDate, formatTimeRange, isoWeekday, todayInKolkata, weekdayName } from "@/lib/datetime";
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
import { Field, Input, Select } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import type { TimetableRow } from "@/types/domain";

interface ManualForm {
  classId: string;
  sectionId: string;
  subjectId: string;
  facultyId: string;
  periodId: string;
}

const emptyManual: ManualForm = {
  classId: "",
  sectionId: "",
  subjectId: "",
  facultyId: "",
  periodId: "",
};

export function AttendanceWorkspacePage() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const {
    selectedAcademicYear,
    selectedAcademicYearId,
    periods,
    classes,
    sections,
    isLoading: referenceLoading,
    error: referenceError,
    refresh,
  } = useReferenceData();

  const [date, setDate] = useState(todayInKolkata());
  const [manualOpen, setManualOpen] = useState(false);
  const [manual, setManual] = useState<ManualForm>(emptyManual);
  const [manualError, setManualError] = useState<string | null>(null);
  const branchId = profile?.branch_id ?? undefined;
  const isHod = profile?.role === "hod";

  const timetable = useTimetable(branchId, selectedAcademicYearId);
  const dayRegisters = useRegisters(
    {
      academicYearId: selectedAcademicYearId,
      branchId,
      from: date,
      to: date,
    },
    Boolean(selectedAcademicYearId),
  );
  const recent = useRegisters(
    {
      academicYearId: selectedAcademicYearId,
      branchId,
      from: addDays(date, -6),
      to: date,
    },
    Boolean(selectedAcademicYearId),
  );
  const subjects = useSubjects(branchId);
  const faculty = useFaculty(branchId);

  const weekday = isoWeekday(date);
  const dayEntries = useMemo(
    () =>
      (timetable.data ?? [])
        .filter((entry) => entry.weekday === weekday)
        .sort((a, b) => a.period_no - b.period_no),
    [timetable.data, weekday],
  );

  const registersForDay = dayRegisters.data ?? [];

  const registerFor = (entry: TimetableRow) =>
    registersForDay.find(
      (register) =>
        register.section_id === entry.section_id && register.period_id === entry.period_id,
    );

  const daySummary = (() => {
    const submitted = registersForDay.filter((register) => register.status === "submitted").length;
    const pending = registersForDay.length - submitted;
    const missing = dayEntries.filter((entry) => !registerFor(entry)).length;
    return { submitted, pending, missing, opened: registersForDay.length };
  })();

  const openMutation = useMutation({
    mutationFn: backend.openRegister,
    onSuccess: (registerId) => {
      void queryClient.invalidateQueries({ queryKey: ["registers"] });
      void queryClient.invalidateQueries({ queryKey: ["monitor"] });
      void queryClient.invalidateQueries({ queryKey: ["register"] });
      toast.success("Attendance register ready.");
      setManualOpen(false);
      setManual(emptyManual);
      navigate(`/attendance/${registerId}`);
    },
    onError: (error) => {
      toast.error(friendlyError(error));
    },
  });

  const openScheduled = (entry: TimetableRow) => {
    const existing = registerFor(entry);
    if (existing) {
      navigate(`/attendance/${existing.id}`);
      return;
    }
    openMutation.mutate({
      academicYearId: entry.academic_year_id,
      branchId: entry.branch_id,
      classId: entry.class_id,
      sectionId: entry.section_id,
      subjectId: entry.subject_id,
      facultyId: entry.faculty_id,
      periodId: entry.period_id,
      attendanceDate: date,
    });
  };

  const manualSections = sections.filter((section) => section.class_id === manual.classId);
  const selectedClass = classes.find((cls) => cls.id === manual.classId);
  const manualSubjects = (subjects.data ?? []).filter(
    (subject) => !selectedClass || subject.study_year === selectedClass.study_year,
  );

  const submitManual = () => {
    setManualError(null);
    if (!manual.classId || !manual.sectionId || !manual.subjectId || !manual.facultyId || !manual.periodId) {
      setManualError("Choose a class, section, subject, faculty member and period.");
      return;
    }
    openMutation.mutate({
      academicYearId: selectedAcademicYearId,
      branchId: branchId as string,
      classId: manual.classId,
      sectionId: manual.sectionId,
      subjectId: manual.subjectId,
      facultyId: manual.facultyId,
      periodId: manual.periodId,
      attendanceDate: date,
    });
  };

  const recentRows = useMemo(
    () =>
      [...(recent.data ?? [])]
        .sort(
          (a, b) =>
            b.attendance_date.localeCompare(a.attendance_date) || b.period_no - a.period_no,
        )
        .slice(0, 20),
    [recent.data],
  );

  if (!selectedAcademicYear) {
    return (
      <Card>
        <EmptyState
          title="No academic year configured"
          description="Ask the Principal to create the academic year before taking attendance."
          icon={<CalendarDays className="h-5 w-5" />}
        />
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={isHod ? `HOD · ${profile?.branch?.code ?? ""}` : "Faculty workspace"}
        title={isHod ? "Attendance registers" : "My classes"}
        description={
          isHod
            ? "Open a scheduled class or create a register for any class in your branch. Duplicate registers are prevented per section, date and period."
            : "Pick a date, open the scheduled class and mark attendance. Registers stay as drafts until you submit them."
        }
        actions={
          <>
            <Badge tone="brand" dot>
              {selectedAcademicYear.label}
            </Badge>
            {isHod ? (
              <Button size="sm" onClick={() => setManualOpen(true)} leftIcon={<FilePlus2 className="h-3.5 w-3.5" />}>
                Open any class
              </Button>
            ) : null}
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void timetable.refetch();
                void dayRegisters.refetch();
                void recent.refetch();
              }}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Refresh
            </Button>
          </>
        }
      />

      <div className="surface flex flex-col gap-3 p-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap items-end gap-3">
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-slate-500">Attendance date</span>
            <Input
              type="date"
              value={date}
              min={selectedAcademicYear.start_date}
              max={selectedAcademicYear.end_date}
              onChange={(event) => setDate(event.target.value)}
            />
          </label>
          <div className="pb-2.5">
            <p className="text-sm font-semibold text-slate-800">{formatDate(date, "long")}</p>
            <p className="text-[11px] text-slate-500">
              {weekdayName(weekday)} · Asia/Kolkata
            </p>
          </div>
        </div>
        <p className="max-w-md text-[11px] leading-relaxed text-slate-500">
          {isHod
            ? "You can open attendance for any class in your branch, even outside the timetable."
            : "Only classes on your timetable for the selected weekday can be opened."}
        </p>
      </div>

      {referenceError ? (
        <Card>
          <ErrorState message={referenceError} onRetry={refresh} />
        </Card>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Scheduled classes"
          value={dayEntries.length.toString()}
          hint={weekdayName(weekday)}
          icon={<CalendarDays className="h-5 w-5" />}
          tone="blue"
        />
        <StatCard
          label="Submitted"
          value={daySummary.submitted.toString()}
          hint="Finalized registers for this date"
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="brand"
        />
        <StatCard
          label="Pending drafts"
          value={daySummary.pending.toString()}
          hint="Not included in attendance %"
          icon={<ClipboardCheck className="h-5 w-5" />}
          tone={daySummary.pending ? "amber" : "slate"}
        />
        <StatCard
          label="Not opened"
          value={daySummary.missing.toString()}
          hint="Scheduled classes without a register"
          icon={<AlertTriangle className="h-5 w-5" />}
          tone={daySummary.missing ? "rose" : "slate"}
        />
      </div>

      <Card>
        <SectionHeader
          title="Scheduled classes"
          description={`${dayEntries.length} class${dayEntries.length === 1 ? "" : "es"} on ${weekdayName(weekday)}, ${formatDate(date)}`}
        />
        {timetable.isLoading || dayRegisters.isLoading || referenceLoading ? (
          <LoadingBlock rows={4} />
        ) : timetable.error || dayRegisters.error ? (
          <ErrorState
            message={friendlyError(timetable.error ?? dayRegisters.error)}
            onRetry={() => {
              void timetable.refetch();
              void dayRegisters.refetch();
            }}
          />
        ) : dayEntries.length === 0 ? (
          <EmptyState
            compact
            title="No classes scheduled"
            description={
              weekday >= 6
                ? "The selected date is a weekend. Choose a weekday or ask your HOD to update the timetable."
                : isHod
                  ? "No timetable entries exist for this weekday. Add them from the timetable page, or open a class manually."
                  : "You have no timetable entries for this weekday. Contact your HOD if this looks wrong."
            }
            icon={<CalendarDays className="h-5 w-5" />}
            action={
              isHod ? (
                <Button variant="outline" size="sm" onClick={() => setManualOpen(true)} leftIcon={<FilePlus2 className="h-3.5 w-3.5" />}>
                  Open a class manually
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="grid gap-3 px-5 pb-5 sm:grid-cols-2 xl:grid-cols-3">
            {dayEntries.map((entry) => {
              const register = registerFor(entry);
              return (
                <div
                  key={entry.id}
                  className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 transition hover:border-brand-200 hover:shadow-card"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">
                        {entry.period_label} · {formatTimeRange(entry.start_time, entry.end_time)}
                      </p>
                      <p className="mt-1 truncate text-sm font-semibold text-slate-900">
                        {entry.subject_code} · {entry.subject_name}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {entry.class_name} · Section {entry.section_name}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">{entry.faculty_name}</p>
                    </div>
                    {register ? <StatusBadge status={register.status} /> : <Badge tone="slate">New</Badge>}
                  </div>

                  <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
                    {register ? (
                      <p className="text-[11px] text-slate-500">
                        {register.status === "submitted"
                          ? `${register.present_count}/${register.total_count} present · ${formatDate(register.attendance_date)}`
                          : `${register.total_count} students marked so far`}
                      </p>
                    ) : (
                      <p className="flex items-center gap-1 text-[11px] text-slate-500">
                        <Clock3 className="h-3 w-3" /> Opens unchecked = absent
                      </p>
                    )}
                    <Button
                      size="sm"
                      variant={register?.status === "submitted" ? "outline" : "primary"}
                      className="ml-auto"
                      loading={openMutation.isPending && openMutation.variables?.sectionId === entry.section_id && openMutation.variables?.periodId === entry.period_id}
                      onClick={() => openScheduled(entry)}
                    >
                      {register
                        ? register.status === "submitted"
                          ? "View register"
                          : "Continue"
                        : "Take attendance"}
                      <ArrowRight className="ml-1 h-3 w-3" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card>
        <SectionHeader
          title="Recent registers"
          description="The last seven days, newest first"
          action={
            <Link to="/my-registers" className="text-xs font-semibold text-brand-700 hover:text-brand-800">
              All registers →
            </Link>
          }
        />
        {recent.isLoading ? (
          <LoadingBlock rows={4} />
        ) : recentRows.length === 0 ? (
          <EmptyState
            compact
            title="No registers yet"
            description="Submitted and draft registers will appear here as soon as attendance is opened."
            icon={<ClipboardCheck className="h-5 w-5" />}
          />
        ) : (
          <div className="table-scroll px-5 pb-2">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Class</th>
                  <th>Subject</th>
                  <th>Period</th>
                  <th>Status</th>
                  <th>Present</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {recentRows.map((register) => (
                  <tr key={register.id}>
                    <td className="whitespace-nowrap">
                      <p className="font-medium text-slate-800">{formatDate(register.attendance_date)}</p>
                      <p className="text-[11px] text-slate-400">
                        {weekdayName(isoWeekday(register.attendance_date))}
                      </p>
                    </td>
                    <td>
                      <p className="font-medium text-slate-700">{register.class_name}</p>
                      <p className="text-[11px] text-slate-400">Section {register.section_name}</p>
                    </td>
                    <td>
                      <p className="font-medium text-slate-700">{register.subject_code}</p>
                      <p className="max-w-[160px] truncate text-[11px] text-slate-400">{register.subject_name}</p>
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

      {isHod ? (
        <Modal
          open={manualOpen}
          onClose={() => setManualOpen(false)}
          title="Open a register manually"
          description="Use this when a class is not on the timetable. The register is still unique per section, date and period."
          footer={
            <>
              <Button variant="outline" onClick={() => setManualOpen(false)}>
                Cancel
              </Button>
              <Button onClick={submitManual} loading={openMutation.isPending} leftIcon={<ClipboardCheck className="h-4 w-4" />}>
                Open register
              </Button>
            </>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Class" required>
              <Select
                value={manual.classId}
                onChange={(event) =>
                  setManual((current) => ({
                    ...current,
                    classId: event.target.value,
                    sectionId: "",
                    subjectId: "",
                  }))
                }
              >
                <option value="">Select class</option>
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name} · Year {cls.study_year}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Section" required>
              <Select
                value={manual.sectionId}
                disabled={!manual.classId}
                onChange={(event) => setManual((current) => ({ ...current, sectionId: event.target.value }))}
              >
                <option value="">Select section</option>
                {manualSections.map((section) => (
                  <option key={section.id} value={section.id}>
                    Section {section.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Subject" required>
              <Select
                value={manual.subjectId}
                disabled={!manual.classId}
                onChange={(event) => setManual((current) => ({ ...current, subjectId: event.target.value }))}
              >
                <option value="">Select subject</option>
                {manualSubjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.code} · {subject.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Faculty" required>
              <Select
                value={manual.facultyId}
                onChange={(event) => setManual((current) => ({ ...current, facultyId: event.target.value }))}
              >
                <option value="">Select faculty</option>
                {(faculty.data ?? []).map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.full_name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Period" required>
              <Select
                value={manual.periodId}
                onChange={(event) => setManual((current) => ({ ...current, periodId: event.target.value }))}
              >
                <option value="">Select period</option>
                {periods.map((period) => (
                  <option key={period.id} value={period.id}>
                    {period.label} · {formatTimeRange(period.start_time, period.end_time)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Date">
              <Input value={formatDate(date, "long")} readOnly disabled />
            </Field>
          </div>
          {manualError ? (
            <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700" role="alert">
              {manualError}
            </p>
          ) : null}
          <div className="mt-3 flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-[11px] text-slate-500">
            <Users className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            The roster is taken from versioned enrollments effective on the selected date. Students who
            joined later are not included.
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
