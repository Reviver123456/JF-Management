import { NextResponse } from "next/server";
import { getServerUserName } from "@/lib/auth/server-user";
import { normalizeOwnerName } from "@/lib/pm-data";
import {
  buildPlanParticipantsForSiteOwner,
  createPmJobsForPlan,
  siteHasPmJobInMonth
} from "@/lib/pm-job-plan";
import { createAdminClient } from "@/lib/supabase/admin";

type RequestActionBody = {
  action?: unknown;
};

function readAction(value: unknown) {
  return value === "approve" || value === "reject" ? value : null;
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ requestId: string }> }
) {
  const { requestId } = await params;

  try {
    const userName = await getServerUserName();

    if (!userName) {
      return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
    }

    const body = await request.json() as RequestActionBody;
    const action = readAction(body.action);

    if (!action) {
      return NextResponse.json({ message: "Invalid action." }, { status: 400 });
    }

    const supabase = createAdminClient();
    const { data: scheduleRequest, error: loadError } = await supabase
      .from("pm_schedule_requests")
      .select("*")
      .eq("id", requestId)
      .maybeSingle();

    if (loadError) {
      throw new Error(loadError.message);
    }

    if (!scheduleRequest) {
      return NextResponse.json({ message: "Request not found." }, { status: 404 });
    }

    if (scheduleRequest.status !== "pending") {
      return NextResponse.json({ message: "This request was already handled." }, { status: 409 });
    }

    if (normalizeOwnerName(scheduleRequest.site_owner) !== normalizeOwnerName(userName)) {
      return NextResponse.json({ message: "Only the site owner can approve or reject this request." }, { status: 403 });
    }

    if (action === "reject") {
      const { error } = await supabase
        .from("pm_schedule_requests")
        .update({ status: "rejected" })
        .eq("id", requestId);

      if (error) {
        throw new Error(error.message);
      }

      return NextResponse.json({ ok: true, status: "rejected" });
    }

    if (await siteHasPmJobInMonth(supabase, scheduleRequest.site_id, scheduleRequest.visit_date)) {
      return NextResponse.json({ message: "This site already has a PM job this month." }, { status: 409 });
    }

    const followers = Array.isArray(scheduleRequest.followers)
      ? scheduleRequest.followers.filter((item): item is string => typeof item === "string")
      : [];

    const participants = buildPlanParticipantsForSiteOwner(
      scheduleRequest.site_owner,
      scheduleRequest.requested_by,
      followers
    );

    const jobsCount = await createPmJobsForPlan(supabase, {
      siteId: scheduleRequest.site_id,
      visitDate: scheduleRequest.visit_date,
      visitEndDate: scheduleRequest.visit_end_date,
      visitTime: scheduleRequest.visit_time.slice(0, 5),
      participants
    });

    const { error: updateError } = await supabase
      .from("pm_schedule_requests")
      .update({ status: "approved" })
      .eq("id", requestId);

    if (updateError) {
      throw new Error(updateError.message);
    }

    return NextResponse.json({ ok: true, status: "approved", jobsCount });
  } catch (error) {
    return NextResponse.json(
      {
        message: error instanceof Error ? error.message : "Cannot update schedule request."
      },
      { status: 500 }
    );
  }
}