# Session 06 study notes · Foundations workshop and review

[Session lab](README.md)

These notes follow the workshop in order: reading errors, assertions vs narrowing, peer review, then the self-check that covers Sessions 01–05. Each section has the idea, then the finished code from the walkthrough so you can catch up or revise. Outputs are from macOS; they're the same on Linux and Windows unless noted.

---

## 1. How to read a TypeScript error

Every error has the same parts. Here is one from code-along 1, as `npm run typecheck` prints it:

```
sessions/06-foundations-workshop/walkthrough/01-error-clinic.ts:46:28 - error TS2345: Argument of type '{ id: string; service: string; title: string; severity: string; status: string; }' is not assignable to parameter of type 'Incident'.
  Types of property 'service' are incompatible.
    Type 'string' is not assignable to type 'ServiceName'.

46 console.log('1.1', summary(draft));
                              ~~~~~
```

| Part                       | Here                                                                                                       | What it tells you                                                                |
| -------------------------- | ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| File, line, column         | `01-error-clinic.ts:46:28`                                                                                 | Where the checker **noticed** the problem. Ctrl/Cmd+click it in the terminal.    |
| Code                       | `TS2345`                                                                                                   | The kind of problem. Searchable; the same code always means the same thing.      |
| First line                 | `Argument of type '{ … }' is not assignable to … 'Incident'`                                               | **What** failed: this value can't go into that slot.                             |
| Indented lines (the chain) | `Types of property 'service' are incompatible.` → `Type 'string' is not assignable to type 'ServiceName'.` | **Why**: each line zooms in one level. The **last** line is the actual mismatch. |
| Squiggle                   | under `draft`                                                                                              | The expression that has the wrong type.                                          |

**The reading method:**

1. Read the **first line**: what was being checked (an argument, an assignment, a return value)?
2. Jump to the **last indented line**: the smallest mismatch. Here: a `string` where a `ServiceName` is required.
3. Ask **where that type came from**. `draft` was declared without an annotation, so TypeScript widened `'checkout-api'` to `string` (Session 02: inference). The error is _reported_ at the call, but the fix belongs where the value is _created_: `const draft: Incident = { … }`.
4. Fix **one** error, recompile, repeat. Errors are listed in file order, and one cause often produces several errors (the two `TS2345`s in code-along 1 have the same cause).

### Errors hide behind errors

A fix can make **new** errors appear. That's progress, not regression: the checker can now see further.

| What hides errors                   | Why                                                            | Code-along 1                                                                                           |
| ----------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| An `any` (implicit or explicit)     | `any` switches checking off for everything it touches          | `latencyOf(line)`: once `line: string`, the checker sees `split(' ')[5]` may be `undefined` (`TS2532`) |
| A value with the wrong (wider) type | The checker checks the type you gave it, not the one you meant | `draft` wasn't an `Incident`, so assigning its `readonly id` wasn't an error until step 1.1 (`TS2540`) |
| A failed import                     | Everything from that import becomes `any`                      | Session 01's lab: fixing `./slo.js` revealed `TS2345`                                                  |

### Where errors show up, and the commands

| Where                          | How                                                                                                |
| ------------------------------ | -------------------------------------------------------------------------------------------------- |
| Editor squiggles               | Hover for the full message. The editor uses the nearest `tsconfig.json`.                           |
| **Problems panel**             | Ctrl+Shift+M (Cmd+Shift+M): every error in open files, click to jump                               |
| `npm run typecheck`            | `tsc -p tsconfig.json`; with `noEmit` it only checks. No output means no errors.                   |
| `npx tsc -p <config> --noEmit` | Check any project without writing files                                                            |
| `npx tsc … --pretty false`     | One line per error, `file(line,col)`, no colours: good for logs, CI and `grep`                     |
| `npx tsc … --pretty`           | Colours and the code excerpt with squiggles (the default in a terminal)                            |
| `npx tsc … --explainFiles`     | Lists every file in the program and **why** it was included: for "why is this file being checked?" |

### Error codes you've met in Sessions 01–06

