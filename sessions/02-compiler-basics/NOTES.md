# Session 02 study notes · Compiler configuration and basic typing

[Session lab](README.md)

These notes follow the code-along in order. Each section has the idea, then the finished code from the walkthrough so you can catch up or revise. Outputs are from macOS; they're the same on Linux and Windows unless noted.

---

## 1. The `tsconfig.json` settings that matter

`tsconfig.json` tells `tsc` (and the editor) **which files** belong to the project and **how** to check and compile them. Session 01 covered `rootDir`, `outDir` and `types`. These are the rest of the core settings:

| Setting            | Controls                                                                                                        | This repo  | What goes wrong if it's wrong                                                                |
| ------------------ | --------------------------------------------------------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------- |
| `target`           | Which JavaScript version `tsc` **emits**, and which built-in APIs the checker assumes exist (the default `lib`) | `ES2022`   | Too old: modern syntax is rewritten into longer code, and some code won't compile (`TS2802`) |
| `module`           | How `import` / `export` is **written** in the output: ES modules or CommonJS (`require`)                        | `NodeNext` | Output that Node can't load, for example `require` in a `"type": "module"` package           |
| `moduleResolution` | How `tsc` **finds** the file behind `import … from './x.js'` or `'zod'`                                         | `NodeNext` | Must match `module: NodeNext`, or `tsc` refuses to start (`TS5109`)                          |
| `rootDir`          | Where the sources start; output mirrors the folders inside it                                                   | (not set)  | Output lands in `dist/src/…` instead of `dist/…`                                             |
| `outDir`           | Where emitted files go                                                                                          | (not set)  | `.js` files are written next to your `.ts` files                                             |
| `strict`           | A group of stricter checks (section 5)                                                                          | `true`     | Off: whole classes of bugs compile silently                                                  |
| `noEmit`           | Check only; write no files                                                                                      | `true`     | Off in a check-only project: stray `dist/` folders, even when there are errors               |

**`noEmit` in this repo.** The repo's `tsconfig.json` has `"noEmit": true`, so `npm run typecheck` only checks. `tsx` runs the code. `tsconfig.build.json` extends it and sets `"noEmit": false` with an `outDir`, for `npm run build`. That's a common split: one config to check, one to build.

**`tsc` still emits when there are errors.** Unless `noEmit` (or `noEmitOnError`) is set, `tsc` writes the `.js` files even if type checking fails. When `tsconfig.json` itself has an error, `tsc` reports only that error until you fix it (and may still write files).

## 2. What `target` and `module` change (code-along 1)

The code-along compiles one small file with different settings using the compiler API (`ts.transpileModule`, through the helper `showEmit`). The source:

<!-- prettier-ignore -->
```ts
import { defaults } from './defaults.js';

export class Probe {
  failures = 0;
}

export function sloFor(service: string, overrides?: Record<string, number>): number {
  return overrides?.[service] ?? defaults.sloMs;
}
```

**This repo's settings** (`target: es2022`, `module: nodenext`): only the types disappear.

<!-- prettier-ignore -->
```js
import { defaults } from './defaults.js';
export class Probe {
    failures = 0;
}
export function sloFor(service, overrides) {
    return overrides?.[service] ?? defaults.sloMs;
}
```

**An older target** (`es2017`): optional chaining `?.` and `??` arrived in ES2020, and class fields in ES2022, so `tsc` rewrites them ("down-levelling"):

<!-- prettier-ignore -->
```js
import { defaults } from './defaults.js';
export class Probe {
    constructor() {
        this.failures = 0;
    }
}
export function sloFor(service, overrides) {
    var _a;
    return (_a = overrides === null || overrides === void 0 ? void 0 : overrides[service]) !== null && _a !== void 0 ? _a : defaults.sloMs;
}
```

**ES5 and CommonJS**: no `class` or `const` (ES2015 features), and `require` / `exports` instead of `import` / `export`:

