import { getNextPmOrderNos, getPmOrderNoFromWorkDetails } from "@/lib/pm-order-no";
import { normalizeOwnerName } from "@/lib/pm-data";
import type { createAdminClient } from "@/lib/supabase/admin";
import type { Database, Json } from "@/lib/supabase/database.types";

type PmJobInsert = Database["public"]["Tables"]["pm_jobs"]["Insert"];
type AdminClient = ReturnType<typeof createAdminClient>;

const expenseKeys = new Set(["carRental", "fuel", "general", "lodging", "other", "toll"]);

export function uniqueParticipantNames(names: string[]) {
  const seenNames = new Set<string>();

  return names.filter((name) => {
    const normalizedName = normalizeOwnerName(name);

    if (!normalizedName || seenNames.has(normalizedName)) {
      return false;
    }

    seenNames.add(normalizedName);
    return true;
  });
}

export function getMonthDateRange(dateValue: string) {
  const [yearText, monthText] = dateValue.split("-");
  const year = Number(yearText);
  const month = Number(monthText);

  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return null;
  }

  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;

  return {
    start: `${year}-${String(month).padStart(2, "0")}-01`,
    end: `${nextYear}-${String(nextMonth).padStart(2, "0")}-01`
  };
}

export function parseDateValue(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    return null;
  }

  return date;
}

export function getDateRangeValues(startValue: string, endValue: string) {
  const startDate = parseDateValue(startValue);
  const endDate = parseDateValue(endValue);

  if (!startDate || !endDate || endDate < startDate || startValue.slice(0, 7) !== endValue.slice(0, 7)) {
    return null;
  }

  const values: string[] = [];
  const cursor = new Date(startDate);

  while (cursor <= endDate) {
    if (values.length >= 31) {
      return null;
    }

    values.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return values;
}

export function readExpenseDetails(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  return Object.entries(value as Record<string, unknown>).reduce<Record<string, string>>((details, [key, item]) => {
    if (expenseKeys.has(key) && typeof item === "string" && item.trim()) {
      details[key] = item.trim();
    }

    return details;
  }, {});
}

export function requestTouchesDate(
  request: { visitDate: string; visitEndDate: string },
  date: string
) {
  const endDate = request.visitEndDate || request.visitDate;
  return request.visitDate <= date && date <= endDate;
}

async function getExistingPmOrderNos(supabase: AdminClient) {
  const { data, error } = await supabase
    .from("pm_jobs")
    .select("id, work_details");

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).flatMap((job) => getPmOrderNoFromWorkDetails(job.work_details));
}

function getNextJobOrderNos(existingOrderNos: string[], visitDates: string[]) {
  const assignedOrderNos: string[] = [];

  visitDates.forEach((visitDate) => {
    const nextOrderNos = getNextPmOrderNos([...existingOrderNos, ...assignedOrderNos], 1, visitDate);
    assignedOrderNos.push(nextOrderNos[0]);
  });

  return assignedOrderNos;
}

function buildWorkDetails(pmOrderNo: string, expenses: Record<string, string>): Json {
  const details: Record<string, unknown> = { pmOrderNo };

  if (Object.keys(expenses).length > 0) {
    details.expenses = expenses;
  }

  return details as Json;
}

export async function siteHasPmJobInMonth(
  supabase: AdminClient,
  siteId: string,
  visitDate: string
) {
  const monthRange = getMonthDateRange(visitDate);

  if (!monthRange) {
    return false;
  }

  const { data: existingJob, error: existingJobError } = await supabase
    .from("pm_jobs")
    .select("id")
    .eq("site_id", siteId)
    .gte("visit_date", monthRange.start)
    .lt("visit_date", monthRange.end)
    .limit(1)
    .maybeSingle();

  if (existingJobError) {
    throw new Error(existingJobError.message);
  }

  return Boolean(existingJob);
}

export async function siteHasPendingScheduleRequestInMonth(
  supabase: AdminClient,
  siteId: string,
  visitDate: string
) {
  const monthRange = getMonthDateRange(visitDate);

  if (!monthRange) {
    return false;
  }

  const { data, error } = await supabase
    .from("pm_schedule_requests")
    .select("id")
    .eq("site_id", siteId)
    .eq("status", "pending")
    .gte("visit_date", monthRange.start)
    .lt("visit_date", monthRange.end)
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return Boolean(data);
}

export type CreatePmPlanInput = {
  siteId: string;
  visitDate: string;
  visitEndDate: string;
  visitTime: string;
  pmCycle?: string;
  participants: string[];
  expenses?: Record<string, string>;
};

export async function createPmJobsForPlan(supabase: AdminClient, input: CreatePmPlanInput) {
  const visitDates = getDateRangeValues(input.visitDate, input.visitEndDate);

  if (!visitDates) {
    throw new Error("Invalid date range.");
  }

  const participants = uniqueParticipantNames(input.participants);

  if (participants.length === 0) {
    throw new Error("Please assign at least one participant.");
  }

  const pmCycle = input.pmCycle?.trim() || "semi annual";
  const expenses = input.expenses ?? {};
  const existingOrderNos = await getExistingPmOrderNos(supabase);
  const pmOrderNos = getNextJobOrderNos(existingOrderNos, visitDates);
  const rows: PmJobInsert[] = visitDates.flatMap((date, dateIndex) => participants.map((owner) => ({
    id: `PM-${crypto.randomUUID()}`,
    site_id: input.siteId,
    status: "pending",
    pm_cycle: pmCycle,
    visit_date: date,
    visit_time: input.visitTime,
    owner,
    work_details: buildWorkDetails(pmOrderNos[dateIndex], expenses)
  })));

  const { error } = await supabase.from("pm_jobs").insert(rows);

  if (error) {
    throw new Error(error.message);
  }

  return rows.length;
}

export function buildPlanParticipantsForSiteOwner(siteOwner: string, schedulerName: string, followers: string[]) {
  return uniqueParticipantNames([siteOwner, schedulerName, ...followers]);
}