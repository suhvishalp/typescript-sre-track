import { readdir } from 'node:fs/promises';

export interface FileEntry {
  /** Path relative to the scanned directory, always with `/` separators. */
  path: string;
  bytes: number;
}

export interface DiskReport {
  totalBytes: number;
  fileCount: number;
  /** The `top` largest files: biggest first, ties broken by path (A→Z). */
  largest: FileEntry[];
}

export interface DiskReportOptions {
  top: number;
}

/**
 * Walk `dir` recursively and report total bytes, file count and the largest files.
 * Only regular files count (directories and symlinks are skipped).
 * Rejects with the fs error (for example ENOENT) when `dir` does not exist,
 * and with a RangeError when `top` is not a non-negative integer.
 */
export async function diskReport(
  dir: string,
  options: DiskReportOptions,
): Promise<DiskReport> {
  // TODO 1: reject with a RangeError when options.top is not a non-negative integer.
  // TODO 2: walk the whole tree: readdir(dir, { recursive: true, withFileTypes: true }).
  //         Keep only entry.isFile(); build the full path with path.join(entry.parentPath, entry.name).
  // TODO 3: stat each file for its size. Store the path relative to `dir`, with '/' separators
  //         on every OS (path.relative, then split on path.sep and join with '/').
  // TODO 4: total the bytes, sort biggest first (ties: path A→Z) and keep the first options.top.
  const names = await readdir(dir);
  const files: FileEntry[] = names.map((name) => ({ path: name, bytes: 0 }));
  return {
    totalBytes: 0,
    fileCount: files.length,
    largest: files.slice(0, options.top),
  };
}
