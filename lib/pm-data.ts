import type { PmScheduleRequestRecord } from "@/lib/pm-schedule-request";

export type WorkStatus = "completed" | "inProgress" | "pending" | "abnormal";

type StatusClassName = "success" | "info" | "warning" | "danger";
export type CheckResult = "ok" | "bad";
export type FinalStatus = "normal" | "abnormal";

export const OPERATING_SYSTEM_OPTIONS = ["VM Ware ESXI", "Proxmox", "Hyper V"] as const;

export type OperatingSystem = (typeof OPERATING_SYSTEM_OPTIONS)[number];

export type PmScoreBreakdown = {
  operatingSystem: number;
  categories: Record<string, number>;
  total: number;
};

export type SiteContactEntry = {
  name: string;
  department: string;
  phone: string;
  email: string;
};

export type SiteLocation = {
  latitude: string;
  longitude: string;
};

export type SiteContractDetails = {
  siteContacts?: SiteContactEntry[];
  siteLocation?: SiteLocation;
  contractEndDate?: string;
  contractEndMonth?: string;
  contractNote?: string;
  contractStartDate?: string;
  contractStartMonth?: string;
  contractCount?: string;
  contractNumber?: string;
  contracts?: SiteContractItem[];
  operatingSystem?: string;
  projectName?: string;
  pmCycle?: string;
  visitCount?: string;
  visitMonths?: string[];
  checklistConfig?: unknown;
  pmScore?: number;
  pmScoreBreakdown?: PmScoreBreakdown;
};

export type SiteContractItem = {
  checklistConfig?: unknown;
  pmScore?: number;
  pmScoreBreakdown?: PmScoreBreakdown;
  contractEndDate?: string;
  contractNote?: string;
  contractNumber?: string;
  contractStartDate?: string;
  operatingSystem?: string;
  pmCycle?: string;
  projectName?: string;
  visitCount?: string;
  visitMonths?: string[];
};

export type SavedSparePart = {
  id: number;
  name: string;
  quantity: string;
  note: string;
};

export type SavedChecklistField = {
  label: string;
  placeholder?: string;
  value?: string;
};

export type SavedChecklistBlock =
  | { type: "fields"; title: string; fields: SavedChecklistField[]; columns?: "two" | "three" | "four" }
  | { type: "checks"; title: string; items: string[] }
  | { type: "radios"; label: string; items: string[] }
  | { type: "diagTable"; title: string };

export type SavedChecklistSet = {
  title: string;
  blocks: SavedChecklistBlock[];
};

export type SavedChecklistGroup = {
  key: string;
  title: string;
  sets: SavedChecklistSet[];
};

export type PmExpenseDetails = {
  carRental?: string;
  fuel?: string;
  general?: string;
  lodging?: string;
  other?: string;
  toll?: string;
};

export type PmStoredPhoto = {
  id: string;
  name: string;
  dataUrl?: string;
  storagePath?: string;
  hotStoredAt?: string;
};

export type PmContractChecklistData = {
  checkNotes?: Record<string, string>;
  checkResults?: Record<string, CheckResult>;
  checklistSnapshot?: SavedChecklistGroup[];
  fieldValues?: Record<string, string>;
  radioValues?: Record<string, string>;
};

export type PmWorkDetails = {
  checkNotes?: Record<string, string>;
  checkResults?: Record<string, CheckResult>;
  checklistByContract?: Record<string, PmContractChecklistData>;
  checklistSnapshot?: SavedChecklistGroup[];
  contractIndex?: number;
  draftStatus?: "draft" | "submitted";
  expenses?: PmExpenseDetails;
  fieldValues?: Record<string, string>;
  finalStatus?: FinalStatus | null;
  inspector?: string;
  pmOrderNo?: string;
  photoNotes?: Record<string, string>;
  photos?: Record<string, Array<PmStoredPhoto | string>>;
  radioValues?: Record<string, string>;
  savedAt?: string;
  signerName?: string;
  inspectorSignature?: string;
  customerSignature?: string;
  spareParts?: SavedSparePart[];
  startTime?: string;
  endTime?: string;
  summaryNote?: string;
};

