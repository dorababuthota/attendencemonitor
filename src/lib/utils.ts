import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function percent(present: number, total: number): number {
  if (!total) return 0;
  return Math.round((present / total) * 1000) / 10;
}

export function formatPercent(present: number, total: number): string {
  if (!total) return "—";
  return `${percent(present, total).toFixed(1)}%`;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class AppError extends Error {
  code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.name = "AppError";
    this.code = code;
  }
}

/**
 * Converts the technical messages returned by PostgREST/PostgreSQL into
 * actionable copy. Unknown messages are kept (they are usually already useful).
 */
export function friendlyError(error: unknown): string {
  if (!error) return "Something went wrong. Please try again.";
  const raw =
    typeof error === "string"
      ? error
      : typeof error === "object" && error !== null && "message" in error
        ? String((error as { message: unknown }).message)
        : "Something went wrong. Please try again.";

  if (/duplicate key|unique constraint/i.test(raw)) {
    if (/attendance_registers_slot_unique/i.test(raw)) {
      return "A register already exists for this class, date and period.";
    }
    if (/attendance_records_unique_student/i.test(raw)) {
      return "A student appears more than once in this register.";
    }
    if (/timetable_section_slot_unique/i.test(raw)) {
      return "This section already has a class in that period. Choose another slot.";
    }
    if (/timetable_faculty_slot_unique/i.test(raw)) {
      return "That faculty member is already teaching another class in that period.";
    }
    if (/students_branch_pin_unique/i.test(raw)) {
      return "That PIN is already used by another student in this branch.";
    }
    if (/subjects_branch_code_unique/i.test(raw)) {
      return "That subject code already exists in this branch.";
    }
    if (/profiles_email_unique/i.test(raw)) {
      return "A staff account with that email already exists.";
    }
    return "That record already exists. Check the values and try again.";
  }
  if (/row-level security|permission denied/i.test(raw)) {
    return "You do not have permission to do that. Ask your HOD or the Principal.";
  }
  if (/JWT|token|session/i.test(raw)) {
    return "Your session has expired. Please sign in again.";
  }
  return raw.replace(/^.*?ERROR:\s*/i, "").replace(/^[A-Z0-9]{5}:\s*/, "");
}

export function downloadTextFile(filename: string, content: string, type = "text/csv") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function toCsv(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]);
  const escape = (value: unknown) => {
    const text = value == null ? "" : String(value);
    return `"${text.replace(/"/g, '""')}"`;
  };
  return [
    headers.map(escape).join(","),
    ...rows.map((row) => headers.map((header) => escape(row[header])).join(",")),
  ].join("\r\n");
}
