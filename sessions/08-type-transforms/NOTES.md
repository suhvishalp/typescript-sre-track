# Session 08 study notes · Advanced type transformation

[Session lab](README.md)

These notes follow the code-along in order. Each section has the idea, then the finished code from the walkthrough so you can catch up or revise. Outputs are from macOS; they're the same on Linux and Windows. Error messages are shown without the file name and position, because those depend on where you typed the code.

---

## 1. One source of truth, many derived types

An incident tool needs several shapes of the "same" data:

| Shape                 | Who uses it                       | How it differs from `Incident`                         |
| --------------------- | --------------------------------- | ------------------------------------------------------ |
| The full `Incident`   | storage, the incident page        | —                                                      |
| Create input          | `opsctl incident open …`          | no `id`, `status` or timestamps (the system sets them) |
| Update patch          | `opsctl incident update …`        | every field optional, and never `id`                   |
| Summary               | lists, Slack notifications        | only a few fields                                      |
| One entry per service | SLO targets, open-incident counts | keys are the service names                             |

You could write each one out by hand. Then someone adds a field to `Incident`, forgets one of the copies, and nothing complains. **Type transformation** means writing each shape as a _formula over `Incident`_. Change `Incident` and every derived type follows; the checker then points at every place that needs attention.

All of this happens at compile time only. Derived types produce no JavaScript, cost nothing at runtime, and check nothing at runtime (Session 11 handles untrusted data).

The model used all session ([helpers/incident.ts](walkthrough/helpers/incident.ts)):

```ts
export type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';
export type Severity = 'critical' | 'major' | 'minor';
export type IncidentStatus = 'open' | 'acknowledged' | 'mitigated' | 'resolved';

export interface Incident {
  readonly id: string;
  service: ServiceName;
  title: string;
  severity: Severity;
  status: IncidentStatus;
  openedAt: string;
  updatedAt: string;
  assignee?: string;
  readonly tags: readonly string[];
}
```

## 2. The built-in utility types (code-along 1)

TypeScript ships these generic types in its standard library. You've seen generics and `keyof` in Session 07; these are generic types that take a type and return a new one.

| Utility        | Result                                                | Example from today                              |
| -------------- | ----------------------------------------------------- | ----------------------------------------------- |
| `Pick<T, K>`   | only the properties `K` of `T`                        | `Pick<Incident, 'id' \| 'service' \| 'status'>` |
| `Omit<T, K>`   | every property of `T` except `K`                      | `Omit<Incident, 'id' \| 'status' \| …>`         |
| `Partial<T>`   | every property optional                               | an update patch                                 |
| `Required<T>`  | every property required (removes `?`)                 | an incident that must have an `assignee`        |
| `Readonly<T>`  | every property `readonly`                             | a snapshot nobody may change                    |
| `Record<K, V>` | an object with exactly the keys `K`, each of type `V` | `Record<ServiceName, number>`                   |

Things worth knowing:

- **Hover to see the result.** Hovering over `type IncidentSummary = Pick<…>` shows the expanded object type:

  ```ts
  type IncidentSummary = {
    readonly id: string;
    service: ServiceName;
    status: IncidentStatus;
  };
  ```

  `Pick` keeps the modifiers: `id` is still `readonly`.

- **`Pick` checks its keys; `Omit` doesn't.** `Pick<Incident, 'severty'>` is an error, because `Pick`'s keys must be `keyof Incident`. `Omit<Incident, 'severty'>` is accepted silently and omits nothing. Double-check spellings in `Omit`.
- **`Record<ServiceName, number>` is exhaustive.** Forget a service and the checker tells you; add an unknown one and it tells you too. This is the safest way to write per-service tables.
- **`Partial` is shallow.** It makes the top-level properties optional, not the properties of nested objects.

### Walkthrough step 1 code

