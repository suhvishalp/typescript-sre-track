import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import { FakeCloud } from './src/fake-cloud.js';
import {
  toManifests,
  validateSpec,
  writeManifests,
  type ServiceSpec,
} from './src/manifests.js';
import { apply, plan, type CloudApi, type Resource } from './src/reconcile.js';

const checkout: ServiceSpec = {
  name: 'checkout-api',
  image: 'registry.example.com/checkout-api:1.4.2',
  replicas: 3,
  port: 8080,
  healthPath: '/healthz',
  team: 'payments',
  resources: { cpu: '250m', memory: '256Mi' },
  env: { LOG_LEVEL: 'info', DEPLOY_ENV: 'prod' },
};

describe('toManifests', () => {
  test('builds the Deployment exactly', () => {
    const [deployment] = toManifests(checkout);
    const labels = {
      'app.kubernetes.io/name': 'checkout-api',
      'app.kubernetes.io/managed-by': 'opsctl',
      team: 'payments',
    };
    const probe = (initialDelaySeconds: number, periodSeconds: number) => ({
      httpGet: { path: '/healthz', port: 'http' },
      initialDelaySeconds,
      periodSeconds,
      failureThreshold: 3,
    });
    expect(deployment).toEqual({
      apiVersion: 'apps/v1',
      kind: 'Deployment',
      metadata: { name: 'checkout-api', labels },
      spec: {
        replicas: 3,
        selector: { matchLabels: { 'app.kubernetes.io/name': 'checkout-api' } },
        template: {
          metadata: { labels },
          spec: {
            containers: [
              {
                name: 'checkout-api',
                image: 'registry.example.com/checkout-api:1.4.2',
                ports: [{ name: 'http', containerPort: 8080 }],
                env: [
                  { name: 'DEPLOY_ENV', value: 'prod' },
                  { name: 'LOG_LEVEL', value: 'info' },
                ],
                resources: {
                  requests: { cpu: '250m', memory: '256Mi' },
                  limits: { memory: '256Mi' },
                },
                readinessProbe: probe(5, 5),
                livenessProbe: probe(15, 10),
              },
            ],
          },
        },
      },
    });
  });

  test('builds the Service exactly', () => {
    const [, service] = toManifests(checkout);
    expect(service).toEqual({
      apiVersion: 'v1',
      kind: 'Service',
      metadata: {
        name: 'checkout-api',
        labels: {
          'app.kubernetes.io/name': 'checkout-api',
          'app.kubernetes.io/managed-by': 'opsctl',
          team: 'payments',
        },
      },
      spec: {
        type: 'ClusterIP',
        selector: { 'app.kubernetes.io/name': 'checkout-api' },
        ports: [{ name: 'http', port: 80, targetPort: 'http' }],
      },
    });
  });

  test.each(['checkout-api', 'inventory-api', 'payments-api'])(
    '%s: the selectors match the pod labels',
    (name) => {
      const [deployment, service] = toManifests({ ...checkout, name });
      const podLabels = deployment.spec.template.metadata.labels;
      for (const selector of [
        deployment.spec.selector.matchLabels,
        service.spec.selector,
      ]) {
        expect(Object.keys(selector).length).toBeGreaterThan(0);
        for (const [key, value] of Object.entries(selector)) {
          expect(podLabels[key]).toBe(value);
        }
      }
    },
  );

  test('no env gives an empty env list; probes follow healthPath', () => {
    const noEnv: ServiceSpec = {
      name: 'inventory-api',
      image: 'registry.example.com/inventory-api:2.0.1',
      replicas: 2,
      port: 8080,
      healthPath: '/readyz',
      team: 'catalog',
      resources: { cpu: '100m', memory: '128Mi' },
    };
    const [deployment] = toManifests(noEnv);
    const container = deployment.spec.template.spec.containers[0];
    expect(container?.env).toEqual([]);
    expect(container?.readinessProbe.httpGet.path).toBe('/readyz');
    expect(container?.livenessProbe.httpGet.path).toBe('/readyz');
  });

  test('returns fresh objects: editing one manifest does not change another', () => {
    const [deployment, service] = toManifests(checkout);
    deployment.metadata.labels['team'] = 'changed';
    expect(service.metadata.labels['team']).toBe('payments');
    expect(deployment.spec.template.metadata.labels['team']).toBe('payments');
  });

  test('the output is plain JSON data', () => {
    const manifests = toManifests(checkout);
    expect(JSON.parse(JSON.stringify(manifests))).toEqual(manifests);
  });
});

