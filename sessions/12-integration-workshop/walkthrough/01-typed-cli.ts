/**
 * Session 12 · Code-along 1 — A typed CLI: strings in, one typed command out
 *
 * Run it (from the repo root):
 *   npm run lab -- 12 walk 1 status
 *   npm run lab -- 12 walk 1 status --service payments-api --json
 *   npm run lab -- 12 walk 1 budget --target 99.9
 *   npm run lab -- 12 walk 1 budget --target 120        a usage error
 * See the exit code straight after:  echo $?   (PowerShell: $LASTEXITCODE)
 */
import { parseArgs } from 'node:util';

type ServiceName = 'checkout-api' | 'inventory-api' | 'payments-api';
const SERVICES: readonly ServiceName[] = [
  'checkout-api',
  'inventory-api',
  'payments-api',
];

interface HealthCheck {
  service: ServiceName;
  status: number;
  latencyMs: number;
}

const checks: readonly HealthCheck[] = [
  { service: 'checkout-api', status: 200, latencyMs: 123 },
  { service: 'inventory-api', status: 200, latencyMs: 412 },
  { service: 'payments-api', status: 503, latencyMs: 87 },
];

function isServiceName(value: string): value is ServiceName {
  return SERVICES.some((name) => name === value);
}

function verdict(check: HealthCheck): string {
  if (check.status >= 500) return 'DOWN';
  return check.latencyMs > 300 ? 'SLOW' : 'OK';
}

// STEP 1.1 — typed options: parseArgs infers the type of `values` from the options object.
//            Hover `values` on the return line. parseArgs throws on an unknown option; we turn that into data.
function readArgs(argv: string[]) {
  try {
    const { values, positionals } = parseArgs({
      args: argv,
      allowPositionals: true,
      // TODO: options: {
      //         service: { type: 'string' },
      //         target: { type: 'string' },
      //         json: { type: 'boolean', default: false },
      //       },
    });
    return { ok: true as const, values, positionals };
  } catch (error) {
    return {
      ok: false as const,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

// TRY 1.1 — delete `default: false` from json and hover `values` again. Then try { type: 'number' }.

// STEP 1.1 — what does parseArgs give you? Run it with and without the options typed.
console.log('1.1 raw:', JSON.stringify(readArgs(process.argv.slice(2))));

// STEP 1.2 — the parsed command is a discriminated union. After parsing, nothing handles raw strings.
// TODO: type Command =
//         | { kind: 'status'; service: ServiceName | undefined; json: boolean }
//         | { kind: 'budget'; target: number }
//         | { kind: 'help' };
//
//       type Parsed = { ok: true; command: Command } | { ok: false; error: string };
//
//       function parseCommand(argv: string[]): Parsed {
//         const args = readArgs(argv);
//         if (!args.ok) return args;
//         const [name] = args.positionals;
//
//         if (name === undefined || name === 'help') {
//           return { ok: true, command: { kind: 'help' } };
//         }
//         if (name === 'status') {
//           const service = args.values.service;
//           if (service !== undefined && !isServiceName(service)) {
//             return { ok: false, error: `unknown service "${service}"` };
//           }
//           return { ok: true, command: { kind: 'status', service, json: args.values.json } };
//         }
//         if (name === 'budget') {
//           const target = Number(args.values.target);
//           if (!(target > 0 && target < 100)) {
//             return { ok: false, error: '--target must be a percentage, e.g. 99.9' };
//           }
//           return { ok: true, command: { kind: 'budget', target } };
//         }
//         return { ok: false, error: `unknown command "${name}"` };
//       }

// STEP 1.3 — exit codes are a type too, and the dispatch is an exhaustive switch over the union.
// TODO: type ExitCode = 0 | 1 | 2; // 0 ok · 1 something is down · 2 usage error
//
//       function run(command: Command): ExitCode {
//         switch (command.kind) {
//           case 'status': {
//             const selected = checks.filter(
//               (check) => command.service === undefined || check.service === command.service,
//             );
//             if (command.json) {
//               console.log(JSON.stringify(selected));
//             } else {
//               for (const check of selected) {
//                 console.log('1.3', check.service.padEnd(14), String(check.status),
//                   `${check.latencyMs} ms`.padStart(6), verdict(check));
//               }
//             }
//             return selected.some((check) => check.status >= 500) ? 1 : 0;
//           }
//           case 'budget': {
//             const minutes = (1 - command.target / 100) * 30 * 24 * 60;
//             console.log(`1.3 error budget at ${command.target}%: ${minutes.toFixed(1)} minutes per 30 days`);
//             return 0;
//           }
//           case 'help':
//             console.log('1.3 usage: status [--service <name>] [--json] | budget --target <percent> | help');
//             return 0;
//           default: {
//             const unreachable: never = command;
//             return unreachable;
//           }
//         }
//       }
//
//       function main(argv: string[]): ExitCode {
//         const parsed = parseCommand(argv);
//         if (!parsed.ok) {
//           console.error('1.3 usage error:', parsed.error);
//           return 2;
//         }
//         return run(parsed.command);
//       }
//
//       Then replace the "1.1 raw" console.log line above with:
//       process.exitCode = main(process.argv.slice(2));

// TRY 1.4 — add | { kind: 'silence'; service: ServiceName } to Command. Which line stops compiling, and why?

// Keeps lint quiet until you use these. Delete this line in step 1.3.
void [checks, isServiceName, verdict];
