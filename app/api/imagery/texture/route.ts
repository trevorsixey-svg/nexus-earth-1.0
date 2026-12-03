import sharp from "sharp";
import {
  buildNasaBaseTextureUrl,
  buildNasaSatelliteOverlayUrl,
  isNoDataPixel
} from "@/lib/imagery";

export const runtime = "nodejs";
export const revalidate = 0;
export const maxDuration = 10;

const IMAGE_TIMEOUT_MS = 6500;
const TARGET_WIDTH = 1024;
const TARGET_HEIGHT = 512;
const OVERLAY_LOOKBACK_DAYS = [2, 3, 4, 5];

async function fetchNasaImage(url: string, label: string): Promise<Buffer> {
  const response = await fetch(url, {
    headers: { Accept: "image/png,image/jpeg" },
    signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
    next: { revalidate: 3600 }
  });

  if (!response.ok) {
    throw new Error(label + " returned HTTP " + response.status);
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("image/")) {
    throw new Error(label + " did not return an image (content-type: " + (contentType || "missing") + ")");
  }

  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.byteLength < 8_000) {
    throw new Error(label + " returned an unexpectedly small image (" + bytes.byteLength + " bytes)");
  }

  const metadata = await sharp(bytes).metadata();
  if (!metadata.width || !metadata.height || metadata.width < 256 || metadata.height < 128) {
    throw new Error(label + " returned invalid image dimensions");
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

async function inspectOverlay(bytes: Buffer): Promise<{
  image: Buffer;
  coverage: number;
  visibleBrightness: number;
}> {
  const resized = await sharp(bytes)
    .resize(TARGET_WIDTH, TARGET_HEIGHT, { fit: "fill" })
    .png()
    .toBuffer();

  // Decode to RGBA so both transparent gaps and opaque-black no-data pixels
  // can be removed before compositing the MODIS swaths over Blue Marble.
  const { data, info } = await sharp(resized)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  let visiblePixels = 0;
  let brightnessTotal = 0;

  for (let index = 0; index < data.length; index += 4) {
    const red = data[index];
    const green = data[index + 1];
    const blue = data[index + 2];
    const alpha = data[index + 3];

    if (isNoDataPixel(red, green, blue, alpha)) {
      data[index + 3] = 0;
      continue;
    }

    visiblePixels += 1;
    brightnessTotal += (red + green + blue) / 3;
  }

  const totalPixels = info.width * info.height;
  const image = await sharp(data, {
    raw: {
      width: info.width,
      height: info.height,
      channels: 4
    }
  }).png().toBuffer();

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
    const overlayPromises = overlayDates.map(date =>
      fetchNasaImage(buildNasaSatelliteOverlayUrl(date), "NASA MODIS Terra " + date)
    );

    const [baseResult, ...overlayResults] = await Promise.allSettled([
      basePromise,
      ...overlayPromises
    ]);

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

    for (let index = 0; index < overlayResults.length; index += 1) {
      const date = overlayDates[index];
      const result = overlayResults[index];

      if (result.status === "rejected") {
        overlayReason = result.reason instanceof Error
          ? result.reason.message
          : "NASA MODIS Terra request failed for " + date;
        continue;
      }

      try {
        const inspected = await inspectOverlay(result.value);

        // Accept partial satellite coverage; transparent/no-data gaps reveal
        // the underlying Blue Marble base instead of rendering black stripes.
        const hasVisiblePixels =
          inspected.coverage >= 0.0005 &&
          inspected.visibleBrightness > 4;

        if (!hasVisiblePixels) {
          overlayReason =
            "MODIS Terra " + date +
            " returned insufficient visible coverage (" +
            (inspected.coverage * 100).toFixed(3) + "% of the globe)";
          continue;
        }

        output = await sharp(base)
          .composite([{ input: inspected.image, blend: "over" }])
          .png()
          .toBuffer();
        satelliteOverlay = "applied";
        satelliteDate = date;
        overlayReason = "";
        break;
      } catch (error) {
        overlayReason = error instanceof Error
          ? error.message
          : "MODIS Terra overlay could not be inspected for " + date;
      }
    }

    return new Response(new Uint8Array(output), {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Content-Length": String(output.byteLength),
        "Cache-Control": "no-store",
        "X-Imagery-Source": "NASA GIBS",
        "X-Satellite-Overlay": satelliteOverlay,
        "X-Satellite-Overlay-Date": satelliteDate,
        "X-Satellite-Overlay-Note": overlayReason.slice(0, 240),
        "X-Base-Layer": "BlueMarble_ShadedRelief_Bathymetry",
        "X-Satellite-Layer": "MODIS_Terra_CorrectedReflectance_TrueColor",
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
