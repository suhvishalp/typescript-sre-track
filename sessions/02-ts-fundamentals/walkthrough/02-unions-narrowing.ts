/**
 * Module 02 · Code-along 2 — Literal unions, discriminated unions, narrowing
 *
 * Run it:    npm run lab -- 02 walk 2
 * Check it:  npm run typecheck
 */

// STEP 2.1 — A literal union lists every allowed value.
// TODO: type Health = 'healthy' | 'degraded' | 'down';
//       let state: Health = 'healthy'; then state = 'degraded'; log '2.1', state.

// TRY 2.1 — uncomment: a value outside the union.
// state = 'ok';

// STEP 2.2 — A discriminated union: one shared `kind` field tells the shapes apart.
// TODO: type ProbeResult =
//         | { kind: 'http'; status: number; latencyMs: number }
//         | { kind: 'tcp'; connected: boolean }
//         | { kind: 'dns'; addresses: string[] };
//       const probes: ProbeResult[] = [
//         { kind: 'http', status: 503, latencyMs: 41 },
//         { kind: 'tcp', connected: true },
//         { kind: 'dns', addresses: [] },
//       ];
//       Log '2.2', probes.length.

// TRY 2.2 — uncomment: mix up two shapes.
// const wrong: ProbeResult = { kind: 'tcp', status: 200 };

// STEP 2.3 — Narrowing: after checking `kind`, the checker knows the shape.
// TODO: function isHealthy(probe: ProbeResult): boolean
//         http → status < 500 · tcp → connected · dns → at least one address.
//       Hover `probe` inside each branch. Log '2.3', probes.map(isHealthy).

// STEP 2.4 — `never` makes a forgotten case a compile error.
// TODO: function assertNever(value: never): never — throw an Error naming the value.
// TODO: function exitCodeFor(health: Health): 0 | 1 | 2 — a switch with
//       healthy → 0 (OK), degraded → 1 (WARNING), down → 2 (CRITICAL),
//       default → return assertNever(health).
//       Log '2.4', exitCodeFor('healthy'), exitCodeFor('down').

// TRY 2.4 — add | 'maintenance' to Health in STEP 2.1, then run typecheck. Read the error.

export {};
