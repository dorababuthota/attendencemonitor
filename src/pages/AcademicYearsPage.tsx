import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarRange, CheckCircle2, Pencil, Plus, RefreshCw } from "lucide-react";
import { useState } from "react";
import { useReferenceData } from "@/context/ReferenceDataContext";
import { backend } from "@/services";
import { friendlyError } from "@/lib/utils";
import { formatDate } from "@/lib/datetime";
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
import { Field, Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import type { AcademicYear } from "@/types/domain";

interface YearForm {
  id: string | null;
  label: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
}

const emptyForm: YearForm = {
  id: null,
  label: "",
  startDate: "",
  endDate: "",
  isActive: false,
};

export function AcademicYearsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { academicYears, selectedAcademicYearId, setSelectedAcademicYearId, isLoading, error, refresh } =
    useReferenceData();

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<YearForm>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);

  const saveMutation = useMutation({
    mutationFn: backend.saveAcademicYear,
    onSuccess: (id) => {
      setFormOpen(false);
      setFormError(null);
      setSelectedAcademicYearId(id);
      void queryClient.invalidateQueries({ queryKey: ["academic-years"] });
      void queryClient.invalidateQueries({ queryKey: ["monitor"] });
      void queryClient.invalidateQueries({ queryKey: ["registers"] });
      void queryClient.invalidateQueries({ queryKey: ["students"] });
      toast.success("Academic year saved.");
    },
    onError: (mutationError) => setFormError(friendlyError(mutationError)),
  });

  const activeYear = academicYears.find((year) => year.is_active);
  const openAdd = () => {
    const year = new Date().getFullYear();
    setForm({
      ...emptyForm,
      label: `${year}-${String(year + 1).slice(-2)}`,
      startDate: `${year}-06-01`,
      endDate: `${year + 1}-05-31`,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (year: AcademicYear) => {
    setForm({
      id: year.id,
      label: year.label,
      startDate: year.start_date,
      endDate: year.end_date,
      isActive: year.is_active,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const save = () => {
    setFormError(null);
    if (form.label.trim().length < 4) {
      setFormError("Academic year label must be at least 4 characters.");
      return;
    }
    if (!form.startDate || !form.endDate) {
      setFormError("Choose a start and end date.");
      return;
    }
    if (form.endDate <= form.startDate) {
      setFormError("End date must be after the start date.");
      return;
    }
    saveMutation.mutate({
      id: form.id,
      label: form.label.trim(),
      startDate: form.startDate,
      endDate: form.endDate,
      isActive: form.isActive,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Principal · college setup"
        title="Academic years"
        description="Academic years scope every enrollment, timetable and attendance register. Making a year active moves the default selection for reports."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={refresh}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Refresh
            </Button>
            <Button size="sm" onClick={openAdd} leftIcon={<Plus className="h-3.5 w-3.5" />}>
              Add academic year
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Academic years"
          value={academicYears.length.toString()}
          hint="All configured years"
          icon={<CalendarRange className="h-5 w-5" />}
          tone="brand"
        />
        <StatCard
          label="Active year"
          value={activeYear?.label ?? "—"}
          hint={activeYear ? `${formatDate(activeYear.start_date)} – ${formatDate(activeYear.end_date)}` : "No active year"}
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="blue"
        />
        <StatCard
          label="Selected for reports"
          value={academicYears.find((year) => year.id === selectedAcademicYearId)?.label ?? "—"}
          hint="Changes from the sidebar selector"
          icon={<CalendarRange className="h-5 w-5" />}
          tone="violet"
        />
      </div>

      <Card>
        <SectionHeader
          title="Year catalogue"
          description="Only one year can be active at a time. Historical years remain available for reporting."
        />
        {isLoading ? (
          <LoadingBlock rows={4} />
        ) : error ? (
          <ErrorState message={error} onRetry={refresh} />
        ) : academicYears.length === 0 ? (
          <EmptyState
            title="No academic years"
            description="Create the first academic year before enrolling students or creating timetables."
            icon={<CalendarRange className="h-5 w-5" />}
            action={
              <Button size="sm" onClick={openAdd} leftIcon={<Plus className="h-3.5 w-3.5" />}>
                Add academic year
              </Button>
            }
          />
        ) : (
          <div className="table-scroll px-5 pb-2">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Label</th>
                  <th>Start</th>
                  <th>End</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {academicYears.map((year) => (
                  <tr key={year.id}>
                    <td className="font-medium text-slate-800">{year.label}</td>
                    <td className="text-xs">{formatDate(year.start_date)}</td>
                    <td className="text-xs">{formatDate(year.end_date)}</td>
                    <td>
                      {year.is_active ? (
                        <Badge tone="brand" dot>Active</Badge>
                      ) : (
                        <Badge tone="slate">Archived</Badge>
                      )}
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-2">
                        {year.id !== selectedAcademicYearId ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedAcademicYearId(year.id)}
                          >
                            View reports
                          </Button>
                        ) : (
                          <Badge tone="sky">In view</Badge>
                        )}
                        <IconButton label={`Edit ${year.label}`} onClick={() => openEdit(year)}>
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
        title={form.id ? "Edit academic year" : "Add academic year"}
        description="Labels must be unique. Activating a year deactivates the previously active year."
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button onClick={save} loading={saveMutation.isPending} leftIcon={<CalendarRange className="h-4 w-4" />}>
              Save academic year
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Label" required hint="For example 2026-27." className="sm:col-span-2">
            <Input
              value={form.label}
              onChange={(event) => setForm((current) => ({ ...current, label: event.target.value }))}
              placeholder="2026-27"
            />
          </Field>
          <Field label="Start date" required>
            <Input
              type="date"
              value={form.startDate}
              onChange={(event) => setForm((current) => ({ ...current, startDate: event.target.value }))}
            />
          </Field>
          <Field label="End date" required>
            <Input
              type="date"
              value={form.endDate}
              min={form.startDate || undefined}
              onChange={(event) => setForm((current) => ({ ...current, endDate: event.target.value }))}
            />
          </Field>
          <label className="flex items-center gap-2 sm:col-span-2">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(event) => setForm((current) => ({ ...current, isActive: event.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 accent-brand-700"
            />
            <span className="text-sm text-slate-700">Make this the active academic year</span>
          </label>
        </div>
        {formError ? (
          <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700" role="alert">
            {formError}
          </p>
        ) : null}
      </Modal>
    </div>
  );
}
