import {describe,expect,it} from "vitest";
import {
  BLUE_MARBLE_TEXTURE_URL,
  buildNasaBaseTextureUrl,
  buildNasaEarthTextureUrl,
  buildNasaSatelliteOverlayUrl,
  isNoDataPixel,
  NASA_GIBS_BASE_LAYER,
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

  it("treats transparent pixels as no-data",()=>{
    expect(isNoDataPixel(80,90,100,0)).toBe(true);
  });

  it("treats opaque black MODIS gaps as no-data",()=>{
    expect(isNoDataPixel(0,0,0,255)).toBe(true);
    expect(isNoDataPixel(8,9,10,255)).toBe(true);
  });

  it("preserves dark but non-black satellite detail",()=>{
    expect(isNoDataPixel(4,10,24,255)).toBe(false);
    expect(isNoDataPixel(20,18,12,255)).toBe(false);
  });

  it("retains the local Blue Marble image as a final client-side fallback",()=>{
    expect(BLUE_MARBLE_TEXTURE_URL).toContain("earth-blue-marble.jpg");
  });
});
