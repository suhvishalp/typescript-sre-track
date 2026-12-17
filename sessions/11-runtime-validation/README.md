# Session 11 · Runtime validation and defensive design

Day 3 · 13:00–14:30 · [Study notes](NOTES.md)

**Goal:** stop trusting data just because it has a type. Types are erased before your code runs, so JSON from a file, an env var or an HTTP body is only as good as the checks you run on it. Today you check it twice: once by hand with type predicates, once with a schema library (Zod), and you turn every problem into a message a human can act on.

## By the end you can

- Explain why `JSON.parse(text) as Config` and a typed `fetch` response compile but prove nothing, and show where the program crashes instead
- Use `unknown` (not `any`) at every boundary, and say why `any` silently switches checking off
- Validate untrusted JSON with hand-written type predicates that collect every error with its path
- Validate the same data with Zod: `z.object`, `z.enum`, `z.literal`, `z.iso.datetime()`, `.default()`, `.transform()`, `safeParse`, and derive the type with `z.infer` so the check and the type can't drift apart
- Turn validation issues into actionable messages like `alerts[2].labels.severity: Invalid option: expected one of "critical"|"warning"`
- Propagate errors on purpose: return a `Result` where failure is expected, throw one well-named error at the edge with the original kept as `cause`, and never swallow an error

## The case study

You are on call for `checkout-api`, `inventory-api` and `payments-api` (SLO 99.9%, p95 under 300 ms). Alertmanager posts webhooks to your toolkit when an alert fires. Today you build the `POST /alerts` handler: it validates the payload, turns firing alerts into incident drafts, and tells the sender exactly what was wrong when the payload is malformed. You also validate the team's on-call config file by hand.

## 1 · Code along with the trainer

The `walkthrough/` files are starters. `STEP` comments tell you what to do; `TODO` lines show the code to type. `TRY` lines are experiments: uncomment one, see what happens, then comment it out again.

| Step | File                                       | Run it                     | Topic                                                            |
| ---- | ------------------------------------------ | -------------------------- | ---------------------------------------------------------------- |
| 1    | [01-the-lie.ts](walkthrough/01-the-lie.ts) | `npm run lab -- 11 walk 1` | `as` and `JSON.parse` lie; `any` spreads; `unknown` is honest    |
| 2    | [02-guards.ts](walkthrough/02-guards.ts)   | `npm run lab -- 11 walk 2` | Hand-written validation: type predicates, paths, `Result`        |
| 3    | [03-zod.ts](walkthrough/03-zod.ts)         | `npm run lab -- 11 walk 3` | Zod: schema, `z.infer`, `safeParse`, issue paths, `.transform`   |
| 4    | [04-errors.ts](walkthrough/04-errors.ts)   | `npm run lab -- 11 walk 4` | Error propagation: an error class, `cause`, `unknown` in `catch` |

Step 1 ends with a crash on purpose (`TypeError: config.endpoints is not iterable`). After each step, run `npm run typecheck`: no output means no errors. If you fall behind, the finished code for every step is in [NOTES.md](NOTES.md).

## 2 · Lab 10: reject malformed payloads and return actionable errors (pairs, about 25 minutes)

You work in [src/](src/). `types.ts` is finished (`ServiceName`, `Severity`, `SERVICES`, `Result<T, E>`). [fixtures/](fixtures/) holds a real-looking Alertmanager webhook, a malformed one, and two on-call configs. One person drives, one navigates; swap at task 2.

An Alertmanager webhook looks like this (trimmed; the fixture has more keys, which your schema should simply drop):

```json
{
  "version": "4",
  "status": "firing",
  "alerts": [
    {
      "status": "firing",
      "labels": {
        "alertname": "HighErrorRate",
        "service": "checkout-api",
        "severity": "critical"
      },
      "annotations": { "summary": "5xx rate above 2% for 5 minutes" },
      "startsAt": "2026-12-17T13:02:00.000Z"
    }
  ]
}
```

### Task 1 · Validate the webhook with Zod (`src/webhook.ts`)

1. **Tighten the schema** (TODO 1a–1d). Every field currently accepts any string. Make it check:
   - alert `status`: `'firing'` or `'resolved'`
   - `labels.alertname`: a non-empty string; `labels.service`: one of the three services; `labels.severity`: `'critical'` or `'warning'`
   - `startsAt`: an ISO 8601 date-time; `endsAt`: the same, still optional
   - top level: `version` exactly `'4'`, `status` `'firing'` or `'resolved'`, `alerts` at least one item
   - `annotations` is already done: it's optional in the payload and defaults to `{}`.

   Hover over `Webhook` before and after: it's derived from the schema, so it tightens too.

2. **`formatPath`** (TODO 1e): `['alerts', 2, 'labels', 'severity']` → `'alerts[2].labels.severity'`, `['version']` → `'version'`, `[]` → `'(root)'`.
3. **`parseWebhook`** (TODO 1f): the starter returns `body as Webhook`, which is the lie from code-along 1. Use `WebhookSchema.safeParse(body)`. On failure return `{ ok: false, error }` with one message per issue, `` `${formatPath(issue.path)}: ${issue.message}` ``.

