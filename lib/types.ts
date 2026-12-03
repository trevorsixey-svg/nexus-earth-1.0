export type EventSource = "NASA EONET" | "USGS" | "DEMO DATA";

export type EarthEvent = {
  id: string;
  title: string;
  category: string;
  categoryTitle: string;
  status: "open" | "closed" | "demo";
  date: string;
  latitude: number;
  longitude: number;
  source: EventSource;
  url?: string;
  description?: string;
  magnitude?: number;
  magnitudeUnit?: string;
};

export type EventsPayload = {
  events: EarthEvent[];
  source: EventSource;
  fetchedAt: string;
  notice?: string;
};

export type ImageryPayload = {
  source: "NASA GIBS";
  date: string;
  tileUrlTemplate: string;
  worldviewUrl: string;
  layer: string;
  notice: string;
};