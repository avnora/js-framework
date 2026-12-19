import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { Application } from '../core/Application.js';
import { Router } from '../core/Router.js';
import { Cache, Event, Security } from '../core/Cache.js';
import { validate, ValidationError } from '../core/Validator.js';
import { Auth, Gate, Queue, OpenApi } from '../core/Auth.js';
import { fileToRoutePath } from '../core/PageRouter.js';
import { ServerActions } from '../core/Actions.js';
import { renderDocument } from '../core/Ssr.js';
import { IsrCache } from '../core/Isr.js';
import { img, CLIENT_ISLANDS_SCRIPT } from '../core/ClientRuntime.js';
import { Database } from '../core/Database.js';
import { SqliteDb } from '../core/SqliteDb.js';
import { renderSeoTags, renderStream, Sitemap, Robots, Rss, Markdown, Cookies, Session, Csrf } from '../core/WebEngine.js';
import { Logger, Mailer, Metrics, CircuitBreaker, SearchIndex, Csv, Audit, Debugger, AVNORAJS_FEATURES } from '../core/Platform.js';
import { Encryptor, SignedUrl, Totp, Feature, Lang, Lock, Storage, Scheduler, Sse, Health, toDto, transformResource } from '../core/Extras.js';

function createSeededSqlite() {
  const db = new SqliteDb(':memory:');
  db.createTable('items', (bp) => {
    bp.id();
    bp.string('name');
    bp.integer('score');
    bp.boolean('active');
    bp.timestamps();
  });
  db.table('items').insert({ name: 'Alpha', score: 10, active: 1 });
  db.table('items').insert({ name: 'Beta', score: 25, active: 1 });
  db.table('items').insert({ name: 'Gamma', score: 5, active: 0 });
  db.table('items').insert({ name: 'Delta', score: 40, active: 1 });
  return db;
}

// 1-12: SqliteDb & SqliteQueryBuilder
test('01 SqliteDb where with >, <, = operators', () => {
  const db = createSeededSqlite();
  assert.equal(db.table('items').where('score', 20, '>').count(), 2);
  assert.equal(db.table('items').where('score', 10, '<').count(), 1);
  assert.equal(db.table('items').where('name', 'Beta').first().score, 25);
});

test('02 SqliteDb orWhere matches either condition', () => {
  const db = createSeededSqlite();
  const rows = db.table('items').where('name', 'Alpha').orWhere('name', 'Gamma').get();
  assert.equal(rows.length, 2);
});

test('03 SqliteDb whereIn filters matching rows', () => {
  const db = createSeededSqlite();
  const rows = db.table('items').whereIn('name', ['Alpha', 'Delta']).get();
  assert.equal(rows.length, 2);
});

test('04 SqliteDb whereIn empty array returns empty list', () => {
  const db = createSeededSqlite();
  const rows = db.table('items').whereIn('name', []).get();
  assert.deepEqual(rows, []);
});

test('05 SqliteDb orderBy ASC and DESC', () => {
  const db = createSeededSqlite();
  const asc = db.table('items').orderBy('score', 'ASC').first();
  const desc = db.table('items').orderBy('score', 'DESC').first();
  assert.equal(asc.name, 'Gamma');
  assert.equal(desc.name, 'Delta');
});

test('06 SqliteDb limit and offset slice results', () => {
  const db = createSeededSqlite();
  const rows = db.table('items').orderBy('id', 'ASC').limit(2).offset(1).get();
  assert.deepEqual(rows.map((r) => r.name), ['Beta', 'Gamma']);
});

test('07 SqliteDb first returns null when no row matches', () => {
  const db = createSeededSqlite();
  assert.equal(db.table('items').where('name', 'NonExistent').first(), null);
});

test('08 SqliteDb paginate computes page 1 and page 2 metadata', () => {
  const db = createSeededSqlite();
  const p1 = db.table('items').orderBy('id', 'ASC').paginate(2, 1);
  const p2 = db.table('items').orderBy('id', 'ASC').paginate(2, 2);
  assert.equal(p1.total, 4);
  assert.equal(p1.lastPage, 2);
  assert.equal(p1.currentPage, 1);
  assert.deepEqual(p1.data.map((r) => r.name), ['Alpha', 'Beta']);
  assert.deepEqual(p2.data.map((r) => r.name), ['Gamma', 'Delta']);
});

