/**
 * Module 07 · Code-along 3 — Structured JSON logs
 *
 * Run it:    npm run lab -- 07 walk 3
 * Check it:  npm run typecheck
 *
 * TRY lines are experiments: uncomment one, observe, then comment it out again.
 */

export type Level = 'debug' | 'info' | 'warn' | 'error';
export type Fields = Record<string, unknown>;

export interface Logger {
  debug(message: string, fields?: Fields): void;
  info(message: string, fields?: Fields): void;
  warn(message: string, fields?: Fields): void;
  error(message: string, fields?: Fields): void;
  child(fields: Fields): Logger;
}

export interface LoggerOptions {
  level: Level;
  sink?: (line: string) => void;
  clock?: () => Date;
  base?: Fields;
}

// Given: a fixed clock so every run prints the same timestamps.
export const fixedClock = () => new Date('2026-12-16T09:00:00.000Z');

// STEP 3.1 — A plain string vs one JSON object per line.
// TODO: console.log('3.1 text :', 'payment failed for req-7f3a after 2 retries').
// TODO: console.log('3.1 json :', JSON.stringify({ level: 'error', msg: 'payment failed',
//       requestId: 'req-7f3a', retries: 2 })). Which one can you filter with jq?

// STEP 3.2 — Levels: a number per level, drop anything below the threshold.
// TODO: const LEVELS: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };

// STEP 3.4 — (type this when we reach 3.4) Redaction: never write secrets, however deep.
// TODO: const SECRET_KEY = /^(authorization|password|token|secret|api[-_]?key)$/i;
// TODO: export function redact(value: unknown): unknown
//       arrays → value.map(redact)
//       objects (not null) → Object.fromEntries(Object.entries(value).map(([key, inner]) =>
//         [key, SECRET_KEY.test(key) ? '[REDACTED]' : redact(inner)]))
//       anything else → return value

// TODO: export function createLogger(options: LoggerOptions): Logger
//   - destructure: level, sink = (line: string) => console.log(line), clock = () => new Date(), base = {}
//   - const write = (at: Level, message: string, fields: Fields = {}): void => {
//       if LEVELS[at] < LEVELS[level] return;
//       const record = { time: clock().toISOString(), level: at, msg: message, ...base, ...fields };
//       sink(JSON.stringify(record));      ← at 3.4 change to JSON.stringify(redact(record))
//     }
//   - return { debug: (message, fields) => write('debug', message, fields), ...info, warn, error,
//              child: (fields) => createLogger({ level, sink, clock, base: { ...base, ...fields } }) }
//     (STEP 3.3 is the child line)

// TODO: const log = createLogger({ level: 'info', clock: fixedClock, base: { service: 'checkout-api' } });
//       log.debug('cache miss', { key: 'cart:42' });
//       log.info('server started', { port: 8080 });
//       log.warn('slow dependency', { dependency: 'payments-api', durationMs: 812 });
//       Which line is missing from the output, and why?

// TRY 3.2 — uncomment (after createLogger exists): what does the checker say?
// createLogger({ level: 'verbose' });

// STEP 3.3 — Child loggers carry the request id so you can grep one request end to end.
// TODO: const requestLog = log.child({ requestId: 'req-7f3a', path: '/checkout' });
//       requestLog.info('request received');
//       requestLog.error('payment failed', { status: 502, attempt: 2 });

// STEP 3.4 — Redaction in action.
// TODO: requestLog.info('calling payments-api', {
//         headers: { Authorization: 'Bearer s3cr3t-token', 'x-request-id': 'req-7f3a' },
//         body: { amountCents: 3750, card: { token: 'tok_visa_4242' } },
//       });
//       Run it BEFORE adding redact() to write(). Then add it and run again.
