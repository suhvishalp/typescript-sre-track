/**
 * Module 07 · Code-along 2 — Time-based code: fake timers and injected clocks
 *
 * Run it:    npm run lab -- 07 walk 2
 * Check it:  npm run typecheck
 *
 * TRY lines are experiments: uncomment one, observe, then comment it out again.
 */
import { afterEach, expect, test, vi } from 'vitest';

// Given: a heartbeat watchdog. If no beat arrives for `staleAfterMs`, it calls onStale once.
export function createWatchdog(staleAfterMs: number, onStale: () => void) {
  let timer = setTimeout(onStale, staleAfterMs);
  return {
    beat(): void {
      clearTimeout(timer);
      timer = setTimeout(onStale, staleAfterMs);
    },
    stop(): void {
      clearTimeout(timer);
    },
  };
}

// Given: a token cache that reads the time through an injected clock.
export function createTokenCache(ttlMs: number, now: () => number = Date.now) {
  let token: { value: string; expiresAt: number } | undefined;
  return {
    set(value: string): void {
      token = { value, expiresAt: now() + ttlMs };
    },
    get(): string | undefined {
      return token && now() < token.expiresAt ? token.value : undefined;
    },
  };
}

afterEach(() => {
  vi.useRealTimers();
});

// STEP 2.0 — Given: stop() before the deadline means no alert.
test('given: a stopped watchdog never fires', () => {
  vi.useFakeTimers();
  const onStale = vi.fn();
  const dog = createWatchdog(30_000, onStale);
  dog.stop();
  vi.advanceTimersByTime(60_000);
  expect(onStale).not.toHaveBeenCalled();
});

// STEP 2.1 — vi.useFakeTimers: 30 seconds pass in 0 ms of real time.
// TODO: test('fires after 30 s without a heartbeat', () => { ... }):
//       vi.useFakeTimers(); const onStale = vi.fn(); createWatchdog(30_000, onStale);
//       vi.advanceTimersByTime(29_999) → expect onStale not called.
//       vi.advanceTimersByTime(1)      → expect onStale toHaveBeenCalledTimes(1).

// STEP 2.2 — Each beat pushes the deadline out again.
// TODO: test('a heartbeat resets the deadline', () => { ... }):
//       keep `const dog = createWatchdog(30_000, onStale)`.
//       advance 20_000, dog.beat(), advance 20_000 → not called yet.
//       advance 10_000 → called once.

// STEP 2.3 — vi.setSystemTime pins Date.now() too.
// TODO: test('Date.now follows the fake clock', () => { ... }):
//       vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-16T09:00:00.000Z'));
//       const cache = createTokenCache(60_000); cache.set('tok-abc');
//       advance 59_999 → cache.get() is 'tok-abc'. advance 1 → toBeUndefined().

// STEP 2.4 — Even simpler: inject the clock. No fake timers, no global state.
// TODO: test('an injected clock makes expiry a plain number', () => { ... }):
//       let nowMs = 1_000; const cache = createTokenCache(60_000, () => nowMs);
//       cache.set('tok-abc'); nowMs += 60_000; expect(cache.get()).toBeUndefined();

// TRY 2.1 — remove vi.useFakeTimers() from the 2.1 test and run it. Why does it fail at once
//          instead of waiting 30 seconds?
