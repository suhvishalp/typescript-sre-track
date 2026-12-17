/**
 * Session 12 · Code-along 3 — Diagnostics: stack traces, breakpoints, source maps
 *
 * Run it:    npm run lab -- 12 walk 3            (the starter crashes: that's the point)
 * Debug it:  open this file → Run and Debug (Ctrl+Shift+D, Cmd+Shift+D on Mac)
 *            → "Debug current TS file (tsx)" → F5
 * Emit it:   npx tsc sessions/12-integration-workshop/walkthrough/03-debugging.ts --outDir dist/debug --module nodenext --target es2022 --sourceMap
 *            node dist/debug/03-debugging.js                          the stack trace points at the .js
 *            node --enable-source-maps dist/debug/03-debugging.js     the stack trace points at the .ts
 */
import { z } from 'zod';

const SERVICES = ['checkout-api', 'inventory-api', 'payments-api'] as const;
type ServiceName = (typeof SERVICES)[number];

const AlertEvent = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('fired'),
    service: z.enum(SERVICES),
    severity: z.enum(['critical', 'major', 'minor']),
  }),
  z.object({
    kind: z.literal('resolved'),
    service: z.enum(SERVICES),
    durationMin: z.number(),
  }),
]);
type AlertEvent = z.infer<typeof AlertEvent>;
export const AlertEventList = z.array(AlertEvent);

// Last night's alerts, exported from the alerting system. Outside data.
const ALERTS_JSON = `[
  { "kind": "fired",    "service": "checkout-api",  "severity": "major" },
  { "kind": "fired",    "service": "payments-api",  "severity": "minor" },
  { "kind": "resolved", "service": "checkout-api",  "durationMin": 12 },
  { "kind": "fired",    "service": "payments-api",  "severity": "Critical" },
  { "kind": "fired",    "service": "inventory-api", "severity": "minor" },
  { "kind": "resolved", "service": "payments-api",  "durationMin": 47 },
  { "kind": "fired",    "service": "checkout-api",  "severity": "critical" }
]`;

const SEVERITY_WEIGHT = { critical: 5, major: 3, minor: 1 };

// STEP 3.3 — step into this function (F11). Hover `event` in each case: the editor shows the narrowed type.
function weight(event: AlertEvent): number {
  switch (event.kind) {
    case 'fired':
      return SEVERITY_WEIGHT[event.severity];
    case 'resolved':
      return event.durationMin > 30 ? 2 : 0; // a long outage counts as noise too
  }
}

function noiseScores(
  events: readonly AlertEvent[],
): Record<ServiceName, number> {
  const scores = { 'checkout-api': 0, 'inventory-api': 0, 'payments-api': 0 };
  for (const event of events) {
    scores[event.service] += weight(event); // STEP 3.2 — breakpoint here
  }
  return scores;
}

function formatScore(service: ServiceName, score: number): string {
  if (!Number.isFinite(score)) {
    throw new RangeError(`noise score for ${service} is ${score}`);
  }
  return `3 ${service.padEnd(14)} noise ${score}`;
}

// STEP 3.5 — the boundary. `as` tells the checker "trust me"; nothing checks the data.
//            Replace the cast with:  const events = AlertEventList.parse(JSON.parse(ALERTS_JSON));
//            Run again, read the error, then fix the data in ALERTS_JSON.
const events = JSON.parse(ALERTS_JSON) as AlertEvent[];
const scores = noiseScores(events);
for (const service of SERVICES) {
  console.log(formatScore(service, scores[service]));
}
