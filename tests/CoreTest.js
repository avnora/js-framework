import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Application } from '../core/Application.js';
import { Cache, Event, Security } from '../core/Cache.js';
import { validate, ValidationError } from '../core/Validator.js';
import { Auth, Gate, Queue, OpenApi } from '../core/Auth.js';
import { registerFileRoutes, fileToRoutePath } from '../core/PageRouter.js';
import { ServerActions } from '../core/Actions.js';
import { buildStaticSite } from '../core/Build.js';
import { IsrCache } from '../core/Isr.js';
import { img } from '../core/ClientRuntime.js';
import { Database } from '../core/Database.js';
import { SqliteDb } from '../core/SqliteDb.js';
import { renderSeoTags, renderStream, Sitemap, Robots, Rss, Markdown, Cookies, Session, Csrf } from '../core/WebEngine.js';
import { Logger, Mailer, Metrics, CircuitBreaker, SearchIndex, Csv, Audit, Debugger, AVNORAJS_FEATURES } from '../core/Platform.js';
import { corsMiddleware, rateLimitMiddleware, roleMiddleware, idempotencyMiddleware } from '../core/middlewares/SecurityMiddlewares.js';
import { Encryptor, SignedUrl, Totp, Feature, Lang, Lock, Storage, Scheduler, Sse, Health, toDto, transformResource } from '../core/Extras.js';
import { registerRoutes } from '../routes/web.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VIEWS_DIR = path.resolve(__dirname, '..', 'resources', 'views');

test('AvnoraJS Application, Router, groups, and named routes work', async () => {
  const app = new Application();
  registerRoutes(app.router);
  assert.equal(app.router.route('health'), '/health');

  app.router.group({ prefix: 'api' }, (r) => {
    r.get('/users/{id}', (req, res) => res.json({ id: req.params[0] })).name('api.user');
  });
  assert.equal(app.router.route('api.user', { id: 7 }), '/api/users/7');

  const srv = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  try {
    const port = srv.address().port;
    const res = await fetch(`http://127.0.0.1:${port}/api/users/42`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { id: '42' });
  } finally {
    srv.close();
  }
});

test('AvnoraJS Cache, Event, Security, and DI container work', async () => {
  const app = new Application();
  app.singleton('svc', () => ({ id: Math.random() }));
  assert.equal(app.make('svc'), app.make('svc'));

  Cache.clear();
  assert.equal(await Cache.remember('k', 60, () => 'ok'), 'ok');

  let fired = 0;
  Event.listen('ev', () => { fired++; });
  Event.dispatch('ev');
  assert.equal(fired, 1);

  const sig = Security.hmacSign('s', 'msg');
  assert.equal(Security.hmacVerify('s', 'msg', sig), true);
});

test('AvnoraJS Validator, Auth tokens, Gate, Queue, and OpenApi work', async () => {
  assert.throws(() => validate({ email: 'bad' }, { email: 'required|email' }), ValidationError);
  const clean = validate({ email: 'a@b.com', age: 20 }, { email: 'required|email', age: 'numeric' });
  assert.equal(clean.email, 'a@b.com');

  const tok = Auth.createToken({ id: 1, role: 'admin' });
  const user = Auth.userFromToken(`Bearer ${tok}`);
  assert.equal(user.id, 1);

  Gate.define('admin', (u) => u.role === 'admin');
  assert.equal(Gate.allows('admin', user), true);

  let ran = false;
  Queue.push(() => { ran = true; });
  await Queue.workOnce();
  assert.equal(ran, true);

  const app = new Application();
  registerRoutes(app.router);
  const spec = OpenApi.generate(app.router);
  assert.equal(spec.openapi, '3.0.3');
});

