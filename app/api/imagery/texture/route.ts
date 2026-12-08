import sharp from "sharp";
import {
  buildNasaBaseTextureUrl,
  buildNasaOpaqueNoDataMaskUrl,
  buildNasaSatelliteOverlayUrl,
  isValidModisObservationPixel
} from "@/lib/imagery";

export const runtime = "nodejs";
export const revalidate = 0;
export const maxDuration = 10;

const IMAGE_TIMEOUT_MS = 6500;
const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 16_777_216;
const TARGET_WIDTH = 1024;
const TARGET_HEIGHT = 512;
const OVERLAY_LOOKBACK_DAYS = [2, 3, 4, 5];

async function readBoundedImage(response: Response, label: string): Promise<Buffer> {
  const contentLength = Number(response.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_IMAGE_BYTES) {
    throw new Error(label + " exceeded the 12 MB image limit");
  }
  if (!response.body) throw new Error(label + " returned an empty response body");

  const reader = response.body.getReader();
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_IMAGE_BYTES) {
        await reader.cancel().catch(() => undefined);
        throw new Error(label + " exceeded the 12 MB image limit");
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }

  if (totalBytes < 8_000) {
    throw new Error(label + " returned an unexpectedly small image (" + totalBytes + " bytes)");
  }
  return Buffer.concat(chunks, totalBytes);
}

async function fetchNasaImage(url: string, label: string): Promise<Buffer> {
  const response = await fetch(url, {
    headers: { Accept: "image/png,image/jpeg" },
    signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
    next: { revalidate: 3600 }
  });

  if (!response.ok) {
    throw new Error(label + " returned HTTP " + response.status);
  }

  const contentType = (response.headers.get("content-type") ?? "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  if (contentType !== "image/png" && contentType !== "image/jpeg") {
    throw new Error(label + " did not return a supported PNG or JPEG image (content-type: " + (contentType || "missing") + ")");
  }

  const bytes = await readBoundedImage(response, label);
  const metadata = await sharp(bytes, { limitInputPixels: MAX_IMAGE_PIXELS }).metadata();
  if (!metadata.width || !metadata.height || metadata.width < 256 || metadata.height < 128 ||
      metadata.width * metadata.height > MAX_IMAGE_PIXELS) {
    throw new Error(label + " returned invalid or oversized image dimensions");
  }

  return bytes;
}

function recentProcessedDates(): string[] {
  const today = new Date();
  return OVERLAY_LOOKBACK_DAYS.map(daysAgo => {
    const date = new Date(Date.UTC(
      today.getUTCFullYear(),
      today.getUTCMonth(),
      today.getUTCDate() - daysAgo
    ));
    return date.toISOString().slice(0, 10);
  });
}

