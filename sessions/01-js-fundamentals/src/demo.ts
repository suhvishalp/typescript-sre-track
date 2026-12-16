import { readFileSync } from 'node:fs';
import { parseLogLine, summarize, type LogEntry } from './log-line.js';

const file = new URL('../fixtures/access.log', import.meta.url);
const lines = readFileSync(file, 'utf8').split('\n');

const entries: LogEntry[] = [];
const rejected: string[] = [];
for (const line of lines) {
  if (line.trim() === '') continue;
  const entry = parseLogLine(line);
  if (entry) entries.push(entry);
  else rejected.push(line);
}

console.log(`parsed ${entries.length} lines, rejected ${rejected.length}`);
for (const line of rejected) console.log(`  rejected: ${line}`);
console.log(summarize(entries));