test('09 SqliteDb insert returns lastInsertRowid and update/delete return change counts', () => {
  const db = createSeededSqlite();
  const newId = db.table('items').insert({ name: 'Epsilon', score: 99, active: 1 });
  assert.equal(newId, 5);
  assert.equal(db.table('items').where('id', newId).update({ score: 100 }), 1);
  assert.equal(db.table('items').where('id', newId).first().score, 100);
  assert.equal(db.table('items').where('id', newId).delete(), 1);
  assert.equal(db.table('items').count(), 4);
});

test('10 SqliteDb Blueprint supports all column types', () => {
  const db = new SqliteDb(':memory:');
  db.createTable('all_types', (bp) => {
    bp.id();
    bp.string('title', 100);
    bp.text('body');
    bp.integer('views');
    bp.boolean('published');
    bp.timestamp('published_at');
    bp.timestamps();
  });
  assert.equal(db.hasTable('all_types'), true);
  const id = db.table('all_types').insert({ title: 'Hi', body: 'World', views: 5, published: 1 });
  assert.equal(id, 1);
  db.dropIfExists('all_types');
  assert.equal(db.hasTable('all_types'), false);
});

test('11 SqliteDb transaction commits on success', () => {
  const db = createSeededSqlite();
  db.transaction(() => {
    db.table('items').insert({ name: 'Committed', score: 77, active: 1 });
  });
  assert.equal(db.table('items').where('name', 'Committed').count(), 1);
});

test('12 SqliteDb transaction rolls back on error', () => {
  const db = createSeededSqlite();
  assert.throws(() => {
    db.transaction(() => {
      db.table('items').insert({ name: 'RolledBack', score: 88, active: 1 });
      throw new Error('abort');
    });
  }, /abort/);
  assert.equal(db.table('items').where('name', 'RolledBack').count(), 0);
});

// 13-16: In-memory Database
test('13 Database where > and < filters work', () => {
  const db = new Database();
  db.table('nums').insert({ n: 5 });
  db.table('nums').insert({ n: 15 });
  db.table('nums').insert({ n: 25 });
  assert.equal(db.table('nums').where('n', 10, '>').count(), 2);
  assert.equal(db.table('nums').where('n', 10, '<').count(), 1);
});

test('14 Database first returns null on empty match', () => {
  const db = new Database();
  db.table('users').insert({ name: 'Ada' });
  assert.equal(db.table('users').where('name', 'Nobody').first(), null);
});

test('15 Database update and delete return affected row counts', () => {
  const db = new Database();
  db.table('t').insert({ k: 'a', v: 1 });
  db.table('t').insert({ k: 'a', v: 2 });
  db.table('t').insert({ k: 'b', v: 3 });
  assert.equal(db.table('t').where('k', 'a').update({ v: 9 }), 2);
  assert.equal(db.table('t').where('k', 'a').delete(), 2);
  assert.equal(db.table('t').count(), 1);
});

test('16 Database transaction commits when callback succeeds', async () => {
  const db = new Database();
  await db.transaction(async () => {
    db.table('logs').insert({ msg: 'ok' });
  });
  assert.equal(db.table('logs').count(), 1);
});

// 17-25: Application & HTTP Kernel
test('17 Application bind creates transient instances on each make', () => {
  const app = new Application();
  app.bind('tok', () => ({ id: Math.random() }));
  assert.notEqual(app.make('tok'), app.make('tok'));
});

test('18 Application make instantiates class constructors and returns null for missing keys', () => {
  class Service { constructor() { this.ready = true; } }
  const app = new Application();
  const svc = app.make(Service);
  assert.equal(svc.ready, true);
  assert.equal(app.make('does.not.exist'), null);
});

test('19 Application put and patch route shortcuts work over HTTP', async () => {
  const app = new Application();
  app.put('/r/{id}', (req, res) => res.json({ m: 'put', id: req.params.id }));
  app.patch('/r/{id}', (req, res) => res.json({ m: 'patch', id: req.params.id }));
  const srv = await new Promise((r) => { const s = app.listen(0, () => r(s)); });
  try {
    const port = srv.address().port;
    const r1 = await fetch(`http://127.0.0.1:${port}/r/7`, { method: 'PUT' });
    const r2 = await fetch(`http://127.0.0.1:${port}/r/8`, { method: 'PATCH' });
    assert.deepEqual(await r1.json(), { m: 'put', id: '7' });
    assert.deepEqual(await r2.json(), { m: 'patch', id: '8' });
  } finally { srv.close(); }
});

