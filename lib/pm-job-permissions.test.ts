import { describe, expect, it } from "vitest";
import { canEditPmJob, resolveSiteRecordForParticipant, type PmJobRecord, type SiteRecord } from "./pm-data";

const baseSite: SiteRecord = {
  id: "S-1",
  site: "Site A",
  customer: "Site A",
  contact: "",
  phone: "",
  province: "Bangkok",
  region: "Central",
  owner: "Owner One",
  contract: "C1",
  contractDetails: {},
  address: "",
  department: "",
  email: "",
  jobId: "PM-owner",
  jobParticipant: "Owner One",
  status: "pending",
  pmCycle: "ครึ่งปี",
  visitDate: "2025-12-15",
  visitTime: "09:00"
};

describe("canEditPmJob", () => {
  it("allows only the site owner to edit", () => {
    expect(canEditPmJob("Owner One", "Owner One")).toBe(true);
    expect(canEditPmJob("Owner One", "Follower Two")).toBe(false);
  });
});

describe("resolveSiteRecordForParticipant", () => {
  it("maps the follower to their own PM job row", () => {
    const pmJobs: PmJobRecord[] = [
      {
        id: "PM-owner",
        siteId: "S-1",
        status: "inProgress",
        pmCycle: "ครึ่งปี",
        visitDate: "2025-12-15",
        visitTime: "09:00",
        owner: "Owner One"
      },
      {
        id: "PM-follower",
        siteId: "S-1",
        status: "inProgress",
        pmCycle: "ครึ่งปี",
        visitDate: "2025-12-15",
        visitTime: "09:00",
        owner: "Follower Two",
        workDetails: { savedAt: "2025-12-15T10:00:00.000Z" }
      }
    ];

    const resolved = resolveSiteRecordForParticipant(baseSite, pmJobs, "Follower Two");

    expect(resolved.jobId).toBe("PM-follower");
    expect(resolved.workDetails?.savedAt).toBe("2025-12-15T10:00:00.000Z");
  });
});