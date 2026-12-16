/**
 * Module 07 · Code-along 5 — From log lines to numbers
 *
 * Run it:    npm run lab -- 07 walk 5
 * Check it:  npm run typecheck
 *
 * TRY lines are experiments: change one, observe, then change it back.
 */

// Given: ten minutes of inventory-api traffic, one line per request.
export const lines = [
  '2026-12-16T09:00:01.120Z inventory-api GET /stock/BOOK 200 41ms req-a001',
  '2026-12-16T09:00:02.310Z inventory-api GET /stock/PEN 200 38ms req-a002',
  '2026-12-16T09:00:03.002Z inventory-api PUT /stock/PEN 200 64ms req-a003',
  '2026-12-16T09:00:04.877Z inventory-api GET /stock/BOOK 503 2ms req-a004',
  '2026-12-16T09:00:05.140Z inventory-api GET /stock/BOOK 200 45ms req-a005',
  '2026-12-16T09:00:06.551Z inventory-api GET /stock/GHOST 404 9ms req-a006',
  '2026-12-16T09:00:07.900Z inventory-api GET /stock/PEN 200 52ms req-a007',
  '2026-12-16T09:00:08.013Z inventory-api GET /stock/BOOK 200 1840ms req-a008',
  '2026-12-16T09:00:09.420Z inventory-api GET /stock/PEN 200 47ms req-a009',
  '2026-12-16T09:00:10.666Z inventory-api GET /stock/BOOK 200 43ms req-a010',
];

// STEP 5.1 — Pull out the two numbers we need: status and duration.
// TODO: const samples = lines.map((line) => { const fields = line.split(' ');
//         return { status: Number(fields[4]), ms: Number(fields[5]?.replace('ms', '')) }; });
//       console.log('5.1', samples.slice(0, 3));

// STEP 5.2 — Error rate counts 5xx only. A 404 is the caller's mistake, not our outage.
// TODO: const errors = number of samples with status >= 500.
//       console.log('5.2 error rate', errors / samples.length, `(${errors} of ${samples.length})`);

// STEP 5.3 — The average hides the tail. Look at the sorted durations.
// TODO: const sorted = samples.map((s) => s.ms).sort((a, b) => a - b);
//       const average = sum of sorted / sorted.length (use reduce).
//       console.log('5.3 sorted ', sorted.join(' '));
//       console.log('5.3 average', average, 'max', sorted.at(-1));

// TRY 5.3 — replace (a, b) => a - b with nothing: [...].sort(). Why is 1840 now in the middle?

// STEP 5.4 — Nearest rank: the value at position ceil(p × n / 100), counting from 1.
// TODO: function nearestRank(values: readonly number[], p: number): number | undefined
//         const rank = Math.ceil((p * values.length) / 100); return values[rank - 1];
//       console.log('5.4 p50', nearestRank(sorted, 50), 'p90', nearestRank(sorted, 90),
//                   'p99', nearestRank(sorted, 99));
