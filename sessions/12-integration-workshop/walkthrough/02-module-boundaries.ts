/**
 * Session 12 · Code-along 2 — Module boundaries: one domain, many adapters
 *
 * Run it:  npm run lab -- 12 walk 2
 *
 * This file plays a third adapter. Like the opsctl CLI and the lab tests, it reuses the lab's
 * domain module (src/domain/) through its public API, and plugs in adapters from src/adapters/.
 */
import { rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

// STEP 2.1 — import the domain through its public API (src/domain/index.ts), types with `type`,
//            and the adapters from their own files.
// TODO: import {
//         validateCreate,
//         type Incident,
//         type IncidentRepository,
//       } from '../src/domain/index.js';
//       import { fixedClock } from '../src/adapters/clock.js';
//       import { JsonFileIncidentRepository } from '../src/adapters/json-file-repository.js';
//       import { InMemoryIncidentRepository } from '../src/adapters/memory-repository.js';

// A temp file for the JSON-file adapter in step 2.3, removed before and after the run.
const file = path.join(os.tmpdir(), 'opsctl-walk-2.json');
await rm(file, { force: true });

// STEP 2.2 — validation is domain code: it knows the fields and the rules, not where input comes from.
// TODO: const good = validateCreate({
//         service: 'checkout-api',
//         title: 'Checkout 5xx above SLO',
//         severity: 'critical',
//       });
//       const bad = validateCreate({ service: 'search-api', title: '', status: 'open' });
//       console.log('2.2 good:', good.ok ? good.value : good.error);
//       console.log('2.2 bad: ', bad.ok ? bad.value : bad.error);

// STEP 2.3 — one port, two adapters. The loop only knows the IncidentRepository interface.
// TODO: const clock = fixedClock('2026-12-17T15:00:00.000Z');
//       const incident: Incident = {
//         id: 'INC-1001',
//         service: 'checkout-api',
//         title: 'Checkout 5xx above SLO',
//         severity: 'critical',
//         status: 'open',
//         openedAt: clock.now().toISOString(),
//         updatedAt: clock.now().toISOString(),
//         tags: [],
//       };
//
//       const repositories: IncidentRepository[] = [
//         new InMemoryIncidentRepository(),
//         new JsonFileIncidentRepository(file),
//       ];
//       for (const repository of repositories) {
//         await repository.save(incident);
//         const found = await repository.findById('INC-1001');
//         const all = await repository.list();
//         console.log('2.3', repository.constructor.name.padEnd(27), found?.openedAt, `${all.length} stored`);
//       }

// TRY 2.4 — internals are not part of the public API. What does the checker say?
// import { describeIssue } from '../src/domain/index.js';

// TRY 2.5 — an adapter must keep the whole contract. What's missing?
// const broken: IncidentRepository = { list: async () => [] };

await rm(file, { force: true });