export function emptyPmContractChecklistData(): Required<{
  checkNotes: Record<string, string>;
  checkResults: Record<string, CheckResult>;
  checklistSnapshot: SavedChecklistGroup[];
  fieldValues: Record<string, string>;
  radioValues: Record<string, string>;
}> {
  return {
    checkNotes: {},
    checkResults: {},
    checklistSnapshot: [],
    fieldValues: {},
    radioValues: {}
  };
}

export function getPmContractChecklistData(
  details: PmWorkDetails | undefined | null,
  contractIndex: number
): Required<{
  checkNotes: Record<string, string>;
  checkResults: Record<string, CheckResult>;
  checklistSnapshot: SavedChecklistGroup[];
  fieldValues: Record<string, string>;
  radioValues: Record<string, string>;
}> {
  const stored = details?.checklistByContract?.[String(contractIndex)];

  if (stored) {
    return {
      checkNotes: { ...(stored.checkNotes ?? {}) },
      checkResults: { ...(stored.checkResults ?? {}) },
      checklistSnapshot: [...(stored.checklistSnapshot ?? [])],
      fieldValues: { ...(stored.fieldValues ?? {}) },
      radioValues: { ...(stored.radioValues ?? {}) }
    };
  }

  const legacyIndex = details?.contractIndex ?? 0;

  if (contractIndex !== legacyIndex) {
    return emptyPmContractChecklistData();
  }

  return {
    checkNotes: { ...(details?.checkNotes ?? {}) },
    checkResults: { ...(details?.checkResults ?? {}) },
    checklistSnapshot: [...(details?.checklistSnapshot ?? [])],
    fieldValues: { ...(details?.fieldValues ?? {}) },
    radioValues: { ...(details?.radioValues ?? {}) }
  };
}

export function mergeWorkDetailsForContract(
  details: PmWorkDetails | undefined,
  contractIndex: number
): PmWorkDetails | undefined {
  if (!details) {
    return details;
  }

  const contractData = getPmContractChecklistData(details, contractIndex);

  return {
    ...details,
    contractIndex,
    checkNotes: contractData.checkNotes,
    checkResults: contractData.checkResults,
    checklistSnapshot: contractData.checklistSnapshot,
    fieldValues: contractData.fieldValues,
    radioValues: contractData.radioValues
  };
}

export type SiteCatalogRecord = {
  id: string;
  site: string;
  customer: string;
  contact: string;
  phone: string;
  province: string;
  region: string;
  owner: string;
  contract: string;
  contractDetails?: SiteContractDetails;
  address: string;
  department: string;
  email: string;
};

export type PmJobRecord = {
  id: string;
  siteId: string;
  status: WorkStatus;
  pmCycle: string;
  visitDate: string;
  visitTime: string;
  owner: string;
  startTime?: string;
  endTime?: string;
  workDetails?: PmWorkDetails;
  result?: "ปกติ" | "ผิดปกติ";
};

export type SiteRecord = SiteCatalogRecord & {
  jobId: string;
  jobParticipant?: string;
  status: WorkStatus;
  pmCycle: string;
  visitDate: string;
  visitTime: string;
  owner: string;
  startTime?: string;
  endTime?: string;
  workDetails?: PmWorkDetails;
  result?: "ปกติ" | "ผิดปกติ";
};

export type ReportRow = {
  id: string;
  jobId: string;
  siteId: string;
  site: string;
  customer: string;
  date: string;
  inspector: string;
  province: string;
  startTime: string;
  endTime: string;
  workDetails?: PmWorkDetails;
  result: "ปกติ" | "ผิดปกติ";
};

export type Metric = {
  id: "sites" | "monthly" | "done" | "backlog";
  value: string;
  trend: string;
  color: "blue" | "purple" | "green" | "orange";
};

export type ScheduleDay = {
  day: number;
  jobs: string[];
};

export type PmAppData = {
  siteCatalog: SiteCatalogRecord[];
  pmJobs: PmJobRecord[];
  scheduleRequests: PmScheduleRequestRecord[];
  sites: SiteRecord[];
  metrics: Metric[];
  scheduleDays: ScheduleDay[];
  reportRows: ReportRow[];
  provinces: string[];
  owners: string[];
  regions: string[];
};