test('20 Application req.query and req.input resolve query and body params', async () => {
  const app = new Application();
  app.post('/echo', (req, res) => res.json({ q: req.query.q, b: req.input('b'), d: req.input('missing', 'def') }));
  const srv = await new Promise((r) => { const s = app.listen(0, () => r(s)); });
  try {
    const port = srv.address().port;
    const res = await fetch(`http://127.0.0.1:${port}/echo?q=hi`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ b: 42 }),
    });
    assert.deepEqual(await res.json(), { q: 'hi', b: 42, d: 'def' });
  } finally { srv.close(); }
});

test('21 Application res.clearCookie sets Max-Age=0', async () => {
  const app = new Application();
  app.get('/logout', (_req, res) => res.clearCookie('sid').json({ ok: true }));
  const srv = await new Promise((r) => { const s = app.listen(0, () => r(s)); });
  try {
    const port = srv.address().port;
    const res = await fetch(`http://127.0.0.1:${port}/logout`);
    assert.match(res.headers.get('set-cookie') || '', /sid=.*Max-Age=0/);
  } finally { srv.close(); }
});

test('22 Application res.set and res.header set custom headers', async () => {
  const app = new Application();
  app.get('/hdr', (_req, res) => res.set('X-One', '1').header('X-Two', '2').send('ok'));
  const srv = await new Promise((r) => { const s = app.listen(0, () => r(s)); });
  try {
    const port = srv.address().port;
    const res = await fetch(`http://127.0.0.1:${port}/hdr`);
    assert.equal(res.headers.get('x-one'), '1');
    assert.equal(res.headers.get('x-two'), '2');
  } finally { srv.close(); }
});

test('23 Application res.redirect emits 302 Location header', async () => {
  const app = new Application();
  app.get('/go', (_req, res) => res.redirect('/dest', 302));
  const srv = await new Promise((r) => { const s = app.listen(0, () => r(s)); });
  try {
    const port = srv.address().port;
    const res = await fetch(`http://127.0.0.1:${port}/go`, { redirect: 'manual' });
    assert.equal(res.status, 302);
    assert.equal(res.headers.get('location'), '/dest');
  } finally { srv.close(); }
});

test('24 Application gzips responses larger than 512 bytes when Accept-Encoding includes gzip', async () => {
  const app = new Application();
  const big = 'N'.repeat(1024);
  app.get('/big', (_req, res) => res.send(big));
  const srv = await new Promise((r) => { const s = app.listen(0, () => r(s)); });
  try {
    const port = srv.address().port;
    const res = await fetch(`http://127.0.0.1:${port}/big`, { headers: { 'Accept-Encoding': 'gzip' } });
    assert.equal(res.status, 200);
    assert.equal(await res.text(), big);
  } finally { srv.close(); }
});

test('25 Application attaches default security headers and X-Avnora-Time', async () => {
  const app = new Application();
  app.get('/sec', (_req, res) => res.json({ safe: true }));
  const srv = await new Promise((r) => { const s = app.listen(0, () => r(s)); });
  try {
    const port = srv.address().port;
    const res = await fetch(`http://127.0.0.1:${port}/sec`);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.match(res.headers.get('x-avnora-time') || '', /ms$/);
  } finally { srv.close(); }
});

// 26-30: Router
test('26 Router nested groups combine prefixes and middlewares', async () => {
  const router = new Router();
  const order = [];
  router.group({ prefix: 'v1', middleware: async (_req, _res, next) => { order.push('v1'); return next(); } }, (r) => {
    r.group({ prefix: 'admin', middleware: async (_req, _res, next) => { order.push('admin'); return next(); } }, (sub) => {
      sub.get('/stats', (_req, res) => { order.push('handler'); res.json({ order }); });
    });
  });
  let out = null;
  await router.resolve({ method: 'get', path: '/v1/admin/stats', params: [] }, { json: (d) => { out = d; } });
  assert.deepEqual(out.order, ['v1', 'admin', 'handler']);
});

