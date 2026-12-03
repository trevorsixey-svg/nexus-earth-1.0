import {describe,expect,it} from "vitest";
import {buildNasaEarthTextureUrl,NASA_GIBS_BASE_LAYER,NASA_GIBS_SATELLITE_LAYER} from "../lib/imagery";

describe("NASA GIBS Earth texture request",()=>{
  it("uses NASA's latest available imagery date rather than a potentially incomplete current date",()=>{
    const url=new URL(buildNasaEarthTextureUrl());
    expect(url.searchParams.get("TIME")).toBe("default");
  });
  it("composites the satellite layer over a complete global basemap",()=>{
    const url=new URL(buildNasaEarthTextureUrl());
    expect(url.searchParams.get("LAYERS")).toBe(`${NASA_GIBS_BASE_LAYER},${NASA_GIBS_SATELLITE_LAYER}`);
    expect(url.searchParams.get("TRANSPARENT")).toBe("TRUE");
  });
  it("requests a 2:1 equirectangular texture suitable for a 3D globe",()=>{
    const url=new URL(buildNasaEarthTextureUrl());
    expect(Number(url.searchParams.get("WIDTH"))/Number(url.searchParams.get("HEIGHT"))).toBe(2);
    expect(url.searchParams.get("BBOX")).toBe("-180,-90,180,90");
    expect(url.searchParams.get("FORMAT")).toBe("image/png");
  });
});
