import { describe, expect, it } from "vitest";
import {
  buildPlanParticipantsForSiteOwner,
  getDateRangeValues,
  requestTouchesDate,
  uniqueParticipantNames
} from "./pm-job-plan";

describe("pm-job-plan", () => {
  it("builds participants for approved cross-owner schedule", () => {
    expect(buildPlanParticipantsForSiteOwner("Site Owner", "Requester", ["Follower A"])).toEqual([
      "Site Owner",
      "Requester",
      "Follower A"
    ]);
  });

  it("deduplicates scheduler when already site owner", () => {
    expect(buildPlanParticipantsForSiteOwner("Same Person", "Same Person", [])).toEqual(["Same Person"]);
  });

  it("checks request date range", () => {
    const request = { visitDate: "2026-06-14", visitEndDate: "2026-06-15" };
    expect(requestTouchesDate(request, "2026-06-13")).toBe(false);
    expect(requestTouchesDate(request, "2026-06-14")).toBe(true);
    expect(requestTouchesDate(request, "2026-06-15")).toBe(true);
  });

  it("validates date range in same month", () => {
    expect(getDateRangeValues("2026-06-14", "2026-06-15")).toEqual(["2026-06-14", "2026-06-15"]);
    expect(getDateRangeValues("2026-06-14", "2026-07-01")).toBeNull();
    expect(uniqueParticipantNames([" Alice ", "alice", "Bob"])).toEqual([" Alice ", "Bob"]);
  });
});