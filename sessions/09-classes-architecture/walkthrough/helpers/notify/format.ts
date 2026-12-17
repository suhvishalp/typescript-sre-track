// Internal to the notify module: index.ts does not re-export anything from this file.

/** Not exported at all: only this file can use it. */
function squash(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** Exported so the module's own files can share it, but not part of the module's public API. */
export function stamp(label: string, message: string): string {
  return `${label} ${squash(message)}`;
}
