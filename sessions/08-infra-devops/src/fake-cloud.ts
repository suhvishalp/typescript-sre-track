// Given (not part of the lab): an in-memory "cloud" with real-API manners.
// create on an existing name → 409, update/delete on a missing name → 404.
import type { CloudApi, Resource } from './reconcile.js';

export class FakeCloud implements CloudApi {
  readonly calls: string[] = [];
  readonly #resources = new Map<string, Resource>();

  constructor(
    seed: readonly Resource[] = [],
    private readonly failOn?: string,
  ) {
    for (const r of seed) this.#resources.set(r.name, r);
  }

  async list(): Promise<Resource[]> {
    return [...this.#resources.values()];
  }

  async create(resource: Resource): Promise<void> {
    this.calls.push(`create ${resource.name}`);
    this.#maybeFail(resource.name);
    if (this.#resources.has(resource.name))
      throw new Error(`409 conflict: ${resource.name} exists`);
    this.#resources.set(resource.name, resource);
  }

  async update(resource: Resource): Promise<void> {
    this.calls.push(`update ${resource.name}`);
    this.#maybeFail(resource.name);
    if (!this.#resources.has(resource.name))
      throw new Error(`404 not found: ${resource.name}`);
    this.#resources.set(resource.name, resource);
  }

  async delete(name: string): Promise<void> {
    this.calls.push(`delete ${name}`);
    this.#maybeFail(name);
    if (!this.#resources.delete(name))
      throw new Error(`404 not found: ${name}`);
  }

  #maybeFail(name: string): void {
    if (name === this.failOn)
      throw new Error(`503 service unavailable while changing ${name}`);
  }
}
