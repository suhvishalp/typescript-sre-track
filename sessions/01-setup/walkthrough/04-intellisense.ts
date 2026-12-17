/**
 * Session 01 · Code-along 4 — Let the editor work for you
 *
 * Run it:    npm run lab -- 01 walk 4
 * Check it:  npm run typecheck
 */
// Relative imports name the .js file that will exist after compiling, even though you wrote fleet.ts.
import { fleet } from './helpers/fleet.js';

// STEP 4.1 — hover over `fleet` on the import line. What type is it? Where does the description come from?
// STEP 4.2 — autocomplete: type the loop below. After `service.` pause, or press Ctrl+Space, and pick from the list.
// STEP 4.3 — quick fix: formatMs is not imported yet, so it is underlined. Put the cursor on it and press
//            Ctrl+. (Cmd+. on Mac), then choose "Add import from './helpers/fleet.js'".
// TODO: for (const service of fleet) {
//         console.log('4', service.name.padEnd(14), service.team.padEnd(14), formatMs(service.sloMs));
//       }

// STEP 4.4 — go to definition: F12 (or Cmd/Ctrl+click) on formatMs opens helpers/fleet.ts.
// STEP 4.5 — rename: put the cursor on `teams`, press F2, type `owningTeams`; every use changes together.
// TODO: const teams = new Set(fleet.map((service) => service.team));
//       console.log('4 teams:', [...teams].join(', '));

// TRY 4.6 — the fleet is readonly. What does the checker say?
// fleet.push({ name: 'search-api', team: 'catalogue', sloMs: 200 });

// Keeps lint quiet until you use `fleet`. Delete this line when you are done.
void fleet;
