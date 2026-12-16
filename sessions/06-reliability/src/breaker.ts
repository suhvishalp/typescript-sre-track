export type BreakerState = 'closed' | 'open' | 'half-open';

export type BreakerOptions = {
  /** Consecutive failures that open the circuit. */
  failureThreshold: number;
  /** How long the circuit stays open before one trial call is allowed. */
  resetTimeoutMs: number;
  /** Injected clock (milliseconds). Tests pass a fake one. */
  now: () => number;
};

/** Thrown instead of calling the dependency while the circuit is open. */
export class CircuitOpenError extends Error {
  override readonly name = 'CircuitOpenError';
  constructor(readonly retryAtMs: number) {
    super(`circuit open; next trial allowed at ${retryAtMs}`);
  }
}

export class CircuitBreaker {
  readonly #options: BreakerOptions;
  // TODO 4: Add the private state you need, for example:
  //         consecutive failures, when the circuit opened, and whether a trial is in flight.

  constructor(options: BreakerOptions) {
    this.#options = options;
  }

  get state(): BreakerState {
    // TODO 5: 'closed' if not opened; 'open' until resetTimeoutMs has passed
    //         (ask this.#options.now()); then 'half-open'.
    return 'closed';
  }

  async call<T>(fn: () => Promise<T>): Promise<T> {
    // TODO 6: open (or half-open with a trial already running) -> throw new CircuitOpenError(openedAt + resetTimeoutMs)
    //         WITHOUT calling fn.
    //         Success -> reset to closed. Failure -> count it; open the circuit at failureThreshold,
    //         or immediately if this call was the half-open trial. Always rethrow the original error.
    void this.#options;
    return fn();
  }
}
