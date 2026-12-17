// A scripted opsctl session against a fresh temporary store and a fixed clock.
//   npm run lab -- 12 demo
// It calls main() directly, exactly as opsctl.ts does, and shows each command's output and exit code.
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { main } from './cli/main.js';

const folder = await mkdtemp(path.join(os.tmpdir(), 'opsctl-demo-'));
const env = {
  OPSCTL_STORE: path.join(folder, 'incidents.json'),
  OPSCTL_NOW: '2026-12-17T15:00:00.000Z',
};

const script: string[][] = [
  [
    'incident',
    'create',
    '--service',
    'checkout-api',
    '--title',
    'Checkout 5xx above SLO',
    '--severity',
    'critical',
  ],
  [
    'incident',
    'create',
    '--service',
    'payments-api',
    '--title',
    'p95 latency 450 ms',
    '--assignee',
    'dana',
  ],
  [
    'incident',
    'update',
    'INC-1001',
    '--status',
    'acknowledged',
    '--assignee',
    'sam',
  ],
  ['incident', 'list', '--status', 'open'],
  ['incident', 'list'],
  ['incident', 'update', 'INC-1001', '--status', 'open'],
  ['incident', 'update', 'INC-9999', '--status', 'resolved'],
  ['incident', 'create', '--service', 'search-api', '--title', 'Search down'],
];

const quote = (arg: string) => (arg.includes(' ') ? `'${arg}'` : arg);

try {
  for (const argv of script) {
    console.log(`$ opsctl ${argv.map(quote).join(' ')}`);
    const output = await main(argv, env);
    for (const line of output.stdout) console.log(line);
    for (const line of output.stderr) console.log(line);
    console.log(`(exit ${output.exitCode})\n`);
  }
} finally {
  await rm(folder, { recursive: true, force: true });
}
