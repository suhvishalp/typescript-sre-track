// The contract between parsing and running. Finished: nothing to change in this file.
// parse.ts turns raw argv strings into an Invocation; run.ts never sees a raw string again.
import type {
  CreateIncident,
  IncidentFilter,
  UpdateIncident,
} from '../domain/index.js';

/** One member per thing opsctl can do. `kind` is the discriminant (Session 04). */
export type Command =
  | { kind: 'help' }
  | { kind: 'create'; input: CreateIncident }
  | { kind: 'list'; filter: IncidentFilter }
  | { kind: 'update'; id: string; changes: UpdateIncident };

/** Options that apply to every command. */
export interface GlobalOptions {
  /** --json: print machine-readable JSON instead of text lines. */
  json: boolean;
  /** --store <file>: where incidents live. Undefined means "use OPSCTL_STORE or the default". */
  store: string | undefined;
}

export interface Invocation {
  command: Command;
  options: GlobalOptions;
}

/** 0 = success · 1 = the operation failed (unknown id, store damaged) · 2 = usage error (bad arguments). */
export type ExitCode = 0 | 1 | 2;

/** What a command produced. main() returns it; opsctl.ts prints it. Easy to test: no process involved. */
export interface CommandOutput {
  exitCode: ExitCode;
  stdout: readonly string[];
  stderr: readonly string[];
}
