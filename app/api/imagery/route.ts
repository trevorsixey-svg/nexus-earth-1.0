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
    notice: "NASA MODIS Terra true-colour imagery is composited over NASA Blue Marble as a full equirectangular image. The NASA default time selects the latest available imagery."
  };
  return NextResponse.json(payload, {
    headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" }
  });
}
