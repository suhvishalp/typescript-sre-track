// Alert thresholds, read from a JSON file. JSON is outside data: check it before trusting it.

export interface Thresholds {
  p95Ms: number;
  maxErrorRate: number;
}

/** Stop with a clear message. Never returns: it always throws. */
export function fail(message: string): never {
  throw new Error(message);
}

/** Read one numeric field from parsed JSON, or fail with a message that names the field. */
export function numberField(data: unknown, key: string): number {
  if (typeof data !== 'object' || data === null) {
    fail('thresholds: expected a JSON object');
  }
  // data is an object here (fail never returns). Session 04 covers checks like these in depth.
  const value = (data as Record<string, unknown>)[key];
  if (typeof value !== 'number') {
    fail(`thresholds: ${key} must be a number, got ${JSON.stringify(value)}`);
  }
  return value;
}

export function parseThresholds(text: string): Thresholds {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    fail(`thresholds: invalid JSON (${reason})`);
  }
  return {
    p95Ms: numberField(data, 'p95Ms'),
    maxErrorRate: numberField(data, 'maxErrorRate'),
  };
}
