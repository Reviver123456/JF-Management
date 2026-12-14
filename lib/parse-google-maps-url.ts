export type ParsedGoogleMapsCoordinates = {
  latitude: number;
  longitude: number;
};

function toCoordinatePair(latitude: unknown, longitude: unknown): ParsedGoogleMapsCoordinates | null {
  const lat = typeof latitude === "number" ? latitude : Number(latitude);
  const lng = typeof longitude === "number" ? longitude : Number(longitude);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }

  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return null;
  }

  return { latitude: lat, longitude: lng };
}

function parseCoordinatePairFromText(text: string) {
  const placePinMatch = text.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);

  if (placePinMatch) {
    return toCoordinatePair(placePinMatch[1], placePinMatch[2]);
  }

  const atMatch = text.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);

  if (atMatch) {
    return toCoordinatePair(atMatch[1], atMatch[2]);
  }

  const queryMatch = text.match(/[?&]q=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);

  if (queryMatch) {
    return toCoordinatePair(queryMatch[1], queryMatch[2]);
  }

  const llMatch = text.match(/[?&]ll=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);

  if (llMatch) {
    return toCoordinatePair(llMatch[1], llMatch[2]);
  }

  const centerMatch = text.match(/[?&]center=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);

  if (centerMatch) {
    return toCoordinatePair(centerMatch[1], centerMatch[2]);
  }

  return null;
}

function normalizeMapsInput(input: string) {
  const trimmed = input.trim();

  if (!trimmed) {
    return "";
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  if (/^(maps\.app\.goo\.gl|goo\.gl\/maps|www\.google\.|google\.|maps\.google\.)/i.test(trimmed)) {
    return `https://${trimmed}`;
  }

  return trimmed;
}

export function isShortGoogleMapsShareUrl(input: string) {
  const normalized = normalizeMapsInput(input);

  try {
    const url = new URL(normalized);
    return url.hostname === "maps.app.goo.gl" || url.hostname === "goo.gl";
  } catch {
    return false;
  }
}

export function isAllowedGoogleMapsShareUrl(input: string) {
  const normalized = normalizeMapsInput(input);

  try {
    const url = new URL(normalized);
    const host = url.hostname.toLowerCase();

    return (
      host === "maps.app.goo.gl"
      || host === "goo.gl"
      || host === "google.com"
      || host.endsWith(".google.com")
    );
  } catch {
    return parseCoordinatePairFromText(normalized) !== null;
  }
}

export function looksLikeGoogleMapsShareInput(input: string) {
  const normalized = normalizeMapsInput(input);

  if (!normalized) {
    return false;
  }

  if (isShortGoogleMapsShareUrl(normalized)) {
    return true;
  }

  return /google\.|maps\.app\.goo\.gl|goo\.gl\/maps|[?&]q=-?\d|@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)|!3d-?\d/i.test(normalized);
}

export function parseGoogleMapsShareUrl(input: string): ParsedGoogleMapsCoordinates | null {
  const normalized = normalizeMapsInput(input);

  if (!normalized) {
    return null;
  }

  const directMatch = parseCoordinatePairFromText(normalized);

  if (directMatch) {
    return directMatch;
  }

  try {
    const url = new URL(normalized);
    const q = url.searchParams.get("q");

    if (q) {
      const qMatch = q.match(/^(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)$/);

      if (qMatch) {
        return toCoordinatePair(qMatch[1], qMatch[2]);
      }
    }

    const ll = url.searchParams.get("ll");

    if (ll) {
      const llMatch = ll.match(/^(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)$/);

      if (llMatch) {
        return toCoordinatePair(llMatch[1], llMatch[2]);
      }
    }

    return parseCoordinatePairFromText(decodeURIComponent(url.href));
  } catch {
    return parseCoordinatePairFromText(normalized);
  }
}