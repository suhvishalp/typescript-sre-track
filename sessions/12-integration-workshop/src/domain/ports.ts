// The ports: what the domain needs from the outside world, as interfaces.
// Finished. Adapters (src/adapters/) implement these; the domain never imports an adapter.
import type { Incident } from './types.js';

/** Where "now" comes from. Tests and the CLI's OPSCTL_NOW use a fixed clock. */
export interface Clock {
  now(): Date;
}

/** Session 07's generic repository, async because real storage (a file, a database) is. */
export interface Repository<T extends { readonly id: string }> {
  /** Every item, in the order they were first saved. */
  list(): Promise<readonly T[]>;
  findById(id: string): Promise<T | undefined>;
  /** Insert, or replace the item with the same id. */
  save(item: T): Promise<void>;
}

export type IncidentRepository = Repository<Incident>;
