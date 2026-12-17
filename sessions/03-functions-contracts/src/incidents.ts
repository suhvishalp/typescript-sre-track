/**
 * Session 03 · Lab 3 — type-safe incident functions  (trainer's finished version)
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

// TODO 2a (done) — defaults: severity 'minor', tags [], clock systemClock.
export function openIncident(
  id: string,
  input: NewIncident,
  clock: Clock = systemClock,
): Incident {
  const now = clock();
  return {
    id,
    service: input.service,
    title: input.title,
    severity: input.severity ?? 'minor',
    status: 'open',
    openedAt: now,
    updatedAt: now,
    tags: input.tags ?? [],
  };
}

// TODO 2b (done) — return a NEW incident; never change the one passed in.
export function assign(
  incident: Incident,
  assignee: string,
  clock: Clock = systemClock,
): Incident {
  return { ...incident, assignee, updatedAt: clock() };
}

// TODO 2c (done) — a rest parameter: any number of tags, no duplicates.
export function addTags(incident: Incident, ...tags: string[]): Incident {
  return { ...incident, tags: [...new Set([...incident.tags, ...tags])] };
}

// TODO 3a (done) — destructure the options object with defaults.
export function formatIncident(
  incident: Incident,
  { showTags = false, maxTitle = 40 }: FormatOptions = {},
): string {
  const title =
    incident.title.length > maxTitle
      ? `${incident.title.slice(0, maxTitle - 1).trimEnd()}…`
      : incident.title;
  const owner =
    incident.assignee === undefined ? 'unassigned' : `@${incident.assignee}`;
  const tags =
    showTags && incident.tags.length > 0
      ? ` ${incident.tags.map((tag) => `#${tag}`).join(' ')}`
      : '';
  return `${incident.id} [${incident.severity}] ${incident.service}: ${title} (${incident.status}, ${owner})${tags}`;
}

/** Milliseconds in one unit. */
function unitMs(unit: string | undefined): number {
  switch (unit) {
    case 'ms':
      return 1;
    case 's':
      return 1_000;
    case 'm':
      return 60_000;
    case 'h':
      return 3_600_000;
    default:
      throw new Error(`unknown unit: ${unit}`);
  }
}

// TODO 3b (done) — overloads: one duration in, one number out; a list in, a list out.
export function parseDuration(text: string): number;
export function parseDuration(texts: readonly string[]): number[];
export function parseDuration(
  input: string | readonly string[],
): number | number[] {
  if (typeof input !== 'string') {
    return input.map((text) => parseDuration(text));
  }
  const match = /^(\d+)(ms|s|m|h)$/.exec(input.trim());
  if (match === null) {
    throw new Error(
      `invalid duration: "${input}" (use a number and a unit: 250ms, 30s, 5m, 2h)`,
    );
  }
  return Number(match[1]) * unitMs(match[2]);
}
