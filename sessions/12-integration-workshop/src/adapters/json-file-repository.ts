// Adapter: incidents in a JSON file. Finished. This is what opsctl uses.
// The file is outside data, so every read is validated (Session 11). A missing file means "no incidents yet".
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import {
  validateStoredIncidents,
  type Incident,
  type IncidentRepository,
} from '../domain/index.js';

/** Where opsctl keeps incidents when neither --store nor OPSCTL_STORE says otherwise. */
export const DEFAULT_STORE = path.join(os.tmpdir(), 'opsctl-incidents.json');

/** --store wins over OPSCTL_STORE, which wins over the default. */
export function resolveStorePath(
  flag: string | undefined,
  env: NodeJS.ProcessEnv,
): string {
  return flag ?? env.OPSCTL_STORE ?? DEFAULT_STORE;
}

/** The store file exists but can't be used. The CLI reports it and exits with 1. */
export class StoreError extends Error {
  override name = 'StoreError';
}

export class JsonFileIncidentRepository implements IncidentRepository {
  constructor(readonly file: string) {}

  async list(): Promise<readonly Incident[]> {
    return this.read();
  }

  async findById(id: string): Promise<Incident | undefined> {
    const incidents = await this.read();
    return incidents.find((incident) => incident.id === id);
  }

  async save(incident: Incident): Promise<void> {
    const incidents = await this.read();
    const index = incidents.findIndex((item) => item.id === incident.id);
    if (index === -1) incidents.push(incident);
    else incidents[index] = incident;
    await mkdir(path.dirname(this.file), { recursive: true });
    await writeFile(this.file, `${JSON.stringify(incidents, null, 2)}\n`);
  }

  private async read(): Promise<Incident[]> {
    let text: string;
    try {
      text = await readFile(this.file, 'utf8');
    } catch (error) {
      if (isNotFound(error)) return [];
      throw error;
    }
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      throw new StoreError(`store ${this.file} is not valid JSON`);
    }
    const result = validateStoredIncidents(data);
    if (!result.ok) {
      throw new StoreError(
        `store ${this.file} is damaged: ${result.error.slice(0, 3).join('; ')}`,
      );
    }
    return result.value;
  }
}

function isNotFound(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}
