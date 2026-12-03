import { NextResponse } from "next/server";
import { buildNasaWmsRequestUrl } from "@/lib/imagery";

export const runtime = "nodejs";
export const revalidate = 3600;

export async function GET() {
  try {
    const upstream = await fetch(buildNasaWmsRequestUrl(), {
      headers: { Accept: "image/png" },
      signal: AbortSignal.timeout(20000),
      next: { revalidate: 3600 }
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: `NASA GIBS returned HTTP ${upstream.status}` },
        { status: 502 }
      );
    }

    const contentType = upstream.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().startsWith("image/")) {
      return NextResponse.json(
        { error: "NASA GIBS did not return an image. The satellite texture was not applied." },
        { status: 502 }
      );
    }

    const image = await upstream.arrayBuffer();
    if (image.byteLength < 10_000) {
      return NextResponse.json(
        { error: "NASA GIBS returned an unexpectedly small image." },
        { status: 502 }
      );
    }

    return new Response(image, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(image.byteLength),
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        "X-Imagery-Source": "NASA GIBS WMS"
      }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown upstream imagery error";
    return NextResponse.json(
      { error: `Unable to retrieve NASA GIBS imagery: ${message}` },
      { status: 502 }
    );
  }
}
