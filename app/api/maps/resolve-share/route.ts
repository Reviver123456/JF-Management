import { NextResponse } from "next/server";
import { isAllowedGoogleMapsShareUrl, parseGoogleMapsShareUrl } from "@/lib/parse-google-maps-url";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const shareUrl = requestUrl.searchParams.get("url")?.trim() ?? "";

  if (!shareUrl) {
    return NextResponse.json({ message: "Missing url." }, { status: 400 });
  }

  if (!isAllowedGoogleMapsShareUrl(shareUrl)) {
    return NextResponse.json({ message: "Invalid Google Maps link." }, { status: 400 });
  }

  const direct = parseGoogleMapsShareUrl(shareUrl);

  if (direct) {
    return NextResponse.json({
      coordinates: direct,
      resolvedUrl: shareUrl
    });
  }

  try {
    const response = await fetch(shareUrl, {
      method: "GET",
      redirect: "follow",
      headers: {
        "User-Agent": "JF-Management/1.0"
      }
    });
    const resolvedUrl = response.url;
    const coordinates = parseGoogleMapsShareUrl(resolvedUrl);

    if (!coordinates) {
      return NextResponse.json(
        { message: "Could not read coordinates from this Google Maps link.", resolvedUrl },
        { status: 422 }
      );
    }

    return NextResponse.json({ coordinates, resolvedUrl });
  } catch (error) {
    return NextResponse.json(
      {
        message: error instanceof Error ? error.message : "Could not resolve Google Maps link."
      },
      { status: 500 }
    );
  }
}