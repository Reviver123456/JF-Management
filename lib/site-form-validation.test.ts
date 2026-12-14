import { describe, expect, it } from "vitest";
import { validateSiteForm } from "./site-form-validation";
import type { SiteContactEntry } from "./site-contacts";

const validContact: SiteContactEntry = {
  name: "Alice",
  department: "IT",
  phone: "0800000000",
  email: "alice@example.com"
};

const validContract = {
  contractNumber: "C-001",
  projectName: "Project",
  pmCycle: "ครึ่งปี",
  visitCount: "2",
  visitMonths: ["01", "07"],
  contractStartDate: "2025-01-01",
  contractEndDate: "2025-12-31",
  operatingSystem: "Windows"
};

function baseInput() {
  return {
    siteName: "Site A",
    province: "กรุงเทพมหานคร",
    region: "กทม.",
    owner: "Owner",
    siteLocation: { latitude: "13.756331", longitude: "100.501762" },
    contacts: [validContact],
    contracts: [validContract]
  };
}

describe("validateSiteForm", () => {
  it("accepts complete customer and contract data", () => {
    expect(validateSiteForm(baseInput())).toEqual({ ok: true });
  });

  it("requires Google Maps coordinates on customer tab", () => {
    const result = validateSiteForm({
      ...baseInput(),
      siteLocation: { latitude: "", longitude: "" }
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.tab).toBe("customer");
      expect(result.fieldLabelKey).toBe("sites.googleMapsShareLink");
    }
  });

  it("requires visit months to match PM cycle for each contract", () => {
    const result = validateSiteForm({
      ...baseInput(),
      contracts: [{ ...validContract, visitMonths: ["01"] }]
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.tab).toBe("contract");
      expect(result.contractIndex).toBe(0);
    }
  });

  it("does not require contract note or attachment fields", () => {
    expect(validateSiteForm({
      ...baseInput(),
      contracts: [{ ...validContract, contractNote: "" }]
    })).toEqual({ ok: true });
  });
});