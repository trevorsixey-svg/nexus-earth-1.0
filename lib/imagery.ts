export const NASA_GIBS_BASE_LAYER = "BlueMarble_ShadedRelief_Bathymetry";
export const NASA_GIBS_SATELLITE_LAYER = "MODIS_Terra_CorrectedReflectance_TrueColor";
export const BLUE_MARBLE_TEXTURE_URL =
  "https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg";

export function buildNasaWmsLayerUrl(
  layer: string,
  format: "image/jpeg" | "image/png",
  transparent: boolean
): string {
  const params = new URLSearchParams({
    SERVICE: "WMS",
    REQUEST: "GetMap",
    VERSION: "1.1.1",
    LAYERS: layer,
    STYLES: "default",
    SRS: "EPSG:4326",
    BBOX: "-180,-90,180,90",
    WIDTH: "1024",
    HEIGHT: "512",
    FORMAT: format,
    TRANSPARENT: String(transparent)
  });
  // NASA GIBS returns each layer's published default date when TIME is omitted.
  return `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?${params.toString()}`;
}

export function buildNasaBaseTextureUrl(): string {
  return buildNasaWmsLayerUrl(NASA_GIBS_BASE_LAYER, "image/jpeg", false);
}

export function buildNasaSatelliteOverlayUrl(): string {
  return buildNasaWmsLayerUrl(NASA_GIBS_SATELLITE_LAYER, "image/png", true);
}

export function buildNasaEarthTextureUrl(): string {
  return "/api/imagery/texture";
}
