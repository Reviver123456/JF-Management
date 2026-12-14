import type { SiteCatalogRecord, SiteContractDetails, SiteLocation } from "@/lib/pm-data";

export type { SiteLocation } from "@/lib/pm-data";

export const DEFAULT_SITE_LOCATION: SiteLocation = {
  latitude: "13.7563",
  longitude: "100.5018"
};

function toCoordinateString(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value.toFixed(6);
  }

  if (typeof value === "string") {
    return value.trim();
  }

  return "";
}

export function readSiteLocation(
  site: Pick<SiteCatalogRecord, "contractDetails">
): SiteLocation {
  const stored = site.contractDetails?.siteLocation;

  if (stored && typeof stored === "object") {
    const latitude = toCoordinateString(stored.latitude);
    const longitude = toCoordinateString(stored.longitude);

    if (latitude && longitude) {
      return { latitude, longitude };
    }
  }

  return { ...DEFAULT_SITE_LOCATION };
}

export function normalizeSiteLocation(location: SiteLocation): SiteLocation {
  const latitude = toCoordinateString(location.latitude);
  const longitude = toCoordinateString(location.longitude);

  if (!latitude || !longitude) {
    return { ...DEFAULT_SITE_LOCATION };
  }

  return { latitude, longitude };
}

export function writeSiteLocationToContractDetails(
  contractDetails: SiteContractDetails,
  location: SiteLocation
): SiteContractDetails {
  return {
    ...contractDetails,
    siteLocation: normalizeSiteLocation(location)
  };
}

export function parseCoordinateNumber(value: string) {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : null;
}