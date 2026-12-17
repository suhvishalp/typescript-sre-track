// The "ports": interfaces that describe what IncidentService needs from the outside world.
// Complete: nothing to change in this file. The service depends on these, never on concrete classes.
import type { Incident } from './types.js';

/** Where "now" comes from. Inject a fixed clock in tests. */
export interface Clock {
  now(): Date;
}

/** How on-call humans get paged. */
export interface Notifier {
  page(incident: Readonly<Incident>): void;
}

/** Session 07's generic repository contract. */
export interface Repository<T extends { readonly id: string }> {
  findById(id: string): T | undefined;
  list(): readonly T[];
  save(item: T): void;
}

/** Incident storage: a repository that can also hand out the next incident id. */
export interface IncidentRepository extends Repository<Incident> {
  /** 'INC-1001', then 'INC-1002', and so on. */
  nextId(): string;
}
