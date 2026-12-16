/**
 * Module 08 · Code-along 2 — Infrastructure as data: Kubernetes and Terraform JSON
 *
 * Run it:    npm run lab -- 08 walk 2
 * Check it:  npm run typecheck
 *
 * TRY lines are experiments: uncomment or change one, observe, then put it back.
 *
 * Files go to a fresh temp folder that is deleted at the end.
 */
// TODO (STEP 2.3): import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
//                  import { tmpdir } from 'node:os';
//                  import { join } from 'node:path';

// Given: the services and their SLO latency targets.
export const services = [
  'checkout-api',
  'inventory-api',
  'payments-api',
] as const;
export const latencyTargetMs = 300;

// STEP 2.1 — A Kubernetes object is just data with apiVersion, kind, metadata.
// TODO: interface ConfigMap { apiVersion: 'v1'; kind: 'ConfigMap';
//         metadata: { name: string; namespace: string; labels: Record<string, string> };
//         data: Record<string, string>; }
// TODO: function sloConfigMap(service: string): ConfigMap
//         name `${service}-slo`, namespace 'shop', labels { 'app.kubernetes.io/name': service },
//         data { AVAILABILITY_TARGET: '0.999', LATENCY_TARGET_MS: String(latencyTargetMs) }.
// TODO: log '2.1', JSON.stringify(sloConfigMap('checkout-api')).

// TRY 2.1 — uncomment: kind is a literal type, so a typo cannot slip through.
// const bad: ConfigMap = { ...sloConfigMap('checkout-api'), kind: 'Configmap' };

// STEP 2.2 — Terraform also reads JSON: main.tf.json. One alarm per service.
// TODO: const terraform = {
//         terraform: { required_version: '>= 1.5.0' },
//         resource: { aws_cloudwatch_metric_alarm: Object.fromEntries(services.map((service) => [
//           service.replace(/-/g, '_') + '_p95',
//           { alarm_name: `${service}-p95-latency`, namespace: 'Shop/HTTP', metric_name: 'Latency',
//             dimensions: { Service: service }, extended_statistic: 'p95', period: 300,
//             evaluation_periods: 3, comparison_operator: 'GreaterThanOrEqualToThreshold',
//             threshold: latencyTargetMs },
//         ])) },
//       };
// TODO: log '2.2 alarms:', the alarm keys joined by ', '.

// STEP 2.3 — Write everything into a temp folder, read it back, clean up.
// TODO: const dir = await mkdtemp(join(tmpdir(), 'iac-'));
//       try {
//         write configmap-<service>.json for each service and main.tf.json
//           (JSON.stringify(value, null, 2) + '\n');
//         log '2.3 files:', (await readdir(dir)).sort().join(' ');
//         const back: unknown = JSON.parse(await readFile(join(dir, 'main.tf.json'), 'utf8'));
//         log '2.3 round trip equal:', JSON.stringify(back) === JSON.stringify(terraform);
//         log '2.3 next: kubectl apply --dry-run=client -f <dir> · terraform -chdir=<dir> plan';
//       } finally { await rm(dir, { recursive: true, force: true }); }