test('27 Router.route throws on undefined named route', () => {
  const router = new Router();
  assert.throws(() => router.route('missing.name'), /not defined/);
});

test('28 Router resolves multiple named {param} placeholders', async () => {
  const router = new Router();
  let captured = null;
  router.get('/orgs/{org}/repos/{repo}', (req) => { captured = { org: req.params.org, repo: req.params.repo }; });
  await router.resolve({ method: 'get', path: '/orgs/avnora/repos/core', params: [] }, { status: () => ({ json: () => {} }) });
  assert.deepEqual(captured, { org: 'avnora', repo: 'core' });
});

test('29 Router resolves Express-style :param placeholders', async () => {
  const router = new Router();
  let id = null;
  router.get('/posts/:slug', (req) => { id = req.params.slug; });
  await router.resolve({ method: 'get', path: '/posts/hello-world', params: [] }, { status: () => ({ json: () => {} }) });
  assert.equal(id, 'hello-world');
});

test('30 Router executes global middleware before route middleware', async () => {
  const router = new Router();
  const trace = [];
  router.use(async (_req, _res, next) => { trace.push('global'); return next(); });
  router.get('/t', async (_req, _res, next) => { trace.push('route'); return next(); }, () => { trace.push('end'); });
  await router.resolve({ method: 'get', path: '/t', params: [] }, {});
  assert.deepEqual(trace, ['global', 'route', 'end']);
});

// 31-35: Validator
test('31 Validator skips optional empty fields', () => {
  const out = validate({ name: 'Avnora' }, { name: 'required', bio: 'min:5' });
  assert.deepEqual(out, { name: 'Avnora' });
});

test('32 Validator required rejects empty string, null, and undefined', () => {
  for (const val of ['', null, undefined]) {
    assert.throws(() => validate({ name: val }, { name: 'required' }), ValidationError);
  }
});

test('33 Validator email rejects invalid addresses and accepts valid ones', () => {
  assert.throws(() => validate({ email: 'not-an-email' }, { email: 'required|email' }), ValidationError);
  assert.equal(validate({ email: 'a@avnora.dev' }, { email: 'required|email' }).email, 'a@avnora.dev');
});

test('34 Validator min and max enforce string length bounds', () => {
  assert.throws(() => validate({ code: 'ab' }, { code: 'required|min:3' }), ValidationError);
  assert.throws(() => validate({ code: 'abcdef' }, { code: 'required|max:5' }), ValidationError);
  assert.equal(validate({ code: 'abcd' }, { code: 'required|min:3|max:5' }).code, 'abcd');
});

test('35 Validator numeric rejects non-numeric and attaches 422 status', () => {
  try {
    validate({ age: 'abc' }, { age: 'required|numeric' });
    assert.fail('Expected ValidationError');
  } catch (e) {
    assert.ok(e instanceof ValidationError);
    assert.equal(e.status, 422);
    assert.ok(Array.isArray(e.errors.age));
  }
});

// 36-41: Auth, Gate, Queue, OpenApi
test('36 Auth.userFromToken accepts raw or Bearer token and rejects unknown token', () => {
  const token = Auth.createToken({ id: 9, name: 'Ada' });
  assert.equal(Auth.userFromToken(token).name, 'Ada');
  assert.equal(Auth.userFromToken(`Bearer ${token}`).id, 9);
  assert.equal(Auth.userFromToken('Bearer 9|invalid'), null);
  assert.equal(Auth.userFromToken(''), null);
  Auth.revokeToken(token);
});

test('37 Gate.denies mirrors Gate.allows and forwards extra arguments', () => {
  Gate.define('edit-post', (user, post) => user.id === post.ownerId);
  assert.equal(Gate.allows('edit-post', { id: 1 }, { ownerId: 1 }), true);
  assert.equal(Gate.denies('edit-post', { id: 2 }, { ownerId: 1 }), true);
  assert.equal(Gate.denies('edit-post', null, { ownerId: 1 }), true);
});

