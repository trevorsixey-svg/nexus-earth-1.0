# NEXUS EARTH — Planetary Intelligence Workspace

NEXUS EARTH is an interactive planetary intelligence research preview. It combines a WebGL 3D Earth, a server-side environmental-event feed and traceable event records in a responsive workspace.

## Capabilities

- Interactive 3D globe with orbit, zoom, atmosphere and selectable event markers.
- NASA EONET v3 open environmental-event catalogue integration, with USGS GeoJSON earthquakes as a live secondary provider.
- NASA GIBS Blue Marble is always fetched as an opaque full-world base. MODIS Terra true-colour is paired with its same-date `MODIS_Terra_Data_No_Data` mask; the mask is requested as an opaque PNG so NASA's documented black RGB values for valid observations remain readable. Missing swaths are converted to transparent pixels before server-side Sharp compositing, allowing the Blue Marble base to show through.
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
- Sharp for server-side equirectangular image processing and no-data masking.
- NASA EONET v3 for environmental event records.
- Vitest and ESLint for quality checks.

## Run locally

Requirements: Node.js 22 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

Run quality checks:

```bash
npm audit --audit-level=high
npm run typecheck
npm run lint
npm test
npm run build
```

## Deploy

Vercel deployment is configured for this public repository. The latest preview build is checked by GitHub Actions and Vercel; open the [GitHub deployments page](https://github.com/trevorsixey-svg/nexus-earth-1.0/deployments) and choose the latest successful deployment to visit the current preview.

- Framework: Next.js App Router.
- Build command: `npm run build`.
- Root directory: repository root.
- External API keys: none required for the current public NASA EONET, USGS and NASA GIBS data sources.
- The Vercel preview is a research demonstration; a stable custom production domain is not documented yet.

## Satellite imagery processing

The satellite texture endpoint requests a full-world Blue Marble base plus date-matched MODIS Terra corrected-reflectance true-colour and `MODIS_Terra_Data_No_Data` mask images from NASA GIBS. The no-data mask is requested with `TRANSPARENT=false` so valid black RGB pixels are not erased by WMS alpha handling. NASA's documented mask convention treats RGB `(0, 0, 0)` as valid observations; all other mask pixels are excluded. The resulting MODIS image is encoded with alpha transparency and composited over the Blue Marble base.

The endpoint checks recent processed dates, keeps the first date with usable coverage, and returns diagnostic response headers for the selected date and overlay status. If no usable MODIS coverage is available, the working Blue Marble texture is returned instead of a broken or black globe. This processing is designed for visualization and is not a substitute for analysis of original scientific raster products.

## Data provenance and limitations

- Environmental event records are sourced from NASA's EONET API; USGS earthquake records provide a secondary live feed.
- Satellite mode requests daily MODIS Terra corrected-reflectance true-colour imagery and the matching no-data mask from NASA GIBS WMS. Missing swaths reveal the Blue Marble base. It is satellite-derived daily imagery, not live video; coverage can include clouds or processing delays.
- Event providers are queried concurrently with bounded timeouts and a 15-minute cache window.
- If NASA EONET is unavailable, the app serves records explicitly marked `DEMO DATA`; they are illustrative and must not be mistaken for current observations.
- The globe's Blue Marble texture is a public example visualization asset, not a live satellite image or real-time imagery.
- This project is a research and exploration interface, not an emergency alert, disaster prediction or operational response system.



## Engineering and security checks

The pull-request workflow runs a high-severity npm audit, TypeScript, ESLint, Vitest and a production build. The application uses a patched Next.js/React release line and applies baseline browser security headers.

The event feed treats NASA and USGS responses as untrusted input: records are bounded, source links are restricted to HTTP(S), dates and coordinates are validated, and upstream JSON responses have a size limit. NASA imagery downloads are streamed with a strict byte limit and decoded with a pixel limit before Sharp processing.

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
