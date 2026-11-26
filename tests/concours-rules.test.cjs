/* eslint-disable @typescript-eslint/no-require-imports -- Node test harness loads isolated TypeScript modules with mocks. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

function load(file, mocks = {}) {
  const exports = {};
  const filename = path.resolve(file);
  const js = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true}}).outputText;
  const localRequire = (id) => {
    if (id in mocks) return mocks[id];
    if (id.startsWith('.')) return load(path.resolve(path.dirname(filename), id + '.ts'), mocks);
    return require(id);
  };
  new Function('require', 'exports', js)(localRequire, exports);
  return exports;
}

test('application window: before / open / after and no-dates = open', () => {
  const { applicationWindowState, isApplicationWindowOpen } = load('src/lib/candidature.ts', {
    '@/lib/prisma': { prisma: {} },
  });
  const open = new Date('2026-01-10T00:00:00Z');
  const close = new Date('2026-02-10T00:00:00Z');
  const edition = { applicationsOpenAt: open, applicationsCloseAt: close };

  assert.equal(applicationWindowState(edition, new Date('2026-01-01T00:00:00Z')), 'before');
  assert.equal(applicationWindowState(edition, new Date('2026-01-20T00:00:00Z')), 'open');
  assert.equal(applicationWindowState(edition, new Date('2026-03-01T00:00:00Z')), 'after');

  // Sans dates : réputé ouvert (rétrocompatible).
  assert.equal(applicationWindowState({ applicationsOpenAt: null, applicationsCloseAt: null }), 'open');
  assert.equal(applicationWindowState(null), 'open');
  assert.equal(isApplicationWindowOpen(edition, new Date('2026-01-20T00:00:00Z')), true);
  assert.equal(isApplicationWindowOpen(edition, new Date('2026-03-01T00:00:00Z')), false);
});

test('rate limit: blocks after max within window, read-only check does not consume, clear resets', () => {
  const { rateLimit, checkRateLimit, clearRateLimit } = load('src/lib/rate-limit.ts');
  const key = 'test:' + Math.random();
  const opts = { max: 3, windowMs: 60000 };

  // checkRateLimit ne consomme pas de tentative.
  for (let i = 0; i < 10; i++) assert.equal(checkRateLimit(key, opts).allowed, true);

  assert.equal(rateLimit(key, opts).allowed, true); // 1
  assert.equal(rateLimit(key, opts).allowed, true); // 2
  assert.equal(rateLimit(key, opts).allowed, true); // 3
  assert.equal(rateLimit(key, opts).allowed, false); // 4 -> bloqué
  assert.equal(checkRateLimit(key, opts).allowed, false);

  clearRateLimit(key);
  assert.equal(checkRateLimit(key, opts).allowed, true);
  assert.equal(rateLimit(key, opts).allowed, true);
});

test('mail batch: aggregates successes and failures without throwing', async () => {
  const { runMailBatch } = load('src/lib/mailer.ts', { nodemailer: {}, './prisma': { prisma: {} } });
  const tasks = [
    async () => ({ ok: true }),
    async () => ({ ok: false }),
    async () => { throw new Error('smtp down'); },
    async () => ({ ok: true }),
  ];
  const res = await runMailBatch(tasks, 2);
  assert.deepEqual(res, { sent: 2, failed: 2, total: 4 });
});
