// Сървърът: страницата, вход, калибровки и потребители.
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashPassword, verifyPassword, sessions } from './auth.js';
import { buildZip, sanitizeProto, pngFrom, stampFrom, pkey, KEY_RE } from './protocol.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const COOKIE = 'fp_s';
const ID_RE = /^[A-Za-z0-9_.:@+~-]{1,64}$/;
const USER_RE = /^[a-z0-9._-]{2,40}$/;

const str = (v, n) => String(v ?? '').slice(0, n);
const numOrNull = v => { const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(',', '.')); return v === null || v === '' || v === undefined || !Number.isFinite(n) ? null : n; };

// Пази само известните полета на калибровка, с граници.
export function sanitize(d, user) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
  const p = Array.isArray(d.p) ? d.p.slice(0, 3000).map(x => ({ l: numOrNull(x && x.l), mv: numOrNull(x && x.mv) })).filter(x => x.l !== null && x.mv !== null) : [];
  p.sort((a, b) => a.l - b.l);
  return {
    plate: str(d.plate, 24).toUpperCase(),
    tank: Math.min(99, Math.max(1, Math.round(Number(d.tank) || 1))),
    step: numOrNull(d.step) || 20,
    vol: numOrNull(d.vol),
    len: numOrNull(d.len),
    serial: str(d.serial, 80),
    tech: str(d.tech, 80),
    date: /^\d{4}-\d{2}-\d{2}$/.test(d.date || '') ? d.date : '',
    notes: str(d.notes, 4000),
    done: !!d.done,
    doneAt: /^\d{4}-\d{2}-\d{2}$/.test(d.doneAt || '') ? d.doneAt : '',
    p,
    created: numOrNull(d.created),
    updated: numOrNull(d.updated),
    rev: Math.max(0, Math.round(Number(d.rev) || 0)),
    cid: str(d.cid, 32),
    updatedBy: user ? str(user.name || user.username, 80) : str(d.updatedBy, 80),
  };
}

function cookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export async function createApp({ store, secure = true }) {
  await store.init();
  const sess = sessions(await store.getSecret());
  const html = fs.readFileSync(path.join(ROOT, 'public', 'index.html'), 'utf8')
    .replace('<head>', '<head>\n<script>window.FUEL_API=true</script>');

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use((req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY' });
    next();
  });
  app.use(express.json({ limit: '400kb' }));

  app.get('/healthz', (req, res) => res.json({ ok: true }));
  app.get('/', (req, res) => res.type('html').set('Cache-Control', 'no-store').send(html));
  const i18n = fs.readFileSync(path.join(ROOT, 'public', 'i18n.js'), 'utf8');
  app.get('/i18n.js', (req, res) => res.type('js').set('Cache-Control', 'no-cache').send(i18n));

  // Заявки, които променят нещо, трябва да носят X-FP (не се праща от чужд сайт без разрешение).
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (req.method !== 'GET' && req.get('X-FP') !== '1') return res.status(403).json({ error: 'csrf' });
    next();
  });

  const fails = new Map();
  const blocked = ip => { const f = fails.get(ip); return f && f.n >= 10 && Date.now() - f.t < 15 * 60e3; };
  const fail = ip => { const f = fails.get(ip); if (!f || Date.now() - f.t > 15 * 60e3) fails.set(ip, { n: 1, t: Date.now() }); else f.n++; };

  const setCookie = (res, v, maxAge) => res.cookie(COOKIE, v, { httpOnly: true, sameSite: 'lax', secure, maxAge, path: '/' });

  app.post('/api/login', async (req, res) => {
    const ip = req.ip;
    if (blocked(ip)) return res.status(429).json({ error: 'Твърде много опити. Опитай след 15 минути.' });
    const username = str(req.body && req.body.username, 40).trim().toLowerCase();
    const password = str(req.body && req.body.password, 200);
    const u = username && await store.getUserByName(username);
    if (!u || !u.active || !verifyPassword(password, u.pass_hash)) { fail(ip); return res.status(400).json({ error: 'Грешно име или парола.' }); }
    fails.delete(ip);
    setCookie(res, sess.make(u.id), sess.maxAge);
    res.json({ user: { id: u.id, username: u.username, name: u.name, role: u.role } });
  });
  app.post('/api/logout', (req, res) => { res.clearCookie(COOKIE, { path: '/' }); res.json({ ok: true }); });

  const auth = async (req, res, next) => {
    try {
      const uid = sess.read(cookies(req)[COOKIE]);
      const u = uid && await store.getUser(uid);
      if (!u || !u.active) return res.status(401).json({ error: 'login' });
      req.user = u; next();
    } catch (e) { next(e); }
  };
  const admin = (req, res, next) => req.user.role === 'admin' ? next() : res.status(403).json({ error: 'Само администратор.' });

  app.get('/api/me', auth, (req, res) => res.json({ user: { id: req.user.id, username: req.user.username, name: req.user.name, role: req.user.role } }));

  app.get('/api/calibs', auth, async (req, res) => res.json(await store.listCalibs()));
  app.put('/api/calibs/:id', auth, async (req, res) => {
    const id = req.params.id;
    if (!ID_RE.test(id)) return res.status(400).json({ error: 'id' });
    const data = sanitize(req.body, req.user);
    if (!data) return res.status(400).json({ error: 'data' });
    // Веднъж завършена, остава защитена от триене и след „Отвори за промени“ (решава сървърът, не страницата).
    const old = await store.getCalib(id);
    if (data.done || (old && (old.data.done || old.data.wasDone))) data.wasDone = true;
    await store.putCalib(id, data, req.user.id);
    res.json({ ok: true, data });
  });
  app.delete('/api/calibs/:id', auth, async (req, res) => {
    const id = req.params.id;
    if (!ID_RE.test(id)) return res.status(400).json({ error: 'id' });
    const old = await store.getCalib(id);
    if (old && (old.data.done || old.data.wasDone) && req.user.role !== 'admin') return res.status(403).json({ error: 'Завършена калибровка се трие само от администратор.' });
    await store.deleteCalib(id, req.user.id);
    res.json({ ok: true });
  });

  // Протокол: формата се пази по рег. номер; архивът (ZIP с PDF) се връща за изтегляне.
  app.get('/api/protocols/:key', auth, async (req, res) => {
    const key = req.params.key;
    if (!KEY_RE.test(key)) return res.status(400).json({ error: 'key' });
    res.json({ data: await store.getProto(key) });
  });
  app.post('/api/protocols/:key/zip', auth, async (req, res) => {
    const key = req.params.key, b = req.body || {};
    if (!KEY_RE.test(key)) return res.status(400).json({ error: 'key' });
    const ids = new Set(Array.isArray(b.ids) ? b.ids.slice(0, 30).map(String) : []);
    const calibs = (await store.listCalibs()).filter(x => ids.has(String(x.id)) && pkey(x.data.plate) === key).map(x => ({ ...x.data, id: x.id }));
    if (!calibs.length) return res.status(400).json({ error: 'Избери поне един резервоар с калибровка.' });
    const form = sanitizeProto(b.form);
    const sign = { priel: pngFrom(b.sign && b.sign.priel), predal: pngFrom(b.sign && b.sign.predal), prielAt: stampFrom(b.sign && b.sign.prielAt), predalAt: stampFrom(b.sign && b.sign.predalAt) };
    const out = await buildZip({ calibs, form, sign, lang: b.lang });
    await store.putProto(key, out.form, req.user.id);
    res.set({
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(out.name)}`,
      'X-Filename': encodeURIComponent(out.name),
    }).send(out.buf);
  });

  app.get('/api/users', auth, admin, async (req, res) => res.json(await store.listUsers()));
  app.post('/api/users', auth, admin, async (req, res) => {
    const b = req.body || {};
    const username = str(b.username, 40).trim().toLowerCase(), name = str(b.name, 80).trim(), password = str(b.password, 200);
    const role = b.role === 'admin' ? 'admin' : 'tech';
    if (!USER_RE.test(username)) return res.status(400).json({ error: 'Потребителското име: 2–40 знака, малки латински букви, цифри, точка, тире.' });
    if (password.length < 8) return res.status(400).json({ error: 'Паролата трябва да е поне 8 знака.' });
    try { res.json(await store.addUser({ username, name: name || username, passHash: hashPassword(password), role })); }
    catch (e) { if (e.code === '23505') return res.status(400).json({ error: 'Има такъв потребител.' }); throw e; }
  });
  app.patch('/api/users/:id', auth, admin, async (req, res) => {
    const id = Number(req.params.id), b = req.body || {};
    if (!(await store.getUser(id))) return res.status(404).json({ error: 'Няма такъв потребител.' });
    const f = {};
    if (b.name !== undefined) f.name = str(b.name, 80).trim();
    if (b.role !== undefined) f.role = b.role === 'admin' ? 'admin' : 'tech';
    if (b.active !== undefined) f.active = !!b.active;
    if (b.password !== undefined) {
      if (String(b.password).length < 8) return res.status(400).json({ error: 'Паролата трябва да е поне 8 знака.' });
      f.passHash = hashPassword(b.password);
    }
    if (id === req.user.id && (f.active === false || f.role === 'tech')) return res.status(400).json({ error: 'Не можеш да спреш или понижиш себе си.' });
    res.json(await store.updateUser(id, f));
  });

  app.use('/api', (req, res) => res.status(404).json({ error: 'not found' }));
  app.use((err, req, res, next) => {
    if (err && err.type === 'entity.too.large') return res.status(413).json({ error: 'too large' });
    if (err && err.type === 'entity.parse.failed') return res.status(400).json({ error: 'json' });
    console.error(err);
    res.status(500).json({ error: 'server' });
  });
  return app;
}
