// Parse one line of the access log into a typed record.
// Format: 2026-12-16T09:00:01.120Z checkout-api GET /cart 200 123ms req-7f3a

export interface LogEntry {
  timestamp: string;
  service: string;
  method: string;
  path: string;
  status: number;
  latencyMs: number;
  requestId: string;
}

const LINE = /^(\S+) (\S+) ([A-Z]+) (\/\S*) (\d{3}) (\d+)ms (\S+)$/;

/** Parse one access-log line. Returns null when the line doesn't match the format. */
export function parseLine(line: string): LogEntry | null {
  const match = line.trim().match(LINE);
  if (match === null) return null;
  const [, timestamp, service, method, path, status, latency, requestId] =
    match;
  return {
    timestamp,
    service,
    method,
    path,
    status: Number(status),
    latencyMs: Number(latency),
    requestId,
  };
}