<!-- prettier-ignore -->
```js
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Probe = void 0;
exports.sloFor = sloFor;
var defaults_js_1 = require("./defaults.js");
var Probe = /** @class */ (function () {
    function Probe() {
        this.failures = 0;
    }
    return Probe;
}());
exports.Probe = Probe;
function sloFor(service, overrides) {
    var _a;
    return (_a = overrides === null || overrides === void 0 ? void 0 : overrides[service]) !== null && _a !== void 0 ? _a : defaults_js_1.defaults.sloMs;
}
```

What to remember:

- **`target` changes syntax, not behaviour.** The three outputs do the same thing. Older targets just need more code to do it. Node 24 understands ES2022 and later, so there's no reason to target anything older in this course.
- **`target` also sets the default `lib`**, the built-in APIs the checker knows about. With `target: es5`, iterating a `Map` with `for…of` is an error (`TS2802`), because ES5 had no iterators.
- **`module: nodenext` follows Node's rules per file**: a `.ts` file in a package with `"type": "module"` (like this repo) is emitted as an ES module; `.mts` is always ESM, `.cts` always CommonJS. (The helper names the snippet `probe.mts`, because `transpileModule` can't see `package.json`.)
- **`moduleResolution: nodenext`** makes `tsc` find files the way Node does. That's why relative imports need the `.js` extension (TRY 1.4):

  ```
  TS2835: Relative import paths need explicit file extensions in ECMAScript imports when '--moduleResolution' is 'node16' or 'nodenext'. Did you mean './helpers/compiler.js'?
  ```

### Walkthrough step 1 code

```ts
showEmit('1.1 this repo', source, { target: 'es2022', module: 'nodenext' });
showEmit('1.2 older target', source, { target: 'es2017', module: 'nodenext' });
showEmit('1.3 ES5 + CommonJS', source, { target: 'es5', module: 'commonjs' });
```

## 3. Inference, primitives, arrays and tuples (code-along 2)

**Inference** means TypeScript works out a type from the value, so you don't have to write it. Hover a name to see what it inferred.

| Declaration                      | Inferred type          | Why                                                      |
| -------------------------------- | ---------------------- | -------------------------------------------------------- |
| `const service = 'checkout-api'` | `"checkout-api"`       | A `const` can never change, so its type is that value    |
| `let current = 'checkout-api'`   | `string`               | A `let` can be reassigned, so the type is **widened**    |
| `const latencyMs = 412`          | `412`                  | Same as above, for numbers                               |
| `let budgetMs = 300`             | `number`               | Widened                                                  |
| `const slow = latencyMs > 300`   | `boolean`              | The type of the expression                               |
| `[123, 48, 287]`                 | `number[]`             | The element type from the values                         |
| `[200, '503']`                   | `(string \| number)[]` | An array of either                                       |
| `['payments-api', 2003]`         | `(string \| number)[]` | **Not a tuple** unless you annotate it or use `as const` |