export const emptyPmAppData: PmAppData = {
  siteCatalog: [],
  pmJobs: [],
  scheduleRequests: [],
  sites: [],
  metrics: [
    { id: "sites", value: "0", trend: "+0", color: "blue" },
    { id: "monthly", value: "0", trend: "+0", color: "purple" },
    { id: "done", value: "0", trend: "+0", color: "green" },
    { id: "backlog", value: "0", trend: "", color: "orange" }
  ],
  scheduleDays: [],
  reportRows: [],
  provinces: [],
  owners: [],
  regions: []
};

export const statusMeta: Record<WorkStatus, { className: StatusClassName }> = {
  completed: { className: "success" },
  inProgress: { className: "info" },
  pending: { className: "warning" },
  abnormal: { className: "danger" }
};

export function getDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export const PM_WORK_EDIT_WINDOW_DAYS = 7;

function parseYmdUtc(value: string) {
  const [year, month, day] = value.split("-").map((part) => Number.parseInt(part, 10));

  if (!year || !month || !day) {
    return null;
  }

  return Date.UTC(year, month - 1, day);
}

export function daysBetweenYmd(startDate: string, endDate: string) {
  const start = parseYmdUtc(startDate);
  const end = parseYmdUtc(endDate);

  if (start === null || end === null) {
    return Number.POSITIVE_INFINITY;
  }

  return Math.floor((end - start) / 86_400_000);
}

export function isPmWorkWithinEditWindow(visitDate: string, today = getDateString()) {
  const normalizedVisitDate = visitDate.trim();

  if (!normalizedVisitDate) {
    return false;
  }

  const daysSinceVisit = daysBetweenYmd(normalizedVisitDate, today);
  return daysSinceVisit <= PM_WORK_EDIT_WINDOW_DAYS;
}

export function formatVisitTime(time: string | null | undefined) {
  const value = (time ?? "").trim();

  if (!value) {
    return "";
  }

  const match = value.match(/^(\d{1,2}):(\d{2})(?::\d{2})?/);

  if (match) {
    return `${match[1].padStart(2, "0")}:${match[2]}`;
  }

  return value;
}

export function getWorkSitesByDate(sites: SiteRecord[], date: string) {
  return sites.filter((site) => site.visitDate === date);
}

export function getWorkSiteBySiteId(sites: SiteRecord[], siteId: string) {
  return sites.find((site) => site.id === siteId) ?? null;
}

export function getWorkSiteByJobId(sites: SiteRecord[], jobId: string) {
  return sites.find((site) => site.jobId === jobId) ?? null;
}

export function getVisitCountForPmCycle(pmCycle: string | null | undefined) {
  const normalizedCycle = (pmCycle ?? "").trim().toLowerCase().replace(/\s+/g, "");

  if (!normalizedCycle) {
    return 0;
  }

  if (normalizedCycle.includes("รายเดือน") || normalizedCycle.includes("monthly")) {
    return 12;
  }

  if (normalizedCycle.includes("ราย3") || normalizedCycle.includes("ไตรมาส") || normalizedCycle.includes("quarter")) {
    return 4;
  }

  if (normalizedCycle.includes("ราย4")) {
    return 3;
  }

  if (normalizedCycle.includes("ครึ่ง") || normalizedCycle.includes("semi")) {
    return 2;
  }

  if (normalizedCycle.includes("รายปี") || normalizedCycle.includes("annual") || normalizedCycle.includes("year")) {
    return 1;
  }

  return 0;
}

export function getContractVisitTotal(contractDetails: SiteContractDetails | undefined, fallbackPmCycle?: string) {
  const savedVisitCount = Number(contractDetails?.visitCount ?? "0");

  if (Number.isFinite(savedVisitCount) && savedVisitCount > 0) {
    return savedVisitCount;
  }

  return getVisitCountForPmCycle(contractDetails?.pmCycle ?? fallbackPmCycle);
}

export const contractCountOptions = [1, 2, 3, 4, 5, 6] as const;

