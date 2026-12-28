// Хранилище: Postgres (Neon) в работа, памет за проверките.
import crypto from 'node:crypto';

const SCHEMA = `
create table if not exists fp_users(
  id serial primary key,
  username text unique not null,
  name text not null default '',
  pass_hash text not null,
  role text not null default 'tech',
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists fp_calibs(
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by int
);
create table if not exists fp_log(
  id bigserial primary key,
  calib_id text not null,
  action text not null,
  data jsonb,
  user_id int,
  at timestamptz not null default now()
);
create index if not exists fp_log_calib on fp_log(calib_id);
create table if not exists fp_settings(key text primary key, value text not null);
create table if not exists fp_protocols(
  key text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by int
);
`;

const pubUser = u => u && ({ id: u.id, username: u.username, name: u.name, role: u.role, active: u.active });

export class PgStore {
  constructor(pool) { this.pool = pool; }
  q(sql, args) { return this.pool.query(sql, args); }
  async init() { await this.q(SCHEMA); }
  async getSecret() {
    await this.q(`insert into fp_settings(key,value) values('session_secret',$1) on conflict do nothing`, [crypto.randomBytes(32).toString('base64')]);
    return (await this.q(`select value from fp_settings where key='session_secret'`)).rows[0].value;
  }
  async countUsers() { return Number((await this.q('select count(*) n from fp_users')).rows[0].n); }
  async getUser(id) { return (await this.q('select * from fp_users where id=$1', [id])).rows[0] || null; }
  async getUserByName(u) { return (await this.q('select * from fp_users where username=$1', [u])).rows[0] || null; }
  async listUsers() { return (await this.q('select * from fp_users order by active desc, name, username')).rows.map(pubUser); }
  async addUser({ username, name, passHash, role }) {
    return pubUser((await this.q('insert into fp_users(username,name,pass_hash,role) values($1,$2,$3,$4) returning *', [username, name, passHash, role])).rows[0]);
  }
  async updateUser(id, f) {
    const sets = [], args = [];
    for (const [k, col] of [['name', 'name'], ['role', 'role'], ['active', 'active'], ['passHash', 'pass_hash']])
      if (f[k] !== undefined) { args.push(f[k]); sets.push(`${col}=$${args.length}`); }
    if (!sets.length) return pubUser(await this.getUser(id));
    args.push(id);
    return pubUser((await this.q(`update fp_users set ${sets.join(',')} where id=$${args.length} returning *`, args)).rows[0]);
  }
  async listCalibs() {
    return (await this.q('select id,data,updated_at from fp_calibs order by id')).rows.map(r => ({ id: r.id, data: r.data, updatedAt: r.updated_at }));
  }
  async getCalib(id) {
    const r = (await this.q('select id,data from fp_calibs where id=$1', [id])).rows[0];
    return r ? { id: r.id, data: r.data } : null;
  }
  async putCalib(id, data, userId, action = 'save') {
    const c = await this.pool.connect();
    try {
      await c.query('begin');
      await c.query(`insert into fp_calibs(id,data,updated_at,updated_by) values($1,$2,now(),$3)
        on conflict(id) do update set data=excluded.data, updated_at=now(), updated_by=excluded.updated_by`, [id, data, userId]);
      await c.query('insert into fp_log(calib_id,action,data,user_id) values($1,$2,$3,$4)', [id, action, data, userId]);
      await c.query('commit');
    } catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
  }
  async deleteCalib(id, userId) {
    const old = await this.getCalib(id);
    if (!old) return;
    await this.q('insert into fp_log(calib_id,action,data,user_id) values($1,$2,$3,$4)', [id, 'delete', old.data, userId]);
    await this.q('delete from fp_calibs where id=$1', [id]);
  }
  async getProto(key) { const r = (await this.q('select data from fp_protocols where key=$1', [key])).rows[0]; return r ? r.data : null; }
  async putProto(key, data, userId) {
    await this.q(`insert into fp_protocols(key,data,updated_at,updated_by) values($1,$2,now(),$3)
      on conflict(key) do update set data=excluded.data, updated_at=now(), updated_by=excluded.updated_by`, [key, data, userId]);
    await this.q('insert into fp_log(calib_id,action,data,user_id) values($1,$2,$3,$4)', ['protocol:' + key, 'protocol', data, userId]);
  }
  async close() { await this.pool.end(); }
}

export class MemStore {
  constructor() { this.users = []; this.calibs = new Map(); this.log = []; this.secret = crypto.randomBytes(32).toString('base64'); }
  async init() {}
  async getSecret() { return this.secret; }
  async countUsers() { return this.users.length; }
  async getUser(id) { return this.users.find(u => u.id === id) || null; }
  async getUserByName(n) { return this.users.find(u => u.username === n) || null; }
  async listUsers() { return this.users.map(pubUser); }
  async addUser({ username, name, passHash, role }) {
    if (this.users.some(u => u.username === username)) { const e = new Error('dup'); e.code = '23505'; throw e; }
    const u = { id: this.users.length + 1, username, name, pass_hash: passHash, role, active: true };
    this.users.push(u); return pubUser(u);
  }
  async updateUser(id, f) {
    const u = await this.getUser(id); if (!u) return null;
    if (f.name !== undefined) u.name = f.name;
    if (f.role !== undefined) u.role = f.role;
    if (f.active !== undefined) u.active = f.active;
    if (f.passHash !== undefined) u.pass_hash = f.passHash;
    return pubUser(u);
  }
  async listCalibs() { return [...this.calibs.values()].map(x => ({ ...x })); }
  async getCalib(id) { return this.calibs.get(id) || null; }
  async putCalib(id, data, userId, action = 'save') {
    this.calibs.set(id, { id, data: JSON.parse(JSON.stringify(data)), updatedAt: new Date().toISOString() });
    this.log.push({ calib_id: id, action, data, user_id: userId });
  }
  async deleteCalib(id, userId) {
    const old = this.calibs.get(id); if (!old) return;
    this.log.push({ calib_id: id, action: 'delete', data: old.data, user_id: userId });
    this.calibs.delete(id);
  }
  async getProto(key) { return this.protos?.get(key) || null; }
  async putProto(key, data, userId) {
    (this.protos ||= new Map()).set(key, JSON.parse(JSON.stringify(data)));
    this.log.push({ calib_id: 'protocol:' + key, action: 'protocol', data, user_id: userId });
  }
  async close() {}
}

export async function pgStoreFromEnv() {
  const { default: pg } = await import('pg');
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('Липсва DATABASE_URL');
  return new PgStore(new pg.Pool({ connectionString: url, max: 5 }));
}
