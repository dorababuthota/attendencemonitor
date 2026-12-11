import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CheckCheck,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Eraser,
  FileClock,
  Loader2,
  Printer,
  Search,
  Send,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { useRegister } from "@/hooks/queries";
import { backend } from "@/services";
import { formatDate, formatDateTime, formatTimeRange } from "@/lib/datetime";
import { downloadTextFile, formatPercent, friendlyError, percent, toCsv } from "@/lib/utils";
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
import { Button, IconButton } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import type { AttendanceStatus, RegisterRecord } from "@/types/domain";

interface EditableRecord {
  id: string;
  studentId: string;
  pin: string;
  fullName: string;
  mobile: string;
  status: AttendanceStatus;
  remarks: string;
  serialNo: number;
}

function toEditable(records: RegisterRecord[]): EditableRecord[] {
  return records.map((record) => ({
    id: record.id,
    studentId: record.student_id,
    pin: record.pin,
    fullName: record.full_name,
    mobile: record.mobile ?? "",
    status: record.status,
    remarks: record.remarks ?? "",
    serialNo: record.serial_no,
  }));
}

export function RegisterPage() {
  const { registerId } = useParams<{ registerId: string }>();
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();
  const register = useRegister(registerId);

  const [rows, setRows] = useState<EditableRecord[]>([]);
  const [search, setSearch] = useState("");
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [correction, setCorrection] = useState<EditableRecord | null>(null);
  const [correctionStatus, setCorrectionStatus] = useState<AttendanceStatus>("present");
  const [correctionRemarks, setCorrectionRemarks] = useState("");
  const [correctionReason, setCorrectionReason] = useState("");
  const [correctionError, setCorrectionError] = useState<string | null>(null);

  const detail = register.data;

  useEffect(() => {
    if (!detail) return;
    setRows(toEditable(detail.records));
  }, [detail]);

  const canEdit =
    detail?.status === "draft" &&
    profile !== null &&
    ((profile.role === "hod" && detail.branch_id === profile.branch_id) ||
      (profile.role === "faculty" && detail.faculty_id === profile.id));

  const isHod = profile?.role === "hod";
  const presentCount = rows.filter((row) => row.status === "present").length;
  const absentCount = rows.length - presentCount;
  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter(
      (row) =>
        row.pin.toLowerCase().includes(needle) ||
        row.fullName.toLowerCase().includes(needle) ||
        row.mobile.toLowerCase().includes(needle),
    );
  }, [rows, search]);

  const saveMutation = useMutation({
    mutationFn: (action: "draft" | "submit") =>
      backend.saveRegister({
        registerId: registerId as string,
        action,
        records: rows.map((row) => ({
          student_id: row.studentId,
          status: row.status,
          remarks: row.remarks,
        })),
      }),
    onSuccess: (result, action) => {
      setConfirmSubmit(false);
      void queryClient.invalidateQueries({ queryKey: ["register", registerId] });
      void queryClient.invalidateQueries({ queryKey: ["registers"] });
      void queryClient.invalidateQueries({ queryKey: ["monitor"] });
      void queryClient.invalidateQueries({ queryKey: ["corrections"] });
      if (action === "submit") {
        toast.success(
          `Attendance submitted: ${result.present_count} present, ${result.absent_count} absent.`,
        );
      } else {
        toast.success(`Draft saved with ${result.present_count} present and ${result.absent_count} absent.`);
      }
    },
    onError: (error) => toast.error(friendlyError(error)),
  });

  const correctionMutation = useMutation({
    mutationFn: backend.correctRecord,
    onSuccess: () => {
      setCorrection(null);
      setCorrectionReason("");
      setCorrectionError(null);
      void queryClient.invalidateQueries({ queryKey: ["register", registerId] });
      void queryClient.invalidateQueries({ queryKey: ["registers"] });
      void queryClient.invalidateQueries({ queryKey: ["monitor"] });
      void queryClient.invalidateQueries({ queryKey: ["corrections"] });
      toast.success("Correction recorded with an audit trail.");
    },
    onError: (error) => setCorrectionError(friendlyError(error)),
  });

  const updateRow = (studentId: string, patch: Partial<EditableRecord>) => {
    setRows((current) =>
      current.map((row) => (row.studentId === studentId ? { ...row, ...patch } : row)),
    );
  };

  const openCorrection = (row: EditableRecord) => {
    setCorrection(row);
    setCorrectionStatus(row.status === "present" ? "absent" : "present");
    setCorrectionRemarks(row.remarks);
    setCorrectionReason("");
    setCorrectionError(null);
  };

  const submitCorrection = () => {
    setCorrectionError(null);
    if (!correction) return;
    if (correctionReason.trim().length < 5) {
      setCorrectionError("Enter a reason of at least 5 characters.");
      return;
    }
    correctionMutation.mutate({
      recordId: correction.id,
      status: correctionStatus,
      remarks: correctionRemarks,
      reason: correctionReason,
    });
  };

  const exportCsv = () => {
    if (!detail) return;
    const csv = toCsv(
      rows.map((row) => ({
        serial: row.serialNo,
        pin: row.pin,
        name: row.fullName,
        mobile: row.mobile,
        status: row.status,
        remarks: row.remarks,
      })),
    );
    downloadTextFile(
      `attendance-${detail.attendance_date}-${detail.branch_code}-${detail.class_name}-${detail.section_name}-P${detail.period_no}.csv`,
      csv,
    );
  };

  if (register.isLoading) {
    return (
      <Card>
        <LoadingBlock rows={6} />
      </Card>
    );
  }

  if (register.error || !detail) {
    return (
      <Card>
        <ErrorState
          title="Register unavailable"
          message={friendlyError(register.error ?? "The register was not found.")}
          onRetry={() => void register.refetch()}
        />
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <Link to="/attendance" className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-slate-100 hover:text-slate-800">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to registers
        </Link>
        <span className="text-slate-300">/</span>
        <span className="truncate">
          {detail.class_name} · Section {detail.section_name} · {detail.period_label}
        </span>
      </div>

      <PageHeader
        eyebrow={`${detail.branch_code} · ${detail.academic_year_label}`}
        title={`${detail.subject_code} — ${detail.class_name} ${detail.section_name}`}
        description={`${formatDate(detail.attendance_date, "long")} · ${detail.period_label} (${formatTimeRange(detail.start_time, detail.end_time)}) · ${detail.faculty_name}`}
        actions={
          <>
            <StatusBadge status={detail.status} />
            <Button variant="outline" size="sm" onClick={exportCsv} leftIcon={<Download className="h-3.5 w-3.5" />}>
              Export CSV
            </Button>
            <IconButton label="Print register" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
            </IconButton>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Present"
          value={presentCount.toString()}
          hint={`of ${rows.length} students on the roster`}
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="brand"
        />
        <StatCard
          label="Absent"
          value={absentCount.toString()}
          hint="Unchecked students are absent"
          icon={<Users className="h-5 w-5" />}
          tone={absentCount ? "rose" : "slate"}
        />
        <StatCard
          label="Attendance"
          value={rows.length ? formatPercent(presentCount, rows.length) : "—"}
          hint={detail.status === "submitted" ? "Finalized register" : "Live draft — not yet finalized"}
          icon={<ClipboardCheck className="h-5 w-5" />}
          tone={percent(presentCount, rows.length) >= 85 ? "brand" : percent(presentCount, rows.length) >= 70 ? "amber" : "rose"}
          progress={percent(presentCount, rows.length)}
        />
        <StatCard
          label="Roster"
          value={rows.length.toString()}
          hint="Versioned for the attendance date"
          icon={<Users className="h-5 w-5" />}
          tone="blue"
        />
      </div>

      <Card>
        <SectionHeader
          title={canEdit ? "Mark attendance" : "Attendance register"}
          description={
            canEdit
              ? "Tick present. Anything left unchecked is saved as absent. Save a draft or submit the whole register atomically."
              : `Finalized by ${detail.submitted_by_name ?? "faculty"} on ${formatDateTime(detail.submitted_at)}. Only the HOD can change submitted attendance, with a reason.`
          }
          action={
            canEdit ? (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setRows((current) => current.map((row) => ({ ...row, status: "present" })))
                  }
                  leftIcon={<CheckCheck className="h-3.5 w-3.5" />}
                >
                  Mark all present
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setRows((current) => current.map((row) => ({ ...row, status: "absent" })))
                  }
                  leftIcon={<Eraser className="h-3.5 w-3.5" />}
                >
                  Clear all
                </Button>
              </div>
            ) : null
          }
        />

        <div className="flex flex-col gap-2 border-y border-slate-100 bg-slate-50/60 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-sm flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search PIN, name or mobile"
              className="pl-9"
              aria-label="Search students in the register"
            />
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Badge tone="slate">
              {filtered.length} of {rows.length}
            </Badge>
            <span className="font-medium text-brand-700">{presentCount} present</span>
            <span className="text-slate-300">·</span>
            <span className="font-medium text-rose-600">{absentCount} absent</span>
          </div>
        </div>

        {rows.length === 0 ? (
          <EmptyState
            title="No students on this roster"
            description="No enrollment was effective for this section on the attendance date. Add students from the HOD workspace first."
            icon={<Users className="h-5 w-5" />}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            compact
            title="No matching students"
            description="Try a different PIN, name or mobile number."
            icon={<Search className="h-5 w-5" />}
          />
        ) : (
          <div className="table-scroll px-5 pb-2">
            <table className="data-table min-w-[820px]">
              <thead>
                <tr>
                  <th className="w-12">#</th>
                  <th className="w-24">Present</th>
                  <th>PIN</th>
                  <th>Student</th>
                  <th>Mobile</th>
                  <th className="w-64">Remarks</th>
                  {!canEdit && isHod ? <th className="w-24" /> : null}
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => (
                  <tr key={row.id} className={row.status === "present" ? "" : "bg-rose-50/30"}>
                    <td className="text-xs tabular-nums text-slate-400">{row.serialNo}</td>
                    <td>
                      {canEdit ? (
                        <label className="inline-flex cursor-pointer items-center gap-2">
                          <input
                            type="checkbox"
                            checked={row.status === "present"}
                            onChange={(event) =>
                              updateRow(row.studentId, {
                                status: event.target.checked ? "present" : "absent",
                              })
                            }
                            className="h-4 w-4 rounded border-slate-300 text-brand-700 accent-brand-700 focus:ring-brand-500"
                            aria-label={`Mark ${row.fullName} present`}
                          />
                          <span className="text-[11px] font-medium text-slate-500">
                            {row.status === "present" ? "Present" : "Absent"}
                          </span>
                        </label>
                      ) : (
                        <StatusBadge status={row.status} />
                      )}
                    </td>
                    <td className="font-mono text-xs font-medium text-slate-700">{row.pin}</td>
                    <td>
                      <p className="font-medium text-slate-800">{row.fullName}</p>
                    </td>
                    <td className="text-xs text-slate-500">{row.mobile || "—"}</td>
                    <td>
                      {canEdit ? (
                        <Input
                          value={row.remarks}
                          onChange={(event) => updateRow(row.studentId, { remarks: event.target.value })}
                          maxLength={500}
                          placeholder="Optional remark"
                          className="h-8 text-xs"
                          aria-label={`Remark for ${row.fullName}`}
                        />
                      ) : (
                        <span className="text-xs text-slate-600">{row.remarks || "—"}</span>
                      )}
                    </td>
                    {!canEdit && isHod ? (
                      <td className="text-right">
                        <Button variant="ghost" size="sm" onClick={() => openCorrection(row)}>
                          Correct
                        </Button>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {canEdit ? (
          <div className="flex flex-col gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[11px] text-slate-500">
              {presentCount} present · {absentCount} absent · {rows.length} total. Submitting finalizes
              the register and cannot be undone without an HOD correction.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => saveMutation.mutate("draft")}
                loading={saveMutation.isPending && saveMutation.variables === "draft"}
                leftIcon={<ClipboardCheck className="h-4 w-4" />}
              >
                Save draft
              </Button>
              <Button
                onClick={() => setConfirmSubmit(true)}
                leftIcon={<Send className="h-4 w-4" />}
                disabled={rows.length === 0}
              >
                Submit attendance
              </Button>
            </div>
          </div>
        ) : null}
      </Card>

      {detail.corrections.length > 0 ? (
        <Card>
          <SectionHeader
            title="Correction history"
            description="Every change to submitted attendance is recorded with its reason."
            action={<FileClock className="h-4 w-4 text-slate-400" />}
          />
          <ul className="divide-y divide-slate-100 px-5 pb-3">
            {detail.corrections.map((entry) => (
              <li key={entry.id} className="py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-slate-800">
                    {entry.student_pin} · {entry.student_name}
                  </span>
                  <StatusBadge status={entry.previous_status} />
                  <span className="text-slate-300">→</span>
                  <StatusBadge status={entry.new_status} />
                  <span className="ml-auto text-[11px] text-slate-400">
                    {formatDateTime(entry.created_at)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">“{entry.reason}”</p>
                <p className="mt-0.5 text-[11px] text-slate-400">Recorded by {entry.actor_name}</p>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Modal
        open={confirmSubmit}
        onClose={() => setConfirmSubmit(false)}
        title="Submit this attendance register?"
        description="Submission is atomic: every roster student is saved, and the register is finalized."
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmSubmit(false)}>
              Keep editing
            </Button>
            <Button
              onClick={() => saveMutation.mutate("submit")}
              loading={saveMutation.isPending && saveMutation.variables === "submit"}
              leftIcon={<Send className="h-4 w-4" />}
            >
              Submit {presentCount} present / {absentCount} absent
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-slate-600">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-brand-50 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-brand-700">Present</p>
              <p className="mt-1 text-xl font-semibold text-brand-800">{presentCount}</p>
            </div>
            <div className="rounded-xl bg-rose-50 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-rose-700">Absent</p>
              <p className="mt-1 text-xl font-semibold text-rose-800">{absentCount}</p>
            </div>
            <div className="rounded-xl bg-slate-100 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-600">Attendance</p>
              <p className="mt-1 text-xl font-semibold text-slate-800">
                {formatPercent(presentCount, rows.length)}
              </p>
            </div>
          </div>
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Unchecked students are saved as absent. After submission, only the HOD can change a
            record — with a written reason that appears in the correction log.
          </p>
        </div>
      </Modal>

      <Modal
        open={Boolean(correction)}
        onClose={() => setCorrection(null)}
        title="Correct submitted attendance"
        description={correction ? `${correction.pin} · ${correction.fullName}` : undefined}
        footer={
          <>
            <Button variant="outline" onClick={() => setCorrection(null)}>
              Cancel
            </Button>
            <Button
              onClick={submitCorrection}
              loading={correctionMutation.isPending}
              disabled={!correction || correctionReason.trim().length < 5}
              leftIcon={<FileClock className="h-4 w-4" />}
            >
              Save correction
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="New status" required>
              <div className="grid grid-cols-2 gap-2">
                {(["present", "absent"] as AttendanceStatus[]).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setCorrectionStatus(status)}
                    className={
                      correctionStatus === status
                        ? "rounded-xl border border-brand-500 bg-brand-50 px-3 py-2 text-sm font-semibold capitalize text-brand-800"
                        : "rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium capitalize text-slate-600 hover:border-slate-400"
                    }
                  >
                    {status}
                  </button>
                ))}
              </div>
            </Field>
            <Field label="Remarks">
              <Input
                value={correctionRemarks}
                onChange={(event) => setCorrectionRemarks(event.target.value)}
                maxLength={500}
                placeholder="Optional remark"
              />
            </Field>
          </div>
          <Field
            label="Reason for correction"
            required
            hint="At least 5 characters. Stored in the audit trail with your name."
          >
            <Textarea
              value={correctionReason}
              onChange={(event) => setCorrectionReason(event.target.value)}
              placeholder="e.g. Student was present; the initial roll call missed the name."
              maxLength={500}
            />
          </Field>
          {correctionError ? (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700" role="alert">
              {correctionError}
            </p>
          ) : null}
          <div className="rounded-lg bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-500">
            The dashboard percentages refresh immediately. The original value remains visible in the
            correction log.
          </div>
        </div>
      </Modal>

      {saveMutation.isPending ? (
        <p className="flex items-center gap-2 text-xs text-slate-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving the register atomically…
        </p>
      ) : null}
    </div>
  );
}