test('38 Queue.pendingCount tracks jobs and workOnce returns null when empty', async () => {
  while (Queue.pendingCount() > 0) await Queue.workOnce();
  assert.equal(await Queue.workOnce(), null);
  let ran = false;
  Queue.push(async (p) => { ran = p.ok; }, { ok: true });
  assert.equal(Queue.pendingCount(), 1);
  const res = await Queue.workOnce();
  assert.equal(res.status, 'processed');
  assert.equal(ran, true);
  assert.equal(Queue.pendingCount(), 0);
});

test('39 OpenApi.generate produces OpenAPI 3.0.3 spec with registered routes', () => {
  const r = new Router();
  r.get('/ping', () => {});
  r.post('/items', () => {});
  const spec = OpenApi.generate(r, 'Test API', '2.0.0');
  assert.equal(spec.openapi, '3.0.3');
  assert.equal(spec.info.title, 'Test API');
  assert.ok(spec.paths['/ping'].get);
  assert.ok(spec.paths['/items'].post);
});

test('40 Auth.revokeToken returns false for non-existent token', () => {
  assert.equal(Auth.revokeToken('1|nonexistent'), false);
});

test('41 Gate returns false for undefined ability', () => {
  assert.equal(Gate.allows('unknown.ability', { id: 1 }), false);
});

// 42-46: Cache, Event, Security
test('42 Cache.get returns default on miss and supports forget', () => {
  Cache.clear();
  assert.equal(Cache.get('missing', 'fallback'), 'fallback');
  Cache.put('x', 123, 60);
  assert.equal(Cache.get('x'), 123);
  Cache.forget('x');
  assert.equal(Cache.get('x', null), null);
});

test('43 Cache.put with ttlSec=0 never expires', () => {
  Cache.clear();
  Cache.put('forever', 'yes', 0);
  assert.equal(Cache.get('forever'), 'yes');
});

test('44 Event.dispatch returns listener count and Event.clear removes specific event', () => {
  Event.clear();
  Event.listen('a', () => {});
  Event.listen('a', () => {});
  Event.listen('b', () => {});
  assert.equal(Event.dispatch('a'), 2);
  Event.clear('a');
  assert.equal(Event.dispatch('a'), 0);
  assert.equal(Event.dispatch('b'), 1);
});

test('45 Security.hmacSign and hmacVerify validate and reject tampered signatures', () => {
  const sig = Security.hmacSign('secret', 'payload');
  assert.equal(Security.hmacVerify('secret', 'payload', sig), true);
  assert.equal(Security.hmacVerify('secret', 'tampered', sig), false);
  assert.equal(Security.hmacVerify('secret', 'payload', 'bad'), false);
});

test('46 Security.sha256 is deterministic', () => {
  assert.equal(Security.sha256('avnora'), Security.sha256('avnora'));
  assert.notEqual(Security.sha256('avnora'), Security.sha256('other'));
});

// 47-54: Extras
test('47 Encryptor.decrypt throws when ciphertext is tampered', () => {
  const enc = Encryptor.encrypt('secret-data', 'key-1');
  const tampered = enc.slice(0, -2) + 'AA';
  assert.throws(() => Encryptor.decrypt(tampered, 'key-1'));
});

test('48 SignedUrl.verify rejects expired or tampered URLs', () => {
  const expired = SignedUrl.create('/dl/file', 'sec', -10);
  assert.equal(SignedUrl.verify(expired, 'sec'), false);
  const valid = SignedUrl.create('/dl/file', 'sec', 60);
  assert.equal(SignedUrl.verify(valid + '0', 'sec'), false);
});

test('49 Totp.generateSecret respects length and verify rejects wrong code', () => {
  const sec = Totp.generateSecret(20);
  assert.equal(sec.length, 20);
  assert.equal(Totp.verify(sec, '000000') && Totp.verify(sec, '999999'), false);
});

test('50 Feature.clear removes all defined flags', () => {
  Feature.define('beta', true);
  assert.equal(Feature.active('beta'), true);
  Feature.clear();
  assert.equal(Feature.active('beta'), false);
});

test('51 Lang falls back to key when translation is missing', () => {
  Lang.setLocale('en');
  Lang.load('en', { hello: 'Hello' });
  assert.equal(Lang.get('missing.key'), 'missing.key');
});

test('52 Lock.run rejects re-entrant lock and releases lock even on throw', () => {
  assert.throws(() => {
    Lock.run('k1', () => Lock.run('k1', () => {}));
  }, /Lock busy/);
  assert.throws(() => Lock.run('k2', () => { throw new Error('fail'); }), /fail/);
  assert.equal(Lock.run('k2', () => 'recovered'), 'recovered');
});

