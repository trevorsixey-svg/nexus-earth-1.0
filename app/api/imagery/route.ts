import { NextResponse } from "next/server";
import type { ImageryPayload } from "@/lib/types";

export const revalidate = 3600;

export async function GET() {
  const layer = "MODIS_Terra_CorrectedReflectance_TrueColor";
  const baseLayer = "BlueMarble_ShadedRelief_Bathymetry";
  const params = new URLSearchParams({
    SERVICE: "WMS",
    REQUEST: "GetMap",
    VERSION: "1.1.1",
    LAYERS: `${baseLayer},${layer}`,
    STYLES: "default,default",
    SRS: "EPSG:4326",
    BBOX: "-180,-90,180,90",
    WIDTH: "2048",
    HEIGHT: "1024",
    FORMAT: "image/png",
    TRANSPARENT: "TRUE",
    TIME: "default"
  });
  const imageUrl = `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?${params.toString()}`;
  const payload: ImageryPayload = {
    source: "NASA GIBS",
    date: "Latest available",
    imageUrl,
    layer,
    worldviewUrl: `https://worldview.earthdata.nasa.gov/?v=-180,-90,180,90&l=${layer}`,
    notice: "NASA MODIS Terra true-colour imagery is composited over a global Blue Marble basemap. NASA selects the latest available imagery date; the daily satellite layer may still contain cloud, coverage gaps or processing delays."
  };
  return NextResponse.json(payload, {
    headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" }
  });
}
