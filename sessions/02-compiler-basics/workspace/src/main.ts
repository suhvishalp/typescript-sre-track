// Read the access log and the thresholds, then print the report.
// Run it from the workspace folder: npx tsx src/main.ts
import { readFileSync } from 'node:fs';
import { parseThresholds } from './config.js';
import { type LogEntry, parseLine } from './log-line.js';
import { formatReport } from './report.js';
import { summarize } from './summary.js';

const logText = readFileSync(
  new URL('../fixtures/access.log', import.meta.url),
  'utf8',
);
const lines = logText.split(/\r?\n/).filter((line) => line.trim() !== '');

const entries: LogEntry[] = [];
let rejected = 0;
for (const line of lines) {
  const entry = parseLine(line);
  if (entry === null) rejected++;
  else entries.push(entry);
}

const thresholds = parseThresholds(
  readFileSync(new URL('../fixtures/thresholds.json', import.meta.url), 'utf8'),
);

console.log(
  `${lines.length} lines: ${entries.length} parsed, ${rejected} rejected`,
);
for (const line of formatReport(summarize(entries), thresholds)) {
  console.log(line);
}
