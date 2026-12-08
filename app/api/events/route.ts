import { NextResponse } from "next/server";
import { DEMO_EVENTS, normaliseEonetEvent, normaliseUsgsFeature } from "@/lib/events";
import type { EarthEvent } from "@/lib/types";

export const revalidate = 900;

const MAX_PROVIDER_RESPONSE_BYTES = 10 * 1024 * 1024;
const MAX_MAPPABLE_EVENTS = 500;

async function readJsonLimited<T>(response: Response, label: string): Promise<T> {
  const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
  if (!contentType.includes("json")) {
    throw new Error(label + " returned an unsupported content type");
  }
  const contentLength = Number(response.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_PROVIDER_RESPONSE_BYTES) {
    throw new Error(label + " response exceeded the 10 MB limit");
  }

  if (!response.body) throw new Error(label + " response body was empty");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_PROVIDER_RESPONSE_BYTES) {
        await reader.cancel().catch(() => undefined);
        throw new Error(label + " response exceeded the 10 MB limit");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as T;
  } catch {
    throw new Error(label + " returned invalid JSON");
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const requestedDays = Number(url.searchParams.get("days") ?? "90");
  const days = [30, 90, 180].includes(requestedDays) ? requestedDays : 90;

  const eonetRequest = fetch(
    `https://eonet.gsfc.nasa.gov/api/v3/events?status=all&limit=60&days=${days}`,
    { next: { revalidate: 900 }, signal: AbortSignal.timeout(6500), headers: { accept: "application/json" } }
  ).then(async response => {
    if (!response.ok) throw new Error(`NASA EONET returned HTTP ${response.status}`);
    const payload = await readJsonLimited<{ events?: unknown[] }>(response, "NASA EONET");
    const records = Array.isArray(payload.events) ? payload.events.slice(0, MAX_MAPPABLE_EVENTS) : [];
    const events = records.map(normaliseEonetEvent)
      .filter((event): event is EarthEvent => event !== null);
    if (!events.length) throw new Error("NASA EONET returned no mappable event coordinates");
    return events;
  });

  const usgsRequest = fetch(
    "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_week.geojson",
    { next: { revalidate: 900 }, signal: AbortSignal.timeout(6500), headers: { accept: "application/geo+json, application/json" } }
  ).then(async response => {
    if (!response.ok) throw new Error(`USGS returned HTTP ${response.status}`);
    const payload = await readJsonLimited<{ features?: unknown[] }>(response, "USGS");
    const records = Array.isArray(payload.features) ? payload.features.slice(0, MAX_MAPPABLE_EVENTS) : [];
    const events = records.map(normaliseUsgsFeature)
      .filter((event): event is EarthEvent => event !== null);
    if (!events.length) throw new Error("USGS returned no mappable earthquake records");
    return events;
  });

  const [eonet, usgs] = await Promise.allSettled([eonetRequest, usgsRequest]);
  if (eonet.status === "fulfilled") {
    return NextResponse.json({
      events: eonet.value,
      source: "NASA EONET",
      fetchedAt: new Date().toISOString(),
      notice: usgs.status === "rejected" ? "NASA EONET is connected. The secondary USGS earthquake feed is currently unavailable." : undefined
    }, { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600" } });
  }

  if (usgs.status === "fulfilled") {
    return NextResponse.json({
      events: usgs.value,
      source: "USGS",
      fetchedAt: new Date().toISOString(),
      notice: `NASA EONET could not be reached (${eonet.reason instanceof Error ? eonet.reason.message : "provider unavailable"}). Showing live USGS earthquake records as a secondary data source.`
    }, { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600" } });
  }

  const eonetReason = eonet.reason instanceof Error ? eonet.reason.message : "unavailable";
  const usgsReason = usgs.reason instanceof Error ? usgs.reason.message : "unavailable";
  return NextResponse.json({
    events: DEMO_EVENTS,
    source: "DEMO DATA",
    fetchedAt: new Date().toISOString(),
    notice: `Live providers are temporarily unavailable (NASA EONET: ${eonetReason}; USGS: ${usgsReason}). Illustrative records are shown and are not current observations.`
  }, { headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300" } });
}