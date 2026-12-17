// TODO 5: convert this file to TypeScript (index.ts), last. Also re-export the four types from
// types.ts, so users of the library can import everything from this one file.

// The ops library's public API. Import from here, not from the individual files.
export { formatDuration, parseDuration } from './duration.js';
export { breaches, p95 } from './thresholds.js';
export { formatAlert, pageFor } from './alerts.js';
