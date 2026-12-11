import { useQuery } from "@tanstack/react-query";
import { Building2, RefreshCw, Search, ShieldCheck, UserCog, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useReferenceData } from "@/context/ReferenceDataContext";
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
  RoleBadge,
  SectionHeader,
  StatCard,
} from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import type { StaffRole } from "@/types/domain";

export function StaffDirectoryPage() {
  const { profile } = useAuth();
  const { branches, selectedAcademicYear } = useReferenceData();
  const staff = useQuery({
    queryKey: ["staff"],
    queryFn: () => backend.listStaff(),
    enabled: profile?.role === "principal",
  });

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [branchFilter, setBranchFilter] = useState("");

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (staff.data ?? []).filter((member) => {
      if (roleFilter && member.role !== roleFilter) return false;
      if (branchFilter && member.branch_id !== branchFilter) return false;
      if (!needle) return true;
      return (
        member.full_name.toLowerCase().includes(needle) ||
        member.email.toLowerCase().includes(needle)
      );
    });
  }, [staff.data, search, roleFilter, branchFilter]);

  const counts = useMemo(() => {
    const data = staff.data ?? [];
    return {
      principal: data.filter((member) => member.role === "principal").length,
      hod: data.filter((member) => member.role === "hod").length,
      faculty: data.filter((member) => member.role === "faculty").length,
    };
  }, [staff.data]);

  const branchName = (branchId: string | null) =>
    branches.find((branch) => branch.id === branchId)?.name ?? "College-wide";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Principal · staff access"
        title="Staff directory"
        description="Read-only view of every college account. Roles and branches can only be changed by a service-role administrator; staff cannot escalate their own access."
        actions={
          <>
            <Badge tone="brand" dot>
              {selectedAcademicYear?.label ?? "No year"}
            </Badge>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void staff.refetch()}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Refresh
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Staff accounts"
          value={(staff.data ?? []).length.toString()}
          hint={`${branches.length} branches`}
          icon={<Users className="h-5 w-5" />}
          tone="brand"
        />
        <StatCard
          label="HODs"
          value={counts.hod.toString()}
          hint="One per branch typically"
          icon={<UserCog className="h-5 w-5" />}
          tone="blue"
        />
        <StatCard
          label="Faculty"
          value={counts.faculty.toString()}
          hint="Teaching accounts"
          icon={<Users className="h-5 w-5" />}
          tone="violet"
        />
        <StatCard
          label="Principals"
          value={counts.principal.toString()}
          hint="College-wide monitoring"
          icon={<ShieldCheck className="h-5 w-5" />}
          tone="amber"
        />
      </div>

      <div className="surface grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4 xl:items-end">
        <label className="block xl:col-span-2">
          <span className="mb-1 block text-[11px] font-medium text-slate-500">Search</span>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Name or email"
              className="pl-9"
            />
          </div>
        </label>
        <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-slate-500">Role</span>
          <Select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}>
            <option value="">All roles</option>
            <option value="principal">Principal</option>
            <option value="hod">HOD</option>
            <option value="faculty">Faculty</option>
          </Select>
        </label>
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
      </div>

      <Card>
        <SectionHeader
          title="College staff"
          description={`${rows.length} account${rows.length === 1 ? "" : "s"} in view`}
          action={<Badge tone="slate">Read-only</Badge>}
        />
        {staff.isLoading ? (
          <LoadingBlock rows={6} />
        ) : staff.error ? (
          <ErrorState message={friendlyError(staff.error)} onRetry={() => void staff.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No matching staff"
            description="Adjust the search or filters. Staff accounts are provisioned by the administrator or invited by an HOD."
            icon={<Users className="h-5 w-5" />}
          />
        ) : (
          <div className="table-scroll px-5 pb-2">
            <table className="data-table min-w-[780px]">
              <thead>
                <tr>
                  <th>Staff member</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Branch</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((member) => (
                  <tr key={member.id}>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <Avatar name={member.full_name} className="h-8 w-8" />
                        <p className="font-medium text-slate-800">{member.full_name}</p>
                      </div>
                    </td>
                    <td className="text-xs text-slate-500">{member.email}</td>
                    <td>
                      <RoleBadge role={member.role as StaffRole} />
                    </td>
                    <td>
                      <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                        <Building2 className="h-3.5 w-3.5 text-slate-400" />
                        {branchName(member.branch_id)}
                      </span>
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
    </div>
  );
}
