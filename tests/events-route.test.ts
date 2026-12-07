import { afterEach, describe, expect, it, vi } from "vitest";

import { GET } from "../app/api/events/route";

afterEach(() => {
  vi.unstubAllGlobals();
});

const eonetEvent = {
  id: "EONET-TEST",
  title: "Test wildfire",
  categories: [{ id: "wildfires", title: "Wildfires" }],
  sources: [{ url: "https://example.org/events/EONET-TEST" }],
  geometry: [
    {
      type: "Point",
      date: "2026-12-01T00:00:00Z",
      coordinates: [-120, 39]
    }
  ]
};

const usgsFeature = {
  id: "USGS-TEST",
  properties: {
    title: "Test earthquake",
    time: Date.UTC(2026, 11, 1),
    mag: 3.1,
    url: "https://earthquake.usgs.gov/earthquakes/eventpage/USGS-TEST",
    place: "Test region"
  },
  geometry: { type: "Point", coordinates: [36.8, -1.3, 10] }
};

describe("NEXUS EARTH event API", () => {
  it("returns NASA EONET events and reports secondary-provider failure", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ events: [eonetEvent] }), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ features: [] }), {
        status: 200,
        headers: { "Content-Type": "application/geo+json" }
      }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET(new Request("https://nexus.test/api/events?days=30"));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.source).toBe("NASA EONET");
    expect(payload.events).toHaveLength(1);
    expect(payload.events[0].url).toBe("https://example.org/events/EONET-TEST");
    expect(payload.notice).toContain("secondary USGS earthquake feed");
    expect(String(fetchMock.mock.calls[0][0])).toContain("days=30");
  });

  it("falls back to bounded USGS records when the NASA payload exceeds the size limit", async () => {
    const oversized = new Response("{}", {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Length": String(10 * 1024 * 1024 + 1)
      }
    });
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(oversized)
      .mockResolvedValueOnce(new Response(JSON.stringify({ features: [usgsFeature] }), {
        status: 200,
        headers: { "Content-Type": "application/geo+json" }
      }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET(new Request("https://nexus.test/api/events"));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.source).toBe("USGS");
    expect(payload.events).toHaveLength(1);
    expect(payload.notice).toContain("10 MB limit");
  });

  it("uses clearly labelled demo records when both providers fail", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("provider unavailable"));
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET(new Request("https://nexus.test/api/events"));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.source).toBe("DEMO DATA");
    expect(payload.events.length).toBeGreaterThan(0);
    expect(payload.notice).toContain("Illustrative records");
  });
});
