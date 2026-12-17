// Adapter: incidents in memory. Finished. Used by the tests and code-along 2.
import type { Incident, IncidentRepository } from '../domain/index.js';

export class InMemoryIncidentRepository implements IncidentRepository {
  private readonly incidents = new Map<string, Incident>();

  constructor(seed: readonly Incident[] = []) {
    for (const incident of seed) this.incidents.set(incident.id, incident);
  }

  async list(): Promise<readonly Incident[]> {
    return [...this.incidents.values()];
  }

  async findById(id: string): Promise<Incident | undefined> {
    return this.incidents.get(id);
  }

  async save(incident: Incident): Promise<void> {
    this.incidents.set(incident.id, incident);
  }
}
