# Module 08 study notes · Infrastructure and DevOps

[Module lab](README.md)

These notes follow the code-along in order. Each section has the idea, an example, and the code from the walkthrough so you can catch up or revise. The last section recaps the whole course and lists next steps.

The idea of the module in one line: **infrastructure as code is typed data plus a diff.**

---

## 1. Typed config per environment

| Type                              | Means                                                     |
| --------------------------------- | --------------------------------------------------------- |
| `'dev' \| 'staging' \| 'prod'`    | Only these three names are allowed                        |
| `Record<Environment, T>`          | An object with **every** environment as a key             |
| `Partial<T>`                      | The same fields as `T`, all optional — good for overrides |
| `Omit<T, 'k'>` and `Pick<T, 'k'>` | `T` without, or with only, some fields                    |
| `T['resources']`                  | The type of one field of `T`                              |

**Spread is shallow.** `{ ...base, ...override }` replaces a nested object as a whole. If `override.resources` only has `memory`, the result loses `cpu`. Merge nested fields on purpose. Python's `{**a, **b}` behaves the same way.

**Types can't express every rule.** "Prod needs at least 3 replicas" depends on two values together. Check it in code, and collect every error so one run reports them all.

### Walkthrough step 1 code

```ts
// Given: the shape of one service's deploy settings.
export interface DeployConfig {
  replicas: number;
  logLevel: 'debug' | 'info' | 'warn';
  resources: { cpu: string; memory: string };
  featureFlags: readonly string[];
}

// STEP 1.1 — A union of environment names, and a Record that must cover every one.
export type Environment = 'dev' | 'staging' | 'prod';

const base: DeployConfig = {
  replicas: 2,
  logLevel: 'info',
  resources: { cpu: '250m', memory: '256Mi' },
  featureFlags: [],
};

// TRY 1.1 — delete the `prod` line below. What does the checker say?
// STEP 1.2 — Overrides are Partial: each environment only lists what is different.
const overrides: Record<Environment, Partial<DeployConfig>> = {
  dev: { replicas: 1, logLevel: 'debug', featureFlags: ['new-cart'] },
  staging: {},
  prod: { replicas: 4, resources: { cpu: '500m', memory: '512Mi' } },
};

// TRY 1.2 — uncomment: a typo in an override key is caught.
// const typo: Partial<DeployConfig> = { replica: 3 };

function configFor(env: Environment): DeployConfig {
  return { ...base, ...overrides[env] };
}

for (const env of ['dev', 'staging', 'prod'] as const) {
  console.log('1.2', env, JSON.stringify(configFor(env)));
}

// STEP 1.3 — Spread is shallow. Overriding one nested field replaces the whole object.
type ConfigOverride = Omit<Partial<DeployConfig>, 'resources'> & {
  resources?: Partial<DeployConfig['resources']>;
};

const tweak: ConfigOverride = { resources: { memory: '1Gi' } };
const shallow = { ...base, ...tweak };
console.log('1.3 shallow', JSON.stringify(shallow.resources));

function merge(into: DeployConfig, override: ConfigOverride): DeployConfig {
  return {
    ...into,
    ...override,
    resources: { ...into.resources, ...override.resources },
  };
}
console.log('1.3 merged ', JSON.stringify(merge(base, tweak).resources));

// STEP 1.4 — Types cannot check rules like "prod needs at least 3 replicas". Code can.
function policyErrors(env: Environment, config: DeployConfig): string[] {
  const errors: string[] = [];
  if (env === 'prod' && config.replicas < 3)
    errors.push('prod needs at least 3 replicas');
  if (env === 'prod' && config.logLevel === 'debug')
    errors.push('no debug logging in prod');
  if (config.featureFlags.length > 0 && env === 'prod') {
    errors.push(
      `flags not allowed in prod yet: ${config.featureFlags.join(', ')}`,
    );
  }
  return errors;
}

const risky = merge(configFor('prod'), { replicas: 1, logLevel: 'debug' });
console.log('1.4 prod ok?   ', policyErrors('prod', configFor('prod')));
console.log('1.4 risky prod?', policyErrors('prod', risky));
```

Output:

