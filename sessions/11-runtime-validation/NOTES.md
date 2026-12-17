# Session 11 study notes · Runtime validation and defensive design

[Session lab](README.md)

These notes follow the code-along in order. Each section has the idea, then the finished code from the walkthrough so you can catch up or revise. Outputs are from macOS; they're the same on Linux and Windows unless noted.

---

## 1. What the compiler can't see

Since Session 01 you've known that **types are erased**: `tsc` checks your code, then deletes every annotation, and what runs is plain JavaScript. That has one big consequence for an on-call toolkit, which spends its life reading data from outside:

| Where the data comes from       | Its type in TypeScript                         | What that type proves                       |
| ------------------------------- | ---------------------------------------------- | ------------------------------------------- |
| `JSON.parse(text)`              | `any`                                          | Nothing. Every use compiles.                |
| `await response.json()` (fetch) | `any`                                          | Nothing                                     |
| `JSON.parse(text) as Config`    | `Config`                                       | Nothing. `as` is a promise _you_ make.      |
| `process.env.X`                 | `string \| undefined`                          | That it's a string, not that it makes sense |
| A function with `body: unknown` | `unknown`                                      | Nothing yet, and the compiler **knows it**  |
| The result of a validator       | `Result<Config, string[]>` / Zod's `safeParse` | What the validator actually checked         |

A **type assertion** (`as`) doesn't convert or check anything. It's erased like every other type; it only tells the checker "trust me". A typed `fetch` helper like `getJson<Incident[]>(url)` from Session 10 is the same promise in a nicer wrapper.

**The rule for today:** data that crosses a boundary (file, env var, HTTP body, message queue) is `unknown` until a runtime check has proved its shape. The check produces the type; you never write the type and hope.

## 2. The lie (code-along 1)

[`01-the-lie.ts`](walkthrough/01-the-lie.ts) parses a probe config where `sloMs` is the string `"300"` and `endpoints` was misspelt `endpoint`. Every line compiles. The output:

```
1.1 parsed config for checkout-api
1.2 budget with 50 ms warm-up: 30050
1.2 typeof config.sloMs at runtime: string
1.3 slo is a string · endpoints is undefined
1.4 sloMs is there, its type is string
…/01-the-lie.ts:…
for (const endpoint of config.endpoints) {
                              ^

TypeError: config.endpoints is not iterable
```

- **1.2:** `'300' + 50` is `'30050'`, string concatenation, the same bug as `WARMUP_MS` in Session 01. The type said `number`.
- **1.3:** no `as` at all. `JSON.parse` returns `any`, and `any` is assignable to everything, so `const slo: number = raw.sloMs` compiles. `any` doesn't just skip one check; it spreads into every variable it touches.
- **1.4:** `unknown` is the honest type. You can't read a property of an `unknown` value until you narrow it (`typeof`, `in`, a type predicate). Uncomment TRY 1.4a:

  ```
  error TS18046: 'honest' is of type 'unknown'.
  ```

- **1.5:** the crash happens in a `for` loop that "can't fail", far from the line that let the bad data in. In production, that's hours later, in a different function, with a stack trace that points at the wrong place.

|                       | `any`         | `unknown`                                |
| --------------------- | ------------- | ---------------------------------------- |
| Assign anything to it | Yes           | Yes                                      |
| Assign it to `number` | Yes, silently | No: TS2322 until you narrow              |
| Read `.x`, call `()`  | Yes, silently | No: TS18046 until you narrow             |
| Use at a boundary     | Never         | Always: `function parse(input: unknown)` |

### Walkthrough step 1 code

