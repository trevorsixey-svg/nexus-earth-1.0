import { NextResponse } from "next/server";
import { DEMO_EVENTS, normaliseEonetEvent } from "@/lib/events";
import type { EarthEvent } from "@/lib/types";

export const revalidate = 900;

export async function GET() {
  try {
    const response = await fetch("https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=40&days=90", {
      next:{revalidate:900}, signal:AbortSignal.timeout(9000),
      headers:{accept:"application/json"}
    });
    if (!response.ok) throw new Error(`NASA EONET returned HTTP ${response.status}`);
    const payload = await response.json() as {events?: unknown[]};
    const events = (payload.events ?? []).map(normaliseEonetEvent)
      .filter((event): event is EarthEvent => event !== null);
    if (!events.length) throw new Error("No mappable event coordinates returned");
    return NextResponse.json({events,source:"NASA EONET",fetchedAt:new Date().toISOString()}, {
      headers:{"Cache-Control":"public, s-maxage=900, stale-while-revalidate=3600"}
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Unknown provider error";
    return NextResponse.json({
      events:DEMO_EVENTS,source:"DEMO DATA",fetchedAt:new Date().toISOString(),
      notice:`NASA EONET live feed is temporarily unavailable (${reason}). Illustrative records are shown; they are not current observations.`
    }, {headers:{"Cache-Control":"public, s-maxage=120, stale-while-revalidate=300"}});
  }
}