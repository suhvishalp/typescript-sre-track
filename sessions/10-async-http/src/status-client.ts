/**
 * Session 10 · Lab 9 — A typed client for the fleet status API
 *
 * Every method returns Promise<Result<T, ApiFailure>>: it never throws and never
 * rejects. Callers check `ok`, then either use `value` or switch on `error.kind`.
 *
 * `fetch` is injected through the constructor (Session 09), so tests pass a fake
 * fetch and never open a port.
 *
 * Check it:  npm run lab -- 10 test
 * Try it:    npm run mock   (terminal 1)   then   npm run lab -- 10 demo   (terminal 2)
 *
 * Right now this is the naive client most of us write first: it trusts the network,
 * trusts the status code and trusts the body. The TODOs make it honest.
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
  Result,
  ServiceName,
  ServiceStatus,
} from './models.js';

// ── TODO 1 · Request models ────────────────────────────────────────────────

// TODO 1a: Replace this loose type with an interface. Every field is optional:
//          service (a ServiceName), status (an IncidentStatus), severity (a Severity), limit (a number).
//          Import the types you need from './models.js'. Unknown keys must become a compile error.
/** Filters for GET /incidents. */
export type IncidentQuery = Record<string, string | number | undefined>;

// TODO 1b: Replace this with the body of POST /incidents: service, title and severity
//          (required, same types as Incident) and optional tags (readonly string[]).
//          No id, status or timestamps: the server assigns those.
//          Tip: Pick<Incident, …> (Session 08) saves retyping.
/** The body of POST /incidents. */
export type NewIncident = Record<string, unknown>;

// TODO 1c: Set one search param per field that is not undefined, in the order
//          service, status, severity, limit. (limit is a number: convert it with String().)
/** Turn a typed query into URL search params, skipping fields that are not set. */
export function toSearchParams(query: IncidentQuery): URLSearchParams {
  const params = new URLSearchParams();
  void query; // delete this line when you use query
  return params;
}

// ── Failures as data (given: the union from code-alongs 3 and 4) ─────────────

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

// TODO 3a: Right now every error counts as 'network'. Check the error's name first:
//          'TimeoutError' → { kind: 'timeout', ms: timeoutMs }
//          'AbortError'   → { kind: 'aborted' }
//          `error` is unknown: check `error instanceof Error` before you read `.name`.
/** Map whatever fetch threw to a failure. Only `name` tells timeout and cancel apart. */
export function toFailure(error: unknown, timeoutMs: number): ApiFailure {
  void timeoutMs; // delete this line when you use timeoutMs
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

  // TODO 1d: Send it as a POST to /incidents with the incident as the body
  //          (pass it as `body` in the options; send() turns it into JSON) and decode with isIncident.
  createIncident(
    incident: NewIncident,
    options: CallOptions = {},
  ): Promise<ApiResult<Incident>> {
    void incident; // delete this line when you use incident
    return this.send('GET', '/incidents', isIncident, {
      signal: options.signal,
    });
  }

  /** The one place that talks to fetch. Every outcome should become a Result. */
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

    // TODO 3b: Make one signal for "the caller cancelled" and "our deadline passed":
    //          const deadline = AbortSignal.timeout(this.timeoutMs);
    //          if options.signal is set, combine them with AbortSignal.any([...]); otherwise use deadline.
    //          Pass the signal to fetch below.

    // TODO 2: Every failure becomes data. Replace the three naive lines below:
    //   a) fetch inside try/catch; in the catch, return { ok: false, error: toFailure(error, this.timeoutMs) }
    //   b) response.ok false → return an 'http' failure with response.status
    //   c) read the body as unknown inside try/catch; not JSON → a 'parse' failure with a message
    //   d) decode(json) false → a 'parse' failure; true → return { ok: true, value: json }
    const response = await this.fetchFn(new URL(path, this.baseUrl), {
      method,
      headers,
      body: payload,
    });
    const json = await response.json(); // any: the compiler trusts whatever arrives
    return { ok: true, value: json };
  }
}