```ts
type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';

interface ProbeConfig {
  service: ServiceName;
  sloMs: number;
  endpoints: string[];
}

// What actually arrived: sloMs is a string, and someone wrote "endpoint" instead of "endpoints".
const text =
  '{ "service": "checkout-api", "sloMs": "300", "endpoint": "/health" }';

// STEP 1.1 — JSON.parse returns `any`. `as` tells the checker "trust me". Nothing is checked.
const config = JSON.parse(text) as ProbeConfig;
console.log('1.1 parsed config for', config.service);

// STEP 1.2 — the type says number, the value is a string. No error, just a wrong answer.
const budgetMs = config.sloMs + 50;
console.log('1.2 budget with 50 ms warm-up:', budgetMs);
console.log('1.2 typeof config.sloMs at runtime:', typeof config.sloMs);

// STEP 1.3 — `any` spreads: no `as` anywhere, and the checker still believes every line.
const raw = JSON.parse(text);
const slo: number = raw.sloMs;
const missing: string[] = raw.endpoints;
console.log('1.3 slo is a', typeof slo, '· endpoints is', missing);

// STEP 1.4 — `unknown` is the honest type: you must check before you use it.
const honest: unknown = JSON.parse(text);
// TRY 1.4a — uncomment: error TS18046, 'honest' is of type 'unknown'.
// console.log(honest.sloMs);
if (typeof honest === 'object' && honest !== null && 'sloMs' in honest) {
  console.log('1.4 sloMs is there, its type is', typeof honest.sloMs);
}

// STEP 1.5 — the crash happens far from the parse, in code that "can't fail".
for (const endpoint of config.endpoints) {
  console.log('1.5 probing', endpoint);
}
console.log('1.5 never printed');
```

## 3. Validating by hand (code-along 2)

A hand-written validator takes `unknown`, checks each field with a **type predicate** (Session 04), and returns a `Result` (Sessions 07 and 10): either the typed value or a list of problems. Three design choices make it useful on call:

1. **Collect every error**, don't stop at the first. Fixing a config one error per deploy is miserable.
2. **Put a path on every message:** `sloMs: expected a positive integer`, not `invalid config`.
3. **Build the result from the narrowed values**, never by casting the input.

The small generic helper `check<T>` does one field: if the guard passes it returns the value, narrowed to `T`; otherwise it records an error and returns `undefined`. The parser then checks the **values** (`service === undefined || …`), which narrows each one, so the final object literal type-checks without a single `as`.

Output:

```
2.4 ok: checkout-api [ '/health', '/cart' ]
2.4 rejected: [
  'sloMs: expected a positive integer',
  'endpoints: expected an array of strings'
]
2.4 rejected: [
  'service: expected one of checkout-api | inventory-api | payments-api',
  'sloMs: expected a positive integer',
  'endpoints: expected an array of strings'
]
2.4 rejected: [ '(root): expected an object' ]
```

Notice the third input: `["/health", 42]`. The message says "an array of strings" but not **which item** is wrong. Getting `endpoints[1]` right means a loop per array, an index per item, and a path string built by hand, for every array in every format you accept. That bookkeeping is what a schema library does for you.

TRY 2.5 shows why a `Result` is safer than returning `null`: the compiler won't let you touch `value` before checking `ok`.

```
error TS2339: Property 'value' does not exist on type 'Result<ProbeConfig, string[]>'.
  Property 'value' does not exist on type '{ ok: false; error: string[]; }'.
```

**Two traps when you write guards by hand:**

- `errors.length > 0` doesn't narrow anything. After `if (errors.length > 0) return …`, `team` is still `unknown`. Narrow the values themselves.
- `Array.isArray(value)` narrows `unknown` to `any[]`, so each item is `any` and checks silently switch off. Annotate the item: `list.forEach((item: unknown, index) => …)`.

### Walkthrough step 2 code

