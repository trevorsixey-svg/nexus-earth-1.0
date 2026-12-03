import sharp from "sharp";
import { buildNasaBaseTextureUrl, buildNasaSatelliteOverlayUrl } from "@/lib/imagery";

export const runtime = "nodejs";
export const revalidate = 3600;
export const maxDuration = 10;

const IMAGE_TIMEOUT_MS = 7000;
const TARGET_WIDTH = 1024;
const TARGET_HEIGHT = 512;

async function fetchNasaImage(url: string, label: string): Promise<Buffer> {
  const response = await fetch(url, {
    headers: { Accept: "image/jpeg,image/png" },
    signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
    next: { revalidate: 3600 }
  });

  if (!response.ok) {
    throw new Error(`${label} returned HTTP ${response.status}`);
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("image/")) {
    throw new Error(`${label} did not return an image (content-type: ${contentType || "missing"})`);
  }

  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.byteLength < 8_000) {
    throw new Error(`${label} returned an unexpectedly small image (${bytes.byteLength} bytes)`);
  }

  const metadata = await sharp(bytes).metadata();
  if (!metadata.width || !metadata.height || metadata.width < 256 || metadata.height < 128) {
    throw new Error(`${label} returned invalid image dimensions`);
  }

  return bytes;
}

export async function GET() {
  try {
    // The static Blue Marble image is always the opaque base. The time-varying
    // MODIS layer is fetched separately as a transparent overlay so a missing
    // satellite swath can never turn the entire globe black.
    const basePromise = fetchNasaImage(buildNasaBaseTextureUrl(), "NASA Blue Marble");
    const overlayPromise = fetchNasaImage(buildNasaSatelliteOverlayUrl(), "NASA MODIS Terra");

    const [baseResult, overlayResult] = await Promise.allSettled([basePromise, overlayPromise]);

    if (baseResult.status === "rejected") {
      throw new Error(`Base globe image unavailable: ${baseResult.reason instanceof Error ? baseResult.reason.message : "NASA request failed"}`);
    }

    const base = await sharp(baseResult.value)
      .resize(TARGET_WIDTH, TARGET_HEIGHT, { fit: "fill" })
      .png()
      .toBuffer();
    const baseStats = await sharp(base).stats();
    const baseBrightness = baseStats.channels.slice(0, 3)
      .reduce((sum, channel) => sum + channel.mean, 0) / 3;
    if (baseBrightness < 5) {
      throw new Error("NASA Blue Marble response appears blank or black; refusing to replace the working globe texture");
    }

    let output = base;
    let satelliteOverlay = "unavailable";
    let overlayReason = "";

    if (overlayResult.status === "fulfilled") {
      try {
        const overlay = await sharp(overlayResult.value)
          .resize(TARGET_WIDTH, TARGET_HEIGHT, { fit: "fill" })
          .png()
          .toBuffer();

        const stats = await sharp(overlay).stats();
        const alphaChannel = stats.channels.length === 4 ? stats.channels[3] : undefined;
        const overlayBrightness = stats.channels.slice(0, 3)
          .reduce((sum, channel) => sum + channel.mean, 0) / 3;
        const hasVisiblePixels = (!alphaChannel || alphaChannel.max > 0) && overlayBrightness > 3;

        if (hasVisiblePixels) {
          output = await sharp(base)
            .composite([{ input: overlay, blend: "over" }])
            .png()
            .toBuffer();
          satelliteOverlay = "applied";
        } else {
          overlayReason = "NASA MODIS returned an empty, transparent or near-black image for its default date";
        }
      } catch (error) {
        overlayReason = error instanceof Error ? error.message : "MODIS overlay could not be composited";
      }
    } else {
      overlayReason = overlayResult.reason instanceof Error
        ? overlayResult.reason.message
        : "NASA MODIS overlay request failed";
    }

    return new Response(new Uint8Array(output), {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Content-Length": String(output.byteLength),
        "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600",
        "X-Imagery-Source": "NASA GIBS",
        "X-Satellite-Overlay": satelliteOverlay,
        "X-Base-Layer": "BlueMarble_ShadedRelief_Bathymetry",
        "X-Satellite-Layer": "MODIS_Terra_CorrectedReflectance_TrueColor",
        "X-Texture-Width": String(TARGET_WIDTH),
        "X-Texture-Height": String(TARGET_HEIGHT),
        ...(overlayReason ? { "X-Satellite-Overlay-Note": overlayReason.slice(0, 240) } : {})
      }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown NASA imagery error";
    return Response.json(
      { error: message, source: "NASA GIBS", fallback: "Blue Marble client texture" },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}
