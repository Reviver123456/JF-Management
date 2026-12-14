import { getVisitCountForPmCycle, type SiteContractItem } from "./pm-data";
import type { SiteContactEntry } from "./site-contacts";

export type SiteFormValidationFailure = {
  ok: false;
  tab: "customer" | "contract";
  fieldLabelKey: string;
  contactIndex?: number;
  contractIndex?: number;
};

export type SiteFormValidationResult =
  | { ok: true }
  | SiteFormValidationFailure;

function isBlank(value: string | null | undefined) {
  return !value?.trim();
}

function fail(
  tab: SiteFormValidationFailure["tab"],
  fieldLabelKey: string,
  extras?: Pick<SiteFormValidationFailure, "contactIndex" | "contractIndex">
): SiteFormValidationFailure {
  return { ok: false, tab, fieldLabelKey, ...extras };
}

export function validateSiteForm(input: {
  siteName: string;
  province: string;
  region: string;
  owner: string;
  siteLocation: { latitude: string; longitude: string };
  contacts: SiteContactEntry[];
  contracts: SiteContractItem[];
}): SiteFormValidationResult {
  if (isBlank(input.siteName)) {
    return fail("customer", "fields.siteName");
  }

  if (input.contacts.length === 0) {
    return fail("customer", "fields.contactName");
  }

  for (let contactIndex = 0; contactIndex < input.contacts.length; contactIndex += 1) {
    const contact = input.contacts[contactIndex];

    if (isBlank(contact.name)) {
      return fail("customer", "fields.contactName", { contactIndex });
    }

    if (isBlank(contact.department)) {
      return fail("customer", "fields.department", { contactIndex });
    }

    if (isBlank(contact.phone)) {
      return fail("customer", "fields.phone", { contactIndex });
    }

    if (isBlank(contact.email)) {
      return fail("customer", "fields.email", { contactIndex });
    }
  }

  if (isBlank(input.province)) {
    return fail("customer", "common.province");
  }

  if (isBlank(input.region)) {
    return fail("customer", "fields.regionArea");
  }

  if (isBlank(input.owner)) {
    return fail("customer", "fields.siteOwner");
  }

  if (isBlank(input.siteLocation.latitude) || isBlank(input.siteLocation.longitude)) {
    return fail("customer", "sites.googleMapsShareLink");
  }

  for (let contractIndex = 0; contractIndex < input.contracts.length; contractIndex += 1) {
    const contract = input.contracts[contractIndex];

    if (isBlank(contract.contractNumber)) {
      return fail("contract", "fields.contractNumber", { contractIndex });
    }

    if (isBlank(contract.projectName)) {
      return fail("contract", "fields.projectName", { contractIndex });
    }

    if (isBlank(contract.contractStartDate)) {
      return fail("contract", "fields.contractStartDate", { contractIndex });
    }

    if (isBlank(contract.contractEndDate)) {
      return fail("contract", "fields.contractEndDate", { contractIndex });
    }

    if (isBlank(contract.operatingSystem)) {
      return fail("contract", "fields.operatingSystem", { contractIndex });
    }

    const visitLimit = getVisitCountForPmCycle(contract.pmCycle ?? "ครึ่งปี");
    const visitMonths = Array.isArray(contract.visitMonths) ? contract.visitMonths : [];

    if (visitLimit > 0 && visitMonths.length !== visitLimit) {
      return fail("contract", "sites.visitMonths", { contractIndex });
    }
  }

  return { ok: true };
}