import { createAdminClient } from "@/lib/supabase/admin";

export const PM_PHOTO_HOT_BUCKET = "pm-photo-hot";

export function formatVisitDateYmd(visitDate: string) {
  const digits = visitDate.trim().replace(/\D/g, "");

  if (digits.length >= 8) {
    return digits.slice(0, 8);
  }

  return new Date().toISOString().slice(0, 10).replace(/-/g, "");
}

export function buildPmPhotoStoragePath(siteId: string, jobId: string, category: string, photoId: string) {
  const safeSiteId = siteId.trim().replace(/[^a-zA-Z0-9._-]+/g, "_");
  const safeJobId = jobId.trim().replace(/[^a-zA-Z0-9._-]+/g, "_");
  const safeCategory = category.trim().replace(/[^a-zA-Z0-9._-]+/g, "_");
  const safePhotoId = photoId.trim().replace(/[^a-zA-Z0-9._-]+/g, "_");

  return `${safeSiteId}/${safeJobId}/${safeCategory}/${safePhotoId}.jpg`;
}

export function parseDataUrlToBuffer(dataUrl: string) {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrl);

  if (!match) {
    return null;
  }

  return {
    mimeType: match[1],
    buffer: Buffer.from(match[2], "base64")
  };
}

export async function uploadHotPmPhoto(path: string, buffer: Buffer, mimeType = "image/jpeg") {
  const supabase = createAdminClient();
  const { error } = await supabase.storage.from(PM_PHOTO_HOT_BUCKET).upload(path, buffer, {
    contentType: mimeType,
    upsert: true
  });

  if (error) {
    throw new Error(error.message);
  }
}

export async function deleteHotPmPhoto(path: string) {
  const supabase = createAdminClient();
  const { error } = await supabase.storage.from(PM_PHOTO_HOT_BUCKET).remove([path]);

  if (error) {
    throw new Error(error.message);
  }
}

export async function createHotPmPhotoSignedUrls(paths: string[]) {
  const supabase = createAdminClient();
  const uniquePaths = [...new Set(paths.filter(Boolean))];
  const urls: Record<string, string> = {};

  await Promise.all(uniquePaths.map(async (path) => {
    const { data, error } = await supabase.storage.from(PM_PHOTO_HOT_BUCKET).createSignedUrl(path, 60 * 60);

    if (error || !data?.signedUrl) {
      return;
    }

    urls[path] = data.signedUrl;
  }));

  return urls;
}
