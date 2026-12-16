import {
  isHealth,
  isIncident,
  isIncidentPage,
  isServiceList,
  type Health,
  type Incident,
  type Service,
  type Severity,
} from './decoders.js';

export type IncidentDraft = {
  service: string;
  severity: Severity;
  summary: string;
};

export type ApiFailure =
  | { ok: false; error: 'network'; message: string }
  | { ok: false; error: 'http'; status: number }
  | { ok: false; error: 'invalid-json' }
  | { ok: false; error: 'invalid-body' }
  | { ok: false; error: 'no-token' };

export type ApiResult<T> = { ok: true; value: T } | ApiFailure;

/** Thrown by allIncidents() when a page fails: a generator can't return a result per item. */
export class ApiError extends Error {
  override readonly name = 'ApiError';
  constructor(readonly failure: ApiFailure) {
    super(`status API failed: ${failure.error}`);
  }
}

export type ClientOptions = {
  baseUrl: string;
  token?: string;
  fetch?: typeof fetch;
};

export class StatusClient {
  readonly #baseUrl: string;
  readonly #token: string | undefined;
  readonly #fetch: typeof fetch;

  constructor(options: ClientOptions) {
    this.#baseUrl = options.baseUrl;
    this.#token = options.token;
    this.#fetch = options.fetch ?? fetch;
  }

  async listServices(): Promise<ApiResult<Service[]>> {
    const result = await this.#request('/services', isServiceList);
    return result.ok ? { ok: true, value: result.value.services } : result;
  }

  async health(name: string): Promise<ApiResult<Health>> {
    // TODO 2: Encode `name` so it is one safe path segment (encodeURIComponent).
    //         A down service answers 503 WITH a health body: accept 200 and 503
    //         (pass { acceptStatus: [200, 503] } once #request supports it).
    return this.#request(`/services/${name}/health`, isHealth);
  }

  async *allIncidents(): AsyncGenerator<Incident, void, undefined> {
    // TODO 3: Start at page 1 and follow `next` until it is null.
    //         Build each URL with new URL('/incidents', baseUrl) and searchParams.set('page', ...).
    //         Yield each incident. If a page fails, throw new ApiError(result).
    const result = await this.#request('/incidents?page=1', isIncidentPage);
    if (result.ok) yield* result.value.items;
  }

  async openIncident(draft: IncidentDraft): Promise<ApiResult<Incident>> {
    // TODO 4: No token? Return { ok: false, error: 'no-token' } WITHOUT calling fetch.
    //         Otherwise POST the draft as a JSON string to /incidents.
    void draft;
    return this.#request('/incidents', isIncident);
  }

  async #request<T>(
    path: string | URL,
    decode: (value: unknown) => value is T,
    options: { method?: string; body?: string; acceptStatus?: number[] } = {},
  ): Promise<ApiResult<T>> {
    // TODO 1: One big try/catch hides which layer failed. Split it into the four layers:
    //   - headers: accept: application/json; authorization: Bearer <token> when a token is set;
    //     content-type: application/json when there is a body. Pass method and body to fetch.
    //   - transport: fetch rejects     -> { ok: false, error: 'network', message: String(error) }
    //   - status: not ok and not in options.acceptStatus -> { ok: false, error: 'http', status }
    //   - JSON syntax: json() rejects  -> { ok: false, error: 'invalid-json' }
    //   - shape: decoder says no       -> { ok: false, error: 'invalid-body' }
    void options;
    void this.#token;
    try {
      const response = await this.#fetch(new URL(path, this.#baseUrl));
      const body: unknown = await response.json();
      return decode(body)
        ? { ok: true, value: body }
        : { ok: false, error: 'invalid-body' };
    } catch (error) {
      return { ok: false, error: 'network', message: String(error) };
    }
  }
}
