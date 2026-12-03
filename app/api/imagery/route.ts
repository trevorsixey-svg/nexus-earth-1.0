import { NextResponse } from "next/server";
import type { ImageryPayload } from "@/lib/types";
import { buildNasaEarthTileUrlTemplate, NASA_GIBS_SATELLITE_LAYER } from "@/lib/imagery";

export const revalidate = 3600;

export async function GET() {
  const tileUrlTemplate = buildNasaEarthTileUrlTemplate();
  const payload: ImageryPayload = {
    source: "NASA GIBS",
    date: "Latest available (NASA default)",
    tileUrlTemplate,
    layer: NASA_GIBS_SATELLITE_LAYER,
    worldviewUrl: `https://worldview.earthdata.nasa.gov/?v=-180,-90,180,90&l=${NASA_GIBS_SATELLITE_LAYER}`,
    notice: "NASA MODIS Terra true-colour imagery is streamed as Web Mercator WMTS tiles. The Blue Marble base texture remains underneath where satellite tiles are unavailable."
  };
  return NextResponse.json(payload, {
    headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" }
  });
}
