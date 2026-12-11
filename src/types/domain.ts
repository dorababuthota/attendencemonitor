export type StaffRole = "principal" | "hod" | "faculty";
export type EnrollmentStatus = "active" | "transferred" | "graduated" | "withdrawn";
export type AttendanceStatus = "present" | "absent";
export type RegisterStatus = "draft" | "submitted";
export type PeriodSession = "morning" | "afternoon";

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: StaffRole;
  branch_id: string | null;
  is_active: boolean;
  branch?: {
    code: string;
    name: string;
  } | null;
}

export interface Branch {
  id: string;
  code: string;
  name: string;
}

export interface AcademicYear {
  id: string;
  label: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
}

export interface ClassRow {
  id: string;
  branch_id: string;
  name: string;
  study_year: number;
}

export interface SectionRow {
  id: string;
  class_id: string;
  name: string;
  class_name: string;
  study_year: number;
  branch_id: string;
}

export interface Period {
  id: string;
  period_no: number;
  label: string;
  start_time: string;
  end_time: string;
  session: PeriodSession;
  sort_order: number;
}

export interface ScheduleSettings {
  id: number;
  school_start: string;
  lunch_start: string;
  lunch_end: string;
  school_end: string;
  morning_period_count: number;
  timezone: "Asia/Kolkata";
  updated_at?: string;
}

export interface SchedulePayload {
  settings: Omit<ScheduleSettings, "id" | "timezone" | "updated_at">;
  periods: Array<{
    id?: string;
    period_no: number;
    label: string;
    start_time: string;
    end_time: string;
    session: PeriodSession;
    sort_order: number;
  }>;
}

export interface StrengthRow {
  academic_year_id: string;
  academic_year_label: string;
  branch_id: string;
  branch_code: string;
  branch_name: string;
  class_id: string;
  class_name: string;
  study_year: number;
  section_id: string;
  section_name: string;
  student_count: number;
}

export interface RegisterSummary {
  id: string;
  branch_id: string;
  branch_code: string;
  branch_name: string;
  academic_year_id: string;
  academic_year_label: string;
  class_id: string;
  class_name: string;
  study_year: number;
  section_id: string;
  section_name: string;
  subject_id: string;
  subject_code: string;
  subject_name: string;
  faculty_id: string;
  faculty_name: string;
  period_id: string;
  period_no: number;
  period_label: string;
  start_time: string;
  end_time: string;
  attendance_date: string;
  status: RegisterStatus;
  notes: string | null;
  created_by: string | null;
  submitted_by: string | null;
  submitted_by_name: string | null;
  submitted_at: string | null;
  created_at: string;
  updated_at: string;
  total_count: number;
  present_count: number;
  absent_count: number;
}

export interface RegisterRecord {
  id: string;
  register_id: string;
  student_id: string;
  enrollment_id: string;
  pin: string;
  full_name: string;
  mobile: string | null;
  status: AttendanceStatus;
  remarks: string | null;
  serial_no: number;
  created_at: string;
  updated_at: string;
}

export interface CorrectionRow {
  id: string;
  register_id: string;
  record_id: string;
  branch_id: string;
  section_id: string;
  attendance_date: string;
  period_id: string;
  period_no: number;
  student_pin: string;
  student_name: string;
  previous_status: AttendanceStatus;
  new_status: AttendanceStatus;
  previous_remarks: string | null;
  new_remarks: string | null;
  reason: string;
  actor_id: string;
  actor_name: string;
  created_at: string;
}

export interface RegisterDetail extends RegisterSummary {
  records: RegisterRecord[];
  corrections: CorrectionRow[];
}

export interface StudentDirectoryRow {
  enrollment_id: string;
  student_id: string;
  branch_id: string;
  pin: string;
  full_name: string;
  mobile: string | null;
  academic_year_id: string;
  academic_year_label: string;
  class_id: string;
  class_name: string;
  study_year: number;
  section_id: string;
  section_name: string;
  status: EnrollmentStatus;
  started_on: string;
  ended_on: string | null;
  is_open: boolean;
  created_at: string;
  updated_at: string;
}

export interface SubjectRow {
  id: string;
  branch_id: string;
  code: string;
  name: string;
  study_year: number;
  created_at?: string;
  updated_at?: string;
}

export interface AssignmentRow {
  id: string;
  branch_id: string;
  branch_code: string;
  academic_year_id: string;
  academic_year_label: string;
  faculty_id: string;
  faculty_name: string;
  subject_id: string;
  subject_code: string;
  subject_name: string;
  class_id: string;
  class_name: string;
  study_year: number;
  section_id: string;
  section_name: string;
  is_active: boolean;
}

export interface TimetableRow {
  id: string;
  branch_id: string;
  branch_code: string;
  academic_year_id: string;
  academic_year_label: string;
  class_id: string;
  class_name: string;
  study_year: number;
  section_id: string;
  section_name: string;
  subject_id: string;
  subject_code: string;
  subject_name: string;
  faculty_id: string;
  faculty_name: string;
  weekday: number;
  period_id: string;
  period_no: number;
  period_label: string;
  start_time: string;
  end_time: string;
  session: PeriodSession;
  created_at: string;
  updated_at: string;
}

export interface RegisterFilters {
  academicYearId: string;
  branchId?: string;
  studyYear?: number;
  classId?: string;
  sectionId?: string;
  facultyId?: string;
  from?: string;
  to?: string;
  status?: RegisterStatus;
}

export interface StudentUpsertInput {
  studentId: string | null;
  pin: string;
  fullName: string;
  mobile: string;
  academicYearId: string;
  classId: string;
  sectionId: string;
  studyYear: number;
  status: EnrollmentStatus;
  effectiveDate: string;
}

export interface TimetableUpsertInput {
  id?: string;
  branchId: string;
  academicYearId: string;
  classId: string;
  sectionId: string;
  subjectId: string;
  facultyId: string;
  weekday: number;
  periodId: string;
}

export interface AssignmentUpsertInput {
  id?: string;
  branchId: string;
  academicYearId: string;
  subjectId: string;
  classId: string;
  sectionId: string;
  facultyId: string;
  isActive: boolean;
}

export interface OpenRegisterInput {
  academicYearId: string;
  branchId: string;
  classId: string;
  sectionId: string;
  subjectId: string;
  facultyId: string;
  periodId: string;
  attendanceDate: string;
}

export interface SaveRegisterInput {
  registerId: string;
  action: "draft" | "submit";
  records: Array<{
    student_id: string;
    status: AttendanceStatus;
    remarks: string;
  }>;
}

export interface SaveRegisterResult {
  register_id: string;
  status: RegisterStatus;
  present_count: number;
  absent_count: number;
  total_count: number;
}

export interface ProfileOption {
  id: string;
  full_name: string;
  email: string;
  role: StaffRole;
  branch_id: string | null;
  is_active: boolean;
}
