// opsctl — the entry point. Finished: nothing to change in this file.
//
//   npx tsx sessions/12-integration-workshop/src/opsctl.ts incident list
//
// Everything interesting happens in main(); this file only touches the process: argv, env, stdout, exit code.
import { main } from './cli/main.js';

const output = await main(process.argv.slice(2), process.env);
for (const line of output.stdout) console.log(line);
for (const line of output.stderr) console.error(line);
process.exitCode = output.exitCode;
