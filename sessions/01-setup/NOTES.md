# Session 01 study notes · TypeScript architecture and setup

[Session lab](README.md)

These notes follow the code-along in order. Each section has the idea, then the finished code from the walkthrough so you can catch up or revise. Outputs are from macOS; they're the same on Linux and Windows unless noted.

---

## 1. TypeScript is JavaScript plus a checker

TypeScript is JavaScript with **type annotations** added. A tool called the **type checker** reads those annotations and reports mistakes **before** the program runs. Then the annotations are removed, and what runs is ordinary JavaScript.

|                    | Static type checking                                                       | Runtime                                              |
| ------------------ | -------------------------------------------------------------------------- | ---------------------------------------------------- |
| When               | Before the program runs: in the editor, or when you run `tsc`              | While the program runs                               |
| Who                | The TypeScript checker (`tsc`, and the editor, which uses the same engine) | Node.js running JavaScript                           |
| Sees               | Your source code and its types                                             | Real values: env vars, files, API responses          |
| Catches            | Typos in property names, wrong argument types, missing cases               | Whatever actually happens: bad input, network errors |
| Knows about types? | Yes                                                                        | **No.** Types are gone by then.                      |

Two consequences you'll meet all course:

1. **TypeScript can't check data that arrives at runtime** (env vars, JSON, HTTP responses). You still need runtime checks for that (Sessions 04 and 11).
2. **Running a `.ts` file doesn't mean it type-checked.** `tsx` and `node` remove the types and run the code without checking them.

## 2. JavaScript runs whatever you give it (code-along 1)

[`01-js-health.mjs`](walkthrough/01-js-health.mjs) is plain JavaScript. It runs, prints a plausible report, and is wrong:

```
1 slow after: 300 ms
1 checkout-api    123 ms OK
1 inventory-api   412 ms OK        ← 412 ms is over 300 ms: should be SLOW
1 payments-api     87 ms DOWN
```

- **Bug 1: a typo.** `check.latencyMS` (capital S) doesn't exist, so it's `undefined`. `undefined > 300` is `false`, so nothing is ever slow. JavaScript doesn't complain.
- **Bug 2: a string from the environment.** `process.env.WARMUP_MS ?? 0` is a **string** when the variable is set. `'50' + 300` is `'50300'` (string concatenation), so with `WARMUP_MS=50` the threshold becomes 50,300 ms. The bug only shows up where the variable is set, for example in production.

## 3. The same code in TypeScript (code-along 2)

Remove the `// @ts-nocheck` line and the checker reports both bugs straight away:

```
02-ts-health.ts(29,21): error TS2365: Operator '+' cannot be applied to types 'string | number' and 'number'.
02-ts-health.ts(34,22): error TS2551: Property 'latencyMS' does not exist on type '{ service: string; status: number; latencyMs: number; }'. Did you mean 'latencyMs'?
```

How to read an error: **file(line,column): error TScode: message**. The code (`TS2551`) is searchable. The end of the message often tells you the fix.

Even with those errors, `npm run lab -- 01 walk 2` still **runs** and prints the wrong report, because `tsx` doesn't check types. Only `tsc` (here, through `npm run typecheck`) and the editor do.

**Inference vs annotation.** TypeScript worked out the type of `checks` on its own (inference). Adding an `interface` and the annotation `HealthCheck[]` states your intent, gives the type a name, and makes error messages easier to read.

### Walkthrough step 2 code (fixed)

```ts
interface HealthCheck {
  service: string;
  status: number;
  latencyMs: number;
}

const checks: HealthCheck[] = [
  { service: 'checkout-api', status: 200, latencyMs: 123 },
  { service: 'inventory-api', status: 200, latencyMs: 412 },
  { service: 'payments-api', status: 503, latencyMs: 87 },
];

// Environment variables are always strings, so convert on purpose.
const warmupMs = Number(process.env.WARMUP_MS ?? '0');
const slowAfterMs = warmupMs + 300;

console.log('2 slow after:', slowAfterMs, 'ms');
for (const check of checks) {
  const down = check.status >= 500;
  const slow = check.latencyMs > slowAfterMs;
  const verdict = down ? 'DOWN' : slow ? 'SLOW' : 'OK';
  console.log(
    '2',
    check.service.padEnd(14),
    String(check.latencyMs).padStart(4),
    'ms',
    verdict,
  );
}
```