```ts
type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';

interface ProbeConfig {
  service: ServiceName;
  sloMs: number;
  endpoints: string[];
}

type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

const SERVICES: readonly ServiceName[] = [
  'checkout-api',
  'inventory-api',
  'payments-api',
];

// STEP 2.1 — small type predicates. Each one checks a value at runtime and teaches the checker.
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isServiceName(value: unknown): value is ServiceName {
  return SERVICES.some((service) => service === value);
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === 'string')
  );
}

// STEP 2.2 — check one field: return the narrowed value, or record an error with its path.
function check<T>(
  value: unknown,
  path: string,
  guard: (value: unknown) => value is T,
  expected: string,
  errors: string[],
): T | undefined {
  if (guard(value)) return value;
  errors.push(`${path}: expected ${expected}`);
  return undefined;
}

// STEP 2.3 — the parser: unknown in, Result out. It collects every error instead of stopping at the first.
function parseProbeConfig(input: unknown): Result<ProbeConfig, string[]> {
  if (!isRecord(input)) {
    return { ok: false, error: ['(root): expected an object'] };
  }
  const errors: string[] = [];
  const service = check(
    input.service,
    'service',
    isServiceName,
    `one of ${SERVICES.join(' | ')}`,
    errors,
  );
  const sloMs = check(
    input.sloMs,
    'sloMs',
    isPositiveInteger,
    'a positive integer',
    errors,
  );
  const endpoints = check(
    input.endpoints,
    'endpoints',
    isStringArray,
    'an array of strings',
    errors,
  );
  if (service === undefined || sloMs === undefined || endpoints === undefined) {
    return { ok: false, error: errors };
  }
  return { ok: true, value: { service, sloMs, endpoints } };
}

// STEP 2.4 — use it. The caller must look at `ok` before it can touch `value`.
const inputs: string[] = [
  '{ "service": "checkout-api", "sloMs": 300, "endpoints": ["/health", "/cart"] }',
  '{ "service": "checkout-api", "sloMs": "300", "endpoint": "/health" }',
  '{ "service": "search-api", "sloMs": -5, "endpoints": ["/health", 42] }',
  '[1, 2, 3]',
];

for (const text of inputs) {
  const result = parseProbeConfig(JSON.parse(text));
  if (result.ok) {
    console.log('2.4 ok:', result.value.service, result.value.endpoints);
  } else {
    console.log('2.4 rejected:', result.error);
  }
}

// TRY 2.5 — uncomment: error TS2339, 'value' does not exist until you have checked `ok`.
// const unchecked = parseProbeConfig({});
// console.log(unchecked.value);
```

## 4. Validating with Zod (code-along 3)

**Zod** is a schema library: you build a schema out of runtime values (`z.object`, `z.string`, …), and it does two jobs.

1. **At runtime** it checks data: `Schema.safeParse(input)`.
2. **At compile time** it gives you the type: `z.infer<typeof Schema>`.

Because the type is derived from the schema, there's **one source of truth**. In code-along 2 the `ProbeConfig` interface and the checks were written separately; add a field to one and forget the other, and they drift. With Zod they can't.

| Zod                              | Checks                                             | Type it infers           |
| -------------------------------- | -------------------------------------------------- | ------------------------ |
| `z.string()`, `z.number()`       | typeof                                             | `string`, `number`       |
| `z.number().int().positive()`    | whole number > 0                                   | `number`                 |
| `z.string().min(1)`              | non-empty                                          | `string`                 |
| `z.string().startsWith('/')`     | prefix                                             | `string`                 |
| `z.literal('4')`                 | exactly that value                                 | `'4'`                    |
| `z.enum(['firing', 'resolved'])` | one of the values                                  | `'firing' \| 'resolved'` |
| `z.iso.datetime()`               | ISO 8601 with `Z`, e.g. `2026-12-17T13:02:00.000Z` | `string`                 |
| `z.array(S).min(1)`              | an array of S, at least one item                   | `S[]`                    |
| `z.object({ … })`                | an object; **unknown keys are dropped**            | `{ … }`                  |
| `z.strictObject({ … })`          | an object; unknown keys are an error               | `{ … }`                  |
| `S.optional()`                   | may be missing                                     | `x?: S \| undefined`     |
| `S.default(v)`                   | may be missing; `v` is filled in                   | `x: S` (input: `x?: S`)  |
| `S.transform(fn)`                | checks S, then converts with `fn`                  | `fn`'s return type       |

Hover over `ProbeConfig` after STEP 3.2:

```ts
type ProbeConfig = {
  service: 'checkout-api' | 'inventory-api' | 'payments-api';
  sloMs: number;
  endpoints: string[];
  intervalSec: number;
};
```

`intervalSec` isn't optional in the inferred type, because `.default(30)` guarantees it's there after parsing. The **input** type (`z.input<typeof ProbeConfigSchema>`) has `intervalSec?: number | undefined`.

**`safeParse` vs `parse`:** `safeParse` returns `{ success: true, data }` or `{ success: false, error }`, a discriminated union just like `Result`. `parse` returns the data or **throws** a `ZodError` (TRY 3.8). Use `safeParse` when failure is a normal outcome you'll report, like a bad webhook.

