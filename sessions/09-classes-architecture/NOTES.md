# Session 09 study notes · Classes and application architecture

[Session lab](README.md)

These notes follow the code-along in order. Each section has the idea, then the finished code from the walkthrough so you can catch up or revise. Outputs are from macOS; they're the same on Linux and Windows unless noted.

---

## 1. Why classes, in a course about types?

Until now the course has used plain objects, interfaces and functions, and that's still the right default. Classes earn their place when you want **a boundary**: some state that only certain code may touch, a set of dependencies chosen once and used by every method, or a shared skeleton that several variants fill in. TypeScript adds compile-time rules on top of JavaScript classes to describe those boundaries.

| Tool                    | What it says                                                      | Checked by                |
| ----------------------- | ----------------------------------------------------------------- | ------------------------- |
| `private` / `protected` | Who may read or write a member                                    | `tsc` only                |
| `#name`                 | Same idea as `private`, but enforced by JavaScript itself         | `tsc` **and** runtime     |
| `readonly`              | Nobody may reassign it after construction                         | `tsc` only                |
| `abstract`              | "This class is incomplete; subclasses must fill in these members" | `tsc` only                |
| `implements I`          | "Check that this class has everything interface `I` requires"     | `tsc` only                |
| `extends C`             | "Inherit the code of class `C`"                                   | Runtime (real JavaScript) |

## 2. Access modifiers and `readonly` (code-along 1)

| Modifier    | Inside the class                        | In a subclass | Outside   | At runtime                                           |
| ----------- | --------------------------------------- | ------------- | --------- | ---------------------------------------------------- |
| `public`    | yes                                     | yes           | yes       | a normal property (the default; you rarely write it) |
| `protected` | yes                                     | yes           | **no**    | a normal property                                    |
| `private`   | yes                                     | **no**        | **no**    | a normal property                                    |
| `#name`     | yes                                     | **no**        | **no**    | truly hidden by JavaScript                           |
| `readonly`  | assign in the field or constructor only | read only     | read only | a normal, writable property                          |

The compiler's errors (here and below, the `file(line,col):` prefix is left out because your line numbers depend on how many comments you kept):

```
error TS2341: Property 'failed' is private and only accessible within class 'ErrorBudget'.
error TS2540: Cannot assign to 'service' because it is a read-only property.
error TS18013: Property '#total' is not accessible outside class 'ErrorBudget' because it has a private identifier.
```

### TypeScript `private` vs JavaScript `#private`

`private` is a promise the checker enforces; at runtime the property is ordinary. `#total` is a JavaScript feature: the runtime itself refuses access from outside the class.

```
1.3 keys: [ 'service', 'sloTarget', 'failed' ]
1.3 JSON: {"service":"checkout-api","sloTarget":0.999,"failed":1}
1.3 bracket access is allowed: 1
```

- `failed` (TypeScript `private`) shows up in `Object.keys` and `JSON.stringify`. Anything that logs or serialises the object sees it.
- `#total` doesn't appear anywhere.
- `budget['failed']` compiles: bracket access with a string literal is TypeScript's deliberate escape hatch for `private`. It doesn't work for `#total`.
- A file that contains `budget.#total` outside the class doesn't run at all. `tsx` reports `Private name "#total" must be declared in an enclosing class`.

**Which one to use?** `private` is the common choice in TypeScript code and reads well with parameter properties. Use `#private` when runtime privacy matters: secrets you never want logged, or a library whose users might poke at internals.

### Parameter properties

A modifier on a constructor parameter declares the field **and** assigns it:

```ts
constructor(
  readonly service: ServiceName,
  readonly sloTarget: number,
) {}
```

is shorthand for declaring `readonly service: ServiceName;` and `readonly sloTarget: number;` and writing `this.service = service; this.sloTarget = sloTarget;` in the constructor. Any of `public`, `private`, `protected` or `readonly` (or a combination such as `private readonly`) turns a parameter into a property. **Without a modifier, it's just a parameter**, and `this.service` doesn't exist.

Parameter properties generate code, so they are **not erasable**. `tsx` and `tsc` handle them; Node's own type stripping refuses:

```
SyntaxError [ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX]: TypeScript parameter property is not supported in strip-only mode
```

### What `tsc` emits

