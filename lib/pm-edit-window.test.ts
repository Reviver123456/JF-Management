import { describe, expect, it } from "vitest";
import { daysBetweenYmd, isPmWorkWithinEditWindow } from "./pm-data";

describe("pm edit window", () => {
  it("counts inclusive days between YMD dates", () => {
    expect(daysBetweenYmd("2026-06-14", "2026-06-14")).toBe(0);
    expect(daysBetweenYmd("2026-06-14", "2026-06-21")).toBe(7);
    expect(daysBetweenYmd("2026-06-14", "2026-06-22")).toBe(8);
  });

  it("allows edits within 7 days after visit date", () => {
    expect(isPmWorkWithinEditWindow("2026-06-14", "2026-06-21")).toBe(true);
    expect(isPmWorkWithinEditWindow("2026-06-14", "2026-06-22")).toBe(false);
  });

  it("allows future visit dates", () => {
    expect(isPmWorkWithinEditWindow("2026-12-20", "2026-06-14")).toBe(true);
  });
});