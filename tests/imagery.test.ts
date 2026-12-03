import {describe,expect,it} from "vitest";
import {
  buildNasaEarthTileUrl,
  buildNasaEarthTileUrlTemplate,
  NASA_GIBS_MAX_ZOOM,
  NASA_GIBS_SATELLITE_LAYER,
  NASA_GIBS_TILE_MATRIX_SET
} from "../lib/imagery";

describe("NASA GIBS WMTS satellite tiles",()=>{
  it("uses the official EPSG:3857 WMTS REST tile endpoint",()=>{
    const template=buildNasaEarthTileUrlTemplate();
    expect(template).toContain("/wmts/epsg3857/best/");
    expect(template).toContain(`/${NASA_GIBS_SATELLITE_LAYER}/default/default/${NASA_GIBS_TILE_MATRIX_SET}/`);
  });

  it("maps Globe.GL slippy coordinates to NASA's z/y/x tile path",()=>{
    const template=buildNasaEarthTileUrlTemplate();
    expect(buildNasaEarthTileUrl(template,3,3,2)).toBe(
      `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${NASA_GIBS_SATELLITE_LAYER}/default/default/${NASA_GIBS_TILE_MATRIX_SET}/2/4/3.jpg`
    );
  });

  it("caps zoom at the available NASA matrix level and uses parent tiles",()=>{
    const template=buildNasaEarthTileUrlTemplate();
    expect(NASA_GIBS_MAX_ZOOM).toBe(9);
    expect(buildNasaEarthTileUrl(template,20,40,10)).toContain(
      `/${NASA_GIBS_TILE_MATRIX_SET}/9/20/10.jpg`
    );
  });

  it("uses the NASA default time dimension rather than a possibly incomplete date",()=>{
    const template=buildNasaEarthTileUrlTemplate();
    expect(template).toContain("/default/default/");
  });
});
