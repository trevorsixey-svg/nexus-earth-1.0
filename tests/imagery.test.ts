import {describe,expect,it} from "vitest";
import {
  BLUE_MARBLE_TEXTURE_URL,
  buildNasaBaseTextureUrl,
  buildNasaEarthTextureUrl,
  buildNasaNoDataMaskUrl,
  buildNasaOpaqueNoDataMaskUrl,
  buildNasaSatelliteOverlayUrl,
  isValidModisObservationPixel,
  NASA_GIBS_BASE_LAYER,
  NASA_GIBS_NO_DATA_MASK_LAYER,
  NASA_GIBS_SATELLITE_LAYER
} from "../lib/imagery";

describe("NASA GIBS globe texture pipeline",()=>{
  it("uses a same-origin image proxy for WebGL texture loading",()=>{
    expect(buildNasaEarthTextureUrl()).toBe("/api/imagery/texture");
  });

  it("requests a complete opaque Blue Marble base as a 2:1 equirectangular image",()=>{
    const url=new URL(buildNasaBaseTextureUrl());
    expect(url.searchParams.get("LAYERS")).toBe(NASA_GIBS_BASE_LAYER);
    expect(url.searchParams.get("FORMAT")).toBe("image/jpeg");
    expect(url.searchParams.get("TRANSPARENT")).toBe("false");
    expect(url.searchParams.get("SRS")).toBe("EPSG:4326");
    expect(url.searchParams.get("BBOX")).toBe("-180,-90,180,90");
    expect(Number(url.searchParams.get("WIDTH"))/Number(url.searchParams.get("HEIGHT"))).toBe(2);
    expect(url.searchParams.has("TIME")).toBe(false);
  });

  it("requests MODIS true-colour as a date-specific transparent overlay",()=>{
    const url=new URL(buildNasaSatelliteOverlayUrl("2026-12-01"));
    expect(url.searchParams.get("LAYERS")).toBe(NASA_GIBS_SATELLITE_LAYER);
    expect(url.searchParams.get("FORMAT")).toBe("image/png");
    expect(url.searchParams.get("TRANSPARENT")).toBe("true");
    expect(url.searchParams.get("BBOX")).toBe("-180,-90,180,90");
    expect(url.searchParams.get("TIME")).toBe("2026-12-01");
  });

  it("requests NASA's date-matched MODIS no-data mask",()=>{
    const url=new URL(buildNasaNoDataMaskUrl("2026-12-01"));
    expect(url.searchParams.get("LAYERS")).toBe(NASA_GIBS_NO_DATA_MASK_LAYER);
    expect(url.searchParams.get("FORMAT")).toBe("image/png");
    expect(url.searchParams.get("TRANSPARENT")).toBe("true");
    expect(url.searchParams.get("BBOX")).toBe("-180,-90,180,90");
    expect(url.searchParams.get("TIME")).toBe("2026-12-01");
  });

  it("requests the no-data mask as opaque so valid black RGB pixels survive WMS encoding",()=>{
    const url=new URL(buildNasaOpaqueNoDataMaskUrl("2026-12-01"));
    expect(url.searchParams.get("LAYERS")).toBe(NASA_GIBS_NO_DATA_MASK_LAYER);
    expect(url.searchParams.get("FORMAT")).toBe("image/png");
    expect(url.searchParams.get("TRANSPARENT")).toBe("false");
    expect(url.searchParams.get("TIME")).toBe("2026-12-01");
  });

  it("recognises black pixels in NASA's no-data mask as valid observations",()=>{
    expect(isValidModisObservationPixel(0,0,0)).toBe(true);
  });

  it("recognises non-black mask pixels as missing MODIS observations",()=>{
    expect(isValidModisObservationPixel(1,0,0)).toBe(false);
    expect(isValidModisObservationPixel(255,255,255)).toBe(false);
  });

  it("retains the local Blue Marble image as a final client-side fallback",()=>{
    expect(BLUE_MARBLE_TEXTURE_URL).toContain("earth-blue-marble.jpg");
  });
});
