export type EarthEvent = {
  id: string; title: string; category: string; categoryTitle: string;
  status: "open" | "closed" | "demo"; date: string;
  latitude: number; longitude: number; source: "NASA EONET" | "DEMO DATA";
  url?: string;
};
export type EventsPayload = {
  events: EarthEvent[]; source: "NASA EONET" | "DEMO DATA";
  fetchedAt: string; notice?: string;
};