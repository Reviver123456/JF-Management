import { describe, expect, it } from "vitest";
import { readSiteLocation, writeSiteLocationToContractDetails } from "@/lib/site-location";

describe("readSiteLocation", () => {
  it("reads coordinates from contract details", () => {
    expect(
      readSiteLocation({
        contractDetails: {
          siteLocation: { latitude: "14.1", longitude: "100.2" }
        }
      })
    ).toEqual({ latitude: "14.1", longitude: "100.2" });
  });
});

describe("writeSiteLocationToContractDetails", () => {
  it("persists normalized coordinates", () => {
    expect(
      writeSiteLocationToContractDetails({}, { latitude: " 14.5 ", longitude: "100.9 " }).siteLocation
    ).toEqual({ latitude: "14.5", longitude: "100.9" });
  });
});