| Code                 | Message starts with                                             | Usual fix                                                                                  |
| -------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `TS2322`             | Type 'X' is not assignable to type 'Y'                          | Fix the value, or the type where the value is created. With `never`: add the missing case. |
| `TS2345`             | Argument of type 'X' is not assignable to parameter of type 'Y' | Same, for a function argument. Read the chain to the last line.                            |
| `TS2339`             | Property 'p' does not exist on type 'T'                         | Typo, or narrow a union before reading a property only one member has                      |
| `TS2532` / `TS18048` | Object is possibly 'undefined' / 'x' is possibly 'undefined'    | Check for `undefined` first (array index, `find`, optional field)                          |
| `TS18047`            | 'x' is possibly 'null'                                          | Check for `null` first                                                                     |
| `TS2540`             | Cannot assign to 'p' because it is a read-only property         | Make a new object: `{ ...old, p: value }`                                                  |
| `TS7006`             | Parameter 'x' implicitly has an 'any' type                      | Annotate the parameter                                                                     |
| `TS2352`             | Conversion of type 'X' to type 'Y' may be a mistake             | Don't assert; convert or narrow                                                            |
| `TS1360`             | Type 'X' does not satisfy the expected type 'Y'                 | The `satisfies` check failed: read the chain (often a missing key)                         |
| `TS2835`             | Relative import paths need explicit file extensions             | `'./file.js'`                                                                              |

## 2. The error clinic (code-along 1)

Run first, check second. With the checker switched off, `tsx` runs the file and it crashes halfway:

```
1.1 INC-1001 major checkout-api: p95 latency over 300 ms
1.2 INC-1002 minor checkout-api: p95 latency over 300 ms
…/01-error-clinic.ts:65
  return Number(line.split(' ')[5].replace('ms', ''));
                                 ^

TypeError: Cannot read properties of undefined (reading 'replace')
```

With `@ts-nocheck` deleted, `npm run typecheck` reports six errors (`--pretty false` form):

```
01-error-clinic.ts(46,28): error TS2345: Argument of type '{ id: string; service: string; title: string; severity: string; status: string; }' is not assignable to parameter of type 'Incident'.
  Types of property 'service' are incompatible.
    Type 'string' is not assignable to type 'ServiceName'.
01-error-clinic.ts(53,28): error TS2345: Argument of type '{ id: string; service: string; title: string; severity: string; status: string; }' is not assignable to parameter of type 'Incident'.
  Types of property 'service' are incompatible.
    Type 'string' is not assignable to type 'ServiceName'.
01-error-clinic.ts(62,20): error TS7006: Parameter 'line' implicitly has an 'any' type.
01-error-clinic.ts(78,15): error TS2339: Property 'latencyMs' does not exist on type 'Probe'.
  Property 'latencyMs' does not exist on type '{ ok: false; service: ServiceName; error: string; }'.
01-error-clinic.ts(78,52): error TS2339: Property 'latencyMs' does not exist on type 'Probe'.
  Property 'latencyMs' does not exist on type '{ ok: false; service: ServiceName; error: string; }'.
01-error-clinic.ts(104,13): error TS2322: Type '"acknowledged"' is not assignable to type 'never'.
```

| Step | Error                        | Cause                                                                  | Fix                                                                  |
| ---- | ---------------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------------------- |
| 1.1  | `TS2345` (twice)             | `draft` has no annotation, so its strings widened to `string`          | Annotate where it's created: `const draft: Incident = …`             |
| 1.2  | `TS2540` (appears after 1.1) | `id` is `readonly`                                                     | Make a new object: `{ ...draft, id: 'INC-1002', severity: 'minor' }` |
| 1.3  | `TS7006`, then `TS2532`      | `line` was `any`; once typed, `split(' ')[5]` is `string \| undefined` | `line: string`, then check `field === undefined`                     |
| 1.4  | `TS2339` (twice)             | Only the `ok: true` member of `Probe` has `latencyMs`                  | Narrow first: `if (probe.ok && …)`                                   |
| 1.5  | `TS2322` … `to type 'never'` | The switch has no `case 'acknowledged'`; the error names it            | Add the case                                                         |

