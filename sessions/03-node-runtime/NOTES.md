# Module 03 study notes · Node.js runtime

[Module lab](README.md)

These notes follow the code-along in order. Each section has the idea, a table or example, and the finished code from the walkthrough so you can catch up or revise. The outputs shown are from macOS; values like host name, CPU count and memory differ on your machine.

---

## 1. A CLI is a contract with the operating system

| Bash                       | Node.js / TypeScript                    | Notes                                              |
| -------------------------- | --------------------------------------- | -------------------------------------------------- |
| `$1 $2 …`                  | `process.argv.slice(2)`                 | `argv[0]` is the node binary, `argv[1]` the script |
| `${CHECK_TIMEOUT_MS:-500}` | `process.env.CHECK_TIMEOUT_MS ?? '500'` | Type is `string \| undefined`. Always a string.    |
| `getopts`                  | `parseArgs` from `node:util`            | Typed `values`, rejects unknown flags              |
| `echo "…"`                 | `console.log(…)`                        | stdout: data for the next program                  |
| `echo "…" >&2`             | `console.error(…)`                      | stderr: diagnostics for humans and logs            |
| `exit 2`                   | `process.exitCode = 2`                  | Lets pending output finish, then exits with 2      |
| `exit 2` (right now)       | `process.exit(2)`                       | Stops immediately; pending writes can be lost      |
| `trap 'cleanup' TERM INT`  | `process.on('SIGTERM', cleanup)`        | See section 6                                      |

**Exit codes are your tool's API.** CI fails a job on non-zero. Kubernetes restarts a container that exits non-zero. A cron wrapper pages someone. Common conventions: `0` success, `1` general failure, `2` usage error, `124` timed out (GNU `timeout`), `127` command not found, `128 + N` killed by signal N (143 = SIGTERM, 137 = SIGKILL).

### Env vars are strings

`Number('abc')` is `NaN`, and `typeof NaN` is `'number'`, so TypeScript can't help you here. Check the value at runtime:

```ts
const timeoutMs = Number(process.env.CHECK_TIMEOUT_MS ?? '500');
if (!Number.isInteger(timeoutMs) || timeoutMs <= 0) {
  // usage error: message on stderr, exitCode 2
}
```

Setting env vars for one command:

| Shell      | Command                                                      |
| ---------- | ------------------------------------------------------------ |
| bash / zsh | `DEPLOY_ENV=production npm run lab -- 03 walk 1`             |
| PowerShell | `$env:DEPLOY_ENV='production'; npm run lab -- 03 walk 1`     |
| cmd.exe    | `set DEPLOY_ENV=production`, then `npm run lab -- 03 walk 1` |

### `parseArgs`

- Options have `type: 'string'` or `type: 'boolean'`, an optional `short` alias and an optional `default`.
- TypeScript infers the type of `values` from the `options` object: `service: string | undefined`, `verbose: boolean`.
- Numbers arrive as strings. Convert and validate them, like env vars.
- Unknown flags throw `ERR_PARSE_ARGS_UNKNOWN_OPTION` (strict mode is the default). Catch it, print usage on stderr, set exit code 2.
- `--` ends the options: everything after it is a positional. With `npm run lab -- 03 walk 1 -- --service x`, the second `--` reaches your script, so `--service` becomes a positional.

### Walkthrough step 1 code

