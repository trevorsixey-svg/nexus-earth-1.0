import { NextResponse } from "next/server";
import type { ImageryPayload } from "@/lib/types";
import { buildNasaEarthTextureUrl, NASA_GIBS_SATELLITE_LAYER } from "@/lib/imagery";

export const revalidate = 3600;

export async function GET() {
  const imageUrl = buildNasaEarthTextureUrl();
  const payload: ImageryPayload = {
    source: "NASA GIBS",
    date: "Latest available",
    imageUrl,
    layer: NASA_GIBS_SATELLITE_LAYER,
    worldviewUrl: `https://worldview.earthdata.nasa.gov/?v=-180,-90,180,90&l=${NASA_GIBS_SATELLITE_LAYER}`,
    notice: "NASA MODIS Terra true-colour imagery is composited over a global Blue Marble basemap. NASA selects the latest available imagery date; the daily satellite layer may still contain cloud, coverage gaps or processing delays."
  };
  return NextResponse.json(payload, {
    headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" }
  });
}
