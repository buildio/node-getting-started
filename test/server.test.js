const assert = require('node:assert/strict');
const { once } = require('node:events');
const { after, before, describe, it } = require('node:test');
const { app } = require('../server.js');

// GREETING is read on each request, so keep it set until the suite closes.
async function serve(env) {
  const saved = process.env;
  process.env = { ...saved };
  delete process.env.GREETING;
  Object.assign(process.env, env);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    get: (path) => fetch(base + path),
    close: async () => {
      try {
        await server[Symbol.asyncDispose]();
      } finally {
        process.env = saved;
      }
    },
  };
}

describe('default config', () => {
  let app;
  before(async () => { app = await serve({}); });
  after(() => app.close());

  it('renders the landing page with the default greeting', async () => {
    const res = await app.get('/');
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /Hello from Build!/);
    assert.match(html, /Process started at/);
  });

  it('returns the default greeting from the API', async () => {
    const res = await app.get('/api/greeting');
    assert.deepEqual(await res.json(), { greeting: 'Hello from Build!' });
  });

  it('reports status', async () => {
    const body = await (await app.get('/api/status')).json();
    assert.equal(body.status, 'ok');
  });
});

describe('GREETING set', () => {
  let app;
  before(async () => { app = await serve({ GREETING: 'Configured through Build' }); });
  after(() => app.close());

  it('returns the configured greeting', async () => {
    const res = await app.get('/api/greeting');
    assert.deepEqual(await res.json(), { greeting: 'Configured through Build' });
  });
});
