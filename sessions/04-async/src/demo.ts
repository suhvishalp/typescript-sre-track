/**
 * Fleet health sweep: check every target in fixtures/targets.json, two at a time.
 * The checks are simulated (no network): each target says how long it takes and whether it fails.
 *
 *   npm run lab -- 04 demo                 concurrency 2, timeout 250 ms
 *   npm run lab -- 04 demo 6 100           concurrency 6, timeout 100 ms
 *
 * Exit code 0 when every target is up, 1 otherwise — what a cron job or monitoring agent reads.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { checkAll, type Target } from './check-all.js';

interface SimulatedTarget extends Target {
  simulate: { latencyMs: number; fail?: string };
}

const file = path.join(import.meta.dirname, '..', 'fixtures', 'targets.json');
const targets = JSON.parse(await readFile(file, 'utf8')) as SimulatedTarget[];
const concurrency = Number(process.argv[2] ?? 2);
const timeoutMs = Number(process.argv[3] ?? 250);

let inFlight = 0;
let peak = 0;
async function simulatedCheck(
  target: SimulatedTarget,
  signal: AbortSignal,
): Promise<void> {
  inFlight++;
  peak = Math.max(peak, inFlight);
  try {
    await sleep(target.simulate.latencyMs, undefined, { signal });
    if (target.simulate.fail) throw new Error(target.simulate.fail);
  } finally {
    inFlight--;
  }
}

const started = performance.now();
const results = await checkAll(targets, simulatedCheck, {
  concurrency,
  timeoutMs,
});
const total = Math.round((performance.now() - started) / 10) * 10;

console.log(
  `checked ${results.length} targets in ~${total} ms (concurrency ${concurrency}, timeout ${timeoutMs} ms) · peak in flight: ${peak}`,
);
for (const result of results) {
  const detail =
    result.status === 'up'
      ? `${result.latencyMs} ms`
      : result.status === 'down'
        ? result.reason
        : `no answer within ${result.timeoutMs} ms`;
  console.log(
    `  ${result.status.padEnd(8)} ${result.target.padEnd(20)} ${detail}`,
  );
}
process.exitCode = results.every((result) => result.status === 'up') ? 0 : 1;
