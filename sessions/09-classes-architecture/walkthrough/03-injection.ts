/**
 * Session 09 · Code-along 3 — Interfaces, implements and constructor injection  (trainer's finished version)
 *
 * Run it:    npm run lab -- 09 walk 3
 * Check it:  npm run typecheck
 */

type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';

// STEP 3.1 — interfaces describe what the Pager NEEDS, not which class provides it.
interface Clock {
  now(): Date;
}

interface Notifier {
  send(message: string): void;
}

// `implements` asks the checker to compare the class against the interface. It generates no code.
class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }
}

class ConsoleNotifier implements Notifier {
  send(message: string): void {
    console.log('3.2 [page]', message);
  }
}

// STEP 3.2 — the Pager receives its dependencies through the constructor; it never creates them.
class Pager {
  private readonly lastPaged = new Map<ServiceName, number>();

  constructor(
    private readonly clock: Clock,
    private readonly notifier: Notifier,
    private readonly quietMinutes = 15,
  ) {}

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

const live = new Pager(new SystemClock(), new ConsoleNotifier());
live.page('checkout-api', 'p95 latency above 300 ms'); // prints today's real time

// STEP 3.3 — fakes for testing. Any object with the right shape will do (structural typing).
class FakeClock implements Clock {
  constructor(private current: Date) {}
  now(): Date {
    return new Date(this.current);
  }
  advance(minutes: number): void {
    this.current = new Date(this.current.getTime() + minutes * 60_000);
  }
}

const sent: string[] = [];
const recorder: Notifier = {
  send(message) {
    sent.push(message);
  },
};
const clock = new FakeClock(new Date('2026-12-17T09:00:00.000Z'));
const pager = new Pager(clock, recorder);

console.log('3.3 first page:', pager.page('payments-api', '5xx above SLO'));
clock.advance(5);
console.log('3.3 5 min later:', pager.page('payments-api', '5xx above SLO'));
clock.advance(15);
console.log('3.3 20 min later:', pager.page('payments-api', '5xx above SLO'));
console.log('3.3 sent:', sent);

// TRY 3.4a — implements checks the class against the interface:
// class BadNotifier implements Notifier { send(message: number): void { console.log(message); } }
// TRY 3.4b — a fake with the wrong shape is rejected:
// new Pager({ now: () => '2026-12-17' }, recorder);