```ts
import { parseArgs } from 'node:util';

// STEP 1.1 — argv: the raw words after the command.
// process.argv[0] is the node binary, [1] is the script, the rest are yours.
const userArgs = process.argv.slice(2);
console.log('1.1 platform:', process.platform, '· node:', process.version);
console.log('1.1 args:', userArgs);

// STEP 1.2 — env: strings or undefined, never numbers.
const deployEnv = process.env.DEPLOY_ENV ?? 'staging';
const rawTimeout = process.env.CHECK_TIMEOUT_MS ?? '500';
const timeoutMs = Number(rawTimeout);
if (!Number.isInteger(timeoutMs) || timeoutMs <= 0) {
  console.error(
    `1.2 CHECK_TIMEOUT_MS must be a positive integer, got "${rawTimeout}"`,
  );
  process.exitCode = 2;
}
console.log('1.2 env:', deployEnv, '· timeout:', timeoutMs, typeof timeoutMs);

// STEP 1.3 — parseArgs: flags with types, defaults and short aliases.
const { values, positionals } = parseArgs({
  args:
    userArgs.length > 0
      ? userArgs
      : ['--service', 'checkout-api', '-v', 'status'],
  options: {
    service: { type: 'string', short: 's' },
    verbose: { type: 'boolean', short: 'v', default: false },
    top: { type: 'string', default: '5' },
  },
  allowPositionals: true,
});
console.log('1.3 values:', values, '· positionals:', positionals);

// STEP 1.4 — stdout for data, stderr for diagnostics, exitCode for the verdict.
process.on('exit', (code) => {
  console.error(`1.4 [exit] code=${code}`);
});
if (values.service === undefined) {
  console.error('1.4 usage: --service <name> is required');
  process.exitCode = 2;
} else {
  console.log(`1.4 checking ${values.service}`);
}
console.log('1.4 still running after setting exitCode — output gets flushed');

// TRY 1.3 — an unknown flag is an error, not a silent ignore:
// npm run lab -- 03 walk 1 --servise checkout-api

// TRY 1.4 — process.exit() stops immediately; the next line never prints.
// process.exit(3);
// console.log('you will not see this');
```

Real output with no arguments:

```
1.1 platform: darwin · node: v24.19.0
1.1 args: []
1.2 env: staging · timeout: 500 number
1.3 values: [Object: null prototype] {
  service: 'checkout-api',
  verbose: true,
  top: '5'
} · positionals: [ 'status' ]
1.4 checking checkout-api
1.4 still running after setting exitCode — output gets flushed
1.4 [exit] code=0
```

With `DEPLOY_ENV=production CHECK_TIMEOUT_MS=abc`, step 1.2 prints `1.2 CHECK_TIMEOUT_MS must be a positive integer, got "abc"` and `1.2 env: production · timeout: NaN number`. With `npm run lab -- 03 walk 1 -v` (no `--service`), step 1.4 prints the usage line and `1.4 [exit] code=2`, and the shell sees exit code 2. Add `2>/dev/null` (PowerShell: `2>$null`) and the stderr lines disappear.

> **In production:** a cron job runs `opsctl report | mail oncall@…`. If your tool writes warnings to stdout, they end up in the middle of the report. If it calls `process.exit()` right after writing, the end of the report can be lost on a pipe. stderr for diagnostics, `process.exitCode` for the verdict.

---

## 2. Files, paths and the host

| Module             | Calls used today                                                                                                                        | Bash / Python equivalent                                 |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `node:os`          | `hostname()`, `cpus()`, `loadavg()`, `freemem()`, `totalmem()`, `tmpdir()`                                                              | `hostname`, `nproc`, `uptime`, `free`                    |
| `node:path`        | `join`, `relative`, `sep`, `isAbsolute`, `dirname`                                                                                      | `os.path` in Python                                      |
| `node:fs/promises` | `mkdtemp`, `mkdir({ recursive })`, `writeFile`, `readFile`, `stat`, `readdir({ recursive, withFileTypes })`, `rm({ recursive, force })` | `mktemp -d`, `mkdir -p`, `cat`, `stat`, `find`, `rm -rf` |

**Rules that keep scripts portable:**

