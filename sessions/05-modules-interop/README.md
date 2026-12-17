# Session 05 · Modern JS interoperability

Day 2 · 09:00–10:30 · [Study notes](NOTES.md)

**Goal:** make TypeScript and JavaScript work together. Split code into ES modules, find out where a package's types come from, describe JavaScript you keep with declaration files, rely on structural typing, and protect arrays with `readonly`. In the lab you convert a small JavaScript ops library to TypeScript without changing what it does.

## By the end you can

- Use named, default and namespace imports, re-export through a barrel file, and explain why this repo needs `import type` (`verbatimModuleSyntax`) and `.js` at the end of relative imports
- Find where a package's types come from (bundled in the package, an `@types/*` package, or nowhere) and declare a module that has none
- Write a `.d.ts` declaration file for JavaScript you keep, and extend a global type with `declare global`
- Predict when structural typing accepts an object and when an excess property check rejects it
- Use `readonly T[]`, `ReadonlyArray<T>` and `as const` so a function can promise not to change its input
- Convert a JavaScript module to TypeScript, one file at a time, with tests that prove the behaviour didn't change

## The case study

You are on call for `checkout-api`, `inventory-api` and `payments-api` (SLO 99.9% availability, p95 under 300 ms). The team's ops library, which parses durations, computes p95 and pages the on-call engineer, was written in JavaScript years ago. Today you move it to TypeScript, and the checker finds a bug nobody noticed.

## 1 · Code along with the trainer

The `walkthrough/` files are starters. `STEP` comments tell you what to do; `TODO` comments hold the code to type. `TRY` lines are experiments: uncomment one, see what happens, then comment it out again. Three steps ask you to **create a new file** (a `.d.ts`); the starter comment shows its contents.

| Step | File                                                 | Run it                     | Topic                                                                       |
| ---- | ---------------------------------------------------- | -------------------------- | --------------------------------------------------------------------------- |
| 1    | [01-modules.ts](walkthrough/01-modules.ts)           | `npm run lab -- 05 walk 1` | Named, default and namespace imports; a barrel file; `import type`          |
| 2    | [02-packages.ts](walkthrough/02-packages.ts)         | `npm run lab -- 05 walk 2` | Where package types come from; `declare module` for a package without types |
| 3    | [03-declarations.ts](walkthrough/03-declarations.ts) | `npm run lab -- 05 walk 3` | A `.d.ts` for a JavaScript file; `declare global`                           |
| 4    | [04-shapes.ts](walkthrough/04-shapes.ts)             | `npm run lab -- 05 walk 4` | Structural typing, excess property checks, readonly arrays, `as const`      |

Helper modules live in `walkthrough/helpers/`: `budget.ts` and `metrics.ts` (TypeScript), `legacy-ops.js` (JavaScript you keep), and `index.ts` (the barrel you write in step 1.4).

After each step, run `npm run typecheck`. No output means no errors. If you fall behind, the finished code for every step is in [NOTES.md](NOTES.md).

**On Windows:** set an environment variable with `$env:DEPLOY_ENV='production'` in PowerShell (not `DEPLOY_ENV=production npm …`), and clear it afterwards with `Remove-Item Env:DEPLOY_ENV`.

## 2 · Lab 5: convert a JavaScript ops library to TypeScript (pairs, about 25 minutes)

One person drives, one navigates; swap after task 3.

```
src/lib/          the ops library: JavaScript now, TypeScript when you're done
  types.ts        empty: the shared types go here (task 1)
  duration.js     → duration.ts    (task 2)  parse '5m', format 1500 as '1.5s'
  thresholds.js   → thresholds.ts  (task 3)  p95, which services breach the SLO
  alerts.js       → alerts.ts      (task 4)  format an alert, page the on-call engineer
  index.js        → index.ts       (task 5)  the barrel: the library's public API
src/vendor/
  pager.js        the paging vendor's SDK. Pretend it came from npm: never edit it.
  pager.d.ts      doesn't exist yet: you write it (task 4)
src/demo.ts       runs the library on a small scenario
```

**Before you start**, run both of these from the repo root and keep the output:

```sh
npm run lab -- 05 demo
npm run lab -- 05 test        # 9 failed | 4 passed (13)
```

The 4 green tests check behaviour (durations, p95 values, breaches, alerts). They are your safety net: they must **stay** green while you convert.

**How to convert one file.** Rename it from `.js` to `.ts` (VS Code: right-click → Rename; if it offers to update imports, choose no: `./duration.js` is already the right import path for `duration.ts`). Delete the `TODO` comment at the top. Run `npm run typecheck` and fix what it reports, then run the tests. Convert the files **in the order below**: each file's imports are already TypeScript by the time you reach it.

1. **Shared types** (`types.ts`). Export these four, with exactly these names, then delete `export {};`:
   - `ServiceName`: `'checkout-api' | 'inventory-api' | 'payments-api'`
   - `Severity`: `'critical' | 'major' | 'minor'`
   - `Alert`: `service` (a `ServiceName`), `severity`, `message` (a string) and an optional `incidentId` (a string)
   - `ServiceLatency`: `name` (a `ServiceName`) and `samples`, the latency numbers. The library never changes them: say so in the type.
