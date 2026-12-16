// Module 08 demo: render manifests for one environment, then reconcile a fake cloud.
// Usage: npm run lab -- 08 demo [--env dev|staging|prod] [--out DIR] [--dry-run]
import { parseArgs } from 'node:util';
import { FakeCloud } from './fake-cloud.js';
import { formatPlan } from './format.js';
import { environments, fleetFor, type Environment } from './fleet.js';
import { toManifests, writeManifests } from './manifests.js';
import { apply, plan, type Resource } from './reconcile.js';

const { values } = parseArgs({
  options: {
    env: { type: 'string', default: 'staging' },
    out: { type: 'string' },
    'dry-run': { type: 'boolean', default: false },
  },
});

const env = values.env as Environment;
if (!environments.includes(env)) {
  console.error(
    `unknown --env "${values.env}" (expected ${environments.join(', ')})`,
  );
  process.exit(2);
}

const specs = fleetFor(env);
const manifests = specs.flatMap((spec) => toManifests(spec));
console.log(
  `Environment ${env}: ${specs.length} services -> ${manifests.length} manifests`,
);
for (const m of manifests) {
  const detail = m.kind === 'Deployment' ? ` replicas=${m.spec.replicas}` : '';
  console.log(`  ${m.kind.padEnd(10)} ${m.metadata.name}${detail}`);
}
if (values.out) {
  const paths = await writeManifests(values.out, manifests);
  console.log(
    `Wrote ${paths.length} files to ${values.out} (kubectl apply -f ${values.out})`,
  );
}

// What the "cloud" runs right now: one stale image, one service nobody owns any more.
const cloud = new FakeCloud([
  {
    name: 'checkout-api',
    spec: {
      image: 'registry.example.com/checkout-api:1.4.1',
      replicas: 2,
      port: 8080,
    },
  },
  {
    name: 'inventory-api',
    spec: {
      image: 'registry.example.com/inventory-api:2.0.1',
      replicas: 2,
      port: 8080,
    },
  },
  {
    name: 'legacy-api',
    spec: {
      image: 'registry.example.com/legacy-api:0.9.0',
      replicas: 1,
      port: 8080,
    },
  },
]);
const desired: Resource[] = specs.map((s) => ({
  name: s.name,
  spec: { image: s.image, replicas: s.replicas, port: s.port },
}));

const first = plan(desired, await cloud.list());
console.log('\n' + formatPlan(first));
if (values['dry-run']) {
  console.log('\nDry run: nothing was changed.');
} else {
  const result = await apply(first, cloud);
  console.log(
    `\nApplied ${result.applied.length} changes: ${cloud.calls.join(', ')}`,
  );
  if (result.failed)
    console.log(
      `FAILED at ${result.failed.change.name}: ${result.failed.error}`,
    );
  console.log('Second plan: ' + formatPlan(plan(desired, await cloud.list())));
}
