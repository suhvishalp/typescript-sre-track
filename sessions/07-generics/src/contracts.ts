/**
 * Session 07 · Lab 6 — Contracts: Result, Page, ListQuery and Repository
 *
 * These types describe a store for ANY kind of record that has a string id:
 * incidents today, runbooks or on-call shifts tomorrow, with no copy-paste.
 *
 * The shapes are already here, because the tests and the demo use them.
 * Task 1 is to make the compiler ENFORCE them: TODO 1a–1d.
 */

// ---------------------------------------------------------------------------
// Result: success with a value, or failure with an error. No exceptions.
// ---------------------------------------------------------------------------

// TODO 1a: give E a default of Error, so that Result<number> means Result<number, Error>.
export type Result<T, E> =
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
  // TODO 1c: accept only property names of T, not any string.
  sortBy?: string;
  order?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

// ---------------------------------------------------------------------------
// The repository contract
// ---------------------------------------------------------------------------

// TODO 1b: only types with a string id may be stored. Constrain T to Entity.
export interface Repository<T> {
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

// TODO 1d: add a second type parameter K that must be a key of T; type `key` as K and
//          `value` as the type of that property (T[K]). Then return a function that
//          keeps an item when item[key] === value.
/** A filter that keeps items whose property `key` equals `value`. */
export function whereEquals<T>(
  key: keyof T,
  value: unknown,
): (item: T) => boolean {
  void key;
  void value;
  return () => true;
}
