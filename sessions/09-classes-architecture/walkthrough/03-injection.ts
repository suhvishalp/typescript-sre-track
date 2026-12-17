/**
 * Session 09 · Code-along 3 — Interfaces, implements and constructor injection
 *
 * Run it:    npm run lab -- 09 walk 3
 * Check it:  npm run typecheck
 *
 * The Pager below works, but it creates its own clock and notifier. A test can't control
 * the time or see what was sent. We'll turn its dependencies into constructor parameters.
 */

type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';

// STEP 3.1 — interfaces describe what the Pager NEEDS, not which class provides it.
// TODO: interface Clock {
//         now(): Date;
//       }
//
//       interface Notifier {
//         send(message: string): void;
//       }
// Then add `implements Clock` to SystemClock and `implements Notifier` to ConsoleNotifier.

class SystemClock {
  now(): Date {
    return new Date();
  }
}

class ConsoleNotifier {
  send(message: string): void {
    console.log('3.2 [page]', message);
  }
}

class Pager {
  private readonly lastPaged = new Map<ServiceName, number>();
  // STEP 3.2 — delete these three hard-wired fields and receive them through the constructor instead,
  //            typed by the INTERFACES:
  // TODO: constructor(
  //         private readonly clock: Clock,
  //         private readonly notifier: Notifier,
  //         private readonly quietMinutes = 15,
  //       ) {}
  private readonly clock = new SystemClock();
  private readonly notifier = new ConsoleNotifier();
  private readonly quietMinutes = 15;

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

// STEP 3.2 (continued) — the caller now chooses the dependencies:
// TODO: const live = new Pager(new SystemClock(), new ConsoleNotifier());
const live = new Pager();
live.page('checkout-api', 'p95 latency above 300 ms'); // prints today's real time

// STEP 3.3 — fakes for testing. Any object with the right shape will do (structural typing).
// TODO: class FakeClock implements Clock {
//         constructor(private current: Date) {}
//         now(): Date {
//           return new Date(this.current);
//         }
//         advance(minutes: number): void {
//           this.current = new Date(this.current.getTime() + minutes * 60_000);
//         }
//       }
//
//       const sent: string[] = [];
//       const recorder: Notifier = {
//         send(message) {
//           sent.push(message);
//         },
//       };
//       const clock = new FakeClock(new Date('2026-12-17T09:00:00.000Z'));
//       const pager = new Pager(clock, recorder);
//
//       console.log('3.3 first page:', pager.page('payments-api', '5xx above SLO'));
//       clock.advance(5);
//       console.log('3.3 5 min later:', pager.page('payments-api', '5xx above SLO'));
//       clock.advance(15);
//       console.log('3.3 20 min later:', pager.page('payments-api', '5xx above SLO'));
//       console.log('3.3 sent:', sent);

// TRY 3.4a — implements checks the class against the interface:
// class BadNotifier implements Notifier { send(message: number): void { console.log(message); } }
// TRY 3.4b — a fake with the wrong shape is rejected:
// new Pager({ now: () => '2026-12-17' }, recorder);