Expected for [fixtures/webhook-malformed.json](fixtures/webhook-malformed.json):

```
version: Invalid input: expected "4"
alerts[0].labels.alertname: Invalid input: expected string, received undefined
alerts[1].labels.service: Invalid option: expected one of "checkout-api"|"inventory-api"|"payments-api"
alerts[2].labels.severity: Invalid option: expected one of "critical"|"warning"
alerts[2].startsAt: Invalid ISO datetime
```

### Task 2 · Handle `POST /alerts` (`src/webhook.ts`)

1. **`toIncidentDraft(alert)`** (TODO 2a): `service` from the labels; `title` is `'HighErrorRate: 5xx rate above 2% for 5 minutes'` when there's a summary, just `'LatencyP95High'` when there isn't; `severity` maps `critical` → `'critical'` and `warning` → `'major'`; `openedAt` is `startsAt`; `tags` is `['alertname:HighErrorRate']`.
2. **`handleWebhook(body: unknown)`** (TODO 2b): invalid → `{ status: 400, body: { errors } }`. Valid → `{ status: 202, body: { accepted, ignored, drafts } }`, with drafts from the `'firing'` alerts only; `'resolved'` alerts count as ignored.

For [fixtures/webhook-firing.json](fixtures/webhook-firing.json) you get `202` with `accepted: 2, ignored: 1` and two drafts. Run `npm run lab -- 11 demo` to see both fixtures go through.

### Task 3 · Validate the on-call config by hand (`src/config.ts`)

No Zod here. `parseOnCallConfig(input: unknown)` already rejects non-objects and checks `team`. Copy that pattern:

1. **TODO 3a:** `escalationMinutes` must be a positive whole number, else `'escalationMinutes: expected a positive integer'`.
2. **TODO 3b:** `services` must be a non-empty array, else `'services: expected a non-empty array'`. Each item must be a service name, else `'services[1]: expected one of checkout-api | inventory-api | payments-api'` (with the right index).
3. **TODO 3c:** return every error at once; build the config only from checked values.

Expected for [fixtures/oncall-broken.json](fixtures/oncall-broken.json):

```
team: expected a non-empty string
escalationMinutes: expected a positive integer
services[1]: expected one of checkout-api | inventory-api | payments-api
services[2]: expected one of checkout-api | inventory-api | payments-api
```

## 3 · Run and check

```sh
npm run lab -- 11 test       # acceptance checks for this session (from the repo root)
npm run lab -- 11 demo       # both webhooks and both configs through your code
npm run typecheck            # whole-repo type check
npm run lint                 # lint
```

The tests check exact messages for several malformed payloads, and they also type-check small snippets against your code: `severity` must be the literal union `'critical' | 'warning'` (not `string`), and a parse result must not be usable before you check `ok`.

**You're done when:**

- `npm run lab -- 11 test` shows 13 passed
- `npm run typecheck` prints nothing
- you can say, for each of your three tasks, what happens to a payload where `severity` is `"page"`

## Stuck?

- `Type 'string' is not assignable to type 'ServiceName'` inside `toIncidentDraft`? The schema still says `z.string()` for `service`. The compiler is telling you the check is too loose: fix the schema (task 1), not the draft.
- `Type 'Severity | undefined' is not assignable to type 'Severity'`? Your severity map is keyed by `string`. Once the schema uses `z.enum`, `Record<Alert['labels']['severity'], Severity>` has exactly two keys.
- The malformed-fixture test shows your messages in the right order but with different wording? Use Zod's `issue.message` unchanged; only the path is yours to format.
- `formatPath` gives `alerts.2.labels.severity`? Numbers in a path are array indexes; check `typeof key === 'number'`.
- `Type 'unknown' is not assignable to type 'string'` when you build the config? `errors.length > 0` doesn't narrow `team` or `minutes`. Narrow the values themselves in the same `if`.
- The real payload test fails on `Object.keys`? `z.object` drops unknown keys only if you return `result.data`, not the original `body`.

## Extra practice

1. **Friendlier messages.** Zod lets you replace a message per check: `z.enum(['critical', 'warning'], { error: 'expected critical or warning' })`. Try it on `severity`, run the tests, and watch the exact-message test fail. Which message is more useful to whoever runs Alertmanager? Change it back.
2. **`cause` at the edge.** In `src/config.ts`, write `loadOnCallConfig(text: string, source: string): OnCallConfig`. It throws a `ConfigError` (a class with a readonly `issues` list) with the message `` `${source}: not valid JSON` `` and the `SyntaxError` as `cause` when `JSON.parse` fails, and `` `${source}: invalid on-call config` `` with the issues when `parseOnCallConfig` fails. Code-along 4 has the pattern.
3. **Convert while you validate.** Add `durationSec` to the incident draft: for resolved alerts, the seconds between `startsAt` and `endsAt`. Would you compute it in the schema (`.transform`) or in `toIncidentDraft`? Why?
4. **Strict or not?** Change `WebhookSchema` to `z.strictObject`. Which tests fail, and why would that be a bad idea for a real Alertmanager integration?
