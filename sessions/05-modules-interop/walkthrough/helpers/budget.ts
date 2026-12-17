// Error-budget helpers for code-along 1. You don't edit this file; you import from it.

/** The availability objective for every service in this course: 99.9%. */
export const SLO_TARGET = 0.999;

/** How much of a service's error budget a stretch of downtime used. */
export interface BudgetReport {
  service: string;
  allowedMinutes: number;
  usedMinutes: number;
  remainingMinutes: number;
}

/** Error budget over a window (default 30 days): the SLO allows (1 - 0.999) of the window as downtime. */
export function errorBudget(
  service: string,
  downtimeMinutes: number,
  days = 30,
): BudgetReport {
  const allowedMinutes =
    Math.round(days * 24 * 60 * (1 - SLO_TARGET) * 10) / 10;
  const remainingMinutes =
    Math.round((allowedMinutes - downtimeMinutes) * 10) / 10;
  return {
    service,
    allowedMinutes,
    usedMinutes: downtimeMinutes,
    remainingMinutes,
  };
}

/** The module's main job, so it is the default export: one line for the on-call channel. */
export default function formatBudget(report: BudgetReport): string {
  const percent = Math.round(
    (report.usedMinutes / report.allowedMinutes) * 100,
  );
  return `${report.service}: ${report.usedMinutes} of ${report.allowedMinutes} min used (${percent}%), ${report.remainingMinutes} min left`;
}
