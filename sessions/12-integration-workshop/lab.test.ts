import { execFile } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';

import { fixedClock } from './src/adapters/clock.js';
import { InMemoryIncidentRepository } from './src/adapters/memory-repository.js';
import { parseCommandLine } from './src/cli/parse.js';
import { runCommand } from './src/cli/run.js';
import {
  IncidentService,
  type CreateIncident,
  type Incident,
} from './src/domain/index.js';

const NOW = '2026-12-17T15:00:00.000Z';

function newService(seed: readonly Incident[] = []) {
  const repository = new InMemoryIncidentRepository(seed);
  return {
    repository,
    service: new IncidentService(repository, fixedClock(NOW)),
  };
}

const seed: Incident[] = [
  {
    id: 'INC-1001',
    service: 'checkout-api',
    title: 'Checkout 5xx above SLO',
    severity: 'critical',
    status: 'acknowledged',
    openedAt: '2026-12-16T09:00:00.000Z',
    updatedAt: '2026-12-16T09:04:00.000Z',
    assignee: 'dana',
    tags: [],
  },
  {
    id: 'INC-1002',
    service: 'payments-api',
    title: 'p95 latency 450 ms',
    severity: 'major',
    status: 'open',
    openedAt: '2026-12-16T10:15:00.000Z',
    updatedAt: '2026-12-16T10:15:00.000Z',
    tags: [],
  },
  {
    id: 'INC-1003',
    service: 'payments-api',
    title: 'Card provider timeouts',
    severity: 'critical',
    status: 'resolved',
    openedAt: '2026-12-15T14:00:00.000Z',
    updatedAt: '2026-12-15T16:30:00.000Z',
    tags: [],
  },
];

describe('task 1 · parseCommandLine', () => {
  test('create: flags become a typed create command; --json and --store are global options', () => {
    expect(
      parseCommandLine([
        'incident',
        'create',
        '--service',
        'checkout-api',
        '--title',
        'Checkout 5xx',
        '--severity',
        'critical',
        '--assignee',
        'dana',
        '--json',
        '--store',
        'x.json',
      ]),
    ).toEqual({
      ok: true,
      value: {
        command: {
          kind: 'create',
          input: {
            service: 'checkout-api',
            title: 'Checkout 5xx',
            severity: 'critical',
            assignee: 'dana',
          },
        },
        options: { json: true, store: 'x.json' },
      },
    });
  });

  test('list: optional --status and --service filters', () => {
    expect(parseCommandLine(['incident', 'list'])).toEqual({
      ok: true,
      value: {
        command: { kind: 'list', filter: {} },
        options: { json: false, store: undefined },
      },
    });
    expect(
      parseCommandLine([
        'incident',
        'list',
        '--status',
        'open',
        '--service',
        'payments-api',
      ]),
    ).toMatchObject({
      ok: true,
      value: {
        command: {
          kind: 'list',
          filter: { status: 'open', service: 'payments-api' },
        },
      },
    });
  });

  test('update: the id is a positional argument, the changes are flags', () => {
    expect(
      parseCommandLine([
        'incident',
        'update',
        'INC-1001',
        '--status',
        'mitigated',
        '--assignee',
        'sam',
      ]),
    ).toMatchObject({
      ok: true,
      value: {
        command: {
          kind: 'update',
          id: 'INC-1001',
          changes: { status: 'mitigated', assignee: 'sam' },
        },
      },
    });
  });

  test('usage errors say what is wrong', () => {
    const error = (argv: string[]) => {
      const result = parseCommandLine(argv);
      return result.ok ? 'no error' : result.error;
    };
    expect(
      error(['incident', 'create', '--service', 'search-api', '--title', 'x']),
    ).toContain(
      'service: expected one of checkout-api, inventory-api, payments-api (got "search-api")',
    );
    expect(
      error(['incident', 'create', '--service', 'checkout-api']),
    ).toContain('title: required');
    expect(
      error([
        'incident',
        'create',
        '--service',
        'checkout-api',
        '--title',
        'x',
        '--status',
        'open',
      ]),
    ).toContain('status: not allowed here');
    expect(error(['incident', 'list', '--severity', 'major'])).toContain(
      'severity: not allowed here',
    );
    expect(error(['incident', 'update', '--status', 'open'])).toContain(
      'update needs an incident id',
    );
    expect(error(['incident', 'update', 'INC-1001'])).toContain(
      'nothing to change',
    );
    expect(error(['incident', 'list', 'INC-1001'])).toContain(
      'unexpected argument "INC-1001"',
    );
  });
});

