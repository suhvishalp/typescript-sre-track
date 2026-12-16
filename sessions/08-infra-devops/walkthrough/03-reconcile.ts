/**
 * Module 08 · Code-along 3 — Desired state, actual state, and the plan between them
 *
 * Run it:    npm run lab -- 08 walk 3
 *            npm run lab -- 08 walk 3 --apply
 * Check it:  npm run typecheck
 *
 * TRY lines are experiments: uncomment or change one, observe, then put it back.
 */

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
// TODO: type Step =
//         | { op: 'create'; host: string; ip: string }
//         | { op: 'update'; host: string; from: string; ip: string }
//         | { op: 'delete'; host: string };
// TODO: function diff(want: Records, have: Records): Step[]
//         for each [host, ip] of want: missing in have → create; different ip → update.
//         for each host of have.keys() not in want → delete.

// STEP 3.2 — Dry run: print the plan, change nothing.
// TODO: function describe(step: Step): string — switch on step.op:
//         create → `+ ${host} -> ${ip}`, update → `~ ${host} ${from} -> ${ip}`, delete → `- ${host}`.
// TODO: const steps = diff(desired, provider.records);
//       log '3.2 plan:' then '   ', describe(step) for each step.

// STEP 3.3 — Apply only when asked. Then plan again: a converged system plans nothing.
// TODO: async function applySteps(plan: Step[]): Promise<void>
//         delete → await provider.remove(host); otherwise await provider.upsert(host, ip).
// TODO: if (process.argv.includes('--apply')) {
//         await applySteps(steps); log `3.3 applied ${steps.length} steps (${provider.calls} API calls)`;
//         const again = diff(desired, provider.records); await applySteps(again);
//         log `3.3 second run: ${again.length} steps (${provider.calls} API calls in total)`;
//       } else log '3.3 dry run: nothing changed. Re-run with --apply.'

// TRY 3.2 — add a fourth op 'rename' to Step. Which function does the checker complain about?