```sh
npx tsc sessions/09-classes-architecture/walkthrough/01-access-modifiers.ts --outDir dist/emit --module nodenext --target es2022
```

<!-- prettier-ignore -->
```js
class ErrorBudget {
    service;
    sloTarget;
    failed = 0; // TypeScript private: checked by tsc, a normal property at runtime
    #total = 0; // JavaScript #private: enforced by the runtime itself
    constructor(service, sloTarget) {
        this.service = service;
        this.sloTarget = sloTarget;
    }
    ...
```

`private` and `readonly` are gone; `#total` stays because it's JavaScript; the parameter properties became field declarations plus assignments.

### Walkthrough step 1 code

```ts
class ErrorBudget {
  private failed = 0; // TypeScript private: checked by tsc, a normal property at runtime
  #total = 0; // JavaScript #private: enforced by the runtime itself

  constructor(
    readonly service: ServiceName,
    readonly sloTarget: number,
  ) {}

  record(ok: boolean): void {
    this.#total += 1;
    if (!ok) this.failed += 1;
  }

  /** Share of the error budget still left, from 1 (untouched) down to 0 (spent) or below. */
  remaining(): number {
    const allowedFailures = this.#total * (1 - this.sloTarget);
    return allowedFailures === 0 ? 1 : 1 - this.failed / allowedFailures;
  }
}

const budget = new ErrorBudget('checkout-api', 0.999);
for (let i = 0; i < 2000; i += 1) budget.record(i !== 7); // one failure in 2000 requests
console.log(
  '1.1',
  budget.service,
  'budget left:',
  `${(budget.remaining() * 100).toFixed(1)}%`,
);
```

Output: `1.1 checkout-api budget left: 50.0%` (2000 requests at 99.9% allow 2 failures; 1 was used).

## 3. Abstract classes, `extends` and `protected` (code-along 2)

An **abstract class** is a class with holes. It can hold real code (fields, constructors, methods) and **abstract members**: declarations without a body that every subclass must provide. You can't create one with `new`.

The pattern below is the **template method**: the base class fixes the steps (`run()`: probe, apply the timeout, build the result) and leaves one step (`probe()`) to each subclass.

| Keyword               | Meaning                                                                              |
| --------------------- | ------------------------------------------------------------------------------------ |
| `abstract class X`    | `X` can't be instantiated; it may have abstract members                              |
| `abstract probe(): T` | No body here; every non-abstract subclass must implement it                          |
| `class Y extends X`   | `Y` inherits `X`'s code; at runtime this is a real JavaScript prototype chain        |
| `super(...)`          | Calls the parent constructor. Required before using `this` in a subclass constructor |
| `protected`           | Visible in `X` and its subclasses, not outside                                       |
| `override`            | Optional marker on a method that replaces a parent's method (code-along 4)           |

The compiler's errors (TRY 2.4a–c):

```
error TS2511: Cannot create an instance of an abstract class.
error TS2445: Property 'timeoutMs' is protected and only accessible within class 'HealthProbe' and its subclasses.
error TS2515: Non-abstract class 'TcpProbe' does not implement inherited abstract member probe from class 'HealthProbe'.
```

Unlike an interface, an abstract class **exists at runtime**: it's a real JavaScript class, so `instanceof HealthProbe` works. The `abstract` keyword itself is erased.

### Walkthrough step 2 code

```ts
interface ProbeOutcome {
  status: number;
  latencyMs: number;
}

abstract class HealthProbe {
  constructor(
    readonly service: ServiceName,
    protected readonly timeoutMs: number,
  ) {}

  /** What kind of probe this is, for the report. */
  abstract readonly kind: string;

  /** The one step that differs: actually probe the service. */
  protected abstract probe(): ProbeOutcome;

  /** The steps that never differ (a "template method"): probe, apply the timeout, build the result. */
  run(): HealthCheck {
    const outcome = this.probe();
    if (outcome.latencyMs > this.timeoutMs) {
      return { service: this.service, status: 0, latencyMs: this.timeoutMs };
    }
    return { service: this.service, ...outcome };
  }
}

class HttpProbe extends HealthProbe {
  readonly kind = 'http';

  constructor(
    service: ServiceName,
    timeoutMs: number,
    private readonly simulated: ProbeOutcome,
  ) {
    super(service, timeoutMs);
  }

  protected probe(): ProbeOutcome {
    return this.simulated;
  }
}

class TcpProbe extends HealthProbe {
  readonly kind = 'tcp';

  constructor(
    service: ServiceName,
    timeoutMs: number,
    private readonly connectMs: number | null, // null = connection refused
  ) {
    super(service, timeoutMs);
  }

  protected probe(): ProbeOutcome {
    if (this.connectMs === null) return { status: 0, latencyMs: 0 };
    return { status: 200, latencyMs: this.connectMs }; // a TCP connect has no status code; 200 means "connected"
  }
}

const probes: HealthProbe[] = [
  new HttpProbe('checkout-api', 1000, { status: 200, latencyMs: 123 }),
  new HttpProbe('inventory-api', 300, { status: 200, latencyMs: 412 }),
  new TcpProbe('payments-api', 1000, null),
];
```

