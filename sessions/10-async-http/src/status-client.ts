/**
 * Session 10 · Lab 9 — A typed client for the fleet status API  (trainer's finished version)
 *
 * Every method returns Promise<Result<T, ApiFailure>>: it never throws and never
 * rejects. Callers check `ok`, then either use `value` or switch on `error.kind`.
 *
 * `fetch` is injected through the constructor (Session 09), so tests pass a fake
 * fetch and never open a port.
 *
 * Check it:  npm run lab -- 10 test
 * Try it:    npm run mock   (terminal 1)   then   npm run lab -- 10 demo   (terminal 2)
 */
import {
  isIncident,
  isIncidentList,
  isServiceStatus,
  type Decoder,
} from './decode.js';
import type {
  Incident,
  IncidentList,
  IncidentStatus,
  Result,
  ServiceName,
  ServiceStatus,
  Severity,
} from './models.js';

// ── TODO 1 · Request models ────────────────────────────────────────────────

/** Filters for GET /incidents. Every field is optional; unknown fields are a compile error. */
export interface IncidentQuery {
  service?: ServiceName;
  status?: IncidentStatus;
  severity?: Severity;
  limit?: number;
}

/** The body of POST /incidents. The server assigns id, status and the timestamps. */
export type NewIncident = Pick<Incident, 'service' | 'title' | 'severity'> & {
  tags?: readonly string[];
};

/** Turn a typed query into URL search params, skipping fields that are not set. */
export function toSearchParams(query: IncidentQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (query.service !== undefined) params.set('service', query.service);
  if (query.status !== undefined) params.set('status', query.status);
  if (query.severity !== undefined) params.set('severity', query.severity);
  if (query.limit !== undefined) params.set('limit', String(query.limit));
  return params;
}

// ── Failures as data ───────────────────────────────────────────────────────

/** Everything that can go wrong with one call, as a discriminated union on `kind`. */
export type ApiFailure =
  | { kind: 'network'; message: string } // no response at all
  | { kind: 'timeout'; ms: number } // our deadline fired
  | { kind: 'aborted' } // the caller cancelled
  | { kind: 'http'; status: number } // a response, but not 2xx
  | { kind: 'parse'; message: string }; // 2xx, but not the body we expected

export type ApiResult<T> = Result<T, ApiFailure>;

/** Per-call options. Every method accepts a signal so callers can cancel. */
export interface CallOptions {
  signal?: AbortSignal;
}

export interface ClientOptions {
  baseUrl: string;
  /** Defaults to the global fetch. Tests pass a fake with the same type. */
  fetch?: typeof fetch;
  /** Deadline for each call, in milliseconds. Defaults to 2000. */
  timeoutMs?: number;
}

/** Map whatever fetch threw to a failure. Only `name` tells timeout and cancel apart. */
export function toFailure(error: unknown, timeoutMs: number): ApiFailure {
  if (error instanceof Error && error.name === 'TimeoutError') {
    return { kind: 'timeout', ms: timeoutMs };
  }
  if (error instanceof Error && error.name === 'AbortError') {
    return { kind: 'aborted' };
  }
  return {
    kind: 'network',
    message: error instanceof Error ? error.message : String(error),
  };
}

export class StatusClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof fetch;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions) {
    this.baseUrl = options.baseUrl;
    this.fetchFn = options.fetch ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 2000;
  }

  getServiceStatus(
    name: ServiceName,
    options: CallOptions = {},
  ): Promise<ApiResult<ServiceStatus>> {
    return this.send('GET', `/services/${name}/status`, isServiceStatus, {
      signal: options.signal,
    });
  }

  listIncidents(
    query: IncidentQuery = {},
    options: CallOptions = {},
  ): Promise<ApiResult<IncidentList>> {
    const params = toSearchParams(query);
    const path = params.size > 0 ? `/incidents?${params}` : '/incidents';
    return this.send('GET', path, isIncidentList, { signal: options.signal });
  }

  createIncident(
    incident: NewIncident,
    options: CallOptions = {},
  ): Promise<ApiResult<Incident>> {
    return this.send('POST', '/incidents', isIncident, {
      body: incident,
      signal: options.signal,
    });
  }

  /** The one place that talks to fetch. Every outcome becomes a Result. */
  private async send<T>(
    method: 'GET' | 'POST',
    path: string,
    decode: Decoder<T>,
    options: { body?: unknown; signal?: AbortSignal } = {},
  ): Promise<ApiResult<T>> {
    const headers: Record<string, string> = { accept: 'application/json' };
    let payload: string | undefined;
    if (options.body !== undefined) {
      headers['content-type'] = 'application/json';
      payload = JSON.stringify(options.body);
    }

    // TODO 3 · One signal for "the caller cancelled" and "our deadline passed".
    const deadline = AbortSignal.timeout(this.timeoutMs);
    const signal =
      options.signal === undefined
        ? deadline
        : AbortSignal.any([options.signal, deadline]);

    // TODO 2 · Every failure becomes data: network, http, parse.
    let response: Response;
    try {
      response = await this.fetchFn(new URL(path, this.baseUrl), {
        method,
        headers,
        body: payload,
        signal,
      });
    } catch (error) {
      return { ok: false, error: toFailure(error, this.timeoutMs) };
    }

    if (!response.ok) {
      return { ok: false, error: { kind: 'http', status: response.status } };
    }

    let json: unknown;
    try {
      json = await response.json();
    } catch {
      return {
        ok: false,
        error: { kind: 'parse', message: 'response body is not JSON' },
      };
    }
    if (!decode(json)) {
      return {
        ok: false,
        error: { kind: 'parse', message: 'response body has the wrong shape' },
      };
    }
    return { ok: true, value: json };
  }
}