**TRY 1.6** shows the wrong fix: `summary(quiet as Incident)` compiles, even with `'chekout-api'` misspelt, and prints `1.6 INC-1003 major chekout-api: t`. The assertion silenced the checker; it didn't fix anything.

### Walkthrough step 1 code (finished)

```ts
type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';
type Severity = 'critical' | 'major' | 'minor';
type IncidentStatus = 'open' | 'acknowledged' | 'mitigated' | 'resolved';

interface Incident {
  readonly id: string;
  service: ServiceName;
  title: string;
  severity: Severity;
  status: IncidentStatus;
}

type Probe =
  | { ok: true; service: ServiceName; latencyMs: number }
  | { ok: false; service: ServiceName; error: string };

function summary(incident: Incident): string {
  return `${incident.id} ${incident.severity} ${incident.service}: ${incident.title}`;
}

// STEP 1.1 — a long error: read the first line (what failed), then the last line (why).
// Fix it where the value is created: annotate the object, so its strings stay literal types.
const draft: Incident = {
  id: 'INC-1001',
  service: 'checkout-api',
  title: 'p95 latency over 300 ms',
  severity: 'major',
  status: 'open',
};
console.log('1.1', summary(draft));

// STEP 1.2 — readonly: don't change the id, make a new incident instead.
const followUp: Incident = { ...draft, id: 'INC-1002', severity: 'minor' };
console.log('1.2', summary(followUp));

// STEP 1.3 — an error hiding behind `any`: typing the parameter reveals a second error.
// field 5 of '2026-12-16T09:00:01.120Z checkout-api GET /cart 200 123ms req-7f3a' is '123ms'
function latencyOf(line: string): number | undefined {
  const field = line.split(' ')[5];
  return field === undefined ? undefined : Number(field.replace('ms', ''));
}
console.log(
  '1.3',
  latencyOf(
    '2026-12-16T09:00:01.120Z checkout-api GET /cart 200 123ms req-7f3a',
  ),
  latencyOf('garbage'),
);

// STEP 1.4 — a property that exists on only one member of a union: narrow first.
function slowestMs(probes: readonly Probe[]): number {
  let slowest = 0;
  for (const probe of probes) {
    if (probe.ok && probe.latencyMs > slowest) slowest = probe.latencyMs;
  }
  return slowest;
}
console.log(
  '1.4 slowest:',
  slowestMs([
    { ok: true, service: 'checkout-api', latencyMs: 123 },
    { ok: false, service: 'payments-api', error: 'connect ECONNREFUSED' },
    { ok: true, service: 'inventory-api', latencyMs: 412 },
  ]),
);

// STEP 1.5 — the never check names the case you forgot.
function nextAction(status: IncidentStatus): string {
  switch (status) {
    case 'open':
      return 'acknowledge it';
    case 'acknowledged':
      return 'mitigate it';
    case 'mitigated':
      return 'confirm the fix, then resolve';
    case 'resolved':
      return 'write the postmortem';
    default: {
      const unhandled: never = status;
      return unhandled;
    }
  }
}
console.log('1.5', nextAction('acknowledged'));

// TRY 1.6 — silence the step 1.1 error the wrong way. What does the checker say now? Is it right?
// const quiet = { id: 'INC-1003', service: 'chekout-api', title: 't', severity: 'major', status: 'open' };
// console.log('1.6', summary(quiet as Incident));
```

Output:

```
1.1 INC-1001 major checkout-api: p95 latency over 300 ms
1.2 INC-1002 minor checkout-api: p95 latency over 300 ms
1.3 123 undefined
1.4 slowest: 412
1.5 mitigate it
```

## 3. Type assertions vs safe narrowing (code-along 2)

An **assertion** tells the checker what to believe. It produces no code and checks nothing at runtime. **Narrowing** is a runtime check that the checker understands, so the type is _proved_, not claimed.

