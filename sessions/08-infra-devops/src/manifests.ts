// Typed ServiceSpec → Kubernetes Deployment + Service, as plain objects.
// JSON is valid input for `kubectl apply -f`, so no YAML library is needed.
// TODO (task 3): you will also need mkdir and writeFile from 'node:fs/promises'.
import { join } from 'node:path';

export interface ServiceSpec {
  readonly name: string;
  readonly image: string;
  readonly replicas: number;
  readonly port: number;
  readonly healthPath: string;
  readonly team: string;
  readonly resources: { readonly cpu: string; readonly memory: string };
  readonly env?: Readonly<Record<string, string>>;
}

export type Labels = Record<string, string>;

export interface Probe {
  httpGet: { path: string; port: 'http' };
  initialDelaySeconds: number;
  periodSeconds: number;
  failureThreshold: number;
}

export interface Container {
  name: string;
  image: string;
  ports: { name: 'http'; containerPort: number }[];
  env: { name: string; value: string }[];
  resources: {
    requests: { cpu: string; memory: string };
    limits: { memory: string };
  };
  readinessProbe: Probe;
  livenessProbe: Probe;
}

export interface Deployment {
  apiVersion: 'apps/v1';
  kind: 'Deployment';
  metadata: { name: string; labels: Labels };
  spec: {
    replicas: number;
    selector: { matchLabels: Labels };
    template: {
      metadata: { labels: Labels };
      spec: { containers: Container[] };
    };
  };
}

export interface KubeService {
  apiVersion: 'v1';
  kind: 'Service';
  metadata: { name: string; labels: Labels };
  spec: {
    type: 'ClusterIP';
    selector: Labels;
    ports: { name: 'http'; port: number; targetPort: 'http' }[];
  };
}

export type Manifest = Deployment | KubeService;

/** Every problem with the spec, so one run reports them all. Empty array = valid. */
export function validateSpec(spec: ServiceSpec): string[] {
  const errors: string[] = [];
  // TODO: name is a DNS label: /^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/ and at most 63 characters.
  // TODO: image has a tag after the last ':' and the tag is not 'latest'.
  // TODO: replicas is a whole number >= 0; port is a whole number 1-65535.
  // TODO: healthPath starts with '/'; team is not blank.
  if (spec.name === '') errors.push('name must not be empty');
  return errors;
}

export function toManifests(spec: ServiceSpec): [Deployment, KubeService] {
  // TODO: throw an Error listing every validateSpec() problem (join them with '; ').
  // TODO: selector labels = { 'app.kubernetes.io/name': name }.
  //       all labels = selector + 'app.kubernetes.io/managed-by': 'opsctl' + team.
  //       Deployment: metadata.labels and template labels = all labels; matchLabels = selector.
  //       Service: metadata.labels = all labels; spec.selector = selector.
  //       Give every place its own copy ({ ...labels }) so editing one never changes another.
  // TODO: env → [{ name, value }] sorted by name ([] when spec.env is missing).
  // TODO: resources: requests { cpu, memory }, limits { memory } (no CPU limit).
  // TODO: readinessProbe: initialDelaySeconds 5, periodSeconds 5; livenessProbe: 15 and 10.
  //       Both: httpGet { path: spec.healthPath, port: 'http' }, failureThreshold 3.
  const probe: Probe = {
    httpGet: { path: '/', port: 'http' },
    initialDelaySeconds: 0,
    periodSeconds: 10,
    failureThreshold: 1,
  };
  const deployment: Deployment = {
    apiVersion: 'apps/v1',
    kind: 'Deployment',
    metadata: { name: spec.name, labels: {} },
    spec: {
      replicas: 1,
      selector: { matchLabels: {} },
      template: {
        metadata: { labels: {} },
        spec: {
          containers: [
            {
              name: spec.name,
              image: spec.image,
              ports: [{ name: 'http', containerPort: spec.port }],
              env: [],
              resources: {
                requests: { cpu: '', memory: '' },
                limits: { memory: '' },
              },
              readinessProbe: probe,
              livenessProbe: probe,
            },
          ],
        },
      },
    },
  };
  const service: KubeService = {
    apiVersion: 'v1',
    kind: 'Service',
    metadata: { name: spec.name, labels: {} },
    spec: {
      type: 'ClusterIP',
      selector: {},
      ports: [{ name: 'http', port: 80, targetPort: 'http' }],
    },
  };
  return [deployment, service];
}

/**
 * Write each manifest to `<dir>/<kind>-<name>.json` (kind in lower case), pretty-printed
 * with a trailing newline. Creates `dir` if needed. Returns the paths in input order.
 */
export async function writeManifests(
  dir: string,
  manifests: readonly Manifest[],
): Promise<string[]> {
  // TODO: mkdir(dir, { recursive: true }), then for each manifest write
  //       JSON.stringify(manifest, null, 2) + '\n' and collect the path.
  return manifests.map((m) => join(dir, `${m.metadata.name}.json`));
}
