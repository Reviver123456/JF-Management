import type { PmStoredPhoto } from "@/lib/pm-data";
import type { PhotoState } from "@/lib/pm-photos";

function collectStoragePaths(photos: PhotoState) {
  const paths = new Set<string>();

  (Object.keys(photos) as Array<keyof PhotoState>).forEach((category) => {
    photos[category].forEach((photo) => {
      if (!photo.dataUrl && photo.storagePath) {
        paths.add(photo.storagePath);
      }
    });
  });

  return [...paths];
}

export async function resolvePmPhotoStateUrls(photos: PhotoState): Promise<PhotoState> {
  const paths = collectStoragePaths(photos);

  if (paths.length === 0) {
    return photos;
  }

  const response = await fetch("/api/pm-photos/signed-urls", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ paths })
  });
  const payload = await response.json() as { message?: string; urls?: Record<string, string> };

  if (!response.ok || !payload.urls) {
    throw new Error(payload.message ?? "Cannot load photo URLs.");
  }

  const next = { ...photos };

  (Object.keys(next) as Array<keyof PhotoState>).forEach((category) => {
    next[category] = next[category].map((photo) => {
      if (photo.dataUrl || !photo.storagePath) {
        return photo;
      }

      const signedUrl = payload.urls?.[photo.storagePath];

      if (!signedUrl) {
        return photo;
      }

      return {
        ...photo,
        dataUrl: signedUrl
      } satisfies PmStoredPhoto;
    });
  });

  return next;
}