```ts
import {
  incident,
  type Incident,
  type ServiceName,
} from './helpers/incident.js';

type IncidentSummary = Pick<Incident, 'id' | 'service' | 'status'>;

const summary: IncidentSummary = {
  id: incident.id,
  service: incident.service,
  status: incident.status,
};
console.log('1.1 summary:', summary);

type NewIncident = Omit<Incident, 'id' | 'status' | 'openedAt' | 'updatedAt'>;

const draft: NewIncident = {
  service: 'payments-api',
  title: 'Card authorisations failing',
  severity: 'critical',
  tags: ['pager'],
};
console.log('1.2 draft has:', Object.keys(draft).join(', '));

type IncidentPatch = Partial<Incident>;
const patch: IncidentPatch = { status: 'acknowledged', assignee: 'sam' };
const patched: Incident = { ...incident, ...patch };
console.log('1.3 patched:', patched.status, patched.assignee);

type AssignedIncident = Required<Incident>;
const assigned: AssignedIncident = { ...incident, assignee: 'sam' };
console.log('1.3 on it:', assigned.assignee.toUpperCase());

const snapshot: Readonly<Incident> = incident;
console.log('1.4 snapshot status:', snapshot.status);

const sloTargetMs: Record<ServiceName, number> = {
  'checkout-api': 300,
  'inventory-api': 300,
  'payments-api': 250,
};
for (const [service, ms] of Object.entries(sloTargetMs)) {
  console.log('1.5', service.padEnd(14), ms, 'ms');
}
```

Output:

```
1.1 summary: { id: 'INC-1001', service: 'checkout-api', status: 'open' }
1.2 draft has: service, title, severity, tags
1.3 patched: acknowledged sam
1.3 on it: SAM
1.4 snapshot status: open
1.5 checkout-api   300 ms
1.5 inventory-api  300 ms
1.5 payments-api   250 ms
```

What the `TRY` experiments show:

| Experiment                                              | Error                                                                                                                                                                     |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id: 'INC-9999'` in `draft`                             | `TS2353: Object literal may only specify known properties, and 'id' does not exist in type 'NewIncident'.`                                                                |
| `const unassigned: AssignedIncident = { ...incident };` | `TS2322: … is not assignable to type 'Required<Incident>'. Types of property 'assignee' are incompatible. Type 'string \| undefined' is not assignable to type 'string'.` |
| `snapshot.status = 'resolved';`                         | `TS2540: Cannot assign to 'status' because it is a read-only property.`                                                                                                   |
| `sloTargetMs` without `'payments-api'`                  | `TS2741: Property '"payments-api"' is missing in type '{ 'checkout-api': number; 'inventory-api': number; }' but required in type 'Record<ServiceName, number>'.`         |
| `sloTargetMs` with `'search-api': 200`                  | `TS2353: Object literal may only specify known properties, and ''search-api'' does not exist in type 'Record<ServiceName, number>'.`                                      |

## 3. Mapped types: write your own (code-along 2)

A **mapped type** is a loop over a set of keys that builds an object type:

```ts
type MyPartial<T> = { [K in keyof T]?: T[K] };
//                    │   │        │   └── the value type: T[K], the type of property K (indexed access, Session 07)
//                    │   │        └────── a modifier: make each property optional
//                    │   └─────────────── the keys to loop over: every key of T
//                    └─────────────────── K is the loop variable, one key at a time
```

That is the whole definition of `Partial`. The other utility types are the same idea:

| Built-in       | Definition (simplified)                         |
| -------------- | ----------------------------------------------- |
| `Partial<T>`   | `{ [K in keyof T]?: T[K] }`                     |
| `Required<T>`  | `{ [K in keyof T]-?: T[K] }`                    |
| `Readonly<T>`  | `{ readonly [K in keyof T]: T[K] }`             |
| `Record<K, V>` | `{ [P in K]: V }` (loop over any union of keys) |
| `Pick<T, K>`   | `{ [P in K]: T[P] }` with `K extends keyof T`   |

**Modifiers.** Put `readonly` before the key or `?` after it to add them. Put a `-` in front to remove them: `-readonly`, `-?`. (`+readonly` and `+?` also exist and mean the same as no sign.) Mapping over `keyof T` keeps each property's existing modifiers unless you change them.

**Key remapping with `as`.** After the key, `as NewKey` renames it. The new name is usually built with a template literal type (section 5):

```ts
type Getters<T> = {
  [K in keyof T & string as `get${Capitalize<K>}`]: () => T[K];
};
```

- `keyof T & string` keeps only the string keys (keys can also be numbers or symbols, and a template literal needs a string).
- `` `get${Capitalize<K>}` `` turns `sloMs` into `getSloMs`.
- If `as` produces `never`, the key is dropped: `as T[K] extends string ? K : never` keeps only the string-valued properties. That uses a conditional type (section 4).

### Walkthrough step 2 code

```ts
type MyPartial<T> = { [K in keyof T]?: T[K] };

