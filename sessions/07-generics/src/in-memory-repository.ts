/**
 * Session 07 · Lab 6 — An in-memory Repository<T>  (trainer's finished version)
 */
import {
  err,
  ok,
  type Entity,
  type ListQuery,
  type Page,
  type RepoError,
  type Repository,
  type Result,
} from './contracts.js';

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

/** Compare two property values for sorting: numbers as numbers, everything else as text. */
export function compareValues(a: unknown, b: unknown): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  const x = String(a);
  const y = String(b);
  return x < y ? -1 : x > y ? 1 : 0;
}

// TODO 2a (done): the class has the same constraint as the interface it implements.
export class InMemoryRepository<T extends Entity> implements Repository<T> {
  // A JavaScript private field: only code inside this class can reach it.
  readonly #items = new Map<string, T>();

  constructor(initial: readonly T[] = []) {
    for (const item of initial) this.save(item);
  }

  // TODO 2b (done)
  get(id: string): Result<T, RepoError> {
    const item = this.#items.get(id);
    if (item === undefined) {
      return err({ kind: 'not-found', id, message: `no item with id '${id}'` });
    }
    return ok(item);
  }

  // TODO 2c (done): a Map keeps the original position when a key is set again.
  save(item: T): T {
    this.#items.set(item.id, item);
    return item;
  }

  // TODO 2d (done)
  remove(id: string): Result<T, RepoError> {
    const found = this.get(id);
    if (found.ok) this.#items.delete(id);
    return found;
  }

  // TODO 3 (done): validate, filter, sort, then cut out one page.
  list(query: ListQuery<T> = {}): Result<Page<T>, RepoError> {
    const {
      filter,
      sortBy,
      order = 'asc',
      page = 1,
      pageSize = DEFAULT_PAGE_SIZE,
    } = query;

    // 3a: reject a bad query with an error that says what to fix.
    if (!Number.isInteger(page) || page < 1) {
      return err({
        kind: 'invalid-query',
        message: `page must be a whole number of 1 or more, got ${page}`,
      });
    }
    if (
      !Number.isInteger(pageSize) ||
      pageSize < 1 ||
      pageSize > MAX_PAGE_SIZE
    ) {
      return err({
        kind: 'invalid-query',
        message: `pageSize must be a whole number from 1 to ${MAX_PAGE_SIZE}, got ${pageSize}`,
      });
    }

    // 3b: filter.
    let items = [...this.#items.values()];
    if (filter !== undefined) items = items.filter(filter);

    // 3c: sort. Array sort is stable, so ties keep insertion order.
    // For 'desc', flip the comparison; reversing the array afterwards would flip ties too.
    if (sortBy !== undefined) {
      const direction = order === 'desc' ? -1 : 1;
      items.sort((a, b) => direction * compareValues(a[sortBy], b[sortBy]));
    }

    // 3d: cut out the page.
    const start = (page - 1) * pageSize;
    return ok({
      items: items.slice(start, start + pageSize),
      page,
      pageSize,
      total: items.length,
      hasNext: start + pageSize < items.length,
    });
  }
}
