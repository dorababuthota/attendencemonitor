import type {
  Period,
  RegisterSummary,
  SchedulePayload,
  ScheduleSettings,
  StrengthRow,
} from "@/types/domain";
import { timeToMinutes } from "@/lib/datetime";

export interface AttendanceTotals {
  present: number;
  absent: number;
  total: number;
  percentage: number;
  pending: number;
  submittedRegisters: number;
}

/** Aggregates only finalized (submitted) registers; drafts are reported separately. */
export function calculateAttendance(registers: RegisterSummary[]): AttendanceTotals {
  let present = 0;
  let absent = 0;
  let pending = 0;
  let submittedRegisters = 0;

  for (const register of registers) {
    if (register.status === "submitted") {
      present += Number(register.present_count ?? 0);
      absent += Number(register.absent_count ?? 0);
      submittedRegisters += 1;
    } else {
      pending += 1;
    }
  }

  const total = present + absent;
  return {
    present,
    absent,
    total,
    percentage: total ? Math.round((present / total) * 1000) / 10 : 0,
    pending,
    submittedRegisters,
  };
}

export function totalStrength(rows: StrengthRow[]): number {
  return rows.reduce((sum, row) => sum + Number(row.student_count ?? 0), 0);
}

export interface GroupedStrength {
  key: string;
  label: string;
  sublabel?: string;
  studentCount: number;
  rows: StrengthRow[];
}

export function groupStrength(
  rows: StrengthRow[],
  dimension: "branch" | "studyYear" | "class" | "section",
): GroupedStrength[] {
  const groups = new Map<string, GroupedStrength>();

  for (const row of rows) {
    let key: string;
    let label: string;
    let sublabel: string | undefined;
    if (dimension === "branch") {
      key = row.branch_id;
      label = row.branch_name;
      sublabel = row.branch_code;
    } else if (dimension === "studyYear") {
      key = `${row.branch_id}:${row.study_year}`;
      label = `Year ${row.study_year}`;
      sublabel = row.branch_code;
    } else if (dimension === "class") {
      key = row.class_id;
      label = row.class_name;
      sublabel = `${row.branch_code} · Year ${row.study_year}`;
    } else {
      key = row.section_id;
      label = `Section ${row.section_name}`;
      sublabel = `${row.class_name} · Year ${row.study_year}`;
    }

    const existing = groups.get(key);
    if (existing) {
      existing.studentCount += Number(row.student_count ?? 0);
      existing.rows.push(row);
    } else {
      groups.set(key, {
        key,
        label,
        sublabel,
        studentCount: Number(row.student_count ?? 0),
        rows: [row],
      });
    }
  }

  return Array.from(groups.values()).sort((a, b) => a.label.localeCompare(b.label));
}

export interface GroupedAttendance {
  key: string;
  label: string;
  sublabel?: string;
  present: number;
  absent: number;
  total: number;
  percentage: number;
  pending: number;
  registers: number;
}

export function groupAttendance(
  registers: RegisterSummary[],
  dimension: "branch" | "studyYear" | "class" | "section",
): GroupedAttendance[] {
  const groups = new Map<string, GroupedAttendance>();

  for (const register of registers) {
    let key: string;
    let label: string;
    let sublabel: string | undefined;
    if (dimension === "branch") {
      key = register.branch_id;
      label = register.branch_name;
      sublabel = register.branch_code;
    } else if (dimension === "studyYear") {
      key = `${register.branch_id}:${register.study_year}`;
      label = `Year ${register.study_year}`;
      sublabel = register.branch_code;
    } else if (dimension === "class") {
      key = register.class_id;
      label = register.class_name;
      sublabel = `${register.branch_code} · Year ${register.study_year}`;
    } else {
      key = register.section_id;
      label = `Section ${register.section_name}`;
      sublabel = `${register.class_name} · Year ${register.study_year}`;
    }

    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        label,
        sublabel,
        present: 0,
        absent: 0,
        total: 0,
        percentage: 0,
        pending: 0,
        registers: 0,
      };
      groups.set(key, group);
    }

    if (register.status === "submitted") {
      group.present += Number(register.present_count ?? 0);
      group.absent += Number(register.absent_count ?? 0);
      group.total += Number(register.present_count ?? 0) + Number(register.absent_count ?? 0);
      group.registers += 1;
    } else {
      group.pending += 1;
    }
  }

  for (const group of groups.values()) {
    group.percentage = group.total ? Math.round((group.present / group.total) * 1000) / 10 : 0;
  }

  return Array.from(groups.values()).sort((a, b) => a.label.localeCompare(b.label));
}

