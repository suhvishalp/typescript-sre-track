/**
 * Module 08 · Code-along 4 — The CI gate and a packaged CLI
 *
 * Run it:    npm run lab -- 08 walk 4
 * Check it:  npm run typecheck
 *
 * TRY lines are experiments: uncomment or change one, observe, then put it back.
 */
// TODO (STEP 4.1): import { execFile } from 'node:child_process';
//                  import { promisify } from 'node:util';
//                  const run = promisify(execFile);
// TODO (STEP 4.2): import { chmod, mkdtemp, rm, writeFile } from 'node:fs/promises';
//                  import { tmpdir } from 'node:os';
//                  import { join } from 'node:path';

// Given: four pretend pipeline stages. Each is a tiny Node script; `lint` fails.
export const stages = [
  { name: 'typecheck', script: 'console.log("0 errors")' },
  {
    name: 'lint',
    script: 'console.error("1 problem: no-unused-vars"); process.exit(1)',
  },
  { name: 'test', script: 'console.log("28 passed")' },
  { name: 'build', script: 'console.log("wrote dist/")' },
] as const;

// STEP 4.1 — A gate runs stages in order and stops at the first failure, like `a && b && c`.
// TODO: async function gate(): Promise<number> — for each stage:
//         try { const { stdout } = await run(process.execPath, ['-e', stage.script]);
//               log `4.1 ok    ${stage.name}: ${stdout.trim()}` }
//         catch (error) { const failed = error as { code?: number; stderr?: string };
//               log `4.1 FAIL  ${stage.name} (exit ${failed.code}): ${failed.stderr?.trim()}`;
//               return failed.code ?? 1; }
//       After the loop return 0.
// TODO: const exitCode = await gate();
//       log '4.1 gate exit code:', exitCode, '(CI marks the job red when this is not 0)'.

// STEP 4.2 — A packaged CLI: one JavaScript file with a shebang, marked executable.
// TODO: const dir = await mkdtemp(join(tmpdir(), 'opsctl-'));  then try { ... } finally { rm dir }.
//       Inside: const cli = join(dir, 'opsctl.js'); write two lines + '\n':
//         '#!/usr/bin/env node'
//         'console.log(`opsctl 1.0.0 on Node ${process.version}, source maps: ${process.sourceMapsEnabled}`);'
//       await chmod(cli, 0o755);
//       log '4.2', (await run(process.execPath, [cli])).stdout.trim().

// STEP 4.3 — --enable-source-maps: stack traces point at your .ts lines, not the built .js.
// TODO: (inside the same try) const withMaps = await run(process.execPath, ['--enable-source-maps', cli]);
//       log '4.3', withMaps.stdout.trim().

// TRY 4.2 — on macOS/Linux, run the file directly: replace run(process.execPath, [cli]) with run(cli, []).
