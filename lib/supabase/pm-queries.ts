import { buildPmAppData, formatVisitTime, normalizeOwnerName, type PmJobRecord, type PmWorkDetails, type SiteCatalogRecord, type SiteContractDetails, type SiteRecord } from "@/lib/pm-data";
import { toPmScheduleRequestRecord } from "@/lib/pm-schedule-request";
import { createClient } from "@/lib/supabase/server";
import type { Database, Json } from "@/lib/supabase/database.types";

type SiteRow = Database["public"]["Tables"]["sites"]["Row"];
type PmJobRow = Database["public"]["Tables"]["pm_jobs"]["Row"];
type PmJobWithSiteRow = PmJobRow & { sites: SiteRow | null };
type WorkResult = NonNullable<PmJobRecord["result"]>;

function toWorkDetails(value: Json | undefined): PmWorkDetails | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }

  const details = value as PmWorkDetails;

  return {
    ...details,
    startTime: details.startTime ? formatVisitTime(details.startTime) : details.startTime,
    endTime: details.endTime ? formatVisitTime(details.endTime) : details.endTime
  };
}

function toContractDetails(value: Json | undefined): SiteContractDetails | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? value as SiteContractDetails : undefined;
}

function toWorkResult(value: string | null): PmJobRecord["result"] {
  return value === "ปกติ" || value === "ผิดปกติ" ? value as WorkResult : undefined;
}

function toSiteCatalogRecord(row: SiteRow): SiteCatalogRecord {
  return {
    id: row.id,
    site: row.site,
    customer: row.customer,
    contact: row.contact,
    phone: row.phone,
    province: row.province,
    region: row.region,
    owner: row.owner,
    contract: row.contract,
    contractDetails: toContractDetails(row.contract_details),
    address: row.address,
    department: row.department,
    email: row.email
  };
}

function toPmJobRecord(row: PmJobRow): PmJobRecord {
  return {
    id: row.id,
    siteId: row.site_id,
    status: row.status,
    pmCycle: row.pm_cycle,
    visitDate: row.visit_date,
    visitTime: formatVisitTime(row.visit_time),
    owner: row.owner,
    startTime: formatVisitTime(row.start_time) || undefined,
    endTime: formatVisitTime(row.end_time) || undefined,
    workDetails: toWorkDetails(row.work_details),
    result: toWorkResult(row.result)
  };
}

function toSiteRecord(row: PmJobWithSiteRow): SiteRecord | null {
  if (!row.sites) {
    return null;
  }

  const site = toSiteCatalogRecord(row.sites);

  return {
    ...site,
    jobId: row.id,
    jobParticipant: row.owner,
    status: row.status,
    pmCycle: row.pm_cycle,
    visitDate: row.visit_date,
    visitTime: formatVisitTime(row.visit_time),
    owner: site.owner,
    startTime: formatVisitTime(row.start_time) || undefined,
    endTime: formatVisitTime(row.end_time) || undefined,
    workDetails: toWorkDetails(row.work_details),
    result: toWorkResult(row.result)
  };
}

function uniqueSiteRecords(sites: SiteRecord[]) {
  const groupedSites = new Map<string, SiteRecord[]>();

  sites.forEach((site) => {
    const key = `${site.id}:${site.visitDate}:${site.visitTime}`;
    const currentSites = groupedSites.get(key) ?? [];
    currentSites.push(site);
    groupedSites.set(key, currentSites);
  });

  return Array.from(groupedSites.values()).map((entries) => {
    const preferredSiteOwnerRow = entries.find((entry) => (
      normalizeOwnerName(entry.jobParticipant) === normalizeOwnerName(entry.owner)
    ));

    return preferredSiteOwnerRow ?? entries[0];
  });
}

async function createDataClient() {
  return createClient();
}

export async function listSitesFromDb() {
  const supabase = await createDataClient();
  const { data, error } = await supabase.from("sites").select("*").order("site");

  if (error) {
    throw new Error(`Supabase sites query failed: ${error.message}`);
  }

  return data.map(toSiteCatalogRecord);
}

export async function listPmJobsFromDb() {
  const supabase = await createDataClient();
  const { data, error } = await supabase.from("pm_jobs").select("*").order("visit_date", { ascending: false });

  if (error) {
    throw new Error(`Supabase pm_jobs query failed: ${error.message}`);
  }

  return data.map(toPmJobRecord);
}

export async function listScheduleRequestsFromDb() {
  const supabase = await createDataClient();
  const { data, error } = await supabase
    .from("pm_schedule_requests")
    .select("*")
    .order("visit_date", { ascending: false });

  if (error) {
    throw new Error(`Supabase pm_schedule_requests query failed: ${error.message}`);
  }

  return (data ?? []).map(toPmScheduleRequestRecord);
}

export async function listWorkSitesFromDb() {
  const supabase = await createDataClient();
  const { data, error } = await supabase
    .from("pm_jobs")
    .select("*, sites(*)")
    .order("visit_date", { ascending: false })
    .order("visit_time");

  if (error) {
    throw new Error(`Supabase work sites query failed: ${error.message}`);
  }

  return uniqueSiteRecords((data as PmJobWithSiteRow[]).map(toSiteRecord).filter((site): site is SiteRecord => site !== null));
}

export async function getWorkSitesByDateFromDb(date: string) {
  const supabase = await createDataClient();
  const { data, error } = await supabase
    .from("pm_jobs")
    .select("*, sites(*)")
    .eq("visit_date", date)
    .order("visit_time");

  if (error) {
    throw new Error(`Supabase work sites query failed: ${error.message}`);
  }

  return uniqueSiteRecords((data as PmJobWithSiteRow[]).map(toSiteRecord).filter((site): site is SiteRecord => site !== null));
}

export async function getWorkSiteBySiteIdFromDb(siteId: string) {
  const supabase = await createDataClient();
  const { data, error } = await supabase
    .from("pm_jobs")
    .select("*, sites(*)")
    .eq("site_id", siteId)
    .order("visit_date", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(`Supabase work site query failed: ${error.message}`);
  }

  return data ? toSiteRecord(data as PmJobWithSiteRow) : null;
}

export async function getPmAppDataFromDb() {
  const [siteCatalog, pmJobs, scheduleRequests, sites] = await Promise.all([
    listSitesFromDb(),
    listPmJobsFromDb(),
    listScheduleRequestsFromDb(),
    listWorkSitesFromDb()
  ]);

  return buildPmAppData({ siteCatalog, pmJobs, scheduleRequests, sites });
}
