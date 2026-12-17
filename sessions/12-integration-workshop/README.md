# Session 12 · Application integration workshop

Day 3 · 14:45–16:15 · [Study notes](NOTES.md) · the last session of the course

**Goal:** put the course together in one working tool. Turn command-line strings into typed commands, keep the domain in its own module so the CLI, an HTTP adapter and the tests all reuse it, and find bugs with the VS Code debugger instead of `console.log`.

## By the end you can

- Build a **typed CLI**: `node:util` `parseArgs` with typed options, a discriminated union of parsed commands, an exhaustive dispatch, and exit codes as a type (`0 | 1 | 2`)
- Draw and keep **module boundaries**: a domain module (types, validation, service) with no I/O, reused through its public API by adapters (CLI, JSON-file store, HTTP, tests)
- **Debug TypeScript in VS Code**: a `launch.json` that runs a `.ts` file with tsx, breakpoints, conditional breakpoints, stepping into a function, the debug console, and reading a narrowed union next to its runtime value
- Read a **stack trace** from emitted JavaScript, and use `node --enable-source-maps` to get TypeScript line numbers back

## The case study

You're on call for `checkout-api`, `inventory-api` and `payments-api` (SLO 99.9% availability, p95 under 300 ms). The course ends with the tool you've been building all along: **`opsctl`**, a CLI that creates, lists and updates incidents in a JSON file.

## 1 · Code along with the trainer

The `walkthrough/` files are starters. `STEP` comments tell you what to do. `TRY` lines are experiments: uncomment one, see what happens, then comment it out again.

| Step | File                                                           | Run it                            | Topic                                                                         |
| ---- | -------------------------------------------------------------- | --------------------------------- | ----------------------------------------------------------------------------- |
| 1    | [01-typed-cli.ts](walkthrough/01-typed-cli.ts)                 | `npm run lab -- 12 walk 1 status` | `parseArgs` with typed options, a `Command` union, exit codes                 |
| 2    | [02-module-boundaries.ts](walkthrough/02-module-boundaries.ts) | `npm run lab -- 12 walk 2`        | The lab's domain module reused through its public API; one port, two adapters |
| 3    | [03-debugging.ts](walkthrough/03-debugging.ts)                 | `npm run lab -- 12 walk 3`        | Stack traces, breakpoints, conditional breakpoints, source maps               |

Arguments after the step number go to the program: `npm run lab -- 12 walk 1 budget --target 99.9`. See the exit code straight after with `echo $?` (PowerShell: `$LASTEXITCODE`).

For step 3 you need the debug configurations in [`.vscode/launch.json`](../../.vscode/launch.json) at the repo root. Open **Run and Debug** (Ctrl+Shift+D, Cmd+Shift+D on Mac) and pick **Debug current TS file (tsx)**.

After each step, run `npm run typecheck`. No output means no errors. If you fall behind, the finished code for every step is in [NOTES.md](NOTES.md).

## 2 · Mini challenge: typed create/list/update incident operations (pairs, about 35 minutes)

Build `opsctl incident create|list|update`. Most of the program is finished, so you can concentrate on the typed parts. One person drives, one navigates; swap after task 1.

```
src/
├── domain/                     the domain module: no I/O, no process, no console
│   ├── types.ts                Incident, CreateIncident, UpdateIncident, IncidentFilter, Result, WorkflowError   (finished)
│   ├── ports.ts                Clock, Repository<T>, IncidentRepository                                         (finished)
│   ├── validation.ts           Zod: validateCreate, validateUpdate, validateFilter                              (finished)
│   ├── incident-service.ts     IncidentService: create, list, update                                            TASK 2
│   └── index.ts                the public API of the domain                                                     (finished)
├── adapters/
│   ├── json-file-repository.ts JsonFileIncidentRepository (the store), resolveStorePath                         (finished)
│   ├── memory-repository.ts    InMemoryIncidentRepository (tests, code-along 2)                                 (finished)
│   └── clock.ts                systemClock, fixedClock, clockFromEnv (OPSCTL_NOW)                               (finished)
├── cli/
│   ├── commands.ts             the Command union, Invocation, ExitCode, CommandOutput                           (finished)
│   ├── parse.ts                argv → Invocation                                                                TASK 1
│   ├── run.ts                  Command → CommandOutput                                                          TASK 3
│   ├── format.ts               USAGE, formatIncident, describeError, toJson                                     (finished)
│   └── main.ts                 the composition root: parse → wire adapters → run                                (finished)
├── opsctl.ts                   the entry point: prints the output, sets the exit code                           (finished)
├── http.ts                     the same domain behind a tiny read-only HTTP API                                 (finished)
└── demo.ts                     a scripted opsctl session: npm run lab -- 12 demo                                (finished)
```