export function getContractCount(contractDetails: SiteContractDetails | undefined) {
  const rawCount = Number(contractDetails?.contractCount ?? contractDetails?.contracts?.length ?? 1);

  if (!Number.isFinite(rawCount)) {
    return 1;
  }

  return Math.min(6, Math.max(1, Math.trunc(rawCount)));
}

export function getSiteContractItems(site: Pick<SiteCatalogRecord, "contract" | "contractDetails"> | null | undefined) {
  const details = site?.contractDetails;
  const count = getContractCount(details);
  const savedContracts = Array.isArray(details?.contracts) ? details.contracts : [];
  const legacyContract: SiteContractItem = {
    checklistConfig: details?.checklistConfig,
    contractEndDate: details?.contractEndDate,
    contractNote: details?.contractNote,
    contractNumber: details?.contractNumber ?? site?.contract,
    contractStartDate: details?.contractStartDate,
    operatingSystem: details?.operatingSystem,
    pmCycle: details?.pmCycle,
    pmScore: details?.pmScore,
    pmScoreBreakdown: details?.pmScoreBreakdown,
    projectName: details?.projectName,
    visitCount: details?.visitCount,
    visitMonths: details?.visitMonths
  };

  return Array.from({ length: count }, (_, index) => ({
    ...(index === 0 ? legacyContract : {}),
    ...(savedContracts[index] ?? {})
  }));
}

export function getSiteContractAt(site: Pick<SiteCatalogRecord, "contract" | "contractDetails"> | null | undefined, index: number) {
  const contracts = getSiteContractItems(site);
  return contracts[Math.min(Math.max(index, 0), contracts.length - 1)] ?? contracts[0] ?? {};
}

export function getSiteContractLabel(contract: SiteContractItem | undefined, index: number) {
  const contractNumber = contract?.contractNumber?.trim();
  return contractNumber ? `สัญญา ${index + 1} - ${contractNumber}` : `สัญญา ${index + 1}`;
}

export function getSiteProjectName(site: Pick<SiteCatalogRecord, "contract" | "contractDetails" | "site"> | null | undefined, index: number) {
  return getSiteContractAt(site, index).projectName?.trim() || site?.site || "";
}

export function getSiteContractVisitTotal(
  site: Pick<SiteCatalogRecord, "contract" | "contractDetails"> | null | undefined,
  contractIndex: number,
  fallbackPmCycle?: string
) {
  const contract = getSiteContractAt(site, contractIndex);
  const savedVisitCount = Number(contract.visitCount ?? "0");

  if (Number.isFinite(savedVisitCount) && savedVisitCount > 0) {
    return savedVisitCount;
  }

  return getVisitCountForPmCycle(contract.pmCycle ?? fallbackPmCycle);
}

export function normalizeOwnerName(owner: string | null | undefined) {
  return (owner ?? "").trim().toLowerCase();
}

export function filterSitesByOwner<T extends { owner: string }>(sites: T[], owner: string | null | undefined) {
  const normalizedOwner = normalizeOwnerName(owner);

  if (!normalizedOwner) {
    return [];
  }

  return sites.filter((site) => normalizeOwnerName(site.owner) === normalizedOwner);
}

export function filterPmJobsByParticipant(pmJobs: PmJobRecord[], siteCatalog: SiteCatalogRecord[], owner: string | null | undefined) {
  const normalizedOwner = normalizeOwnerName(owner);

  if (!normalizedOwner) {
    return [];
  }

  const ownedSiteIds = new Set(
    siteCatalog
      .filter((site) => normalizeOwnerName(site.owner) === normalizedOwner)
      .map((site) => site.id)
  );

  return pmJobs.filter((job) => ownedSiteIds.has(job.siteId) || normalizeOwnerName(job.owner) === normalizedOwner);
}

export function canEditPmJob(siteOwner: string, userName: string | null | undefined) {
  const normalizedUser = normalizeOwnerName(userName);

  if (!normalizedUser) {
    return false;
  }

  return normalizeOwnerName(siteOwner) === normalizedUser;
}

