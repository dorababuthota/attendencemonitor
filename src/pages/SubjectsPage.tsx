import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BookOpen, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useReferenceData } from "@/context/ReferenceDataContext";
import { useSubjects } from "@/hooks/queries";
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
import type { SubjectRow } from "@/types/domain";

interface SubjectForm {
  id?: string;
  code: string;
  name: string;
  studyYear: number;
}

export function SubjectsPage() {
  const { profile } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { selectedAcademicYear } = useReferenceData();
  const branchId = profile?.branch_id ?? undefined;
  const subjects = useSubjects(branchId);

  const [search, setSearch] = useState("");
  const [yearFilter, setYearFilter] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<SubjectForm>({ code: "", name: "", studyYear: 1 });
  const [formError, setFormError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<SubjectRow | null>(null);

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (subjects.data ?? [])
      .filter((subject) => (yearFilter ? subject.study_year === Number(yearFilter) : true))
      .filter(
        (subject) =>
          !needle ||
          subject.code.toLowerCase().includes(needle) ||
          subject.name.toLowerCase().includes(needle),
      )
      .sort((a, b) => a.study_year - b.study_year || a.code.localeCompare(b.code));
  }, [subjects.data, search, yearFilter]);

  const saveMutation = useMutation({
    mutationFn: backend.saveSubject,
    onSuccess: () => {
      setFormOpen(false);
      setFormError(null);
      void queryClient.invalidateQueries({ queryKey: ["subjects"] });
      void queryClient.invalidateQueries({ queryKey: ["assignments"] });
      toast.success("Subject saved.");
    },
    onError: (error) => setFormError(friendlyError(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: backend.deleteSubject,
    onSuccess: () => {
      setDeleting(null);
      void queryClient.invalidateQueries({ queryKey: ["subjects"] });
      toast.success("Subject removed.");
    },
    onError: (error) => {
      setDeleting(null);
      toast.error(friendlyError(error));
    },
  });

  const openAdd = () => {
    setForm({ code: "", name: "", studyYear: 1 });
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (subject: SubjectRow) => {
    setForm({ id: subject.id, code: subject.code, name: subject.name, studyYear: subject.study_year });
    setFormError(null);
    setFormOpen(true);
  };

  const save = () => {
    setFormError(null);
    if (!branchId) {
      setFormError("Your profile is not linked to a branch.");
      return;
    }
    if (form.code.trim().length < 2) {
      setFormError("Subject code must be at least 2 characters.");
      return;
    }
    if (form.name.trim().length < 2) {
      setFormError("Subject name is required.");
      return;
    }
    saveMutation.mutate({
      id: form.id,
      branchId,
      code: form.code,
      name: form.name,
      studyYear: form.studyYear,
    });
  };

  const years = Array.from(new Set((subjects.data ?? []).map((subject) => subject.study_year))).sort();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`HOD · ${profile?.branch?.code ?? ""}`}
        title="Subjects"
        description="Subjects are branch-specific and tied to a study year. The timetable checks that the subject year matches the class year."
        actions={
          <>
            <Badge tone="brand" dot>
              {selectedAcademicYear?.label ?? "No year"}
            </Badge>
            <Button size="sm" onClick={openAdd} leftIcon={<Plus className="h-3.5 w-3.5" />}>
              Add subject
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Subjects"
          value={(subjects.data ?? []).length.toString()}
          hint="In this branch"
          icon={<BookOpen className="h-5 w-5" />}
          tone="brand"
        />
        <StatCard
          label="Study years"
          value={years.length.toString()}
          hint={years.length ? years.map((year) => `Year ${year}`).join(", ") : "No subjects yet"}
          icon={<BookOpen className="h-5 w-5" />}
          tone="blue"
        />
        <StatCard
          label="Subject codes"
          value={new Set((subjects.data ?? []).map((subject) => subject.code.toUpperCase())).size.toString()}
          hint="Unique within the branch"
          icon={<BookOpen className="h-5 w-5" />}
          tone="violet"
        />
      </div>

      <div className="surface flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
        <label className="block flex-1">
          <span className="mb-1 block text-[11px] font-medium text-slate-500">Search</span>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Code or subject name"
              className="pl-9"
            />
          </div>
        </label>
        <label className="block sm:w-48">
          <span className="mb-1 block text-[11px] font-medium text-slate-500">Study year</span>
          <Select value={yearFilter} onChange={(event) => setYearFilter(event.target.value)}>
            <option value="">All years</option>
            {[1, 2, 3, 4, 5, 6].map((year) => (
              <option key={year} value={year}>
                Year {year}
              </option>
            ))}
          </Select>
        </label>
      </div>

      <Card>
        <SectionHeader title="Subject catalogue" description={`${rows.length} matching subject${rows.length === 1 ? "" : "s"}`} />
        {subjects.isLoading ? (
          <LoadingBlock rows={5} />
        ) : subjects.error ? (
          <ErrorState message={friendlyError(subjects.error)} onRetry={() => void subjects.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No subjects yet"
            description="Create the subject catalogue before building assignments and the timetable."
            icon={<BookOpen className="h-5 w-5" />}
            action={
              <Button size="sm" onClick={openAdd} leftIcon={<Plus className="h-3.5 w-3.5" />}>
                Add subject
              </Button>
            }
          />
        ) : (
          <div className="table-scroll px-5 pb-2">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Subject</th>
                  <th>Study year</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((subject) => (
                  <tr key={subject.id}>
                    <td className="font-mono text-xs font-semibold text-slate-700">{subject.code}</td>
                    <td className="font-medium text-slate-800">{subject.name}</td>
                    <td>
                      <Badge tone="slate">Year {subject.study_year}</Badge>
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        <IconButton label={`Edit ${subject.code}`} onClick={() => openEdit(subject)}>
                          <Pencil className="h-4 w-4" />
                        </IconButton>
                        <IconButton
                          label={`Delete ${subject.code}`}
                          onClick={() => setDeleting(subject)}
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
        title={form.id ? "Edit subject" : "Add subject"}
        description="The code is unique within your branch (case-insensitive)."
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button onClick={save} loading={saveMutation.isPending} leftIcon={<BookOpen className="h-4 w-4" />}>
              Save subject
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Subject code" required hint="2–16 characters, e.g. CS301.">
            <Input
              value={form.code}
              onChange={(event) => setForm((current) => ({ ...current, code: event.target.value.toUpperCase() }))}
              placeholder="CS301"
              maxLength={16}
            />
          </Field>
          <Field label="Study year" required>
            <Select
              value={form.studyYear}
              onChange={(event) => setForm((current) => ({ ...current, studyYear: Number(event.target.value) }))}
            >
              {[1, 2, 3, 4, 5, 6].map((year) => (
                <option key={year} value={year}>
                  Year {year}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Subject name" required className="sm:col-span-2">
            <Input
              value={form.name}
              onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
              placeholder="Database Management Systems"
            />
          </Field>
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
        title="Delete subject?"
        description={deleting ? `${deleting.code} · ${deleting.name}` : undefined}
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => deleting && deleteMutation.mutate(deleting.id)}
              loading={deleteMutation.isPending}
              leftIcon={<Trash2 className="h-4 w-4" />}
            >
              Delete subject
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Subjects linked to teaching assignments or timetable entries cannot be deleted. Remove
          those links first.
        </p>
      </Modal>
    </div>
  );
}