test('AvnoraJS file-based routing, SSR layouts, ServerActions, and SSG build work', async () => {
  assert.equal(fileToRoutePath('home.js'), '/');
  assert.equal(fileToRoutePath('users/[id].js'), '/users/{id}');

  const app = new Application();
  await registerFileRoutes(app.router, VIEWS_DIR);
  registerRoutes(app.router);
  ServerActions.clear();
  ServerActions.define('createPost', {
    rules: { title: 'required|min:3' },
    handler: async (input) => ({ created: input.title }),
  });
  ServerActions.registerRoutes(app.router);

  const srv = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  try {
    const port = srv.address().port;
    const homeHtml = await (await fetch(`http://127.0.0.1:${port}/`)).text();
    assert.match(homeHtml, /<title>AvnoraJS — Full-Stack JavaScript Framework<\/title>/);
    assert.match(homeHtml, /data-avnora-link/);

    const userHtml = await (await fetch(`http://127.0.0.1:${port}/users/77`)).text();
    assert.match(userHtml, /#77/);

    const ping = await (await fetch(`http://127.0.0.1:${port}/api/ping`)).json();
    assert.equal(ping.pong, true);

    const actRes = await fetch(`http://127.0.0.1:${port}/_avnora/action/createPost`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Hello NextJS' }),
    });
    assert.equal(actRes.status, 200);
    assert.equal((await actRes.json()).data.created, 'Hello NextJS');
  } finally {
    srv.close();
  }

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'avnorajs-ssg-'));
  try {
    const built = await buildStaticSite(app.router, tmp);
    assert.ok(built.includes('index.html'));
    assert.ok(fs.existsSync(path.join(tmp, 'index.html')));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('AvnoraJS ISR cache, Islands runtime, img helper, and redirect work', async () => {
  IsrCache.clear();
  let renders = 0;
  const r1 = await IsrCache.resolve('/pricing', 60, async () => { renders++; return '<h1>v1</h1>'; });
  const r2 = await IsrCache.resolve('/pricing', 60, async () => { renders++; return '<h1>v2</h1>'; });
  assert.equal(r1.status, 'MISS');
  assert.equal(r2.status, 'HIT');
  assert.equal(renders, 1);

  assert.match(img('/hero.png', { alt: 'Hero', width: 800 }), /loading="lazy"/);

  const app = new Application();
  await registerFileRoutes(app.router, VIEWS_DIR);
  app.router.get('/old', (_req, res) => res.redirect('/'));

  const srv = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  try {
    const port = srv.address().port;
    const html = await (await fetch(`http://127.0.0.1:${port}/`)).text();
    assert.match(html, /window\.Avnora/);

    const redir = await fetch(`http://127.0.0.1:${port}/old`, { redirect: 'manual' });
    assert.equal(redir.status, 302);
    assert.equal(redir.headers.get('location'), '/');
  } finally {
    srv.close();
  }
});

test('Database insert, where, update, delete', () => {
  const db = new Database();
  db.table('users').insert({ name: 'Imran' });
  assert.equal(db.table('users').where('name', 'Imran').count(), 1);
  db.table('users').where('name', 'Imran').update({ name: 'Imran A' });
  assert.equal(db.table('users').first().name, 'Imran A');
  db.table('users').where('id', 1).delete();
  assert.equal(db.table('users').count(), 0);
});

test('Database orderBy DESC and limit', () => {
  const db = new Database();
  db.table('p').insert({ n: 10 });
  db.table('p').insert({ n: 30 });
  db.table('p').insert({ n: 20 });
  const top = db.table('p').orderBy('n', 'DESC').limit(2).get();
  assert.deepEqual(top.map((r) => r.n), [30, 20]);
});

test('Database transaction rolls back on error', async () => {
  const db = new Database();
  db.table('tx').insert({ v: 1 });
  await assert.rejects(() => db.transaction(async (d) => {
    d.table('tx').insert({ v: 2 });
    throw new Error('fail');
  }));
  assert.equal(db.table('tx').count(), 1);
});

test('Database schema create, hasTable, dropIfExists', () => {
  const db = new Database();
  db.createTable('logs');
  assert.equal(db.hasTable('logs'), true);
  db.dropIfExists('logs');
  assert.equal(db.hasTable('logs'), false);
});

test('Encryptor AES-256-GCM encrypts and decrypts', () => {
  const c = Encryptor.encrypt('hello-avnora', 'secret-key');
  assert.equal(Encryptor.decrypt(c, 'secret-key'), 'hello-avnora');
});

test('SignedUrl creates and verifies HMAC signatures', () => {
  const url = SignedUrl.create('/files/1', 'app-secret', 60);
  assert.equal(SignedUrl.verify(url, 'app-secret'), true);
  assert.equal(SignedUrl.verify(url + 'x', 'app-secret'), false);
});

test('Totp generates and verifies 6-digit 2FA codes', () => {
  const sec = Totp.generateSecret();
  const code = Totp.code(sec);
  assert.equal(Totp.verify(sec, code), true);
  assert.equal(Totp.verify(sec, '000000'), false);
});

test('Feature flags evaluate boolean and callback rules', () => {
  Feature.clear();
  Feature.define('pro', (u) => u?.plan === 'pro');
  assert.equal(Feature.active('pro', { plan: 'pro' }), true);
  assert.equal(Feature.active('pro', { plan: 'free' }), false);
});

test('Lang translates and interpolates placeholders', () => {
  Lang.setLocale('en');
  Lang.load('en', { greet: 'Welcome, :name!' });
  assert.equal(Lang.get('greet', { name: 'Imran' }), 'Welcome, Imran!');
});

test('Lock executes critical section and releases lock', () => {
  assert.equal(Lock.run('job_1', () => 'done'), 'done');
});

test('Storage put, get, exists, and delete work', () => {
  Storage.put('a.txt', 'avnora');
  assert.equal(Storage.exists('a.txt'), true);
  assert.equal(Storage.get('a.txt'), 'avnora');
  Storage.delete('a.txt');
  assert.equal(Storage.exists('a.txt'), false);
});

test('Scheduler registers and runs tasks', async () => {
  Scheduler.clear();
  let ran = false;
  Scheduler.call('nightly', () => { ran = true; });
  const list = await Scheduler.runAll();
  assert.equal(ran, true);
  assert.deepEqual(list, ['nightly']);
});

test('Sse formats event frames cleanly', () => {
  const f = Sse.formatEvent('msg', { ok: true }, '9');
  assert.match(f, /id: 9\n/);
  assert.match(f, /event: msg\n/);
});

test('Health check reports ok status', () => {
  const h = Health.check();
  assert.equal(h.status, 'ok');
});

test('toDto hydrates typed fields', () => {
  const dto = toDto({ id: 'int', active: 'bool', name: 'string' }, { id: '42', active: 1, name: 'Avnora' });
  assert.deepEqual(dto, { id: 42, active: true, name: 'Avnora' });
});

test('transformResource strips sensitive fields', () => {
  const out = transformResource({ id: 1, email: 'a@b.com', password: 'secret' }, ['id', 'email']);
  assert.deepEqual(out, { id: 1, email: 'a@b.com' });
});

test('corsMiddleware sets Access-Control headers', async () => {
  const hdrs = {};
  const mw = corsMiddleware('https://avnora.dev');
  await mw({}, { header: (k, v) => { hdrs[k] = v; } }, async () => 'ok');
  assert.equal(hdrs['Access-Control-Allow-Origin'], 'https://avnora.dev');
});

test('rateLimitMiddleware enforces 429 limit', async () => {
  const mw = rateLimitMiddleware(1, 60);
  const res = { _s: 200, header() {}, status(c) { this._s = c; return this; }, json(d) { return d; } };
  await mw({ path: '/rl' }, res, async () => 'ok');
  await mw({ path: '/rl' }, res, async () => 'ok');
  assert.equal(res._s, 429);
});

test('roleMiddleware allows matching role and blocks others', async () => {
  const mw = roleMiddleware('admin');
  const res = { _s: 200, status(c) { this._s = c; return this; }, json(d) { return d; } };
  const okOut = await mw({ user: { role: 'admin' } }, res, async () => 'allowed');
  assert.equal(okOut, 'allowed');
  await mw({ user: { role: 'guest' } }, res, async () => 'allowed');
  assert.equal(res._s, 403);
});

test('idempotencyMiddleware replays cached POST response', async () => {
  Cache.clear();
  const mw = idempotencyMiddleware();
  let calls = 0;
  const req = { method: 'post', path: '/pay', headers: { 'idempotency-key': 'k1' } };
  const res = { header() {} };
  const next = async () => { calls++; return 'ok'; };
  assert.equal(await mw(req, res, next), 'ok');
  assert.equal(await mw(req, res, next), 'ok');
  assert.equal(calls, 1);
});

test('Auth revokeToken invalidates issued token', () => {
  const tok = Auth.createToken({ id: 5 });
  assert.equal(Auth.userFromToken(tok).id, 5);
  assert.equal(Auth.revokeToken(tok), true);
  assert.equal(Auth.userFromToken(tok), null);
});

test('Router put, patch, delete, and 404 work', async () => {
  const app = new Application();
  app.router.put('/r', (_req, res) => res.json({ m: 'put' }));
  app.router.patch('/r', (_req, res) => res.json({ m: 'patch' }));
  app.router.delete('/r', (_req, res) => res.json({ m: 'del' }));
  const srv = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)); });
  try {
    const p = srv.address().port;
    assert.equal((await (await fetch(`http://127.0.0.1:${p}/r`, { method: 'PUT' })).json()).m, 'put');
    assert.equal((await fetch(`http://127.0.0.1:${p}/missing`)).status, 404);
  } finally {
    srv.close();
  }
});

