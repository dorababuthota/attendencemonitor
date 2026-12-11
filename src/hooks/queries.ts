import { useQuery } from "@tanstack/react-query";
import { backend } from "@/services";
import type { MonitorFilters } from "@/services/backend-types";
import type { RegisterFilters } from "@/types/domain";

export function useMonitor(filters: MonitorFilters, enabled = true) {
  return useQuery({
    queryKey: ["monitor", filters],
    queryFn: () => backend.getMonitorData(filters),
    enabled: enabled && Boolean(filters.academicYearId && filters.from && filters.to),
  });
}

export function useRegisters(filters: RegisterFilters, enabled = true) {
  return useQuery({
    queryKey: ["registers", filters],
    queryFn: () => backend.listRegisters(filters),
    enabled: enabled && Boolean(filters.academicYearId),
  });
}

export function useRegister(id: string | undefined) {
  return useQuery({
    queryKey: ["register", id],
    queryFn: () => backend.getRegister(id as string),
    enabled: Boolean(id),
  });
}

export function useStudents(branchId: string | null | undefined, academicYearId: string | null | undefined) {
  return useQuery({
    queryKey: ["students", branchId, academicYearId],
    queryFn: () =>
      backend.listStudents({
        branchId: branchId as string,
        academicYearId: academicYearId as string,
      }),
    enabled: Boolean(branchId && academicYearId),
  });
}

export function useStudentHistory(studentId: string | null) {
  return useQuery({
    queryKey: ["student-history", studentId],
    queryFn: () => backend.listStudentHistory(studentId as string),
    enabled: Boolean(studentId),
  });
}

export function useSubjects(branchId: string | null | undefined) {
  return useQuery({
    queryKey: ["subjects", branchId],
    queryFn: () => backend.listSubjects(branchId as string),
    enabled: Boolean(branchId),
  });
}

export function useFaculty(branchId: string | null | undefined) {
  return useQuery({
    queryKey: ["faculty", branchId],
    queryFn: () => backend.listFaculty(branchId as string),
    enabled: Boolean(branchId),
  });
}

export function useAssignments(branchId: string | null | undefined, academicYearId: string | null | undefined) {
  return useQuery({
    queryKey: ["assignments", branchId, academicYearId],
    queryFn: () =>
      backend.listAssignments({
        branchId: branchId as string,
        academicYearId: academicYearId as string,
      }),
    enabled: Boolean(branchId && academicYearId),
  });
}

export function useTimetable(
  branchId: string | null | undefined,
  academicYearId: string | null | undefined,
  sectionId?: string,
) {
  return useQuery({
    queryKey: ["timetable", branchId, academicYearId, sectionId ?? "all"],
    queryFn: () =>
      backend.listTimetable({
        branchId: branchId as string,
        academicYearId: academicYearId as string,
        sectionId,
      }),
    enabled: Boolean(branchId && academicYearId),
  });
}

export function useCorrections(filters: { branchId?: string; from?: string; to?: string }) {
  return useQuery({
    queryKey: ["corrections", filters],
    queryFn: () => backend.listCorrections(filters),
  });
}
