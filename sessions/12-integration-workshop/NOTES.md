# Session 12 study notes · Application integration workshop

[Session lab](README.md)

These notes follow the code-along in order. Each section has the idea, then the finished code from the walkthrough so you can catch up or revise. Outputs are from macOS; they're the same on Linux and Windows unless noted.

---

## 1. A CLI is an adapter: strings in, types inside

Everything a command line gives you is a **string**: `process.argv` is `string[]`, and `--target 99.9` arrives as `'99.9'`. A typed CLI does all its string handling in one place, at the edge, and turns the strings into one value of a precise type. Everything after that point works with types, never with raw strings.

```
argv: string[]  ──parseArgs──▶  { values, positionals }  ──parse──▶  Command (a union)  ──run──▶  output + exit code
   strings                       strings and booleans                 typed: ServiceName,          0 | 1 | 2
                                                                      number, literal kinds
```

| Stage                   | Type                                                                        | Who checks it                                                                       |
| ----------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `process.argv.slice(2)` | `string[]`                                                                  | Nobody: anything can be typed at a prompt                                           |
| `parseArgs(...)`        | `{ values: { service?: string; json: boolean; … }, positionals: string[] }` | Node checks the option **names**, and whether a string option got a value           |
| your parser             | `Command`, a discriminated union                                            | Your code checks the **values** (is `search-api` a service? is `120` a percentage?) |
| `run(command)`          | `ExitCode` (`0 \| 1 \| 2`)                                                  | The compiler: every `kind` handled, every path returns an allowed exit code         |

## 2. Typed options with `parseArgs` (code-along 1, step 1.1)

`parseArgs` from `node:util` is built into Node. Its type definitions are generic: the type of `values` is **inferred from the options object you pass in**. Write the options inline, and hover `values`:

```ts
const { values, positionals } = parseArgs({
  args: argv,
  allowPositionals: true,
  options: {
    service: { type: 'string' },
    target: { type: 'string' },
    json: { type: 'boolean', default: false },
  },
});
```

```
(property) values: {
    service?: string | undefined;
    target?: string | undefined;
    json: boolean;
}
```

- A `string` option with no default is **optional**: the user may leave it out.
- `default: false` makes `json` always present, so its type is plain `boolean`. Remove the default and it becomes `json?: boolean | undefined` (TRY 1.1).
- There is no number type. `type: 'number'` is a compile error: `TS2322: Type '"number"' is not assignable to type 'ParseArgsOptionsType'`. Numbers are your job: `Number(values.target)`, then check the result.
- `parseArgs` **throws** on an unknown option or a missing value. The walkthrough catches that and returns data instead (`{ ok: false, error }`), so the rest of the program never sees an exception for a typo.

Run it before and after typing the options:

```
$ npm run lab -- 12 walk 1 status --service payments-api --json      (no options typed yet)
1.1 raw: {"ok":false,"error":"Unknown option '--service'. To specify a positional argument starting with a '-', place it at the end of the command after '--', as in '-- \"--service\""}

$ npm run lab -- 12 walk 1 status --service payments-api --json      (options typed)
1.1 raw: {"ok":true,"values":{"service":"payments-api","json":true},"positionals":["status"]}

$ npm run lab -- 12 walk 1 budget --target 99.9
1.1 raw: {"ok":true,"values":{"target":"99.9","json":false},"positionals":["budget"]}
```

Notice `"target":"99.9"`: a string.

## 3. The parsed command is a discriminated union (step 1.2)

```ts
type Command =
  | { kind: 'status'; service: ServiceName | undefined; json: boolean }
  | { kind: 'budget'; target: number }
  | { kind: 'help' };

type Parsed = { ok: true; command: Command } | { ok: false; error: string };
```

The parser is the only function that looks at strings. Each branch either builds one member of the union or returns a usage error:

