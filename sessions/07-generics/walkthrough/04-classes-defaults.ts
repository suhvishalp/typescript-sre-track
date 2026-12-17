/**
 * Session 07 · Code-along 4 — Generic classes, default type parameters,
 * and what happens when inference has nothing to go on  (trainer's finished version)
 *
 * Run it:    npm run lab -- 07 walk 4
 * Check it:  npm run typecheck
 */
import { incidents, type Incident } from './helpers/incidents.js';

// STEP 4.1 — a generic class: K and V are fixed when you create an instance.
// #entries is a JavaScript private field (TypeScript's `private` keyword is Session 09).
class TtlCache<K, V> {
  readonly #entries = new Map<K, { value: V; expiresAt: number }>();
  readonly ttlMs: number;
  readonly now: () => number;

  constructor(ttlMs: number, now: () => number) {
    this.ttlMs = ttlMs;
    this.now = now;
  }

  set(key: K, value: V): void {
    this.#entries.set(key, { value, expiresAt: this.now() + this.ttlMs });
  }

  get(key: K): V | undefined {
    const entry = this.#entries.get(key);
    if (entry === undefined) return undefined;
    if (this.now() >= entry.expiresAt) {
      this.#entries.delete(key);
      return undefined;
    }
    return entry.value;
  }
}

let fakeNow = 0; // a fake clock, so the output never depends on the real time
const clock = (): number => fakeNow;

const byId = new TtlCache<string, Incident>(60_000, clock);
const sample = incidents[1];
if (sample) byId.set(sample.id, sample);
console.log('4.1 cached:', byId.get('INC-1002')?.title);
fakeNow = 60_000;
console.log('4.1 after 60 s:', byId.get('INC-1002'));

// STEP 4.2 — when inference has nothing to go on.
// No constructor argument mentions K or V, so without <string, Incident> above
// TypeScript can only infer TtlCache<unknown, unknown>, and .title is an error.
// TRY 4.2 — uncomment, hover `guessed`, and read the error on .title.
// const guessed = new TtlCache(60_000, clock); console.log(guessed.get('INC-1002')?.title);

// new Map() with no arguments is Map<any, any>: anything goes, silently.
const loose = new Map();
loose.set(42, 'not an incident');
const strict = new Map<string, Incident>(); // say what you mean
console.log('4.2 loose size:', loose.size, 'strict size:', strict.size);
// TRY 4.2 — uncomment: the explicit type arguments catch the wrong key.
// strict.set(42, 'not an incident');

// STEP 4.3 — a default type parameter: E is Error unless you say otherwise.
type Result<T, E = Error> = { ok: true; value: T } | { ok: false; error: E };

function parseTtl(text: string): Result<number> {
  const ms = Number(text);
  if (!Number.isInteger(ms) || ms <= 0) {
    return {
      ok: false,
      error: new Error(`TTL must be a positive whole number, got '${text}'`),
    };
  }
  return { ok: true, value: ms };
}

type Lookup = Result<Incident, 'not-found'>; // a different E when you need one

function lookup(id: string): Lookup {
  const found = incidents.find((incident) => incident.id === id);
  return found ? { ok: true, value: found } : { ok: false, error: 'not-found' };
}

for (const text of ['30000', '30s']) {
  const parsed = parseTtl(text);
  console.log('4.3', parsed.ok ? parsed.value : parsed.error.message);
}
const miss = lookup('INC-9999');
console.log('4.3 lookup:', miss.ok ? miss.value.id : miss.error);
// TRY 4.3 — delete "= Error" from the Result type above: Result<number> is now an error.