describe('validateSpec', () => {
  test('a good spec has no errors', () => {
    expect(validateSpec(checkout)).toEqual([]);
  });

  test('collects every problem, not just the first', () => {
    const errors = validateSpec({
      ...checkout,
      name: 'Checkout_API',
      image: 'registry.example.com/checkout-api:latest',
      replicas: 1.5,
      port: 70000,
      healthPath: 'healthz',
      team: ' ',
    });
    expect(errors).toHaveLength(6);
  });

  test.each([
    ['an untagged image', { image: 'registry.example.com/checkout-api' }],
    ['negative replicas', { replicas: -1 }],
    ['port 0', { port: 0 }],
    ['a name longer than 63', { name: 'a'.repeat(64) }],
    ['a name ending in a dash', { name: 'checkout-' }],
  ])('rejects %s', (_label, override) => {
    expect(validateSpec({ ...checkout, ...override })).toHaveLength(1);
  });

  test('zero replicas is allowed (scale to zero)', () => {
    expect(validateSpec({ ...checkout, replicas: 0 })).toEqual([]);
  });

  test('toManifests refuses an invalid spec and names every problem', () => {
    expect(() =>
      toManifests({ ...checkout, replicas: -1, healthPath: 'x' }),
    ).toThrow(/replicas[\s\S]*healthPath/);
  });
});

describe('writeManifests', () => {
  let dir: string | undefined;
  afterEach(async () => {
    if (dir) await rm(dir, { recursive: true, force: true });
    dir = undefined;
  });

  test('writes one pretty JSON file per manifest into a new folder', async () => {
    dir = await mkdtemp(join(tmpdir(), 'opsctl-08-'));
    const out = join(dir, 'prod');
    const manifests = toManifests(checkout);
    const paths = await writeManifests(out, manifests);
    expect(paths).toEqual([
      join(out, 'deployment-checkout-api.json'),
      join(out, 'service-checkout-api.json'),
    ]);
    expect((await readdir(out)).sort()).toEqual([
      'deployment-checkout-api.json',
      'service-checkout-api.json',
    ]);
    const text = await readFile(join(out, 'service-checkout-api.json'), 'utf8');
    expect(text).toBe(JSON.stringify(manifests[1], null, 2) + '\n');
  });
});

const r = (name: string, spec: Resource['spec']): Resource => ({ name, spec });

describe('plan', () => {
  test('identical states plan nothing', () => {
    const state = [
      r('checkout-api', { replicas: 3, image: 'checkout-api:1.4.2' }),
    ];
    expect(plan(state, state)).toEqual({
      changes: [],
      unchanged: ['checkout-api'],
    });
  });

  test('creates, updates and deletes, in that order, each sorted by name', () => {
    const desired = [
      r('payments-api', { replicas: 2 }),
      r('inventory-api', { replicas: 3 }),
      r('checkout-api', { replicas: 3, image: 'checkout-api:1.4.2' }),
      r('audit-api', { replicas: 1 }),
    ];
    const actual = [
      r('legacy-api', { replicas: 1 }),
      r('checkout-api', {
        replicas: 2,
        image: 'checkout-api:1.4.2',
        debug: true,
      }),
      r('inventory-api', { replicas: 3 }),
      r('cron-runner', { replicas: 1 }),
    ];
    expect(plan(desired, actual)).toEqual({
      changes: [
        { action: 'create', name: 'audit-api', spec: { replicas: 1 } },
        { action: 'create', name: 'payments-api', spec: { replicas: 2 } },
        {
          action: 'update',
          name: 'checkout-api',
          from: { replicas: 2, image: 'checkout-api:1.4.2', debug: true },
          to: { replicas: 3, image: 'checkout-api:1.4.2' },
          fields: ['debug', 'replicas'],
        },
        { action: 'delete', name: 'cron-runner', spec: { replicas: 1 } },
        { action: 'delete', name: 'legacy-api', spec: { replicas: 1 } },
      ],
      unchanged: ['inventory-api'],
    });
  });

  test('compares values strictly: 3 and "3" are different', () => {
    const result = plan(
      [r('checkout-api', { replicas: 3 })],
      [r('checkout-api', { replicas: '3' })],
    );
    expect(result.changes).toHaveLength(1);
    expect(result.changes[0]).toMatchObject({
      action: 'update',
      fields: ['replicas'],
    });
  });

  test('rejects duplicate names instead of guessing', () => {
    const twice = [
      r('checkout-api', { replicas: 1 }),
      r('checkout-api', { replicas: 2 }),
    ];
    expect(() => plan(twice, [])).toThrow(/duplicate/);
    expect(() => plan([], twice)).toThrow(/duplicate/);
  });

  test('does not modify its inputs', () => {
    const desired = [r('b-api', { replicas: 1 }), r('a-api', { replicas: 1 })];
    const actual = [r('c-api', { replicas: 1 })];
    const before = JSON.stringify([desired, actual]);
    plan(desired, actual);
    expect(JSON.stringify([desired, actual])).toBe(before);
  });
});