| Syntax                  | What it does                                                                        | Checked at runtime? | When it's acceptable                                                         |
| ----------------------- | ----------------------------------------------------------------------------------- | ------------------- | ---------------------------------------------------------------------------- |
| `value as T`            | "Treat this as `T`." Allowed only if the two types overlap.                         | **No**              | Rarely: when you know more than the checker _and_ a comment says why         |
| `value as unknown as T` | Forces any conversion (double assertion)                                            | **No**              | Almost never in application code. In review, treat it as a red flag.         |
| `value!`                | "This isn't `null` or `undefined`."                                                 | **No**              | Rarely: right after something the checker can't follow. Prefer a real check. |
| `as const`              | Makes literals as narrow as possible and `readonly`                                 | Nothing to check    | Fine: it only narrows what's already there                                   |
| `value satisfies T`     | Checks the value against `T`, but keeps the value's own (more precise) type         | Compile time only   | Lookup tables and config objects written in code                             |
| **Narrowing**           | `typeof`, `in`, `instanceof`, `=== undefined`, discriminant checks, `x is T` guards | **Yes**             | **The default.** Anything from outside: JSON, env vars, files, HTTP          |

What step 2 shows:

- **2.1** `JSON.parse(badFile) as SloConfig` compiles. The file says `target`, the code reads `objective`, and the budget is `NaN`: `2.1 asserted: payments-api NaN min`.
- **2.2** A type guard, `isSloConfig(value: unknown): value is SloConfig`, checks each property with `in` and `typeof`. Inside `if (isSloConfig(parsed))`, `parsed` is an `SloConfig`; the bad file is rejected instead of producing `NaN`.
- **2.3** `owners.find(…)!.team` compiles and crashes for `payments-api` (`Cannot read properties of undefined (reading 'team')`). The checked version returns a fallback the on-call engineer can act on.
- **2.4** With `as Record<Severity, Response>` the table compiles with `minor` missing, and `responsePolicy.minor` is `undefined` at runtime. With `satisfies`, the checker reports the missing key:

  ```
  02-assert-or-narrow.ts(87,3): error TS1360: Type '{ critical: { pageWithinMin: number; }; major: { pageWithinMin: number; }; }' does not satisfy the expected type 'Record<Severity, Response>'.
    Property 'minor' is missing in type '{ critical: { pageWithinMin: number; }; major: { pageWithinMin: number; }; }' but required in type 'Record<Severity, Response>'.
  ```

  `Record<Severity, Response>` means "an object with one key per `Severity`, each holding a `Response`" (Session 08 covers `Record` properly).

- **TRY 2.5**: with an annotation (`const responsePolicy: Record<Severity, Response> = …`) the keys are checked too, but every value becomes `Response`, so `responsePolicy.critical.pageWithinMin` is an error: `TS2339: Property 'pageWithinMin' does not exist on type 'Response'. Property 'pageWithinMin' does not exist on type '"ticket"'.` `satisfies` keeps the precise type: `critical` is `{ pageWithinMin: number }`.
- **TRY 2.6**: `'8080' as number` is refused (`TS2352: Conversion of type 'string' to type 'number' may be a mistake … convert the expression to 'unknown' first.`). `'8080' as unknown as number` compiles, and is still the string `'8080'` at runtime. Convert instead: `Number('8080')`, then check the result.

| Annotation `const x: T = …`      | `const x = … satisfies T`            | `const x = … as T`                   |
| -------------------------------- | ------------------------------------ | ------------------------------------ |
| Checks the value against `T`     | Checks the value against `T`         | Checks almost nothing (only overlap) |
| `x` has type `T`                 | `x` keeps its own, more precise type | `x` has type `T`                     |
| Missing or extra keys are errors | Missing or extra keys are errors     | Missing keys pass silently           |

### Walkthrough step 2 code (finished)

