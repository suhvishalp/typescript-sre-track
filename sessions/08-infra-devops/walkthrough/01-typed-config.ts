/**
 * Module 08 · Code-along 1 — Typed config per environment
 *
 * Run it:    npm run lab -- 08 walk 1
 * Check it:  npm run typecheck
 *
 * TRY lines are experiments: uncomment or change one, observe, then put it back.
 */

// Given: the shape of one service's deploy settings.
export interface DeployConfig {
  replicas: number;
  logLevel: 'debug' | 'info' | 'warn';
  resources: { cpu: string; memory: string };
  featureFlags: readonly string[];
}

// STEP 1.1 — A union of environment names, and a Record that must cover every one.
// TODO: export type Environment = 'dev' | 'staging' | 'prod';
// TODO: const base: DeployConfig = { replicas: 2, logLevel: 'info',
//         resources: { cpu: '250m', memory: '256Mi' }, featureFlags: [] };

// TRY 1.1 — once STEP 1.2 is typed, delete the `prod` line. What does the checker say?
// STEP 1.2 — Overrides are Partial: each environment only lists what is different.
// TODO: const overrides: Record<Environment, Partial<DeployConfig>> = {
//         dev: { replicas: 1, logLevel: 'debug', featureFlags: ['new-cart'] },
//         staging: {},
//         prod: { replicas: 4, resources: { cpu: '500m', memory: '512Mi' } },
//       };

// TRY 1.2 — uncomment: a typo in an override key is caught.
// const typo: Partial<DeployConfig> = { replica: 3 };

// TODO: function configFor(env: Environment): DeployConfig → { ...base, ...overrides[env] }.
// TODO: for (const env of ['dev', 'staging', 'prod'] as const) log '1.2', env, JSON.stringify(configFor(env)).

// STEP 1.3 — Spread is shallow. Overriding one nested field replaces the whole object.
// TODO: type ConfigOverride = Omit<Partial<DeployConfig>, 'resources'> & {
//         resources?: Partial<DeployConfig['resources']>; };
// TODO: const tweak: ConfigOverride = { resources: { memory: '1Gi' } };
//       const shallow = { ...base, ...tweak }; log '1.3 shallow', JSON.stringify(shallow.resources).
// TODO: function merge(into: DeployConfig, override: ConfigOverride): DeployConfig
//         → { ...into, ...override, resources: { ...into.resources, ...override.resources } }.
//       log '1.3 merged ', JSON.stringify(merge(base, tweak).resources).

// STEP 1.4 — Types cannot check rules like "prod needs at least 3 replicas". Code can.
// TODO: function policyErrors(env: Environment, config: DeployConfig): string[] — collect:
//         prod and replicas < 3          → 'prod needs at least 3 replicas'
//         prod and logLevel === 'debug'  → 'no debug logging in prod'
//         prod and any featureFlags      → `flags not allowed in prod yet: ${flags joined by ', '}`
// TODO: const risky = merge(configFor('prod'), { replicas: 1, logLevel: 'debug' });
//       log '1.4 prod ok?   ', policyErrors('prod', configFor('prod'));
//       log '1.4 risky prod?', policyErrors('prod', risky);
