/**
 * Session 06 · Mini challenge — typed capacity and SLO calculations  (trainer's finished version)
 *
 * Test it:   npm run lab -- 06 test
 * Run it:    npm run lab -- 06 demo
 * Build it:  npx tsc -p sessions/06-foundations-workshop/workspace
 */

/** Request counts for one service over some window. */
export interface RequestCounts {
  readonly total: number;
  readonly failed: number;
}

/** The result of an availability calculation: a number only when there is one. */
export type Availability =
  | { readonly kind: 'measured'; readonly percent: number }
  | { readonly kind: 'no-traffic' }
  | { readonly kind: 'invalid'; readonly reason: string };

/** An availability SLO over a rolling window. */
export interface SloPolicy {
  /** The availability objective in percent, for example 99.9. */
  readonly objective: number;
  /** The length of the rolling window in days, for example 30. */
  readonly windowDays: number;
}

/** The course's SLO: 99.9% over 30 days. */
export const DEFAULT_POLICY: SloPolicy = { objective: 99.9, windowDays: 30 };

/** How much of the window's error budget is left. */
export interface ErrorBudget {
  /** Bad minutes the policy allows in the window (43.2 for 99.9% over 30 days). */
  readonly allowedMinutes: number;
  readonly spentMinutes: number;
  /** Negative when the budget is overspent. */
  readonly remainingMinutes: number;
  /** remainingMinutes as a percentage of allowedMinutes. Negative when overspent. */
  readonly remainingPercent: number;
  readonly exhausted: boolean;
}

export type BurnAlert = 'page' | 'ticket' | 'none';

/** How fast the budget is burning: 1 means exactly on budget for the window. */
export type BurnRate =
  | { readonly kind: 'rate'; readonly rate: number; readonly alert: BurnAlert }
  | { readonly kind: 'no-traffic' }
  | { readonly kind: 'invalid'; readonly reason: string };

/** Burn rates at or above these raise an alert (the common one-hour and six-hour thresholds). */
export const PAGE_BURN_RATE = 14.4;
export const TICKET_BURN_RATE = 6;

/** One disk usage measurement. */
export interface DiskSample {
  /** ISO 8601 time, for example '2026-12-01T00:00:00.000Z'. */
  readonly at: string;
  readonly usedGb: number;
}

const MINUTES_PER_DAY = 24 * 60;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

// TODO 1 — availability from request counts.
export function availability(counts: RequestCounts): Availability {
  const { total, failed } = counts;
  if (total < 0 || failed < 0) {
    return { kind: 'invalid', reason: 'counts cannot be negative' };
  }
  if (failed > total) {
    return {
      kind: 'invalid',
      reason: `failed (${failed}) is more than total (${total})`,
    };
  }
  if (total === 0) return { kind: 'no-traffic' };
  return { kind: 'measured', percent: ((total - failed) / total) * 100 };
}

// TODO 2 — the error budget left in the window.
export function errorBudget(
  badMinutes: number,
  policy: SloPolicy = DEFAULT_POLICY,
): ErrorBudget {
  const allowedMinutes =
    (policy.windowDays * MINUTES_PER_DAY * (100 - policy.objective)) / 100;
  const remainingMinutes = allowedMinutes - badMinutes;
  return {
    allowedMinutes,
    spentMinutes: badMinutes,
    remainingMinutes,
    remainingPercent: (remainingMinutes / allowedMinutes) * 100,
    exhausted: remainingMinutes <= 0,
  };
}

// TODO 3 — the burn rate, built on availability().
export function burnRate(
  counts: RequestCounts,
  policy: SloPolicy = DEFAULT_POLICY,
): BurnRate {
  const measured = availability(counts);
  switch (measured.kind) {
    case 'no-traffic':
    case 'invalid':
      return measured;
    case 'measured': {
      const rate = (100 - measured.percent) / (100 - policy.objective);
      const alert: BurnAlert =
        rate >= PAGE_BURN_RATE
          ? 'page'
          : rate >= TICKET_BURN_RATE
            ? 'ticket'
            : 'none';
      return { kind: 'rate', rate, alert };
    }
  }
}

// TODO 4 — days until the disk is full, or null when we can't tell or it isn't growing.
export function daysUntilFull(
  sizeGb: number,
  samples: readonly DiskSample[],
): number | null {
  const first = samples[0];
  const last = samples.at(-1);
  if (first === undefined || last === undefined || first === last) return null;
  if (last.usedGb >= sizeGb) return 0;
  const days = (Date.parse(last.at) - Date.parse(first.at)) / MS_PER_DAY;
  if (!(days > 0)) return null;
  const gbPerDay = (last.usedGb - first.usedGb) / days;
  if (gbPerDay <= 0) return null;
  return (sizeGb - last.usedGb) / gbPerDay;
}
