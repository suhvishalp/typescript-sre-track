// A second front end for the same domain: a tiny read-only HTTP API. Finished: run it, don't edit it.
//
//   npx tsx sessions/12-integration-workshop/src/http.ts
//   curl "http://localhost:8080/incidents?status=open"
//
// Same IncidentService, same validator, same store as opsctl. Only the adapter at the edge is different.
import { createServer } from 'node:http';

import { clockFromEnv } from './adapters/clock.js';
import {
  JsonFileIncidentRepository,
  resolveStorePath,
} from './adapters/json-file-repository.js';
import { IncidentService, validateFilter } from './domain/index.js';

const service = new IncidentService(
  new JsonFileIncidentRepository(resolveStorePath(undefined, process.env)),
  clockFromEnv(process.env),
);
const port = Number(process.env.PORT ?? '8080');

const server = createServer(async (request, response) => {
  const send = (status: number, body: unknown) => {
    response.writeHead(status, { 'content-type': 'application/json' });
    response.end(`${JSON.stringify(body, null, 2)}\n`);
  };
  const url = new URL(request.url ?? '/', 'http://localhost');
  if (request.method !== 'GET' || url.pathname !== '/incidents') {
    send(404, { error: 'try GET /incidents?status=open&service=payments-api' });
    return;
  }
  // Query parameters are outside data: the same validator as the CLI flags.
  const filter = validateFilter(Object.fromEntries(url.searchParams));
  if (!filter.ok) {
    send(400, { errors: filter.error });
    return;
  }
  send(200, await service.list(filter.value));
});

server.listen(port, () => {
  console.log(`opsctl http: GET http://localhost:${port}/incidents`);
});