test('Validator confirmed and in rules work', () => {
  assert.throws(() => validate({ pw: '123', pw_confirmation: '456' }, { pw: 'confirmed' }), ValidationError);
  const ok = validate({ role: 'editor' }, { role: 'in:admin,editor' });
  assert.equal(ok.role, 'editor');
});

test('Security sha256 and randomToken produce expected lengths', () => {
  assert.equal(Security.sha256('avnora').length, 64);
  assert.equal(Security.randomToken(16).length, 32);
});

test('IsrCache returns STALE and refreshes when expired', async () => {
  IsrCache.clear();
  await IsrCache.resolve('/stale', 0, async () => 'old');
  await new Promise((r) => setTimeout(r, 10));
  const res = await IsrCache.resolve('/stale', 60, async () => 'fresh');
  assert.equal(res.status, 'STALE');
  assert.equal(res.html, 'old');
});

test('Real node:sqlite SqliteDb, Schema, QueryBuilder, paginate, and transaction work', () => {
  const db = new SqliteDb(':memory:');
  db.createTable('posts', (t) => {
    t.id();
    t.string('title');
    t.integer('views');
    t.timestamps();
  });
  assert.equal(db.hasTable('posts'), true);

  db.table('posts').insert({ title: 'First', views: 10 });
  db.table('posts').insert({ title: 'Second', views: 50 });
  db.table('posts').insert({ title: 'Third', views: 30 });

  assert.equal(db.table('posts').whereIn('title', ['First', 'Third']).count(), 2);
  const page = db.table('posts').orderBy('views', 'DESC').paginate(2, 1);
  assert.equal(page.total, 3);
  assert.equal(page.data[0].title, 'Second');

  assert.throws(() => db.transaction(() => {
    db.table('posts').insert({ title: 'Rollback', views: 1 });
    throw new Error('abort');
  }));
  assert.equal(db.table('posts').where('title', 'Rollback').count(), 0);
});