const patch: MyPartial<Incident> = { title: 'Checkout p95 at 450 ms' };
console.log('2.1 patch:', patch);

type PagingFlags = { [S in ServiceName]: boolean };

const paging: PagingFlags = {
  'checkout-api': true,
  'inventory-api': false,
  'payments-api': true,
};
console.log('2.2 paging:', paging);

type Mutable<T> = { -readonly [K in keyof T]: T[K] };
type Nullable<T> = { [K in keyof T]: T[K] | null };
type MyRequired<T> = { [K in keyof T]-?: T[K] };

const copy: Mutable<Incident> = { ...incident };
copy.id = 'INC-1002'; // allowed: Mutable removed readonly
console.log('2.3 copy id:', copy.id, '| original id:', incident.id);

const form: Nullable<Pick<Incident, 'title' | 'assignee'>> = {
  title: 'Inventory sync stuck',
  assignee: null,
};
console.log('2.3 form:', form);

const owner: MyRequired<Pick<Incident, 'assignee'>> = { assignee: 'sam' };
console.log('2.3 owner:', owner.assignee.toUpperCase());

type Getters<T> = {
  [K in keyof T & string as `get${Capitalize<K>}`]: () => T[K];
};

interface ServiceConfig {
  name: ServiceName;
  sloMs: number;
  replicas: number;
}

function gettersFor(config: ServiceConfig): Getters<ServiceConfig> {
  return {
    getName: () => config.name,
    getSloMs: () => config.sloMs,
    getReplicas: () => config.replicas,
  };
}

const checkout = gettersFor({ name: 'checkout-api', sloMs: 300, replicas: 6 });
console.log('2.4', checkout.getName(), checkout.getSloMs(), 'ms');
```

Output:

```
2.1 patch: { title: 'Checkout p95 at 450 ms' }
2.2 paging: { 'checkout-api': true, 'inventory-api': false, 'payments-api': true }
2.3 copy id: INC-1002 | original id: INC-1001
2.3 form: { title: 'Inventory sync stuck', assignee: null }
2.3 owner: SAM
2.4 checkout-api 300 ms
```

Note `copy.id = 'INC-1002'` is allowed because `Mutable` removed `readonly`, but it only changed the _type_: `{ ...incident }` made a copy, and the original still says `INC-1001`.

| Experiment                         | Error                                                                                                                                                        |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `incident.id = 'INC-1002';`        | `TS2540: Cannot assign to 'id' because it is a read-only property.`                                                                                          |
| `gettersFor` without `getReplicas` | `TS2741: Property 'getReplicas' is missing in type '{ getName: () => ServiceName; getSloMs: () => number; }' but required in type 'Getters<ServiceConfig>'.` |
| `checkout.getTeam();`              | `TS2339: Property 'getTeam' does not exist on type 'Getters<ServiceConfig>'.`                                                                                |

## 4. Conditional types and `infer` (code-along 3)

A **conditional type** chooses between two types:

```ts
type RouteFor<S extends Severity> = S extends 'critical' ? 'page' : 'ticket';
```

Read `S extends 'critical'` as "is `S` assignable to `'critical'`?". It's the same `extends` as in a generic constraint, used as a question. `RouteFor<'critical'>` is `'page'`; `RouteFor<'minor'>` is `'ticket'`.

**Distribution over unions.** When the type being checked is a bare type parameter and you pass a union, the condition is applied to **each member separately** and the results are joined:

```
RouteFor<'critical' | 'major' | 'minor'>
  = RouteFor<'critical'> | RouteFor<'major'> | RouteFor<'minor'>
  = 'page' | 'ticket' | 'ticket'
  = 'page' | 'ticket'
