import type {
  AssignmentRow,
  AssignmentUpsertInput,
  AcademicYear,
  Branch,
  ClassRow,
  CorrectionRow,
  OpenRegisterInput,
  Period,
  Profile,
  ProfileOption,
  RegisterDetail,
  RegisterFilters,
  RegisterSummary,
  SaveRegisterInput,
  SaveRegisterResult,
  SchedulePayload,
  ScheduleSettings,
  SectionRow,
  StrengthRow,
  StudentDirectoryRow,
  StudentUpsertInput,
  SubjectRow,
  TimetableRow,
  TimetableUpsertInput,
} from "@/types/domain";

export interface MonitorFilters {
  academicYearId: string;
  branchId?: string;
  studyYear?: number;
  classId?: string;
  sectionId?: string;
  from: string;
  to: string;
}

export interface MonitorData {
  strength: StrengthRow[];
  registers: RegisterSummary[];
}

export interface Backend {
  listBranches(): Promise<Branch[]>;
  listAcademicYears(): Promise<AcademicYear[]>;
  listClasses(branchId?: string): Promise<ClassRow[]>;
  listSections(branchId?: string): Promise<SectionRow[]>;
  listPeriods(): Promise<Period[]>;
  getScheduleSettings(): Promise<ScheduleSettings>;
  saveScheduleSettings(payload: SchedulePayload): Promise<void>;
  saveAcademicYear(input: {
    id: string | null;
    label: string;
    startDate: string;
    endDate: string;
    isActive: boolean;
  }): Promise<string>;

  listFaculty(branchId: string): Promise<ProfileOption[]>;
  listStaff(): Promise<ProfileOption[]>;
  inviteFaculty(input: { email: string; fullName: string }): Promise<{ userId: string }>;

  listStrength(filters: MonitorFilters): Promise<StrengthRow[]>;
  listRegisters(filters: RegisterFilters): Promise<RegisterSummary[]>;
  getMonitorData(filters: MonitorFilters): Promise<MonitorData>;
  getRegister(id: string): Promise<RegisterDetail>;
  listCorrections(filters: {
    branchId?: string;
    from?: string;
    to?: string;
  }): Promise<CorrectionRow[]>;

  listStudents(input: {
    branchId: string;
    academicYearId: string;
  }): Promise<StudentDirectoryRow[]>;
  listStudentHistory(studentId: string): Promise<StudentDirectoryRow[]>;
  saveStudent(input: StudentUpsertInput): Promise<string>;

  listSubjects(branchId: string): Promise<SubjectRow[]>;
  saveSubject(input: {
    id?: string;
    branchId: string;
    code: string;
    name: string;
    studyYear: number;
  }): Promise<string>;
  deleteSubject(id: string): Promise<void>;

  listAssignments(filters: {
    branchId: string;
    academicYearId: string;
  }): Promise<AssignmentRow[]>;
  saveAssignment(input: AssignmentUpsertInput): Promise<string>;
  deleteAssignment(id: string): Promise<void>;

  listTimetable(filters: {
    branchId: string;
    academicYearId: string;
    sectionId?: string;
  }): Promise<TimetableRow[]>;
  saveTimetableEntry(input: TimetableUpsertInput): Promise<string>;
  deleteTimetableEntry(id: string): Promise<void>;

  openRegister(input: OpenRegisterInput): Promise<string>;
  saveRegister(input: SaveRegisterInput): Promise<SaveRegisterResult>;
  correctRecord(input: {
    recordId: string;
    status: "present" | "absent";
    remarks: string;
    reason: string;
  }): Promise<void>;
}

export type { Profile };