```ts
type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';
type Severity = 'critical' | 'major' | 'minor';

interface SloConfig {
  service: ServiceName;
  objective: number; // percent, e.g. 99.9
  windowDays: number;
}

function allowedMinutes(config: SloConfig): number {
  return (config.windowDays * 24 * 60 * (100 - config.objective)) / 100;
}

// Two config files. Someone hand-edited the second one: 'target' instead of 'objective'.
const goodFile = '{"service":"checkout-api","objective":99.9,"windowDays":30}';
const badFile = '{"service":"payments-api","target":99.9,"windowDays":30}';

// STEP 2.1 — an assertion: the checker believes you, and the bad file gets through.
const asserted = JSON.parse(badFile) as SloConfig;
console.log(
  '2.1 asserted:',
  asserted.service,
  allowedMinutes(asserted).toFixed(1),
  'min',
);

// STEP 2.2 — narrowing: a type guard checks the value at runtime, then the checker trusts the check.
function isServiceName(value: unknown): value is ServiceName {
  return (
    value === 'checkout-api' ||
    value === 'inventory-api' ||
    value === 'payments-api'
  );
}

function isSloConfig(value: unknown): value is SloConfig {
  return (
    typeof value === 'object' &&
    value !== null &&
    'service' in value &&
    isServiceName(value.service) &&
    'objective' in value &&
    typeof value.objective === 'number' &&
    'windowDays' in value &&
    typeof value.windowDays === 'number'
  );
}

for (const file of [goodFile, badFile]) {
  const parsed: unknown = JSON.parse(file);
  if (isSloConfig(parsed)) {
    console.log(
      '2.2 ok:',
      parsed.service,
      allowedMinutes(parsed).toFixed(1),
      'min',
    );
  } else {
    console.log('2.2 rejected:', file);
  }
}

// STEP 2.3 — the non-null assertion `!` vs a real check.
const owners = [
  { service: 'checkout-api', team: 'payments-core' },
  { service: 'inventory-api', team: 'catalogue' },
];

function ownerOf(service: ServiceName): string {
  return owners.find((owner) => owner.service === service)!.team;
}

function ownerOrNobody(service: ServiceName): string {
  const owner = owners.find((candidate) => candidate.service === service);
  return owner === undefined
    ? 'nobody (page the incident commander)'
    : owner.team;
}

try {
  console.log('2.3 with !:', ownerOf('payments-api'));
} catch (error) {
  console.log('2.3 with !:', error instanceof Error ? error.message : error);
}
console.log('2.3 checked:', ownerOrNobody('payments-api'));

// STEP 2.4 — satisfies: check the table against a type, but keep the precise type of each value.
type Response = { pageWithinMin: number } | 'ticket';

const responsePolicy = {
  critical: { pageWithinMin: 5 },
  major: { pageWithinMin: 30 },
  minor: 'ticket',
} satisfies Record<Severity, Response>;

console.log('2.4 minor:', responsePolicy.minor);
console.log(
  '2.4 critical pages within',
  responsePolicy.critical.pageWithinMin,
  'min',
);

// TRY 2.5 — annotate instead: const responsePolicy: Record<Severity, Response> = { ... }
//           Now `responsePolicy.critical.pageWithinMin` is an error. Why?
// TRY 2.6 — a conversion the checker refuses, and the double assertion that forces it:
// const port = '8080' as number;
// const forced = '8080' as unknown as number;
```

Output:

```
2.1 asserted: payments-api NaN min
2.2 ok: checkout-api 43.2 min
2.2 rejected: {"service":"payments-api","target":99.9,"windowDays":30}
2.3 with !: Cannot read properties of undefined (reading 'team')
2.3 checked: nobody (page the incident commander)
2.4 minor: ticket
2.4 critical pages within 5 min
```

## 4. Results as types: unions, `null` or `throw`?

The mini challenge returns results as types the caller can't ignore:

| Return type                                                                            | Use it when                                                               | The caller must                                                        |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| A discriminated union (`{ kind: 'measured'; percent } \| { kind: 'no-traffic' } \| …`) | There are several outcomes, and some carry data (a reason, a number)      | `switch` on `kind`; a `never` check makes new outcomes a compile error |
| `T \| null`                                                                            | There's one "no answer" case and nothing to say about it                  | Check `=== null` before using it                                       |
| `throw`                                                                                | The situation is a bug or a broken setup (an invalid env var at start-up) | Nothing; the program stops with a message                              |

`NaN` and `Infinity` are numbers to the checker, so dividing by zero is never a type error. If `0 / 0` can happen, make it an outcome in the type (`no-traffic`), so nobody can print `NaN%` by accident.

