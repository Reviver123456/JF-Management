import { NextResponse } from "next/server";
import { getServerUserName } from "@/lib/auth/server-user";
import { createHotPmPhotoSignedUrls } from "@/lib/pm-photo-hot-storage";

type SignedUrlsBody = {
  paths?: unknown;
};

function readPaths(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 100);
}

export async function POST(request: Request) {
  try {
    const userName = await getServerUserName();

    if (!userName) {
      return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
    }

    const body = await request.json() as SignedUrlsBody;
    const paths = readPaths(body.paths);

    if (paths.length === 0) {
      return NextResponse.json({ urls: {} });
    }

    const urls = await createHotPmPhotoSignedUrls(paths);

    return NextResponse.json({ urls });
  } catch (error) {
    return NextResponse.json(
      {
        message: error instanceof Error ? error.message : "Cannot sign photo URLs."
      },
      { status: 500 }
    );
  }
}