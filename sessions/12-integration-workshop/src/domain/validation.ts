// Runtime validation for everything that arrives from outside: CLI flags and the store file.
// Finished: nothing to change in this file. Session 11's pattern: unknown in, Result out.
import { z } from 'zod';

import type {
  CreateIncident,
  Incident,
  IncidentFilter,
  Result,
  UpdateIncident,
} from './types.js';

const service = z.enum(['checkout-api', 'inventory-api', 'payments-api']);
const severity = z.enum(['critical', 'major', 'minor']);
const status = z.enum(['open', 'acknowledged', 'mitigated', 'resolved']);
const text = z.string().trim().min(1);

// strictObject: a field the command doesn't accept is an error, not silently ignored.
const CreateSchema = z.strictObject({
  service,
  title: text,
  severity: severity.optional(),
  assignee: text.optional(),
});

const UpdateSchema = z
  .strictObject({
    title: text.optional(),
    severity: severity.optional(),
    status: status.optional(),
    assignee: text.optional(),
  })
  .refine((changes) => Object.keys(changes).length > 0, {
    message:
      'nothing to change: give at least one of title, severity, status, assignee',
  });

const FilterSchema = z.strictObject({
  status: status.optional(),
  service: service.optional(),
});

const StoredIncidents = z.array(
  z.object({
    id: z.string().regex(/^INC-\d+$/),
    service,
    title: z.string(),
    severity,
    status,
    openedAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    assignee: z.string().optional(),
    tags: z.array(z.string()),
  }),
);

type Issue = z.ZodError['issues'][number];

/** One short, actionable message per problem, e.g. 'severity: expected one of critical, major, minor (got "huge")'. */
function describeIssue(issue: Issue): string[] {
  const field = issue.path.map(String).join('.');
  const where = field === '' ? '' : `${field}: `;
  switch (issue.code) {
    case 'unrecognized_keys':
      return issue.keys.map((key) => `${key}: not allowed here`);
    case 'invalid_value':
      return issue.input === undefined
        ? [`${where}required`]
        : [
            `${where}expected one of ${issue.values.join(', ')} (got ${JSON.stringify(issue.input)})`,
          ];
    case 'invalid_type':
      return [
        issue.input === undefined
          ? `${where}required`
          : `${where}expected ${issue.expected}`,
      ];
    case 'too_small':
      return [`${where}must not be empty`];
    default:
      return [`${where}${issue.message}`];
  }
}

function validate<T>(schema: z.ZodType<T>, raw: unknown): Result<T, string[]> {
  const result = schema.safeParse(raw, { reportInput: true });
  return result.success
    ? { ok: true, value: result.data }
    : { ok: false, error: result.error.issues.flatMap(describeIssue) };
}

export function validateCreate(raw: unknown): Result<CreateIncident, string[]> {
  return validate(CreateSchema, raw);
}

export function validateUpdate(raw: unknown): Result<UpdateIncident, string[]> {
  return validate(UpdateSchema, raw);
}

export function validateFilter(raw: unknown): Result<IncidentFilter, string[]> {
  return validate(FilterSchema, raw);
}

/** For the JSON-file store: the file is outside data too. */
export function validateStoredIncidents(
  raw: unknown,
): Result<Incident[], string[]> {
  return validate(StoredIncidents, raw);
}