describe('apply', () => {
  const desired = [
    r('checkout-api', { image: 'checkout-api:1.4.2', replicas: 3 }),
    r('inventory-api', { image: 'inventory-api:2.0.1', replicas: 2 }),
    r('payments-api', { image: 'payments-api:3.1.0', replicas: 2 }),
  ];
  const seed = [
    r('checkout-api', { image: 'checkout-api:1.4.1', replicas: 3 }),
    r('inventory-api', { image: 'inventory-api:2.0.1', replicas: 2 }),
    r('legacy-api', { image: 'legacy-api:0.9.0', replicas: 1 }),
  ];

  test('converges the cloud to the desired state', async () => {
    const cloud = new FakeCloud(seed);
    const result = await apply(plan(desired, await cloud.list()), cloud);
    expect(result.failed).toBeUndefined();
    expect(result.applied.map((c) => `${c.action} ${c.name}`)).toEqual([
      'create payments-api',
      'update checkout-api',
      'delete legacy-api',
    ]);
    expect(cloud.calls).toEqual([
      'create payments-api',
      'update checkout-api',
      'delete legacy-api',
    ]);
    const sorted = (await cloud.list()).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    expect(sorted).toEqual(desired);
  });

  test('running it twice changes nothing the second time', async () => {
    const cloud = new FakeCloud(seed);
    await apply(plan(desired, await cloud.list()), cloud);
    const callsAfterFirst = cloud.calls.length;
    const second = plan(desired, await cloud.list());
    expect(second.changes).toEqual([]);
    expect(await apply(second, cloud)).toEqual({ applied: [] });
    expect(cloud.calls).toHaveLength(callsAfterFirst);
  });

  test('an update sends the desired spec', async () => {
    const sent: Resource[] = [];
    const api: CloudApi = {
      create: async () => {},
      update: async (resource) => {
        sent.push(resource);
      },
      delete: async () => {},
    };
    await apply(
      plan(
        [r('checkout-api', { replicas: 3 })],
        [r('checkout-api', { replicas: 2 })],
      ),
      api,
    );
    expect(sent).toEqual([r('checkout-api', { replicas: 3 })]);
  });

  test('stops at the first failure and reports what was done', async () => {
    const cloud = new FakeCloud(seed, 'checkout-api');
    const result = await apply(plan(desired, await cloud.list()), cloud);
    expect(result.applied.map((c) => c.name)).toEqual(['payments-api']);
    expect(result.failed?.change.name).toBe('checkout-api');
    expect(result.failed?.error).toMatch(/503/);
    expect(cloud.calls).toEqual(['create payments-api', 'update checkout-api']);
  });

  test('after a partial failure, a fresh plan picks up only what is left', async () => {
    const flaky = new FakeCloud(seed, 'checkout-api');
    await apply(plan(desired, await flaky.list()), flaky);
    const healthy = new FakeCloud(await flaky.list());
    const rest = plan(desired, await healthy.list());
    expect(rest.changes.map((c) => `${c.action} ${c.name}`)).toEqual([
      'update checkout-api',
      'delete legacy-api',
    ]);
    await apply(rest, healthy);
    expect(plan(desired, await healthy.list()).changes).toEqual([]);
  });
});