**How opsctl behaves when you're done:**

| You run                                                                                              | stdout                                                                                  | stderr                                                                                                     | Exit code |
| ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | --------- |
| `opsctl incident create --service checkout-api --title 'Checkout 5xx above SLO' --severity critical` | `created INC-1001  open          critical  checkout-api   Checkout 5xx above SLO`       |                                                                                                            | 0         |
| `opsctl incident list --status open --service payments-api`                                          | one `formatIncident` line per match, or `no incidents`                                  |                                                                                                            | 0         |
| `opsctl incident update INC-1001 --status acknowledged --assignee sam`                               | `updated INC-1001  acknowledged  critical  checkout-api   Checkout 5xx above SLO  @sam` |                                                                                                            | 0         |
| any of the above with `--json`                                                                       | the incident (or the array) as pretty-printed JSON                                      |                                                                                                            | 0         |
| `opsctl incident update INC-9999 --status resolved`                                                  |                                                                                         | `opsctl: no incident with id "INC-9999"`                                                                   | **1**     |
| `opsctl incident update INC-1001 --status open` (after acknowledging it)                             |                                                                                         | `opsctl: INC-1001 is acknowledged; status only moves forward …`                                            | **1**     |
| `opsctl incident create --service checkout-api --title x --severity huge`                            |                                                                                         | `opsctl: severity: expected one of critical, major, minor (got "huge")` and `Run "opsctl help" for usage.` | **2**     |

Exit codes: **0** success · **1** the operation failed · **2** usage error (the arguments are wrong).

### Task 1 · Parse argv into a typed command (`src/cli/parse.ts`)

`readArgs` (finished) calls `parseArgs`. `parseCommandLine` already handles `help`, the `incident` noun, extra arguments and the **create** case (TODO 1a), as a model. Write the other two cases:

- **TODO 1b · list.** Like create, but validate the flags with `validateFilter(fields)`. A positional argument after `list` is a usage error: `incident list INC-1001` → `unexpected argument "INC-1001"`. Valid result: `{ kind: 'list', filter }`.
- **TODO 1c · update.** The id is the third positional argument and is required. Without it, return an error that starts with `update needs an incident id`. Then `validateUpdate(fields)` checks the changes (it also reports `nothing to change` when no field is given). Valid result: `{ kind: 'update', id, changes }`.

Import `validateFilter` and `validateUpdate` from `../domain/index.js` (quick fix: Ctrl+. or Cmd+.). When a validator fails, return its messages joined with `; `; the `invalid()` helper does exactly that.

### Task 2 · The operations (`src/domain/incident-service.ts`)

The service gets its repository and clock through the constructor and knows them only by their interfaces. Replace the three stubs:

- **TODO 2a · create.** Build the full `Incident`: `id` from `nextIncidentId(<incidents already stored>)`, `status: 'open'`, `openedAt` and `updatedAt` from the clock (`toISOString()`), `severity` defaulting to `'major'`, `tags` defaulting to `[]`. Save it and return it. The first incident in an empty store is `INC-1001`.
- **TODO 2b · list.** Return the stored incidents that match **every** filter field that is set; an undefined field means "any". Keep the repository's order.
- **TODO 2c · update.** Unknown id → `{ ok: false, error: { kind: 'not-found', id } }`. A `status` change that `canTransition(from, to)` refuses → `{ ok: false, error: { kind: 'invalid-transition', id, from, to } }`. Otherwise apply the changes, set `updatedAt` to now, save and return `{ ok: true, value: updated }`. Save nothing when there's an error.

### Task 3 · Run a command (`src/cli/run.ts`)

`runCommand` returns a `CommandOutput` (`exitCode`, `stdout` lines, `stderr` lines) instead of printing, so it's easy to test. The `help` case is finished. Write the other three, using `formatIncident`, `describeError` and `toJson` from `format.ts`:

- **TODO 3a · create.** Text: one line, `created <formatIncident(incident)>`. With `json`: one string, `toJson(incident)`.
- **TODO 3b · list.** Text: one `formatIncident` line per incident, or the single line `no incidents`. With `json`: `toJson(incidents)`, even when the array is empty.
- **TODO 3c · update.** Success: `updated <formatIncident(…)>` (or JSON). A `WorkflowError`: `failure(describeError(error))`, which gives exit code 1 and `opsctl: …` on stderr.

### Try it by hand

From the repo root (one terminal):

```sh
alias opsctl='npx tsx sessions/12-integration-workshop/src/opsctl.ts'
export OPSCTL_STORE=/tmp/opsctl-lab.json OPSCTL_NOW=2026-12-17T15:00:00.000Z
opsctl incident create --service checkout-api --title 'Checkout 5xx above SLO' --severity critical
opsctl incident list --json
opsctl incident update INC-1001 --status acknowledged --assignee sam
opsctl incident update INC-9999 --status resolved; echo "exit $?"
```

PowerShell:

```powershell
function opsctl { npx tsx sessions/12-integration-workshop/src/opsctl.ts @args }
$env:OPSCTL_STORE = "$env:TEMP\opsctl-lab.json"; $env:OPSCTL_NOW = '2026-12-17T15:00:00.000Z'
opsctl incident create --service checkout-api --title 'Checkout 5xx above SLO' --severity critical
opsctl incident update INC-9999 --status resolved; $LASTEXITCODE
```

Delete the store file to start again. `npm run lab -- 12 demo` runs a whole scripted session against a fresh temporary store. To debug opsctl, pick **Debug opsctl (tsx)** in Run and Debug (it lists the sample store in `fixtures/incidents.json`; edit `args` in `launch.json` for other commands).

## 3 · Run and check

```sh
npm run lab -- 12 test       # acceptance checks for this session (from the repo root)
npm run typecheck            # whole-repo type check
npm run lint                 # lint
```

The tests call `parseCommandLine`, `IncidentService` and `runCommand` directly (with an in-memory repository and a fixed clock), then run the real `opsctl.ts` in a child process against a temporary store file. One test checks the module boundary: nothing in `src/domain/` may import `node:*`, an adapter or the CLI.

**You're done when:**

- `npm run lab -- 12 test` shows 15 passed
- `npm run typecheck` prints nothing
- your pair can show its demo item in two minutes (the trainer assigns them at the start)

## Stuck?

- `TS2345: Argument of type 'Promise<readonly Incident[]>' is not assignable …`? Something async is being used without `await`. Which call returns a `Promise`?
- `TS2322: Type '{ service?: string | undefined; … }' is not assignable to type 'Partial<Pick<Incident, "status" | "service">>'`? Raw flags are strings. Which function turns them into an `IncidentFilter`?
- `TS2322: Type 'string | undefined' is not assignable to type 'string'` on the update id? `parseArgs` can't know the id is there. What must you check first?
- `TS2322: Type 'Severity | undefined' is not assignable to type 'Severity'` in create? `CreateIncident` makes severity optional; `Incident` doesn't. What's the default?
- The update test says `updatedAt` is wrong? The spread copies the old timestamp. What has to come after it?
- "nothing is saved" fails? Check the order: errors first, `save` last.
- The end-to-end tests fail but the unit tests pass? Run the failing command by hand (see "Try it by hand") and read stderr.
- Everything is green except the module boundary test? Something in `src/domain/` imports from `node:`, `../adapters` or `../cli`. The domain gets those capabilities through its ports.

## Extra practice

1. **`opsctl incident show <id>`.** Add `{ kind: 'show'; id: string }` to `Command` in `commands.ts`. Let the compiler guide you: which file stops compiling first, and why? Then parse it and run it (exit 1 for an unknown id).
2. **Tags.** Add a `tag` option with `multiple: true` to `readArgs`. Hover `values.tag`: what type is it? Pass the tags through to `create` (the validator's create schema needs a `tags` field too).
3. **The HTTP adapter.** Run `npx tsx sessions/12-integration-workshop/src/http.ts` and `curl "http://localhost:8080/incidents?status=open"`, then `?status=closed`. Which code does it share with opsctl? Add `GET /incidents/<id>`.
4. **Debug your own code.** Set a breakpoint in your `IncidentService.update`, edit `args` in the **Debug opsctl (tsx)** configuration to run an update against a copy of the fixture, and inspect `result` before and after the `if (!result.ok)` check in `run.ts`.