```
1.2 dev {"replicas":1,"logLevel":"debug","resources":{"cpu":"250m","memory":"256Mi"},"featureFlags":["new-cart"]}
1.2 staging {"replicas":2,"logLevel":"info","resources":{"cpu":"250m","memory":"256Mi"},"featureFlags":[]}
1.2 prod {"replicas":4,"logLevel":"info","resources":{"cpu":"500m","memory":"512Mi"},"featureFlags":[]}
1.3 shallow {"memory":"1Gi"}
1.3 merged  {"cpu":"250m","memory":"1Gi"}
1.4 prod ok?    []
1.4 risky prod? [ 'prod needs at least 3 replicas', 'no debug logging in prod' ]
```

| TRY | Diagnostic                                                                                                                                                  |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.1 | `TS2741: Property 'prod' is missing in type '…' but required in type 'Record<Environment, Partial<DeployConfig>>'.`                                         |
| 1.2 | `TS2561: Object literal may only specify known properties, but 'replica' does not exist in type 'Partial<DeployConfig>'. Did you mean to write 'replicas'?` |

---

## 2. Infrastructure as data

`kubectl apply -f` accepts JSON as well as YAML. Terraform reads `*.tf.json` files exactly like `*.tf` files. So typed TypeScript objects plus `JSON.stringify` are enough; no YAML or HCL library is needed.

| Every Kubernetes object has | Example                                           |
| --------------------------- | ------------------------------------------------- |
| `apiVersion`                | `v1` (ConfigMap, Service), `apps/v1` (Deployment) |
| `kind`                      | `ConfigMap`, `Deployment`, `Service`              |
| `metadata`                  | `name`, `namespace`, `labels`                     |
| `spec` or `data`            | What you want to exist                            |

| Terraform JSON key       | HCL equivalent                               |
| ------------------------ | -------------------------------------------- |
| `terraform`              | `terraform { ... }`                          |
| `resource.<type>.<name>` | `resource "<type>" "<name>" { ... }`         |
| `variable`, `output`     | `variable "x" { ... }`, `output "x" { ... }` |

### Walkthrough step 2 code

```ts
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Given: the services and their SLO latency targets.
export const services = [
  'checkout-api',
  'inventory-api',
  'payments-api',
] as const;
export const latencyTargetMs = 300;

// STEP 2.1 — A Kubernetes object is just data with apiVersion, kind, metadata.
interface ConfigMap {
  apiVersion: 'v1';
  kind: 'ConfigMap';
  metadata: { name: string; namespace: string; labels: Record<string, string> };
  data: Record<string, string>;
}

function sloConfigMap(service: string): ConfigMap {
  return {
    apiVersion: 'v1',
    kind: 'ConfigMap',
    metadata: {
      name: `${service}-slo`,
      namespace: 'shop',
      labels: { 'app.kubernetes.io/name': service },
    },
    data: {
      AVAILABILITY_TARGET: '0.999',
      LATENCY_TARGET_MS: String(latencyTargetMs),
    },
  };
}

console.log('2.1', JSON.stringify(sloConfigMap('checkout-api')));

// TRY 2.1 — uncomment: kind is a literal type, so a typo cannot slip through.
// const bad: ConfigMap = { ...sloConfigMap('checkout-api'), kind: 'Configmap' };

// STEP 2.2 — Terraform also reads JSON: main.tf.json. One alarm per service.
const terraform = {
  terraform: { required_version: '>= 1.5.0' },
  resource: {
    aws_cloudwatch_metric_alarm: Object.fromEntries(
      services.map((service) => [
        service.replace(/-/g, '_') + '_p95',
        {
          alarm_name: `${service}-p95-latency`,
          namespace: 'Shop/HTTP',
          metric_name: 'Latency',
          dimensions: { Service: service },
          extended_statistic: 'p95',
          period: 300,
          evaluation_periods: 3,
          comparison_operator: 'GreaterThanOrEqualToThreshold',
          threshold: latencyTargetMs,
        },
      ]),
    ),
  },
};
console.log(
  '2.2 alarms:',
  Object.keys(terraform.resource.aws_cloudwatch_metric_alarm).join(', '),
);

// STEP 2.3 — Write everything into a temp folder, read it back, clean up.
const dir = await mkdtemp(join(tmpdir(), 'iac-'));
try {
  for (const service of services) {
    const file = join(dir, `configmap-${service}.json`);
    await writeFile(
      file,
      JSON.stringify(sloConfigMap(service), null, 2) + '\n',
    );
  }
  await writeFile(
    join(dir, 'main.tf.json'),
    JSON.stringify(terraform, null, 2) + '\n',
  );
  console.log('2.3 files:', (await readdir(dir)).sort().join(' '));
  const back: unknown = JSON.parse(
    await readFile(join(dir, 'main.tf.json'), 'utf8'),
  );
  console.log(
    '2.3 round trip equal:',
    JSON.stringify(back) === JSON.stringify(terraform),
  );
  console.log(
    '2.3 next: kubectl apply --dry-run=client -f <dir> · terraform -chdir=<dir> plan',
  );
} finally {
  await rm(dir, { recursive: true, force: true });
}
```

