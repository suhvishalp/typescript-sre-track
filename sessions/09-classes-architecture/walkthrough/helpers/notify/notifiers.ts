import { stamp } from './format.js';

/** Anything that can deliver a one-line message to humans. */
export interface Notifier {
  send(message: string): void;
}

/** Prints each message to the terminal, after a label such as '[slack]'. */
export class ConsoleNotifier implements Notifier {
  constructor(private readonly label: string) {}

  send(message: string): void {
    console.log(stamp(this.label, message));
  }
}

/** Keeps every message in memory: an audit log, or a fake for tests. */
export class MemoryNotifier implements Notifier {
  readonly sent: string[] = [];

  send(message: string): void {
    this.sent.push(message);
  }
}