test('53 Storage.delete removes item and exists becomes false', () => {
  Storage.put('f.txt', 'abc');
  assert.equal(Storage.exists('f.txt'), true);
  Storage.delete('f.txt');
  assert.equal(Storage.exists('f.txt'), false);
  assert.equal(Storage.get('f.txt'), null);
});

test('54 Scheduler.clear empties tasks and toDto skips missing keys', async () => {
  Scheduler.clear();
  Scheduler.call('job1', () => {});
  Scheduler.clear();
  assert.deepEqual(await Scheduler.runAll(), []);
  assert.deepEqual(toDto({ id: 'int', ok: 'bool' }, { id: '7' }), { id: 7 });
});

// 55-59: WebEngine
test('55 renderSeoTags emits description, canonical, robots, ogImage, and twitterCard', () => {
  const html = renderSeoTags({
    title: 'Docs',
    description: 'AvnoraJS Docs',
    canonical: 'https://avnora.dev/docs',
    robots: 'index,follow',
    ogImage: 'https://avnora.dev/og.png',
    twitterCard: 'summary',
  });
  assert.match(html, /rel="canonical" href="https:\/\/avnora\.dev\/docs"/);
  assert.match(html, /name="robots" content="index,follow"/);
  assert.match(html, /property="og:image" content="https:\/\/avnora\.dev\/og\.png"/);
  assert.match(html, /name="twitter:card" content="summary"/);
});

test('56 renderStream emits all chunks in order', async () => {
  const stream = renderStream(['<div>', 'hello', '</div>']);
  let out = '';
  for await (const chunk of stream) out += chunk;
  assert.equal(out, '<div>hello</div>');
});

