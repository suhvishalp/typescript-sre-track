/**
 * Module 03 · Code-along 3 — Running other programs: execFile, spawn, timeouts, injection
 *
 * Run it:    npm run lab -- 03 walk 3
 * Check it:  npm run typecheck
 *
 * Every child here is `process.execPath` (the node binary running this file),
 * so the same code works on macOS, Linux and Windows.
 */
// Uncomment the imports and helpers as you need them.
// import { exec, execFile, spawn } from 'node:child_process';
// import { promisify } from 'node:util';
//
// const execFileAsync = promisify(execFile);
// const execAsync = promisify(exec);
// const node = process.execPath;

// STEP 3.1 — execFile: program + argument array, output collected for you.
// TODO: const { stdout } = await execFileAsync(node, ['-e', 'console.log(process.version)']);
//       Log '3.1 child says:' with stdout.trim().

// STEP 3.2 — a non-zero exit code rejects; the error carries code and stderr.
// TODO: in a try, run node with
//         ['-e', "console.error('db: connection refused'); process.exit(3)"]
//       In the catch: const failure = error as { code?: number; stderr?: string };
//       Log '3.2 exit code:' failure.code '· stderr:' failure.stderr?.trim()

// STEP 3.3 — timeout: Node kills the child (SIGTERM) and rejects with killed: true.
// TODO: const started = performance.now();
//       In a try, run node with ['-e', 'setTimeout(() => {}, 5000)'] and { timeout: 300 }.
//       In the catch: const failure = error as { killed?: boolean; signal?: string };
//       const waited = Math.round((performance.now() - started) / 100) * 100;
//       Log '3.3 killed:' failure.killed '· signal:' failure.signal `· after ~${waited} ms`

// STEP 3.4 — spawn: stream output while the child runs (long jobs, big output).
// TODO: const child = spawn(node, ['-e', "for (const s of ['db', 'cache', 'queue']) console.log('ok ' + s)"]);
//       child.stdout.setEncoding('utf8');
//       On 'data' (chunk: string): split chunk.trimEnd() on '\n', log each line with '3.4 stream:'.
//       Wait for the exit code:
//         const exitCode = await new Promise<number | null>((resolve, reject) => {
//           child.on('error', reject);
//           child.on('close', resolve);
//         });
//       Log '3.4 exit code:' exitCode

// STEP 3.5 — injection: a shell string runs whatever the input says.
// TODO: const service = 'checkout-api && echo INJECTED';
//       const viaShell = await execAsync(`echo ${service}`);
//       Log '3.5 exec (shell):' viaShell.stdout.trim().split(/\r?\n/)
//       const viaArgs = await execFileAsync(node, ['-e', 'console.log(process.argv[1])', service]);
//       Log '3.5 execFile (no shell):' viaArgs.stdout.trim()

// TRY 3.1 — execFile options are typed. What does the checker say about this one?
// await execFileAsync(node, ['--version'], { timeoutMs: 100 });

export {};
