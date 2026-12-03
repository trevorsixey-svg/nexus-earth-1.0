export const NASA_GIBS_SATELLITE_LAYER = "MODIS_Terra_CorrectedReflectance_TrueColor";
export const NASA_GIBS_TILE_MATRIX_SET = "GoogleMapsCompatible_Level9";
export const NASA_GIBS_MAX_ZOOM = 9;

export function buildNasaEarthTileUrlTemplate(): string {
  return `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${NASA_GIBS_SATELLITE_LAYER}/default/default/${NASA_GIBS_TILE_MATRIX_SET}/{z}/{y}/{x}.jpg`;
}

export function buildNasaEarthTileUrl(
  template: string,
  x: number,
  y: number,
  level: number
): string {
  const requestedLevel = Math.max(0, Math.floor(level));
  const tileLevel = Math.min(requestedLevel, NASA_GIBS_MAX_ZOOM);
  const scale = 2 ** (requestedLevel - tileLevel);
  const tileCount = 2 ** tileLevel;
  const tileX = Math.min(tileCount - 1, Math.max(0, Math.floor(x / scale)));
  const tileY = Math.min(tileCount - 1, Math.max(0, Math.floor(y / scale)));
  return template
    .replace("{z}", String(tileLevel))
    .replace("{y}", String(tileY))
    .replace("{x}", String(tileX));
}