async function applyNoDataMask(
  overlayBytes: Buffer,
  maskBytes: Buffer
): Promise<{
  image: Buffer;
  coverage: number;
  visibleBrightness: number;
}> {
  // Decode both WMS responses to the same equirectangular pixel grid.
  const overlay = await sharp(overlayBytes, { limitInputPixels: MAX_IMAGE_PIXELS })
    .resize(TARGET_WIDTH, TARGET_HEIGHT, { fit: "fill" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const mask = await sharp(maskBytes, { limitInputPixels: MAX_IMAGE_PIXELS })
    .resize(TARGET_WIDTH, TARGET_HEIGHT, { fit: "fill" })
    // Keep the WMS alpha channel: with TRANSPARENT=true, NASA encodes
    // missing-data areas as transparent pixels in the no-data mask.
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  if (overlay.info.width !== mask.info.width ||
      overlay.info.height !== mask.info.height ||
      mask.info.channels < 3) {
    throw new Error("NASA MODIS imagery and no-data mask dimensions do not match");
  }

  const pixels = overlay.data;
  const maskPixels = mask.data;
  const maskChannels = mask.info.channels;

  let visiblePixels = 0;
  let brightnessTotal = 0;

  for (let pixel = 0; pixel < TARGET_WIDTH * TARGET_HEIGHT; pixel += 1) {
    const overlayIndex = pixel * 4;
    const maskIndex = pixel * maskChannels;

    const maskAlpha = maskPixels[maskIndex + 3];
    const validObservation = maskAlpha > 16 && isValidModisObservationPixel(
      maskPixels[maskIndex],
      maskPixels[maskIndex + 1],
      maskPixels[maskIndex + 2]
    );

    if (!validObservation) {
      // The official NASA mask, not an RGB brightness guess, decides which
      // pixels are missing. Preserve real dark ocean and night-time pixels.
      pixels[overlayIndex + 3] = 0;
      continue;
    }

    if (pixels[overlayIndex + 3] > 16) {
      visiblePixels += 1;
      brightnessTotal += (
        pixels[overlayIndex] +
        pixels[overlayIndex + 1] +
        pixels[overlayIndex + 2]
      ) / 3;
    }
  }

  const image = await sharp(pixels, {
    raw: {
      width: TARGET_WIDTH,
      height: TARGET_HEIGHT,
      channels: 4
    }
  }).png().toBuffer();

  const totalPixels = TARGET_WIDTH * TARGET_HEIGHT;
  return {
    image,
    coverage: totalPixels ? visiblePixels / totalPixels : 0,
    visibleBrightness: visiblePixels ? brightnessTotal / visiblePixels : 0
  };
}

export async function GET() {
  try {
    const overlayDates = recentProcessedDates();
    const basePromise = fetchNasaImage(buildNasaBaseTextureUrl(), "NASA Blue Marble");

    // Request the no-data mask as an opaque PNG. NASA documents RGB 0,0,0
    // as valid observations; TRANSPARENT=true would erase those black RGB
    // values into alpha=0 before our pixel classifier can inspect them.
    const datePromises = overlayDates.map(async date => {
      const [overlay, mask] = await Promise.allSettled([
        fetchNasaImage(buildNasaSatelliteOverlayUrl(date), "NASA MODIS Terra " + date),
        fetchNasaImage(buildNasaOpaqueNoDataMaskUrl(date), "NASA MODIS Terra no-data mask " + date)
      ]);
      return { date, overlay, mask };
    });

    const [baseResults, dateResults] = await Promise.all([
      Promise.allSettled([basePromise]),
      Promise.all(datePromises)
    ]);

    const baseResult = baseResults[0];
    if (baseResult.status === "rejected") {
      throw new Error(
        "Base globe image unavailable: " +
        (baseResult.reason instanceof Error ? baseResult.reason.message : "NASA request failed")
      );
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
    let satelliteDate = "";
    let overlayReason = "No usable MODIS Terra swath was found in the latest processed dates";

    for (const candidate of dateResults) {
      if (candidate.overlay.status === "rejected") {
        overlayReason = candidate.overlay.reason instanceof Error
          ? candidate.overlay.reason.message
          : "NASA MODIS Terra request failed for " + candidate.date;
        continue;
      }

      if (candidate.mask.status === "rejected") {
        overlayReason = candidate.mask.reason instanceof Error
          ? candidate.mask.reason.message
          : "NASA MODIS Terra no-data mask failed for " + candidate.date;
        continue;
      }

      try {
        const inspected = await applyNoDataMask(
          candidate.overlay.value,
          candidate.mask.value
        );

        const hasVisiblePixels =
          inspected.coverage >= 0.0005 &&
          inspected.visibleBrightness > 4;

        if (!hasVisiblePixels) {
          overlayReason =
            "MODIS Terra " + candidate.date +
            " returned insufficient valid coverage (" +
            (inspected.coverage * 100).toFixed(3) + "% of the globe)";
          continue;
        }

        output = await sharp(base)
          .composite([{ input: inspected.image, blend: "over" }])
          .png()
          .toBuffer();
        satelliteOverlay = "applied";
        satelliteDate = candidate.date;
        overlayReason = "";
        break;
      } catch (error) {
        overlayReason = error instanceof Error
          ? error.message
          : "MODIS Terra imagery and no-data mask could not be combined for " + candidate.date;
      }
    }

    return new Response(new Uint8Array(output), {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Content-Length": String(output.byteLength),
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        "X-Content-Type-Options": "nosniff",
        "X-Imagery-Source": "NASA GIBS",
        "X-Satellite-Overlay": satelliteOverlay,
        "X-Satellite-Overlay-Date": satelliteDate,
        "X-Satellite-Overlay-Note": overlayReason.slice(0, 240),
        "X-Base-Layer": "BlueMarble_ShadedRelief_Bathymetry",
        "X-Satellite-Layer": "MODIS_Terra_CorrectedReflectance_TrueColor",
        "X-Satellite-Mask-Layer": "MODIS_Terra_Data_No_Data",
        "X-Texture-Width": String(TARGET_WIDTH),
        "X-Texture-Height": String(TARGET_HEIGHT)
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