## 5. Peer review checklist for TypeScript

Use this for code-along 3, for the mini challenge swap, and at work. A green build only proves the code is consistent with its own types; review asks whether the types tell the truth.

| #   | Look for                                                                                            | Why it's risky                                                             | Ask for                                                                           |
| --- | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| 1   | `any`: explicit, or implicit from `JSON.parse`, untyped libraries                                   | Switches checking off for everything it reaches                            | `unknown` plus narrowing; a declaration file for the library (Session 05)         |
| 2   | `as` assertions, especially on outside data; `as unknown as`                                        | Claims a type without proof                                                | A type guard, or a comment explaining why the assertion is safe                   |
| 3   | Non-null assertions `!`                                                                             | Crashes with `Cannot read properties of undefined` when the claim is wrong | A real check with a useful fallback or error; or a type where it can't be missing |
| 4   | `@ts-ignore`, `@ts-expect-error`, `eslint-disable` without a reason                                 | Hides a real error, and every future one on that line                      | Remove it and fix the error; if it must stay, a comment with the reason           |
| 5   | `switch`/`if` chains on a union with a catch-all `default`, or no `never` check                     | New members (a new status) fall through silently                           | One case per member, `default` with `const unhandled: never = x`                  |
| 6   | Unvalidated input: env vars, JSON, CLI arguments, HTTP bodies, files                                | Types vanish at runtime; `Number('15m')` is `NaN`                          | Parse, check (`Number.isFinite`, guards), fail loudly with an actionable message  |
| 7   | Wide types where a literal union belongs (`status: string`, `service: string`), mutable shared data | Typos compile; anyone can change shared data                               | Literal unions, `readonly`, `satisfies` for lookup tables                         |
| 8   | Exported functions without explicit return types; `NaN`, `null` or `undefined` hiding in a `number` | The contract drifts as the body changes; callers can't see the edge cases  | Explicit return types; edge cases as union members or `\| null`                   |

**How to write a review comment:** name the risk and the alternative, not just the rule. Not "no `!`", but "`!` crashes if a service has no owner → use a lookup table typed with `satisfies Record<ServiceName, string>`".

### What's wrong with PR #482 (code-along 3)

The PR passes `tsc`, lint and its happy-path run. Six findings:

| Checklist | Line in the PR                                                         | What goes wrong                                                                                           |
| --------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| 6         | `Number(process.env.PAGE_AFTER_MIN ?? '15')`                           | `PAGE_AFTER_MIN=15m` gives `NaN`; `42 > NaN` is `false`, so a 42-minute-old critical incident says `wait` |
| 1, 4      | `function parseIncident(json: string): any` with `eslint-disable`      | Everything parsed is unchecked                                                                            |
| 2         | `parseIncident(json) as Incident`                                      | A payload with `"status":"opened"` flows through                                                          |
| 3, 7      | `owners` typed as `{ service: string; team: string }[]` and `find(…)!` | `"service":"search-api"` crashes: `Cannot read properties of undefined (reading 'team')`                  |
| 5         | `default: return 'nothing to do'`                                      | A `mitigated` incident gets `nothing to do`; any new status will too                                      |
| 4         | `@ts-ignore` above `triage(incident, minutes.toFixed(0))`              | Hides a string passed as a number. It only works because JavaScript compares `'42' > 15` as numbers.      |

Removing the `@ts-ignore` and adding the `never` check give these errors:

```
03-review-pr.ts(50,13): error TS2322: Type '"mitigated" | "resolved"' is not assignable to type 'never'.
  Type '"mitigated"' is not assignable to type 'never'.
03-review-pr.ts(60,62): error TS2345: Argument of type 'string' is not assignable to parameter of type 'number'.
```

### Walkthrough step 3 code (finished, after review)

