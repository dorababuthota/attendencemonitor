import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  GraduationCap,
  History,
  Pencil,
  Plus,
  Search,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useReferenceData } from "@/context/ReferenceDataContext";
import { useStudentHistory, useStudents } from "@/hooks/queries";
import { backend } from "@/services";
import { addDays, formatDate, todayInKolkata } from "@/lib/datetime";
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
import { Field, Input, Select } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import type { EnrollmentStatus, StudentDirectoryRow } from "@/types/domain";

interface StudentForm {
  studentId: string | null;
  pin: string;
  fullName: string;
  mobile: string;
  classId: string;
  sectionId: string;
  studyYear: number;
  status: EnrollmentStatus;
  effectiveDate: string;
}

const emptyForm: StudentForm = {
  studentId: null,
  pin: "",
  fullName: "",
  mobile: "",
  classId: "",
  sectionId: "",
  studyYear: 0,
  status: "active",
  effectiveDate: todayInKolkata(),
};

function statusTone(status: EnrollmentStatus) {
  if (status === "active") return "brand" as const;
  if (status === "transferred") return "amber" as const;
  if (status === "graduated") return "sky" as const;
  return "rose" as const;
}

export function StudentsPage() {
  const { profile } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const {
    selectedAcademicYear,
    selectedAcademicYearId,
    classes,
    sections,
    isLoading: referenceLoading,
    error: referenceError,
    refresh,
  } = useReferenceData();

  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [sectionFilter, setSectionFilter] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<StudentForm>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [historyStudent, setHistoryStudent] = useState<StudentDirectoryRow | null>(null);

  const branchId = profile?.branch_id ?? undefined;
  const students = useStudents(branchId, selectedAcademicYearId);
  const history = useStudentHistory(historyStudent?.student_id ?? null);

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

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (students.data ?? []).filter((row) => {
      if (classFilter && row.class_id !== classFilter) return false;
      if (sectionFilter && row.section_id !== sectionFilter) return false;
      if (!needle) return true;
      return (
        row.pin.toLowerCase().includes(needle) ||
        row.full_name.toLowerCase().includes(needle) ||
        (row.mobile ?? "").toLowerCase().includes(needle)
      );
    });
  }, [students.data, search, classFilter, sectionFilter]);

  const sectionCount = new Set(rows.map((row) => row.section_id)).size;

  const saveMutation = useMutation({
    mutationFn: backend.saveStudent,
    onSuccess: () => {
      setFormOpen(false);
      setForm(emptyForm);
      setFormError(null);
      void queryClient.invalidateQueries({ queryKey: ["students"] });
      void queryClient.invalidateQueries({ queryKey: ["student-history"] });
      void queryClient.invalidateQueries({ queryKey: ["monitor"] });
      void queryClient.invalidateQueries({ queryKey: ["registers"] });
      toast.success("Student enrollment saved.");
    },
    onError: (error) => setFormError(friendlyError(error)),
  });

  const openAdd = () => {
    setForm({
      ...emptyForm,
      effectiveDate: selectedAcademicYear?.start_date ?? todayInKolkata(),
    });
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (row: StudentDirectoryRow) => {
    setForm({
      studentId: row.student_id,
      pin: row.pin,
      fullName: row.full_name,
      mobile: row.mobile ?? "",
      classId: row.class_id,
      sectionId: row.section_id,
      studyYear: row.study_year,
      status: row.status,
      effectiveDate:
        todayInKolkata() > row.started_on ? todayInKolkata() : addDays(row.started_on, 1),
    });
    setFormError(null);
    setFormOpen(true);
  };

  const formSections = sections.filter((section) => section.class_id === form.classId);
  const formClass = classes.find((cls) => cls.id === form.classId);

  const save = () => {
    setFormError(null);
    if (!selectedAcademicYearId) {
      setFormError("Select an academic year first.");
      return;
    }
    if (form.pin.trim().length < 3) {
      setFormError("PIN must be at least 3 characters.");
      return;
    }
    if (form.fullName.trim().length < 2) {
      setFormError("Enter the student's full name.");
      return;
    }
    if (form.mobile && !/^[+0-9][0-9 +()-]{6,19}$/.test(form.mobile.trim())) {
      setFormError("Enter a valid mobile number, or leave it blank.");
      return;
    }
    if (!form.classId || !form.sectionId) {
      setFormError("Select the class and section.");
      return;
    }
    saveMutation.mutate({
      studentId: form.studentId,
      pin: form.pin,
      fullName: form.fullName,
      mobile: form.mobile,
      academicYearId: selectedAcademicYearId,
      classId: form.classId,
      sectionId: form.sectionId,
      studyYear: form.studyYear,
      status: form.status,
      effectiveDate: form.effectiveDate,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`HOD · ${profile?.branch?.code ?? ""}`}
        title="Students"
        description="PINs are stored as text so leading zeroes are preserved. Moving a student to another section closes the old enrollment and creates a new version, keeping attendance history intact."
        actions={
          <>
            <Badge tone="brand" dot>
              {selectedAcademicYear?.label ?? "No year"}
            </Badge>
            <Button size="sm" onClick={openAdd} leftIcon={<Plus className="h-3.5 w-3.5" />}>
              Add student
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Active students"
          value={rows.length.toString()}
          hint={classFilter || sectionFilter ? "Matching current filters" : "Open enrollments in this year"}
          icon={<GraduationCap className="h-5 w-5" />}
          tone="brand"
        />
        <StatCard
          label="Sections covered"
          value={sectionCount.toString()}
          hint="Distinct sections in view"
          icon={<Users className="h-5 w-5" />}
          tone="blue"
        />
        <StatCard
          label="Academic year"
          value={selectedAcademicYear?.label ?? "—"}
          hint={selectedAcademicYear ? `${formatDate(selectedAcademicYear.start_date)} – ${formatDate(selectedAcademicYear.end_date)}` : "No year selected"}
          icon={<History className="h-5 w-5" />}
          tone="violet"
        />
      </div>

      <div className="surface flex flex-col gap-3 p-4 lg:flex-row lg:items-end">
        <label className="block flex-1">
          <span className="mb-1 block text-[11px] font-medium text-slate-500">Search</span>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="PIN, name or mobile"
              className="pl-9"
            />
          </div>
        </label>
        <label className="block lg:w-64">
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
        <label className="block lg:w-48">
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
            setSearch("");
            setClassFilter("");
            setSectionFilter("");
          }}
          disabled={!search && !classFilter && !sectionFilter}
        >
          Clear
        </Button>
      </div>

      {referenceError ? (
        <Card>
          <ErrorState message={referenceError} onRetry={refresh} />
        </Card>
      ) : null}

      <Card>
        <SectionHeader
          title="Student directory"
          description={`${rows.length} open enrollment${rows.length === 1 ? "" : "s"} in ${selectedAcademicYear?.label ?? "the selected year"}`}
        />
        {referenceLoading || students.isLoading ? (
          <LoadingBlock rows={6} />
        ) : students.error ? (
          <ErrorState message={friendlyError(students.error)} onRetry={() => void students.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No students found"
            description="Add the first student, or adjust the class, section and search filters."
            icon={<GraduationCap className="h-5 w-5" />}
            action={
              <Button size="sm" onClick={openAdd} leftIcon={<Plus className="h-3.5 w-3.5" />}>
                Add student
              </Button>
            }
          />
        ) : (
          <div className="table-scroll px-5 pb-2">
            <table className="data-table min-w-[880px]">
              <thead>
                <tr>
                  <th>PIN</th>
                  <th>Student</th>
                  <th>Mobile</th>
                  <th>Class</th>
                  <th>Section</th>
                  <th>Enrolled from</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.enrollment_id}>
                    <td className="font-mono text-xs font-medium text-slate-700">{row.pin}</td>
                    <td>
                      <p className="font-medium text-slate-800">{row.full_name}</p>
                      <p className="text-[11px] text-slate-400">{row.academic_year_label}</p>
                    </td>
                    <td className="text-xs text-slate-500">{row.mobile || "—"}</td>
                    <td className="text-xs">{row.class_name}</td>
                    <td className="text-xs">Section {row.section_name}</td>
                    <td className="whitespace-nowrap text-xs">{formatDate(row.started_on)}</td>
                    <td>
                      <Badge tone={statusTone(row.status)} className="capitalize">
                        {row.status}
                      </Badge>
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        <IconButton
                          label={`View history for ${row.full_name}`}
                          onClick={() => setHistoryStudent(row)}
                        >
                          <History className="h-4 w-4" />
                        </IconButton>
                        <IconButton label={`Edit ${row.full_name}`} onClick={() => openEdit(row)}>
                          <Pencil className="h-4 w-4" />
                        </IconButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={form.studentId ? "Edit student" : "Add student"}
        description="PIN, name and mobile belong to the student. Class, section and status belong to the enrollment."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button onClick={save} loading={saveMutation.isPending} leftIcon={<GraduationCap className="h-4 w-4" />}>
              {form.studentId ? "Save changes" : "Enroll student"}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="PIN" required hint="Stored as text — 00123 stays 00123.">
            <Input
              value={form.pin}
              onChange={(event) => setForm((current) => ({ ...current, pin: event.target.value }))}
              placeholder="e.g. CSE2301"
              maxLength={32}
            />
          </Field>
          <Field label="Full name" required>
            <Input
              value={form.fullName}
              onChange={(event) => setForm((current) => ({ ...current, fullName: event.target.value }))}
              placeholder="Student name"
            />
          </Field>
          <Field label="Mobile">
            <Input
              value={form.mobile}
              onChange={(event) => setForm((current) => ({ ...current, mobile: event.target.value }))}
              placeholder="10-digit mobile"
            />
          </Field>
          <Field label="Enrollment status" required>
            <Select
              value={form.status}
              onChange={(event) =>
                setForm((current) => ({ ...current, status: event.target.value as EnrollmentStatus }))
              }
            >
              <option value="active">Active</option>
              <option value="transferred">Transferred</option>
              <option value="graduated">Graduated</option>
              <option value="withdrawn">Withdrawn</option>
            </Select>
          </Field>
          <Field label="Class" required>
            <Select
              value={form.classId}
              onChange={(event) => {
                const cls = classes.find((item) => item.id === event.target.value);
                setForm((current) => ({
                  ...current,
                  classId: event.target.value,
                  studyYear: cls?.study_year ?? 0,
                  sectionId: "",
                }));
              }}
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
          <Field
            label="Effective date"
            required
            hint="Section changes must take effect after the current enrollment start date."
          >
            <Input
              type="date"
              value={form.effectiveDate}
              onChange={(event) => setForm((current) => ({ ...current, effectiveDate: event.target.value }))}
            />
          </Field>
          <Field label="Study year">
            <Input value={formClass ? `Year ${formClass.study_year}` : "—"} readOnly disabled />
          </Field>
        </div>
        <div className="mt-4 rounded-lg bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-500">
          Changing class or section creates a new enrollment version. Attendance already recorded
          against the previous enrollment is never rewritten. Historical enrollments are available
          from the history button in the directory.
        </div>
        {formError ? (
          <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700" role="alert">
            {formError}
          </p>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(historyStudent)}
        onClose={() => setHistoryStudent(null)}
        title="Enrollment history"
        description={
          historyStudent
            ? `${historyStudent.pin} · ${historyStudent.full_name}`
            : undefined
        }
        size="lg"
      >
        {history.isLoading ? (
          <LoadingBlock rows={3} />
        ) : history.error ? (
          <ErrorState message={friendlyError(history.error)} onRetry={() => void history.refetch()} />
        ) : (history.data ?? []).length === 0 ? (
          <EmptyState
            compact
            title="No enrollment history"
            description="This student has no enrollment rows in the directory view."
          />
        ) : (
          <ul className="space-y-2">
            {(history.data ?? []).map((row) => (
              <li
                key={row.enrollment_id}
                className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-medium text-slate-800">
                    {row.class_name} · Section {row.section_name}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {row.academic_year_label} · Year {row.study_year} ·{" "}
                    {formatDate(row.started_on)} – {row.ended_on ? formatDate(row.ended_on) : "present"}
                  </p>
                </div>
                <Badge tone={statusTone(row.status)} className="w-fit capitalize">
                  {row.status}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </div>
  );
}
