// Пароли (scrypt) и подписани бисквитки за сесия.
import crypto from 'node:crypto';

const N = 16384, KEYLEN = 32;

export function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const h = crypto.scryptSync(String(pw), salt, KEYLEN, { N });
  return `scrypt$${salt.toString('base64')}$${h.toString('base64')}`;
}

export function verifyPassword(pw, stored) {
  const m = /^scrypt\$([^$]+)\$([^$]+)$/.exec(stored || '');
  if (!m) return false;
  const want = Buffer.from(m[2], 'base64');
  const got = crypto.scryptSync(String(pw), Buffer.from(m[1], 'base64'), want.length, { N });
  return crypto.timingSafeEqual(want, got);
}

export function randomPassword(len = 12) {
  const abc = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const b = crypto.randomBytes(len);
  return Array.from(b, x => abc[x % abc.length]).join('');
}

export function sessions(secret, days = 30) {
  const sign = v => crypto.createHmac('sha256', secret).update(v).digest('base64url');
  return {
    maxAge: days * 864e5,
    make(uid) {
      const v = `${uid}.${Date.now() + days * 864e5}`;
      return `${v}.${sign(v)}`;
    },
    read(t) {
      const m = /^(\d+)\.(\d+)\.([\w-]+)$/.exec(t || '');
      if (!m) return null;
      const s = Buffer.from(sign(`${m[1]}.${m[2]}`)), g = Buffer.from(m[3]);
      if (s.length !== g.length || !crypto.timingSafeEqual(s, g)) return null;
      if (Number(m[2]) < Date.now()) return null;
      return Number(m[1]);
    },
  };
}
