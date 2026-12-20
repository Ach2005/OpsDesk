import { dispatch, isolatedCollections } from './offline.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { start } from '../src/startup.js';
import { createApp } from '../src/app.js';
import Ticket from '../src/models/Ticket.js';
import User from '../src/models/User.js';
import { temporaryDatabase } from './database.js';

const origin = 'http://localhost:5173';
const secret = randomBytes(32).toString('hex');
const config = { NODE_ENV: 'test', PORT: '0', JWT_SECRET: secret };
const password = randomBytes(16).toString('hex');
const account = { name: 'Test', email: 'one@example.test', password, role: 'admin' };
const ticket = {
  title: 'Test [1]', customerName: 'Fixture', customerEmail: 'test@example.test',
  description: 'Integration fixture', category: 'Billing', priority: 'Critical',
};

function session(server) {
  let cookie = '';
  return async (method, path, expected, body, headers = {}) => {
    const requestHeaders = { Origin: origin, 'X-OpsDesk': '1', 'Content-Type': 'application/json', cookie, ...headers };
    const response = server.listening ? await fetch('http://127.0.0.1:' + server.address().port + '/api' + path, {
      method, headers: requestHeaders,
      body: JSON.stringify(body),
    }) : await dispatch(server, method, path, requestHeaders, body);
    const raw = await response.text();
    assert.equal(response.status, expected, method + ' ' + path + ' returned ' + response.status);
    const setCookie = response.headers.get('set-cookie');
    if (setCookie) cookie = setCookie.split(';')[0];
    if (expected === 204) assert.equal(raw, '');
    return { ...JSON.parse(raw || '{}'), setCookie, headers: response.headers };
  };
}

test('startup binds an ephemeral loopback listener with a stubbed database connection', async t => {
  t.mock.method(mongoose, 'connect', async () => mongoose);
  const server = await start({ ...config, MONGO_URI: 'stub' });
  try {
    assert.equal(server.address().address, '127.0.0.1');
    assert.ok(server.address().port > 0);
    const result = await dispatch(server.listeners('request')[0], 'GET', '/health', {});
    assert.equal(JSON.parse(result.text()).success, true);
  } finally {
    server.close();
  }
});

test('production cookies require HTTPS and use cross-site attributes', async () => {
  const app = createApp({ ...config, NODE_ENV: 'production', CLIENT_ORIGINS: 'https://app.example.test' });
  const result = await session(app)('POST', '/auth/logout', 204, undefined, { Origin: 'https://app.example.test' });
  assert.match(result.setCookie, /Secure/);
  assert.match(result.setCookie, /SameSite=None/);
  assert.match(result.setCookie, /HttpOnly/);
});

test('startup rejects missing or unsafe configuration', async () => {
  assert.throws(() => createApp({}));
  assert.throws(() => createApp({ ...config, NODE_ENV: 'production', CLIENT_ORIGINS: origin }));
  await assert.rejects(start(config), /MongoDB/);
});

