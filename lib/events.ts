import type { EarthEvent } from "./types";

export const DEMO_EVENTS: EarthEvent[] = [
  {id:"demo-fire-1",title:"Illustrative wildfire activity — Western North America",category:"wildfires",categoryTitle:"Wildfires",status:"demo",date:"2026-12-01",latitude:39.2,longitude:-120.4,source:"DEMO DATA"},
  {id:"demo-storm-1",title:"Illustrative storm system — North Atlantic",category:"severeStorms",categoryTitle:"Severe storms",status:"demo",date:"2026-11-29",latitude:38.5,longitude:-48,source:"DEMO DATA"},
  {id:"demo-volcano-1",title:"Illustrative volcanic activity — South Pacific",category:"volcanoes",categoryTitle:"Volcanoes",status:"demo",date:"2026-11-27",latitude:-15.2,longitude:-173.8,source:"DEMO DATA"},
  {id:"demo-flood-1",title:"Illustrative flood monitoring area — East Africa",category:"floods",categoryTitle:"Floods",status:"demo",date:"2026-11-25",latitude:-1.29,longitude:36.82,source:"DEMO DATA"},
  {id:"demo-ice-1",title:"Illustrative sea ice monitoring — Arctic Ocean",category:"seaLakeIce",categoryTitle:"Sea & ice",status:"demo",date:"2026-11-22",latitude:82,longitude:25,source:"DEMO DATA"}
];

const MAX_GEOMETRY_POINTS = 5_000;

function safeText(value: unknown, fallback: string, maxLength: number): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLength) : fallback;
}

function safeExternalUrl(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > 2_048) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password
      ? url.toString()
      : undefined;
  } catch {
    return undefined;
  }
}

function safeIsoDate(value: unknown): string {
  if (typeof value !== "string" || value.length > 80) return "";
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && Math.abs(timestamp) <= 8.64e15
    ? new Date(timestamp).toISOString()
    : "";
}

function safeCategoryId(value: unknown): string {
  const category = safeText(value, "other", 40);
  return /^[A-Za-z0-9_-]+$/.test(category) ? category : "other";
}

export function filterEvents(events: EarthEvent[], category: string): EarthEvent[] {
  return category === "all" ? events : events.filter(e => e.category === category);
}

function representativeCoordinate(value: unknown): [number, number] | null {
  if (!value || typeof value !== "object") return null;
  const geometry = value as Record<string, unknown>;
  const type = String(geometry.type ?? "");
  const coordinates = geometry.coordinates;
  if (!Array.isArray(coordinates)) return null;
  const points: unknown[] = [];
  const collect = (value: unknown, depth = 0): void => {
    if (!Array.isArray(value) || depth > 8 || points.length >= MAX_GEOMETRY_POINTS) return;
    if (value.length >= 2 && typeof value[0] === "number" && typeof value[1] === "number") {
      points.push(value);
      return;
    }
    for (const child of value.slice(0, MAX_GEOMETRY_POINTS - points.length)) {
      collect(child, depth + 1);
    }
  };
  if (type === "Point") points.push(coordinates);
  else collect(coordinates);
  const valid = points
    .map(point => point as number[])
    .filter(point => Number.isFinite(point[0]) && Number.isFinite(point[1]) &&
      Math.abs(point[1]) <= 90 && Math.abs(point[0]) <= 180);
  if (!valid.length) return null;
  const longitude = valid.reduce((sum, point) => sum + point[0], 0) / valid.length;
  const latitude = valid.reduce((sum, point) => sum + point[1], 0) / valid.length;
  return [longitude, latitude];
}

export function normaliseEonetEvent(raw: unknown): EarthEvent | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Record<string, unknown>;
  const geometry = Array.isArray(item.geometry) ? item.geometry as Record<string, unknown>[] : [];
  let latest: Record<string, unknown> | undefined;
  let coordinate: [number, number] | null = null;
  for (const candidate of [...geometry].reverse()) {
    const point = representativeCoordinate(candidate);
    if (point) {
      latest = candidate;
      coordinate = point;
      break;
    }
  }
  if (!latest || !coordinate) return null;
  const categories = Array.isArray(item.categories) ? item.categories as Record<string, unknown>[] : [];
  const sources = Array.isArray(item.sources) ? item.sources as Record<string, unknown>[] : [];
  const category = categories[0] ?? {};
  return {
    id: safeText(item.id, "unknown", 120),
    title: safeText(item.title, "Untitled Earth event", 240),
    category: safeCategoryId(category.id),
    categoryTitle: safeText(category.title, "Other", 80),
    status: item.closed ? "closed" : "open",
    date: safeIsoDate(latest.date),
    longitude: coordinate[0],
    latitude: coordinate[1],
    source: "NASA EONET",
    url: safeExternalUrl(sources[0]?.url),
    description: typeof item.description === "string" ? item.description.slice(0, 1_000) : undefined,
    magnitude: typeof item.magnitudeValue === "number" && Number.isFinite(item.magnitudeValue)
      ? item.magnitudeValue
      : undefined,
    magnitudeUnit: typeof item.magnitudeUnit === "string" ? safeText(item.magnitudeUnit, "", 40) : undefined
  };
}


export function normaliseUsgsFeature(raw: unknown): EarthEvent | null {
  if (!raw || typeof raw !== "object") return null;
  const feature = raw as Record<string, unknown>;
  const properties = feature.properties && typeof feature.properties === "object"
    ? feature.properties as Record<string, unknown>
    : {};
  const geometry = feature.geometry && typeof feature.geometry === "object"
    ? feature.geometry as Record<string, unknown>
    : {};
  const coordinates = Array.isArray(geometry.coordinates) ? geometry.coordinates : [];
  const longitude = coordinates[0];
  const latitude = coordinates[1];
  if (typeof latitude !== "number" || typeof longitude !== "number" ||
      !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  const timestamp = Number(properties.time);
  const validTimestamp = Number.isFinite(timestamp) && Math.abs(timestamp) <= 8.64e15;
  return {
    id: safeText(feature.id ?? properties.code, "usgs-unknown", 120),
    title: safeText(properties.title, "Earthquake event", 240),
    category: "earthquakes",
    categoryTitle: "Earthquakes",
    status: "open",
    date: validTimestamp ? new Date(timestamp).toISOString() : "",
    latitude,
    longitude,
    source: "USGS",
    url: safeExternalUrl(properties.url),
    description: typeof properties.place === "string" ? properties.place.slice(0, 240) : undefined,
    magnitude: typeof properties.mag === "number" && Number.isFinite(properties.mag)
      ? properties.mag
      : undefined,
    magnitudeUnit: "magnitude"
  };
}
