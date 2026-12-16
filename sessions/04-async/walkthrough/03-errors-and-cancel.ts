/**
 * Module 04 · Code-along 3 — Errors, unhandled rejections, timeouts and cancellation
 *
 * Run it:    npm run lab -- 04 walk 3
 * Check it:  npm run typecheck
 */
import { execFile } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

// STEP 3.1 — a rejection travels up through every await until something catches it.
// TODO: async function readReplicas(service: string): Promise<number>
//         await sleep(10); throw new Error(`config for ${service} has no "replicas" field`);
//       async function scale(service: string): Promise<void>
//         try { await readReplicas(service); }
//         catch (error) { throw new Error(`scale ${service} failed`, { cause: error }); }
//       try { await scale('inventory-api'); } catch: log
//         '3.1 caught:' failure.message '← cause:' (failure.cause as Error).message

// STEP 3.2 — an unhandled rejection crashes Node (exit code 1). Proof, in a child process:
// TODO: in a try, await execFileAsync(process.execPath, ['-e', "Promise.reject(new Error('nobody awaited me'))"]);
//       catch: const failure = error as { code?: number; stderr?: string };
//       const firstError = failure.stderr?.split('\n').find((line) => line.startsWith('Error'));
//       Log '3.2 child exit code:' failure.code '·' firstError

// STEP 3.3 — timers/promises + AbortSignal.timeout: a sleep that can be cut short.
// TODO: const started = performance.now();
//       try: await sleep(1000, undefined, { signal: AbortSignal.timeout(100) });
//       catch: const ms = Math.round((performance.now() - started) / 50) * 50;
//              log '3.3' (error as Error).name `after ~${ms} ms`

// TODO (before 3.4): a check that honours a signal, like fetch(url, { signal }) does:
//       async function slowCheck(service: string, ms: number, signal: AbortSignal): Promise<string>
//         await sleep(ms, undefined, { signal }); return `${service} ok`;

// STEP 3.4 — AbortController: one switch cancels every in-flight check.
// TODO: const controller = new AbortController();
//       setTimeout(() => controller.abort(new Error('operator pressed Ctrl+C')), 50);
//       const outcomes = await Promise.allSettled(three services mapped to slowCheck(s, 500, controller.signal));
//       Log '3.4' outcomes' statuses joined with ', ' then '· reason:' String(controller.signal.reason)

// STEP 3.5 — AbortSignal.any: per-call timeout OR global cancel, whichever comes first.
// TODO: const shutdown = new AbortController();
//       for (const [service, ms] of [['checkout-api', 30], ['payments-api', 400]] as const)
//         const signal = AbortSignal.any([shutdown.signal, AbortSignal.timeout(200)]);
//         try: log '3.5' await slowCheck(service, ms, signal)
//         catch: log '3.5' service (error as Error).name

// TRY 3.2 — uncomment and run: this file now dies with the same crash as the child.
// Promise.reject(new Error('nobody awaited me'));
// await sleep(10);

// Keeps lint quiet until you use these names. Delete this when you are done.
void execFileAsync;
void sleep;
