"use client";

import { useEffect, useRef, useState } from "react";
import type { EarthEvent } from "@/lib/types";
import { buildNasaEarthTileUrl } from "@/lib/imagery";

type Props = {
  events: EarthEvent[];
  selectedId: string | null;
  onSelect: (event: EarthEvent) => void;
  imageryMode: "blue-marble" | "nasa-satellite";
  satelliteTileUrlTemplate: string | null;
};

type GlobeInstance = InstanceType<typeof import("globe.gl").default>;

const asEarthEvent = (value: object): EarthEvent => value as EarthEvent;

const colors: Record<string, string> = {
  wildfires: "#ff8a4c",
  severeStorms: "#a78bfa",
  volcanoes: "#fb7185",
  floods: "#38bdf8",
  seaLakeIce: "#bae6fd",
  earthquakes: "#facc15"
};

export default function EarthGlobe({ events, selectedId, onSelect, imageryMode, satelliteTileUrlTemplate }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [globeReady, setGlobeReady] = useState(false);
  const globe = useRef<GlobeInstance | null>(null);
  const callback = useRef(onSelect);
  callback.current = onSelect;

  useEffect(() => {
    let instance: GlobeInstance | null = null;
    let observer: ResizeObserver | undefined;
    let disposed = false;

    import("globe.gl")
      .then(({ default: Globe }) => {
        if (disposed || !host.current) return;

        instance = new Globe(host.current);
        instance
          .backgroundColor("rgba(0,0,0,0)")
          .showAtmosphere(true)
          .atmosphereColor("#48a8ff")
          .atmosphereAltitude(0.19)
          .globeImageUrl("https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg")
          .bumpImageUrl("https://unpkg.com/three-globe/example/img/earth-topology.png")
          .pointsData(events)
          .pointLat((value: object) => asEarthEvent(value).latitude)
          .pointLng((value: object) => asEarthEvent(value).longitude)
          .pointAltitude((value: object) => asEarthEvent(value).id === selectedId ? 0.16 : 0.075)
          .pointRadius((value: object) => asEarthEvent(value).id === selectedId ? 0.48 : 0.25)
          .pointColor((value: object) => { const event = asEarthEvent(value); return event.id === selectedId ? "#fff" : (colors[event.category] ?? "#5eead4"); })
          .pointLabel((value: object) => { const event = asEarthEvent(value); return `${escapeHtml(event.title)}<br/>${escapeHtml(event.categoryTitle)} · ${escapeHtml(event.source)}`; }
          )
          .onPointClick((value: object) => callback.current(asEarthEvent(value)));

        instance.pointOfView({ lat: 15, lng: 5, altitude: 2.25 }, 0);
        instance.controls().autoRotate = true;
        instance.controls().autoRotateSpeed = 0.22;
        instance.controls().enableDamping = true;
        globe.current = instance;
        setGlobeReady(true);

        observer = new ResizeObserver(([entry]) => {
          if (entry && instance) {
            instance.width(entry.contentRect.width).height(entry.contentRect.height);
          }
        });
        observer.observe(host.current);
      })
      .catch((error: unknown) => {
        console.error("Globe initialisation failed", error);
      });

    const focus = (event: Event) => {
      const detail = (event as CustomEvent<EarthEvent>).detail;
      if (globe.current && detail) {
        globe.current.pointOfView(
          { lat: detail.latitude, lng: detail.longitude, altitude: 1.25 },
          1000
        );
      }
    };
    window.addEventListener("nexus-focus", focus);

    return () => {
      disposed = true;
      window.removeEventListener("nexus-focus", focus);
      observer?.disconnect();
      globe.current = null;
      setGlobeReady(false);
    };
    // The globe is mounted once; data and selection are updated by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    globe.current?.pointsData(events);
  }, [events]);

  useEffect(() => {
    const instance = globe.current;
    if (!globeReady || !instance) return;

    if (imageryMode === "nasa-satellite" && satelliteTileUrlTemplate) {
      instance.globeTileEngineUrl((x, y, level) =>
        buildNasaEarthTileUrl(satelliteTileUrlTemplate, x, y, level)
      );
    } else {
      // Globe.GL accepts a falsy value to disable its tile engine; its current TypeScript declaration omits null.
      instance.globeTileEngineUrl(null as unknown as (x: number, y: number, level: number) => string);
    }

    instance.globeTileEngineClearCache();
  }, [globeReady, imageryMode, satelliteTileUrlTemplate]);

  useEffect(() => {
    if (globe.current) {
      globe.current
        .pointAltitude((value: object) => asEarthEvent(value).id === selectedId ? 0.16 : 0.075)
        .pointRadius((value: object) => asEarthEvent(value).id === selectedId ? 0.48 : 0.25)
        .pointColor((value: object) => { const event = asEarthEvent(value); return event.id === selectedId ? "#fff" : (colors[event.category] ?? "#5eead4"); });
    }
  }, [selectedId]);

  return <div className="globe-host" ref={host} aria-label="Interactive three-dimensional Earth globe" />;
}

function escapeHtml(value: string): string {
  const entities: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  };
  return value.replace(/[&<>"']/g, char => entities[char] ?? char);
}
