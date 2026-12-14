"use client";

import { Link2 } from "lucide-react";
import { useState } from "react";
import { useUi } from "@/lib/i18n";
import {
  parseGoogleMapsShareUrl,
  isShortGoogleMapsShareUrl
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

  const applyCoordinates = (nextLatitude: number, nextLongitude: number) => {
    onChange({
      latitude: formatCoordinate(nextLatitude),
      longitude: formatCoordinate(nextLongitude)
    });
    setError("");
  };

  const applyShareLink = async () => {
    const trimmedLink = shareLink.trim();

    if (!trimmedLink) {
      setError(t("sites.mapsShareEmpty"));
      return;
    }

    const direct = parseGoogleMapsShareUrl(trimmedLink);

    if (direct) {
      applyCoordinates(direct.latitude, direct.longitude);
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

      applyCoordinates(payload.coordinates.latitude, payload.coordinates.longitude);
    } catch {
      setError(t("sites.mapsShareInvalid"));
    } finally {
      setIsResolving(false);
    }
  };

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
          />
        </label>
        <p className="siteLocationShareHint">{t("sites.googleMapsShareHint")}</p>
        {error ? <p className="siteLocationPickerError">{error}</p> : null}
        <button
          className="addLineButton"
          disabled={isResolving}
          type="button"
          onClick={() => {
            void applyShareLink();
          }}
        >
          <Link2 size={14} />
          {isResolving ? t("sites.applyingGoogleMapsShare") : t("sites.applyGoogleMapsShare")}
        </button>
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