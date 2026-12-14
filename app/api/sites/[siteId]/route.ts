import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database, Json } from "@/lib/supabase/database.types";
import type { SiteContractDetails } from "@/lib/pm-data";
import { syncContractDetailsPmScores } from "@/lib/site-pm-score";

type SiteUpdate = Database["public"]["Tables"]["sites"]["Update"];

type UpdateSiteBody = {
  contact?: unknown;
  contract?: unknown;
  contractDetails?: unknown;
  customer?: unknown;
  department?: unknown;
  email?: unknown;
  owner?: unknown;
  phone?: unknown;
  province?: unknown;
  region?: unknown;
  site?: unknown;
};

function readOptionalString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function readJsonObject(value: unknown): Json {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Json : {};
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ siteId: string }> }
) {
  const { siteId } = await params;
  const body = await request.json() as UpdateSiteBody;
  const updatePayload: SiteUpdate = {};

  if ("owner" in body) {
    updatePayload.owner = readOptionalString(body.owner);
  }

  if ("site" in body) {
    updatePayload.site = readOptionalString(body.site);
  }

  if ("customer" in body) {
    updatePayload.customer = readOptionalString(body.customer);
  }

  if ("contact" in body) {
    updatePayload.contact = readOptionalString(body.contact);
  }

  if ("phone" in body) {
    updatePayload.phone = readOptionalString(body.phone);
  }

  if ("department" in body) {
    updatePayload.department = readOptionalString(body.department);
  }

  if ("email" in body) {
    updatePayload.email = readOptionalString(body.email);
  }

  if ("province" in body) {
    updatePayload.province = readOptionalString(body.province);
  }

  if ("region" in body) {
    updatePayload.region = readOptionalString(body.region);
  }

  if ("contract" in body) {
    updatePayload.contract = readOptionalString(body.contract);
  }

  if ("contractDetails" in body) {
    const contractDetails = readJsonObject(body.contractDetails) as SiteContractDetails;
    const contractNumber = "contract" in body ? readOptionalString(body.contract) : "";

    updatePayload.contract_details = syncContractDetailsPmScores(
      contractDetails,
      contractNumber || contractDetails.contractNumber || ""
    ) as Json;
  }

  try {
    const supabase = createAdminClient();
    const { error } = await supabase
      .from("sites")
      .update(updatePayload)
      .eq("id", siteId);

    if (error) {
      if (error.message.includes("contract_details")) {
        throw new Error("Missing sites.contract_details column. Run: alter table public.sites add column if not exists contract_details jsonb not null default '{}'::jsonb;");
      }

      throw new Error(error.message);
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      {
        message: error instanceof Error ? error.message : "Cannot update site."
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ siteId: string }> }
) {
  const { siteId } = await params;

  try {
    const supabase = createAdminClient();
    const { count, error } = await supabase
      .from("sites")
      .delete({ count: "exact" })
      .eq("id", siteId);

    if (error) {
      throw new Error(error.message);
    }

    if (count === 0) {
      return NextResponse.json({ message: "Site not found." }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      {
        message: error instanceof Error ? error.message : "Cannot delete site."
      },
      { status: 500 }
    );
  }
}
