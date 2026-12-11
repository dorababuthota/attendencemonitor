import { RotateCcw, SlidersHorizontal } from "lucide-react";
import { useMemo } from "react";
import { useReferenceData } from "@/context/ReferenceDataContext";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Input";
import { cn } from "@/lib/utils";

export interface MonitorFilterValue {
  branchId: string;
  studyYear: number | undefined;
  classId: string;
  sectionId: string;
  from: string;
  to: string;
}

export function MonitorFiltersBar({
  value,
  onChange,
  onReset,
  className,
}: {
  value: MonitorFilterValue;
  onChange: (patch: Partial<MonitorFilterValue>) => void;
  onReset?: () => void;
  className?: string;
}) {
  const { profile } = useAuth();
  const { branches, classes, sections } = useReferenceData();
  const isPrincipal = profile?.role === "principal";
  const isHod = profile?.role === "hod";

  const classOptions = useMemo(
    () =>
      classes
        .filter((cls) => (value.branchId ? cls.branch_id === value.branchId : true))
        .filter((cls) => (value.studyYear ? cls.study_year === value.studyYear : true))
        .sort((a, b) => a.study_year - b.study_year || a.name.localeCompare(b.name)),
    [classes, value.branchId, value.studyYear],
  );

  const sectionOptions = useMemo(
    () =>
      sections
        .filter((section) => (value.classId ? section.class_id === value.classId : false))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [sections, value.classId],
  );

  return (
    <div className={cn("surface p-4", className)}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
          <SlidersHorizontal className="h-3.5 w-3.5" /> Filters
        </p>
        {onReset ? (
          <Button variant="ghost" size="sm" onClick={onReset} leftIcon={<RotateCcw className="h-3.5 w-3.5" />}>
            Reset
          </Button>
        ) : null}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
        {isPrincipal ? (
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-slate-500">Branch</span>
            <Select
              value={value.branchId}
              onChange={(event) =>
                onChange({ branchId: event.target.value, classId: "", sectionId: "" })
              }
            >
              <option value="">All branches</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.code} · {branch.name}
                </option>
              ))}
            </Select>
          </label>
        ) : isHod ? (
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-slate-500">Branch</span>
            <Select value={profile?.branch_id ?? ""} disabled>
              <option value={profile?.branch_id ?? ""}>{profile?.branch?.name ?? "My branch"}</option>
            </Select>
          </label>
        ) : null}

        <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-slate-500">Study year</span>
          <Select
            value={value.studyYear ?? ""}
            onChange={(event) =>
              onChange({
                studyYear: event.target.value ? Number(event.target.value) : undefined,
                classId: "",
                sectionId: "",
              })
            }
          >
            <option value="">All years</option>
            {[1, 2, 3, 4, 5, 6].map((year) => (
              <option key={year} value={year}>
                Year {year}
              </option>
            ))}
          </Select>
        </label>

        <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-slate-500">Class</span>
          <Select
            value={value.classId}
            onChange={(event) => onChange({ classId: event.target.value, sectionId: "" })}
          >
            <option value="">All classes</option>
            {classOptions.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.name} · Year {cls.study_year}
              </option>
            ))}
          </Select>
        </label>

        <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-slate-500">Section</span>
          <Select
            value={value.sectionId}
            onChange={(event) => onChange({ sectionId: event.target.value })}
            disabled={!value.classId}
          >
            <option value="">All sections</option>
            {sectionOptions.map((section) => (
              <option key={section.id} value={section.id}>
                Section {section.name}
              </option>
            ))}
          </Select>
        </label>

        <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-slate-500">From</span>
          <input
            type="date"
            value={value.from}
            max={value.to}
            onChange={(event) => onChange({ from: event.target.value })}
            className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/25"
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-slate-500">To</span>
          <input
            type="date"
            value={value.to}
            min={value.from}
            onChange={(event) => onChange({ to: event.target.value })}
            className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/25"
          />
        </label>
      </div>
    </div>
  );
}
