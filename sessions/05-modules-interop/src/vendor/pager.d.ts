// Types for the vendor's pager.js. We describe what that JavaScript does; we don't change it.
// Every name here is a type or a `declare`: a .d.ts file contains no code.

/** The vendor's severities. Not the same words as ours. */
export type PagerSeverity = 'critical' | 'error' | 'warning' | 'info';

export interface PageEvent {
  summary: string;
  severity: PagerSeverity;
  source?: string;
}

export interface PageReceipt {
  status: 'queued';
  dedupKey: string;
  severity: PagerSeverity;
  summary: string;
}

export declare const PAGER_API_VERSION: number;

/** Queue a page. Throws when the routing key doesn't start with 'rk_'. */
export declare function triggerPage(
  routingKey: string,
  event: PageEvent,
): PageReceipt;
