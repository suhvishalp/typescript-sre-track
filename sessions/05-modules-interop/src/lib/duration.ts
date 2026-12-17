// Durations as SREs write them in config files: '250ms', '30s', '5m', '1h'.

/** Parse '250ms', '30s', '5m' or '1h' into milliseconds. Returns undefined if the text isn't a duration. */
export function parseDuration(text: string): number | undefined {
  const match = /^(\d+)(ms|s|m|h)$/.exec(text.trim());
  if (match === null) return undefined;
  const amount = Number(match[1]);
  switch (match[2]) {
    case 'ms':
      return amount;
    case 's':
      return amount * 1000;
    case 'm':
      return amount * 60_000;
    default:
      return amount * 3_600_000;
  }
}

/** Format milliseconds for people: 950 → '950ms', 1500 → '1.5s', 90000 → '1.5m'. */
export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60_000) return `${ms / 1000}s`;
  return `${ms / 60_000}m`;
}