- Build paths with `path.join`, never with `'/'` string concatenation. On Windows the separator is `\`.
- Never parse paths by splitting on `/`. Split on `path.sep` if you must.
- Use `os.tmpdir()` for scratch files and delete them in a `finally`.
- `os.loadavg()` is always `[0, 0, 0]` on Windows.
- `os.freemem()` doesn't count file cache as free, so it looks low on busy Linux and macOS machines.

**fs errors have a `code`.** Branch on it, not on the message: `ENOENT` (no such file or directory), `EACCES` (permission denied), `EISDIR`, `ENOTDIR`, `ENOSPC` (no space left), `EMFILE` (too many open files). In TypeScript: `(error as NodeJS.ErrnoException).code`.

**`readdir` options:** `recursive: true` walks the whole tree (like `find`). `withFileTypes: true` returns `Dirent` objects with `isFile()`, `isDirectory()` and `isSymbolicLink()`, plus `name` and `parentPath` (the folder the entry was found in). The order is not guaranteed; sort if you print.

### Walkthrough step 2 code

```ts
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

// STEP 2.1 — os: who and what is this host?
const [load1] = os.loadavg();
const gib = (bytes: number) => (bytes / 1024 ** 3).toFixed(1);
console.log('2.1 host:', os.hostname(), '· cpus:', os.cpus().length);
console.log('2.1 load1:', load1?.toFixed(2));
console.log(
  '2.1 memory GiB free/total:',
  gib(os.freemem()),
  '/',
  gib(os.totalmem()),
);
console.log('2.1 tmpdir is absolute:', path.isAbsolute(os.tmpdir()));

// STEP 2.2 — path.join, never string concatenation with '/'.
const root = await mkdtemp(path.join(os.tmpdir(), 'opsctl-'));
const logDir = path.join(root, 'var', 'log', 'checkout-api');
console.log('2.2 separator:', JSON.stringify(path.sep));
console.log('2.2 relative:', path.relative(root, logDir));

try {
  // STEP 2.3 — write and read files (mkdir recursive is like mkdir -p).
  await mkdir(logDir, { recursive: true });
  await writeFile(path.join(logDir, 'access.log'), 'line one\nline two\n');
  await writeFile(path.join(root, 'var', 'log', 'boot.log'), 'ok\n');
  const text = await readFile(path.join(logDir, 'access.log'), 'utf8');
  console.log('2.3 lines:', text.trimEnd().split('\n').length);

  // STEP 2.4 — stat and readdir({ recursive: true }).
  const info = await stat(path.join(logDir, 'access.log'));
  console.log('2.4 size:', info.size, 'bytes · isFile:', info.isFile());
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  const listing = entries.map((entry) => {
    const full = path.join(entry.parentPath, entry.name);
    return `${entry.isDirectory() ? 'dir ' : 'file'} ${path.relative(root, full)}`;
  });
  for (const line of listing.sort()) console.log('2.4', line);

  // STEP 2.5 — a missing file is an error with a code, not a crash you can't read.
  try {
    await readFile(path.join(root, 'missing.log'), 'utf8');
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    console.log('2.5 caught:', code);
  }
} finally {
  // Always clean up temp dirs, even when a step above throws.
  await rm(root, { recursive: true, force: true });
  console.log('2.5 cleaned up temp dir');
}

