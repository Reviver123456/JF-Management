import { NextResponse } from "next/server";
import { getServerUserName } from "@/lib/auth/server-user";
import { canEditPmJob, isPmWorkWithinEditWindow } from "@/lib/pm-data";
import {
  buildPmPhotoStoragePath,
  parseDataUrlToBuffer,
  uploadHotPmPhoto
} from "@/lib/pm-photo-hot-storage";
import { clearSiteHotCacheExceptJob } from "@/lib/pm-photo-site-hot";
import { createPhotoId, type PhotoCategory } from "@/lib/pm-photos";
import { createAdminClient } from "@/lib/supabase/admin";

type UploadPhotoBody = {
  category?: unknown;
  clearOtherSiteHot?: unknown;
  dataUrl?: unknown;
  jobId?: unknown;
  name?: unknown;
  photoId?: unknown;
};

const categories = new Set<PhotoCategory>(["device", "overview", "issue", "part"]);

function readRequiredString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function readCategory(value: unknown): PhotoCategory | null {
  const category = readRequiredString(value);
  return categories.has(category as PhotoCategory) ? category as PhotoCategory : null;
}

export async function POST(request: Request) {
  try {
    const userName = await getServerUserName();

    if (!userName) {
      return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
    }

    const body = await request.json() as UploadPhotoBody;
    const jobId = readRequiredString(body.jobId);
    const category = readCategory(body.category);
    const dataUrl = readRequiredString(body.dataUrl);
    const name = readRequiredString(body.name) || "photo.jpg";
    const photoId = readRequiredString(body.photoId) || createPhotoId();

    if (!jobId || !category || !dataUrl) {
      return NextResponse.json({ message: "Missing job, category, or photo data." }, { status: 400 });
    }

    const parsed = parseDataUrlToBuffer(dataUrl);

    if (!parsed) {
      return NextResponse.json({ message: "Invalid photo data." }, { status: 400 });
    }

    const supabase = createAdminClient();
    const { data: job, error: jobError } = await supabase
      .from("pm_jobs")
      .select("id, site_id, visit_date, visit_time, work_details")
      .eq("id", jobId)
      .maybeSingle();

    if (jobError) {
      throw new Error(jobError.message);
    }

    if (!job) {
      return NextResponse.json({ message: "PM job not found." }, { status: 404 });
    }

    if (!isPmWorkWithinEditWindow(job.visit_date)) {
      return NextResponse.json({ message: "This PM job can no longer be edited." }, { status: 403 });
    }

    const { data: site, error: siteError } = await supabase
      .from("sites")
      .select("owner, site, customer")
      .eq("id", job.site_id)
      .maybeSingle();

    if (siteError) {
      throw new Error(siteError.message);
    }

    if (!site) {
      return NextResponse.json({ message: "Site not found." }, { status: 404 });
    }

    if (!canEditPmJob(site.owner, userName)) {
      return NextResponse.json({ message: "Followers can only view this PM job." }, { status: 403 });
    }

    if (body.clearOtherSiteHot === true) {
      await clearSiteHotCacheExceptJob(job.site_id, jobId);
    }

    const storagePath = buildPmPhotoStoragePath(job.site_id, jobId, category, photoId);
    const hotStoredAt = new Date().toISOString();

    await uploadHotPmPhoto(storagePath, parsed.buffer, parsed.mimeType);

    const photo = {
      id: photoId,
      name,
      storagePath,
      hotStoredAt
    };

    return NextResponse.json({
      ok: true,
      photo
    });
  } catch (error) {
    return NextResponse.json(
      {
        message: error instanceof Error ? error.message : "Cannot upload PM photo."
      },
      { status: 500 }
    );
  }
}