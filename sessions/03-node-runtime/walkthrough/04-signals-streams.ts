/**
 * Module 03 · Code-along 4 — Big files with streams, and graceful shutdown with signals
 *
 * Run it:    npm run lab -- 03 walk 4
 * Check it:  npm run typecheck
 *
 * STEP 4.3 is in helpers/worker.mjs. Steps 4.1, 4.2 and 4.4 are in this file.
 */
// Uncomment the imports and setup as you need them.
// import { spawn } from 'node:child_process';
// import { once } from 'node:events';
// import { createReadStream, createWriteStream } from 'node:fs';
// import { mkdtemp, rm, stat } from 'node:fs/promises';
// import os from 'node:os';
// import path from 'node:path';
// import { createInterface } from 'node:readline';
//
// const services = ['checkout-api', 'inventory-api', 'payments-api'];
// const dir = await mkdtemp(path.join(os.tmpdir(), 'opsctl-logs-'));
// const logFile = path.join(dir, 'access.log');

// TODO: open try { ... } finally { await rm(dir, { recursive: true, force: true }); }
//       Steps 4.1 and 4.2 go inside the try.

// STEP 4.1 — write 200 000 lines with a stream, respecting backpressure.
// TODO: const out = createWriteStream(logFile);
//       for i from 0 to 199 999:
//         service = services[i % 3]; status = i % 250 === 0 ? 503 : 200
//         line = `2026-12-16T09:00:01.120Z ${service} GET /health ${status} ${i % 400}ms req-${i}\n`
//         if (!out.write(line)) await once(out, 'drain');
//       out.end(); await once(out, 'finish');
//       Log '4.1 wrote' with the file size in MiB: (size / 1024 / 1024).toFixed(1)

// STEP 4.2 — read it line by line: memory stays flat, whatever the file size.
// TODO: const errorsByService = new Map<string, number>(); let lines = 0;
//       const rl = createInterface({ input: createReadStream(logFile), crlfDelay: Infinity });
//       for await (const line of rl):
//         count the line; const [, service, , , status] = line.split(' ');
//         if service is defined and status?.startsWith('5'), add 1 to its count.
//       Log '4.2 lines:' lines '· 5xx by service:' Object.fromEntries(errorsByService)
//       Log '4.2 heap used under 100 MiB:' with process.memoryUsage().heapUsed / 1024 / 1024 < 100

// STEP 4.3 — open helpers/worker.mjs and follow the TODO there first.

// STEP 4.4 — send SIGTERM to a running worker and watch it shut down.
// TODO: const worker = spawn(process.execPath, [path.join(import.meta.dirname, 'helpers', 'worker.mjs')], {
//         stdio: ['ignore', 'pipe', 'inherit'],
//       });
//       const killSwitch = setTimeout(() => worker.kill('SIGKILL'), 3000); killSwitch.unref();
//       const workerLines = createInterface({ input: worker.stdout });
//       On each 'line': log it with '4.4'; when it is 'worker: ready', call worker.kill('SIGTERM').
//       const [code, signal] = (await once(worker, 'close')) as [number | null, string | null];
//       clearTimeout(killSwitch);
//       Log '4.4 worker exit code:' code '· signal:' signal

export {};
