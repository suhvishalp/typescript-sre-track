/**
 * Session 09 · Code-along 2 — Abstract classes, extends and protected
 *
 * Run it:    npm run lab -- 09 walk 2
 * Check it:  npm run typecheck
 *
 * Probes are simulated: no network, so the output is the same on every laptop.
 */

type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';

/** The course's health-check result. status 0 = no response. */
interface HealthCheck {
  service: string;
  status: number;
  latencyMs: number;
}

interface ProbeOutcome {
  status: number;
  latencyMs: number;
}

// STEP 2.1 — an abstract class: shared code plus a hole each subclass must fill.
// TODO: abstract class HealthProbe {
//         constructor(
//           readonly service: ServiceName,
//           protected readonly timeoutMs: number,
//         ) {}
//
//         abstract readonly kind: string;
//
//         protected abstract probe(): ProbeOutcome;
//
//         run(): HealthCheck {
//           const outcome = this.probe();
//           if (outcome.latencyMs > this.timeoutMs) {
//             return { service: this.service, status: 0, latencyMs: this.timeoutMs };
//           }
//           return { service: this.service, ...outcome };
//         }
//       }

// STEP 2.2 — a subclass extends the base, calls super(...), and fills in the abstract members.
// TODO: class HttpProbe extends HealthProbe {
//         readonly kind = 'http';
//
//         constructor(
//           service: ServiceName,
//           timeoutMs: number,
//           private readonly simulated: ProbeOutcome,
//         ) {
//           super(service, timeoutMs);
//         }
//
//         protected probe(): ProbeOutcome {
//           return this.simulated;
//         }
//       }

// STEP 2.3 — a second subclass, already written: uncomment it (select the lines, Ctrl+/ or Cmd+/) and read it.
// class TcpProbe extends HealthProbe {
//   readonly kind = 'tcp';
//
//   constructor(
//     service: ServiceName,
//     timeoutMs: number,
//     private readonly connectMs: number | null, // null = connection refused
//   ) {
//     super(service, timeoutMs);
//   }
//
//   protected probe(): ProbeOutcome {
//     if (this.connectMs === null) return { status: 0, latencyMs: 0 };
//     return { status: 200, latencyMs: this.connectMs }; // a TCP connect has no status code; 200 means "connected"
//   }
// }

// STEP 2.3 (continued) — one array, one type. Uncomment this block too, then run.
// const probes: HealthProbe[] = [
//   new HttpProbe('checkout-api', 1000, { status: 200, latencyMs: 123 }),
//   new HttpProbe('inventory-api', 300, { status: 200, latencyMs: 412 }),
//   new TcpProbe('payments-api', 1000, null),
// ];
// for (const probe of probes) {
//   const result = probe.run();
//   console.log(
//     '2.3',
//     probe.kind.padEnd(4),
//     result.service.padEnd(14),
//     String(result.status).padStart(3),
//     `${result.latencyMs} ms`,
//   );
// }
// console.log(
//   '2.3 abstract classes exist at runtime:',
//   probes[0] instanceof HealthProbe,
// );

// TRY 2.4a — an abstract class can't be instantiated:
// new HealthProbe('checkout-api', 1000);
// TRY 2.4b — protected members are visible to subclasses, not to the outside:
// console.log(probes[0]?.timeoutMs);
// TRY 2.4c — delete the probe() method from TcpProbe, then run npm run typecheck.

// Keeps lint quiet until you use these types. Delete this line when you are done.
export type { ServiceName, HealthCheck, ProbeOutcome };
