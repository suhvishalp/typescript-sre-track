// Adapter: clocks. Finished. The domain only knows the Clock interface.
import type { Clock } from '../domain/index.js';

export const systemClock: Clock = { now: () => new Date() };

/** Always the same instant. Throws a RangeError for a value that isn't a date. */
export function fixedClock(iso: string): Clock {
  const instant = new Date(iso);
  if (Number.isNaN(instant.getTime())) {
    throw new RangeError(`not a valid date: ${JSON.stringify(iso)}`);
  }
  return { now: () => new Date(instant) };
}

/** OPSCTL_NOW=2026-12-17T15:00:00.000Z pins the time (tests, demos); otherwise the real clock. */
export function clockFromEnv(env: NodeJS.ProcessEnv): Clock {
  return env.OPSCTL_NOW ? fixedClock(env.OPSCTL_NOW) : systemClock;
}
