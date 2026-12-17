/**
 * Session 07 · Lab 6 — Contracts: Result, Page, ListQuery and Repository  (trainer's finished version)
 *
 * These types describe a store for ANY kind of record that has a string id:
 * incidents today, runbooks or on-call shifts tomorrow, with no copy-paste.
 */

// ---------------------------------------------------------------------------
// Result: success with a value, or failure with an error. No exceptions.
// ---------------------------------------------------------------------------

// TODO 1a (done): E defaults to Error, so Result<number> means Result<number, Error>.
export type Result<T, E = Error> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };

export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

export function err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}

// ---------------------------------------------------------------------------
// Paging and errors
// ---------------------------------------------------------------------------

/** Anything a repository can store: it must have a string id. */
export interface Entity {
  readonly id: string;
}

/** One page of results. `page` is 1-based. */
export interface Page<T> {
  readonly items: readonly T[];
  readonly page: number;
  readonly pageSize: number;
  /** How many items matched the filter, across all pages. */
  readonly total: number;
  readonly hasNext: boolean;
}

export type RepoError =
  | {
      readonly kind: 'not-found';
      readonly id: string;
      readonly message: string;
    }
  | { readonly kind: 'invalid-query'; readonly message: string };

/** How to list: filter, then sort, then cut out one page. Every field is optional. */
export interface ListQuery<T> {
  filter?: (item: T) => boolean;
  // TODO 1c (done): only property names of T are accepted.
  sortBy?: keyof T;
  order?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

// ---------------------------------------------------------------------------
// The repository contract
// ---------------------------------------------------------------------------

// TODO 1b (done): only types with a string id can be stored.
export interface Repository<T extends Entity> {
  /** The item with this id, or a not-found error. */
  get(id: string): Result<T, RepoError>;
  /** One page of items, or an invalid-query error. */
  list(query?: ListQuery<T>): Result<Page<T>, RepoError>;
  /** Insert, or replace the item with the same id. Returns the item. */
  save(item: T): T;
  /** Remove and return the item with this id, or a not-found error. */
  remove(id: string): Result<T, RepoError>;
}

// ---------------------------------------------------------------------------
// A key-safe filter
// ---------------------------------------------------------------------------

// TODO 1d (done): K must be a key of T, and value must have that property's type.
/** A filter that keeps items whose property `key` equals `value`. */
export function whereEquals<T, K extends keyof T>(
  key: K,
  value: T[K],
): (item: T) => boolean {
  return (item) => item[key] === value;
}