Output:

```
2.1 {"apiVersion":"v1","kind":"ConfigMap","metadata":{"name":"checkout-api-slo","namespace":"shop","labels":{"app.kubernetes.io/name":"checkout-api"}},"data":{"AVAILABILITY_TARGET":"0.999","LATENCY_TARGET_MS":"300"}}
2.2 alarms: checkout_api_p95, inventory_api_p95, payments_api_p95
2.3 files: configmap-checkout-api.json configmap-inventory-api.json configmap-payments-api.json main.tf.json
2.3 round trip equal: true
2.3 next: kubectl apply --dry-run=client -f <dir> · terraform -chdir=<dir> plan
```

`TRY 2.1`: `kind: 'Configmap'` gives `TS2322: Type '"Configmap"' is not assignable to type '"ConfigMap"'.`

### Deployment and Service essentials (the lab)

| Field                           | Rule                                                                                  |
| ------------------------------- | ------------------------------------------------------------------------------------- |
| `spec.selector.matchLabels`     | Small and stable (`app.kubernetes.io/name`). It **cannot be changed** after creation. |
| `spec.template.metadata.labels` | Must include every selector label, or the Deployment is rejected                      |
| Service `spec.selector`         | Same labels as the Deployment's selector, or the Service sends traffic nowhere        |
| `resources.requests`            | What the scheduler reserves (cpu, memory)                                             |
| `resources.limits.memory`       | Above this the container is killed (OOMKilled)                                        |
| `readinessProbe`                | Failing removes the pod from the Service (Module 07: `/readyz`)                       |
| `livenessProbe`                 | Failing restarts the container (Module 07: `/healthz`)                                |
| Image tag                       | Pin it. `:latest` makes two pods of "the same" Deployment run different code.         |

> **In production:** many teams set no CPU limit (to avoid throttling) and a memory limit equal to the request. Check your platform team's policy.

---

## 3. Desired state and reconciliation

```
 desired (code)  ──┐
                   ├──► diff ──► plan (data) ──► print = dry run
 actual (API)    ──┘                   │
                                       └──► apply ──► diff again ──► empty plan
```

| Word          | Means                                                               |
| ------------- | ------------------------------------------------------------------- |
| Desired state | What should exist, written in code                                  |
| Actual state  | What exists now, read from the API                                  |
| Plan          | The list of changes between them, as data                           |
| Dry run       | Compute and print the plan; change nothing                          |
| Apply         | Make the changes in the plan                                        |
| Idempotent    | Running it again changes nothing. A second plan is empty.           |
| Converge      | Each run moves actual closer to desired, even after a crash halfway |

Kubernetes controllers, Terraform, Argo CD and Flux all work this way.

### Walkthrough step 3 code