export function isPmJobFollower(siteOwner: string, userName: string | null | undefined, participantJobs: PmJobRecord[] = []) {
  const normalizedUser = normalizeOwnerName(userName);

  if (!normalizedUser || canEditPmJob(siteOwner, userName)) {
    return false;
  }

  return participantJobs.some((job) => normalizeOwnerName(job.owner) === normalizedUser);
}

export function resolveSiteRecordForParticipant(
  site: SiteRecord,
  pmJobs: PmJobRecord[],
  participantName: string | null | undefined
) {
  const normalizedParticipant = normalizeOwnerName(participantName);

  if (!normalizedParticipant) {
    return site;
  }

  const participantJob = pmJobs.find((job) => (
    job.siteId === site.id
    && job.visitDate === site.visitDate
    && job.visitTime === site.visitTime
    && normalizeOwnerName(job.owner) === normalizedParticipant
  ));

  if (!participantJob) {
    return site;
  }

  return {
    ...site,
    jobId: participantJob.id,
    jobParticipant: participantJob.owner,
    status: participantJob.status,
    pmCycle: participantJob.pmCycle,
    startTime: participantJob.startTime,
    endTime: participantJob.endTime,
    workDetails: participantJob.workDetails ?? site.workDetails,
    result: participantJob.result ?? site.result
  };
}

export function getPmJobKey(job: Pick<PmJobRecord, "siteId" | "visitDate" | "visitTime">) {
  return `${job.siteId}:${job.visitDate}:${job.visitTime}`;
}

export function getSiteRecordJobKey(site: Pick<SiteRecord, "id" | "visitDate" | "visitTime">) {
  return `${site.id}:${site.visitDate}:${site.visitTime}`;
}

export function getUniquePmJobs(pmJobs: PmJobRecord[]) {
  const jobsByKey = new Map<string, PmJobRecord>();

  pmJobs.forEach((job) => {
    const key = getPmJobKey(job);
    const currentJob = jobsByKey.get(key);

    if (!currentJob || getStatusWeight(job.status) > getStatusWeight(currentJob.status)) {
      jobsByKey.set(key, job);
    }
  });

  return Array.from(jobsByKey.values());
}

export function getVisitRoundForJob(
  pmJobs: PmJobRecord[],
  siteId: string,
  jobId: string,
  visitDate: string,
  visitTime: string
) {
  const uniqueJobs = getUniquePmJobs(pmJobs.filter((job) => job.siteId === siteId))
    .sort((first, second) => (
      first.visitDate.localeCompare(second.visitDate) ||
      first.visitTime.localeCompare(second.visitTime)
    ));
  const jobIndex = uniqueJobs.findIndex((job) => job.id === jobId);

  if (jobIndex >= 0) {
    return jobIndex + 1;
  }

  return uniqueJobs.findIndex((job) => job.visitDate === visitDate && job.visitTime === visitTime) + 1 || 1;
}

export function getScheduleDaysForSites(pmJobs: PmJobRecord[], siteCatalog: SiteCatalogRecord[]) {
  const siteById = new Map(siteCatalog.map((site) => [site.id, site]));
  const seenJobs = new Set<string>();

  return Array.from(
    pmJobs.reduce((days, job) => {
      const day = Number(job.visitDate.slice(-2));
      const site = siteById.get(job.siteId);
      const scheduleKey = `${job.visitDate}:${job.visitTime}:${job.siteId}`;

      if (site && !seenJobs.has(scheduleKey)) {
        seenJobs.add(scheduleKey);
        days.set(day, [...(days.get(day) ?? []), site.site]);
      }

      return days;
    }, new Map<number, string[]>())
  ).map(([day, jobs]) => ({ day, jobs }));
}

function getStatusWeight(status: WorkStatus) {
  switch (status) {
    case "abnormal":
      return 4;
    case "completed":
      return 3;
    case "inProgress":
      return 2;
    case "pending":
      return 1;
  }
}

function formatReportDate(date: string) {
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}

