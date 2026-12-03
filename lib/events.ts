import type { EarthEvent } from "./types";

export const DEMO_EVENTS: EarthEvent[] = [
  {id:"demo-fire-1",title:"Illustrative wildfire activity — Western North America",category:"wildfires",categoryTitle:"Wildfires",status:"demo",date:"2026-12-01",latitude:39.2,longitude:-120.4,source:"DEMO DATA"},
  {id:"demo-storm-1",title:"Illustrative storm system — North Atlantic",category:"severeStorms",categoryTitle:"Severe storms",status:"demo",date:"2026-11-29",latitude:38.5,longitude:-48,source:"DEMO DATA"},
  {id:"demo-volcano-1",title:"Illustrative volcanic activity — South Pacific",category:"volcanoes",categoryTitle:"Volcanoes",status:"demo",date:"2026-11-27",latitude:-15.2,longitude:-173.8,source:"DEMO DATA"},
  {id:"demo-flood-1",title:"Illustrative flood monitoring area — East Africa",category:"floods",categoryTitle:"Floods",status:"demo",date:"2026-11-25",latitude:-1.29,longitude:36.82,source:"DEMO DATA"},
  {id:"demo-ice-1",title:"Illustrative sea ice monitoring — Arctic Ocean",category:"seaLakeIce",categoryTitle:"Sea & ice",status:"demo",date:"2026-11-22",latitude:82,longitude:25,source:"DEMO DATA"}
];

export function filterEvents(events: EarthEvent[], category: string): EarthEvent[] {
  return category === "all" ? events : events.filter(e => e.category === category);
}

function representativeCoordinate(geometry: Record<string, unknown>): [number, number] | null {
  const type = String(geometry.type ?? "");
  const coordinates = geometry.coordinates;
  if (!Array.isArray(coordinates)) return null;
  const points: unknown[] = [];
  const collect = (value: unknown): void => {
    if (!Array.isArray(value)) return;
    if (value.length >= 2 && typeof value[0] === "number" && typeof value[1] === "number") {
      points.push(value);
      return;
    }
    value.forEach(collect);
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
  const url = typeof sources[0]?.url === "string" ? String(sources[0].url) : undefined;
  return {
    id: String(item.id ?? "unknown"),
    title: String(item.title ?? "Untitled Earth event"),
    category: String(category.id ?? "other"),
    categoryTitle: String(category.title ?? "Other"),
    status: item.closed ? "closed" : "open",
    date: String(latest.date ?? ""),
    longitude: coordinate[0],
    latitude: coordinate[1],
    source: "NASA EONET",
    url,
    description: typeof item.description === "string" ? item.description : undefined,
    magnitude: typeof item.magnitudeValue === "number" ? item.magnitudeValue : undefined,
    magnitudeUnit: typeof item.magnitudeUnit === "string" ? item.magnitudeUnit : undefined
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
  const longitude = Number(coordinates[0]);
  const latitude = Number(coordinates[1]);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  const timestamp = Number(properties.time);
  return {
    id: String(feature.id ?? properties.code ?? "usgs-unknown"),
    title: String(properties.title ?? "Earthquake event"),
    category: "earthquakes",
    categoryTitle: "Earthquakes",
    status: "open",
    date: Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : "",
    latitude,
    longitude,
    source: "USGS",
    url: typeof properties.url === "string" ? properties.url : undefined,
    description: typeof properties.place === "string" ? properties.place : undefined,
    magnitude: typeof properties.mag === "number" ? properties.mag : undefined,
    magnitudeUnit: "magnitude"
  };
}
