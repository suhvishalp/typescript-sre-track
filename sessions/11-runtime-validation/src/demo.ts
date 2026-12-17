/**
 * Session 11 · Lab 10 demo — feed the fixtures through the lab code
 *
 * Run it:  npm run lab -- 11 demo
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parseOnCallConfig } from './config.js';
import { handleWebhook } from './webhook.js';

const fixtures = path.join(import.meta.dirname, '..', 'fixtures');

function readJson(name: string): unknown {
  return JSON.parse(readFileSync(path.join(fixtures, name), 'utf8'));
}

for (const name of ['webhook-firing.json', 'webhook-malformed.json']) {
  const response = handleWebhook(readJson(name));
  console.log(`POST /alerts  ${name}  →  ${response.status}`);
  console.log(JSON.stringify(response.body, null, 2));
}

for (const name of ['oncall.json', 'oncall-broken.json']) {
  const result = parseOnCallConfig(readJson(name));
  console.log(`config  ${name}  →`, result.ok ? result.value : result.error);
}
