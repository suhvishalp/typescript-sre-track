import { existsSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const usage = [
  'Usage: npm run lab -- <01–12> <demo|test|walk> [arguments]',
  '',
  '  npm run lab -- 01 demo      run the session demo (src/demo.ts)',
  '  npm run lab -- 01 test      run the session acceptance checks',
  '  npm run lab -- 01 walk      list the code-along steps',
  '  npm run lab -- 01 walk 2    run code-along step 2',
].join('\n');

const [session, action = 'demo', ...args] = process.argv.slice(2);
const root = fileURLToPath(new URL('../', import.meta.url));
const folder = readdirSync(new URL('../sessions/', import.meta.url)).find(
  (name) => name.split('-')[0] === session,
);

function vitest(file, extra) {
  return ['node_modules/vitest/vitest.mjs', 'run', file, ...extra];
}

function walk([step, ...extra]) {
  const dir = `sessions/${folder}/walkthrough`;
  if (!existsSync(new URL(`../${dir}`, import.meta.url))) {
    console.error(`Session ${session} has no walkthrough folder.`);
    return undefined;
  }
  const steps = readdirSync(new URL(`../${dir}`, import.meta.url))
    .filter((name) => /^\d{2}-.+\.(ts|mjs)$/.test(name))
    .sort();
  if (!step) {
    console.log(`Code-along steps for ${folder}:`);
    for (const name of steps) console.log(`  ${name.slice(0, 2)}  ${name}`);
    console.log(`\nRun one with: npm run lab -- ${session} walk <step>`);
    return [];
  }
  const file = steps.find((name) => name.startsWith(step.padStart(2, '0')));
  if (!file) {
    console.error(`No step ${step} in ${dir}.`);
    return undefined;
  }
  if (file.endsWith('.mjs')) return [`${dir}/${file}`, ...extra];
  return file.endsWith('.test.ts')
    ? vitest(`${dir}/${file}`, extra)
    : ['--import', 'tsx', `${dir}/${file}`, ...extra];
}

const commands = folder && {
  demo: () => ['--import', 'tsx', `sessions/${folder}/src/demo.ts`, ...args],
  test: () => vitest(`sessions/${folder}/lab.test.ts`, args),
  walk: () => walk(args),
};

if (!commands || !Object.hasOwn(commands, action)) {
  console.error(usage);
  process.exitCode = 2;
} else {
  const command = commands[action]();
  if (command === undefined) process.exitCode = 2;
  else if (command.length > 0) {
    const result = spawnSync(process.execPath, command, {
      cwd: root,
      stdio: 'inherit',
    });
    if (result.error) console.error(result.error.message);
    process.exitCode = result.status ?? 1;
  }
}