```ts
type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';
type Severity = 'critical' | 'major' | 'minor';
type IncidentStatus = 'open' | 'acknowledged' | 'mitigated' | 'resolved';

interface Incident {
  readonly id: string;
  service: ServiceName;
  title: string;
  severity: Severity;
  status: IncidentStatus;
  openedAt: string;
}

// REVIEW (unvalidated input): Number('15m') is NaN, and `minutes > NaN` is always false, so we would
// never page. → Check the number and fail loudly with a message that says what to fix.
function readPageAfterMin(raw: string | undefined): number {
  const value = Number(raw ?? '15');
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`PAGE_AFTER_MIN must be a positive number, got '${raw}'`);
  }
  return value;
}
const PAGE_AFTER_MIN = readPageAfterMin(process.env.PAGE_AFTER_MIN);

// REVIEW (wide types + `!`): the array's service was `string`, so a typo compiled, and find() could
// miss, which the `!` hid. → A table checked with satisfies: every service must have an owner.
const owners = {
  'checkout-api': 'payments-core',
  'inventory-api': 'catalogue',
  'payments-api': 'payments-core',
} satisfies Record<ServiceName, string>;

// REVIEW (any + as): parseIncident returned `any` and the caller asserted `as Incident`, so a payload
// with an unknown service or status flowed through unchecked. → unknown + a type guard.
function isServiceName(value: unknown): value is ServiceName {
  return (
    value === 'checkout-api' ||
    value === 'inventory-api' ||
    value === 'payments-api'
  );
}

function isSeverity(value: unknown): value is Severity {
  return value === 'critical' || value === 'major' || value === 'minor';
}

function isStatus(value: unknown): value is IncidentStatus {
  return (
    typeof value === 'string' &&
    ['open', 'acknowledged', 'mitigated', 'resolved'].includes(value)
  );
}

function isIncident(value: unknown): value is Incident {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    'service' in value &&
    isServiceName(value.service) &&
    'title' in value &&
    typeof value.title === 'string' &&
    'severity' in value &&
    isSeverity(value.severity) &&
    'status' in value &&
    isStatus(value.status) &&
    'openedAt' in value &&
    typeof value.openedAt === 'string'
  );
}

// REVIEW (non-exhaustive switch): `default` answered 'nothing to do' for 'mitigated', and would
// swallow any status added later. → One case per status, and a never check.
function triage(incident: Incident, minutesOpen: number): string {
  switch (incident.status) {
    case 'open':
      return minutesOpen > PAGE_AFTER_MIN ? 'page the on-call' : 'wait';
    case 'acknowledged':
      return 'check progress with the assignee';
    case 'mitigated':
      return 'confirm the fix, then resolve';
    case 'resolved':
      return 'nothing to do';
    default: {
      const unhandled: never = incident.status;
      return unhandled;
    }
  }
}

// REVIEW (@ts-ignore): it hid a string passed where a number belongs (minutes.toFixed(0)). It only
// worked because JavaScript compares '42' > 15 as numbers. → Remove it and pass the number.
function triageReport(json: string, now: string): string {
  const parsed: unknown = JSON.parse(json);
  if (!isIncident(parsed)) return `rejected: not a valid incident: ${json}`;
  const minutes = (Date.parse(now) - Date.parse(parsed.openedAt)) / 60_000;
  return `${parsed.id} → ${owners[parsed.service]}: ${triage(parsed, minutes)}`;
}

const NOW = '2026-12-16T09:42:00.000Z';
const payloads = [
  '{"id":"INC-1001","service":"checkout-api","title":"5xx spike","severity":"critical","status":"open","openedAt":"2026-12-16T09:00:00.000Z"}',
  '{"id":"INC-1002","service":"payments-api","title":"slow refunds","severity":"minor","status":"mitigated","openedAt":"2026-12-16T08:10:00.000Z"}',
  '{"id":"INC-1003","service":"search-api","status":"open","openedAt":"2026-12-16T09:30:00.000Z"}',
];
for (const payload of payloads) console.log('3', triageReport(payload, NOW));
```

Output:

```
3 INC-1001 → payments-core: page the on-call
3 INC-1002 → payments-core: confirm the fix, then resolve
3 rejected: not a valid incident: {"id":"INC-1003","service":"search-api","status":"open","openedAt":"2026-12-16T09:30:00.000Z"}
```

With `PAGE_AFTER_MIN=15m` the reviewed version refuses to start: `Error: PAGE_AFTER_MIN must be a positive number, got '15m'`.

