import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Mail, RefreshCw, ShieldCheck, UserPlus, Users } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useReferenceData } from "@/context/ReferenceDataContext";
import { useAssignments, useFaculty } from "@/hooks/queries";
import { backend } from "@/services";
import { friendlyError } from "@/lib/utils";
import {
  Avatar,
  Badge,
  Card,
  EmptyState,
  ErrorState,
  LoadingBlock,
  PageHeader,
  SectionHeader,
  StatCard,
} from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";

export function FacultyPage() {
  const { profile } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { selectedAcademicYear, selectedAcademicYearId } = useReferenceData();
  const branchId = profile?.branch_id ?? undefined;
  const faculty = useFaculty(branchId);
  const assignments = useAssignments(branchId, selectedAcademicYearId);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const assignmentCount = (facultyId: string) =>
    (assignments.data ?? []).filter((row) => row.faculty_id === facultyId && row.is_active).length;

  const inviteMutation = useMutation({
    mutationFn: backend.inviteFaculty,
    onSuccess: () => {
      setInviteOpen(false);
      setEmail("");
      setFullName("");
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["faculty"] });
      toast.success("Invitation sent. The faculty member can now set their password.");
    },
    onError: (mutationError) => setError(friendlyError(mutationError)),
  });

  const invite = () => {
    setError(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    if (fullName.trim().length < 2) {
      setError("Enter the faculty member's full name.");
      return;
    }
    inviteMutation.mutate({ email: email.trim(), fullName: fullName.trim() });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`HOD · ${profile?.branch?.code ?? ""}`}
        title="Faculty"
        description="Invite faculty to your branch. The privileged invitation runs on the server — the service-role key never reaches the browser."
        actions={
          <>
            <Badge tone="brand" dot>
              {selectedAcademicYear?.label ?? "No year"}
            </Badge>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void faculty.refetch()}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Refresh
            </Button>
            <Button size="sm" onClick={() => setInviteOpen(true)} leftIcon={<UserPlus className="h-3.5 w-3.5" />}>
              Invite faculty
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Faculty"
          value={(faculty.data ?? []).length.toString()}
          hint="Active in this branch"
          icon={<Users className="h-5 w-5" />}
          tone="brand"
        />
        <StatCard
          label="Active assignments"
          value={(assignments.data ?? []).filter((row) => row.is_active).length.toString()}
          hint={`${selectedAcademicYear?.label ?? "This year"}`}
          icon={<ShieldCheck className="h-5 w-5" />}
          tone="blue"
        />
        <StatCard
          label="Branch"
          value={profile?.branch?.code ?? "—"}
          hint={profile?.branch?.name ?? "No branch"}
          icon={<Users className="h-5 w-5" />}
          tone="violet"
        />
      </div>

      <Card>
        <SectionHeader
          title="Branch faculty"
          description="Faculty can only see students in sections they are assigned to or teach."
        />
        {faculty.isLoading ? (
          <LoadingBlock rows={5} />
        ) : faculty.error ? (
          <ErrorState message={friendlyError(faculty.error)} onRetry={() => void faculty.refetch()} />
        ) : (faculty.data ?? []).length === 0 ? (
          <EmptyState
            title="No faculty yet"
            description="Invite the first faculty member to your branch, then assign subjects and timetable slots."
            icon={<Users className="h-5 w-5" />}
            action={
              <Button size="sm" onClick={() => setInviteOpen(true)} leftIcon={<UserPlus className="h-3.5 w-3.5" />}>
                Invite faculty
              </Button>
            }
          />
        ) : (
          <div className="table-scroll px-5 pb-2">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Faculty</th>
                  <th>Email</th>
                  <th>Branch</th>
                  <th>Teaching assignments</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {(faculty.data ?? []).map((member) => (
                  <tr key={member.id}>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <Avatar name={member.full_name} className="h-8 w-8" />
                        <div>
                          <p className="font-medium text-slate-800">{member.full_name}</p>
                          <p className="text-[11px] capitalize text-slate-400">{member.role}</p>
                        </div>
                      </div>
                    </td>
                    <td className="text-xs text-slate-500">{member.email}</td>
                    <td className="text-xs">{profile?.branch?.name ?? "—"}</td>
                    <td>
                      <Badge tone={assignmentCount(member.id) ? "brand" : "slate"}>
                        {assignmentCount(member.id)} assignment{assignmentCount(member.id) === 1 ? "" : "s"}
                      </Badge>
                    </td>
                    <td>
                      {member.is_active ? (
                        <Badge tone="brand" dot>Active</Badge>
                      ) : (
                        <Badge tone="rose" dot>Inactive</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Invite a faculty member"
        description="The invitation is tied to your branch and the faculty role. Role and branch cannot be changed by the invitee."
        footer={
          <>
            <Button variant="outline" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button onClick={invite} loading={inviteMutation.isPending} leftIcon={<Mail className="h-4 w-4" />}>
              Send invitation
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Full name" required>
            <Input
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              placeholder="Prof. Full Name"
            />
          </Field>
          <Field label="College email" required hint="The invite email and sign-in account use this address.">
            <Input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@college.edu"
            />
          </Field>
          <div className="flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-500">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <p>
              Server-side checks verify that you are an active HOD before creating the auth user and
              profile. Duplicate emails are rejected, and the profile is deleted if provisioning fails.
            </p>
          </div>
          {error ? (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}
