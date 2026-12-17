/**
 * Session 11 · Lab 10 — Validate Alertmanager webhooks and turn them into incident drafts  (trainer's finished version)
 *
 * The body of POST /alerts comes from outside, so it is `unknown` until a schema has checked it.
 * Valid payloads become incident drafts (202); malformed ones get every problem back, with its path (400).
 */
import { z } from 'zod';

import type { Result, ServiceName, Severity } from './types.js';

// TASK 1 — the schema. The type Webhook is derived from it, never written by hand.
export const AlertSchema = z.object({
  status: z.enum(['firing', 'resolved']),
  labels: z.object({
    alertname: z.string().min(1),
    service: z.enum(['checkout-api', 'inventory-api', 'payments-api']),
    severity: z.enum(['critical', 'warning']),
  }),
  annotations: z
    .object({ summary: z.string().optional(), runbook: z.string().optional() })
    .default({}),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime().optional(),
});

export const WebhookSchema = z.object({
  version: z.literal('4'),
  status: z.enum(['firing', 'resolved']),
  alerts: z.array(AlertSchema).min(1),
});

export type Alert = z.infer<typeof AlertSchema>;
export type Webhook = z.infer<typeof WebhookSchema>;

// TASK 1 — paths for humans: ['alerts', 2, 'labels', 'severity'] → 'alerts[2].labels.severity'.
export function formatPath(path: readonly PropertyKey[]): string {
  let out = '';
  for (const key of path) {
    if (typeof key === 'number') out += `[${key}]`;
    else out += out === '' ? String(key) : `.${String(key)}`;
  }
  return out === '' ? '(root)' : out;
}

// TASK 1 — unknown in, Result out: the typed webhook, or one message per problem.
export function parseWebhook(body: unknown): Result<Webhook, string[]> {
  const result = WebhookSchema.safeParse(body);
  if (result.success) return { ok: true, value: result.data };
  return {
    ok: false,
    error: result.error.issues.map(
      (issue) => `${formatPath(issue.path)}: ${issue.message}`,
    ),
  };
}

// TASK 2 — valid alerts become incident drafts; the handler answers like an HTTP endpoint.
export interface IncidentDraft {
  service: ServiceName;
  title: string;
  severity: Severity;
  openedAt: string;
  tags: string[];
}

export type WebhookResponse =
  | {
      status: 202;
      body: { accepted: number; ignored: number; drafts: IncidentDraft[] };
    }
  | { status: 400; body: { errors: string[] } };

const SEVERITY: Record<Alert['labels']['severity'], Severity> = {
  critical: 'critical',
  warning: 'major',
};

export function toIncidentDraft(alert: Alert): IncidentDraft {
  const { alertname, service, severity } = alert.labels;
  const summary = alert.annotations.summary;
  return {
    service,
    title: summary === undefined ? alertname : `${alertname}: ${summary}`,
    severity: SEVERITY[severity],
    openedAt: alert.startsAt,
    tags: [`alertname:${alertname}`],
  };
}

export function handleWebhook(body: unknown): WebhookResponse {
  const parsed = parseWebhook(body);
  if (!parsed.ok) return { status: 400, body: { errors: parsed.error } };
  const firing = parsed.value.alerts.filter(
    (alert) => alert.status === 'firing',
  );
  return {
    status: 202,
    body: {
      accepted: firing.length,
      ignored: parsed.value.alerts.length - firing.length,
      drafts: firing.map(toIncidentDraft),
    },
  };
}