## 4. `tsc`, `tsx` and Node.js (code-along 3)

| Tool           | What it does                                                                                        | Checks types? | Output                                        | Use it for                                   |
| -------------- | --------------------------------------------------------------------------------------------------- | ------------- | --------------------------------------------- | -------------------------------------------- |
| `tsc`          | The TypeScript compiler. Checks the whole project, then writes `.js` files (unless `noEmit` is set) | **Yes**       | `.js`, plus optional `.d.ts` and `.map` files | CI, builds, `npm run typecheck`              |
| `tsx`          | Removes the types in memory and runs the code with Node                                             | No            | None (runs directly)                          | Running scripts and tests during development |
| `node file.ts` | Node 24 can remove types itself ("type stripping") and run the file                                 | No            | None                                          | Quick scripts with simple syntax             |

**Node.js** is the runtime: it runs JavaScript outside the browser and gives you files, processes, the network and environment variables. TypeScript doesn't replace Node; it sits in front of it.

**Node's type stripping only removes syntax that can simply be deleted** (annotations, interfaces, type aliases). An `enum` generates real code, so `node` refuses it:

```
SyntaxError [ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX]: TypeScript enum is not supported in strip-only mode
```

`tsx` and `tsc` both handle enums.

### What `tsc` emits

Compile one file:

```sh
npx tsc sessions/01-setup/walkthrough/03-runners.ts --outDir dist/emit --module nodenext --target es2022
```

`dist/emit/03-runners.js` contains:

<!-- prettier-ignore -->
```js
function classify(probe, sloMs) {
    return probe.latencyMs > sloMs ? 'slow' : 'ok';
}
const probe = { service: 'inventory-api', latencyMs: 412 };
console.log('3.2', probe.service, 'is', classify(probe, 300));
console.log('3.2 at runtime it is a plain object:', JSON.stringify(probe));
export {};
```

The `type`, the `interface`, `readonly` and every annotation are gone. Everything else is your code, unchanged. (`export {}` marks the file as an ES module.)

### Walkthrough step 3 code

```ts
type Verdict = 'ok' | 'slow';

interface Probe {
  readonly service: string;
  latencyMs: number;
}

function classify(probe: Probe, sloMs: number): Verdict {
  return probe.latencyMs > sloMs ? 'slow' : 'ok';
}

const probe: Probe = { service: 'inventory-api', latencyMs: 412 };
console.log('3.2', probe.service, 'is', classify(probe, 300));
console.log('3.2 at runtime it is a plain object:', JSON.stringify(probe));
```

Output:

```
3.2 inventory-api is slow
3.2 at runtime it is a plain object: {"service":"inventory-api","latencyMs":412}
```

## 5. IntelliSense (code-along 4)

The editor runs the same checker as `tsc`, continuously, and uses it to help you:

| Feature          | VS Code shortcut           | What it gives you                                 |
| ---------------- | -------------------------- | ------------------------------------------------- |
| Hover            | Mouse over a name          | Its type and its `/** doc comment */`             |
| Autocomplete     | Type `.`, or Ctrl+Space    | Only the properties that exist on that type       |
| Quick fix        | Ctrl+. (Cmd+. on Mac)      | Fixes such as "Add import", "Change spelling to…" |
| Go to definition | F12, or Ctrl/Cmd+click     | Opens where the name is defined                   |
| Rename symbol    | F2                         | Renames it everywhere it's used, across files     |
| Problems panel   | Ctrl+Shift+M (Cmd+Shift+M) | Every error in open files                         |

**Imports name the `.js` file.** In a Node ES module project you write `import { fleet } from './helpers/fleet.js'` even though the file is `fleet.ts`. The import must match the file that will exist **after** compiling. `tsc` and `tsx` both understand this.

**`readonly` protects data.** `fleet` is `readonly Service[]`, so `fleet.push(…)` is an error:

