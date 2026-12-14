import type { Database, Json } from "@/lib/supabase/database.types";

export type PmScheduleRequestStatus = "pending" | "approved" | "rejected";

export type PmScheduleRequestRecord = {
  id: string;
  siteId: string;
  requestedBy: string;
  siteOwner: string;
  visitDate: string;
  visitEndDate: string;
  visitTime: string;
  followers: string[];
  status: PmScheduleRequestStatus;
};

type ScheduleRequestRow = Database["public"]["Tables"]["pm_schedule_requests"]["Row"];

function readFollowers(value: Json) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);
}

function readRequestStatus(value: string): PmScheduleRequestStatus {
  return value === "approved" || value === "rejected" || value === "pending" ? value : "pending";
}

export function toPmScheduleRequestRecord(row: ScheduleRequestRow): PmScheduleRequestRecord {
  return {
    id: row.id,
    siteId: row.site_id,
    requestedBy: row.requested_by,
    siteOwner: row.site_owner,
    visitDate: row.visit_date,
    visitEndDate: row.visit_end_date,
    visitTime: row.visit_time.slice(0, 5),
    followers: readFollowers(row.followers),
    status: readRequestStatus(row.status)
  };
}