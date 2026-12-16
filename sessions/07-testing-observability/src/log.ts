// Given (not part of the lab): parses one access log line.
// Format: `2026-12-16T09:00:01.120Z checkout-api GET /cart 200 123ms req-7f3a`

export interface LogEntry {
  readonly timestamp: string;
  readonly service: string;
  readonly method: string;
  readonly path: string;
  readonly status: number;
  readonly durationMs: number;
  readonly requestId: string;
}

export function parseLogLine(line: string): LogEntry | null {
  const parts = line.trim().split(/\s+/);
  if (parts.length !== 7) return null;
  const [
    timestamp,
    service,
    method,
    path,
    statusText,
    durationText,
    requestId,
  ] = parts as [string, string, string, string, string, string, string];
  if (Number.isNaN(Date.parse(timestamp))) return null;
  if (!/^\d{3}$/.test(statusText) || !/^\d+ms$/.test(durationText)) return null;
  return {
    timestamp,
    service,
    method,
    path,
    status: Number(statusText),
    durationMs: Number(durationText.slice(0, -2)),
    requestId,
  };
}