**Issues and paths.** `error.issues` is an array; each issue has a `code`, a `message` and a `path` (an array of keys and indexes, `['endpoints', 1]`). Output of STEP 3.3–3.6:

```
3.3 ok: {
  service: 'checkout-api',
  sloMs: 300,
  endpoints: [ '/health' ],
  intervalSec: 30
}
3.4 [ 'service' ] · Invalid option: expected one of "checkout-api"|"inventory-api"|"payments-api"
3.4 [ 'sloMs' ] · Invalid input: expected number, received string
3.4 [ 'endpoints', 1 ] · Invalid input: expected string, received number
3.5 [
  'service: Invalid option: expected one of "checkout-api"|"inventory-api"|"payments-api"',
  'sloMs: Invalid input: expected number, received string',
  'endpoints[1]: Invalid input: expected string, received number'
]
✖ Invalid option: expected one of "checkout-api"|"inventory-api"|"payments-api"
  → at service
✖ Invalid input: expected number, received string
  → at sloMs
✖ Invalid input: expected string, received number
  → at endpoints[1]
3.6 timeout 250ms → 250 number
```

`z.prettifyError(error)` is Zod's own multi-line formatter, handy for CLI output. For an API response you usually want one string per issue, which is what `formatPath` gives you.

TRY 3.7 (`z.strictObject`) prints an `unrecognized_keys` issue with the message `Unrecognized key: "slo"`. Strict objects catch typos in config files you own; for payloads from other systems (Alertmanager adds keys between versions) the default `z.object`, which drops unknown keys, is usually right.

### Walkthrough step 3 code

```ts
import { z } from 'zod';

// STEP 3.1 — describe the data once, as a schema.
const ProbeConfigSchema = z.object({
  service: z.enum(['checkout-api', 'inventory-api', 'payments-api']),
  sloMs: z.number().int().positive(),
  endpoints: z.array(z.string().startsWith('/')).min(1),
  intervalSec: z.number().int().positive().default(30),
});

// STEP 3.2 — derive the type from the schema. Hover over ProbeConfig.
type ProbeConfig = z.infer<typeof ProbeConfigSchema>;

// STEP 3.3 — safeParse never throws: it returns { success: true, data } or { success: false, error }.
const good: unknown = JSON.parse(
  '{ "service": "checkout-api", "sloMs": 300, "endpoints": ["/health"] }',
);
const parsed = ProbeConfigSchema.safeParse(good);
if (parsed.success) {
  const config: ProbeConfig = parsed.data;
  console.log('3.3 ok:', config);
}

// STEP 3.4 — every issue carries a path: where in the data the problem is.
const bad: unknown = JSON.parse(
  '{ "service": "search-api", "sloMs": "300", "endpoints": ["/health", 42] }',
);
const failed = ProbeConfigSchema.safeParse(bad);
if (!failed.success) {
  for (const issue of failed.error.issues) {
    console.log('3.4', issue.path, '·', issue.message);
  }
}

// STEP 3.5 — turn a path into something a human can read: ['endpoints', 1] → 'endpoints[1]'.
function formatPath(path: readonly PropertyKey[]): string {
  let out = '';
  for (const key of path) {
    if (typeof key === 'number') out += `[${key}]`;
    else out += out === '' ? String(key) : `.${String(key)}`;
  }
  return out === '' ? '(root)' : out;
}

if (!failed.success) {
  const messages = failed.error.issues.map(
    (issue) => `${formatPath(issue.path)}: ${issue.message}`,
  );
  console.log('3.5', messages);
  // Zod ships a formatter too:
  console.log(z.prettifyError(failed.error));
}

// STEP 3.6 — schemas can also convert: '250ms' in the file, 250 in your code.
const TimeoutSchema = z
  .string()
  .regex(/^\d+ms$/, 'expected a duration like 250ms')
  .transform((text) => Number.parseInt(text, 10));
type TimeoutInput = z.input<typeof TimeoutSchema>;
type Timeout = z.infer<typeof TimeoutSchema>;
const timeoutIn: TimeoutInput = '250ms';
const timeout: Timeout = TimeoutSchema.parse(timeoutIn);
console.log('3.6 timeout', timeoutIn, '→', timeout, typeof timeout);

// TRY 3.7 — z.strictObject rejects keys the schema doesn't know (z.object silently drops them).
// console.log(z.strictObject({ sloMs: z.number() }).safeParse({ sloMs: 1, slo: 2 }).error?.issues);

// TRY 3.8 — parse() throws a ZodError instead of returning a result.
// ProbeConfigSchema.parse(bad);
```

