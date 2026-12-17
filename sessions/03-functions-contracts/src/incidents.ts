/**
 * Session 03 · Lab 3 — type-safe incident functions
 *
 * Task 2: TODO 2a, 2b, 2c. Task 3: TODO 3a, 3b.
 * Every function compiles already, but returns the wrong thing. Replace each stub.
 */
import {
  type Clock,
  type Incident,
  type NewIncident,
  systemClock,
} from './model.js';

/** Display options for formatIncident. Every field is optional. */
export interface FormatOptions {
  /** Append the tags as #tag. Default: false. */
  showTags?: boolean;
  /** Cut longer titles to this many characters, ending in '…'. Default: 40. */
  maxTitle?: number;
}

// TODO 2a — open a new incident.
//   - make `clock` optional by giving it the default value `systemClock`
//   - severity defaults to 'minor', tags default to [] (use ??)
//   - status is 'open'; openedAt and updatedAt are both the time from ONE call to clock()
//   - don't set `assignee` at all
export function openIncident(
  id: string,
  input: NewIncident,
  clock: Clock,
): Incident {
  void clock;
  return {
    id,
    service: input.service,
    title: input.title,
    severity: 'critical',
    status: 'open',
    openedAt: '',
    updatedAt: '',
    assignee: undefined,
    tags: [],
  };
}

// TODO 2b — return a NEW incident with `assignee` set and `updatedAt` = clock().
//   Never change the incident passed in. Spread it: { ...incident, … }
export function assign(
  incident: Incident,
  assignee: string,
  clock: Clock = systemClock,
): Incident {
  void assignee;
  void clock;
  return incident;
}

// TODO 2c — add any number of tags (that's what `...tags` collects), skipping duplicates.
//   Keep the existing order and append new tags at the end. Return a new incident.
//   Hint: [...new Set([...incident.tags, ...tags])]
export function addTags(incident: Incident, ...tags: string[]): Incident {
  void tags;
  return incident;
}

// TODO 3a — one line of text per incident:
//   INC-1001 [major] checkout-api: <title> (open, unassigned)
//   INC-1001 [major] checkout-api: <title> (open, @dana) #p95 #deploy     ← with showTags: true
//   - destructure the options with defaults: { showTags = false, maxTitle = 40 }
//   - a title longer than maxTitle is cut to maxTitle - 1 characters, trailing spaces trimmed, then '…'
//   - tags are only added when showTags is true and there is at least one tag
export function formatIncident(
  incident: Incident,
  options: FormatOptions = {},
): string {
  void options;
  return incident.title;
}

// TODO 3b — parse durations such as '250ms', '30s', '5m', '2h' into milliseconds.
//   1. Add two overload signatures ABOVE this implementation:
//        parseDuration(text: string): number
//        parseDuration(texts: readonly string[]): number[]
//   2. Implement: a list → map each item through parseDuration; a string → match
//      /^(\d+)(ms|s|m|h)$/ and multiply. Anything else throws
//      new Error(`invalid duration: "${input}" (use a number and a unit: 250ms, 30s, 5m, 2h)`)
export function parseDuration(
  input: string | readonly string[],
): number | number[] {
  void input;
  return 0;
}