```ts
function parseCommand(argv: string[]): Parsed {
  const args = readArgs(argv);
  if (!args.ok) return args;
  const [name] = args.positionals;

  if (name === undefined || name === 'help') {
    return { ok: true, command: { kind: 'help' } };
  }
  if (name === 'status') {
    const service = args.values.service;
    if (service !== undefined && !isServiceName(service)) {
      return { ok: false, error: `unknown service "${service}"` };
    }
    return {
      ok: true,
      command: { kind: 'status', service, json: args.values.json },
    };
  }
  if (name === 'budget') {
    const target = Number(args.values.target);
    if (!(target > 0 && target < 100)) {
      return { ok: false, error: '--target must be a percentage, e.g. 99.9' };
    }
    return { ok: true, command: { kind: 'budget', target } };
  }
  return { ok: false, error: `unknown command "${name}"` };
}
```

- `if (!args.ok) return args;`: after the check, `args` is narrowed to `{ ok: false; error: string }`, which already fits `Parsed`.
- `isServiceName` is a **custom type predicate** (`value is ServiceName`, Session 04). After `if (service !== undefined && !isServiceName(service)) return …`, the compiler knows `service` is `ServiceName | undefined`, so it fits the `status` member.
- `!(target > 0 && target < 100)` also rejects `NaN` (every comparison with `NaN` is false), which is what `Number(undefined)` and `Number('abc')` give.

## 4. Exhaustive dispatch and exit codes (step 1.3)

Exit codes are part of a CLI's contract: scripts, cron and CI read them. Make them a type:

```ts
type ExitCode = 0 | 1 | 2; // 0 ok · 1 something is down · 2 usage error

function run(command: Command): ExitCode {
  switch (command.kind) {
    case 'status': {
      const selected = checks.filter(
        (check) =>
          command.service === undefined || check.service === command.service,
      );
      if (command.json) {
        console.log(JSON.stringify(selected));
      } else {
        for (const check of selected) {
          console.log(
            '1.3',
            check.service.padEnd(14),
            String(check.status),
            `${check.latencyMs} ms`.padStart(6),
            verdict(check),
          );
        }
      }
      return selected.some((check) => check.status >= 500) ? 1 : 0;
    }
    case 'budget': {
      const minutes = (1 - command.target / 100) * 30 * 24 * 60;
      console.log(
        `1.3 error budget at ${command.target}%: ${minutes.toFixed(1)} minutes per 30 days`,
      );
      return 0;
    }
    case 'help':
      console.log(
        '1.3 usage: status [--service <name>] [--json] | budget --target <percent> | help',
      );
      return 0;
    default: {
      const unreachable: never = command;
      return unreachable;
    }
  }
}

function main(argv: string[]): ExitCode {
  const parsed = parseCommand(argv);
  if (!parsed.ok) {
    console.error('1.3 usage error:', parsed.error);
    return 2;
  }
  return run(parsed.command);
}

process.exitCode = main(process.argv.slice(2));
```

- `process.exitCode = …` instead of `process.exit(…)`: Node finishes writing output first, then exits with that code.
- `return 3` anywhere in `run` would be a compile error: `3` isn't an `ExitCode`.
- Add a member to `Command` without handling it (TRY 1.4) and the `never` line stops compiling: `TS2322: Type '{ kind: "silence"; service: ServiceName; }' is not assignable to type 'never'.`

Output:

```
$ npm run lab -- 12 walk 1 status
1.3 checkout-api   200 123 ms OK
1.3 inventory-api  200 412 ms SLOW
1.3 payments-api   503  87 ms DOWN
$ echo $?
1

$ npm run lab -- 12 walk 1 status --service payments-api --json
[{"service":"payments-api","status":503,"latencyMs":87}]

$ npm run lab -- 12 walk 1 budget --target 99.9
1.3 error budget at 99.9%: 43.2 minutes per 30 days

$ npm run lab -- 12 walk 1 budget --target 120
1.3 usage error: --target must be a percentage, e.g. 99.9
$ echo $?
2

$ npm run lab -- 12 walk 1 status --service search-api
1.3 usage error: unknown service "search-api"
```