// TRY 2.4 — stat result fields are typed: TS2339 Property 'isDir' does not exist on type 'Stats'.
// const info2 = await stat(os.tmpdir());
// console.log(info2.isDir());
```

Real output (host details vary):

```
2.1 host: <your hostname> · cpus: 14
2.1 load1: 3.00
2.1 memory GiB free/total: 0.3 / 24.0
2.1 tmpdir is absolute: true
2.2 separator: "/"
2.2 relative: var/log/checkout-api
2.3 lines: 2
2.4 size: 18 bytes · isFile: true
2.4 dir  var
2.4 dir  var/log
2.4 dir  var/log/checkout-api
2.4 file var/log/boot.log
2.4 file var/log/checkout-api/access.log
2.5 caught: ENOENT
2.5 cleaned up temp dir
```

On Windows the separator is a backslash, so the relative paths use `\`.

---

## 3. Running other programs

| API                                | Shell?  | Output                          | Use it for                                     |
| ---------------------------------- | ------- | ------------------------------- | ---------------------------------------------- |
| `execFile(program, args, options)` | No      | Buffered; you get it at the end | Short commands: `kubectl get`, `git rev-parse` |
| `spawn(program, args, options)`    | No      | Streams while the child runs    | Long jobs or big output: backups, log tails    |
| `exec(commandString)`              | **Yes** | Buffered                        | Only fixed, trusted strings. Never user input. |

With `promisify(execFile)`:

| What happened                    | Promise  | Useful fields                                            |
| -------------------------------- | -------- | -------------------------------------------------------- |
| Exit code 0                      | resolves | `stdout`, `stderr`                                       |
| Non-zero exit code               | rejects  | `code` (a number), `stderr`, `stdout`                    |
| Killed because of `timeout`      | rejects  | `killed: true`, `signal: 'SIGTERM'`, `code` not a number |
| Program not found / not runnable | rejects  | `code` is a string such as `'ENOENT'`, `message`         |

**Shell injection.** ``exec(`echo ${service}`)`` hands the whole string to a shell (`/bin/sh`, or `cmd.exe` on Windows). If `service` is `checkout-api && echo INJECTED`, the shell runs two commands. `execFile(node, [..., service])` passes the text as one argument: nothing is interpreted. This is the same rule as `subprocess.run([...], shell=False)` in Python.

**Every external command needs a timeout.** A hung `kubectl`, `ssh` or `curl` stalls the whole automation run. `execFile` takes `{ timeout: ms }`; `spawn` takes a `signal` from `AbortSignal.timeout(ms)` (module 04).

**Windows note:** `.cmd` and `.bat` files (such as `npm` and `npx`) can't be started with `execFile` on Windows without a shell. To run a Node program portably, run `process.execPath` with the script path as the first argument. That's why everything in this module uses `process.execPath`.

### Walkthrough step 3 code

```ts
import { exec, execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const execAsync = promisify(exec);
const node = process.execPath;

// STEP 3.1 — execFile: program + argument array, output collected for you.
const { stdout } = await execFileAsync(node, [
  '-e',
  'console.log(process.version)',
]);
console.log('3.1 child says:', stdout.trim());

// STEP 3.2 — a non-zero exit code rejects; the error carries code and stderr.
try {
  await execFileAsync(node, [
    '-e',
    "console.error('db: connection refused'); process.exit(3)",
  ]);
} catch (error) {
  const failure = error as { code?: number; stderr?: string };
  console.log(
    '3.2 exit code:',
    failure.code,
    '· stderr:',
    failure.stderr?.trim(),
  );
}

// STEP 3.3 — timeout: Node kills the child (SIGTERM) and rejects with killed: true.
const started = performance.now();
try {
  await execFileAsync(node, ['-e', 'setTimeout(() => {}, 5000)'], {
    timeout: 300,
  });
} catch (error) {
  const failure = error as { killed?: boolean; signal?: string };
  const waited = Math.round((performance.now() - started) / 100) * 100;
  console.log(
    '3.3 killed:',
    failure.killed,
    '· signal:',
    failure.signal,
    `· after ~${waited} ms`,
  );
}

// STEP 3.4 — spawn: stream output while the child runs (long jobs, big output).
const child = spawn(node, [
  '-e',
  "for (const s of ['db', 'cache', 'queue']) console.log('ok ' + s)",
]);
child.stdout.setEncoding('utf8');
child.stdout.on('data', (chunk: string) => {
  for (const line of chunk.trimEnd().split('\n'))
    console.log('3.4 stream:', line);
});
const exitCode = await new Promise<number | null>((resolve, reject) => {
  child.on('error', reject);
  child.on('close', resolve);
});
console.log('3.4 exit code:', exitCode);

// STEP 3.5 — injection: a shell string runs whatever the input says.
const service = 'checkout-api && echo INJECTED';
const viaShell = await execAsync(`echo ${service}`);
console.log('3.5 exec (shell):', viaShell.stdout.trim().split(/\r?\n/));
const viaArgs = await execFileAsync(node, [
  '-e',
  'console.log(process.argv[1])',
  service,
]);
console.log('3.5 execFile (no shell):', viaArgs.stdout.trim());

// TRY 3.1 — execFile options are typed: TS2769 No overload matches this call … Did you mean to write 'timeout'?
// await execFileAsync(node, ['--version'], { timeoutMs: 100 });
```

Real output:

```
3.1 child says: v24.19.0
3.2 exit code: 3 · stderr: db: connection refused
3.3 killed: true · signal: SIGTERM · after ~300 ms
3.4 stream: ok db
3.4 stream: ok cache
3.4 stream: ok queue
3.4 exit code: 0
3.5 exec (shell): [ 'checkout-api', 'INJECTED' ]
3.5 execFile (no shell): checkout-api && echo INJECTED
```

> **In production:** a chat-ops bot that restarts deployments takes the deployment name from a message. With ``exec(`kubectl rollout restart deployment/${name}`)``, anyone in the channel can run any command on the bot's host. With ``execFile('kubectl', ['rollout', 'restart', `deployment/${name}`], { timeout: 30_000 })`` they can only pick a deployment name, and a hung API server can't stall the bot forever.

---

## 4. Streams and `readline` for big files

| Approach                           | Memory                      | Good for                       |
| ---------------------------------- | --------------------------- | ------------------------------ |
| `readFile` + `split('\n')`         | The whole file, plus a copy | Small config files             |
| `readline` over `createReadStream` | One chunk at a time         | Logs of any size (like `grep`) |

- `createInterface({ input: createReadStream(file), crlfDelay: Infinity })` gives you an async iterable of lines. `crlfDelay: Infinity` treats `\r\n` (Windows line endings) as one line break.
- `for await (const line of rl)` reads each line as it arrives. `break` stops reading and closes the stream.
- **Backpressure:** `stream.write()` returns `false` when the buffer is full. Wait for `'drain'` before writing more: `if (!out.write(line)) await once(out, 'drain');`. Then `out.end()` and wait for `'finish'`.

---

## 5. Walkthrough step 4 code

```ts
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';

const services = ['checkout-api', 'inventory-api', 'payments-api'];
const dir = await mkdtemp(path.join(os.tmpdir(), 'opsctl-logs-'));
const logFile = path.join(dir, 'access.log');

try {
  // STEP 4.1 — write 200 000 lines with a stream, respecting backpressure.
  const out = createWriteStream(logFile);
  for (let i = 0; i < 200_000; i++) {
    const service = services[i % 3];
    const status = i % 250 === 0 ? 503 : 200;
    const line = `2026-12-16T09:00:01.120Z ${service} GET /health ${status} ${i % 400}ms req-${i}\n`;
    if (!out.write(line)) await once(out, 'drain');
  }
  out.end();
  await once(out, 'finish');
  const { size } = await stat(logFile);
  console.log('4.1 wrote', (size / 1024 / 1024).toFixed(1), 'MiB');

  // STEP 4.2 — read it line by line: memory stays flat, whatever the file size.
  const errorsByService = new Map<string, number>();
  let lines = 0;
  const rl = createInterface({
    input: createReadStream(logFile),
    crlfDelay: Infinity,
  });
  for await (const line of rl) {
    lines++;
    const [, service, , , status] = line.split(' ');
    if (service !== undefined && status?.startsWith('5')) {
      errorsByService.set(service, (errorsByService.get(service) ?? 0) + 1);
    }
  }
  console.log(
    '4.2 lines:',
    lines,
    '· 5xx by service:',
    Object.fromEntries(errorsByService),
  );
  const heapMiB = process.memoryUsage().heapUsed / 1024 / 1024;
  console.log('4.2 heap used under 100 MiB:', heapMiB < 100);
} finally {
  await rm(dir, { recursive: true, force: true });
}

// STEP 4.4 — send SIGTERM to a running worker and watch it shut down.
const worker = spawn(
  process.execPath,
  [path.join(import.meta.dirname, 'helpers', 'worker.mjs')],
  {
    stdio: ['ignore', 'pipe', 'inherit'],
  },
);
const killSwitch = setTimeout(() => worker.kill('SIGKILL'), 3000);
killSwitch.unref();
const workerLines = createInterface({ input: worker.stdout });
workerLines.on('line', (line) => {
  console.log('4.4', line);
  if (line === 'worker: ready') worker.kill('SIGTERM');
});
const [code, signal] = (await once(worker, 'close')) as [
  number | null,
  string | null,
];
clearTimeout(killSwitch);
console.log('4.4 worker exit code:', code, '· signal:', signal);
```

The worker (`walkthrough/helpers/worker.mjs`), with step 4.3 done:

```js
let shuttingDown = false;
const jobs = setInterval(() => {}, 20);
console.log('worker: ready');

// Safety net: never outlive a demo. An unref'd timer doesn't keep the
// process alive, but it still fires while the interval above is running.
setTimeout(() => {
  console.log('worker: no signal after 10 s, exiting');
  process.exit(1);
}, 10_000).unref();

// STEP 4.3 — graceful shutdown: stop taking work, finish in-flight work, exit 0.
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`worker: got ${signal}, draining in-flight job`);
  clearInterval(jobs);
  setTimeout(() => {
    console.log('worker: drained, exiting 0');
    process.exitCode = 0;
  }, 100);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
