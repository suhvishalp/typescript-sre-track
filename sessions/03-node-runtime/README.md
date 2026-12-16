# Module 03 · Node.js runtime: processes, files, child processes and signals

Day 1 · 13:00–14:30 · [Study notes](NOTES.md)

**Goal:** treat your script as a well-behaved process. Read flags and env safely, set a proper exit code, walk the file system, run other programs with a timeout and no shell, and shut down cleanly on SIGTERM. Then build the two engines of a small `opsctl` CLI.

## By the end you can

- Read `process.argv` and `process.env`, and parse flags with `util.parseArgs`
- Send data to stdout and diagnostics to stderr, and set `process.exitCode` instead of calling `process.exit()`
- Build paths with `path.join` and walk a directory tree with `fs/promises`
- Run a program with `execFile` and a timeout, and explain why a shell string with user input is dangerous
- Read a big file line by line with `readline`, and handle SIGTERM with a graceful shutdown

## 1 · Code along with the trainer

The `walkthrough/` files are starters. Each one has `STEP` comments that tell you what to type. Type the code with the trainer, save, and run the step. `TRY` lines are experiments: uncomment one, read the error, then comment it out again. Each starter ends with `export {}` or a `void …` line that keeps lint quiet; leave it in.

| Step | File                                                       | Run it                     | Topic                                                 |
| ---- | ---------------------------------------------------------- | -------------------------- | ----------------------------------------------------- |
| 1    | [01-process.ts](walkthrough/01-process.ts)                 | `npm run lab -- 03 walk 1` | argv, env, `parseArgs`, stdout vs stderr, exit codes  |
| 2    | [02-files.ts](walkthrough/02-files.ts)                     | `npm run lab -- 03 walk 2` | `os`, `path.join`, `fs/promises`, recursive `readdir` |
| 3    | [03-child-process.ts](walkthrough/03-child-process.ts)     | `npm run lab -- 03 walk 3` | `execFile`, timeouts, `spawn`, shell injection        |
| 4    | [04-signals-streams.ts](walkthrough/04-signals-streams.ts) | `npm run lab -- 03 walk 4` | Streams and `readline`, SIGTERM and graceful shutdown |

Step 4.3 is in [helpers/worker.mjs](walkthrough/helpers/worker.mjs). After each step run `npm run typecheck`. It should print nothing (that means green). If you fall behind, the code for every step is in [NOTES.md](NOTES.md).

**On Windows:** set env vars with `$env:DEPLOY_ENV='production'` in PowerShell (not `DEPLOY_ENV=production npm …`), hide stderr with `2>$null`, and read the exit code with `$LASTEXITCODE`. Step 4.4 behaves differently because Windows has no POSIX signals; see NOTES section 6.

## 2 · Lab (pairs, about 25 minutes)

Work in `src/`. One person drives, one navigates; swap halfway. `src/demo.ts` is the finished CLI shell: it parses flags, prints usage and sets exit codes. It calls the two functions you write.

1. **`diskReport(dir, { top })`** in `src/disk-report.ts`
   - Walk `dir` recursively. Count only regular files (skip directories and symlinks).
   - Return `totalBytes`, `fileCount`, and `largest`: the `top` biggest files as `{ path, bytes }`.
   - `path` is relative to `dir` and uses `/` on every OS, for example `checkout-api/access.log`.
   - Sort biggest first. When two files have the same size, sort by path A to Z.
   - `top: 0` is valid (total only). A negative or fractional `top` rejects with a `RangeError`. A missing `dir` rejects with the fs error (`ENOENT`).
2. **`runCommand(cmd, args, { timeoutMs })`** in `src/run.ts`. Use `execFile`, never a shell.
   - exit code 0 → `{ kind: 'ok', stdout, stderr }`
   - non-zero exit → `{ kind: 'failed', exitCode, stderr }`
   - the program can't start (for example `ENOENT`) → `{ kind: 'failed', exitCode: null, stderr }` where `stderr` is the error message
   - still running after `timeoutMs` → the child is killed and the result is `{ kind: 'timeout', timeoutMs }`
3. **Use the CLI** and check the exit code after each command (`echo $?`, or `$LASTEXITCODE` in PowerShell):
   ```sh
   npm run lab -- 03 demo
   npm run lab -- 03 demo disk sessions --top 5
   npm run lab -- 03 demo disk nope
   npm run lab -- 03 demo exec
   npm run lab -- 03 demo exec -- node -e "console.error('db down'); process.exit(3)"
   npm run lab -- 03 demo exec --timeout-ms 200 -- node -e "setTimeout(() => {}, 3000)"
   ```

## 3 · Run and check

```sh
npm run lab -- 03 demo       # opsctl disk report of fixtures/var-log
npm run lab -- 03 test       # acceptance checks for this module
npm run typecheck            # whole-repo type check
npm run lint                 # lint
```

The tests create their own files in a temp folder (`os.tmpdir()`) and delete them afterwards. Every program they run is `process.execPath`, the node binary, so they pass on macOS, Linux and Windows.

**You're done when:**

- the demo prints `total: 21857 bytes in 6 files` and lists `checkout-api/access.log.1` (8367 bytes) first
- `npm run lab -- 03 test` shows 14 passed
- `npm run typecheck` is silent and `npm run lint` is clean

## Stuck?

- `expected +0 to be 2610`? A plain `readdir(dir)` only looks at the top level. Which option walks the tree?
- Directories in your report? `readdir` with `withFileTypes: true` gives you `entry.isFile()`.
- `readdir` gives names, not sizes. Which call from code-along step 2.4 gives `size`?
- Paths look like `/var/folders/...` or use `\`? Use `path.relative(dir, full)`, then split on `path.sep` and join with `/`.
- Timeout test fails? Look at the error from code-along step 3.3. Which field says Node killed the child? Check it **before** the exit code.
- Missing-program test fails? Print `typeof error.code`. It's a string (`'ENOENT'`), not a number.

## Extra practice

Add a `--min-bytes N` flag to the `disk` command in `src/demo.ts`. Only files of at least N bytes appear in `largest`. A bad number is a usage error: message on stderr, exit code 2. Decide whether `totalBytes` should still count the small files, and write your decision in the usage text.