```
TS2339: Property 'push' does not exist on type 'readonly Service[]'.
```

### Walkthrough step 4 code

```ts
import { fleet, formatMs } from './helpers/fleet.js';

for (const service of fleet) {
  console.log(
    '4',
    service.name.padEnd(14),
    service.team.padEnd(14),
    formatMs(service.sloMs),
  );
}

const teams = new Set(fleet.map((service) => service.team));
console.log('4 teams:', [...teams].join(', '));
```

Output:

```
4 checkout-api   payments-core  300 ms
4 inventory-api  catalogue      300 ms
4 payments-api   payments-core  250 ms
4 teams: payments-core, catalogue
```

## 6. Project layout

```
participant-repo/
├── package.json          "type": "module" → .js files are ES modules; scripts; devDependencies
├── package-lock.json     exact versions of every dependency (npm ci installs these)
├── tsconfig.json         compiler settings for the whole repo (noEmit: it only checks)
├── tsconfig.build.json   extends tsconfig.json and turns emitting on, into dist/
├── node_modules/         installed tools: typescript, tsx, vitest, @types/node …
│   └── .bin/tsc          what `npx tsc` runs
├── sessions/             your work, one folder per session
└── dist/                 compiled output (generated; never edit, not in git)
```

A typical single project, like the lab workspace:

```
workspace/
├── tsconfig.json         rootDir: ./src  outDir: ./dist
├── src/                  TypeScript you write
│   ├── health.ts
│   └── slo.ts
└── dist/                 JavaScript tsc writes (mirrors src/)
    ├── health.js   health.js.map   health.d.ts
    └── slo.js      slo.js.map      slo.d.ts
```

| Setting             | Meaning                                                                                      |
| ------------------- | -------------------------------------------------------------------------------------------- |
| `rootDir`           | The folder your sources live in. Output mirrors the structure inside it.                     |
| `outDir`            | Where emitted files go. Without it, `.js` files land next to your `.ts` files.               |
| `strict`            | Turns on all the strict checks. Always on in this course.                                    |
| `module` / `target` | Which module system and which JavaScript version to emit (Session 02 covers these properly). |
| `types`             | Which global type packages to load. `["node"]` makes `process`, `Buffer` and friends known.  |

| Emitted file | What it is                                                                                                                          |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `.js`        | The code Node runs                                                                                                                  |
| `.d.ts`      | **Declaration file**: only the types, no code. Lets other TypeScript code use your JavaScript with full type checking (Session 05). |
| `.js.map`    | **Source map**: links each line of `.js` back to the `.ts` line, so stack traces and debuggers show your TypeScript                 |

---

## Recall questions

1. Name one bug TypeScript catches before runtime and one problem it can't catch at all.
2. `npm run lab -- 01 walk 2` runs a file that has type errors. Why doesn't it refuse?
3. Which of `tsc`, `tsx` and `node file.ts` checks types?
4. Why does Node refuse to run a file that contains an `enum`?
5. What's the type of `process.env.WARMUP_MS`, and how do you get a number from it?
6. Why does `import … from './slo.js'` work when there's only a `slo.ts` file?
7. You compiled without `outDir`. Where did the `.js` files go?
8. What's in a `.d.ts` file? What's a `.map` file for?

<details><summary>Answers</summary>

1. Caught: a misspelt property, a string where a number is expected. Not caught: a bad value from outside, such as `SLO_MS=300ms`, which becomes `NaN` at runtime.
2. It runs through `tsx`, which removes the types and runs the code without checking them.
3. Only `tsc` (and the editor, which uses the same checker).
4. Node only strips syntax it can delete. An enum compiles to real JavaScript code, which stripping can't produce.
5. `string | undefined`. Use `Number(process.env.WARMUP_MS ?? '0')` and, for real input, validate the result.
6. With `module: nodenext`, imports name the file that will exist after compiling. `tsc` and `tsx` map `./slo.js` back to `slo.ts` while checking and running.
7. Next to the `.ts` files they came from.
8. A `.d.ts` file holds types only, no code. A `.map` file links emitted JavaScript back to the TypeScript source for stack traces and debugging.

</details>
