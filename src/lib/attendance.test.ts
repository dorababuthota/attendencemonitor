import { describe, expect, it } from "vitest";
import {
  calculateAttendance,
  groupAttendance,
  groupStrength,
  validateSchedulePayload,
} from "@/lib/attendance";
import type { RegisterSummary, SchedulePayload, StrengthRow } from "@/types/domain";

function register(overrides: Partial<RegisterSummary>): RegisterSummary {
  return {
    id: "r1",
    branch_id: "b1",
    branch_code: "CSE",
    branch_name: "Computer Science",
    academic_year_id: "y1",
    academic_year_label: "2026-27",
    class_id: "c1",
    class_name: "B.Tech CSE",
    study_year: 3,
    section_id: "s1",
    section_name: "A",
    subject_id: "sub1",
    subject_code: "CS301",
    subject_name: "DBMS",
    faculty_id: "f1",
    faculty_name: "Prof. Ravi",
    period_id: "p1",
    period_no: 1,
    period_label: "Period 1",
    start_time: "09:30",
    end_time: "10:15",
    attendance_date: "2026-12-14",
    status: "submitted",
    notes: null,
    created_by: "f1",
    submitted_by: "f1",
    submitted_by_name: "Prof. Ravi",
    submitted_at: "2026-12-14T05:00:00Z",
    created_at: "2026-12-14T04:00:00Z",
    updated_at: "2026-12-14T05:00:00Z",
    total_count: 10,
    present_count: 8,
    absent_count: 2,
    ...overrides,
  };
}

describe("calculateAttendance", () => {
  it("counts only submitted registers", () => {
    const totals = calculateAttendance([
      register({ id: "a", present_count: 8, absent_count: 2 }),
      register({ id: "b", status: "draft", present_count: 99, absent_count: 0 }),
    ]);
    expect(totals).toMatchObject({
      present: 8,
      absent: 2,
      total: 10,
      pending: 1,
      submittedRegisters: 1,
    });
    expect(totals.percentage).toBe(80);
  });

  it("handles empty data without dividing by zero", () => {
    expect(calculateAttendance([])).toMatchObject({
      present: 0,
      total: 0,
      percentage: 0,
      pending: 0,
    });
  });
});

describe("groupAttendance", () => {
  it("keeps drafts out of percentages and reports them as pending", () => {
    const groups = groupAttendance(
      [
        register({ id: "a", section_id: "s1", present_count: 9, absent_count: 1 }),
        register({ id: "b", section_id: "s1", status: "draft" }),
        register({ id: "c", section_id: "s2", present_count: 4, absent_count: 6 }),
      ],
      "section",
    );
    const sectionA = groups.find((group) => group.key === "s1");
    const sectionB = groups.find((group) => group.key === "s2");
    expect(sectionA).toMatchObject({ present: 9, total: 10, percentage: 90, pending: 1, registers: 1 });
    expect(sectionB).toMatchObject({ present: 4, total: 10, percentage: 40, pending: 0 });
  });
});

describe("groupStrength", () => {
  it("sums students only once per section", () => {
    const rows: StrengthRow[] = [
      {
        academic_year_id: "y1",
        academic_year_label: "2026-27",
        branch_id: "b1",
        branch_code: "CSE",
        branch_name: "Computer Science",
        class_id: "c1",
        class_name: "B.Tech CSE",
        study_year: 3,
        section_id: "s1",
        section_name: "A",
        student_count: 42,
      },
    ];
    const groups = groupStrength(rows, "branch");
    expect(groups).toHaveLength(1);
    expect(groups[0].studentCount).toBe(42);
  });
});

describe("validateSchedulePayload", () => {
  const base: SchedulePayload = {
    settings: {
      school_start: "09:30",
      lunch_start: "12:30",
      lunch_end: "13:15",
      school_end: "16:15",
      morning_period_count: 1,
    },
    periods: [
      { period_no: 1, label: "Period 1", start_time: "09:30", end_time: "10:15", session: "morning", sort_order: 1 },
      { period_no: 2, label: "Period 2", start_time: "13:15", end_time: "14:15", session: "afternoon", sort_order: 2 },
    ],
  };

  it("accepts a valid schedule", () => {
    expect(validateSchedulePayload(base)).toEqual([]);
  });

  it("rejects lunch overlap", () => {
    const invalid: SchedulePayload = {
      ...base,
      periods: [
        { ...base.periods[0], start_time: "12:00", end_time: "12:45" },
        base.periods[1],
      ],
    };
    expect(validateSchedulePayload(invalid).join(" ")).toMatch(/overlaps the lunch break/i);
  });

  it("rejects overlapping periods", () => {
    const invalid: SchedulePayload = {
      ...base,
      settings: { ...base.settings, morning_period_count: 2 },
      periods: [
        { ...base.periods[0], period_no: 1, start_time: "09:30", end_time: "10:30" },
        { ...base.periods[0], period_no: 2, start_time: "10:00", end_time: "11:00" },
      ],
    };
    expect(validateSchedulePayload(invalid).join(" ")).toMatch(/overlap/i);
  });
});
