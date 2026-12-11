import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Pencil, Plus, Search, Trash2, UserCheck, XCircle } from "lucide-react";
import { useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useReferenceData } from "@/context/ReferenceDataContext";
import { useAssignments, useFaculty, useSubjects } from "@/hooks/queries";
import { backend } from "@/services";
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
import type { AssignmentRow } from "@/types/domain";

interface AssignmentForm {
  id?: string;
  facultyId: string;
  subjectId: string;
  classId: string;
  sectionId: string;
  isActive: boolean;
}

const emptyForm: AssignmentForm = {
  facultyId: "",
  subjectId: "",
  classId: "",
  sectionId: "",
  isActive: true,
};

export function AssignmentsPage() {
  const { profile } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { selectedAcademicYear, selectedAcademicYearId, classes, sections } = useReferenceData();
  const branchId = profile?.branch_id ?? undefined;

  const assignments = useAssignments(branchId, selectedAcademicYearId);
  const faculty = useFaculty(branchId);
  const subjects = useSubjects(branchId);

  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<AssignmentForm>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<AssignmentRow | null>(null);

  const classOptions = useMemo(
    () => [...classes].sort((a, b) => a.study_year - b.study_year || a.name.localeCompare(b.name)),
    [classes],
  );
  const classById = (id: string) => classes.find((cls) => cls.id === id);
  const formSections = sections.filter((section) => section.class_id === form.classId);
  const formClass = classById(form.classId);
  const formSubjects = (subjects.data ?? []).filter(
    (subject) => !formClass || subject.study_year === formClass.study_year,
  );

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (assignments.data ?? []).filter(
      (row) =>
        !needle ||
        row.faculty_name.toLowerCase().includes(needle) ||
        row.subject_code.toLowerCase().includes(needle) ||
        row.subject_name.toLowerCase().includes(needle) ||
        row.class_name.toLowerCase().includes(needle),
    );
  }, [assignments.data, search]);

  const saveMutation = useMutation({
    mutationFn: backend.saveAssignment,
    onSuccess: () => {
      setFormOpen(false);
      setFormError(null);
      void queryClient.invalidateQueries({ queryKey: ["assignments"] });
      void queryClient.invalidateQueries({ queryKey: ["timetable"] });
      toast.success("Teaching assignment saved.");
    },
    onError: (error) => setFormError(friendlyError(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: backend.deleteAssignment,
    onSuccess: () => {
      setDeleting(null);
      void queryClient.invalidateQueries({ queryKey: ["assignments"] });
      toast.success("Teaching assignment removed.");
    },
    onError: (error) => {
      setDeleting(null);
      toast.error(friendlyError(error));
    },
  });

  const openAdd = () => {
    setForm(emptyForm);
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (row: AssignmentRow) => {
    setForm({
      id: row.id,
      facultyId: row.faculty_id,
      subjectId: row.subject_id,
      classId: row.class_id,
      sectionId: row.section_id,
      isActive: row.is_active,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const save = () => {
    setFormError(null);
    if (!branchId || !selectedAcademicYearId) {
      setFormError("No branch or academic year selected.");
      return;
    }
    if (!form.facultyId || !form.subjectId || !form.classId || !form.sectionId) {
      setFormError("Choose a faculty member, subject, class and section.");
      return;
    }
    saveMutation.mutate({
      id: form.id,
      branchId,
      academicYearId: selectedAcademicYearId,
      facultyId: form.facultyId,
      subjectId: form.subjectId,
      classId: form.classId,
      sectionId: form.sectionId,
      isActive: form.isActive,
    });
  };

  const activeCount = (assignments.data ?? []).filter((row) => row.is_active).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`HOD · ${profile?.branch?.code ?? ""}`}
        title="Teaching assignments"
        description="Assign a faculty member to a subject and section. Assignments grant read access to those students and are the bridge between subjects and the timetable."
        actions={
          <>
            <Badge tone="brand" dot>
              {selectedAcademicYear?.label ?? "No year"}
            </Badge>
            <Button size="sm" onClick={openAdd} leftIcon={<Plus className="h-3.5 w-3.5" />}>
              Assign faculty
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Assignments"
          value={(assignments.data ?? []).length.toString()}
          hint="In this academic year"
          icon={<UserCheck className="h-5 w-5" />}
          tone="brand"
        />
        <StatCard
          label="Active"
          value={activeCount.toString()}
          hint="Visible to faculty"
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="blue"
        />
        <StatCard
          label="Faculty engaged"
          value={new Set((assignments.data ?? []).map((row) => row.faculty_id)).size.toString()}
          hint={`${(faculty.data ?? []).length} active faculty in branch`}
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="violet"
        />
      </div>

      <div className="surface p-4">
        <label className="block max-w-sm">
          <span className="mb-1 block text-[11px] font-medium text-slate-500">Search</span>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Faculty, subject or class"
              className="pl-9"
            />
          </div>
        </label>
      </div>

      <Card>
        <SectionHeader
          title="Assignments"
          description={`${rows.length} matching record${rows.length === 1 ? "" : "s"} · duplicates are blocked by the database`}
        />
        {assignments.isLoading ? (
          <LoadingBlock rows={5} />
        ) : assignments.error ? (
          <ErrorState message={friendlyError(assignments.error)} onRetry={() => void assignments.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No teaching assignments"
            description="Assign faculty to a subject and section so they can see those students and open attendance from the timetable."
            icon={<UserCheck className="h-5 w-5" />}
            action={
              <Button size="sm" onClick={openAdd} leftIcon={<Plus className="h-3.5 w-3.5" />}>
                Assign faculty
              </Button>
            }
          />
        ) : (
          <div className="table-scroll px-5 pb-2">
            <table className="data-table min-w-[880px]">
              <thead>
                <tr>
                  <th>Faculty</th>
                  <th>Subject</th>
                  <th>Class</th>
                  <th>Section</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td className="font-medium text-slate-800">{row.faculty_name}</td>
                    <td>
                      <p className="text-xs font-semibold text-slate-700">{row.subject_code}</p>
                      <p className="max-w-[220px] truncate text-[11px] text-slate-400">{row.subject_name}</p>
                    </td>
                    <td className="text-xs">
                      {row.class_name}
                      <p className="text-[10px] text-slate-400">Year {row.study_year}</p>
                    </td>
                    <td className="text-xs">Section {row.section_name}</td>
                    <td>
                      {row.is_active ? (
                        <Badge tone="brand" dot>Active</Badge>
                      ) : (
                        <Badge tone="slate" dot>Inactive</Badge>
                      )}
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        <IconButton label={`Edit assignment for ${row.faculty_name}`} onClick={() => openEdit(row)}>
                          <Pencil className="h-4 w-4" />
                        </IconButton>
                        <IconButton
                          label={`Delete assignment for ${row.faculty_name}`}
                          onClick={() => setDeleting(row)}
                          className="text-rose-500 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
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
        title={form.id ? "Edit teaching assignment" : "Assign faculty"}
        description="The subject's study year must match the class. The database also rejects exact duplicates."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button onClick={save} loading={saveMutation.isPending} leftIcon={<UserCheck className="h-4 w-4" />}>
              Save assignment
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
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
          <label className="flex items-center gap-2 sm:col-span-2">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(event) => setForm((current) => ({ ...current, isActive: event.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 accent-brand-700"
            />
            <span className="text-sm text-slate-700">Active assignment</span>
            <span className="text-[11px] text-slate-400">Inactive assignments remain on record but do not grant access.</span>
          </label>
        </div>
        {formError ? (
          <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700" role="alert">
            {formError}
          </p>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Remove teaching assignment?"
        description={deleting ? `${deleting.faculty_name} · ${deleting.subject_code}` : undefined}
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => deleting && deleteMutation.mutate(deleting.id)}
              loading={deleteMutation.isPending}
              leftIcon={<XCircle className="h-4 w-4" />}
            >
              Remove assignment
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          The faculty member will lose access to this section's students. Existing attendance
          registers are unaffected.
        </p>
      </Modal>
    </div>
  );
}
