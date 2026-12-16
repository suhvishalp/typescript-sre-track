export type LogEntry = {
  timestamp: string;
  service: string;
  method: string;
  path: string;
  status: number;
  durationMs: number;
  requestId: string;
};

export type StatusClass = '2xx' | '3xx' | '4xx' | '5xx';

export type Summary = {
  total: number;
  byStatusClass: Record<StatusClass, number>;
  byService: Record<string, number>;
};

// Format: <ISO timestamp> <service> <METHOD> </path> <status> <N>ms <request id>
// Example: 2026-12-16T09:00:01.120Z checkout-api GET /cart 200 123ms req-7f3a
export function parseLogLine(line: string): LogEntry | null {
  // TODO: Return null for malformed lines instead of guessing:
  //   - trim the line and split on runs of whitespace; exactly 7 fields
  //   - timestamp like 2026-12-16T09:00:01.120Z that Date.parse accepts
  //   - method is uppercase letters, path starts with '/'
  //   - status is exactly 3 digits between 100 and 599
  //   - duration is digits followed by 'ms' ('0ms' is valid; '12.5ms', '-5ms', '123' are not)
  const [
    timestamp = '',
    service = '',
    method = '',
    path = '',
    status = '',
    duration = '',
    requestId = '',
  ] = line.split(' ');
  return {
    timestamp,
    service,
    method,
    path,
    status: parseInt(status),
    durationMs: parseInt(duration),
    requestId,
  };
}

export function summarize(entries: LogEntry[]): Summary {
  // TODO: Count every entry into total, its status class (2xx/3xx/4xx/5xx)
  //       and its service. All four classes must be present, even at 0.
  return {
    total: 0,
    byStatusClass: { '2xx': 0, '3xx': 0, '4xx': 0, '5xx': 0 },
    byService: { [entries[0]?.service ?? 'none']: 0 },
  };
}
