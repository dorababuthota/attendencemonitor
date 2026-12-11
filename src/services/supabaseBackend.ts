import { AppError, friendlyError } from "@/lib/utils";
import { requireSupabase } from "@/lib/supabase";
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
import type { Backend, MonitorData, MonitorFilters } from "@/services/backend-types";

const client = () => requireSupabase();

function fail(error: { message: string; code?: string } | null): never {
  throw new AppError(friendlyError(error?.message ?? "Request failed"), error?.code);
}

function rows<T>(result: { data: unknown; error: { message: string; code?: string } | null }): T[] {
  if (result.error) fail(result.error);
  return (result.data ?? []) as T[];
}

function row<T>(result: { data: unknown; error: { message: string; code?: string } | null }): T {
  if (result.error) fail(result.error);
  if (result.data == null) throw new AppError("The requested record was not found or is not accessible.");
  return result.data as T;
}

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await client().rpc(name, args);
  if (error) fail(error);
  return data as T;
}

function mapProfile(raw: Record<string, unknown>): Profile {
  const branchRaw = raw.branch as { code?: string; name?: string } | { code?: string; name?: string }[] | null;
  const branch = Array.isArray(branchRaw) ? branchRaw[0] : branchRaw;
  return {
    id: String(raw.id),
    email: String(raw.email),
    full_name: String(raw.full_name),
    role: raw.role as Profile["role"],
    branch_id: (raw.branch_id as string | null) ?? null,
    is_active: Boolean(raw.is_active),
    branch: branch ? { code: String(branch.code), name: String(branch.name) } : null,
  };
}

export function mapRegisterSummary(raw: Record<string, unknown>): RegisterSummary {
  return {
    ...(raw as unknown as RegisterSummary),
    total_count: Number(raw.total_count ?? 0),
    present_count: Number(raw.present_count ?? 0),
    absent_count: Number(raw.absent_count ?? 0),
    study_year: Number(raw.study_year ?? 0),
    period_no: Number(raw.period_no ?? 0),
  };
}