2. **`duration.js` → `duration.ts`.** Type the parameters and return values. `parseDuration` returns `undefined` for text that isn't a duration; its return type must say so.
3. **`thresholds.js` → `thresholds.ts`.** Import `ServiceLatency` from `./types.js` (it's a type). Neither function may change the arrays it's given: make both parameters readonly. The checker then points at a real bug. Fix it without changing any result, and fix anything else the checker reports.
4. **`alerts.js` → `alerts.ts`, and `src/vendor/pager.d.ts`.** Type `formatAlert(alert)` and `pageFor(alert, routingKey)` with your `Alert` type. The import from `'../vendor/pager.js'` fails, because the vendor SDK has no types. Don't touch `pager.js`. Read its comment and create `src/vendor/pager.d.ts` next to it, declaring:
   - `PagerSeverity`: `'critical' | 'error' | 'warning' | 'info'` (the vendor's words, not ours)
   - `PageEvent`: `summary` (string), `severity` (a `PagerSeverity`), optional `source` (string)
   - `PageReceipt`: `status` (always `'queued'`), `dedupKey` (string), `severity` (a `PagerSeverity`), `summary` (string)
   - `PAGER_API_VERSION`: a number
   - `triggerPage(routingKey, event)`: takes a string and a `PageEvent`, returns a `PageReceipt`

   Then fix the error that's left in `alerts.ts`. `pageFor` returns `PageReceipt | undefined`.

5. **`index.js` → `index.ts`.** Also re-export the four types from `./types.js`, so users of the library can import everything from `index.js`.

Finally, run `npm run lab -- 05 demo` again and compare with the output you kept. Exactly one thing should differ: the `samples` column, because of the bug you fixed in task 3.

**Expected demo output when you're done:**

```
SLO limit 300ms = 300 ms
checkout-api   p95 210ms  samples 120 135 128 210 119
inventory-api  p95 412ms  samples 380 412 395 290 405
payments-api   p95 101ms  samples 88 92 87 95 101
over SLO: inventory-api
[MAJOR] inventory-api: p95 412ms over SLO 300ms (INC-1001)
paged: {"status":"queued","dedupKey":"rk_inventory-1","severity":"error","summary":"[MAJOR] inventory-api: p95 412ms over SLO 300ms (INC-1001)"}
minor paged: undefined
```

## 3 · Run and check

```sh
npm run lab -- 05 test       # acceptance checks for this session (from the repo root)
npm run lab -- 05 demo       # the library on a small scenario
npm run typecheck            # whole-repo type check
npm run lint                 # lint
```

The tests load the library through `src/lib/index.js`, so they work while it is still JavaScript. The type checks in the last group compile small snippets against your files, so they only pass once a file is TypeScript (or, for the vendor SDK, once `pager.d.ts` exists).

**You're done when:**

- `npm run lab -- 05 test` shows 13 passed
- `npm run typecheck` prints nothing, and `npm run lint` is clean
- the demo prints the expected output above, and you can say which line changed and why

## Stuck?

- `TS7006: Parameter 'text' implicitly has an 'any' type`? That's the starting point of every converted file: each parameter needs a type.
- `TS2339: Property 'sort' does not exist on type 'readonly number[]'`? The readonly type is doing its job. What does `sort` do to the array it's called on? How can you sort without touching the caller's array?
- `TS2322: Type 'number | undefined' is not assignable to type 'number'` (or `TS2532: Object is possibly 'undefined'` where `breaches` calls `p95`)? Indexing an array can miss (Session 02's `noUncheckedIndexedAccess`). What should `p95` return then? Read its comment.
- `TS1484: '…' is a type and must be imported using a type-only import`? Code-along step 1.3.
- `TS7016: Could not find a declaration file for module '../vendor/pager.js'`? Expected in task 4. Create `src/vendor/pager.d.ts`, next to `pager.js`.
- `TS2306: File '…/pager.d.ts' is not a module`? Your declarations aren't exported.
- `TS1183: An implementation cannot be declared in ambient contexts`? A `.d.ts` file has no function bodies: end the signature with `;`.
- `TS2322: Type 'string' is not assignable to type 'PagerSeverity'` in `alerts.ts`? Hover over `PAGER_SEVERITY`: what type did TypeScript infer for its values? Code-along step 4.4 showed how to keep literal types.
- `TS1205: Re-exporting a type when 'verbatimModuleSyntax' is enabled requires using 'export type'`? Code-along step 1.4.
- `TS5097: An import path can only end with a '.ts' extension`? VS Code updated your imports when you renamed. Put `.js` back.
- The demo crashes with `does not provide an export named 'Alert'`? A type is exported or imported without `type`; `npm run typecheck` shows where.
- `src/lib has no .js files left` fails? You copied the file instead of renaming it. Delete the `.js`.
- A behaviour test turned red? You changed what a function does. Compare with the original in your editor's history or with `git diff`.

## Extra practice

1. In `alerts.ts`, delete `as const` (or whatever you used in task 4) and hover over `PAGER_SEVERITY`. Why does TypeScript widen `'error'` to `string` unless you ask it not to?
2. In `index.ts`, replace your type re-export with `export type * from './types.js';`. What's the difference? When would you prefer the explicit list?
3. `semver` is another package in `node_modules` with no types. Write `walkthrough/types/semver.d.ts` declaring just `gt(a: string, b: string): boolean` and `valid(version: string): string | null`, then use them in a scratch file to decide whether deploy `1.10.0` is newer than `1.9.0`. (Plain string comparison says it isn't.)
4. Open `node_modules/@types/node/package.json` and `node_modules/@types/node/path.d.ts`. Find the line that declares the module `"node:path"`. How is it different from your `declare module 'ms'`?
