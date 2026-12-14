import type { SiteCatalogRecord, SiteContactEntry, SiteContractDetails } from "@/lib/pm-data";

export type { SiteContactEntry } from "@/lib/pm-data";

export function emptySiteContactEntry(): SiteContactEntry {
  return {
    name: "",
    department: "",
    phone: "",
    email: ""
  };
}

function normalizeEntry(entry: Partial<SiteContactEntry> | undefined): SiteContactEntry {
  return {
    name: typeof entry?.name === "string" ? entry.name : "",
    department: typeof entry?.department === "string" ? entry.department : "",
    phone: typeof entry?.phone === "string" ? entry.phone : "",
    email: typeof entry?.email === "string" ? entry.email : ""
  };
}

function readStoredContacts(contractDetails: SiteContractDetails | undefined) {
  const stored = contractDetails?.siteContacts;

  if (!Array.isArray(stored)) {
    return null;
  }

  return stored.map((entry) => normalizeEntry(entry as Partial<SiteContactEntry>));
}

export function readSiteContacts(
  site: Pick<SiteCatalogRecord, "contact" | "department" | "email" | "phone" | "contractDetails">
): SiteContactEntry[] {
  const fromDetails = readStoredContacts(site.contractDetails);

  if (fromDetails && fromDetails.length > 0) {
    return fromDetails;
  }

  const legacy = normalizeEntry({
    name: site.contact,
    department: site.department,
    phone: site.phone,
    email: site.email
  });

  if (legacy.name || legacy.department || legacy.phone || legacy.email) {
    return [legacy];
  }

  return [emptySiteContactEntry()];
}

export function syncLegacyContactColumns(contacts: SiteContactEntry[]) {
  const primary = normalizeEntry(contacts[0]);

  return {
    contact: primary.name.trim(),
    department: primary.department.trim(),
    email: primary.email.trim(),
    phone: primary.phone.trim()
  };
}

export function normalizeSiteContactList(contacts: SiteContactEntry[]) {
  const normalized = contacts.map((entry) => ({
    name: entry.name.trim(),
    department: entry.department.trim(),
    phone: entry.phone.trim(),
    email: entry.email.trim()
  }));

  return normalized.length > 0 ? normalized : [emptySiteContactEntry()];
}