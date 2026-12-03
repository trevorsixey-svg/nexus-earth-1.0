import {describe,expect,it} from "vitest";
import {
  BLUE_MARBLE_TEXTURE_URL,
  buildNasaEarthTextureUrl,
  buildNasaWmsRequestUrl,
  NASA_GIBS_BASE_LAYER,
  NASA_GIBS_SATELLITE_LAYER
} from "../lib/imagery";

describe("NASA GIBS equirectangular globe texture",()=>{
  it("uses a same-origin proxy URL so WebGL does not depend on cross-origin image access",()=>{
    expect(buildNasaEarthTextureUrl()).toBe("/api/imagery/texture");
  });

  it("requests a full-world EPSG:4326 equirectangular image",()=>{
    const url=new URL(buildNasaWmsRequestUrl());
    expect(url.pathname).toBe("/wms/epsg4326/best/wms.cgi");
    expect(url.searchParams.get("SRS")).toBe("EPSG:4326");
    expect(url.searchParams.get("BBOX")).toBe("-180,-90,180,90");
    expect(Number(url.searchParams.get("WIDTH"))/Number(url.searchParams.get("HEIGHT"))).toBe(2);
  });

  it("composites the MODIS satellite layer above a Blue Marble fallback",()=>{
    const url=new URL(buildNasaWmsRequestUrl());
    expect(url.searchParams.get("LAYERS")).toBe(`${NASA_GIBS_BASE_LAYER},${NASA_GIBS_SATELLITE_LAYER}`);
    expect(url.searchParams.get("STYLES")).toBe("default,default");
    expect(url.searchParams.get("TRANSPARENT")).toBe("TRUE");
    expect(url.searchParams.get("FORMAT")).toBe("image/png");
  });

  it("uses NASA's latest available time dimension",()=>{
    const url=new URL(buildNasaWmsRequestUrl());
    expect(url.searchParams.get("TIME")).toBe("default");
  });

  it("retains the Blue Marble texture as the client-side fallback",()=>{
    expect(BLUE_MARBLE_TEXTURE_URL).toContain("earth-blue-marble.jpg");
  });
});
