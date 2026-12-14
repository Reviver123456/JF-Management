import type { PmStoredPhoto, PmWorkDetails } from "@/lib/pm-data";
import { deleteHotPmPhoto } from "@/lib/pm-photo-hot-storage";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";

const photoCategories = ["device", "overview", "issue", "part"] as const;

function readWorkDetails(value: unknown): PmWorkDetails {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as PmWorkDetails
    : {};
}

function toPhotoRecord(entry: PmStoredPhoto | string, category: string): PmStoredPhoto {
  if (typeof entry === "string") {
    return {
      id: `legacy-${category}`,
      name: "photo.jpg",
      dataUrl: entry
    };
  }

  return entry;
}

export function stripHotFieldsFromWorkDetails(details: PmWorkDetails) {
  const photos = details.photos;

  if (!photos) {
    return { details, pathsToDelete: [] as string[], changed: false };
  }

  const pathsToDelete: string[] = [];
  let changed = false;
  const nextPhotos: NonNullable<PmWorkDetails["photos"]> = {};

  photoCategories.forEach((category) => {
    const items = photos[category] ?? [];
    const nextItems: PmStoredPhoto[] = [];

    items.forEach((entry) => {
      const photo = toPhotoRecord(entry, category);
      const hasHotCopy = Boolean(photo.storagePath);

      if (photo.storagePath) {
        pathsToDelete.push(photo.storagePath);
      }

      if (!hasHotCopy) {
        nextItems.push(photo);
        return;
      }

      changed = true;
      const next: PmStoredPhoto = {
        id: photo.id,
        name: photo.name
      };

      if (photo.dataUrl) {
        next.dataUrl = photo.dataUrl;
      }

      if (!next.dataUrl) {
        return;
      }

      nextItems.push(next);
    });

    nextPhotos[category] = nextItems;
  });

  if (!changed) {
    return { details, pathsToDelete, changed: false };
  }

  return {
    details: {
      ...details,
      photos: nextPhotos
    },
    pathsToDelete,
    changed: true
  };
}

export async function deleteHotPhotoPaths(paths: string[]) {
  const uniquePaths = [...new Set(paths.filter(Boolean))];

  await Promise.all(uniquePaths.map(async (path) => {
    try {
      await deleteHotPmPhoto(path);
    } catch {
      // Continue even if storage deletion fails.
    }
  }));
}

/** When a site is photographed again, drop Supabase hot copies from other PM jobs on the same site. */
export async function clearSiteHotCacheExceptJob(siteId: string, activeJobId: string) {
  const supabase = createAdminClient();
  const { data: jobs, error } = await supabase
    .from("pm_jobs")
    .select("id, work_details")
    .eq("site_id", siteId);

  if (error) {
    throw new Error(error.message);
  }

  const pathsToDelete: string[] = [];
  let jobsUpdated = 0;

  for (const job of jobs ?? []) {
    if (job.id === activeJobId) {
      continue;
    }

    const details = readWorkDetails(job.work_details);
    const { details: nextDetails, pathsToDelete: paths, changed } = stripHotFieldsFromWorkDetails(details);

    if (!changed) {
      continue;
    }

    pathsToDelete.push(...paths);

    const { error: updateError } = await supabase
      .from("pm_jobs")
      .update({
        work_details: nextDetails as Json,
        updated_at: new Date().toISOString()
      })
      .eq("id", job.id);

    if (updateError) {
      throw new Error(updateError.message);
    }

    jobsUpdated += 1;
  }

  await deleteHotPhotoPaths(pathsToDelete);

  return {
    jobsUpdated,
    pathsDeleted: pathsToDelete.length
  };
}