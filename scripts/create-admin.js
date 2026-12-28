// Създава (или подновява паролата на) администратор директно в базата.
// Паролата се записва само в secrets/admin.txt на този компютър.
// Употреба: node --env-file=<път към .env.local> scripts/create-admin.js <потребител> "<име>"
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pgStoreFromEnv } from '../lib/store.js';
import { hashPassword, randomPassword } from '../lib/auth.js';

const [username = 'admin', name = 'Администратор'] = process.argv.slice(2);
const store = await pgStoreFromEnv();
await store.init();
const pw = randomPassword(12);
const ex = await store.getUserByName(username.toLowerCase());
if (ex) await store.updateUser(ex.id, { passHash: hashPassword(pw), role: 'admin', active: true });
else await store.addUser({ username: username.toLowerCase(), name, passHash: hashPassword(pw), role: 'admin' });
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'secrets');
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, 'admin.txt');
fs.writeFileSync(file, `Адрес: https://fuel-probe.onrender.com\nПотребител: ${username.toLowerCase()}\nПарола: ${pw}\n`, 'utf8');
console.log(`${ex ? 'Подновена парола за' : 'Създаден'} администратор "${username.toLowerCase()}". Паролата е в ${file}`);
await store.close();
