import { NextResponse } from "next/server";
import type { ImageryPayload } from "@/lib/types";
import { buildNasaEarthTextureUrl, NASA_GIBS_SATELLITE_LAYER } from "@/lib/imagery";

export const revalidate = 3600;

export async function GET() {
  const payload: ImageryPayload = {
    source: "NASA GIBS",
    date: "Latest processed MODIS Terra image (selected automatically)",
    imageUrl: buildNasaEarthTextureUrl(),
    layer: NASA_GIBS_SATELLITE_LAYER,
    worldviewUrl: "https://worldview.earthdata.nasa.gov/?v=-180,-90,180,90&l=" + NASA_GIBS_SATELLITE_LAYER,
    notice: "NASA Blue Marble remains the opaque base. The satellite layer checks several recent MODIS Terra dates and composites the newest image with sufficient visible swath coverage."
  };
  return NextResponse.json(payload, {
    headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" }
  });
}
