# Session 05 study notes · Modern JS interoperability

[Session lab](README.md)

These notes follow the code-along in order. Each section has the idea, then the finished code from the walkthrough so you can catch up or revise. Outputs are from macOS; they're the same on Linux and Windows unless noted. Line numbers in compiler errors depend on where you typed the code.

---

## 1. ES modules (code-along 1)

Every `.ts` file in this repo is an **ES module**: it has its own scope, and other files only see what it **exports**. `package.json` says `"type": "module"`, so Node treats the emitted `.js` files as ES modules too.

### Exports and imports

| You write in the module            | The importer writes                         | Notes                                                                      |
| ---------------------------------- | ------------------------------------------- | -------------------------------------------------------------------------- |
| `export const SLO_TARGET = 0.999;` | `import { SLO_TARGET } from './budget.js';` | **Named** export: braces, and the name must match                          |
| `export function errorBudget(…)`   | `import { errorBudget as budget } from …`   | `as` renames on import                                                     |
| `export default function format…`  | `import formatBudget from './budget.js';`   | **Default** export: no braces, the importer picks the name. One per module |
| `export interface BudgetReport`    | `import type { BudgetReport } from …`       | A **type** export: import it with `type` (see below)                       |
| (anything exported)                | `import * as helpers from './index.js';`    | **Namespace** import: every export as one object, `helpers.errorBudget`    |

Named exports are the norm in TypeScript code: editors can auto-import them, rename them safely, and a typo in the name is a compile error. Use a default export only when a module has one obvious main thing.

### Re-exports and barrel files

A **barrel** is a file (usually `index.ts`) that re-exports from other modules, so users have one import path:

```ts
export { SLO_TARGET, errorBudget } from './budget.js'; // re-export named values
export { default as formatBudget } from './budget.js'; // re-export a default under a name
export type { BudgetReport } from './budget.js'; // re-export a type
```

Barrels define a folder's **public API**: what's not re-exported is internal. Keep them small; a barrel that re-exports a huge folder makes every importer load all of it.

### Relative imports end in `.js`

With `module` / `moduleResolution` set to `NodeNext`, a relative import names the file that will exist **after** compiling: `'./helpers/budget.js'` for `budget.ts`. Node's ES module loader never guesses extensions, so `tsc` insists:

```
error TS2835: Relative import paths need explicit file extensions in ECMAScript imports when '--moduleResolution' is 'node16' or 'nodenext'. Did you mean './helpers/budget.js'?
```

Package imports (`'zod'`, `'node:path'`) have no extension: they're resolved through `node_modules`.

### `import type` and `verbatimModuleSyntax`

This repo's `tsconfig.json` has `verbatimModuleSyntax: true`. It means **what you write is what's emitted**: an import without `type` stays in the JavaScript, and an import with `type` is deleted.

So a name that exists only for the checker (an interface, a type alias) must be imported with `type`, otherwise the emitted JavaScript asks for an export that doesn't exist at runtime. The checker refuses:

```
error TS1484: 'BudgetReport' is a type and must be imported using a type-only import when 'verbatimModuleSyntax' is enabled.
```

And if you run it anyway with `tsx`, which reads the same setting and keeps the import:

```
import { BudgetReport } from './helpers/budget.js';
         ^
SyntaxError: The requested module './helpers/budget.js' does not provide an export named 'BudgetReport'
```