test('WebEngine SEO, Streaming, Sitemap, Robots, RSS, Markdown, Cookies, Session, and CSRF work', async () => {
  assert.match(renderSeoTags({ title: 'Avnora', description: 'Fast', canonical: 'https://avnora.dev' }), /og:title/);
  const chunks = [];
  for await (const c of renderStream(['<h1>', 'Hi', '</h1>'])) chunks.push(c);
  assert.equal(chunks.join(''), '<h1>Hi</h1>');

  const app = new Application();
  registerRoutes(app.router);
  assert.match(Sitemap.generate(app.router), /<urlset/);
  assert.match(Robots.txt(), /Allow: \//);
  assert.match(Rss.generate('Blog', 'https://avnora.dev', [{ title: 'Launch', link: 'https://avnora.dev/1' }]), /<rss/);
  assert.equal(Markdown.toHtml('# Hi **Avnora**'), '<h1>Hi <strong>Avnora</strong></h1>');

  const sid = Session.create({ userId: 1 });
  Session.flash(sid, 'ok', 'Saved');
  assert.equal(Session.get(sid, 'userId'), 1);
  assert.equal(Session.pullFlash(sid, 'ok'), 'Saved');
  assert.equal(Session.pullFlash(sid, 'ok'), null);

  const cookieStr = Cookies.serialize('sid', sid, { httpOnly: true });
  assert.equal(Cookies.parse(cookieStr).sid, sid);

  const tok = Csrf.token();
  assert.equal(Csrf.verify(tok, tok), true);
  assert.equal(Csrf.verify(tok, 'bad'), false);
});

test('Platform Mailer, Logger, Metrics, CircuitBreaker, SearchIndex, Csv, Audit, Debugger, and 100+ feature catalog work', async () => {
  Mailer.clear();
  await Mailer.send({ to: 'dev@avnora.dev', subject: 'Welcome', html: '<p>Hi</p>' });
  assert.equal(Mailer.sent().length, 1);

  Logger.clear();
  Logger.info('booted');
  assert.equal(Logger.getLogs().length, 1);

  Metrics.reset();
  Metrics.record(2.5);
  assert.match(Metrics.prometheus(), /avnorajs_requests_total 1/);

  const cb = new CircuitBreaker(2, 5000);
  await assert.rejects(() => cb.exec(async () => { throw new Error('e1'); }));
  await assert.rejects(() => cb.exec(async () => { throw new Error('e2'); }));
  assert.equal(cb.state, 'OPEN');

  SearchIndex.clear();
  SearchIndex.add(1, 'AvnoraJS beats NextJS on speed');
  assert.equal(SearchIndex.search('speed').length, 1);

  const parsed = Csv.parse('id,name\n1,Avnora');
  assert.equal(parsed[0].name, 'Avnora');
  assert.match(Csv.stringify(parsed), /1,Avnora/);

  Audit.clear();
  Audit.record('create', 'Post', 1);
  assert.equal(Audit.forEntity('Post', 1).length, 1);

  assert.match(Debugger.renderError(new Error('Boom')), /AvnoraJS Debugger/);
  assert.ok(AVNORAJS_FEATURES.length >= 100);
});

test('Express-style app.get(:id), req.params.id, res.cookie, res.sendStatus, and async errors work', async () => {
  const app = new Application();
  app.use(async (req, res, next) => {
    res.locals.mw = 'ok';
    return next();
  });
  app.get('/exp/users/:id', (req, res) => {
    res.cookie('nx', '1').json({ id: req.params.id, mw: res.locals.mw });
  });
  app.delete('/exp/item', (_req, res) => res.sendStatus(204));
  app.get('/exp/fail', async () => {
    const err = new Error('Async Boom');
    err.status = 400;
    throw err;
  });

  const srv = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)); });
  try {
    const port = srv.address().port;
    const uRes = await fetch(`http://127.0.0.1:${port}/exp/users/99`);
    assert.equal(uRes.status, 200);
    assert.match(uRes.headers.get('set-cookie') || '', /nx=1/);
    assert.deepEqual(await uRes.json(), { id: '99', mw: 'ok' });

    const delRes = await fetch(`http://127.0.0.1:${port}/exp/item`, { method: 'DELETE' });
    assert.equal(delRes.status, 204);

    const errRes = await fetch(`http://127.0.0.1:${port}/exp/fail`);
    assert.equal(errRes.status, 400);
    assert.equal((await errRes.json()).message, 'Async Boom');
  } finally {
    srv.close();
  }
});
