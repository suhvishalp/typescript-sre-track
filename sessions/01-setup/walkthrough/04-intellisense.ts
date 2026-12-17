/**
 * Session 01 · Code-along 4 — Let the editor work for you  (trainer's finished version)
 *
 * Run it:    npm run lab -- 01 walk 4
 * Check it:  npm run typecheck
 */
// Relative imports name the .js file that will exist after compiling, even though you wrote fleet.ts.
import { fleet, formatMs } from './helpers/fleet.js';

// STEP 4.1 — hover over `fleet` and over `sloMs` below: the editor shows the type and the doc comment.
// STEP 4.2 — autocomplete: type `service.` and choose from the list (Ctrl+Space opens it).
// STEP 4.3 — quick fix: formatMs was not imported yet. Ctrl+. (Cmd+. on Mac) adds the import.
for (const service of fleet) {
  console.log(
    '4',
    service.name.padEnd(14),
    service.team.padEnd(14),
    formatMs(service.sloMs),
  );
}

// STEP 4.4 — go to definition: F12 (or Cmd/Ctrl+click) on formatMs opens helpers/fleet.ts.
// STEP 4.5 — rename: F2 on `teams`, call it `owningTeams`; every use changes together.
const teams = new Set(fleet.map((service) => service.team));
console.log('4 teams:', [...teams].join(', '));

// TRY 4.6 — the fleet is readonly. What does the checker say?
// fleet.push({ name: 'search-api', team: 'catalogue', sloMs: 200 });
