/**
 * Session 07 · Lab 6 — An in-memory Repository<T>
 *
 * Tasks 2 and 3: TODO 2a–2d, then TODO 3. The stubs compile but return wrong answers.
 */
import {
  err,
  ok,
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

// TODO 2a: after TODO 1b, `implements Repository<T>` reports an error here.
//          Give the class the same constraint as the interface (and import Entity).
export class InMemoryRepository<T> implements Repository<T> {
  // A JavaScript private field: only code inside this class can reach it.
  readonly #items = new Map<string, T>();

  constructor(initial: readonly T[] = []) {
    for (const item of initial) this.save(item);
  }

  // TODO 2b: return ok(item) when the id is in #items; otherwise
  //          err({ kind: 'not-found', id, message: `no item with id '${id}'` }).
  get(id: string): Result<T, RepoError> {
    return err({ kind: 'not-found', id, message: 'TODO 2b' });
  }

  // TODO 2c: store the item under its id (replacing any item with the same id), return it.
  save(item: T): T {
    return item;
  }

  // TODO 2d: like get(), but also delete the item when it was found.
  remove(id: string): Result<T, RepoError> {
    return err({ kind: 'not-found', id, message: 'TODO 2d' });
  }

  // TODO 3: list(query) in four steps (read the README for the exact rules):
  //   3a  read page (default 1), pageSize (default DEFAULT_PAGE_SIZE), sortBy, order, filter;
  //       return an 'invalid-query' error for a bad page or pageSize
  //   3b  start from [...this.#items.values()] and apply the filter
  //   3c  sort by query.sortBy with compareValues; for 'desc' flip the comparison
  //   3d  slice out the page and return ok({ items, page, pageSize, total, hasNext })
  list(query: ListQuery<T> = {}): Result<Page<T>, RepoError> {
    void query;
    return ok({
      items: [],
      page: 1,
      pageSize: DEFAULT_PAGE_SIZE,
      total: 0,
      hasNext: false,
    });
  }
}