```ts
// Given: DNS records we want, and a fake DNS provider that holds what exists.
type Records = Map<string, string>; // hostname → IP address

export const desired: Records = new Map([
  ['checkout.shop.internal', '10.0.1.10'],
  ['inventory.shop.internal', '10.0.1.20'],
  ['payments.shop.internal', '10.0.1.30'],
]);

export const provider = {
  records: new Map([
    ['checkout.shop.internal', '10.0.1.10'],
    ['inventory.shop.internal', '10.0.9.99'],
    ['old-cart.shop.internal', '10.0.1.40'],
  ]) as Records,
  calls: 0,
  async upsert(host: string, ip: string): Promise<void> {
    this.calls += 1;
    this.records.set(host, ip);
  },
  async remove(host: string): Promise<void> {
    this.calls += 1;
    this.records.delete(host);
  },
};

// STEP 3.1 — A step is data. Planning and doing are separate.
type Step =
  | { op: 'create'; host: string; ip: string }
  | { op: 'update'; host: string; from: string; ip: string }
  | { op: 'delete'; host: string };

function diff(want: Records, have: Records): Step[] {
  const steps: Step[] = [];
  for (const [host, ip] of want) {
    const current = have.get(host);
    if (current === undefined) steps.push({ op: 'create', host, ip });
    else if (current !== ip)
      steps.push({ op: 'update', host, from: current, ip });
  }
  for (const host of have.keys()) {
    if (!want.has(host)) steps.push({ op: 'delete', host });
  }
  return steps;
}

// STEP 3.2 — Dry run: print the plan, change nothing.
function describe(step: Step): string {
  switch (step.op) {
    case 'create':
      return `+ ${step.host} -> ${step.ip}`;
    case 'update':
      return `~ ${step.host} ${step.from} -> ${step.ip}`;
    case 'delete':
      return `- ${step.host}`;
  }
}

const steps = diff(desired, provider.records);
console.log('3.2 plan:');
for (const step of steps) console.log('   ', describe(step));

// STEP 3.3 — Apply only when asked. Then plan again: a converged system plans nothing.
async function applySteps(plan: Step[]): Promise<void> {
  for (const step of plan) {
    if (step.op === 'delete') await provider.remove(step.host);
    else await provider.upsert(step.host, step.ip);
  }
}

if (process.argv.includes('--apply')) {
  await applySteps(steps);
  console.log(
    `3.3 applied ${steps.length} steps (${provider.calls} API calls)`,
  );
  const again = diff(desired, provider.records);
  await applySteps(again);
  console.log(
    `3.3 second run: ${again.length} steps (${provider.calls} API calls in total)`,
  );
} else {
  console.log('3.3 dry run: nothing changed. Re-run with --apply.');
}

// TRY 3.2 — add a fourth op 'rename' to Step. Which function does the checker complain about?
```

Output of `npm run lab -- 08 walk 3 --apply`:

```
3.2 plan:
    ~ inventory.shop.internal 10.0.9.99 -> 10.0.1.20
    + payments.shop.internal -> 10.0.1.30
    - old-cart.shop.internal
3.3 applied 3 steps (3 API calls)
3.3 second run: 0 steps (3 API calls in total)
```

Without `--apply`, the last line is `3.3 dry run: nothing changed. Re-run with --apply.`

`TRY 3.2`: adding a `'rename'` op to `Step` gives `TS2366: Function lacks ending return statement and return type does not include 'undefined'.` in `describe`, and `TS2339: Property 'ip' does not exist on type …` in `applySteps`. The discriminated union finds every place that needs a new case.

> **In production:** apply changes one at a time and stop at the first failure. Later changes may depend on earlier ones. Because the reconciler converges, recovery is "fix the cause and run it again".

---

## 4. The CI gate and a packaged CLI

