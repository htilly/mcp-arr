// Request and service tools against a local stub. Build first: npm run build
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const entry = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'index.js');
let stub, client, requests = [];

before(async () => {
  stub = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      requests.push({ method: req.method, url: req.url, body: body ? JSON.parse(body) : undefined });
      res.setHeader('Content-Type', 'application/json');
      if (req.url === '/api/v1/request') return res.end(JSON.stringify({ id: 5, status: 2 }));
      if (req.url === '/api/v1/service/radarr/0') {
        return res.end(JSON.stringify({ server: { id: 0, name: 'Radarr', apiKey: 'leak' }, profiles: [{ id: 1, name: 'Any' }], rootFolders: [] }));
      }
      res.end('{}');
    });
  });
  await new Promise((resolve) => stub.listen(0, '127.0.0.1', resolve));
  client = new Client({ name: 'overseerr-test', version: '1.0.0' });
  await client.connect(new StdioClientTransport({
    command: process.execPath,
    args: [entry],
    env: { PATH: process.env.PATH, OVERSEERR_URL: `http://127.0.0.1:${stub.address().port}`, OVERSEERR_API_KEY: 'dummy' },
  }));
});

after(async () => { await client.close(); stub.close(); });

const call = (name, args) => { requests = []; return client.callTool({ name, arguments: args }); };

test('a TV request sends the chosen seasons, and needs some', async () => {
  const refused = await call('overseerr_request_media', { mediaType: 'tv', tmdbId: 10 });
  assert.equal(refused.isError, true);
  assert.equal(requests.length, 0);
  await call('overseerr_request_media', { mediaType: 'tv', tmdbId: 10, seasons: [2] });
  assert.deepEqual(requests[0].body, { mediaType: 'tv', mediaId: 10, seasons: [2] });
});

test('server 0 can be read and its API key is not passed on', async () => {
  const result = await call('overseerr_get_services', { mediaType: 'movie', serverId: 0 });
  assert.match(result.content[0].text, /Any/);
  assert.doesNotMatch(result.content[0].text, /leak/);
});
