# Module 08 · Infrastructure and DevOps

Day 2 · 14:45–16:15 · [Study notes](NOTES.md)

**Goal:** describe infrastructure as typed data, generate Kubernetes manifests and Terraform JSON from it, and write a reconciler that plans changes, supports a dry run, and is safe to run twice.

## By the end you can

- Model per-environment config with a union of environments, `Record` and `Partial` overrides
- Generate Kubernetes and Terraform JSON from typed objects, and write it to a temp folder
- Diff desired state against actual state into a plan of create, update and delete
- Apply a plan against an injected API so that a second run changes nothing
- Explain a CI gate (`typecheck && lint && test && build`) and why it stops at the first failure
- Package a CLI as one JavaScript file with a shebang, and run it with `--enable-source-maps`

## 1 · Code along with the trainer

The `walkthrough/` files are starters. Each one has `STEP` comments that tell you what to type. Type the code with the trainer, save, and run the step. `TRY` lines are experiments: uncomment or change one, read the result, then put it back.

| Step | File                                                     | Run it                                     | Topic                                                          |
| ---- | -------------------------------------------------------- | ------------------------------------------ | -------------------------------------------------------------- |
| 1    | [01-typed-config.ts](walkthrough/01-typed-config.ts)     | `npm run lab -- 08 walk 1`                 | Environment union, `Record`, `Partial`, shallow spread, policy |
| 2    | [02-manifests-json.ts](walkthrough/02-manifests-json.ts) | `npm run lab -- 08 walk 2`                 | A ConfigMap object, `main.tf.json`, temp folders               |
| 3    | [03-reconcile.ts](walkthrough/03-reconcile.ts)           | `npm run lab -- 08 walk 3` (add `--apply`) | Diff, plan, dry run, apply, second run plans nothing           |
| 4    | [04-ci-gate.ts](walkthrough/04-ci-gate.ts)               | `npm run lab -- 08 walk 4`                 | A gate that stops at the first failure; a shebang CLI          |

After each step run `npm run typecheck`. It should print nothing (that means green). If you fall behind, the code for every step is in [NOTES.md](NOTES.md).

Nothing in this module needs a cluster, a cloud account, `kubectl` or `terraform`.

## 2 · Lab (pairs, about 25 minutes)

Work in `src/`. One person drives, one navigates; swap halfway. Given: `fleet.ts` (base specs and per-environment overrides), `fake-cloud.ts` (an in-memory cloud: create on an existing name is a 409, update or delete of a missing name is a 404), `format.ts` (prints a plan) and `demo.ts`.

1. **`validateSpec` and `toManifests` in `src/manifests.ts`.**
   - `validateSpec` returns **every** problem: name is a DNS label (`a-z`, `0-9`, `-`, max 63, no dash at either end); image has a tag that isn't `latest`; replicas is a whole number `>= 0`; port is 1–65535; `healthPath` starts with `/`; team is not blank
   - `toManifests` throws an `Error` naming every problem, otherwise returns `[Deployment, Service]`
   - selector labels: `{ 'app.kubernetes.io/name': name }`; all labels: the selector plus `'app.kubernetes.io/managed-by': 'opsctl'` and `team`
   - the Deployment's `matchLabels` and the Service's `selector` are the selector labels; metadata and pod template labels are all labels; every place gets its own copy
   - container: one port named `http`; `env` as `[{ name, value }]` sorted by name (`[]` if none); `requests` of cpu and memory, `limits` of memory only
   - `readinessProbe` (initial delay 5 s, period 5 s) and `livenessProbe` (15 s, 10 s), both `httpGet` on `healthPath` port `http`, `failureThreshold: 3`
   - Service: `ClusterIP`, port 80 to target port `http`
2. **`writeManifests(dir, manifests)`.** Create `dir` if needed, write each manifest to `<kind>-<name>.json` (kind in lower case) as `JSON.stringify(m, null, 2)` plus a newline, and return the paths in input order. Then run `npm run lab -- 08 demo --env prod --out /tmp/opsctl-prod` and open one file.
3. **`plan(desired, actual)` in `src/reconcile.ts`.**
   - in desired only → `create`; in both and different → `update` with `fields`, the sorted keys whose values differ (compare with `!==`; a key on one side only counts); in actual only → `delete`; in both and equal → `unchanged`
   - order: creates, then updates, then deletes, each sorted by name; `unchanged` sorted
   - a repeated name on either side throws an `Error` containing `duplicate`; never modify the inputs
4. **`apply(plan, api)`.** Run the changes in order, one at a time: `create` → `api.create({ name, spec })`, `update` → `api.update({ name, spec: to })`, `delete` → `api.delete(name)`. On the first error, stop and return `{ applied, failed: { change, error } }`. Then run the demo with `--dry-run`, and again without it.

## 3 · Run and check

```sh
npm run lab -- 08 test                                  # acceptance checks for this module
npm run lab -- 08 demo                                  # staging: manifests, plan, apply, second plan
npm run lab -- 08 demo --env prod --dry-run             # plan only
npm run lab -- 08 demo --env dev --out /tmp/opsctl-dev  # also write the JSON files
npm run typecheck
npm run lint
```

**You're done when:**

- `npm run lab -- 08 test` shows 28 passed
- `npm run lab -- 08 demo` ends with `Second plan: No changes. Actual state matches the desired state.`
- `npm run typecheck` is silent and `npm run lint` shows no problems

## Stuck?

- After tasks 1 and 2 you should see `Tests  9 failed | 19 passed (28)`. The failures are `plan` and `apply` tests.
- `expected 'changed' to be 'payments'`? Two manifests share one labels object. Copy it: `{ ...labels }`.
- Only one validation error comes back? Push every problem into the array; don't return early.
- `TS2322` about `action: string`? A `.map` widened `'create'` to `string`. Declare the array as `Change[]`.
- Turn both lists into a `Map` by name first. Then each rule is one `has` or `get`.
- `apply` makes extra calls after a failure? Put the `try` around one change, and `return` from the `catch`.

## Extra practice

- Write a `toTerraform(specs)` function that returns a `main.tf.json` object with one CloudWatch alarm per service (see walkthrough step 2). Test it by writing to a temp folder and reading it back.
- Add a `skipped` list to `ApplyResult`: the changes after the failure that were not attempted.
- Add `--env` validation to your own CLI with a union type and `environments.includes(...)`, like `src/demo.ts`.