```

That's how filtering works: return `never` for the members you don't want, and they vanish from the union (`X | never` is just `X`).

| Built-in         | Definition                                | Example                                                |
| ---------------- | ----------------------------------------- | ------------------------------------------------------ |
| `Exclude<T, U>`  | `T extends U ? never : T`                 | `Exclude<ServiceName, 'payments-api'>` → the other two |
| `Extract<T, U>`  | `T extends U ? T : never`                 | `Extract<Severity, 'critical' \| 'major'>`             |
| `NonNullable<T>` | `T & {}` (removes `null` and `undefined`) | `NonNullable<string \| undefined>` → `string`          |

To switch distribution off, wrap both sides in brackets: `[T] extends ['critical'] ? … : …` treats the union as one thing.

**`infer`** names a part of the type being matched, so you can use it in the result:

```ts
type ElementOf<T> = T extends readonly (infer E)[] ? E : never;
// "if T is an array of something, call that something E, and the answer is E"
```

The built-ins that read function types are written the same way:

| Built-in        | What it gives you                        | Simplified definition                                               |
| --------------- | ---------------------------------------- | ------------------------------------------------------------------- |
| `ReturnType<F>` | the return type of a function type       | `F extends (...args: any) => infer R ? R : any`                     |
| `Parameters<F>` | the parameter types, as a tuple          | `F extends (...args: infer P) => any ? P : never`                   |
| `Awaited<T>`    | what a promise resolves to (recursively) | unwraps `Promise<Promise<X>>` to `X`; non-promises stay as they are |

`ReturnType` and `Parameters` take a **type**, so for a function value you write `typeof fetchStatus`. Combine them to get "what an async function gives you after `await`": `Awaited<ReturnType<typeof fetchStatus>>`.

### Walkthrough step 3 code

```ts
import {
  fetchStatus,
  type ServiceName,
  type Severity,
} from './helpers/incident.js';

type RouteFor<S extends Severity> = S extends 'critical' ? 'page' : 'ticket';

const critical: RouteFor<'critical'> = 'page';
const minor: RouteFor<'minor'> = 'ticket';
console.log('3.1', critical, minor);

type AnyRoute = RouteFor<Severity>; // 'page' | 'ticket'
type MyExclude<T, U> = T extends U ? never : T;
type QuietServices = MyExclude<ServiceName, 'payments-api'>;

const routes: AnyRoute[] = ['page', 'ticket'];
const quiet: QuietServices[] = ['checkout-api', 'inventory-api'];
console.log('3.2', routes, quiet);

type ElementOf<T> = T extends readonly (infer E)[] ? E : never;

const fleet = ['checkout-api', 'inventory-api', 'payments-api'] as const;
const first: ElementOf<typeof fleet> = 'checkout-api';
console.log('3.3', fleet.length, 'services, first:', first);

type StatusArgs = Parameters<typeof fetchStatus>; // [service: ServiceName, timeoutMs?: number]
type StatusPromise = ReturnType<typeof fetchStatus>; // Promise<HealthCheck>
type Status = Awaited<StatusPromise>; // HealthCheck

