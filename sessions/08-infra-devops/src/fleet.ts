// Given (not part of the lab): the fleet's base specs plus typed per-environment overrides.
import type { ServiceSpec } from './manifests.js';

export type Environment = 'dev' | 'staging' | 'prod';
export const environments: readonly Environment[] = ['dev', 'staging', 'prod'];

type Override = Partial<Pick<ServiceSpec, 'replicas' | 'resources'>>;

const base: readonly ServiceSpec[] = [
  {
    name: 'checkout-api',
    image: 'registry.example.com/checkout-api:1.4.2',
    replicas: 2,
    port: 8080,
    healthPath: '/healthz',
    team: 'payments',
    resources: { cpu: '250m', memory: '256Mi' },
  },
  {
    name: 'inventory-api',
    image: 'registry.example.com/inventory-api:2.0.1',
    replicas: 2,
    port: 8080,
    healthPath: '/healthz',
    team: 'catalog',
    resources: { cpu: '100m', memory: '128Mi' },
  },
  {
    name: 'payments-api',
    image: 'registry.example.com/payments-api:3.1.0',
    replicas: 2,
    port: 8443,
    healthPath: '/healthz',
    team: 'payments',
    resources: { cpu: '250m', memory: '256Mi' },
  },
];

const overrides: Record<Environment, Override> = {
  dev: { replicas: 1, resources: { cpu: '50m', memory: '128Mi' } },
  staging: {},
  prod: { replicas: 3 },
};

export function fleetFor(env: Environment): ServiceSpec[] {
  return base.map((spec) => ({
    ...spec,
    ...overrides[env],
    env: { LOG_LEVEL: env === 'prod' ? 'info' : 'debug', DEPLOY_ENV: env },
  }));
}