Output:

```
2.3 http checkout-api   200 123 ms
2.3 http inventory-api    0 300 ms
2.3 tcp  payments-api     0 0 ms
2.3 abstract classes exist at runtime: true
```

Note the subclass constructors: `service` and `timeoutMs` have **no** modifier (they're passed on to `super`, which already declares them), while `simulated` has `private readonly` because only `HttpProbe` has it.

## 4. Interfaces, `implements` and constructor injection (code-along 3)

### `implements` vs `extends`

|                           | `implements Notifier`                                       | `extends ConsoleNotifier`                  |
| ------------------------- | ----------------------------------------------------------- | ------------------------------------------ |
| What you get              | Nothing. The checker compares your class with the interface | All of the parent's code                   |
| How many                  | As many interfaces as you like                              | One parent class                           |
| At runtime                | Erased                                                      | A real prototype chain                     |
| Error if you get it wrong | `TS2416` (wrong method type), `TS2420` (missing member)     | `TS2515` (abstract member not implemented) |

`implements` is optional. TypeScript is **structural**: any object with a `send(message: string): void` method _is_ a `Notifier`, whether or not its class says so. Writing `implements` moves the error to the class, where the mistake is, instead of to the place where the object is first used.

```
error TS2416: Property 'send' in type 'BadNotifier' is not assignable to the same property in base type 'Notifier'.
  Type '(message: number) => void' is not assignable to type '(message: string) => void'.
```

### Dependency injection through the constructor

**Before:** the `Pager` creates its own `new SystemClock()` and `new ConsoleNotifier()`. A test can't control the time or see what was sent.

**After:** the `Pager` receives them as constructor parameters, typed by **interfaces**. Whoever creates the `Pager` decides which clock and notifier it uses: the real ones in production, fakes in a test. That's all dependency injection is; no framework needed.

Once the constructor takes parameters, every `new Pager()` without them is an error: `TS2554: Expected 2-3 arguments, but got 0.` (2–3 because `quietMinutes` has a default.)

### Fakes

A fake is a tiny implementation of an interface, written for a test. Because typing is structural, a fake can be a class (`FakeClock`, which also has an `advance()` method the interface doesn't mention) or a plain object literal (`recorder`). A fake with the wrong shape is rejected: `{ now: () => '2026-12-17' }` gives `TS2322: Type 'string' is not assignable to type 'Date'.`

### Walkthrough step 3 code

```ts
interface Clock {
  now(): Date;
}

interface Notifier {
  send(message: string): void;
}

class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }
}

class ConsoleNotifier implements Notifier {
  send(message: string): void {
    console.log('3.2 [page]', message);
  }
}

class Pager {
  private readonly lastPaged = new Map<ServiceName, number>();

  constructor(
    private readonly clock: Clock,
    private readonly notifier: Notifier,
    private readonly quietMinutes = 15,
  ) {}

  /** Page about a service, unless we already paged about it in the last `quietMinutes`. */
  page(service: ServiceName, summary: string): boolean {
    const now = this.clock.now();
    const last = this.lastPaged.get(service);
    if (
      last !== undefined &&
      now.getTime() - last < this.quietMinutes * 60_000
    ) {
      return false;
    }
    this.lastPaged.set(service, now.getTime());
    this.notifier.send(`${now.toISOString()} ${service}: ${summary}`);
    return true;
  }
}

const live = new Pager(new SystemClock(), new ConsoleNotifier());
live.page('checkout-api', 'p95 latency above 300 ms'); // prints today's real time

class FakeClock implements Clock {
  constructor(private current: Date) {}
  now(): Date {
    return new Date(this.current);
  }
  advance(minutes: number): void {
    this.current = new Date(this.current.getTime() + minutes * 60_000);
  }
}

const sent: string[] = [];
const recorder: Notifier = {
  send(message) {
    sent.push(message);
  },
};
const clock = new FakeClock(new Date('2026-12-17T09:00:00.000Z'));
const pager = new Pager(clock, recorder);

console.log('3.3 first page:', pager.page('payments-api', '5xx above SLO'));
clock.advance(5);
console.log('3.3 5 min later:', pager.page('payments-api', '5xx above SLO'));
clock.advance(15);
console.log('3.3 20 min later:', pager.page('payments-api', '5xx above SLO'));
console.log('3.3 sent:', sent);
```

Output (the first line shows your own current time):

```
3.2 [page] 2026-12-17T05:51:09.101Z checkout-api: p95 latency above 300 ms
3.3 first page: true
3.3 5 min later: false
3.3 20 min later: true
3.3 sent: [
  '2026-12-17T09:00:00.000Z payments-api: 5xx above SLO',
  '2026-12-17T09:20:00.000Z payments-api: 5xx above SLO'
]
```

## 5. Composition over inheritance, and module boundaries (code-along 4)

### Composition

**Inheritance** (`DedupConsoleNotifier extends ConsoleNotifier`) adds behaviour to _one_ parent class. Want dedup on the audit log too? Another subclass. Dedup _and_ fan-out to two places? Another. The number of classes grows with every combination, and each subclass depends on its parent's internals.

**Composition** adds behaviour by _wrapping_ any object that implements an interface. `DedupNotifier` takes a `Notifier` and is a `Notifier`, so wrappers stack in any order, chosen when the program starts:

```ts
new DedupNotifier(new FanOutNotifier([new ConsoleNotifier('[slack]'), audit]));
```

| Inheritance (`extends`)                                                  | Composition (wrap an interface)                                            |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| Behaviour fixed when you write the class                                 | Behaviour chosen when you build the object                                 |
| Works for one parent class                                               | Works for anything that implements the interface                           |
| Subclass sees `protected` internals; parent changes can break it         | Wrapper sees only the public interface                                     |
| Good for: a real "is a kind of" with shared code (code-along 2's probes) | Good for: adding behaviour such as retry, dedup, logging, caching, fan-out |

`override` on `DedupConsoleNotifier.send` says "this replaces a parent method". It's optional here; the `noImplicitOverride` compiler option would make it required, so a typo in a method name can't silently add a new method instead.

### Module boundaries

A module's **public API** is what it exports. Inside `helpers/notify/`:

- `format.ts` has `squash()` (not exported: only that file can use it) and `stamp()` (exported, so the module's own files can share it).
- `notifiers.ts` exports the `Notifier` interface and two classes.
- `index.ts` is the front door. It re-exports only `Notifier`, `ConsoleNotifier` and `MemoryNotifier`. Code outside the folder imports from `./helpers/notify/index.js`.

```ts
// helpers/notify/index.ts
export type { Notifier } from './notifiers.js';
export { ConsoleNotifier, MemoryNotifier } from './notifiers.js';
```

With `verbatimModuleSyntax`, a re-exported type needs `export type` (otherwise `TS1205: Re-exporting a type when 'verbatimModuleSyntax' is enabled requires using 'export type'.`).

```
error TS2305: Module '"./helpers/notify/index.js"' has no exported member 'stamp'.
error TS2459: Module '"./helpers/notify/format.js"' declares 'squash' locally, but it is not exported.
```

**What TypeScript can't stop:** a deep import of something a file _does_ export (`import { stamp } from './helpers/notify/format.js'`) compiles. Inside one project, "import only from `index.ts`" is a team convention, enforced by review or a lint rule (ESLint's `no-restricted-imports`). For a published package, `"exports"` in its `package.json` makes the boundary real.

**Depend on interfaces, not concrete classes.** The same idea one level up: code that uses the module should name `Notifier` in its types, and only the "composition root" (the place that starts the program) names `ConsoleNotifier`.

### Walkthrough step 4 code

```ts
import {
  ConsoleNotifier,
  MemoryNotifier,
  type Notifier,
} from './helpers/notify/index.js';

class DedupConsoleNotifier extends ConsoleNotifier {
  private readonly seen = new Set<string>();

  override send(message: string): void {
    if (this.seen.has(message)) return;
    this.seen.add(message);
    super.send(message);
  }
}

class DedupNotifier implements Notifier {
  private readonly seen = new Set<string>();

  constructor(private readonly inner: Notifier) {}

  send(message: string): void {
    if (this.seen.has(message)) return;
    this.seen.add(message);
    this.inner.send(message);
  }
}

class FanOutNotifier implements Notifier {
  constructor(private readonly targets: readonly Notifier[]) {}

  send(message: string): void {
    for (const target of this.targets) target.send(message);
  }
}

const audit = new MemoryNotifier();
const notifier: Notifier = new DedupNotifier(
  new FanOutNotifier([new ConsoleNotifier('4.3 [slack]'), audit]),
);
notifier.send('checkout-api: p95 above 300 ms');
notifier.send('checkout-api: p95 above 300 ms'); // a repeat: dropped
notifier.send('payments-api: 5xx above SLO');
console.log('4.3 audit log:', audit.sent);
```

Output:

```
4.0 [slack] checkout-api: p95 above 300 ms
4.3 [slack] checkout-api: p95 above 300 ms
4.3 [slack] payments-api: 5xx above SLO
4.3 audit log: [ 'checkout-api: p95 above 300 ms', 'payments-api: 5xx above SLO' ]
```

## 6. The lab's architecture

```
            demo.ts (composition root: picks the concrete classes)
                │
                ▼
          IncidentService ──────── the rules: open, acknowledge, resolve
           │      │      │
   IncidentRepository  Clock  Notifier      ← ports.ts: interfaces only
           │      │      │
 InMemoryIncidentRepository  SystemClock  ConsoleNotifier   ← adapters.ts
```

- The **service** knows the rules and nothing about storage, time or delivery.
- The **ports** are interfaces: what the service needs.
- The **adapters** are classes that implement the ports. Tests swap in fakes; Session 12 could swap in a file-backed repository without touching the service.
- `index.ts` exports this public API and hides the legacy code.

---

## Recall questions

1. What's the difference between `private failed` and `#failed` at runtime? Name one way to see it.
2. What does `constructor(private readonly clock: Clock) {}` do that `constructor(clock: Clock) {}` doesn't?
3. Why does `node file.ts` refuse a file with parameter properties, when `tsx` runs it?
4. Can you write `new HealthProbe(...)` if `HealthProbe` is abstract? What does an abstract class give you that an interface doesn't?
5. `implements` vs `extends`: which one inherits code? Which one survives to runtime?
6. A test passes `{ now: () => new Date('2026-12-17T09:00:00.000Z') }` where a `Clock` is expected, without any class. Why does that compile?
7. You need retry, logging and dedup around a notifier, in different combinations per environment. Inheritance or composition? Why?
8. What decides a module's public API in TypeScript? What can't TypeScript stop?

<details><summary>Answers</summary>

1. `private` is a normal property at runtime (it shows in `Object.keys`, `JSON.stringify` and `budget['failed']`); `#failed` is hidden by JavaScript itself and doesn't show anywhere.
2. The modifier turns the parameter into a property: it declares `private readonly clock: Clock` and assigns `this.clock = clock`. Without a modifier it's only a constructor parameter.
3. Parameter properties generate code (the assignments), so they aren't erasable; Node's type stripping only deletes syntax. `tsx` (and `tsc`) transform them.
4. No: `TS2511: Cannot create an instance of an abstract class.` An abstract class can hold shared code (constructor, fields, a template method) and exists at runtime (`instanceof` works); an interface is only a shape and is erased.
5. `extends` inherits code and is a real JavaScript prototype chain. `implements` only asks the checker to compare the class with the interface and is erased.
6. Typing is structural: the object has a `now()` method returning a `Date`, which is everything `Clock` requires.
7. Composition: write each behaviour once as a wrapper that implements `Notifier` and takes a `Notifier`, then stack them per environment. With inheritance you'd need a subclass for each combination.
8. What each file exports, and what an `index.ts` re-exports. TypeScript can't stop a deep import of something a file does export; that's enforced by convention, lint rules, or `package.json` `"exports"` for a published package.

</details>