const integration = process.env.OPSDESK_INTEGRATION === '1';
test(integration ? 'Temporary MongoDB and HTTP server' : 'In-process API with mock collections', async t => {
  if (!integration) isolatedCollections(t);
  const server = integration
    ? await start({ ...config, MONGO_URI: await temporaryDatabase(t) })
    : createApp(config);
  try {
    if (integration) await User.init();
    const a = session(server);
    const b = session(server);
    const anon = session(server);
    await t.test('health, CORS, CSRF and anonymous rejection', async () => {
      const health = await anon('GET', '/health', 200);
      assert.equal(health.success, true);
      assert.equal(health.headers.get('access-control-allow-origin'), origin);
      assert.equal(health.headers.get('access-control-allow-credentials'), 'true');
      await anon('GET', '/tickets', 401);
      await anon('GET', '/dashboard/stats', 401);
      await anon('GET', '/auth/me', 401, undefined, { cookie: 'session=invalid' });
      await anon('POST', '/auth/register', 403, account, { Origin: 'https://example.test' });
      await anon('POST', '/auth/register', 403, account, { 'X-OpsDesk': '' });
    });
    await t.test('registration, duplicate, restoration, logout, login and role protection', async () => {
      const result = await a('POST', '/auth/register', 201, account);
      assert.equal(result.token, undefined);
      assert.equal(result.user.password, undefined);
      assert.equal(result.user.role, 'user');
      assert.match(result.setCookie, /HttpOnly/);
      assert.match(result.setCookie, /SameSite=Lax/);
      assert.match(result.setCookie, /Max-Age=28800/);
      assert.deepEqual((await a('GET', '/auth/me', 200)).user, result.user);
      await anon('POST', '/auth/register', 409, { ...account, email: account.email.toUpperCase() });
      await a('POST', '/auth/logout', 204);
      await a('GET', '/auth/me', 401);
      await a('POST', '/auth/login', 401, { ...account, password: secret });
      await a('POST', '/auth/login', 200, account);
      await b('POST', '/auth/register', 201, { ...account, email: 'two@example.test' });
    });
    const user = (await a('GET', '/auth/me', 200)).user;
    const other = (await b('GET', '/auth/me', 200)).user;
    const first = (await a('POST', '/tickets', 201, { ...ticket, owner: other.id })).data;
    const path = '/tickets/' + first._id;
    await t.test('ownership enforced on every operation and statistics', async () => {
      assert.equal(first.owner, user.id);
      await b('GET', path, 404);
      await b('PUT', path, 404, { title: 'Changed' });
      await b('DELETE', path, 404);
      assert.equal((await b('GET', '/tickets', 200)).count, 0);
      assert.equal((await b('GET', '/dashboard/stats', 200)).data.total, 0);
    });
    await t.test('strict IDs, field errors, enums and query validation', async () => {
      await a('GET', '/tickets/bad', 400);
      await a('GET', '/tickets?status=Bad', 400);
      await a('GET', '/tickets?sort=random', 400);
      await a('POST', '/tickets', 400, { title: 'Only title' });
      const bad = await a('PUT', path, 400, { customerEmail: 'invalid' });
      assert.ok(bad.errors.customerEmail);
      await a('PUT', path, 400, { status: 'invalid' });
      await a('PUT', path, 400, { title: { $gt: '' } });
    });
    await t.test('read, update, literal search, combined filters, date order and chart totals', async () => {
      assert.equal((await a('GET', path, 200)).data.title, ticket.title);
      const updated = await a('PUT', path, 200, { status: 'Resolved', owner: other.id });
      assert.equal(updated.data.owner, user.id);
      const second = await a('POST', '/tickets', 201, { ...ticket, title: 'Other', priority: 'Low' });
      const match = await a('GET', '/tickets?search=%5B&category=Billing&priority=Critical&status=Resolved', 200);
      assert.deepEqual(match.data.map(row => row._id), [first._id]);
      assert.equal((await a('GET', '/tickets?priority=Low&status=Resolved', 200)).count, 0);
      assert.equal((await a('GET', '/tickets?sort=oldest', 200)).data[0]._id, first._id);
      assert.equal((await a('GET', '/tickets', 200)).data[0]._id, second.data._id);
      assert.deepEqual((await a('GET', '/dashboard/stats', 200)).data, {
        total: 2, critical: 1, open: 1, resolved: 1, inProgress: 0,
        statuses: { Open: 1, 'In Progress': 0, Resolved: 1 },
        priorities: { Low: 1, Medium: 0, High: 0, Critical: 1 },
      });
      await a('DELETE', path, 204);
      await a('GET', path, 404);
    });
    await t.test('legacy tickets require administrator role from database', async () => {
      const legacy = await Ticket.collection.insertOne({ ...ticket, status: 'Open' });
      const url = '/tickets/' + legacy.insertedId;
      await a('GET', url, 404);
      await b('GET', url, 404);
      await User.updateOne({ _id: other.id }, { role: 'admin' });
      assert.equal((await b('GET', '/tickets', 200)).count, 2);
      assert.equal((await b('GET', '/dashboard/stats', 200)).data.total, 2);
      await b('GET', url, 200);
      await b('PUT', url, 200, { status: 'Resolved' });
      await b('DELETE', url, 204);
    });
    await t.test('failed login throttling', async () => {
      for (let i = 0; i < 8; i++)
        await anon('POST', '/auth/login', 401, { email: 'absent@example.test', password });
      await anon('POST', '/auth/login', 429, account);
    });
  } finally {
    if (integration) server.close();
    await mongoose.disconnect();
  }
});