**The primitives:** `string`, `number` (integers and decimals alike), `boolean`, `bigint` (`10n`), `symbol`, `null` and `undefined`. Lower-case. (`String`, `Number` with capitals are wrapper objects; don't use them as types.)

**When to annotate.** Let inference work inside a function. Annotate at the edges, where inference can't see your intent:

- **parameters**: always (TypeScript can't infer them from the call sites),
- **return types** of exported functions: optional, but they turn "wrong return value" into an error at the function instead of at every caller,
- **empty arrays** (`const services: string[] = []`) and `let x;` with no initial value,
- values that should be a **tuple** or a **narrower** type than inferred.

**Tuples** are arrays with a fixed length and a type for each position. Labels (`service:`, `latencyMs:`) are documentation only; they show up in hovers and errors.

| Tuple                                  | Meaning                                         |
| -------------------------------------- | ----------------------------------------------- |
| `[string, number]`                     | Exactly two elements: a string, then a number   |
| `[service: string, latencyMs: number]` | The same, with labels                           |
| `readonly [number, number]`            | The same shape, and nobody may change it        |
| `['a', 'b'] as const`                  | `readonly ["a", "b"]`: literal types, read-only |

Errors from the TRY lines:

```
TS2322: Type 'string' is not assignable to type 'number'.                                  budgetMs = '300ms'
TS2345: Argument of type 'string' is not assignable to parameter of type 'number'.          latencies.push('fast')
TS2322: Type 'number' is not assignable to type 'string'.                                  [2003, 'payments-api'] as a Sample
TS2493: Tuple type 'Sample' of length '2' has no element at index '2'.                     slowest[2]
TS2339: Property 'push' does not exist on type 'readonly ["checkout-api", "inventory-api", "payments-api"]'.
TS2540: Cannot assign to '1' because it is a read-only property.                           sloTarget[1] = 500
```

### Walkthrough step 2 code

```ts
const service = 'checkout-api'; // hover: const service: "checkout-api"
let current = 'checkout-api'; // hover: let current: string
const latencyMs = 412; // hover: const latencyMs: 412
let budgetMs = 300; // hover: let budgetMs: number
const slow = latencyMs > budgetMs; // hover: const slow: boolean
current = 'inventory-api'; // fine: current is any string
budgetMs = 250; // fine: budgetMs is any number
console.log('2.1', service, current, latencyMs, budgetMs, slow);

const latencies = [123, 48, 287]; // number[]
const statuses = [200, '503']; // (string | number)[]
const services: string[] = []; // an empty array needs an annotation
services.push(service, current);
console.log('2.2', latencies.length, statuses.length, services);

type Sample = [service: string, latencyMs: number];
const slowest: Sample = ['payments-api', 2003];
const [slowService, slowMs] = slowest; // string, number
const samples: Sample[] = [
  ['checkout-api', 123],
  ['inventory-api', 48],
];
for (const [name, ms] of samples) console.log('2.3', name, ms);
console.log('2.3 slowest', slowService, slowMs);

const fleet = ['checkout-api', 'inventory-api', 'payments-api'] as const;
const sloTarget: readonly [availability: number, p95Ms: number] = [99.9, 300];
console.log('2.4', fleet.length, 'services, SLO', sloTarget[0], sloTarget[1]);
```

Output:

```
2.1 checkout-api inventory-api 412 250 true
2.2 3 2 [ 'checkout-api', 'inventory-api' ]
2.3 checkout-api 123
2.3 inventory-api 48
2.3 slowest payments-api 2003
2.4 3 services, SLO 99.9 300
```

## 4. `any`, `unknown`, `never` and `void` (code-along 3)

| Type      | Means                                      | You can…                              | Typical source                                       |
| --------- | ------------------------------------------ | ------------------------------------- | ---------------------------------------------------- |
| `any`     | "Don't check this"                         | do anything with it, and so can a bug | `JSON.parse`, untyped libraries, missing annotations |
| `unknown` | "I don't know what this is yet"            | nothing, until you check what it is   | Data from outside: JSON, env, HTTP, `catch (error)`  |
| `never`   | "This can't happen" / "this never returns" | (no value has this type)              | A function that always throws; impossible cases      |
| `void`    | "This function returns nothing useful"     | ignore it; you can't test or use it   | Loggers, callbacks, `forEach`                        |

**`any` spreads silently.** `JSON.parse` returns `any`. Every property you read from it is `any`, every expression using it is `any`, and nothing is checked. In the code-along, `"2003" + 100` becomes `"2003100"`, and a `string` ends up in a variable declared as `number`, with no error.

**`unknown` is the safe "anything".** You can store any value in an `unknown`, but you can't use it until you've checked what it is:

```
TS18046: 'data' is of type 'unknown'.
```

The check (`typeof`, `in`, `!== null`) tells the checker what the value is. Session 04 covers these checks properly; Session 11 does it at scale.

**`never` for functions that never return.** `fail(message): never` always throws. Because the checker knows that, code after a `fail(...)` call is only reachable when the call didn't happen, and `x || fail(...)` has the type of `x`. A `never` function that can finish is an error:

```
TS2534: A function returning 'never' cannot have a reachable end point.
```

**`void` for functions that return nothing.** You can call them, but you can't use the result:

```
TS1345: An expression of type 'void' cannot be tested for truthiness.        if (log('hello'))
TS2322: Type 'void' is not assignable to type 'number[]'.                     forEach instead of map
```

### Walkthrough step 3 code

```ts
const body = '{"service":"payments-api","latencyMs":"2003"}';

const loose = JSON.parse(body); // hover: any
const withWarmup = loose.latencyMs + 100; // no error: anything goes with any
const name: number = loose.service; // no error either, and it's wrong
console.log('3.1', withWarmup, typeof name); // the any spread to withWarmup and name

const data: unknown = JSON.parse(body);
console.log('3.2', typeof data);

function fail(message: string): never {
  throw new Error(message);
}

function readLatency(value: unknown): number {
  if (
    typeof value === 'object' &&
    value !== null &&
    'latencyMs' in value &&
    typeof value.latencyMs === 'number'
  ) {
    return value.latencyMs;
  }
  return fail(`latencyMs must be a number, got ${JSON.stringify(value)}`);
}

try {
  readLatency(data);
} catch (error) {
  console.log('3.3', error instanceof Error ? error.message : error);
}
const sloMs =
  Number(process.env.SLO_MS ?? '300') || fail('SLO_MS is not a number');
console.log('3.3 sloMs is a number:', sloMs); // hover sloMs: number, because fail returns never

function log(message: string): void {
  console.log(message);
}
log('3.4 log returns void');
const latencies = [123, 48, 287].map((ms) => ms + 100); // map returns a new array
console.log('3.4', latencies);
```

Output:

```
3.1 2003100 string
3.2 object
3.3 latencyMs must be a number, got {"service":"payments-api","latencyMs":"2003"}
3.3 sloMs is a number: 300
3.4 log returns void
3.4 [ 223, 148, 387 ]
```

With `SLO_MS=abc` (PowerShell: `$env:SLO_MS='abc'`), `Number('abc')` is `NaN`, so `fail` throws: `Error: SLO_MS is not a number`.

## 5. Strict mode (code-along 4)

`"strict": true` switches on a **group** of checks. New TypeScript versions may add more to the group.

| Flag                           | What it catches                                                               | Typical error                                                                    |
| ------------------------------ | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `noImplicitAny`                | A parameter (or variable) whose type can't be inferred silently becomes `any` | `TS7006: Parameter 'values' implicitly has an 'any' type.`                       |
| `strictNullChecks`             | `null` and `undefined` are separate types; you must handle "might be missing" | `TS2532: Object is possibly 'undefined'.` `TS18047: 'match' is possibly 'null'.` |
| `useUnknownInCatchVariables`   | `catch (error)` gives `error: unknown`, not `any` (anything can be thrown)    | `TS18046: 'error' is of type 'unknown'.`                                         |
| `strictFunctionTypes`          | Function parameters are compared safely when you pass callbacks around        |                                                                                  |
| `strictBindCallApply`          | `fn.call(…)`, `fn.apply(…)`, `fn.bind(…)` check their arguments               |                                                                                  |
| `strictPropertyInitialization` | Class fields must be set in the constructor (Session 09)                      |                                                                                  |
| `noImplicitThis`               | `this` with an unknown type is an error                                       |                                                                                  |
| `strictBuiltinIteratorReturn`  | Built-in iterators are typed precisely (added to the group in TypeScript 5.6) |                                                                                  |
| `alwaysStrict`                 | Emits `"use strict"` and parses in JavaScript strict mode                     |                                                                                  |

The code-along checks the same legacy snippet with different settings:

```
4.1 {"strict":false}: 0 errors
4.1 {"strict":true}: 5 errors
    line 1  TS7006  Parameter 'values' implicitly has an 'any' type.
    line 1  TS7006  Parameter 'p' implicitly has an 'any' type.
    line 6  TS2532  Object is possibly 'undefined'.
    line 8  TS18047  'match' is possibly 'null'.
    line 12  TS18046  'error' is of type 'unknown'.
4.2 {"noImplicitAny":true}: 2 errors
    line 1  TS7006  Parameter 'values' implicitly has an 'any' type.
    line 1  TS7006  Parameter 'p' implicitly has an 'any' type.
4.2 {"strictNullChecks":true}: 2 errors
    line 6  TS2532  Object is possibly 'undefined'.
    line 8  TS18047  'match' is possibly 'null'.
4.2 {"useUnknownInCatchVariables":true}: 1 error
    line 12  TS2339  Property 'message' does not exist on type 'unknown'.
```

(The last one has a different code because, without `strictNullChecks`, the checker words the same problem differently.)

**Errors hide behind `any`.** With `noImplicitAny` off, an untyped parameter is `any`, and everything computed from it is `any` too, so nothing about it is checked. In the lab, typing a parameter reveals new errors further down that were there all along.

**Not part of `strict`:** this repo also turns on `noUncheckedIndexedAccess`, which makes `array[i]` and `record[key]` include `| undefined`. That's why step 4.3 needs `?? 0` after `sorted[…]`.

### Walkthrough step 4 code

```ts
showErrors('4.1', legacy, { strict: false });
showErrors('4.1', legacy, { strict: true });
showErrors('4.2', legacy, { noImplicitAny: true });
showErrors('4.2', legacy, { strictNullChecks: true });
showErrors('4.2', legacy, { useUnknownInCatchVariables: true });

function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil((p / 100) * sorted.length) - 1] ?? 0;
}
const counts = new Map<string, number>();
counts.set('checkout-api', (counts.get('checkout-api') ?? 0) + 1);
const match = 'GET /cart 200'.match(/ (\d{3})$/);
if (match !== null) console.log('4.3 status', match[1]);
try {
  JSON.parse('{');
} catch (error) {
  console.log('4.3', error instanceof Error ? error.name : String(error));
}
console.log('4.3', percentile([123, 48, 287], 95), counts.get('checkout-api'));
```

Output of step 4.3:

```
4.3 status 200
4.3 SyntaxError
4.3 287 1
```

| Strict error                   | Honest fix                                               |
| ------------------------------ | -------------------------------------------------------- |
| Implicit `any` parameter       | Write the type: `values: number[]`                       |
| `Map.get` possibly `undefined` | Give a default: `(counts.get(key) ?? 0) + 1`             |
| `match()` possibly `null`      | Check it: `if (match === null) return null;`             |
| `catch (error)` is `unknown`   | `error instanceof Error ? error.message : String(error)` |
| `JSON.parse` returns `any`     | Store it as `unknown`, then check before use             |

Fixes to avoid: adding `any`, adding `!` (the non-null assertion, "trust me, it's not null"), or turning the flag off.

---

## Recall questions

1. What's the difference between `target` and `module`?
2. `module` is `NodeNext`. What must `moduleResolution` be, and what does it control?
3. The repo has `"noEmit": true`. What does `npm run typecheck` do, and what runs the code?
4. What does TypeScript infer for `const a = 'x'` and for `let b = 'x'`? Why are they different?
5. What's the inferred type of `['payments-api', 2003]`, and how do you make it a tuple?
6. Why is `unknown` safer than `any` for the result of `JSON.parse`?
7. When does a function return `never`? What does the checker do with code after a call to it?
8. `const lines: string[] = entries.forEach(…)` fails. Why?
9. Name three checks that `strict` turns on, and an error each one catches.
10. Typing a parameter made a new error appear further down. Why wasn't it reported before?

<details><summary>Answers</summary>

1. `target` is the JavaScript version of the emitted code (and the default built-in APIs). `module` is how imports and exports are written: ES modules or CommonJS.
2. `NodeNext` (or leave it out). It controls how `tsc` finds the file behind an import; with `NodeNext` it follows Node's rules, so relative imports need `.js`.
3. It type-checks without writing any files. `tsx` runs the code (`npm run lab …`).
4. `"x"` for the `const` (it can never change), `string` for the `let` (it can be reassigned, so the type is widened).
5. `(string | number)[]`. Annotate it (`const s: [string, number] = …`) or use `as const` (which also makes it readonly).
6. `any` turns checking off for the value and everything computed from it. `unknown` makes you check what the value is before you use it.
7. When it can never finish normally, for example because it always throws. The checker treats code after the call as unreachable, so `x || fail()` has the type of `x`.
8. `forEach` returns `void`. Use `map` to get a new array.
9. `noImplicitAny` (`TS7006`, untyped parameter), `strictNullChecks` (`TS2532` / `TS18047`, possibly undefined or null), `useUnknownInCatchVariables` (`TS18046`, `error` is unknown).
10. The parameter was implicitly `any`, and `any` disables checking for everything that uses it.

</details>
