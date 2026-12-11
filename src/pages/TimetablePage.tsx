import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Clock3, Pencil, Plus, Search, Trash2, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useReferenceData } from "@/context/ReferenceDataContext";
import { useFaculty, useSubjects, useTimetable } from "@/hooks/queries";
import { backend } from "@/services";
import { formatTimeRange, WEEKDAY_NAMES, weekdayName } from "@/lib/datetime";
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
} from "@/components/ui/Card";
import { Button, IconButton } from "@/components/ui/Button";
import { Field, Select } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import type { TimetableUpsertInput } from "@/types/domain";

interface TimetableForm {
  id?: string;
  classId: string;
  sectionId: string;
  subjectId: string;
  facultyId: string;
  weekday: number;
  periodId: string;
}

const emptyForm: TimetableForm = {
  classId: "",
  sectionId: "",
  subjectId: "",
  facultyId: "",
  weekday: 1,
  periodId: "",
};

// Local form model mirrors the backend payload.
type TimetableEntryInput = TimetableUpsertInput;

export function TimetablePage() {
  const { profile } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { selectedAcademicYear, selectedAcademicYearId, classes, sections, periods } = useReferenceData();
  const branchId = profile?.branch_id ?? undefined;
  const isHod = profile?.role === "hod";

  const timetable = useTimetable(branchId, selectedAcademicYearId);
  const subjects = useSubjects(branchId);
  const faculty = useFaculty(branchId);

  const [classFilter, setClassFilter] = useState("");
  const [sectionFilter, setSectionFilter] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<TimetableForm>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const classOptions = useMemo(
    () => [...classes].sort((a, b) => a.study_year - b.study_year || a.name.localeCompare(b.name)),
    [classes],
  );
  const sectionOptions = useMemo(
    () =>
      sections
        .filter((section) => (classFilter ? section.class_id === classFilter : true))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [sections, classFilter],
  );
  const formSections = sections.filter((section) => section.class_id === form.classId);
  const formClass = classes.find((cls) => cls.id === form.classId);
  const formSubjects = (subjects.data ?? []).filter(
    (subject) => !formClass || subject.study_year === formClass.study_year,
  );

  const filtered = useMemo(
    () =>
      (timetable.data ?? []).filter((entry) => {
        if (classFilter && entry.class_id !== classFilter) return false;
        if (sectionFilter && entry.section_id !== sectionFilter) return false;
        return true;
      }),
    [timetable.data, classFilter, sectionFilter],
  );

  const sortedPeriods = useMemo(
    () => [...periods].sort((a, b) => a.period_no - b.period_no),
    [periods],
  );

  const cellEntries = (weekday: number, periodId: string) =>
    filtered.filter((entry) => entry.weekday === weekday && entry.period_id === periodId);

  const entryCount = filtered.length;
  const facultyCount = new Set(filtered.map((entry) => entry.faculty_id)).size;
  const sectionCount = new Set(filtered.map((entry) => entry.section_id)).size;

  const saveMutation = useMutation({
    mutationFn: (input: TimetableEntryInput) => backend.saveTimetableEntry(input),
    onSuccess: () => {
      setFormOpen(false);
      setFormError(null);
      void queryClient.invalidateQueries({ queryKey: ["timetable"] });
      toast.success("Timetable entry saved.");
    },
    onError: (error) => setFormError(friendlyError(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: backend.deleteTimetableEntry,
    onSuccess: () => {
      setDeleting(null);
      setFormOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["timetable"] });
      toast.success("Timetable entry removed.");
    },
    onError: (error) => {
      setDeleting(null);
      toast.error(friendlyError(error));
    },
  });

  const openAdd = (weekday = 1, periodId = "") => {
    setForm({ ...emptyForm, weekday, periodId, classId: classFilter, sectionId: sectionFilter });
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (entry: NonNullable<typeof timetable.data>[number]) => {
    setForm({
      id: entry.id,
      classId: entry.class_id,
      sectionId: entry.section_id,
      subjectId: entry.subject_id,
      facultyId: entry.faculty_id,
      weekday: entry.weekday,
      periodId: entry.period_id,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const save = () => {
    setFormError(null);
    if (!isHod || !branchId || !selectedAcademicYearId) {
      setFormError("Only an HOD can change the timetable.");
      return;
    }
    if (!form.classId || !form.sectionId || !form.subjectId || !form.facultyId || !form.periodId) {
      setFormError("Choose a class, section, subject, faculty member and period.");
      return;
    }
    saveMutation.mutate({
      id: form.id,
      branchId,
      academicYearId: selectedAcademicYearId,
      classId: form.classId,
      sectionId: form.sectionId,
      subjectId: form.subjectId,
      facultyId: form.facultyId,
      weekday: form.weekday,
      periodId: form.periodId,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={isHod ? `HOD · ${profile?.branch?.code ?? ""}` : "Faculty · read-only"}
        title={isHod ? "Timetable" : "My timetable"}
        description={
          isHod
            ? "One section and one faculty member per slot. The database rejects overlapping section or faculty assignments."
            : "Your weekly teaching schedule. Attendance can only be opened for these scheduled slots."
        }
        actions={
          <>
            <Badge tone="brand" dot>
              {selectedAcademicYear?.label ?? "No year"}
            </Badge>
            {isHod ? (
              <Button size="sm" onClick={() => openAdd()} leftIcon={<Plus className="h-3.5 w-3.5" />}>
                Add class
              </Button>
            ) : null}
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Weekly slots"
          value={entryCount.toString()}
          hint={isHod ? "Matching the filters" : "Assigned to you"}
          icon={<CalendarDays className="h-5 w-5" />}
          tone="brand"
        />
        <StatCard
          label="Sections"
          value={sectionCount.toString()}
          hint="Distinct sections in view"
          icon={<Users className="h-5 w-5" />}
          tone="blue"
        />
        <StatCard
          label="Faculty"
          value={facultyCount.toString()}
          hint={isHod ? "Teaching these slots" : "You"}
          icon={<Users className="h-5 w-5" />}
          tone="violet"
        />
      </div>

      {isHod ? (
        <div className="surface flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
          <label className="block flex-1">
            <span className="mb-1 block text-[11px] font-medium text-slate-500">Class</span>
            <Select
              value={classFilter}
              onChange={(event) => {
                setClassFilter(event.target.value);
                setSectionFilter("");
              }}
            >
              <option value="">All classes</option>
              {classOptions.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name} · Year {cls.study_year}
                </option>
              ))}
            </Select>
          </label>
          <label className="block flex-1">
            <span className="mb-1 block text-[11px] font-medium text-slate-500">Section</span>
            <Select
              value={sectionFilter}
              onChange={(event) => setSectionFilter(event.target.value)}
              disabled={!classFilter}
            >
              <option value="">All sections</option>
              {sectionOptions.map((section) => (
                <option key={section.id} value={section.id}>
                  Section {section.name}
                </option>
              ))}
            </Select>
          </label>
          <Button
            variant="outline"
            onClick={() => {
              setClassFilter("");
              setSectionFilter("");
            }}
            disabled={!classFilter && !sectionFilter}
          >
            Clear
          </Button>
        </div>
      ) : null}

      <Card>
        <SectionHeader
          title="Weekly grid"
          description={
            isHod
              ? "Click a slot to edit. Use the + inside a cell to add a class."
              : "All times are Asia/Kolkata."
          }
          action={<Badge tone="slate">Mon–Sat</Badge>}
        />
        {timetable.isLoading ? (
          <LoadingBlock rows={6} />
        ) : timetable.error ? (
          <ErrorState message={friendlyError(timetable.error)} onRetry={() => void timetable.refetch()} />
        ) : sortedPeriods.length === 0 ? (
          <EmptyState
            title="No periods configured"
            description="Ask the Principal to configure the bell schedule before building the timetable."
            icon={<Clock3 className="h-5 w-5" />}
          />
        ) : (
          <div className="table-scroll px-5 pb-4">
            <table className="w-full min-w-[960px] border-separate border-spacing-1 text-left text-xs">
              <thead>
                <tr>
                  <th className="w-40 px-2 py-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    Period
                  </th>
                  {WEEKDAY_NAMES.slice(0, 6).map((day, index) => (
                    <th
                      key={day}
                      className="px-2 py-2 text-[10px] font-semibold uppercase tracking-wide text-slate-500"
                    >
                      {day}
                      <span className="ml-1 font-normal normal-case text-slate-300">{index + 1}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sortedPeriods.map((period) => (
                  <tr key={period.id}>
                    <td className="rounded-lg bg-slate-50 px-2 py-2 align-top">
                      <p className="font-semibold text-slate-700">{period.label}</p>
                      <p className="mt-0.5 text-[10px] text-slate-400">
                        {formatTimeRange(period.start_time, period.end_time)}
                      </p>
                      <Badge tone={period.session === "morning" ? "brand" : "violet"} className="mt-1">
                        {period.session}
                      </Badge>
                    </td>
                    {[1, 2, 3, 4, 5, 6].map((weekday) => {
                      const entries = cellEntries(weekday, period.id);
                      return (
                        <td key={weekday} className="align-top">
                          <div className="min-h-[72px] space-y-1 rounded-lg border border-dashed border-slate-200 bg-white p-1">
                            {entries.map((entry) => (
                              <button
                                key={entry.id}
                                type="button"
                                onClick={() => (isHod ? openEdit(entry) : undefined)}
                                className={
                                  isHod
                                    ? "block w-full rounded-md border border-brand-100 bg-brand-50/70 px-2 py-1.5 text-left transition hover:border-brand-300 hover:bg-brand-50"
                                    : "block w-full rounded-md border border-brand-100 bg-brand-50/70 px-2 py-1.5 text-left"
                                }
                              >
                                <p className="truncate text-[11px] font-semibold text-brand-900">
                                  {entry.subject_code}
                                </p>
                                <p className="truncate text-[10px] text-brand-800/80">
                                  {entry.class_name} {entry.section_name}
                                </p>
                                <p className="truncate text-[10px] text-slate-500">{entry.faculty_name}</p>
                              </button>
                            ))}
                            {isHod ? (
                              <button
                                type="button"
                                onClick={() => openAdd(weekday, period.id)}
                                className="flex w-full items-center justify-center gap-1 rounded-md py-1 text-[10px] font-medium text-slate-400 transition hover:bg-slate-50 hover:text-brand-700"
                              >
                                <Plus className="h-3 w-3" /> Add
                              </button>
                            ) : entries.length === 0 ? (
                              <p className="px-1 py-2 text-[10px] text-slate-300">—</p>
                            ) : null}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {filtered.length > 0 ? (
        <Card>
          <SectionHeader title="Entries in view" description={`${filtered.length} scheduled slot${filtered.length === 1 ? "" : "s"}`} />
          <div className="table-scroll px-5 pb-2">
            <table className="data-table min-w-[820px]">
              <thead>
                <tr>
                  <th>Day</th>
                  <th>Period</th>
                  <th>Class</th>
                  <th>Subject</th>
                  <th>Faculty</th>
                  {isHod ? <th className="text-right">Actions</th> : null}
                </tr>
              </thead>
              <tbody>
                {[...filtered]
                  .sort((a, b) => a.weekday - b.weekday || a.period_no - b.period_no)
                  .map((entry) => (
                    <tr key={entry.id}>
                      <td className="text-xs font-medium text-slate-700">{weekdayName(entry.weekday)}</td>
                      <td className="text-xs">
                        {entry.period_label}
                        <p className="text-[10px] text-slate-400">
                          {formatTimeRange(entry.start_time, entry.end_time)}
                        </p>
                      </td>
                      <td className="text-xs">
                        {entry.class_name} · {entry.section_name}
                      </td>
                      <td className="text-xs">
                        <span className="font-semibold text-slate-700">{entry.subject_code}</span>
                        <p className="max-w-[200px] truncate text-[10px] text-slate-400">
                          {entry.subject_name}
                        </p>
                      </td>
                      <td className="text-xs">{entry.faculty_name}</td>
                      {isHod ? (
                        <td>
                          <div className="flex items-center justify-end gap-1">
                            <IconButton label="Edit timetable entry" onClick={() => openEdit(entry)}>
                              <Pencil className="h-4 w-4" />
                            </IconButton>
                            <IconButton
                              label="Delete timetable entry"
                              onClick={() => setDeleting(entry.id)}
                              className="text-rose-500 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </IconButton>
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={form.id ? "Edit timetable entry" : "Add timetable entry"}
        description="A section can only have one class per slot, and a faculty member can only teach one class per slot."
        size="lg"
        footer={
          <>
            {form.id ? (
              <Button
                variant="danger"
                onClick={() => setDeleting(form.id ?? null)}
                className="sm:mr-auto"
                leftIcon={<Trash2 className="h-4 w-4" />}
              >
                Delete
              </Button>
            ) : null}
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button onClick={save} loading={saveMutation.isPending} leftIcon={<CalendarDays className="h-4 w-4" />}>
              Save entry
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Weekday" required>
            <Select
              value={form.weekday}
              onChange={(event) => setForm((current) => ({ ...current, weekday: Number(event.target.value) }))}
            >
              {[1, 2, 3, 4, 5, 6, 7].map((day) => (
                <option key={day} value={day}>
                  {weekdayName(day)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Period" required>
            <Select
              value={form.periodId}
              onChange={(event) => setForm((current) => ({ ...current, periodId: event.target.value }))}
            >
              <option value="">Select period</option>
              {sortedPeriods.map((period) => (
                <option key={period.id} value={period.id}>
                  {period.label} · {formatTimeRange(period.start_time, period.end_time)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Class" required>
            <Select
              value={form.classId}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  classId: event.target.value,
                  sectionId: "",
                  subjectId: "",
                }))
              }
            >
              <option value="">Select class</option>
              {classOptions.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name} · Year {cls.study_year}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Section" required>
            <Select
              value={form.sectionId}
              onChange={(event) => setForm((current) => ({ ...current, sectionId: event.target.value }))}
              disabled={!form.classId}
            >
              <option value="">Select section</option>
              {formSections.map((section) => (
                <option key={section.id} value={section.id}>
                  Section {section.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Subject" required>
            <Select
              value={form.subjectId}
              onChange={(event) => setForm((current) => ({ ...current, subjectId: event.target.value }))}
              disabled={!form.classId}
            >
              <option value="">Select subject</option>
              {formSubjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.code} · {subject.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Faculty" required>
            <Select
              value={form.facultyId}
              onChange={(event) => setForm((current) => ({ ...current, facultyId: event.target.value }))}
            >
              <option value="">Select faculty</option>
              {(faculty.data ?? []).map((member) => (
                <option key={member.id} value={member.id}>
                  {member.full_name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        {formError ? (
          <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700" role="alert">
            {formError}
          </p>
        ) : null}
        <div className="mt-4 flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-[11px] text-slate-500">
          <Search className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
          A faculty member must be assigned to the subject and section before they can open
          attendance for this slot.
        </div>
      </Modal>

      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete timetable entry?"
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => deleting && deleteMutation.mutate(deleting)}
              loading={deleteMutation.isPending}
              leftIcon={<Trash2 className="h-4 w-4" />}
            >
              Delete entry
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Existing attendance registers remain available. Faculty will no longer see this slot in
          their weekly schedule.
        </p>
      </Modal>
    </div>
  );
}