| Stage     | Command             | Catches                                        |
| --------- | ------------------- | ---------------------------------------------- |
| Typecheck | `npm run typecheck` | Type errors (tsx and Vitest don't check types) |
| Lint      | `npm run lint`      | Unused variables, `any`, risky patterns        |
| Test      | `npm test`          | Wrong behaviour                                |
| Build     | `npm run build`     | Emits `dist/` with `.js` and `.js.map`         |

`a && b && c` runs `b` only if `a` exited with 0, and the whole line exits with the first non-zero code. CI marks the job red on any non-zero exit.

| Packaging piece           | What it does                                                              |
| ------------------------- | ------------------------------------------------------------------------- |
| `#!/usr/bin/env node`     | First line of the built file; lets you run it directly on macOS and Linux |
| `chmod 755` / `bin` field | Makes it executable; `npm install -g` links it onto your `PATH`           |
| `sourceMap: true`         | The build writes `.js.map` files next to the `.js`                        |
| `--enable-source-maps`    | Node uses the maps, so stack traces show `.ts` file names and lines       |

With a build of the lab demo, the same crash shows `…/dist/opsctl/demo.js:9:20` without the flag and `…/sessions/08-infra-devops/src/demo.ts:10:20` with it.

### Walkthrough step 4 code

```ts
import { execFile } from 'node:child_process';
import { chmod, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);

// Given: four pretend pipeline stages. Each is a tiny Node script; `lint` fails.
export const stages = [
  { name: 'typecheck', script: 'console.log("0 errors")' },
  {
    name: 'lint',
    script: 'console.error("1 problem: no-unused-vars"); process.exit(1)',
  },
  { name: 'test', script: 'console.log("28 passed")' },
  { name: 'build', script: 'console.log("wrote dist/")' },
] as const;

// STEP 4.1 — A gate runs stages in order and stops at the first failure, like `a && b && c`.
async function gate(): Promise<number> {
  for (const stage of stages) {
    try {
      const { stdout } = await run(process.execPath, ['-e', stage.script]);
      console.log(`4.1 ok    ${stage.name}: ${stdout.trim()}`);
    } catch (error) {
      const failed = error as { code?: number; stderr?: string };
      console.log(
        `4.1 FAIL  ${stage.name} (exit ${failed.code}): ${failed.stderr?.trim()}`,
      );
      return failed.code ?? 1;
    }
  }
  return 0;
}

const exitCode = await gate();
console.log(
  '4.1 gate exit code:',
  exitCode,
  '(CI marks the job red when this is not 0)',
);

// STEP 4.2 — A packaged CLI: one JavaScript file with a shebang, marked executable.
const dir = await mkdtemp(join(tmpdir(), 'opsctl-'));
try {
  const cli = join(dir, 'opsctl.js');
  await writeFile(
    cli,
    [
      '#!/usr/bin/env node',
      'console.log(`opsctl 1.0.0 on Node ${process.version}, source maps: ${process.sourceMapsEnabled}`);',
    ].join('\n') + '\n',
  );
  await chmod(cli, 0o755);
  console.log('4.2', (await run(process.execPath, [cli])).stdout.trim());

  // STEP 4.3 — --enable-source-maps: stack traces point at your .ts lines, not the built .js.
  const withMaps = await run(process.execPath, ['--enable-source-maps', cli]);
  console.log('4.3', withMaps.stdout.trim());
} finally {
  await rm(dir, { recursive: true, force: true });
}

// TRY 4.2 — on macOS/Linux, run the file directly: replace run(process.execPath, [cli]) with run(cli, []).
```

Output:

```
4.1 ok    typecheck: 0 errors
4.1 FAIL  lint (exit 1): 1 problem: no-unused-vars
4.1 gate exit code: 1 (CI marks the job red when this is not 0)
4.2 opsctl 1.0.0 on Node v24.19.0, source maps: false
4.3 opsctl 1.0.0 on Node v24.19.0, source maps: true
```

> **In production:** Pulumi, AWS CDK and cdktf are this module's ideas with real cloud providers, state files and previews. Pulumi and CDK are TypeScript-first.

---

## Common errors

| Message or symptom                                       | Cause                                       | Fix                                                     |
| -------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------- |
| `TS2741: Property 'prod' is missing …`                   | A `Record<Environment, …>` is missing a key | Add the environment                                     |
| `TS2561: … Did you mean to write 'replicas'?`            | Typo in an object literal                   | Fix the key                                             |
| Nested setting lost after an override                    | Spread is shallow                           | Merge nested objects explicitly                         |
| Editing one manifest changes another                     | Two manifests share one object              | Give each its own copy: `{ ...labels }`                 |
| `TS2322` … `action: string` … not assignable to `Change` | `.map` widened a literal                    | Declare the array type: `const creates: Change[] = []`  |
| `409 conflict` on the second run                         | Creating without diffing first              | Plan against the current actual state every time        |
| Stack trace points at `dist/*.js`                        | Source maps not enabled                     | Build with `sourceMap`; run with `--enable-source-maps` |

---

## Recall questions

1. What is the difference between `Partial<Record<Environment, T>>` and `Record<Environment, Partial<T>>`?
2. `{ ...base, ...{ resources: { memory: '1Gi' } } }` — what happens to `base.resources.cpu`?
3. Why can a TypeScript program write Kubernetes manifests without a YAML library?
4. Why should a Deployment's selector be small?
5. What is a dry run, and how does a plan-as-data make it trivial?
6. What does "idempotent" mean for an apply, and how do you test it?
7. Your apply fails on the second of five changes. What should it do, and how do you recover?
8. Why does the CI gate run typecheck even though the tests pass?

<details>
<summary>Answers</summary>

1. The first makes the environments optional; the second requires every environment and makes each field optional. Overrides want the second.
2. It's lost: the whole `resources` object is replaced. Merge nested fields explicitly.
3. `kubectl` accepts JSON, and JSON is a subset of YAML. `JSON.stringify` of a typed object is a valid manifest.
4. It can't be changed after creation. Put only stable identity in it; other labels go in metadata.
5. Computing and printing the plan without applying it. Because the plan is just data, printing it has no side effects.
6. Running it again changes nothing. Test: apply, plan again, expect an empty plan and no new API calls.
7. Stop and report what was applied and what failed. Fix the cause and run again; a fresh plan contains only what's left.
8. Vitest and tsx strip types without checking them. Only `tsc` proves the types.

</details>

---

## Course recap: eight modules

| Module                      | You built                        | Key ideas                                                        |
| --------------------------- | -------------------------------- | ---------------------------------------------------------------- |
| 01 JavaScript fundamentals  | `parseLogLine`, `summarize`      | Values and coercion, `??` vs `\|\|`, closures, the event loop    |
| 02 TypeScript fundamentals  | `parseMonitorConfig`, `alertFor` | Unions, `unknown` and type guards, `never`, `Result<T, E>`       |
| 03 Node.js runtime          | `diskReport`, `runCommand`       | argv, env, exit codes, `fs/promises`, `execFile`, signals        |
| 04 Asynchronous programming | `checkAll`                       | `Promise.all` / `allSettled`, `AbortSignal`, bounded concurrency |
| 05 API integration          | `StatusClient`                   | `fetch`, decoders, auth from env, pagination                     |
| 06 Reliability              | `retry`, `CircuitBreaker`        | Backoff with jitter, retry budgets, breaker states               |
| 07 Testing & observability  | `Registry`, `sloReport`          | Vitest, JSON logs, Prometheus text, p95                          |
| 08 Infrastructure & DevOps  | `toManifests`, `plan`, `apply`   | Typed IaC, reconciliation, idempotency, CI gate                  |

### Final check

1. A JSON body arrives from an API. What type do you give it, and what next?
2. You call 40 health endpoints and one hangs forever. What stops it from hanging the whole check?
3. Which do you retry: 503, 429, 400, a connection reset? How do you wait between tries?
4. Why not alert on the average latency, and why can't a 404 break availability?
5. A deploy script crashed halfway. What property lets you just run it again?

<details>
<summary>Answers</summary>

1. `unknown`, then narrow it with a type guard or decoder. Types are erased at runtime.
2. A timeout on every call (`AbortSignal.timeout`) and a bounded pool that collects every result (`allSettled` style).
3. Retry 503, 429 and network errors; never 400. Exponential backoff with full jitter, a max delay, a retry budget, and `Retry-After` when sent.
4. The average hides the slow tail; percentiles show what users feel. Only 5xx are the service's fault.
5. Idempotency: it diffs desired against actual and applies only what's missing.

</details>

### Next steps

- **Pulumi, AWS CDK or cdktf** — typed infrastructure as code with real providers, state and previews.
- **OpenTelemetry** — traces, metrics and logs for Node.js; a trace id follows a request across services.
- **Write a Kubernetes operator** — a reconciler that runs inside the cluster: watch a custom resource, diff, apply, repeat.

## Further reading

- [Kubernetes: Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)
- [Kubernetes: Service](https://kubernetes.io/docs/concepts/services-networking/service/)
- [Kubernetes: Labels and selectors](https://kubernetes.io/docs/concepts/overview/working-with-objects/labels/)
- [Kubernetes: Resource management for pods and containers](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/)
- [Kubernetes: Configure liveness, readiness and startup probes](https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/)
- [Kubernetes: Operator pattern](https://kubernetes.io/docs/concepts/extend-kubernetes/operator/)
- [Kubernetes: Controllers](https://kubernetes.io/docs/concepts/architecture/controller/)
- [Terraform: JSON configuration syntax](https://developer.hashicorp.com/terraform/language/syntax/json)
- [TypeScript Handbook: Utility types](https://www.typescriptlang.org/docs/handbook/utility-types.html)
- [Node.js: `child_process.execFile`](https://nodejs.org/api/child_process.html#child_processexecfilefile-args-options-callback)
- [Node.js: `--enable-source-maps`](https://nodejs.org/api/cli.html#--enable-source-maps)
- [MDN: Spread syntax](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Spread_syntax)