const args: StatusArgs = ['payments-api', 500];
const status: Status = await fetchStatus(...args);
console.log('3.4', status);
```

Output:

```
3.1 page ticket
3.2 [ 'page', 'ticket' ] [ 'checkout-api', 'inventory-api' ]
3.3 3 services, first: checkout-api
3.4 { service: 'payments-api', status: 503, latencyMs: 87 }
```

What hover shows:

| Name                                   | Hover                                                                       |
| -------------------------------------- | --------------------------------------------------------------------------- |
| `AnyRoute`                             | `type AnyRoute = "page" \| "ticket"`                                        |
| `QuietServices`                        | `type QuietServices = "checkout-api" \| "inventory-api"`                    |
| `ElementOf<typeof fleet>` (on `first`) | `const first: "checkout-api" \| "inventory-api" \| "payments-api"`          |
| `StatusArgs`                           | `type StatusArgs = [service: ServiceName, timeoutMs?: number \| undefined]` |
| `StatusPromise`                        | `type StatusPromise = Promise<HealthCheck>`                                 |
| `Status`                               | `type Status = HealthCheck`                                                 |

| Experiment                                    | Error                                                                      |
| --------------------------------------------- | -------------------------------------------------------------------------- |
| `const wrong: RouteFor<'minor'> = 'page';`    | `TS2322: Type '"page"' is not assignable to type '"ticket"'.`              |
| `'payments-api'` in `quiet`                   | `TS2322: Type '"payments-api"' is not assignable to type 'QuietServices'.` |
| `const badArgs: StatusArgs = ['search-api'];` | `TS2322: Type '"search-api"' is not assignable to type 'ServiceName'.`     |

## 5. Template literal types (code-along 4)

The backtick syntax you know from JavaScript strings also works in **types**. Put unions inside and TypeScript generates **every combination**:

```ts
type CheckEvent = `${ServiceName}.${'up' | 'down'}`;
// "checkout-api.up" | "checkout-api.down" | "inventory-api.up" | "inventory-api.down" | "payments-api.up" | "payments-api.down"
```

Put `string` (or `number`) inside and you get a **pattern**: any text in that slot, but the fixed parts are checked.

```ts
type MetricName = `opsctl_${string}_total`;
```

Four built-in helpers change the case of string literal types: `Uppercase`, `Lowercase`, `Capitalize`, `Uncapitalize`.

`infer` works inside a template too, which lets you take a string type apart:

```ts
type ServiceOf<E> = E extends `${infer S}.${string}` ? S : never;
// ServiceOf<'inventory-api.up'> is 'inventory-api'
```

A function whose return type is a conditional type usually needs an `as` in its body (`as ServiceOf<E>`): the checker can't follow your string code (`slice`, `indexOf`) at the type level. Keep such assertions small and close to the type they serve (Session 06 compared assertions with narrowing).

### Walkthrough step 4 code

```ts
import type { ServiceName } from './helpers/incident.js';

type CheckEvent = `${ServiceName}.${'up' | 'down'}`;

const event: CheckEvent = 'payments-api.down';
console.log('4.1 event:', event);

type MetricName = `opsctl_${string}_total`;

function counter(name: MetricName, value: number): string {
  return `${name} ${value}`;
}
console.log('4.2', counter('opsctl_incidents_opened_total', 3));

type EnvVar = `OPSCTL_${Uppercase<'slo_ms' | 'warmup_ms'>}`;

const envVars: EnvVar[] = ['OPSCTL_SLO_MS', 'OPSCTL_WARMUP_MS'];
console.log('4.3', envVars.join(' '));

type ServiceOf<E> = E extends `${infer S}.${string}` ? S : never;

function serviceOf<E extends CheckEvent>(name: E): ServiceOf<E> {
  return name.slice(0, name.indexOf('.')) as ServiceOf<E>;
}

