"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useBodyScrollLock } from "@/lib/use-body-scroll-lock";
import { useUi } from "@/lib/i18n";

export type PhotoLightboxItem = {
  id: string;
  name: string;
  src: string;
};

function useIsClient() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
}

export function PhotoLightbox({
  photos,
  activeIndex,
  onActiveIndexChange,
  onClose
}: {
  photos: PhotoLightboxItem[];
  activeIndex: number | null;
  onActiveIndexChange: (index: number) => void;
  onClose: () => void;
}) {
  const { t } = useUi();
  const isClient = useIsClient();
  const isOpen = activeIndex !== null && photos.length > 0;
  const boundedIndex = isOpen ? Math.min(Math.max(activeIndex, 0), photos.length - 1) : 0;
  const activePhoto = isOpen ? photos[boundedIndex] : null;

  useBodyScrollLock(isOpen);

  const showPrevious = useCallback(() => {
    if (!isOpen || photos.length <= 1) {
      return;
    }

    onActiveIndexChange(boundedIndex === 0 ? photos.length - 1 : boundedIndex - 1);
  }, [boundedIndex, isOpen, onActiveIndexChange, photos.length]);

  const showNext = useCallback(() => {
    if (!isOpen || photos.length <= 1) {
      return;
    }

    onActiveIndexChange(boundedIndex === photos.length - 1 ? 0 : boundedIndex + 1);
  }, [boundedIndex, isOpen, onActiveIndexChange, photos.length]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }

      if (event.key === "ArrowLeft") {
        showPrevious();
      }

      if (event.key === "ArrowRight") {
        showNext();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose, showNext, showPrevious]);

  if (!isClient || !isOpen || !activePhoto) {
    return null;
  }

  return createPortal(
    <div className="photoLightboxOverlay" role="presentation">
      <button
        aria-label={t("common.close")}
        className="photoLightboxBackdrop"
        type="button"
        onClick={onClose}
      />
      <div className="photoLightboxDialog" role="dialog" aria-modal="true" aria-label={activePhoto.name}>
        <header className="photoLightboxHeader">
          <p className="photoLightboxCaption">{activePhoto.name}</p>
          <button aria-label={t("common.close")} className="photoLightboxClose" type="button" onClick={onClose}>
            <X size={20} />
          </button>
        </header>
        <div className="photoLightboxStage">
          {photos.length > 1 ? (
            <button aria-label={t("pm.lightboxPrevious")} className="photoLightboxNav photoLightboxNavPrev" type="button" onClick={showPrevious}>
              <ChevronLeft size={22} />
            </button>
          ) : null}
          {/* eslint-disable-next-line @next/next/no-img-element -- lightbox shows dynamic blob/signed photo URLs */}
          <img alt={activePhoto.name} className="photoLightboxImage" src={activePhoto.src} />
          {photos.length > 1 ? (
            <button aria-label={t("pm.lightboxNext")} className="photoLightboxNav photoLightboxNavNext" type="button" onClick={showNext}>
              <ChevronRight size={22} />
            </button>
          ) : null}
        </div>
        {photos.length > 1 ? (
          <p className="photoLightboxCounter">{boundedIndex + 1} / {photos.length}</p>
        ) : null}
      </div>
    </div>,
    document.body
  );
}