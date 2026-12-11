import { useQuery } from "@tanstack/react-query";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { backend } from "@/services";
import { useAuth } from "@/context/AuthContext";
import type {
  AcademicYear,
  Branch,
  ClassRow,
  Period,
  ScheduleSettings,
  SectionRow,
} from "@/types/domain";

const YEAR_KEY = "attend.selected-academic-year";

interface ReferenceDataValue {
  branches: Branch[];
  academicYears: AcademicYear[];
  classes: ClassRow[];
  sections: SectionRow[];
  periods: Period[];
  schedule: ScheduleSettings | null;
  selectedAcademicYearId: string;
  selectedAcademicYear: AcademicYear | null;
  setSelectedAcademicYearId: (id: string) => void;
  branchById: (id: string | null | undefined) => Branch | undefined;
  classById: (id: string | null | undefined) => ClassRow | undefined;
  sectionById: (id: string | null | undefined) => SectionRow | undefined;
  periodById: (id: string | null | undefined) => Period | undefined;
  isLoading: boolean;
  error: string | null;
  refresh: () => void;
}

const ReferenceDataContext = createContext<ReferenceDataValue | null>(null);

function storedYear(): string | null {
  try {
    return localStorage.getItem(YEAR_KEY);
  } catch {
    return null;
  }
}

export function ReferenceDataProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const enabled = Boolean(profile);
  const [selected, setSelected] = useState<string>(() => storedYear() ?? "");

  const branchesQuery = useQuery({
    queryKey: ["branches"],
    queryFn: () => backend.listBranches(),
    enabled,
  });
  const yearsQuery = useQuery({
    queryKey: ["academic-years"],
    queryFn: () => backend.listAcademicYears(),
    enabled,
  });
  const classesQuery = useQuery({
    queryKey: ["classes"],
    queryFn: () => backend.listClasses(),
    enabled,
  });
  const sectionsQuery = useQuery({
    queryKey: ["sections"],
    queryFn: () => backend.listSections(),
    enabled,
  });
  const periodsQuery = useQuery({
    queryKey: ["periods"],
    queryFn: () => backend.listPeriods(),
    enabled,
  });
  const scheduleQuery = useQuery({
    queryKey: ["schedule"],
    queryFn: () => backend.getScheduleSettings(),
    enabled,
  });

  const academicYears = yearsQuery.data ?? [];
  const activeYear = academicYears.find((year) => year.is_active) ?? academicYears[0] ?? null;
  const selectedAcademicYear =
    academicYears.find((year) => year.id === selected) ?? activeYear;

  useEffect(() => {
    if (!selectedAcademicYear) return;
    if (selectedAcademicYear.id === selected) return;
    setSelected(selectedAcademicYear.id);
  }, [selectedAcademicYear, selected]);

  useEffect(() => {
    if (!selectedAcademicYear) return;
    try {
      localStorage.setItem(YEAR_KEY, selectedAcademicYear.id);
    } catch {
      // Storage can be unavailable in private browsing; the in-memory value is enough.
    }
  }, [selectedAcademicYear]);

  const value = useMemo<ReferenceDataValue>(() => {
    const branches = branchesQuery.data ?? [];
    const classes = classesQuery.data ?? [];
    const sections = sectionsQuery.data ?? [];
    const periods = periodsQuery.data ?? [];
    const error =
      branchesQuery.error ?? yearsQuery.error ?? classesQuery.error ?? sectionsQuery.error ?? periodsQuery.error;

    return {
      branches,
      academicYears,
      classes,
      sections,
      periods,
      schedule: scheduleQuery.data ?? null,
      selectedAcademicYearId: selectedAcademicYear?.id ?? "",
      selectedAcademicYear,
      setSelectedAcademicYearId: setSelected,
      branchById: (id) => (id ? branches.find((branch) => branch.id === id) : undefined),
      classById: (id) => (id ? classes.find((item) => item.id === id) : undefined),
      sectionById: (id) => (id ? sections.find((item) => item.id === id) : undefined),
      periodById: (id) => (id ? periods.find((item) => item.id === id) : undefined),
      isLoading:
        branchesQuery.isLoading ||
        yearsQuery.isLoading ||
        classesQuery.isLoading ||
        sectionsQuery.isLoading ||
        periodsQuery.isLoading,
      error: error ? (error instanceof Error ? error.message : String(error)) : null,
      refresh: () => {
        void branchesQuery.refetch();
        void yearsQuery.refetch();
        void classesQuery.refetch();
        void sectionsQuery.refetch();
        void periodsQuery.refetch();
        void scheduleQuery.refetch();
      },
    };
  }, [
    branchesQuery,
    yearsQuery,
    classesQuery,
    sectionsQuery,
    periodsQuery,
    scheduleQuery,
    academicYears,
    selectedAcademicYear,
  ]);

  return <ReferenceDataContext.Provider value={value}>{children}</ReferenceDataContext.Provider>;
}

export function useReferenceData() {
  const context = useContext(ReferenceDataContext);
  if (!context) throw new Error("useReferenceData must be used inside ReferenceDataProvider");
  return context;
}