describe('task 2 · IncidentService', () => {
  test('create: the service sets id, status, timestamps and defaults, and saves', async () => {
    const { repository, service } = newService();
    const input: CreateIncident = {
      service: 'checkout-api',
      title: 'Checkout 5xx',
    };
    const first = await service.create(input);
    const second = await service.create({
      ...input,
      severity: 'critical',
      assignee: 'dana',
    });
    expect(first).toEqual({
      id: 'INC-1001',
      service: 'checkout-api',
      title: 'Checkout 5xx',
      severity: 'major',
      status: 'open',
      openedAt: NOW,
      updatedAt: NOW,
      tags: [],
    });
    expect(second).toMatchObject({
      id: 'INC-1002',
      severity: 'critical',
      assignee: 'dana',
    });
    expect(await repository.list()).toEqual([first, second]);
  });

  test('list: every filter that is set must match', async () => {
    const { service } = newService(seed);
    const ids = async (filter: Parameters<IncidentService['list']>[0]) =>
      (await service.list(filter)).map((incident) => incident.id);
    expect(await ids({})).toEqual(['INC-1001', 'INC-1002', 'INC-1003']);
    expect(await ids({ service: 'payments-api' })).toEqual([
      'INC-1002',
      'INC-1003',
    ]);
    expect(await ids({ status: 'open', service: 'payments-api' })).toEqual([
      'INC-1002',
    ]);
    expect(await ids({ status: 'mitigated' })).toEqual([]);
  });

  test('update: applies the changes, moves updatedAt, keeps id and openedAt', async () => {
    const { repository, service } = newService(seed);
    const result = await service.update('INC-1002', {
      status: 'acknowledged',
      assignee: 'sam',
    });
    const expected = {
      ...seed[1],
      status: 'acknowledged',
      assignee: 'sam',
      updatedAt: NOW,
    };
    expect(result).toEqual({ ok: true, value: expected });
    expect(await repository.findById('INC-1002')).toEqual(expected);
  });

  test('update: unknown id and backwards status are typed errors, and nothing is saved', async () => {
    const { repository, service } = newService(seed);
    expect(await service.update('INC-9999', { status: 'resolved' })).toEqual({
      ok: false,
      error: { kind: 'not-found', id: 'INC-9999' },
    });
    expect(await service.update('INC-1001', { status: 'open' })).toEqual({
      ok: false,
      error: {
        kind: 'invalid-transition',
        id: 'INC-1001',
        from: 'acknowledged',
        to: 'open',
      },
    });
    expect(await repository.list()).toEqual(seed);
  });
});

describe('task 3 · runCommand', () => {
  test('text and JSON output for create and list', async () => {
    const { service } = newService();
    const created = await runCommand(
      {
        kind: 'create',
        input: {
          service: 'payments-api',
          title: 'p95 latency 450 ms',
          assignee: 'dana',
        },
      },
      { service, json: false },
    );
    expect(created).toEqual({
      exitCode: 0,
      stdout: [
        'created INC-1001  open          major     payments-api   p95 latency 450 ms  @dana',
      ],
      stderr: [],
    });
    const empty = await runCommand(
      { kind: 'list', filter: { status: 'resolved' } },
      { service, json: false },
    );
    expect(empty.stdout).toEqual(['no incidents']);
    const listed = await runCommand(
      { kind: 'list', filter: {} },
      { service, json: true },
    );
    expect(listed.exitCode).toBe(0);
    expect(JSON.parse(listed.stdout.join('\n'))).toMatchObject([
      { id: 'INC-1001', status: 'open' },
    ]);
  });

  test('update errors: exit code 1 and one message on stderr', async () => {
    const { service } = newService(seed);
    const missing = await runCommand(
      { kind: 'update', id: 'INC-9999', changes: { status: 'resolved' } },
      { service, json: false },
    );
    expect(missing).toEqual({
      exitCode: 1,
      stdout: [],
      stderr: ['opsctl: no incident with id "INC-9999"'],
    });
    const backwards = await runCommand(
      { kind: 'update', id: 'INC-1003', changes: { status: 'open' } },
      { service, json: false },
    );
    expect(backwards.exitCode).toBe(1);
    expect(backwards.stderr.join('\n')).toContain(
      'INC-1003 is resolved; status only moves forward',
    );
  });
});

// ── End to end: the real opsctl entry point, run with tsx in a child process ──────────────

const execFileAsync = promisify(execFile);
const tsxLoader = pathToFileURL(
  createRequire(import.meta.url).resolve('tsx'),
).href;
const opsctlEntry = path.join(import.meta.dirname, 'src', 'opsctl.ts');

interface CliResult {
  code: number;
  stdout: string[];
  stderr: string[];
}

const lines = (text: string) =>
  text === '' ? [] : text.trimEnd().split(/\r?\n/);

