"use client";

import { useEffect, useRef, useState } from "react";
import type { EarthEvent } from "@/lib/types";
import { BLUE_MARBLE_TEXTURE_URL } from "@/lib/imagery";

type ImageryStatus = "base" | "loading" | "ready" | "fallback";
type RendererStatus = "initializing" | "ready" | "error";

type Props = {
  events: EarthEvent[];
  selectedId: string | null;
  onSelect: (event: EarthEvent) => void;
  imageryMode: "blue-marble" | "nasa-satellite";
  satelliteImageUrl: string | null;
  onImageryStatus: (status: ImageryStatus, detail?: string) => void;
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

export default function EarthGlobe({
  events,
  selectedId,
  onSelect,
  imageryMode,
  satelliteImageUrl,
  onImageryStatus
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const globe = useRef<GlobeInstance | null>(null);
  const satelliteObjectUrl = useRef<string | null>(null);
  const callback = useRef(onSelect);
  const imageryStatusCallback = useRef(onImageryStatus);
  const [rendererStatus, setRendererStatus] = useState<RendererStatus>("initializing");

  callback.current = onSelect;
  imageryStatusCallback.current = onImageryStatus;

  useEffect(() => {
    let instance: GlobeInstance | null = null;
    let observer: ResizeObserver | undefined;
    let disposed = false;

    import("globe.gl")
      .then(({ default: Globe }) => {
        if (disposed || !host.current) return;

        const element = host.current;
        const width = Math.max(320, Math.round(element.clientWidth || 900));
        const height = Math.max(280, Math.round(element.clientHeight || 540));

        instance = new Globe(element);
        instance
          .width(width)
          .height(height)
          .backgroundColor("rgba(0,0,0,0)")
          .showAtmosphere(true)
          .atmosphereColor("#48a8ff")
          .atmosphereAltitude(0.19)
          .globeImageUrl(BLUE_MARBLE_TEXTURE_URL)
          .bumpImageUrl("https://unpkg.com/three-globe/example/img/earth-topology.png")
          .pointsData(events)
          .pointLat((value: object) => asEarthEvent(value).latitude)
          .pointLng((value: object) => asEarthEvent(value).longitude)
          .pointAltitude((value: object) => asEarthEvent(value).id === selectedId ? 0.16 : 0.075)
          .pointRadius((value: object) => asEarthEvent(value).id === selectedId ? 0.48 : 0.25)
          .pointColor((value: object) => {
            const event = asEarthEvent(value);
            return event.id === selectedId ? "#fff" : (colors[event.category] ?? "#5eead4");
          })
          .pointLabel((value: object) => {
            const event = asEarthEvent(value);
            return escapeHtml(event.title) + "<br/>" +
              escapeHtml(event.categoryTitle) + " · " + escapeHtml(event.source);
          })
          .onPointClick((value: object) => callback.current(asEarthEvent(value)));

        instance.pointOfView({ lat: 15, lng: 5, altitude: 2.25 }, 0);
        instance.controls().autoRotate = true;
        instance.controls().autoRotateSpeed = 0.22;
        instance.controls().enableDamping = true;
        globe.current = instance;
        setRendererStatus("ready");

        observer = new ResizeObserver(([entry]) => {
          if (entry && instance) {
            const nextWidth = Math.max(320, Math.round(entry.contentRect.width));
            const nextHeight = Math.max(280, Math.round(entry.contentRect.height));
            instance.width(nextWidth).height(nextHeight);
          }
        });
        observer.observe(element);
      })
      .catch((error: unknown) => {
        console.error("Globe initialisation failed", error);
        if (!disposed) {
          setRendererStatus("error");
          imageryStatusCallback.current("fallback");
        }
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
    };
    // The globe is mounted once; data and selection are updated by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    globe.current?.pointsData(events);
  }, [events]);

  useEffect(() => {
    const instance = globe.current;

    // Globe.GL is imported asynchronously. Wait for its ready state so a
    // satellite-mode selection made during initialisation is not lost.
    if (rendererStatus !== "ready" || !instance) return;

    if (imageryMode !== "nasa-satellite" || !satelliteImageUrl) {
      instance.globeImageUrl(BLUE_MARBLE_TEXTURE_URL);
      if (satelliteObjectUrl.current) {
        URL.revokeObjectURL(satelliteObjectUrl.current);
        satelliteObjectUrl.current = null;
      }
      imageryStatusCallback.current("base");
      return;
    }

    let cancelled = false;
    imageryStatusCallback.current("loading");

    const loadSatelliteTexture = async () => {
      const response = await fetch(satelliteImageUrl, { cache: "no-store" });
      if (!response.ok) {
        let detail = "";
        try {
          const body = await response.json() as { error?: string };
          detail = body.error ? ": " + body.error : "";
        } catch {
          detail = "";
        }
        throw new Error("Satellite texture endpoint returned HTTP " + response.status + detail);
      }

      const contentType = response.headers.get("content-type") ?? "";
      if (!contentType.toLowerCase().startsWith("image/")) {
        throw new Error("Satellite texture endpoint did not return an image");
      }

      const blob = await response.blob();
      if (blob.size < 10_000) {
        throw new Error("Satellite texture response is too small (" + blob.size + " bytes)");
      }

      const bitmap = await createImageBitmap(blob);
      const validTexture = bitmap.width >= 512 && bitmap.height >= 256 &&
        Math.abs(bitmap.width / bitmap.height - 2) < 0.02;
      bitmap.close();
      if (!validTexture) {
        throw new Error("NASA texture is not a valid 2:1 equirectangular Earth image");
      }

      if (!cancelled) {
        const objectUrl = URL.createObjectURL(blob);
        const previousObjectUrl = satelliteObjectUrl.current;
        satelliteObjectUrl.current = objectUrl;
        instance.globeImageUrl(objectUrl);
        if (previousObjectUrl) URL.revokeObjectURL(previousObjectUrl);

        const overlayApplied = response.headers.get("X-Satellite-Overlay") === "applied";
        const overlayDate = response.headers.get("X-Satellite-Overlay-Date");
        const overlayNote = response.headers.get("X-Satellite-Overlay-Note");
        imageryStatusCallback.current(
          overlayApplied ? "ready" : "fallback",
          overlayApplied
            ? (overlayDate ? "MODIS Terra · " + overlayDate : undefined)
            : (overlayNote || "No usable MODIS Terra swath was found")
        );
      }
    };

    void loadSatelliteTexture().catch((error: unknown) => {
      if (!cancelled) {
        console.error("NASA satellite texture unavailable; restoring Blue Marble", error);
        instance.globeImageUrl(BLUE_MARBLE_TEXTURE_URL);
        imageryStatusCallback.current("fallback", error instanceof Error ? error.message : "NASA satellite imagery failed");
      }
    });

    return () => {
      cancelled = true;
    };
  }, [imageryMode, satelliteImageUrl, rendererStatus]);

  useEffect(() => {
    if (globe.current) {
      globe.current
        .pointAltitude((value: object) => asEarthEvent(value).id === selectedId ? 0.16 : 0.075)
        .pointRadius((value: object) => asEarthEvent(value).id === selectedId ? 0.48 : 0.25)
        .pointColor((value: object) => {
          const event = asEarthEvent(value);
          return event.id === selectedId ? "#fff" : (colors[event.category] ?? "#5eead4");
        });
    }
  }, [selectedId]);

  useEffect(() => () => {
    if (satelliteObjectUrl.current) {
      URL.revokeObjectURL(satelliteObjectUrl.current);
      satelliteObjectUrl.current = null;
    }
  }, []);

  // IMPORTANT: Globe.GL owns every child it creates inside globe-host.
  // Keep React-rendered status UI as a sibling, never as a child of that host.
  return (
    <div className={rendererStatus === "ready" ? "globe-stage" : "globe-stage is-fallback"}>
      <div
        className="globe-host"
        ref={host}
        aria-label="Interactive three-dimensional Earth globe"
      />
      {rendererStatus === "initializing" && (
        <div className="globe-renderer-message">INITIALISING 3D EARTH RENDERER…</div>
      )}
      {rendererStatus === "error" && (
        <div className="globe-renderer-message globe-renderer-error">
          3D globe could not initialise. The browser may have blocked WebGL. Reload the page or try another browser.
        </div>
      )}
    </div>
  );
}

function escapeHtml(value: string): string {
  const entities: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;"
  };
  return value.replace(/[&<>"']/g, char => entities[char] ?? char);
}
