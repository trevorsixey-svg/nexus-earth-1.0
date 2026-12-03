import { NextResponse } from "next/server";
import type { ImageryPayload } from "@/lib/types";

export const revalidate = 3600;

export async function GET() {
  const date = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const layer = "MODIS_Terra_CorrectedReflectance_TrueColor";
  const params = new URLSearchParams({
    SERVICE: "WMS", REQUEST: "GetMap", VERSION: "1.1.1",
    LAYERS: layer, STYLES: "default", SRS: "EPSG:4326",
    BBOX: "-180,-90,180,90", WIDTH: "2048", HEIGHT: "1024",
    FORMAT: "image/jpeg", TIME: date
  });
  const imageUrl = `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?${params.toString()}`;
  const payload: ImageryPayload = {
    source: "NASA GIBS", date, imageUrl, layer,
    worldviewUrl: `https://worldview.earthdata.nasa.gov/?v=-180,-90,180,90&l=${layer}&t=${date}`,
    notice: "NASA MODIS Terra corrected-reflectance true-colour imagery. Global daily imagery may contain cloud cover, gaps or delayed observations."
  };
  return NextResponse.json(payload, {
    headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" }
  });
}