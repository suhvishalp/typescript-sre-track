/**
 * Module 03 · Code-along 1 — The process: argv, env, exit codes, stdout vs stderr
 *
 * Run it:    npm run lab -- 03 walk 1
 * Extra args: npm run lab -- 03 walk 1 --service payments-api -v
 * Check it:  npm run typecheck
 */
// STEP 1.3 needs this import. Uncomment it when you get there.
// import { parseArgs } from 'node:util';

// STEP 1.1 — argv: the raw words after the command.
// TODO: const userArgs = process.argv.slice(2);
//       Log '1.1 platform:' with process.platform and process.version.
//       Log '1.1 args:' with userArgs.

// STEP 1.2 — env: strings or undefined, never numbers.
// TODO: const deployEnv = process.env.DEPLOY_ENV ?? 'staging';
//       const rawTimeout = process.env.CHECK_TIMEOUT_MS ?? '500';
//       const timeoutMs = Number(rawTimeout);
//       If timeoutMs is not a positive integer: console.error a message
//       and set process.exitCode = 2 (do NOT call process.exit).
//       Log '1.2 env:' with deployEnv, timeoutMs and typeof timeoutMs.

// STEP 1.3 — parseArgs: flags with types, defaults and short aliases.
// TODO: const { values, positionals } = parseArgs({ args, options, allowPositionals: true })
//       args: userArgs, or ['--service', 'checkout-api', '-v', 'status'] when userArgs is empty
//       options:
//         service: { type: 'string', short: 's' }
//         verbose: { type: 'boolean', short: 'v', default: false }
//         top:     { type: 'string', default: '5' }
//       Hover `values`. Log '1.3 values:' and '· positionals:'.

// STEP 1.4 — stdout for data, stderr for diagnostics, exitCode for the verdict.
// TODO: process.on('exit', (code) => console.error(`1.4 [exit] code=${code}`));
//       If values.service is undefined: console.error a usage line, process.exitCode = 2.
//       Otherwise log `1.4 checking ${values.service}`.
//       Then log '1.4 still running after setting exitCode — output gets flushed'.

// TRY 1.3 — an unknown flag is an error, not a silent ignore:
// npm run lab -- 03 walk 1 --servise checkout-api

// TRY 1.4 — process.exit() stops immediately; the next line never prints.
// process.exit(3);
// console.log('you will not see this');

export {};