**Why the setting exists.** Without it, `tsc` decides on its own which imports to drop, by looking at whether each name is used as a value. Tools that compile one file at a time (`tsx`, esbuild, Node's type stripping) can't make that decision: they don't read the other file, so they can't tell a type from a value. With `verbatimModuleSyntax`, every tool produces the same JavaScript from the same file.

| You write                                    | Emitted JavaScript                         |
| -------------------------------------------- | ------------------------------------------ |
| `import type { BudgetReport } from './b.js'` | nothing (the whole line is erased)         |
| `import { isSlow, type LatencySample } …`    | `import { isSlow } …`                      |
| `import { type BudgetReport } from './b.js'` | `import {} from './b.js'` (still loads it) |
| `export type { BudgetReport } from './b.js'` | nothing                                    |

Re-exporting a type without `type` is the same mistake, with its own error code:

```
error TS1205: Re-exporting a type when 'verbatimModuleSyntax' is enabled requires using 'export type'.
```

### What `tsc` emits

```sh
npx tsc sessions/05-modules-interop/walkthrough/01-modules.ts --outDir dist/emit05 --module nodenext --target es2022
```

`dist/emit05/01-modules.js` starts like this. The `import type` line is gone (along with the comment above it); the other imports are unchanged:

<!-- prettier-ignore -->
```js
// STEP 1.1 — named imports: braces, and the names must match the exports.
import { SLO_TARGET, errorBudget } from './helpers/budget.js';
// STEP 1.2 — a default import: no braces, and you choose the local name.
import formatBudget from './helpers/budget.js';
// STEP 1.4 — a namespace import from the barrel: every export of helpers/index.ts as one object.
import * as helpers from './helpers/index.js';
```

And the barrel, `dist/emit05/helpers/index.js`, has lost its `export type` line:

<!-- prettier-ignore -->
```js
export { SLO_TARGET, errorBudget } from './budget.js';
export { default as formatBudget } from './budget.js';
```

### Walkthrough step 1 code

`helpers/index.ts`:

```ts
export { SLO_TARGET, errorBudget } from './budget.js';
export { default as formatBudget } from './budget.js';
export type { BudgetReport } from './budget.js';
```

`01-modules.ts`:

```ts
import { SLO_TARGET, errorBudget } from './helpers/budget.js';
import formatBudget from './helpers/budget.js';
import type { BudgetReport } from './helpers/budget.js';
import * as helpers from './helpers/index.js';

const checkout = errorBudget('checkout-api', 12);
console.log(
  '1.1 SLO',
  SLO_TARGET,
  'allows',
  checkout.allowedMinutes,
  'min of downtime in 30 days',
);

console.log('1.2', formatBudget(checkout));

const reports: BudgetReport[] = [checkout, errorBudget('payments-api', 51)];
const overspent = reports.filter((report) => report.remainingMinutes < 0);
console.log(
  '1.3 over budget:',
  overspent.map((report) => report.service).join(', '),
);

const inventory: helpers.BudgetReport = helpers.errorBudget(
  'inventory-api',
  30,
);
console.log('1.4', helpers.formatBudget(inventory));
```

Output:

```
1.1 SLO 0.999 allows 43.2 min of downtime in 30 days
1.2 checkout-api: 12 of 43.2 min used (28%), 31.2 min left
1.3 over budget: payments-api
1.4 inventory-api: 30 of 43.2 min used (69%), 13.2 min left
```

Note `helpers.BudgetReport`: a namespace import gives you the barrel's types too, under the same prefix.

## 2. Where the types for packages come from (code-along 2)

When you `import { z } from 'zod'`, the checker needs a description of zod's API. It looks in three places:

| Where                                | Example in this repo                 | How to tell                                                                                           |
| ------------------------------------ | ------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| **Bundled** in the package           | `zod`, `vitest`, `typescript`        | Its `package.json` has `"types"` (or a `"types"` condition in `"exports"`) pointing at a `.d.ts`      |
| **DefinitelyTyped**: `@types/<name>` | `@types/node` (for Node's built-ins) | A separate package in `node_modules/@types/`, written by the community. Install it as a devDependency |
| **Nowhere**                          | `ms`, `semver`                       | No `"types"`, no `@types/ms` installed. Importing it is an error                                      |

Check from the repo root:

```sh
node -p "require('./node_modules/zod/package.json').types"
node -p "require('./node_modules/@types/node/package.json').types"
node -p "require('./node_modules/ms/package.json').types"
```

```
./index.d.cts
index.d.ts
undefined
```

Node itself is written in C++ and JavaScript and ships no TypeScript types; `@types/node` describes it. The `"types": ["node"]` line in `tsconfig.json` loads its globals (`process`, `Buffer`); the `node:` modules are declared inside it with `declare module "node:path" { … }`.

### A package with no types

```
error TS7016: Could not find a declaration file for module 'ms'. '/…/node_modules/ms/index.js' implicitly has an 'any' type.
  Try `npm i --save-dev @types/ms` if it exists or add a new declaration (.d.ts) file containing `declare module 'ms';`
```

The message lists your options, best first:

1. **Install the `@types` package** if one exists (`npm i -D @types/ms`). Match its major version to the package's.
2. **Write a declaration yourself**, describing just the parts you use (what we do here; the course has no network).
3. **`declare module 'ms';`** with no body: the error goes away and everything from `ms` is `any`. A quick unblock, not a fix.

At runtime nothing changes: `tsx` runs the file even with TS7016, because it doesn't check types.

### `declare module 'name'`: an ambient module declaration

```ts
declare module 'ms' {
  /** '5m' → 300000. Returns undefined when the text isn't a duration. */
  function ms(value: string): number | undefined;
  /** 300000 → '5m'; with { long: true }, '5 minutes'. */
  function ms(value: number, options?: { long: boolean }): string;
  export default ms;
}
```

- The file (`walkthrough/types/ms.d.ts`) can have any name and live in any folder the `tsconfig.json` includes.
- It must have **no top-level `import` or `export`**. Then it's a global script, and `declare module 'ms'` declares the module for the whole project. Add `export {}` and it becomes a module, the block turns into an _augmentation_ of a module that has no types, and you get `TS2665: Invalid module name in augmentation. Module 'ms' resolves to an untyped module …, which cannot be augmented.`
- Two signatures for one function are **overloads** (Session 03). A call that matches neither fails with `TS2769: No overload matches this call.`

### Walkthrough step 2 code

```ts
import { z } from 'zod';
import { basename } from 'node:path';
import ms from 'ms';

const Service = z.enum(['checkout-api', 'inventory-api', 'payments-api']);
console.log('2.1 services:', Service.options.join(', '));

console.log('2.2 log file:', basename('/var/log/checkout-api/access.log'));

const windowMs = ms('5m');
console.log('2.4', windowMs, ms(300_000), ms(300_000, { long: true }));
```

Output:

```
2.1 services: checkout-api, inventory-api, payments-api
2.2 log file: access.log
2.4 300000 5m 5 minutes
```

Hovering over `windowMs` shows `const windowMs: number | undefined`: the type comes from your declaration.

## 3. Declaration files (code-along 3)

A **declaration file** (`.d.ts`) holds types only: no function bodies, no values. It's a promise to the checker about what some JavaScript does. You've met them already: `tsc` writes one for each file when `declaration` is on (Session 01), and every package's types are `.d.ts` files.

| Keyword                    | Meaning                                                                          |
| -------------------------- | -------------------------------------------------------------------------------- |
| `declare`                  | "This exists at runtime, somewhere else. Here's its type." No code is generated. |
| `export declare function`  | A function the matching `.js` file exports. Signature only, ending in `;`        |
| `export declare const`     | A value the `.js` file exports                                                   |
| `declare module 'name' {}` | Types for a whole package, from any file in the project (section 2)              |
| `declare global {}`        | Adds to the global scope from inside a module                                    |

### A `.d.ts` next to a `.js`

This repo's `tsconfig.json` has no `allowJs`, so the checker **never reads `.js` files**. When TypeScript code imports `./helpers/legacy-ops.js`, the checker looks for `./helpers/legacy-ops.d.ts` next to it. Without one: `TS7016`, the same error as for a package without types.

```ts
// helpers/legacy-ops.d.ts
export declare const DEFAULT_BASE_MS: number;
export declare function backoffDelays(
  attempts: number,
  baseMs?: number,
): number[];
export declare function maskSecret(secret: string): string;
```

**A declaration can lie.** The checker trusts it completely; nothing compares it with the `.js`. Change `maskSecret`'s return type to `number` and call `.toFixed(0)` on the result: `npm run typecheck` is silent, and the program crashes:

```
TypeError: maskSecret(...).toFixed is not a function
```

Write declarations from the code (and its tests), and keep them next to it so they change together.

Common mistakes in a `.d.ts`:

| Error                                                               | Cause                                                    |
| ------------------------------------------------------------------- | -------------------------------------------------------- |
| `TS1183: An implementation cannot be declared in ambient contexts.` | A function body in a `.d.ts`. End the signature with `;` |
| `TS2306: File '…/pager.d.ts' is not a module.`                      | Nothing in the file is exported                          |

### `declare global`: extend a global type

`process.env.DEPLOY_ENV` is `string | undefined`, like every env var. To tell the checker which values your tools expect, add a property to the `ProcessEnv` interface that `@types/node` declares. Interfaces with the same name **merge** (Session 03), so you can add to one from another file:

```ts
// helpers/env.d.ts
declare global {
  namespace NodeJS {
    interface ProcessEnv {
      /** Where a deploy goes. Unset means staging. */
      DEPLOY_ENV?: 'production' | 'staging';
    }
  }
}

export {};
```

- `declare global` is only allowed in a module, hence `export {}`. Without it: `TS2669: Augmentations for the global scope can only be directly nested in external modules or ambient module declarations.`
- It changes the type **for every file in the project**. Use it rarely.
- It's still a promise, not a check: `DEPLOY_ENV=banana` is possible at runtime (Session 11 validates).

Before the file exists, `deployEnv` is `string`. After, it's `"production" | "staging"`, and a typo is caught:

```
error TS2367: This comparison appears to be unintentional because the types '"production" | "staging" | undefined' and '"prod"' have no overlap.
```

### Walkthrough step 3 code

```ts
import {
  DEFAULT_BASE_MS,
  backoffDelays,
  maskSecret,
} from './helpers/legacy-ops.js';

console.log(
  '3.2 retry delays:',
  backoffDelays(4).join(', '),
  'ms, base',
  DEFAULT_BASE_MS,
);
console.log('3.2 routing key:', maskSecret('rk_live_8f3a2c9d'));

const deployEnv = process.env.DEPLOY_ENV ?? 'staging';
console.log('3.4 deploying to', deployEnv);
```

Output (and with `DEPLOY_ENV=production`, the last line is `3.4 deploying to production`):

```
3.2 retry delays: 200, 400, 800, 1600 ms, base 200
3.2 routing key: ************2c9d
3.4 deploying to staging
```

## 4. Structural typing and readonly arrays (code-along 4)

### Shapes, not names

TypeScript compares types by their **structure**: an object fits a type if it has the required properties with compatible types. The name of its type, and which module declared it, don't matter. (Python calls this duck typing; Go interfaces work the same way.)

```ts
// helpers/metrics.ts
export interface LatencySample {
  service: string;
  latencyMs: number;
}
export function isSlow(sample: LatencySample, sloMs = 300): boolean { … }
```

A `HealthCheck` (`service`, `status`, `latencyMs`) declared in another file is accepted by `isSlow`: it has everything a `LatencySample` needs, and an extra property doesn't hurt. Two teams can define compatible types without sharing a module.

### Excess property checks: only for fresh object literals

There is one place where extra properties are an error: an **object literal written directly** where a type is expected. The checker assumes a property nobody will read is a mistake:

```
error TS2353: Object literal may only specify known properties, and 'status' does not exist in type 'LatencySample'.
error TS2561: Object literal may only specify known properties, but 'latencyMS' does not exist in type 'LatencySample'. Did you mean to write 'latencyMs'?
```

The second one is the real value of the check: a typo in an optional property, or in a config object, would otherwise pass silently. The same object stored in a variable first (`const extra = { … }; isSlow(extra)`) is not checked for extras.

### Readonly arrays

| Syntax                  | Meaning                                                      |
| ----------------------- | ------------------------------------------------------------ |
| `readonly number[]`     | An array you can read but not change                         |
| `ReadonlyArray<number>` | Exactly the same type, longer spelling                       |
| `['a', 'b'] as const`   | A readonly **tuple** of literal types: `readonly ['a', 'b']` |

A readonly array has no `push`, `pop`, `splice`, `sort`, `reverse`, and no index assignment. Reading methods (`map`, `filter`, `slice`, `includes`, spreading) all work.

**Why parameters should be readonly.** `function slowest(samples: readonly LatencySample[])` promises the caller "I won't change your array", and the checker holds the function to it:

```
error TS2339: Property 'sort' does not exist on type 'readonly LatencySample[]'.
```

(`sort` sorts **in place**: it would reorder the caller's array. Copy first: `[...samples].sort(…)`.)

It also lets callers pass **any** array: a mutable `HealthCheck[]` fits a `readonly LatencySample[]` parameter. The other way round fails:

```
error TS4104: The type 'readonly ["checkout-api", "inventory-api", "payments-api"]' is 'readonly' and cannot be assigned to the mutable type 'string[]'.
```

So a function that takes `number[]` can't be called with readonly or `as const` data, even if it never changes the array. Take `readonly` unless you really mutate.

**`as const`** freezes a literal in the type system: every array becomes a readonly tuple, every property readonly, every string its literal type:

```ts
const services = ['checkout-api', 'inventory-api', 'payments-api'] as const;
// const services: readonly ["checkout-api", "inventory-api", "payments-api"]
services.push('search-api'); // TS2339: Property 'push' does not exist on type 'readonly [...]'
```

`as const` is checked at compile time only; at runtime the array is an ordinary array.

### Walkthrough step 4 code

```ts
import { isSlow, type LatencySample } from './helpers/metrics.js';

interface HealthCheck {
  service: string;
  status: number;
  latencyMs: number;
}
const check: HealthCheck = {
  service: 'inventory-api',
  status: 200,
  latencyMs: 412,
};
console.log('4.1', check.service, 'slow?', isSlow(check));

function slowest(samples: readonly LatencySample[]): LatencySample | undefined {
  return [...samples].sort((a, b) => b.latencyMs - a.latencyMs)[0];
}
const checks: HealthCheck[] = [
  { service: 'checkout-api', status: 200, latencyMs: 123 },
  check,
  { service: 'payments-api', status: 503, latencyMs: 87 },
];
console.log('4.3 slowest:', slowest(checks)?.service);
console.log('4.3 order unchanged:', checks.map((c) => c.service).join(', '));

const services = ['checkout-api', 'inventory-api', 'payments-api'] as const;
const sloMs: ReadonlyArray<number> = [300, 300, 250];
console.log(
  '4.4',
  services.join(' | '),
  '· tightest SLO',
  Math.min(...sloMs),
  'ms',
);
```

Output:

```
4.1 inventory-api slow? true
4.3 slowest: inventory-api
4.3 order unchanged: checkout-api, inventory-api, payments-api
4.4 checkout-api | inventory-api | payments-api · tightest SLO 250 ms
```

## 5. Converting JavaScript to TypeScript (the lab)

The approach the lab uses, and the one that works on real codebases:

1. **Have behaviour tests first.** They must pass before and after. A conversion changes types, not results.
2. **Convert leaves first**: a module whose own imports are already TypeScript (or have `.d.ts` files). Then work up to the barrel.
3. **One file at a time**: rename `.js` → `.ts` (the import paths `./x.js` stay as they are), run `npm run typecheck`, fix, run the tests.
4. **Expect these errors**, in roughly this order: `TS7006` (a parameter has no type), `TS7016` (an import from JavaScript with no types), then the interesting ones: the checker finding places where the code relied on luck.
5. **Code you don't own** (a vendor SDK) stays JavaScript: describe it with a `.d.ts` instead.
6. **Put shared types in their own module** and import them with `import type`; re-export them from the barrel with `export type`.

---

## Recall questions

1. What's the difference between `import { x } from './m.js'` and `import x from './m.js'`?
2. Why does a relative import in this repo end in `.js` when the file is `.ts`?
3. What does `verbatimModuleSyntax` change, and what happens at runtime if you import a type without `type`?
4. What's a barrel file? What does `export type { BudgetReport } from './budget.js'` emit?
5. Name the three places the checker can find a package's types. Which one does `@types/node` belong to?
6. `TS7016` for a package: what are your three options?
7. Why must a file containing `declare module 'ms' { … }` have no top-level `import` or `export`?
8. The checker reports nothing about a wrong `.d.ts`. Why not?
9. Why does `isSlow(check)` accept a `HealthCheck`, but `isSlow({ service: 'x', status: 200, latencyMs: 1 })` doesn't?
10. Why should a function that only reads an array take `readonly T[]`?
11. What type does `['a', 'b'] as const` have?

<details><summary>Answers</summary>

1. The first imports the **named** export `x` (the name must match); the second imports the module's **default** export under a name you choose.
2. Imports name the file that will exist after compiling, and Node's ES module loader doesn't guess extensions. `tsc` and `tsx` map `./m.js` back to `m.ts` while checking and running.
3. Imports and exports are emitted exactly as written: one without `type` stays in the JavaScript. A type imported without `type` makes Node fail with `SyntaxError: The requested module … does not provide an export named …`, and the checker reports TS1484 first.
4. A file (usually `index.ts`) that re-exports other modules so users have one import path and a defined public API. `export type …` emits nothing.
5. Bundled in the package (`"types"` in its `package.json`), DefinitelyTyped (`@types/<name>`), or nowhere. `@types/node` is DefinitelyTyped.
6. Install `@types/<name>` if it exists; write your own `declare module '<name>' { … }`; or `declare module '<name>';` to make everything `any` (an unblock, not a fix).
7. Without them the file is a global script, so `declare module 'ms'` declares the module. With them it's a module, and the block becomes an augmentation, which fails for an untyped package (TS2665).
8. The checker trusts declaration files; it never compares them with the JavaScript (it doesn't even read `.js` files here). Only running the code, or tests, shows the lie.
9. Structural typing: a `HealthCheck` variable has every property `LatencySample` needs, so it fits. A fresh object literal also gets an excess property check, which flags `status` as a likely mistake.
10. It promises the caller their array won't change (the checker enforces it), and it accepts mutable, readonly and `as const` arrays alike.
11. `readonly ['a', 'b']`: a readonly tuple of the literal types.

</details>
