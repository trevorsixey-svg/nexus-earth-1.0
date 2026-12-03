# NEXUS EARTH — Planetary Intelligence Workspace

NEXUS EARTH is an interactive planetary intelligence research preview. It combines a WebGL 3D Earth, a server-side environmental-event feed and traceable event records in a responsive workspace.

## Capabilities

- Interactive 3D globe with orbit, zoom, atmosphere and selectable event markers.
- NASA EONET v3 open environmental-event catalogue integration, with USGS GeoJSON earthquakes as a live secondary provider.
- NASA GIBS Blue Marble is always fetched as an opaque full-world base; MODIS Terra true-colour is fetched separately as a transparent EPSG:4326 WMS overlay and composited server-side with Sharp. The same-origin texture proxy returns the base even when MODIS is unavailable, so the globe never becomes a black sphere due to missing satellite swaths.
- Historical EONET event windows (30, 90 and 180 days).
- Search and category filters for wildfires, storms, volcanoes, floods and sea/ice events.
- Event inspection with coordinates, observation date and source-record links.
- Server-side caching and a bounded request timeout.
- Clearly labelled illustrative fallback records only when both live event providers are unavailable.
- Responsive dark enterprise interface.
- TypeScript strict mode, Vitest tests and GitHub Actions quality pipeline.

## Technology

- Next.js App Router, React and TypeScript.
- Three-Globe / Three.js for 3D planetary visualization.
- NASA EONET v3 for environmental event records.
- Vitest and ESLint for quality checks.

## Run locally

Requirements: Node.js 20 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

Run quality checks:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Deploy

Recommended: connect this public GitHub repository to Vercel and deploy using the Next.js preset. Build command: `npm run build`. No API key is required for the current public NASA EONET endpoint. A free Vercel Hobby deployment is suitable for a personal, non-commercial demo subject to the provider's current terms.

## Data provenance and limitations

- Environmental event records are sourced from NASA's EONET API; USGS earthquake records provide a secondary live feed.
- Satellite mode requests daily MODIS Terra corrected-reflectance true-colour imagery from NASA GIBS WMS. It is satellite-derived daily imagery, not live video; coverage can include clouds, gaps or processing delays.
- Event providers are queried concurrently with bounded timeouts and a 15-minute cache window.
- If NASA EONET is unavailable, the app serves records explicitly marked `DEMO DATA`; they are illustrative and must not be mistaken for current observations.
- The globe's Blue Marble texture is a public example visualization asset, not a live satellite image or real-time imagery.
- This project is a research and exploration interface, not an emergency alert, disaster prediction or operational response system.

## Roadmap

- [x] Interactive 3D globe and event inspection.
- [x] NASA EONET integration with clearly labelled fallback.
- [x] Search, category filters and data provenance.
- [x] Add NASA GIBS daily true-colour satellite imagery.
- [x] Add USGS earthquake fallback and historical event windows.
- [ ] Add additional open geospatial datasets with provider-specific attribution.
- [ ] Add temporal playback and event-density clustering.
- [ ] Add appropriately licensed satellite and terrain basemaps.
- [ ] Add spatial analytics and exportable research snapshots.