PowerShell: read the exit code with `$LASTEXITCODE` instead of `echo $?`.

## 5. Module boundaries (code-along 2)

A program that will grow needs clear lines between its parts. The lab's `src/` follows one rule: **the domain is in the middle and knows nothing about the outside world; adapters at the edge connect it to files, terminals, HTTP and tests.**

```
              ┌──────────────────────── adapters (the edge) ─────────────────────────┐
  terminal ──▶│ cli/ (parse, run, main)        http.ts        lab.test.ts, walk 2    │
              │            │                       │                  │              │
              │            ▼                       ▼                  ▼              │
              │        ┌──────────────── domain/ (index.ts = public API) ─────────┐  │
              │        │ types.ts   validation.ts   incident-service.ts   ports.ts │  │
              │        └───────────────────────────────▲──────────────────────────┘  │
              │                                        │ implements                  │
              │        adapters/: JsonFileIncidentRepository, InMemoryIncidentRepository, clocks
              └───────────────────────────────────────────────────────────────────────┘
```

| Part                 | Contains                                                                                               | May import                                   | Must not import                                                   |
| -------------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------- | ----------------------------------------------------------------- |
| `domain/`            | Types, validation rules, the `IncidentService` workflow, the **ports** (`Clock`, `IncidentRepository`) | Other domain files, a pure library (Zod)     | `node:*`, `process`, `console`, anything in `adapters/` or `cli/` |
| `adapters/`          | Classes that implement the ports with real technology: a JSON file, a `Map`, the system clock          | The domain (usually `import type`), `node:*` | `cli/`                                                            |
| `cli/` and `http.ts` | Translation between the outside world and the domain: argv/HTTP in, output/exit codes out              | Domain and adapters                          | Each other                                                        |
| `cli/main.ts`        | The **composition root**: the one place that picks concrete adapters and passes them to the service    | Everything                                   |                                                                   |

Why it pays off:

- **Reuse.** The same `IncidentService` and validator run behind the CLI, the HTTP adapter, the tests and code-along 2.
- **Testing.** Tests use `InMemoryIncidentRepository` and `fixedClock`: no files, no wall-clock time.
- **Change.** Swap the JSON file for a database by writing one new adapter; the domain doesn't change.

**How TypeScript enforces the lines:**

