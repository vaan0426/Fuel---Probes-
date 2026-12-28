// Проверки на сървъра без истинска база (MemStore). Пуска се с: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp, sanitize } from '../lib/app.js';
import { MemStore } from '../lib/store.js';
import { hashPassword, verifyPassword, sessions } from '../lib/auth.js';

async function boot() {
  const store = new MemStore();
  await store.addUser({ username: 'admin', name: 'Иван', passHash: hashPassword('admin-pass-1'), role: 'admin' });
  await store.addUser({ username: 'tech', name: 'Петър', passHash: hashPassword('tech-pass-1'), role: 'tech' });
  const app = await createApp({ store, secure: false });
  const srv = app.listen(0);
  await new Promise(r => srv.once('listening', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const client = () => {
    let cookie = '';
    return async (method, url, body, headers = { 'X-FP': '1' }) => {
      const r = await fetch(base + url, { method, headers: { 'Content-Type': 'application/json', ...headers, ...(cookie ? { Cookie: cookie } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
      const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
      let j = null; try { j = await r.json(); } catch {}
      return { status: r.status, body: j };
    };
  };
  return { store, srv, base, client };
}

const calib = { plate: 'св1234ав', tank: 1, step: 20, vol: 400, serial: 'LLS', date: '2026-12-28', p: [{ l: 20, mv: 50 }, { l: 0, mv: 10 }], rev: 3, cid: 'x', evil: '<script>' };

test('пароли и сесии', () => {
  const h = hashPassword('тайна-123');
  assert.ok(verifyPassword('тайна-123', h));
  assert.ok(!verifyPassword('друга', h));
  const s = sessions('k');
  const t = s.make(7);
  assert.equal(s.read(t), 7);
  assert.equal(s.read(t.slice(0, -2) + 'xx'), null);
  assert.equal(sessions('друг ключ').read(t), null);
});

test('sanitize пази само известните полета и подрежда точките', () => {
  const d = sanitize(calib, { name: 'Петър' });
  assert.equal(d.plate, 'СВ1234АВ');
  assert.deepEqual(d.p, [{ l: 0, mv: 10 }, { l: 20, mv: 50 }]);
  assert.equal(d.evil, undefined);
  assert.equal(d.updatedBy, 'Петър');
  assert.equal(sanitize([1, 2]), null);
});

test('страницата и проверката на услугата', async () => {
  const { srv, base } = await boot();
  try {
    const h = await (await fetch(base + '/')).text();
    assert.ok(h.includes('window.FUEL_API=true'));
    assert.equal((await fetch(base + '/healthz')).status, 200);
    assert.equal((await fetch(base + '/.env')).status, 404);
  } finally { srv.close(); }
});

test('без вход няма достъп', async () => {
  const { srv, client } = await boot();
  try {
    const c = client();
    assert.equal((await c('GET', '/api/calibs')).status, 401);
    assert.equal((await c('PUT', '/api/calibs/a1', calib)).status, 401);
    assert.equal((await c('POST', '/api/login', { username: 'tech', password: 'грешна' })).status, 400);
  } finally { srv.close(); }
});

test('запис, четене и дневник', async () => {
  const { srv, client, store } = await boot();
  try {
    const t = client();
    assert.equal((await t('POST', '/api/login', { username: 'TECH', password: 'tech-pass-1' })).status, 200);
    assert.equal((await t('GET', '/api/me')).body.user.name, 'Петър');
    assert.equal((await t('PUT', '/api/calibs/a1', calib, {})).status, 403, 'без X-FP се отказва');
    assert.equal((await t('PUT', '/api/calibs/a1', calib)).status, 200);
    assert.equal((await t('PUT', '/api/calibs/bad%20id', calib)).status, 400);
    const list = (await t('GET', '/api/calibs')).body;
    assert.equal(list.length, 1);
    assert.equal(list[0].data.plate, 'СВ1234АВ');
    assert.equal(list[0].data.updatedBy, 'Петър');
    assert.equal(store.log.length, 1);
  } finally { srv.close(); }
});

test('завършена калибровка се трие само от администратор', async () => {
  const { srv, client, store } = await boot();
  try {
    const t = client(), a = client();
    await t('POST', '/api/login', { username: 'tech', password: 'tech-pass-1' });
    await a('POST', '/api/login', { username: 'admin', password: 'admin-pass-1' });
    await t('PUT', '/api/calibs/d1', { ...calib, done: true });
    assert.equal((await t('DELETE', '/api/calibs/d1')).status, 403);
    assert.equal((await a('DELETE', '/api/calibs/d1')).status, 200);
    assert.equal((await a('GET', '/api/calibs')).body.length, 0);
    assert.equal(store.log.at(-1).action, 'delete');
    assert.equal(store.log.at(-1).data.plate, 'СВ1234АВ', 'изтритото остава в дневника');
    await t('PUT', '/api/calibs/w1', calib);
    assert.equal((await t('DELETE', '/api/calibs/w1')).status, 200, 'незавършена може да се изтрие от техник');
  } finally { srv.close(); }
});

test('потребители: само администратор, спрян не влиза', async () => {
  const { srv, client } = await boot();
  try {
    const t = client(), a = client();
    await t('POST', '/api/login', { username: 'tech', password: 'tech-pass-1' });
    await a('POST', '/api/login', { username: 'admin', password: 'admin-pass-1' });
    assert.equal((await t('GET', '/api/users')).status, 403);
    assert.equal((await a('POST', '/api/users', { username: 'gosho', name: 'Гошо', password: 'kratka' })).status, 400);
    const g = await a('POST', '/api/users', { username: 'gosho', name: 'Гошо', password: 'gosho-pass-1' });
    assert.equal(g.status, 200);
    assert.equal((await a('POST', '/api/users', { username: 'gosho', password: 'gosho-pass-1' })).status, 400, 'дубликат');
    assert.equal((await a('PATCH', '/api/users/1', { active: false })).status, 400, 'админът не спира себе си');
    const x = client();
    assert.equal((await x('POST', '/api/login', { username: 'gosho', password: 'gosho-pass-1' })).status, 200);
    await a('PATCH', `/api/users/${g.body.id}`, { active: false });
    assert.equal((await x('GET', '/api/calibs')).status, 401, 'спрян потребител губи достъп веднага');
    assert.equal((await client()('POST', '/api/login', { username: 'gosho', password: 'gosho-pass-1' })).status, 400);
  } finally { srv.close(); }
});

test('много грешни опити спират входа', async () => {
  const { srv, client } = await boot();
  try {
    const c = client();
    for (let i = 0; i < 10; i++) await c('POST', '/api/login', { username: 'tech', password: 'x' });
    assert.equal((await c('POST', '/api/login', { username: 'tech', password: 'tech-pass-1' })).status, 429);
  } finally { srv.close(); }
});

test('протокол: ZIP с монтаж + по един PDF за всеки резервоар', async () => {
  const { srv, base } = await boot();
  try {
    const login = await fetch(base + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-FP': '1' }, body: JSON.stringify({ username: 'tech', password: 'tech-pass-1' }) });
    const cookie = login.headers.get('set-cookie').split(';')[0];
    const h = { 'Content-Type': 'application/json', 'X-FP': '1', Cookie: cookie };
    const put = (id, d) => fetch(base + '/api/calibs/' + id, { method: 'PUT', headers: h, body: JSON.stringify(d) });
    await put('a1', { ...calib, tank: 1, done: true });
    await put('a2', { ...calib, plate: 'CB 1234 AB', tank: 2 });
    await put('b1', { ...calib, plate: 'PB0001XX', tank: 1 });
    const key = encodeURIComponent('CB1234AB');
    const none = await fetch(base + `/api/protocols/${key}/zip`, { method: 'POST', headers: h, body: JSON.stringify({ ids: ['b1'] }) });
    assert.equal(none.status, 400, 'чужд номер не влиза');
    const form = { client: 'Друга фирма', execName: 'Друг изпълнител', date: '2026-12-28', time: '14:45', make: 'Volvo', privName: 'Петър', predName: 'Иван', devProbe: true, hacker: 'x' };
    const r = await fetch(base + `/api/protocols/${key}/zip`, { method: 'POST', headers: h, body: JSON.stringify({ ids: ['a1', 'a2', 'b1'], form, sign: { priel: 'data:image/png;base64,AAAA' } }) });
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('content-type'), 'application/zip');
    const name = decodeURIComponent(r.headers.get('x-filename'));
    assert.match(name, /^Транспрес_\d{4}-\d{2}-\d{2}_СВ1234АВ\.zip$/);
    const { default: JSZip } = await import('jszip');
    const z = await JSZip.loadAsync(Buffer.from(await r.arrayBuffer()));
    const files = Object.keys(z.files).sort();
    assert.deepEqual(files.map(f => f.replace(/_СВ1234АВ/, '')), ['01_Протокол_монтаж.pdf', '02_Протокол_тариране_рез1.pdf', '03_Протокол_тариране_рез2.pdf']);
    for (const f of files) assert.equal((await z.files[f].async('nodebuffer')).subarray(0, 4).toString(), '%PDF');
    const saved = await (await fetch(base + `/api/protocols/${key}`, { headers: h })).json();
    assert.equal(saved.data.client, '„ТРАНСПРЕС ГРИЙН“ ЕООД', 'страните не се променят от формата');
    assert.equal(saved.data.execName, '„АЙ ДЖИ ИНЖЕНЕРИНГ“ ООД');
    assert.equal(saved.data.make, 'Volvo');
    assert.match(name, /_2026-12-28_/);
    assert.equal(saved.data.hacker, undefined);
    const en = await fetch(base + `/api/protocols/${key}/zip`, { method: 'POST', headers: h, body: JSON.stringify({ ids: ['a1'], form, lang: 'en' }) });
    assert.match(decodeURIComponent(en.headers.get('x-filename')), /^Transpress_/);
  } finally { srv.close(); }
});

test('отворена за промени завършена калибровка пак се трие само от администратор', async () => {
  const { srv, client } = await boot();
  try {
    const tech = client(), admin = client();
    await tech('POST', '/api/login', { username: 'tech', password: 'tech-pass-1' });
    await admin('POST', '/api/login', { username: 'admin', password: 'admin-pass-1' });
    await tech('PUT', '/api/calibs/r1', { ...calib, done: true });
    assert.equal((await tech('PUT', '/api/calibs/r1', { ...calib, done: false, wasDone: false })).status, 200);
    await tech('PUT', '/api/calibs/r1', { ...calib, done: false });
    assert.equal((await tech('DELETE', '/api/calibs/r1')).status, 403);
    assert.equal((await admin('DELETE', '/api/calibs/r1')).status, 200);
    await tech('PUT', '/api/calibs/r2', { ...calib, done: false });
    assert.equal((await tech('DELETE', '/api/calibs/r2')).status, 200, 'незавършена се трие от техник');
  } finally { srv.close(); }
});
