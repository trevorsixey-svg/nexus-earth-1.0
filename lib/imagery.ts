export const NASA_GIBS_BASE_LAYER = "BlueMarble_ShadedRelief_Bathymetry";
export const NASA_GIBS_SATELLITE_LAYER = "MODIS_Terra_CorrectedReflectance_TrueColor";
export const NASA_GIBS_NO_DATA_MASK_LAYER = "MODIS_Terra_Data_No_Data";
export const BLUE_MARBLE_TEXTURE_URL =
  "https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg";

export function isValidModisObservationPixel(
  red: number,
  green: number,
  blue: number
): boolean {
  // NASA's MODIS no-data mask uses RGB 0,0,0 for pixels with valid data.
  return red === 0 && green === 0 && blue === 0;
}

export function buildNasaWmsLayerUrl(
  layer: string,
  format: "image/jpeg" | "image/png",
  transparent: boolean,
  time?: string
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

  if (time) params.set("TIME", time);

  return "https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?" + params.toString();
}

export function buildNasaBaseTextureUrl(): string {
  return buildNasaWmsLayerUrl(NASA_GIBS_BASE_LAYER, "image/jpeg", false);
}

export function buildNasaSatelliteOverlayUrl(date: string): string {
  return buildNasaWmsLayerUrl(NASA_GIBS_SATELLITE_LAYER, "image/png", true, date);
}

export function buildNasaNoDataMaskUrl(date: string): string {
  return buildNasaWmsLayerUrl(NASA_GIBS_NO_DATA_MASK_LAYER, "image/png", true, date);
}

export function buildNasaOpaqueNoDataMaskUrl(date: string): string {
  // Keep black valid-data RGB values opaque so the image processor can read
  // NASA's documented 0,0,0 valid-observation mask without alpha erasing it.
  return buildNasaWmsLayerUrl(NASA_GIBS_NO_DATA_MASK_LAYER, "image/png", false, date);
}

export function buildNasaEarthTextureUrl(): string {
  return "/api/imagery/texture";
}