- **The public API is `domain/index.ts`.** It re-exports what other modules may use (`export { … }`, and `export type { … }` for types, because of `verbatimModuleSyntax`). Anything it doesn't export can't be imported from it: `TS2305: Module '"../src/domain/index.js"' has no exported member 'describeIssue'.` (TRY 2.4)
- **Ports are interfaces, so adapters must keep the whole contract.** A half-finished adapter doesn't compile: `TS2739: Type '{ list: () => Promise<never[]>; }' is missing the following properties from type 'Repository<Incident>': findById, save` (TRY 2.5)
- **`import type` is erased.** An adapter that only imports domain _types_ has no runtime dependency on the domain file at all.
- TypeScript doesn't stop `domain/` from importing `node:fs`. The lab's test does: it reads every file in `src/domain/` and fails on an import from `node:`, `adapters` or `cli`. (Tools such as ESLint's import rules or dependency-cruiser do the same in real projects.)

### Walkthrough step 2 code

```ts
import { rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import {
  validateCreate,
  type Incident,
  type IncidentRepository,
} from '../src/domain/index.js';
import { fixedClock } from '../src/adapters/clock.js';
import { JsonFileIncidentRepository } from '../src/adapters/json-file-repository.js';
import { InMemoryIncidentRepository } from '../src/adapters/memory-repository.js';

const file = path.join(os.tmpdir(), 'opsctl-walk-2.json');
await rm(file, { force: true });

const good = validateCreate({
  service: 'checkout-api',
  title: 'Checkout 5xx above SLO',
  severity: 'critical',
});
const bad = validateCreate({
  service: 'search-api',
  title: '',
  status: 'open',
});
console.log('2.2 good:', good.ok ? good.value : good.error);
console.log('2.2 bad: ', bad.ok ? bad.value : bad.error);

const clock = fixedClock('2026-12-17T15:00:00.000Z');
const incident: Incident = {
  id: 'INC-1001',
  service: 'checkout-api',
  title: 'Checkout 5xx above SLO',
  severity: 'critical',
  status: 'open',
  openedAt: clock.now().toISOString(),
  updatedAt: clock.now().toISOString(),
  tags: [],
};

const repositories: IncidentRepository[] = [
  new InMemoryIncidentRepository(),
  new JsonFileIncidentRepository(file),
];
for (const repository of repositories) {
  await repository.save(incident);
  const found = await repository.findById('INC-1001');
  const all = await repository.list();
  console.log(
    '2.3',
    repository.constructor.name.padEnd(27),
    found?.openedAt,
    `${all.length} stored`,
  );
}

await rm(file, { force: true });
```

Output:

```
2.2 good: {
  service: 'checkout-api',
  title: 'Checkout 5xx above SLO',
  severity: 'critical'
}
2.2 bad:  [
  'service: expected one of checkout-api, inventory-api, payments-api (got "search-api")',
  'title: must not be empty',
  'status: not allowed here'
]
2.3 InMemoryIncidentRepository  2026-12-17T15:00:00.000Z 1 stored
2.3 JsonFileIncidentRepository  2026-12-17T15:00:00.000Z 1 stored
```

The validator uses Zod's `strictObject`, so a field the command doesn't accept (`status` on create) is an error, not silently dropped.

## 6. Diagnostics and debugging (code-along 3)

### Read the stack trace first

The starter crashes on purpose:

```
$ npm run lab -- 12 walk 3
3 checkout-api   noise 8
3 inventory-api  noise 1
…/sessions/12-integration-workshop/walkthrough/03-debugging.ts:66
    throw new RangeError(`noise score for ${service} is ${score}`);
          ^

RangeError: noise score for payments-api is NaN
    at formatScore (…/sessions/12-integration-workshop/walkthrough/03-debugging.ts:66:11)
    at <anonymous> (…/sessions/12-integration-workshop/walkthrough/03-debugging.ts:77:15)
    at ModuleJob.run (node:internal/modules/esm/module_job:439:25)
    …
```

Read it top down: the message, then the frames, innermost first. The frames point at **`.ts` lines** because tsx produces source maps and turns them on. The stack trace tells you _where_ it crashed (`formatScore`), not _why_ the score is `NaN`. That needs the debugger.

### The debugger

VS Code's debugger for Node is built in. It needs a **launch configuration**: how to start the program. The repo's `.vscode/launch.json`:

```jsonc
{
  "version": "0.2.0",
  "configurations": [
    {
      // Debug whichever .ts file is open in the editor, e.g. a walkthrough step.
      "name": "Debug current TS file (tsx)",
      "type": "node",
      "request": "launch",
      "program": "${file}",
      "runtimeArgs": ["--import", "tsx"],
      "cwd": "${workspaceFolder}",
      "console": "integratedTerminal",
      "skipFiles": [
        "<node_internals>/**",
        "${workspaceFolder}/node_modules/**",
      ],
    },
    // … plus "Debug opsctl (tsx)" for the lab
  ],
}
```

| Field                                   | Meaning                                                                                                                       |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `"type": "node"`, `"request": "launch"` | Start a new Node process (rather than attach to a running one)                                                                |
| `"program": "${file}"`                  | The file open in the editor                                                                                                   |
| `"runtimeArgs": ["--import", "tsx"]`    | Run as `node --import tsx <file>`: tsx strips the types and hands VS Code the source maps, so breakpoints in `.ts` files bind |
| `"skipFiles"`                           | Step Into doesn't wander into Node internals or `node_modules`                                                                |
| `"console": "integratedTerminal"`       | Program output goes to the terminal; the Debug Console stays free for your expressions                                        |

| Action                                      | How                                                                                                                     | Use it for                                                                              |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Start                                       | Run and Debug view (Ctrl+Shift+D, Cmd+Shift+D on Mac), pick the configuration, **F5**                                   |                                                                                         |
| Breakpoint                                  | Click left of a line number (red dot), or F9                                                                            | Pause on that line                                                                      |
| Conditional breakpoint                      | Right-click the gutter → **Add Conditional Breakpoint…**, type an expression such as `event.service === 'payments-api'` | Pause only for the case you care about                                                  |
| Hit count                                   | Same menu, choose **Hit Count**, e.g. `3`                                                                               | Pause on the third time through                                                         |
| Logpoint                                    | Same menu, **Add Logpoint…**, e.g. `{event.service} {event.kind}`                                                       | A `console.log` without editing code                                                    |
| Continue / Step Over / Step Into / Step Out | **F5** / **F10** / **F11** / **Shift+F11**                                                                              | Move through the code                                                                   |
| Variables, Watch, Call Stack                | The panels in the Run and Debug view                                                                                    | See every value in scope, and how you got here                                          |
| Debug Console                               | Ctrl+Shift+Y (Cmd+Shift+Y)                                                                                              | Evaluate any expression in the paused scope: `event`, `SEVERITY_WEIGHT[event.severity]` |

**A narrowed union in the debugger.** Pause inside `weight`, in `case 'fired':`. Hover `event` in the editor: the **editor** shows the narrowed _type_:

```
(parameter) event: {
    kind: "fired";
    service: "checkout-api" | "inventory-api" | "payments-api";
    severity: "critical" | "major" | "minor";
}
```

The **Variables panel** shows the runtime _value_: `{ kind: 'fired', service: 'payments-api', severity: 'Critical' }`. In the Debug Console, `SEVERITY_WEIGHT[event.severity]` is `undefined`, and `0 + undefined` is `NaN`. The type said `Severity`; the value disagrees. Types are erased at runtime (Session 01), and the `as AlertEvent[]` cast at the boundary told the checker to trust data nobody had checked (Session 11).

### The fix: validate at the boundary (step 3.5)

```ts
// before
const events = JSON.parse(ALERTS_JSON) as AlertEvent[];
// after
const events = AlertEventList.parse(JSON.parse(ALERTS_JSON));
```

Now the program stops where the bad data enters, and the error names the record and the field:

```
ZodError: [
  {
    "code": "invalid_value",
    "values": [
      "critical",
      "major",
      "minor"
    ],
    "path": [
      3,
      "severity"
    ],
    "message": "Invalid option: expected one of \"critical\"|\"major\"|\"minor\""
  }
]
    at <anonymous> (…/walkthrough/03-debugging.ts:74:31)
```

Fix the data (`"Critical"` → `"critical"`, the alert at index 3), and the report runs:

```
3 checkout-api   noise 8
3 inventory-api  noise 1
3 payments-api   noise 8
```

### Stack traces from emitted JavaScript, and source maps

In production you run what `tsc` emitted, not the `.ts`. Compile the starter (with the bug still in it) with source maps, and run it with plain Node:

```sh
npx tsc sessions/12-integration-workshop/walkthrough/03-debugging.ts --outDir dist/debug --module nodenext --target es2022 --sourceMap
node dist/debug/03-debugging.js
```

```
RangeError: noise score for payments-api is NaN
    at formatScore (file:///…/dist/debug/03-debugging.js:55:15)
    at file:///…/dist/debug/03-debugging.js:65:17
```

Line 55 of a generated file isn't much help. Ask Node to apply the source map:

```sh
node --enable-source-maps dist/debug/03-debugging.js
```

```
RangeError: noise score for payments-api is NaN
    at formatScore (…/sessions/12-integration-workshop/walkthrough/03-debugging.ts:66:11)
    at <anonymous> (…/sessions/12-integration-workshop/walkthrough/03-debugging.ts:77:15)
```

Back to `.ts` line 66. The `.js.map` file next to the `.js` holds the line mapping (Session 01). In a real service, build with `"sourceMap": true` and start it with `node --enable-source-maps dist/main.js` (or set `NODE_OPTIONS=--enable-source-maps`).

### Walkthrough step 3 code (finished)

```ts
const SERVICES = ['checkout-api', 'inventory-api', 'payments-api'] as const;
type ServiceName = (typeof SERVICES)[number];

const AlertEvent = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('fired'),
    service: z.enum(SERVICES),
    severity: z.enum(['critical', 'major', 'minor']),
  }),
  z.object({
    kind: z.literal('resolved'),
    service: z.enum(SERVICES),
    durationMin: z.number(),
  }),
]);
type AlertEvent = z.infer<typeof AlertEvent>;
export const AlertEventList = z.array(AlertEvent);

const SEVERITY_WEIGHT = { critical: 5, major: 3, minor: 1 };

function weight(event: AlertEvent): number {
  switch (event.kind) {
    case 'fired':
      return SEVERITY_WEIGHT[event.severity];
    case 'resolved':
      return event.durationMin > 30 ? 2 : 0; // a long outage counts as noise too
  }
}

function noiseScores(
  events: readonly AlertEvent[],
): Record<ServiceName, number> {
  const scores = { 'checkout-api': 0, 'inventory-api': 0, 'payments-api': 0 };
  for (const event of events) {
    scores[event.service] += weight(event);
  }
  return scores;
}

function formatScore(service: ServiceName, score: number): string {
  if (!Number.isFinite(score)) {
    throw new RangeError(`noise score for ${service} is ${score}`);
  }
  return `3 ${service.padEnd(14)} noise ${score}`;
}

const events = AlertEventList.parse(JSON.parse(ALERTS_JSON));
const scores = noiseScores(events);
for (const service of SERVICES) {
  console.log(formatScore(service, scores[service]));
}
```

## 7. How opsctl fits together (the mini challenge)

```
opsctl.ts ──▶ cli/main.ts ──▶ cli/parse.ts ─── uses ──▶ domain/validation.ts
 (process)    (composition       argv → Invocation
              root)          ──▶ adapters/json-file-repository.ts + adapters/clock.ts
                             ──▶ domain/incident-service.ts (create, list, update)
                             ──▶ cli/run.ts: Command → CommandOutput { exitCode, stdout, stderr }
opsctl.ts prints stdout and stderr, then sets process.exitCode
```

- **`Invocation = { command: Command; options: { json; store } }`.** Global options travel next to the command, not inside it.
- **`runCommand` returns a `CommandOutput`** instead of printing. Only `opsctl.ts` touches `console` and `process`, so `main()` and `runCommand()` can be tested and reused (the demo calls `main()` directly).
- **Two kinds of failure, two exit codes.** A usage error (2) means "you called me wrong; read the help". An operation failure (1) means "I understood you, and it didn't work": unknown id, a status that would go backwards, a damaged store file.
- **Typed errors, not exceptions, for expected failures.** `IncidentService.update` returns `Result<Incident, WorkflowError>`; `describeError` turns each `kind` into a message with an exhaustive `switch`. Exceptions are left for real bugs, which then show their stack trace.
- **Configuration order:** `--store` beats `OPSCTL_STORE`, which beats the default (the `opsctl-incidents.json` file in your temp folder). `OPSCTL_NOW` pins the clock, which is how the tests get fixed timestamps.

## 8. The course in one page

| Day                 | Sessions                                                                                      | What you can do now                                                                                                                                      |
| ------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 · Foundations     | 01 setup · 02 compiler and basic types · 03 functions and contracts · 04 unions and narrowing | Set up and configure a strict project; describe data with types, interfaces and unions; let the compiler find missing cases                              |
| 2 · Building blocks | 05 modules and interop · 06 foundations workshop · 07 generics · 08 type transformations      | Use and type packages; write reusable generic code; derive DTOs from one source of truth                                                                 |
| 3 · Applications    | 09 classes and architecture · 10 async and HTTP · 11 runtime validation · 12 integration      | Structure a program into a domain and adapters, call APIs with typed results, validate everything that comes from outside, ship a typed CLI and debug it |

**The five ideas that hold it together:**

1. **Types are checked before the program runs, and erased when it runs.** Run with `tsx`, check with `tsc`.
2. **Make wrong states unrepresentable:** literal unions, discriminated unions, `readonly`, exhaustive `switch` with `never`.
3. **One source of truth:** derive types (`Pick`, `Partial`, `z.infer`) instead of repeating them.
4. **Validate at the boundary:** anything from outside is `unknown` until a schema or guard has checked it.
5. **Depend on interfaces, wire at the edge:** a domain with ports, adapters that implement them, one composition root.

**Next steps:**

- Turn the piece of toil you brought on day 1 into a small typed CLI. Copy `opsctl`'s shape: `parse → Command union → run → CommandOutput`.
- In a real repo, add `tsc --noEmit` to CI and turn on `strict`; fix the errors file by file.
- Validate one external input you currently trust (an env var, a config file, an API response) with Zod.
- Keep the references close: the TypeScript Handbook (typescriptlang.org/docs), the Zod documentation (zod.dev), the Node.js `util.parseArgs` docs, and VS Code's "Node.js debugging" guide.

---

## Recall questions

1. What type does `parseArgs` give an option declared as `{ type: 'string' }`? And `{ type: 'boolean', default: false }`?
2. Why does a typed CLI turn argv into a discriminated union before doing anything else?
3. What makes the `default` branch with `const unreachable: never = command` useful?
4. Which exit code does opsctl use for an unknown incident id, and which for `--severity huge`? Why are they different?
5. Name two things `src/domain/` must not import, and say how the domain gets those capabilities anyway.
6. What does `domain/index.ts` give you that importing straight from `domain/validation.ts` doesn't?
7. In the debugger, the editor says `event.severity` is `"critical" | "major" | "minor"` but the Variables panel shows `'Critical'`. How can both be true?
8. When does a conditional breakpoint save you time over a normal one?
9. A production stack trace points at `dist/main.js:412`. What do you need to see the `.ts` line instead?

<details><summary>Answers</summary>

1. `string | undefined` (written `service?: string | undefined`), because the user may leave it out. With `default: false`, plain `boolean`.
2. So that string handling and its errors live in one place. After parsing, every function works with checked, precise types, and the compiler can check that every command is handled.
3. If someone adds a new `Command` member and forgets to handle it, that line stops compiling (`TS2322 … not assignable to type 'never'`).
4. 1 for the unknown id (the arguments were fine; the operation failed), 2 for `--severity huge` (a usage error). Scripts can react differently: retry or alert on 1, fix the call on 2.
5. Any two of: `node:*` modules, `process`, `console`, the adapters, the CLI. It gets them through ports (interfaces such as `IncidentRepository` and `Clock`) that adapters implement and the composition root passes in.
6. A public API: one place that lists what other modules may use. Internals (such as `describeIssue`) stay private, so they can change without breaking anyone.
7. The editor shows the _type_ the compiler believes; the Variables panel shows the _value_ at runtime. Types are erased, and an `as` cast let unchecked data in, so they can disagree.
8. When the line runs many times and only one case is interesting, for example only for `payments-api`, or only when a value is `NaN`.
9. Build with source maps (`"sourceMap": true`, so a `.js.map` sits next to the `.js`) and run Node with `--enable-source-maps`.

</details>
