"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useUi } from "@/lib/i18n";
import {
  isShortGoogleMapsShareUrl,
  looksLikeGoogleMapsShareInput,
  parseGoogleMapsShareUrl
} from "@/lib/parse-google-maps-url";

function formatCoordinate(value: number) {
  return value.toFixed(6);
}

export function SiteLocationFields({
  latitude,
  longitude,
  onChange
}: {
  latitude: string;
  longitude: string;
  onChange: (location: { latitude: string; longitude: string }) => void;
}) {
  const { t } = useUi();
  const [shareLink, setShareLink] = useState("");
  const [error, setError] = useState("");
  const [isResolving, setIsResolving] = useState(false);
  const lastResolvedLinkRef = useRef("");

  const applyCoordinates = useCallback((nextLatitude: number, nextLongitude: number) => {
    onChange({
      latitude: formatCoordinate(nextLatitude),
      longitude: formatCoordinate(nextLongitude)
    });
    setError("");
  }, [onChange]);

  const resolveShareLink = useCallback(async (rawLink: string) => {
    const trimmedLink = rawLink.trim();

    if (!trimmedLink) {
      return;
    }

    if (trimmedLink === lastResolvedLinkRef.current) {
      return;
    }

    const direct = parseGoogleMapsShareUrl(trimmedLink);

    if (direct) {
      lastResolvedLinkRef.current = trimmedLink;
      applyCoordinates(direct.latitude, direct.longitude);
      return;
    }

    if (!isShortGoogleMapsShareUrl(trimmedLink) && !looksLikeGoogleMapsShareInput(trimmedLink)) {
      return;
    }

    if (!isShortGoogleMapsShareUrl(trimmedLink)) {
      setError(t("sites.mapsShareInvalid"));
      return;
    }

    setIsResolving(true);
    setError("");

    try {
      const response = await fetch(`/api/maps/resolve-share?url=${encodeURIComponent(trimmedLink)}`);
      const payload = await response.json() as {
        coordinates?: { latitude: number; longitude: number };
        message?: string;
      };

      if (!response.ok || !payload.coordinates) {
        setError(payload.message ?? t("sites.mapsShareInvalid"));
        return;
      }

      lastResolvedLinkRef.current = trimmedLink;
      applyCoordinates(payload.coordinates.latitude, payload.coordinates.longitude);
    } catch {
      setError(t("sites.mapsShareInvalid"));
    } finally {
      setIsResolving(false);
    }
  }, [applyCoordinates, t]);

  useEffect(() => {
    const trimmedLink = shareLink.trim();

    if (!trimmedLink || !looksLikeGoogleMapsShareInput(trimmedLink)) {
      return;
    }

    const timer = window.setTimeout(() => {
      void resolveShareLink(trimmedLink);
    }, 350);

    return () => {
      window.clearTimeout(timer);
    };
  }, [resolveShareLink, shareLink]);

  return (
    <>
      <div className="siteLocationShareField">
        <label className="label">
          {t("sites.googleMapsShareLink")}
          <input
            className="field"
            placeholder={t("sites.googleMapsSharePlaceholder")}
            value={shareLink}
            onChange={(event) => {
              setShareLink(event.target.value);
              if (error) {
                setError("");
              }
            }}
            onPaste={(event) => {
              const pastedLink = event.clipboardData.getData("text");

              if (!pastedLink.trim()) {
                return;
              }

              window.setTimeout(() => {
                void resolveShareLink(pastedLink);
              }, 0);
            }}
          />
        </label>
        <p className="siteLocationShareHint">{t("sites.googleMapsShareHint")}</p>
        {isResolving ? <p className="siteLocationShareStatus">{t("sites.applyingGoogleMapsShare")}</p> : null}
        {error ? <p className="siteLocationPickerError">{error}</p> : null}
      </div>
      <label className="label">
        {t("fields.latitude")}
        <input readOnly aria-readonly="true" className="field siteLocationReadonly" value={latitude} />
      </label>
      <label className="label">
        {t("fields.longitude")}
        <input readOnly aria-readonly="true" className="field siteLocationReadonly" value={longitude} />
      </label>
    </>
  );
}