## 5. Error propagation (code-along 4)

Validation produces failures; the rest of the program has to carry them somewhere useful. Two tools, two places:

|              | Return a `Result`                                       | Throw an error                                       |
| ------------ | ------------------------------------------------------- | ---------------------------------------------------- |
| Use it when  | Failure is an expected outcome the caller must handle   | The caller can't sensibly continue; let it bubble up |
| Examples     | A bad webhook (answer 400), a config in a linter        | A CLI that can't start without its config            |
| The compiler | Forces callers to check `ok` before using `value`       | Says nothing: any function might throw               |
| Today        | `parseProbeConfig`, `parseWebhook`, `parseOnCallConfig` | `loadProbeConfig` throws one `ConfigError`           |

Rules that make errors actionable:

1. **One error type per failure family**, carrying the details as data (`issues: readonly string[]`), not only as a sentence.
2. **Wrap, don't replace:** `new ConfigError(message, issues, { cause: error })`. `cause` (standard since ES2022) keeps the original error, with its stack, attached to yours.
3. **The message says what and where:** `probes/payments.json: not valid JSON`, not `Unexpected token`.
4. **In `catch`, the error is `unknown`** (strict mode). Narrow with `instanceof` before reading `.message` (TRY 4.3a gives `TS18046: 'error' is of type 'unknown'`).
5. **Never swallow.** Rethrow what you don't recognise (`if (!(error instanceof ConfigError)) throw error;`). A `catch { return DEFAULTS; }` hides a broken file and pages nobody.

Output (the script sets `process.exitCode = 1` because one config failed):

```
4.3 loaded probes/checkout.json → checkout-api [ '/health' ]
4.3 probes/payments.json: not valid JSON
4.3   cause: Expected double-quoted property name in JSON at position 43 (line 1 column 44)
4.3 probes/inventory.json: invalid probe config
4.3   - service: Invalid option: expected one of "checkout-api"|"inventory-api"|"payments-api"
4.3   - sloMs: Too small: expected number to be >0
4.3   - endpoints: Too small: expected array to have >=1 items
```

### Walkthrough step 4 code

```ts
import { z } from 'zod';

const ProbeConfigSchema = z.object({
  service: z.enum(['checkout-api', 'inventory-api', 'payments-api']),
  sloMs: z.number().int().positive(),
  endpoints: z.array(z.string().startsWith('/')).min(1),
});
type ProbeConfig = z.infer<typeof ProbeConfigSchema>;

function formatPath(path: readonly PropertyKey[]): string {
  let out = '';
  for (const key of path) {
    if (typeof key === 'number') out += `[${key}]`;
    else out += out === '' ? String(key) : `.${String(key)}`;
  }
  return out === '' ? '(root)' : out;
}

// STEP 4.1 — an error class that carries the actionable details, not just a sentence.
class ConfigError extends Error {
  readonly issues: readonly string[];

  constructor(
    message: string,
    issues: readonly string[],
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'ConfigError';
    this.issues = issues;
  }
}

// STEP 4.2 — wrap low-level failures in one error type, and keep the original as `cause`.
function loadProbeConfig(text: string, source: string): ProbeConfig {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    throw new ConfigError(`${source}: not valid JSON`, [], { cause: error });
  }
  const result = ProbeConfigSchema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues.map(
      (issue) => `${formatPath(issue.path)}: ${issue.message}`,
    );
    throw new ConfigError(`${source}: invalid probe config`, issues, {
      cause: result.error,
    });
  }
  return result.data;
}

// STEP 4.3 — the edge of the program decides: report every detail, set the exit code, rethrow the unexpected.
function report(text: string, source: string): void {
  try {
    const config = loadProbeConfig(text, source);
    console.log('4.3 loaded', source, '→', config.service, config.endpoints);
  } catch (error) {
    // TRY 4.3a — uncomment: error TS18046, 'error' is of type 'unknown'.
    // console.log(error.message);
    if (!(error instanceof ConfigError)) throw error;
    console.log('4.3', error.message);
    for (const issue of error.issues) console.log('4.3   -', issue);
    if (error.cause instanceof SyntaxError) {
      console.log('4.3   cause:', error.cause.message);
    }
    process.exitCode = 1;
  }
}

report(
  '{ "service": "checkout-api", "sloMs": 300, "endpoints": ["/health"] }',
  'probes/checkout.json',
);
report('{ "service": "checkout-api", "sloMs": 300, }', 'probes/payments.json');
report(
  '{ "service": "search-api", "sloMs": 0, "endpoints": [] }',
  'probes/inventory.json',
);

// STEP 4.4 — the anti-pattern: this "works", hides the broken file, and pages nobody.
// function loadOrDefault(text: string): ProbeConfig {
//   try {
//     return loadProbeConfig(text, 'probe.json');
//   } catch {
//     return { service: 'checkout-api', sloMs: 300, endpoints: ['/health'] };
//   }
// }
```

