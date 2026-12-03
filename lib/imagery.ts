export const NASA_GIBS_BASE_LAYER = "BlueMarble_ShadedRelief_Bathymetry";
export const NASA_GIBS_SATELLITE_LAYER = "MODIS_Terra_CorrectedReflectance_TrueColor";
export const BLUE_MARBLE_TEXTURE_URL =
  "https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg";

export function buildNasaWmsRequestUrl(): string {
  const params = new URLSearchParams({
    SERVICE: "WMS",
    REQUEST: "GetMap",
    VERSION: "1.1.1",
    LAYERS: `${NASA_GIBS_BASE_LAYER},${NASA_GIBS_SATELLITE_LAYER}`,
    STYLES: "default,default",
    SRS: "EPSG:4326",
    BBOX: "-180,-90,180,90",
    WIDTH: "2048",
    HEIGHT: "1024",
    FORMAT: "image/png",
    TRANSPARENT: "TRUE",
    TIME: "default"
  });
  return `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?${params.toString()}`;
}

export function buildNasaEarthTextureUrl(): string {
  return "/api/imagery/texture";
}
