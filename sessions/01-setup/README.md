# Session 01 · TypeScript architecture and setup

Day 1 · 09:00–10:30 · [Study notes](NOTES.md)

**Goal:** understand what TypeScript adds to JavaScript and what it doesn't. Know which tool checks your code and which tools only run it, set up a TypeScript workspace from scratch, compile it, and read the JavaScript the compiler produces.

## By the end you can

- Explain the difference between **static type checking** (before the code runs) and **runtime** (while it runs), and why types disappear at runtime
- Say what `tsc`, `tsx` and Node.js each do, and which of them actually checks types
- Use the editor's IntelliSense: hover, autocomplete, quick fix, go to definition, rename
- Describe the layout of a TypeScript project: `package.json`, `tsconfig.json`, `src/`, `dist/`
- Create a `tsconfig.json`, compile a small project with `tsc`, run the output with Node, and inspect the emitted JavaScript

## The case study

You are on call for three services: `checkout-api`, `inventory-api` and `payments-api`. Their SLO is 99.9% availability and p95 latency under 300 ms. Every session adds a typed tool to your on-call toolkit. Today: a health report you build with the TypeScript compiler.

## 1 · Code along with the trainer

The `walkthrough/` files are starters. `STEP` comments tell you what to do. `TRY` lines are experiments: uncomment one, see what happens, then comment it out again.

| Step | File                                                 | Run it                     | Topic                                                   |
| ---- | ---------------------------------------------------- | -------------------------- | ------------------------------------------------------- |
| 1    | [01-js-health.mjs](walkthrough/01-js-health.mjs)     | `npm run lab -- 01 walk 1` | Plain JavaScript runs with silent bugs                  |
| 2    | [02-ts-health.ts](walkthrough/02-ts-health.ts)       | `npm run lab -- 01 walk 2` | The same code in TypeScript: static checking vs runtime |
| 3    | [03-runners.ts](walkthrough/03-runners.ts)           | `npm run lab -- 01 walk 3` | `tsx`, `node` and `tsc`; what the compiler emits        |
| 4    | [04-intellisense.ts](walkthrough/04-intellisense.ts) | `npm run lab -- 01 walk 4` | IntelliSense, imports, `readonly`                       |

After each step, run `npm run typecheck`. No output means no errors. If you fall behind, the finished code for every step is in [NOTES.md](NOTES.md).

**On Windows:** set an environment variable with `$env:WARMUP_MS='50'` in PowerShell (not `WARMUP_MS=50 npm …`), and clear it afterwards with `Remove-Item Env:WARMUP_MS`.

## 2 · Lab 1: initialise a TypeScript workspace (pairs, about 25 minutes)

You work in [workspace/](workspace/), a tiny project of its own with two files: `src/slo.ts` (finished; don't change it) and `src/health.ts` (doesn't compile yet). It has no `tsconfig.json`; you create one. One person drives, one navigates; swap at task 4.

Open a terminal **in the workspace folder** for tasks 1–6:

```sh
cd sessions/01-setup/workspace
```

1. **Run it without checking.** `npx tsx src/health.ts`. It prints a report. Remember this: `tsx` ran the file, so does that mean the file is correct?
2. **Create the config.** `npx tsc --init`. Open the new `tsconfig.json` and read it. Find `module`, `target`, `strict`, `types`, and the commented-out `rootDir` and `outDir`.
3. **Compile with the defaults.** `npx tsc`. Read every error: file, line, code (`TSxxxx`) and message. Then look inside `src/`. Where did the compiler put its output? Delete every generated file in `src/` (keep only `health.ts` and `slo.ts`).
4. **Fix the config** in `tsconfig.json` (swap drivers first):
   - uncomment `"rootDir": "./src"` and `"outDir": "./dist"`
   - change `"types": []` to `"types": ["node"]` so the checker knows about Node.js names such as `process`
5. **Fix the code** in `src/health.ts`. Run `npx tsc` after each fix; a new error may appear once an earlier one is gone. Use the hint at the end of each error message.
6. **Build and run.** `npx tsc` prints nothing when it succeeds. Then run the emitted JavaScript:

   ```sh
   node dist/health.js
   SLO_MS=100 node dist/health.js        # PowerShell: $env:SLO_MS='100'; node dist/health.js
   ```

7. **Inspect the emitted JavaScript.** Open `dist/health.js`, `dist/slo.js` and `dist/slo.d.ts` side by side with the sources, and answer with your partner:
   - Where did `interface HealthCheck` and `type Verdict` go? Where do they still exist?
   - What happened to the import of `HealthCheck` in `health.js`?
   - What is in a `.d.ts` file, and who would use it?
   - What do the `.map` files point to?
8. **Check.** Go back to the repo root (`cd ../../..`) and run `npm run lab -- 01 test`.

**Expected report:**

```
health report (SLO 300 ms)
checkout-api   200   123 ms  OK
inventory-api  200   412 ms  SLOW
payments-api   503    87 ms  DOWN
1 of 3 healthy
```

## 3 · Run and check

```sh
npm run lab -- 01 test       # acceptance checks for this session (from the repo root)
npm run typecheck            # whole-repo type check
npm run lint                 # lint
```

The tests read your `workspace/tsconfig.json`, compile the workspace into a temporary folder, and run the result.

**You're done when:**

- `npx tsc` in the workspace prints nothing, and `node dist/health.js` prints the expected report
- `npm run lab -- 01 test` shows 9 passed
- you can answer the four questions in task 7

## Stuck?

- `npx tsc` prints nothing and no `dist/` folder appears? There's no `tsconfig.json` in the workspace yet, so `tsc` walked up the folders and checked the repo's own config instead. Run `npx tsc --init` **inside** `sessions/01-setup/workspace`.
- `TS2591: Cannot find name 'process'`? The `types` list in `tsconfig.json` doesn't include `"node"` yet.
- `TS2835: Relative import paths need explicit file extensions`? Read the end of the message: it tells you exactly what to write.
- `TS2345: Argument of type 'string | 300' is not assignable to parameter of type 'number'`? Environment variables are strings. Convert on purpose: `Number(process.env.SLO_MS ?? '300')`.
- Output in `dist/src/health.js` instead of `dist/health.js`? `rootDir` isn't set to `./src`.
- The test says `tsc output: expected '…' to be ''`? Run `npx tsc` in the workspace and read the error it prints.

## Extra practice

1. Run `node src/health.ts` (Node 24 can run TypeScript directly). Why does it fail with `ERR_MODULE_NOT_FOUND` when `tsx` worked? Hint: which file does `./slo.js` name, and which files exist in `src/`?
2. Run `SLO_MS=300ms node dist/health.js`. The code compiles and the types are correct, so why is the report wrong? What would you need to add? (You'll do it properly in Session 11.)
3. In `tsconfig.json`, change `"target"` to `"es5"` and rebuild. What does `dist/slo.js` look like now? Change it back.