/** Run opsctl with a fixed clock, whatever the exit code. */
async function opsctl(
  args: string[],
  env: NodeJS.ProcessEnv = {},
): Promise<CliResult> {
  try {
    const { stdout, stderr } = await execFileAsync(
      process.execPath,
      ['--import', tsxLoader, opsctlEntry, ...args],
      {
        env: {
          ...process.env,
          OPSCTL_STORE: undefined,
          OPSCTL_NOW: NOW,
          ...env,
        },
        timeout: 30_000,
      },
    );
    return { code: 0, stdout: lines(stdout), stderr: lines(stderr) };
  } catch (error) {
    const failure = error as {
      code?: number;
      stdout?: string;
      stderr?: string;
    };
    return {
      code: typeof failure.code === 'number' ? failure.code : -1,
      stdout: lines(failure.stdout ?? ''),
      stderr: lines(failure.stderr ?? ''),
    };
  }
}

describe('opsctl end to end', () => {
  let folder = '';
  let store = '';

  beforeAll(async () => {
    folder = await mkdtemp(path.join(os.tmpdir(), 'sre-12-'));
    store = path.join(folder, 'incidents.json');
  });

  afterAll(async () => {
    if (folder) await rm(folder, { recursive: true, force: true });
  });

  test('create, update and list against a --store file', async () => {
    const create = await opsctl([
      'incident',
      'create',
      '--service',
      'checkout-api',
      '--title',
      'Checkout 5xx above SLO',
      '--severity',
      'critical',
      '--store',
      store,
    ]);
    expect(create).toEqual({
      code: 0,
      stdout: [
        'created INC-1001  open          critical  checkout-api   Checkout 5xx above SLO',
      ],
      stderr: [],
    });
    const update = await opsctl([
      'incident',
      'update',
      'INC-1001',
      '--status',
      'acknowledged',
      '--assignee',
      'sam',
      '--store',
      store,
    ]);
    expect(update.code).toBe(0);
    expect(update.stdout).toEqual([
      'updated INC-1001  acknowledged  critical  checkout-api   Checkout 5xx above SLO  @sam',
    ]);
    const list = await opsctl(['incident', 'list', '--store', store]);
    expect(list.stdout).toEqual([
      'INC-1001  acknowledged  critical  checkout-api   Checkout 5xx above SLO  @sam',
    ]);
    const saved = JSON.parse(await readFile(store, 'utf8')) as unknown;
    expect(saved).toMatchObject([
      { id: 'INC-1001', status: 'acknowledged', openedAt: NOW },
    ]);
  });

  test('OPSCTL_STORE is used when --store is absent; --json prints parseable JSON', async () => {
    const env = { OPSCTL_STORE: store };
    await opsctl(
      [
        'incident',
        'create',
        '--service',
        'payments-api',
        '--title',
        'p95 latency 450 ms',
      ],
      env,
    );
    const result = await opsctl(
      ['incident', 'list', '--service', 'payments-api', '--json'],
      env,
    );
    expect(result.code).toBe(0);
    expect(JSON.parse(result.stdout.join('\n'))).toEqual([
      {
        id: 'INC-1002',
        service: 'payments-api',
        title: 'p95 latency 450 ms',
        severity: 'major',
        status: 'open',
        openedAt: NOW,
        updatedAt: NOW,
        tags: [],
      },
    ]);
  });

  test('an unknown id exits with 1 and a clear message on stderr', async () => {
    const result = await opsctl([
      'incident',
      'update',
      'INC-9999',
      '--status',
      'resolved',
      '--store',
      store,
    ]);
    expect(result).toEqual({
      code: 1,
      stdout: [],
      stderr: ['opsctl: no incident with id "INC-9999"'],
    });
  });

  test('usage errors exit with 2 and point at help', async () => {
    const result = await opsctl([
      'incident',
      'create',
      '--service',
      'checkout-api',
      '--title',
      'x',
      '--severity',
      'huge',
      '--store',
      store,
    ]);
    expect(result).toEqual({
      code: 2,
      stdout: [],
      stderr: [
        'opsctl: severity: expected one of critical, major, minor (got "huge")',
        'Run "opsctl help" for usage.',
      ],
    });
    expect(
      (await opsctl(['incident', 'delete', 'INC-1001', '--store', store])).code,
    ).toBe(2);
  });
});

describe('module boundaries', () => {
  test('src/domain imports nothing from node:, the adapters or the CLI', () => {
    const domain = path.join(import.meta.dirname, 'src', 'domain');
    for (const name of readdirSync(domain)) {
      const source = readFileSync(path.join(domain, name), 'utf8');
      const imports = [...source.matchAll(/from\s+'([^']+)'/g)].map(
        (match) => match[1],
      );
      expect(imports, name).not.toContainEqual(
        expect.stringMatching(/^node:|adapters|cli/),
      );
    }
  });
});