const affected = serviceOf('inventory-api.up'); // hover: 'inventory-api'
console.log('4.4 affected:', affected);
```

Output:

```
4.1 event: payments-api.down
4.2 opsctl_incidents_opened_total 3
4.3 OPSCTL_SLO_MS OPSCTL_WARMUP_MS
4.4 affected: inventory-api
```

| Experiment                                     | Error                                                                                                                                                                                                                                   |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `const typo: CheckEvent = 'payment-api.down';` | `TS2820: Type '"payment-api.down"' is not assignable to type '"checkout-api.up" \| "checkout-api.down" \| "inventory-api.up" \| "inventory-api.down" \| "payments-api.up" \| "payments-api.down"'. Did you mean '"payments-api.down"'?` |
| `counter('incidents_opened', 3);`              | ``TS2345: Argument of type '"incidents_opened"' is not assignable to parameter of type '`opsctl_${string}_total`'.``                                                                                                                    |

## 6. Putting it together: the lab's event map

A **typed event map** is an object type whose keys are event names and whose values are payload types. Combined with `keyof` and indexed access (Session 07), it lets one generic function accept only real names, each with its own payload:

```ts
type CheckDownEvents = {
  [S in ServiceName as `check.${S}.down`]: {
    service: S;
    status: number;
    latencyMs: number;
  };
};

interface Emitter<Events> {
  on<K extends keyof Events>(
    name: K,
    handler: (payload: Events[K]) => void,
  ): void;
  emit<K extends keyof Events>(name: K, payload: Events[K]): void;
}
```

- The mapped type loops over the services, renames each key with a template literal, and uses the **loop variable `S` in the value**, so the payload of `'check.payments-api.down'` has `service: 'payments-api'`, not any `ServiceName`.
- `K extends keyof Events` means "one of the event names". When you call `emit('check.payments-api.down', …)`, `K` is inferred as that exact name, and `Events[K]` looks up its payload type. In `on`, the handler's parameter gets that type with no annotation.

---

## Recall questions

1. What's the difference between `Pick<Incident, 'id'>` and `Omit<Incident, 'id'>`? Which one notices a misspelt key?
2. Why is `Record<ServiceName, number>` better than `{ [service: string]: number }` for SLO targets?
3. Write `Partial<T>` yourself.
4. What do `-readonly` and `-?` do in a mapped type?
5. In ``[K in keyof T as `get${Capitalize<K>}`]``, what does `as` do? Why `keyof T & string`?
6. What is `RouteFor<'critical' | 'minor'>` if `RouteFor<S> = S extends 'critical' ? 'page' : 'ticket'`? Why?
7. What does `infer` do? Write `ElementOf<T>`.
8. How do you get the type an async function resolves to?
9. How many members does `` `${ServiceName}.${'up' | 'down'}` `` have?
10. Do any of today's types exist at runtime?

<details><summary>Answers</summary>

1. `Pick` keeps only `id`; `Omit` keeps everything except `id`. `Pick` checks that its keys exist (`K extends keyof T`); `Omit` accepts any string and silently omits nothing if you misspell it.
2. The `Record` demands exactly the three services: forgetting one is `TS2741`, an unknown one is `TS2353`. The index signature accepts any key and any number of keys, including none.
3. `type MyPartial<T> = { [K in keyof T]?: T[K] };`
4. They remove the `readonly` and optional modifiers from every property. `Mutable<T>` uses `-readonly`; `Required<T>` uses `-?`.
5. `as` renames each key, here `sloMs` → `getSloMs`. Keys can be strings, numbers or symbols; `& string` keeps only the string keys, because `Capitalize` and template literals need strings.
6. `'page' | 'ticket'`. A conditional type on a bare type parameter distributes: it's applied to each member of the union separately, and the results are joined.
7. It names a part of the matched type so the result can use it. `type ElementOf<T> = T extends readonly (infer E)[] ? E : never;`
8. `Awaited<ReturnType<typeof fn>>`. `typeof` turns the function value into a type, `ReturnType` gives `Promise<X>`, `Awaited` unwraps it to `X`.
9. Six: three services times two states.
10. No. They're all erased. They describe and check your code; they don't check data at runtime.

</details>
