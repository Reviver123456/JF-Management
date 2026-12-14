"use client";

import { useEffect, useRef, useState } from "react";
import { resolvePmPhotoStateUrls } from "@/lib/pm-photo-resolve-urls";
import type { PhotoState } from "@/lib/pm-photos";

/** Resolve Supabase signed URLs once on mount. Remount with `key={jobId}` when the PM job changes. */
export function useHydratePmPhotoUrlsOnMount(photos: PhotoState) {
  const [displayPhotos, setDisplayPhotos] = useState(photos);
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) {
      return;
    }

    startedRef.current = true;
    let cancelled = false;

    const needsSignedUrls = Object.values(photos).flat().some((photo) => photo.storagePath && !photo.dataUrl);

    if (!needsSignedUrls) {
      return;
    }

    void Promise.resolve()
      .then(() => resolvePmPhotoStateUrls(photos))
      .then((resolved) => {
        if (!cancelled) {
          setDisplayPhotos(resolved);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [photos]);

  return displayPhotos;
}