export function buildPmAppData({
  siteCatalog,
  pmJobs,
  scheduleRequests = [],
  sites
}: {
  siteCatalog: SiteCatalogRecord[];
  pmJobs: PmJobRecord[];
  scheduleRequests?: PmScheduleRequestRecord[];
  sites: SiteRecord[];
}): PmAppData {
  const uniquePmJobs = getUniquePmJobs(pmJobs);
  const currentMonth = getDateString().slice(0, 7);

  return {
    siteCatalog,
    pmJobs,
    scheduleRequests,
    sites,
    metrics: [
      { id: "sites", value: String(siteCatalog.length), trend: "+0", color: "blue" },
      { id: "monthly", value: String(uniquePmJobs.filter((job) => job.visitDate.startsWith(currentMonth)).length), trend: "+0", color: "purple" },
      { id: "done", value: String(uniquePmJobs.filter((job) => job.status === "completed").length), trend: "+0", color: "green" },
      { id: "backlog", value: String(uniquePmJobs.filter((job) => job.status === "pending" || job.status === "inProgress").length), trend: "", color: "orange" }
    ],
    scheduleDays: getScheduleDaysForSites(pmJobs, siteCatalog),
    reportRows: buildReportRows(pmJobs, siteCatalog),
    provinces: Array.from(new Set(siteCatalog.map((site) => site.province))),
    owners: Array.from(new Set(pmJobs.map((job) => job.owner))),
    regions: Array.from(new Set(siteCatalog.map((site) => site.region)))
  };
}

function hasSavedWorkDetails(details?: PmWorkDetails | null) {
  const hasContractChecklist = Object.values(details?.checklistByContract ?? {}).some(
    (entry) => (entry.checklistSnapshot?.length ?? 0) > 0
      || Object.keys(entry.fieldValues ?? {}).length > 0
      || Object.keys(entry.checkResults ?? {}).length > 0
  );

  return Boolean(
    details?.savedAt
    || details?.finalStatus
    || (details?.checklistSnapshot?.length ?? 0) > 0
    || hasContractChecklist
  );
}

function readReportStartTime(job: PmJobRecord) {
  return formatVisitTime(job.workDetails?.startTime ?? job.startTime ?? job.visitTime);
}

function readReportEndTime(job: PmJobRecord) {
  return formatVisitTime(job.workDetails?.endTime ?? job.endTime ?? "");
}

function buildReportRows(pmJobs: PmJobRecord[], siteCatalog: SiteCatalogRecord[]) {
  const siteById = new Map(siteCatalog.map((site) => [site.id, site]));
  const reportRows = new Map<string, ReportRow>();

  pmJobs
    .filter((job) => job.status === "completed" || job.status === "abnormal")
    .forEach((job) => {
      const site = siteById.get(job.siteId);

      if (!site) {
        return;
      }

      const key = getPmJobKey(job);
      const currentRow = reportRows.get(key);
      const result = job.result ?? (job.status === "abnormal" ? "ผิดปกติ" : "ปกติ");

      if (!currentRow) {
        reportRows.set(key, {
          id: job.id.replace("PM-", "R-"),
          jobId: job.id,
          siteId: site.id,
          site: site.site,
          customer: site.customer,
          date: formatReportDate(job.visitDate),
          inspector: job.owner,
          province: site.province,
          startTime: readReportStartTime(job),
          endTime: readReportEndTime(job),
          workDetails: job.workDetails,
          result
        });
        return;
      }

      if (!currentRow.inspector.split(", ").some((inspector) => normalizeOwnerName(inspector) === normalizeOwnerName(job.owner))) {
        currentRow.inspector = `${currentRow.inspector}, ${job.owner}`;
      }

      if (job.status === "abnormal") {
        currentRow.result = result;
      }

      if (hasSavedWorkDetails(job.workDetails)) {
        currentRow.startTime = readReportStartTime(job);
        currentRow.endTime = readReportEndTime(job);
        currentRow.workDetails = job.workDetails;
      } else {
        currentRow.startTime = currentRow.startTime || readReportStartTime(job);
        currentRow.endTime = currentRow.endTime || readReportEndTime(job);
        currentRow.workDetails = currentRow.workDetails ?? job.workDetails;
      }
    });

  return Array.from(reportRows.values()).sort((first, second) => second.date.localeCompare(first.date));
}
