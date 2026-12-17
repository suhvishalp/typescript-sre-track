/**
 * Session 06 · Mini challenge — typed capacity and SLO calculations
 *
 * Test it:   npm run lab -- 06 test
 * Run it:    npm run lab -- 06 demo
 * Build it:  npx tsc -p sessions/06-foundations-workshop/workspace
 *
 * The types are finished. The four functions are stubs that compile but return the wrong answer.
 * Replace each stub body, guided by its TODO. Use narrowing, not `as` or `!`.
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

// TODO 1 — availability from request counts. Check in this order:
//   - total or failed is negative  → { kind: 'invalid', reason: 'counts cannot be negative' }
//   - failed is more than total    → { kind: 'invalid', reason: <say which numbers are wrong> }
//   - total is 0                   → { kind: 'no-traffic' }
//   - otherwise                    → { kind: 'measured', percent: (total - failed) / total * 100 }
export function availability(counts: RequestCounts): Availability {
  void counts;
  return { kind: 'no-traffic' };
}

// TODO 2 — the error budget left in the window.
//   allowedMinutes   = windowDays * MINUTES_PER_DAY * (100 - objective) / 100   (43.2 for the default)
//   spentMinutes     = badMinutes
//   remainingMinutes = allowedMinutes - badMinutes                (can go negative)
//   remainingPercent = remainingMinutes / allowedMinutes * 100
//   exhausted        = remainingMinutes <= 0
export function errorBudget(
  badMinutes: number,
  policy: SloPolicy = DEFAULT_POLICY,
): ErrorBudget {
  void badMinutes;
  void policy;
  void MINUTES_PER_DAY;
  return {
    allowedMinutes: 0,
    spentMinutes: 0,
    remainingMinutes: 0,
    remainingPercent: 0,
    exhausted: false,
  };
}

// TODO 3 — the burn rate, built on availability(counts).
//   Switch on the availability result's kind:
//   - 'no-traffic' and 'invalid' → return that result unchanged (why does that compile?)
//   - 'measured' → rate = (100 - percent) / (100 - policy.objective)
//                  alert = 'page' at PAGE_BURN_RATE or more, 'ticket' at TICKET_BURN_RATE or more, else 'none'
//                  → { kind: 'rate', rate, alert }
export function burnRate(
  counts: RequestCounts,
  policy: SloPolicy = DEFAULT_POLICY,
): BurnRate {
  void counts;
  void policy;
  return { kind: 'no-traffic' };
}

// TODO 4 — days until the disk is full, or null when we can't tell or it isn't growing.
//   Use the first and the last sample (samples[0] and samples.at(-1): both may be undefined).
//   - fewer than two samples               → null
//   - last.usedGb is already >= sizeGb     → 0
//   - days between them (Date.parse(…) / MS_PER_DAY) is not more than 0 → null
//   - gbPerDay = (last.usedGb - first.usedGb) / days; not more than 0   → null
//   - otherwise                            → (sizeGb - last.usedGb) / gbPerDay
export function daysUntilFull(
  sizeGb: number,
  samples: readonly DiskSample[],
): number | null {
  void sizeGb;
  void samples;
  void MS_PER_DAY;
  return null;
}