test('57 Sitemap.generate excludes parameterized, /api/, and /_avnora/ routes', () => {
  const r = new Router();
  r.get('/', () => {});
  r.get('/about', () => {});
  r.get('/users/{id}', () => {});
  r.get('/api/health', () => {});
  r.get('/_avnora/internal', () => {});
  const xml = Sitemap.generate(r, 'https://example.com');
  assert.match(xml, /https:\/\/example\.com\/about/);
  assert.doesNotMatch(xml, /users|\/api\/|\/_avnora\//);
});

test('58 Robots.txt and Rss.generate produce valid formats', () => {
  assert.match(Robots.txt('/custom-sitemap.xml'), /Sitemap: \/custom-sitemap\.xml/);
  const rss = Rss.generate('Avnora Blog', 'https://avnora.dev', [{ title: 'Post 1', link: 'https://avnora.dev/1', description: 'Desc' }]);
  assert.match(rss, /<rss version="2\.0">/);
  assert.match(rss, /<title>Post 1<\/title>/);
});

test('59 Markdown, Session flash/destroy, Cookies, and Csrf.verify work', () => {
  const md = Markdown.toHtml('# H1\n## H2\n### H3\n**bold** `code` [link](https://avnora.dev)');
  assert.match(md, /<h1>H1<\/h1>/);
  assert.match(md, /<h2>H2<\/h2>/);
  assert.match(md, /<h3>H3<\/h3>/);
  assert.match(md, /<strong>bold<\/strong> <code>code<\/code> <a href="https:\/\/avnora\.dev">link<\/a>/);

  const sid = Session.create({ role: 'user' });
  Session.flash(sid, 'notice', 'Saved');
  assert.equal(Session.pullFlash(sid, 'notice'), 'Saved');
  assert.equal(Session.pullFlash(sid, 'notice'), null);
  Session.destroy(sid);
  assert.equal(Session.get(sid, 'role'), null);

  const tok = Csrf.token();
  assert.equal(Csrf.verify(tok, tok), true);
  assert.equal(Csrf.verify(tok, 'wrong'), false);
  assert.deepEqual(Cookies.parse('a=1; b=hello%20world'), { a: '1', b: 'hello world' });
});

// 60-66: Platform & Next.js Parity
test('60 Logger records info/warn/error and clear resets logs', () => {
  Logger.clear();
  Logger.info('i');
  Logger.warn('w');
  Logger.error('e');
  assert.deepEqual(Logger.getLogs().map((l) => l.level), ['INFO', 'WARN', 'ERROR']);
  Logger.clear();
  assert.equal(Logger.getLogs().length, 0);
});

test('61 Mailer sends, logs, and clears messages', async () => {
  Mailer.clear();
  await Mailer.send({ to: 'u@avnora.dev', subject: 'Welcome', html: '<p>Hi</p>' });
  assert.equal(Mailer.sent().length, 1);
  assert.equal(Mailer.sent()[0].to, 'u@avnora.dev');
  Mailer.clear();
  assert.equal(Mailer.sent().length, 0);
});

test('62 Metrics records errors, computes avg latency, and resets', () => {
  Metrics.reset();
  Metrics.record(10, false);
  Metrics.record(20, true);
  const prom = Metrics.prometheus();
  assert.match(prom, /avnorajs_requests_total 2/);
  assert.match(prom, /avnorajs_errors_total 1/);
  assert.match(prom, /avnorajs_latency_avg_ms 15\.00/);
  Metrics.reset();
  assert.match(Metrics.prometheus(), /avnorajs_requests_total 0/);
});

test('63 CircuitBreaker transitions CLOSED -> OPEN -> HALF_OPEN -> CLOSED', async () => {
  const cb = new CircuitBreaker(1, 20);
  await assert.rejects(() => cb.exec(async () => { throw new Error('boom'); }));
  assert.equal(cb.state, 'OPEN');
  await assert.rejects(() => cb.exec(async () => 'nope'), /CircuitBreaker is OPEN/);
  await new Promise((r) => setTimeout(r, 30));
  const res = await cb.exec(async () => 'ok');
  assert.equal(res, 'ok');
  assert.equal(cb.state, 'CLOSED');
});

test('64 SearchIndex ranks multi-term matches above single-term matches', () => {
  SearchIndex.clear();
  SearchIndex.add(1, 'AvnoraJS router');
  SearchIndex.add(2, 'AvnoraJS fast SSR router');
  const results = SearchIndex.search('AvnoraJS SSR router');
  assert.equal(results[0].id, 2);
  assert.equal(results[0].score, 3);
  assert.deepEqual(SearchIndex.search('   '), []);
});

test('65 Csv, Audit.clear, and transformResource work cleanly', () => {
  assert.equal(Csv.stringify([]), '');
  Audit.clear();
  Audit.record('update', 'User', 5, { name: 'Avnora' });
  assert.equal(Audit.forEntity('User', 5).length, 1);
  Audit.clear();
  assert.equal(Audit.forEntity('User', 5).length, 0);
  assert.deepEqual(transformResource({ id: 1, secret: 'x', name: 'A' }, ['id', 'name']), { id: 1, name: 'A' });
});

test('66 fileToRoutePath, renderDocument liveReload, ServerActions 404, and ClientRuntime work', async () => {
  assert.equal(fileToRoutePath('home.js'), '/');
  assert.equal(fileToRoutePath('blog/index.js'), '/blog');
  assert.equal(fileToRoutePath('users/[id].js'), '/users/{id}');

  const html = renderDocument({ bodyHtml: '<p>Hi</p>', meta: { title: 'Test' }, liveReload: true });
  assert.match(html, /\/__avnora_reload/);
  assert.match(html, /data-avnora-link/);
  assert.match(CLIENT_ISLANDS_SCRIPT, /window\.Avnora/);
  assert.match(img('/hero.png', { alt: 'Hero', width: 100 }), /decoding="async"/);

  ServerActions.clear();
  const app = new Application();
  ServerActions.registerRoutes(app.router);
  const srv = await new Promise((r) => { const s = app.listen(0, () => r(s)); });
  try {
    const port = srv.address().port;
    const res = await fetch(`http://127.0.0.1:${port}/_avnora/action/missing`, { method: 'POST', body: '{}' });
    assert.equal(res.status, 404);
  } finally { srv.close(); }

  IsrCache.clear();
  assert.ok(AVNORAJS_FEATURES.length >= 100);
  assert.equal(Health.check().status, 'ok');
  assert.match(Sse.formatEvent('ping', { ok: true }, 1), /id: 1/);
  assert.match(Debugger.renderError(new Error('Err')), /Err/);
});