export const supabaseBackend: Backend = {
  async listBranches(): Promise<Branch[]> {
    return rows<Branch>(await client().from("branches").select("id, code, name").order("name"));
  },

  async listAcademicYears(): Promise<AcademicYear[]> {
    return rows<AcademicYear>(
      await client().from("academic_years").select("id, label, start_date, end_date, is_active").order("start_date", {
        ascending: false,
      }),
    );
  },

  async listClasses(branchId?: string): Promise<ClassRow[]> {
    let query = client().from("classes").select("id, branch_id, name, study_year").order("name").order("study_year");
    if (branchId) query = query.eq("branch_id", branchId);
    return rows<ClassRow>(await query);
  },

  async listSections(branchId?: string): Promise<SectionRow[]> {
    let query = client()
      .from("sections")
      .select("id, class_id, name, classes!inner(name, study_year, branch_id)")
      .order("name");
    if (branchId) query = query.eq("classes.branch_id", branchId);
    const raw = rows<Record<string, unknown>>(await query);
    return raw.map((section) => {
      const cls = Array.isArray(section.classes) ? section.classes[0] : section.classes;
      return {
        id: String(section.id),
        class_id: String(section.class_id),
        name: String(section.name),
        class_name: String(cls?.name ?? ""),
        study_year: Number(cls?.study_year ?? 0),
        branch_id: String(cls?.branch_id ?? ""),
      };
    });
  },

  async listPeriods(): Promise<Period[]> {
    return rows<Period>(await client().from("period_settings").select("*").order("period_no"));
  },

  async getScheduleSettings(): Promise<ScheduleSettings> {
    return row<ScheduleSettings>(await client().from("schedule_settings").select("*").eq("id", 1).single());
  },

  async saveScheduleSettings(payload: SchedulePayload): Promise<void> {
    await rpc<unknown>("save_schedule_settings", {
      p_settings: payload.settings,
      p_periods: payload.periods,
    });
  },

  async saveAcademicYear(input): Promise<string> {
    return rpc<string>("save_academic_year", {
      p_id: input.id,
      p_label: input.label,
      p_start_date: input.startDate,
      p_end_date: input.endDate,
      p_is_active: input.isActive,
    });
  },

  async listFaculty(branchId: string): Promise<ProfileOption[]> {
    return rows<ProfileOption>(
      await client()
        .from("profiles")
        .select("id, full_name, email, role, branch_id, is_active")
        .eq("branch_id", branchId)
        .eq("role", "faculty")
        .eq("is_active", true)
        .order("full_name"),
    );
  },

  async listStaff(): Promise<ProfileOption[]> {
    return rows<ProfileOption>(
      await client()
        .from("profiles")
        .select("id, full_name, email, role, branch_id, is_active")
        .order("role")
        .order("full_name"),
    );
  },

  async inviteFaculty(input): Promise<{ userId: string }> {
    const { data } = await client().auth.getSession();
    const token = data.session?.access_token;
    if (!token) throw new AppError("Your session has expired. Please sign in again.");

    const response = await fetch("/api/staff/invite", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(input),
    });
    const body = (await response.json().catch(() => ({}))) as {
      userId?: string;
      error?: string;
    };
    if (!response.ok || !body.userId) {
      throw new AppError(body.error ?? "The invitation could not be sent.");
    }
    return { userId: body.userId };
  },

  async listStrength(filters: MonitorFilters): Promise<StrengthRow[]> {
    let query = client()
      .from("v_strength_by_section")
      .select("*")
      .eq("academic_year_id", filters.academicYearId);
    if (filters.branchId) query = query.eq("branch_id", filters.branchId);
    if (filters.studyYear) query = query.eq("study_year", filters.studyYear);
    if (filters.classId) query = query.eq("class_id", filters.classId);
    if (filters.sectionId) query = query.eq("section_id", filters.sectionId);
    const raw = rows<Record<string, unknown>>(await query);
    return raw.map((entry) => ({
      ...(entry as unknown as StrengthRow),
      study_year: Number(entry.study_year ?? 0),
      student_count: Number(entry.student_count ?? 0),
    }));
  },

  async listRegisters(filters: RegisterFilters): Promise<RegisterSummary[]> {
    let query = client()
      .from("v_register_summaries")
      .select("*")
      .eq("academic_year_id", filters.academicYearId)
      .order("attendance_date", { ascending: false })
      .order("period_no", { ascending: true });
    if (filters.branchId) query = query.eq("branch_id", filters.branchId);
    if (filters.studyYear) query = query.eq("study_year", filters.studyYear);
    if (filters.classId) query = query.eq("class_id", filters.classId);
    if (filters.sectionId) query = query.eq("section_id", filters.sectionId);
    if (filters.facultyId) query = query.eq("faculty_id", filters.facultyId);
    if (filters.status) query = query.eq("status", filters.status);
    if (filters.from) query = query.gte("attendance_date", filters.from);
    if (filters.to) query = query.lte("attendance_date", filters.to);
    const raw = rows<Record<string, unknown>>(await query);
    return raw.map(mapRegisterSummary);
  },

  async getMonitorData(filters: MonitorFilters): Promise<MonitorData> {
    const [strength, registers] = await Promise.all([
      this.listStrength(filters),
      this.listRegisters({
        academicYearId: filters.academicYearId,
        branchId: filters.branchId,
        studyYear: filters.studyYear,
        classId: filters.classId,
        sectionId: filters.sectionId,
        from: filters.from,
        to: filters.to,
      }),
    ]);
    return { strength, registers };
  },

  async getRegister(id: string): Promise<RegisterDetail> {
    const [summaryRes, recordsRes, correctionsRes] = await Promise.all([
      client().from("v_register_summaries").select("*").eq("id", id).maybeSingle(),
      client().from("v_attendance_register_records").select("*").eq("register_id", id).order("serial_no"),
      client()
        .from("v_correction_history")
        .select("*")
        .eq("register_id", id)
        .order("created_at", { ascending: false }),
    ]);
    if (summaryRes.error) fail(summaryRes.error);
    if (!summaryRes.data) throw new AppError("The register was not found or you do not have access to it.");
    return {
      ...mapRegisterSummary(summaryRes.data as Record<string, unknown>),
      records: rows<RegisterDetail["records"][number]>(recordsRes).map((record) => ({
        ...record,
        serial_no: Number(record.serial_no),
      })),
      corrections: rows<CorrectionRow>(correctionsRes),
    };
  },

  async listCorrections(filters): Promise<CorrectionRow[]> {
    let query = client()
      .from("v_correction_history")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);
    if (filters.branchId) query = query.eq("branch_id", filters.branchId);
    if (filters.from) query = query.gte("attendance_date", filters.from);
    if (filters.to) query = query.lte("attendance_date", filters.to);
    return rows<CorrectionRow>(await query);
  },

  async listStudents(input): Promise<StudentDirectoryRow[]> {
    return rows<StudentDirectoryRow>(
      await client()
        .from("v_student_directory")
        .select("*")
        .eq("branch_id", input.branchId)
        .eq("academic_year_id", input.academicYearId)
        .eq("is_open", true)
        .order("pin"),
    );
  },

  async listStudentHistory(studentId: string): Promise<StudentDirectoryRow[]> {
    return rows<StudentDirectoryRow>(
      await client()
        .from("v_student_directory")
        .select("*")
        .eq("student_id", studentId)
        .order("started_on", { ascending: false }),
    );
  },

  async saveStudent(input: StudentUpsertInput): Promise<string> {
    return rpc<string>("save_student", {
      p_student_id: input.studentId,
      p_pin: input.pin,
      p_full_name: input.fullName,
      p_mobile: input.mobile,
      p_academic_year_id: input.academicYearId,
      p_class_id: input.classId,
      p_section_id: input.sectionId,
      p_study_year: input.studyYear,
      p_status: input.status,
      p_effective_date: input.effectiveDate,
    });
  },

  async listSubjects(branchId: string): Promise<SubjectRow[]> {
    return rows<SubjectRow>(
      await client().from("subjects").select("*").eq("branch_id", branchId).order("study_year").order("code"),
    );
  },

  async saveSubject(input): Promise<string> {
    if (input.id) {
      return row<SubjectRow>(
        await client()
          .from("subjects")
          .update({
            code: input.code.trim().toUpperCase(),
            name: input.name.trim(),
            study_year: input.studyYear,
          })
          .eq("id", input.id)
          .select("id")
          .single(),
      ).id;
    }
    return row<SubjectRow>(
      await client()
        .from("subjects")
        .insert({
          branch_id: input.branchId,
          code: input.code.trim().toUpperCase(),
          name: input.name.trim(),
          study_year: input.studyYear,
        })
        .select("id")
        .single(),
    ).id;
  },

  async deleteSubject(id: string): Promise<void> {
    const { error } = await client().from("subjects").delete().eq("id", id);
    if (error) fail(error);
  },

  async listAssignments(filters): Promise<AssignmentRow[]> {
    return rows<AssignmentRow>(
      await client()
        .from("v_faculty_assignments")
        .select("*")
        .eq("branch_id", filters.branchId)
        .eq("academic_year_id", filters.academicYearId)
        .order("class_name")
        .order("subject_code"),
    );
  },

  async saveAssignment(input: AssignmentUpsertInput): Promise<string> {
    const payload = {
      branch_id: input.branchId,
      academic_year_id: input.academicYearId,
      faculty_id: input.facultyId,
      subject_id: input.subjectId,
      class_id: input.classId,
      section_id: input.sectionId,
      is_active: input.isActive,
    };
    if (input.id) {
      const result = await client().from("faculty_assignments").update(payload).eq("id", input.id).select("id").single();
      return row<{ id: string }>(result).id;
    }
    return row<{ id: string }>(await client().from("faculty_assignments").insert(payload).select("id").single()).id;
  },

  async deleteAssignment(id: string): Promise<void> {
    const { error } = await client().from("faculty_assignments").delete().eq("id", id);
    if (error) fail(error);
  },

  async listTimetable(filters): Promise<TimetableRow[]> {
    let query = client()
      .from("v_timetable_entries")
      .select("*")
      .eq("branch_id", filters.branchId)
      .eq("academic_year_id", filters.academicYearId)
      .order("weekday")
      .order("period_no");
    if (filters.sectionId) query = query.eq("section_id", filters.sectionId);
    const raw = rows<Record<string, unknown>>(await query);
    return raw.map((entry) => ({
      ...(entry as unknown as TimetableRow),
      weekday: Number(entry.weekday),
      period_no: Number(entry.period_no),
      study_year: Number(entry.study_year),
    }));
  },

  async saveTimetableEntry(input: TimetableUpsertInput): Promise<string> {
    const payload = {
      branch_id: input.branchId,
      academic_year_id: input.academicYearId,
      class_id: input.classId,
      section_id: input.sectionId,
      subject_id: input.subjectId,
      faculty_id: input.facultyId,
      weekday: input.weekday,
      period_id: input.periodId,
    };
    if (input.id) {
      return row<{ id: string }>(
        await client().from("timetable_entries").update(payload).eq("id", input.id).select("id").single(),
      ).id;
    }
    return row<{ id: string }>(await client().from("timetable_entries").insert(payload).select("id").single()).id;
  },

  async deleteTimetableEntry(id: string): Promise<void> {
    const { error } = await client().from("timetable_entries").delete().eq("id", id);
    if (error) fail(error);
  },

  async openRegister(input: OpenRegisterInput): Promise<string> {
    return rpc<string>("open_attendance_register", {
      p_academic_year_id: input.academicYearId,
      p_branch_id: input.branchId,
      p_class_id: input.classId,
      p_section_id: input.sectionId,
      p_subject_id: input.subjectId,
      p_faculty_id: input.facultyId,
      p_period_id: input.periodId,
      p_attendance_date: input.attendanceDate,
    });
  },

  async saveRegister(input: SaveRegisterInput): Promise<SaveRegisterResult> {
    return rpc<SaveRegisterResult>("save_attendance_register", {
      p_register_id: input.registerId,
      p_action: input.action,
      p_records: input.records,
    });
  },

  async correctRecord(input): Promise<void> {
    await rpc<unknown>("correct_attendance_record", {
      p_record_id: input.recordId,
      p_status: input.status,
      p_remarks: input.remarks,
      p_reason: input.reason,
    });
  },
};

export { mapProfile };
