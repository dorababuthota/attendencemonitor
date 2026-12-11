import { useMemo, useState } from "react";
import { ArrowRight, FileClock, RefreshCw, Search, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { useReferenceData } from "@/context/ReferenceDataContext";
import { useCorrections } from "@/hooks/queries";
import { addDays, formatDate, formatDateTime, todayInKolkata } from "@/lib/datetime";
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
import { Input, Select } from "@/components/ui/Input";

export function CorrectionsPage() {
  const { profile } = useAuth();
  const { branches, selectedAcademicYear } = useReferenceData();
  const isPrincipal = profile?.role === "principal";
  const [branchFilter, setBranchFilter] = useState("");
  const [from, setFrom] = useState(addDays(todayInKolkata(), -29));
  const [to, setTo] = useState(todayInKolkata());
  const [search, setSearch] = useState("");

  const corrections = useCorrections({
    branchId: isPrincipal ? branchFilter || undefined : profile?.branch_id ?? undefined,
    from,
    to,
  });

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (corrections.data ?? []).filter(
      (row) =>
        !needle ||
        row.student_pin.toLowerCase().includes(needle) ||
        row.student_name.toLowerCase().includes(needle) ||
        row.reason.toLowerCase().includes(needle) ||
        row.actor_name.toLowerCase().includes(needle),
    );
  }, [corrections.data, search]);

  const affectedRegisters = new Set(rows.map((row) => row.register_id)).size;
  const affectedStudents = new Set(rows.map((row) => row.student_pin)).size;
  const correctionsToPresent = rows.filter((row) => row.new_status === "present").length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={isPrincipal ? "Principal · audit" : `HOD · ${profile?.branch?.code ?? ""}`}
        title="Correction log"
        description="Submitted attendance is immutable. Every HOD correction stores the previous value, the new value, the reason and the actor."
        actions={
          <>
            <Badge tone="brand" dot>
              {selectedAcademicYear?.label ?? "No year"}
            </Badge>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void corrections.refetch()}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Refresh
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Corrections"
          value={rows.length.toString()}
          hint={`${formatDate(from)} – ${formatDate(to)}`}
          icon={<FileClock className="h-5 w-5" />}
          tone="brand"
        />
        <StatCard
          label="Affected registers"
          value={affectedRegisters.toString()}
          hint="Distinct submitted registers"
          icon={<FileClock className="h-5 w-5" />}
          tone="blue"
        />
        <StatCard
          label="Students affected"
          value={affectedStudents.toString()}
          hint="Distinct PINs"
          icon={<Users className="h-5 w-5" />}
          tone="violet"
        />
        <StatCard
          label="Marked present"
          value={correctionsToPresent.toString()}
          hint="Absent → present changes"
          icon={<Users className="h-5 w-5" />}
          tone="amber"
        />
      </div>

      <div className="surface grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-5 xl:items-end">
        {isPrincipal ? (
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-slate-500">Branch</span>
            <Select value={branchFilter} onChange={(event) => setBranchFilter(event.target.value)}>
              <option value="">All branches</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.code} · {branch.name}
                </option>
              ))}
            </Select>
          </label>
        ) : null}
        <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-slate-500">From</span>
          <Input type="date" value={from} max={to} onChange={(event) => setFrom(event.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-slate-500">To</span>
          <Input type="date" value={to} min={from} onChange={(event) => setTo(event.target.value)} />
        </label>
        <label className="block xl:col-span-2">
          <span className="mb-1 block text-[11px] font-medium text-slate-500">Search</span>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="PIN, student, reason or HOD"
              className="pl-9"
            />
          </div>
        </label>
      </div>

      <Card>
        <SectionHeader
          title="Audit trail"
          description={`${rows.length} correction${rows.length === 1 ? "" : "s"} in this range`}
        />
        {corrections.isLoading ? (
          <LoadingBlock rows={6} />
        ) : corrections.error ? (
          <ErrorState message={friendlyError(corrections.error)} onRetry={() => void corrections.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No corrections"
            description="No submitted attendance was changed in this date range. When an HOD corrects a record, it appears here."
            icon={<FileClock className="h-5 w-5" />}
          />
        ) : (
          <div className="table-scroll px-5 pb-2">
            <table className="data-table min-w-[960px]">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Student</th>
                  <th>Change</th>
                  <th>Reason</th>
                  <th>HOD</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td className="whitespace-nowrap">
                      <p className="text-xs font-medium text-slate-700">{formatDate(row.attendance_date)}</p>
                      <p className="text-[10px] text-slate-400">Period {row.period_no}</p>
                    </td>
                    <td>
                      <p className="font-mono text-[11px] text-slate-500">{row.student_pin}</p>
                      <p className="font-medium text-slate-800">{row.student_name}</p>
                    </td>
                    <td>
                      <div className="flex items-center gap-1">
                        <StatusBadge status={row.previous_status} />
                        <ArrowRight className="h-3 w-3 text-slate-300" />
                        <StatusBadge status={row.new_status} />
                      </div>
                    </td>
                    <td>
                      <p className="max-w-[300px] text-xs text-slate-600">{row.reason}</p>
                      {(row.previous_remarks || row.new_remarks) && (
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          Remarks: {row.previous_remarks ?? "—"} → {row.new_remarks ?? "—"}
                        </p>
                      )}
                    </td>
                    <td>
                      <p className="text-xs font-medium text-slate-700">{row.actor_name}</p>
                      <p className="text-[10px] text-slate-400">{formatDateTime(row.created_at)}</p>
                    </td>
                    <td className="text-right">
                      <Link
                        to={`/attendance/${row.register_id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800"
                      >
                        Register <ArrowRight className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
