import { NextResponse } from "next/server";
import type { ImageryPayload } from "@/lib/types";
import { buildNasaEarthTextureUrl, NASA_GIBS_SATELLITE_LAYER } from "@/lib/imagery";

export const revalidate = 3600;

export async function GET() {
  const payload: ImageryPayload = {
    source: "NASA GIBS",
    date: "Latest available (NASA default)",
    imageUrl: buildNasaEarthTextureUrl(),
    layer: NASA_GIBS_SATELLITE_LAYER,
    worldviewUrl: `https://worldview.earthdata.nasa.gov/?v=-180,-90,180,90&l=${NASA_GIBS_SATELLITE_LAYER}`,
    notice: "NASA Blue Marble is always the opaque base texture. NASA MODIS Terra true-colour is fetched separately as a transparent overlay and composited server-side; if the overlay is unavailable, the base image is still returned. Each layer uses its own published default date."
  };
  return NextResponse.json(payload, {
    headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" }
  });
}