## 6. The lab in one picture

```
POST /alerts body (unknown)
      │
      ▼
parseWebhook ── WebhookSchema.safeParse ──► fail ──► 400 { errors: ['alerts[2].labels.severity: …', …] }
      │ ok: Webhook (type from z.infer)
      ▼
firing alerts ──► toIncidentDraft ──► 202 { accepted, ignored, drafts }

oncall.json (unknown) ──► parseOnCallConfig (hand-written guards) ──► Result<OnCallConfig, string[]>
```

What `npm run lab -- 11 demo` prints with a finished lab (first lines):

```
POST /alerts  webhook-firing.json  →  202
{
  "accepted": 2,
  "ignored": 1,
  "drafts": [
    {
      "service": "checkout-api",
      "title": "HighErrorRate: 5xx rate above 2% for 5 minutes",
      "severity": "critical",
```

---

## Recall questions

1. `const config = JSON.parse(text) as ProbeConfig;` compiles. What has been checked?
2. Why is `const n: number = JSON.parse(text).sloMs;` accepted, with no `as` anywhere?
3. What's the difference between `any` and `unknown` when you try to read a property?
4. Your hand-written validator has `if (errors.length > 0) return …;` and then builds the object from `team`. Why does the compiler complain?
5. What does `z.infer<typeof Schema>` give you that a hand-written interface doesn't?
6. When would you choose `safeParse`, and when `parse`?
7. A Zod issue has `path: ['alerts', 2, 'labels', 'severity']`. What do you show the user?
8. Why might `z.strictObject` be wrong for an Alertmanager webhook but right for your own config file?
9. What is `cause` for, and what's wrong with `catch { return DEFAULTS; }`?
10. In `catch (error)`, what's the type of `error` in strict mode, and what do you do before reading `error.message`?

<details><summary>Answers</summary>

1. Nothing. `as` is erased; it only tells the checker to trust you. A wrong file gets through and fails later.
2. `JSON.parse` returns `any`, and `any` is assignable to every type. `any` switches checking off for everything it flows into.
3. With `any` the compiler allows it silently. With `unknown` it's an error (TS18046) until you narrow the value.
4. `errors.length` says nothing about `team`'s type, so `team` is still `unknown`. Narrow the value itself (`typeof team !== 'string'`) in the same condition.
5. The type is derived from the runtime check, so the two can't drift apart. Change the schema and the type changes with it.
6. `safeParse` when failure is a normal outcome you'll report (a bad request, a bad file you want to list problems for). `parse` when invalid data means the program can't continue, and an exception is the right signal.
7. `alerts[2].labels.severity: Invalid option: expected one of "critical"|"warning"`: the formatted path and the message.
8. Alertmanager sends extra keys (`receiver`, `groupKey`, `fingerprint`…) and may add more in new versions; rejecting them would break the integration. In your own config, an unknown key is usually a typo you want reported.
9. `cause` keeps the original error (and its stack) attached to the higher-level error you throw. `catch { return DEFAULTS; }` hides the failure: the broken input is never reported and the tool quietly does the wrong thing.
10. `unknown`. Narrow it first, usually with `instanceof` (`error instanceof ConfigError`, `error instanceof Error`).

</details>
