/**
 * Session 03 · Lab 3 demo — run it with: npm run lab -- 03 demo
 *
 * Uses a fixed clock, so the output is the same every time.
 */
import type { Clock } from './model.js';
import {
  addTags,
  assign,
  formatIncident,
  openIncident,
  parseDuration,
} from './incidents.js';

const at =
  (time: string): Clock =>
  () =>
    `2026-12-16T${time}.000Z`;

const opened = openIncident(
  'INC-1001',
  { service: 'checkout-api', title: 'Checkout p95 above 300 ms in eu-west-1' },
  at('09:00:00'),
);
const major = openIncident(
  'INC-1002',
  {
    service: 'payments-api',
    title: 'Card authorisations failing for one acquirer since the deploy',
    severity: 'major',
  },
  at('09:05:00'),
);
const assigned = assign(opened, 'dana', at('09:02:30'));
const tagged = addTags(assigned, 'latency', 'eu-west-1', 'latency');

console.log(formatIncident(opened));
console.log(formatIncident(tagged, { showTags: true }));
console.log(formatIncident(major));
console.log(formatIncident(major, { maxTitle: 20 }));
console.log('opened', opened.openedAt, 'updated', tagged.updatedAt);
console.log('timeouts in ms:', parseDuration(['250ms', '30s', '5m', '2h']));
