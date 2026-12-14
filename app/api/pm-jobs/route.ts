import { NextResponse } from "next/server";
import { getServerUserName } from "@/lib/auth/server-user";
import { canEditPmJob } from "@/lib/pm-data";
import {
  createPmJobsForPlan,
  getDateRangeValues,
  getMonthDateRange,
  readExpenseDetails,
  siteHasPendingScheduleRequestInMonth,
  siteHasPmJobInMonth,
  uniqueParticipantNames
} from "@/lib/pm-job-plan";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";

type CreatePmJobBody = {
  expenses?: unknown;
  followers?: unknown;
  pmCycle?: unknown;
  siteId?: unknown;
  visitDate?: unknown;
  visitEndDate?: unknown;
  visitTime?: unknown;
};

function readRequiredString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function readStringList(value: unknown) {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string").map((item) => item.trim()).filter(Boolean)
    : [];
}

export async function POST(request: Request) {
  try {
    const userName = await getServerUserName();

    if (!userName) {
      return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
    }

    const body = await request.json() as CreatePmJobBody;
    const siteId = readRequiredString(body.siteId);
    const visitDate = readRequiredString(body.visitDate);
    const visitEndDate = readRequiredString(body.visitEndDate) || visitDate;
    const visitTime = readRequiredString(body.visitTime);
    const pmCycle = readRequiredString(body.pmCycle) || "semi annual";
    const followers = readStringList(body.followers);
    const expenses = readExpenseDetails(body.expenses);

    if (!siteId || !visitDate || !visitTime) {
      return NextResponse.json({ message: "Missing site, date, or time." }, { status: 400 });
    }

    const visitDates = getDateRangeValues(visitDate, visitEndDate);

    if (!visitDates) {
      return NextResponse.json({ message: "Invalid date range." }, { status: 400 });
    }

    const monthRange = getMonthDateRange(visitDate);

    if (!monthRange) {
      return NextResponse.json({ message: "Invalid visit date." }, { status: 400 });
    }

    const supabase = createAdminClient();
    const { data: site, error: siteError } = await supabase
      .from("sites")
      .select("id, owner")
      .eq("id", siteId)
      .maybeSingle();

    if (siteError) {
      throw new Error(siteError.message);
    }

    if (!site) {
      return NextResponse.json({ message: "Site not found." }, { status: 404 });
    }

    if (await siteHasPmJobInMonth(supabase, site.id, visitDate)) {
      return NextResponse.json({ message: "This site already has a PM job this month." }, { status: 409 });
    }

    if (await siteHasPendingScheduleRequestInMonth(supabase, site.id, visitDate)) {
      return NextResponse.json({ message: "This site already has a pending schedule request this month." }, { status: 409 });
    }

    if (!canEditPmJob(site.owner, userName)) {
      const followersPayload = uniqueParticipantNames(followers.filter((name) => name !== userName)) as Json;
      const { error } = await supabase.from("pm_schedule_requests").insert({
        id: `REQ-${crypto.randomUUID()}`,
        site_id: site.id,
        requested_by: userName,
        site_owner: site.owner,
        visit_date: visitDate,
        visit_end_date: visitEndDate,
        visit_time: visitTime,
        followers: followersPayload,
        status: "pending"
      });

      if (error) {
        throw new Error(error.message);
      }

      return NextResponse.json({ ok: true, pendingApproval: true });
    }

    const participants = uniqueParticipantNames([userName, ...followers]);
    const jobsCount = await createPmJobsForPlan(supabase, {
      siteId: site.id,
      visitDate,
      visitEndDate,
      visitTime,
      pmCycle,
      participants,
      expenses
    });

    return NextResponse.json({ ok: true, jobsCount });
  } catch (error) {
    return NextResponse.json(
      {
        message: error instanceof Error ? error.message : "Cannot create PM job."
      },
      { status: 500 }
    );
  }
}