# Contributing

## Development process

1. Open an issue describing the visualization, data-provider or engineering change.
2. Create a focused branch.
3. Add or update tests for event normalization, provider fallback, route validation, imagery processing or rendering behaviour.
4. Update source-provenance, architecture or deployment documentation when provider behaviour changes.
5. Submit a pull request with validation results and known limitations.

## Local validation

From the repository root:

```bash
npm install
npm run typecheck
npm run lint
npm test
npm run build
```

## Data and security requirements

- Preserve provider attribution and source provenance for NASA EONET, USGS and imagery sources.
- Treat external records as untrusted input and validate data before rendering or caching.
- Do not commit credentials, personal information or private data.
- Keep external requests bounded by explicit timeouts and safe response-size limits.
- Do not present the research preview as an emergency-warning or authoritative decision system.

Pull requests should identify affected data providers, route boundaries, tests and fallback behaviour.
