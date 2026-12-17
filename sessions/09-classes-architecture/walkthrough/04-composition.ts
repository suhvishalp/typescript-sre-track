/**
 * Session 09 · Code-along 4 — Composition over inheritance, and module boundaries
 *
 * Run it:    npm run lab -- 09 walk 4
 * Check it:  npm run typecheck
 *
 * helpers/notify/ is a small module. Its index.ts is the front door: the public API.
 * Open helpers/notify/index.ts first and read it.
 */
// STEP 4.1 — add `MemoryNotifier` and `type Notifier` to this import when you need them.
import { ConsoleNotifier } from './helpers/notify/index.js';

// STEP 4.0 — the inheritance way: drop repeated messages by extending ConsoleNotifier.
// It works, but only for the console. Dedup the audit log too? Dedup AND send to two places?
// Each combination needs another subclass.
class DedupConsoleNotifier extends ConsoleNotifier {
  private readonly seen = new Set<string>();

  override send(message: string): void {
    if (this.seen.has(message)) return;
    this.seen.add(message);
    super.send(message);
  }
}

const viaInheritance = new DedupConsoleNotifier('4.0 [slack]');
viaInheritance.send('checkout-api: p95 above 300 ms');
viaInheritance.send('checkout-api: p95 above 300 ms'); // a repeat: dropped

// STEP 4.1 — a wrapper that HAS a Notifier (composition) and adds one behaviour: drop repeats.
// TODO: class DedupNotifier implements Notifier {
//         private readonly seen = new Set<string>();
//
//         constructor(private readonly inner: Notifier) {}
//
//         send(message: string): void {
//           if (this.seen.has(message)) return;
//           this.seen.add(message);
//           this.inner.send(message);
//         }
//       }

// STEP 4.2 — another wrapper: deliver every message to several notifiers.
// TODO: class FanOutNotifier implements Notifier {
//         constructor(private readonly targets: readonly Notifier[]) {}
//
//         send(message: string): void {
//           for (const target of this.targets) target.send(message);
//         }
//       }

// STEP 4.3 — compose the pieces at the edge of the program. Any Notifier fits in any slot.
// TODO: const audit = new MemoryNotifier();
//       const notifier: Notifier = new DedupNotifier(
//         new FanOutNotifier([new ConsoleNotifier('4.3 [slack]'), audit]),
//       );
//       notifier.send('checkout-api: p95 above 300 ms');
//       notifier.send('checkout-api: p95 above 300 ms'); // a repeat: dropped
//       notifier.send('payments-api: 5xx above SLO');
//       console.log('4.3 audit log:', audit.sent);

// STEP 4.4 — module boundaries. Each TRY is a checker experiment: uncomment, run npm run typecheck, comment back.
// TRY 4.4a — stamp() is not part of the public API, so the front door doesn't have it:
// import { stamp } from './helpers/notify/index.js';
// TRY 4.4b — squash() is not exported from its file at all:
// import { squash } from './helpers/notify/format.js';
// TRY 4.4c — a deep import of an exported helper compiles. Boundaries inside one project are a convention
//            (backed by lint rules, or package.json "exports" for a published package):
// import { stamp } from './helpers/notify/format.js';