export function validateSchedulePayload(payload: SchedulePayload): string[] {
  const errors: string[] = [];
  const { settings, periods } = payload;
  const schoolStart = timeToMinutes(settings.school_start);
  const lunchStart = timeToMinutes(settings.lunch_start);
  const lunchEnd = timeToMinutes(settings.lunch_end);
  const schoolEnd = timeToMinutes(settings.school_end);

  if (!(schoolStart < lunchStart && lunchStart < lunchEnd && lunchEnd < schoolEnd)) {
    errors.push("School start, lunch and closing times must be in chronological order.");
  }
  if (settings.morning_period_count < 1) {
    errors.push("There must be at least one morning period.");
  }
  if (periods.length === 0) {
    errors.push("Add at least one period.");
  }

  const seen = new Set<number>();
  for (const period of periods) {
    if (seen.has(period.period_no)) errors.push(`Period number ${period.period_no} is duplicated.`);
    seen.add(period.period_no);
    const start = timeToMinutes(period.start_time);
    const end = timeToMinutes(period.end_time);
    if (start >= end) {
      errors.push(`${period.label || `Period ${period.period_no}`} must end after it starts.`);
    }
    if (start < schoolStart || end > schoolEnd) {
      errors.push(`${period.label || `Period ${period.period_no}`} falls outside the school day.`);
    }
    if (start < lunchEnd && lunchStart < end) {
      errors.push(`${period.label || `Period ${period.period_no}`} overlaps the lunch break.`);
    }
    if (period.session === "morning" && end > lunchStart) {
      errors.push(`${period.label || `Period ${period.period_no}`} is a morning period but ends after lunch starts.`);
    }
    if (period.session === "afternoon" && start < lunchEnd) {
      errors.push(`${period.label || `Period ${period.period_no}`} is an afternoon period but starts before lunch ends.`);
    }
  }

  const sorted = [...periods].sort((a, b) => a.period_no - b.period_no);
  for (let index = 1; index < sorted.length; index += 1) {
    const previous = sorted[index - 1];
    const current = sorted[index];
    if (timeToMinutes(current.start_time) < timeToMinutes(previous.end_time)) {
      errors.push(
        `${previous.label || `Period ${previous.period_no}`} and ${current.label || `Period ${current.period_no}`} overlap.`,
      );
    }
  }

  const morningCount = periods.filter((period) => period.session === "morning").length;
  if (morningCount !== settings.morning_period_count) {
    errors.push(
      `The morning period count is ${settings.morning_period_count}, but ${morningCount} morning slots are defined.`,
    );
  }

  return errors;
}

export function nextPeriodNumber(periods: Period[]): number {
  return periods.reduce((max, period) => Math.max(max, period.period_no), 0) + 1;
}

export function localTimeToInput(value: string): string {
  return value.slice(0, 5);
}

export function defaultSchedule(): SchedulePayload {
  return {
    settings: {
      school_start: "09:30",
      lunch_start: "12:30",
      lunch_end: "13:15",
      school_end: "16:15",
      morning_period_count: 4,
    },
    periods: [],
  };
}

export function scheduleToPayload(
  settings: ScheduleSettings,
  periods: Period[],
): SchedulePayload {
  return {
    settings: {
      school_start: localTimeToInput(settings.school_start),
      lunch_start: localTimeToInput(settings.lunch_start),
      lunch_end: localTimeToInput(settings.lunch_end),
      school_end: localTimeToInput(settings.school_end),
      morning_period_count: settings.morning_period_count,
    },
    periods: [...periods]
      .sort((a, b) => a.period_no - b.period_no)
      .map((period) => ({
        id: period.id,
        period_no: period.period_no,
        label: period.label,
        start_time: localTimeToInput(period.start_time),
        end_time: localTimeToInput(period.end_time),
        session: period.session,
        sort_order: period.sort_order,
      })),
  };
}
