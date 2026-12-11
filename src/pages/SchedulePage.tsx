import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Clock3,
  Coffee,
  Moon,
  Plus,
  RotateCcw,
  Save,
  Sun,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useReferenceData } from "@/context/ReferenceDataContext";
import { backend } from "@/services";
import {
  defaultSchedule,
  scheduleToPayload,
  validateSchedulePayload,
} from "@/lib/attendance";
import { minutesToTime, timeToMinutes } from "@/lib/datetime";
import { friendlyError } from "@/lib/utils";
import {
  Badge,
  Card,
  ErrorState,
  LoadingBlock,
  PageHeader,
  SectionHeader,
} from "@/components/ui/Card";
import { Button, IconButton } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import type { SchedulePayload } from "@/types/domain";

function recount(payload: SchedulePayload): SchedulePayload {
  return {
    ...payload,
    settings: {
      ...payload.settings,
      morning_period_count: payload.periods.filter((period) => period.session === "morning").length,
    },
  };
}

export function SchedulePage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { schedule, periods, isLoading, error, refresh } = useReferenceData();
  const [payload, setPayload] = useState<SchedulePayload | null>(null);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    if (!schedule || periods.length === 0) return;
    setPayload(scheduleToPayload(schedule, periods));
  }, [schedule, periods]);

  const saveMutation = useMutation({
    mutationFn: backend.saveScheduleSettings,
    onSuccess: () => {
      setErrors([]);
      void queryClient.invalidateQueries({ queryKey: ["schedule"] });
      void queryClient.invalidateQueries({ queryKey: ["periods"] });
      void queryClient.invalidateQueries({ queryKey: ["timetable"] });
      toast.success("Bell schedule saved. Faculty and HODs see the updated periods immediately.");
    },
    onError: (mutationError) => {
      setErrors([friendlyError(mutationError)]);
    },
  });

  if (isLoading && !payload) {
    return (
      <Card>
        <LoadingBlock rows={5} />
      </Card>
    );
  }

  if (error && !payload) {
    return (
      <Card>
        <ErrorState message={error} onRetry={refresh} />
      </Card>
    );
  }

  if (!payload) {
    return (
      <Card>
        <ErrorState
          message="The bell schedule could not be loaded."
          onRetry={refresh}
        />
      </Card>
    );
  }

  const updateSettings = (patch: Partial<SchedulePayload["settings"]>) => {
    setPayload((current) =>
      current ? { ...current, settings: { ...current.settings, ...patch } } : current,
    );
  };

  const updatePeriod = (index: number, patch: Partial<SchedulePayload["periods"][number]>) => {
    setPayload((current) => {
      if (!current) return current;
      const nextPeriods = current.periods.map((period, position) =>
        position === index ? { ...period, ...patch } : period,
      );
      return recount({ ...current, periods: nextPeriods });
    });
  };

  const addPeriod = () => {
    setPayload((current) => {
      if (!current) return current;
      const sorted = [...current.periods].sort((a, b) => a.period_no - b.period_no);
      const last = sorted[sorted.length - 1];
      const nextNo = Math.max(0, ...current.periods.map((period) => period.period_no)) + 1;
      const start = last?.end_time ?? current.settings.lunch_end;
      const startMinutes = timeToMinutes(start);
      const end = minutesToTime(Math.min(startMinutes + 45, timeToMinutes(current.settings.school_end)));
      const session = startMinutes >= timeToMinutes(current.settings.lunch_end) ? "afternoon" : "morning";
      return recount({
        ...current,
        periods: [
          ...current.periods,
          {
            period_no: nextNo,
            label: `Period ${nextNo}`,
            start_time: start,
            end_time: end,
            session,
            sort_order: nextNo,
          },
        ],
      });
    });
    setErrors([]);
  };

  const removePeriod = (index: number) => {
    setPayload((current) => {
      if (!current || current.periods.length <= 1) return current;
      return recount({
        ...current,
        periods: current.periods.filter((_, position) => position !== index),
      });
    });
    setErrors([]);
  };

  const reset = () => {
    setPayload(schedule ? scheduleToPayload(schedule, periods) : defaultSchedule());
    setErrors([]);
  };

  const save = () => {
    const nextErrors = validateSchedulePayload(payload);
    setErrors(nextErrors);
    if (nextErrors.length > 0) return;
    saveMutation.mutate(payload);
  };

  const morning = payload.periods.filter((period) => period.session === "morning").length;
  const afternoon = payload.periods.filter((period) => period.session === "afternoon").length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Principal · college-wide"
        title="Bell schedule"
        description="The school day is shared by every branch. Morning periods are configurable; afternoon slots can be one-hour periods. Lunch and period overlaps are rejected by the database."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={reset} leftIcon={<RotateCcw className="h-3.5 w-3.5" />}>
              Reset changes
            </Button>
            <Button onClick={save} loading={saveMutation.isPending} leftIcon={<Save className="h-3.5 w-3.5" />}>
              Save schedule
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="flex items-center gap-3 p-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
            <Sun className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">Morning periods</p>
            <p className="text-lg font-semibold text-slate-900">{morning}</p>
          </div>
        </Card>
        <Card className="flex items-center gap-3 p-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
            <Moon className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">Afternoon periods</p>
            <p className="text-lg font-semibold text-slate-900">{afternoon}</p>
          </div>
        </Card>
        <Card className="flex items-center gap-3 p-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
            <Coffee className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">Lunch break</p>
            <p className="text-lg font-semibold text-slate-900">
              {payload.settings.lunch_start} – {payload.settings.lunch_end}
            </p>
          </div>
        </Card>
      </div>

      <Card>
        <SectionHeader
          title="School day"
          description="All times are interpreted in Asia/Kolkata. The order must be start → lunch → close."
        />
        <div className="grid gap-4 px-5 pb-5 sm:grid-cols-2 xl:grid-cols-5">
          <Field label="School starts" required>
            <Input
              type="time"
              value={payload.settings.school_start}
              onChange={(event) => updateSettings({ school_start: event.target.value })}
            />
          </Field>
          <Field label="Lunch starts" required>
            <Input
              type="time"
              value={payload.settings.lunch_start}
              onChange={(event) => updateSettings({ lunch_start: event.target.value })}
            />
          </Field>
          <Field label="Lunch ends" required>
            <Input
              type="time"
              value={payload.settings.lunch_end}
              onChange={(event) => updateSettings({ lunch_end: event.target.value })}
            />
          </Field>
          <Field label="School ends" required>
            <Input
              type="time"
              value={payload.settings.school_end}
              onChange={(event) => updateSettings({ school_end: event.target.value })}
            />
          </Field>
          <Field label="Morning periods" hint="Derived from morning slots.">
            <Input value={morning} readOnly disabled />
          </Field>
        </div>
      </Card>

      <Card>
        <SectionHeader
          title="Periods"
          description="Each period needs a unique number, a label and a start/end inside the school day."
          action={
            <div className="flex gap-2">
              <Badge tone="amber">{morning} morning</Badge>
              <Badge tone="violet">{afternoon} afternoon</Badge>
            </div>
          }
        />
        <div className="space-y-3 px-5 pb-5">
          {[...payload.periods]
            .sort((a, b) => a.period_no - b.period_no)
            .map((period) => {
              const index = payload.periods.findIndex((item) => item === period);
              return (
                <div
                  key={`${period.id ?? "new"}-${period.period_no}`}
                  className="rounded-xl border border-slate-200 bg-white p-3"
                >
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[70px_1fr_150px_150px_150px_40px] xl:items-end">
                    <Field label="No.">
                      <Input
                        type="number"
                        min={1}
                        max={12}
                        value={period.period_no}
                        onChange={(event) => updatePeriod(index, { period_no: Number(event.target.value) })}
                      />
                    </Field>
                    <Field label="Label">
                      <Input
                        value={period.label}
                        onChange={(event) => updatePeriod(index, { label: event.target.value })}
                        maxLength={40}
                      />
                    </Field>
                    <Field label="Start">
                      <Input
                        type="time"
                        value={period.start_time}
                        onChange={(event) => updatePeriod(index, { start_time: event.target.value })}
                      />
                    </Field>
                    <Field label="End">
                      <Input
                        type="time"
                        value={period.end_time}
                        onChange={(event) => updatePeriod(index, { end_time: event.target.value })}
                      />
                    </Field>
                    <Field label="Session">
                      <Select
                        value={period.session}
                        onChange={(event) =>
                          updatePeriod(index, {
                            session: event.target.value === "morning" ? "morning" : "afternoon",
                          })
                        }
                      >
                        <option value="morning">Morning</option>
                        <option value="afternoon">Afternoon</option>
                      </Select>
                    </Field>
                    <div className="flex items-center justify-end xl:pb-0.5">
                      <IconButton
                        label={`Remove ${period.label}`}
                        onClick={() => removePeriod(index)}
                        disabled={payload.periods.length <= 1}
                        className="text-rose-500 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </IconButton>
                    </div>
                  </div>
                </div>
              );
            })}

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-slate-300 p-3">
            <p className="flex items-center gap-2 text-xs text-slate-500">
              <Clock3 className="h-4 w-4" />
              Add a period slot. The morning count updates automatically.
            </p>
            <Button variant="outline" size="sm" onClick={addPeriod} leftIcon={<Plus className="h-3.5 w-3.5" />}>
              Add period
            </Button>
          </div>
        </div>
      </Card>

      {errors.length > 0 ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4" role="alert">
          <p className="flex items-center gap-2 text-xs font-semibold text-rose-800">
            <AlertTriangle className="h-4 w-4" /> Fix the schedule before saving
          </p>
          <ul className="mt-2 list-inside list-disc space-y-1 text-xs text-rose-700">
            {errors.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <Card className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-900">Afternoon one-hour slots</p>
            <p className="mt-0.5 text-xs text-slate-500">
              The seeded schedule uses 13:15–14:15, 14:15–15:15 and 15:15–16:15. Adjust the end time
              on any afternoon period to match your college's closing time.
            </p>
          </div>
          <div className="flex gap-2 text-[11px] text-slate-500">
            <Badge tone="brand">Lunch protected</Badge>
            <Badge tone="slate">Overlap checked</Badge>
          </div>
        </div>
      </Card>
    </div>
  );
}