## 6. Building the project (the mini challenge)

`workspace/tsconfig.json` extends the repo's `tsconfig.json` (same strict settings), switches emitting on, and compiles `src/` into `workspace/dist/`:

```jsonc
{
  "extends": "../../../tsconfig.json",
  "compilerOptions": {
    "noEmit": false,
    "noEmitOnError": true,
    "rootDir": "../src",
    "outDir": "./dist",
  },
  "include": ["../src/**/*.ts"],
  "exclude": [],
}
```

- `npx tsc -p sessions/06-foundations-workshop/workspace` checks, then emits. **No output means success.**
- `noEmitOnError: true` means a build with errors writes nothing, so a broken build can't be shipped by accident. (Old files from an earlier successful build stay in `dist/` until you delete them.)
- `npm run lab -- 06 demo` runs `src/demo.ts` with `tsx`, which **doesn't check** (Session 01). Only the build proves the code type-checks.

---

## Self-check: Sessions 01–05

Answer without looking, then open the answers.

1. `npm run lab -- 06 demo` prints a report. Does that prove `demo.ts` has no type errors? Which command would?
2. What does `strict: true` switch on that matters most day to day? Name two of its checks.
3. You call `JSON.parse(text)`. What type do you get, and what type should you give the result instead? Why?
4. What does a return type of `never` mean? And `void`?
5. Write the type of a pair: a service name and its p95 latency in milliseconds.
6. `function page(team: string, minutes?: number)` vs `function page(team: string, minutes = 15)`: what's the type of `minutes` inside each?
7. Name one thing a `type` alias can do that an `interface` can't.
8. You mark a property `readonly`. What stops someone changing it at runtime?
9. What makes a union "discriminated"? Give an example from the course.
10. Write the signature of a custom type guard for `HealthCheck`.
11. With `verbatimModuleSyntax` on, why must you write `import type { Incident }` (or `import { type Incident }`)?
12. A function wants a `HealthCheck`. You pass a variable holding `{ service, status, latencyMs, region }`. Does it compile? And if you pass the same object as a literal, directly in the call?

<details><summary>Answers</summary>

1. No. `tsx` strips the types and runs without checking. `npm run typecheck`, the editor, or the build (`npx tsc -p …/workspace`) check.
2. `strictNullChecks` (`null` and `undefined` are separate types, so "possibly undefined" errors exist) and `noImplicitAny` (an untyped parameter is an error, not a silent `any`). Also `strictFunctionTypes`, `useUnknownInCatchVariables` and more.
3. `any`. Give it `unknown` (`const parsed: unknown = JSON.parse(text)`), so the checker forces you to narrow before using it. `any` would switch checking off.
4. `never`: the function never returns normally (it always throws, or loops forever); also the type of a value that can't exist, which is what the exhaustive-switch check uses. `void`: it returns, but with no useful value.
5. `[ServiceName, number]` (a tuple), for example `['checkout-api', 123]`. `readonly [ServiceName, number]` if it shouldn't change.
6. Optional: `number | undefined`. Default: `number` (the default fills the gap). Callers may omit it in both cases.
7. Name a union (`type Severity = 'critical' | 'major' | 'minor'`), a tuple, or any other non-object type. (Interfaces can be merged by redeclaring them; aliases can't.)
8. Nothing. `readonly` is checked at compile time and erased from the emitted JavaScript. Use `Object.freeze` if you need a runtime guarantee.
9. Every member has a common property with a different literal type, such as `kind: 'measured' | 'no-traffic' | 'invalid'` or `ok: true | false`. Checking that property narrows to one member.
10. `function isHealthCheck(value: unknown): value is HealthCheck`
11. The compiler emits imports exactly as written, so a type-only import must be marked to be erased. Otherwise Node would try to import `Incident` at runtime, where it doesn't exist.
12. The variable compiles: structural typing only requires the properties the type asks for, and extras are fine. The literal fails with an excess property error (`'region' does not exist in type 'HealthCheck'`), because a fresh literal with an unknown property is probably a typo.

</details>
