/**
 * Module 03 · Code-along 2 — Files, paths and the host: fs/promises, path, os
 *
 * Run it:    npm run lab -- 03 walk 2
 * Check it:  npm run typecheck
 *
 * Everything happens in a fresh temp directory that is deleted at the end.
 */
// Uncomment the imports as you need them.
// import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
// import os from 'node:os';
// import path from 'node:path';

// STEP 2.1 — os: who and what is this host?
// TODO: const [load1] = os.loadavg();            (always [0, 0, 0] on Windows)
//       const gib = (bytes: number) => (bytes / 1024 ** 3).toFixed(1);
//       Log '2.1 host:' os.hostname() and '· cpus:' os.cpus().length
//       Log '2.1 load1:' load1?.toFixed(2)       (why the ?. — hover load1)
//       Log '2.1 memory GiB free/total:' gib(os.freemem()) '/' gib(os.totalmem())
//       Log '2.1 tmpdir is absolute:' path.isAbsolute(os.tmpdir())

// STEP 2.2 — path.join, never string concatenation with '/'.
// TODO: const root = await mkdtemp(path.join(os.tmpdir(), 'opsctl-'));
//       const logDir = path.join(root, 'var', 'log', 'checkout-api');
//       Log '2.2 separator:' JSON.stringify(path.sep)
//       Log '2.2 relative:' path.relative(root, logDir)

// TODO: open try { ... } finally { ... } here. Steps 2.3–2.5 go inside the try.
//       The finally block: await rm(root, { recursive: true, force: true });
//       then log '2.5 cleaned up temp dir'.

// STEP 2.3 — write and read files (mkdir recursive is like mkdir -p).
// TODO: await mkdir(logDir, { recursive: true });
//       write 'line one\nline two\n' to logDir/access.log and 'ok\n' to root/var/log/boot.log
//       read access.log back as 'utf8' and log '2.3 lines:' with the line count.

// STEP 2.4 — stat and readdir({ recursive: true }).
// TODO: const info = await stat(path.join(logDir, 'access.log'));
//       Log '2.4 size:' info.size 'bytes · isFile:' info.isFile()
//       const entries = await readdir(root, { recursive: true, withFileTypes: true });
//       Map each entry to `${'dir ' or 'file'} ${relative path}`
//       (full path = path.join(entry.parentPath, entry.name)), sort, and log each with '2.4'.

// STEP 2.5 — a missing file is an error with a code, not a crash you can't read.
// TODO: try to readFile root/missing.log; in the catch, read
//       (error as NodeJS.ErrnoException).code and log '2.5 caught:' with it.

// TRY 2.4 — stat result fields are typed. What does the checker say?
// const info2 = await stat(os.tmpdir());
// console.log(info2.isDir());

export {};
