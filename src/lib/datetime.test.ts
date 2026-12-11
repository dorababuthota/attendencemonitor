import { describe, expect, it } from "vitest";
import {
  addDays,
  formatDate,
  formatTime,
  isoWeekday,
  minutesToTime,
  timeToMinutes,
  todayInKolkata,
  weekdayName,
} from "@/lib/datetime";

describe("datetime helpers", () => {
  it("formats dates deterministically in Asia/Kolkata", () => {
    expect(formatDate("2026-12-14")).toBe("14 Dec 2026");
    expect(formatDate("2026-12-14", "long")).toContain("Monday");
  });

  it("computes ISO weekdays", () => {
    expect(isoWeekday("2026-12-14")).toBe(1);
    expect(isoWeekday("2026-12-20")).toBe(7);
    expect(weekdayName(1)).toBe("Monday");
  });

  it("adds days across month boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("converts times to minutes and back", () => {
    expect(timeToMinutes("09:30")).toBe(570);
    expect(minutesToTime(570)).toBe("09:30");
    expect(formatTime("13:15")).toBe("1:15 PM");
  });

  it("returns a YYYY-MM-DD date", () => {
    expect(todayInKolkata()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