```

Real output **without** the step 4.3 handler (macOS/Linux):

```
4.1 wrote 13.4 MiB
4.2 lines: 200000 · 5xx by service: { 'checkout-api': 267, 'inventory-api': 267, 'payments-api': 266 }
4.2 heap used under 100 MiB: true
4.4 worker: ready
4.4 worker exit code: null · signal: SIGTERM
```

Real output **with** the handler:

```
4.4 worker: ready
4.4 worker: got SIGTERM, draining in-flight job
4.4 worker: drained, exiting 0
4.4 worker exit code: 0 · signal: null
```

---

## 6. Signals and graceful shutdown

| Signal    | Who sends it                                                           | Can you handle it? | Default action   |
| --------- | ---------------------------------------------------------------------- | ------------------ | ---------------- |
| `SIGINT`  | Ctrl+C in a terminal                                                   | Yes                | Exit             |
| `SIGTERM` | `kill <pid>`, `docker stop`, `systemctl stop`, Kubernetes pod deletion | Yes                | Exit             |
| `SIGKILL` | `kill -9`, Kubernetes after the grace period, the OOM killer           | **No**             | Exit, no cleanup |

**A graceful shutdown handler:**

1. Stop taking new work (stop the queue consumer, close the HTTP server).
2. Finish the work in flight, within a deadline.
3. Exit with code 0 by letting the event loop empty, or by setting `process.exitCode`.
4. Ignore a second signal while you're shutting down (a flag), or exit hard on the second Ctrl+C.

Kubernetes sends SIGTERM, waits `terminationGracePeriodSeconds` (30 seconds by default), then sends SIGKILL.

**Never leave processes behind.** When your code starts a child, keep a kill switch: a timer that sends `SIGKILL` after a deadline. Call `unref()` on that timer so it doesn't keep your own process alive, and clear it when the child exits.

**Platform differences:**

| Behaviour                                 | macOS / Linux                      | Windows                                         |
| ----------------------------------------- | ---------------------------------- | ----------------------------------------------- |
| `child.kill('SIGTERM')`                   | Delivers SIGTERM; the handler runs | Terminates the process at once; no handler runs |
| Ctrl+C in a console                       | SIGINT                             | SIGINT is delivered to Node too                 |
| Step 4.4 output with the handler          | `exit code: 0 · signal: null`      | `exit code: null · signal: SIGTERM`             |
| Exit code seen by the shell after SIGTERM | 143 (128 + 15)                     | Not applicable                                  |

Containers run Linux, so the SIGTERM handler is what matters in production.

---

## Common errors

| Message                                                                     | Cause                                                    | Fix                                              |
| --------------------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------ |
| `TypeError [ERR_PARSE_ARGS_UNKNOWN_OPTION]: Unknown option '--servise'`     | A flag that isn't in `options`                           | Fix the typo, or catch the error and print usage |
| `TS2339: Property 'isDir' does not exist on type 'Stats'.`                  | Wrong method name                                        | `isDirectory()`                                  |
| `TS2339: Property 'path' does not exist on type 'Dirent<string>'.`          | Old code that used `entry.path`                          | `entry.parentPath`                               |
| `TS2769: No overload matches this call. … Did you mean to write 'timeout'?` | Misspelt `execFile` option (`timeoutMs`)                 | Read the last line of the message first          |
| `TS18048: 'load1' is possibly 'undefined'.`                                 | Array index with `noUncheckedIndexedAccess`              | `load1?.toFixed(2)` or check for `undefined`     |
| `ENOENT` from `execFile`                                                    | The program isn't on `PATH`, or a `.cmd` file on Windows | Use an absolute path or `process.execPath`       |
| Output cut off at the end                                                   | `process.exit()` right after writing                     | Set `process.exitCode` and let the process end   |

---

## Recall questions

1. What is the TypeScript type of `process.env.PORT`, and what does `Number('')` return?
2. Why prefer `process.exitCode = 1` over `process.exit(1)` at the end of a report?
3. A user pipes your tool into `jq`. Where should your progress messages go?
4. Why does `path.join(root, 'var', 'log')` beat `` `${root}/var/log` ``?
5. Which `execFile` error field tells you the child was killed because of your timeout?
6. A service name comes from a chat message. Why is ``exec(`kubectl rollout restart deployment/${name}`)`` dangerous, and what do you use instead?
7. Why use `readline` instead of `readFile` for a 10 GB access log?
8. Kubernetes deletes your pod. What does your process receive first, and what happens if it ignores it for 30 seconds?

<details>
<summary>Answers</summary>

1. `string | undefined`. `Number('')` is `0`, which is why you validate after converting.
2. `process.exit()` stops immediately, and output still waiting to be written to a pipe can be lost. `exitCode` sets the verdict and lets Node finish.
3. stderr (`console.error`). stdout is reserved for data, so `jq` only sees JSON.
4. It uses the right separator for the OS (`\` on Windows) and normalises extra slashes and `..`.
5. `killed: true` (with `signal: 'SIGTERM'`).
6. `exec` runs the string in a shell, so `name` could contain `; rm -rf …` or `&& …`. Use ``execFile('kubectl', ['rollout', 'restart', `deployment/${name}`], { timeout })``: the name is one argument and no shell is involved.
7. `readFile` loads the whole file into memory and can get the process OOM-killed. `readline` over a stream holds one chunk at a time.
8. SIGTERM. If the process hasn't exited when the grace period (30 seconds by default) ends, Kubernetes sends SIGKILL, which can't be caught.

</details>

## Further reading

- [Node.js: Process (`argv`, `env`, `exitCode`, signal events)](https://nodejs.org/docs/latest-v24.x/api/process.html)
- [Node.js: `util.parseArgs`](https://nodejs.org/docs/latest-v24.x/api/util.html#utilparseargsconfig)
- [Node.js: File system promises API](https://nodejs.org/docs/latest-v24.x/api/fs.html#promises-api)
- [Node.js: Path](https://nodejs.org/docs/latest-v24.x/api/path.html) and [OS](https://nodejs.org/docs/latest-v24.x/api/os.html)
- [Node.js: Child process](https://nodejs.org/docs/latest-v24.x/api/child_process.html)
- [Node.js: Readline](https://nodejs.org/docs/latest-v24.x/api/readline.html) and [Stream (backpressure)](https://nodejs.org/docs/latest-v24.x/api/stream.html)
- [Kubernetes: Pod termination](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-termination)
