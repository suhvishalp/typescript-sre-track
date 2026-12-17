/**
 * Session 11 · Lab 10 — Validate Alertmanager webhooks and turn them into incident drafts
 *
 * The body of POST /alerts comes from outside, so it is `unknown` until a schema has checked it.
 * Valid payloads become incident drafts (202); malformed ones get every problem back, with its path (400).
 */
import { z } from 'zod';

import type { Result, ServiceName, Severity } from './types.js';

// TASK 1 — the schema. The type Webhook is derived from it, never written by hand.
// Right now every field accepts any string. Tighten each one marked TODO 1a–1e.
export const AlertSchema = z.object({
  status: z.string(), // TODO 1a: only 'firing' or 'resolved'
  labels: z.object({
    alertname: z.string(), // TODO 1b: a string that is not empty
    service: z.string(), // TODO 1b: one of the three services
    severity: z.string(), // TODO 1b: 'critical' or 'warning'
  }),
  annotations: z
    .object({ summary: z.string().optional(), runbook: z.string().optional() })
    .default({}),
  startsAt: z.string(), // TODO 1c: an ISO 8601 date-time
  endsAt: z.string().optional(), // TODO 1c: an ISO 8601 date-time, still optional
});

export const WebhookSchema = z.object({
  version: z.string(), // TODO 1d: exactly '4'
  status: z.string(), // TODO 1d: only 'firing' or 'resolved'
  alerts: z.array(AlertSchema), // TODO 1d: at least one alert
});

export type Alert = z.infer<typeof AlertSchema>;
export type Webhook = z.infer<typeof WebhookSchema>;

// TASK 1 — paths for humans: ['alerts', 2, 'labels', 'severity'] → 'alerts[2].labels.severity'.
export function formatPath(path: readonly PropertyKey[]): string {
  // TODO 1e: numbers become [n], other keys are joined with '.', an empty path is '(root)'.
  return path.map(String).join('.');
}

// TASK 1 — unknown in, Result out: the typed webhook, or one message per problem.
export function parseWebhook(body: unknown): Result<Webhook, string[]> {
  // TODO 1f: this is the lie from code-along 1. Use WebhookSchema.safeParse(body) instead,
  //          and on failure return one message per issue: `${formatPath(issue.path)}: ${issue.message}`.
  return { ok: true, value: body as Webhook };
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

export function toIncidentDraft(alert: Alert): IncidentDraft {
  // TODO 2a: build the draft from the alert:
  //   service   ← labels.service
  //   title     ← 'alertname: summary', or just the alertname when there is no summary
  //   severity  ← critical → 'critical', warning → 'major'
  //               (a const SEVERITY: Record<Alert['labels']['severity'], Severity> is a neat way)
  //   openedAt  ← startsAt
  //   tags      ← ['alertname:<alertname>']
  void alert;
  return {
    service: 'checkout-api',
    title: 'TODO',
    severity: 'minor',
    openedAt: '',
    tags: [],
  };
}

export function handleWebhook(body: unknown): WebhookResponse {
  // TODO 2b: parse the body with parseWebhook.
  //   invalid → { status: 400, body: { errors } }
  //   valid   → { status: 202, body: { accepted, ignored, drafts } }
  //             drafts come from the 'firing' alerts only; 'resolved' alerts are counted as ignored.
  void body;
  return { status: 400, body: { errors: ['not implemented'] } };
}
