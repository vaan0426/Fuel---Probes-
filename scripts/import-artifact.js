// Внася калибровките от копието на стария архив (claude.ai) в базата.
// Съществуващите със същия id не се пипат – може да се пуска повече от веднъж.
// Употреба: node --env-file=<път към .env.local> scripts/import-artifact.js <файл.jsonl>
import fs from 'node:fs';
import { pgStoreFromEnv } from '../lib/store.js';
import { sanitize } from '../lib/app.js';

const file = process.argv[2];
if (!file) { console.error('Дай път към файла .jsonl'); process.exit(1); }
const store = await pgStoreFromEnv();
await store.init();
let added = 0, skipped = 0, bad = 0;
for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
  const i = line.indexOf('{');
  if (i < 0) continue;
  let o; try { o = JSON.parse(line.slice(i)); } catch { bad++; continue; }
  if (!o || !o.id || !o.data) { bad++; continue; }
  if (await store.getCalib(o.id)) { skipped++; continue; }
  const data = sanitize(o.data, null);
  data.updatedBy = data.updatedBy || 'внесено от стария архив';
  await store.putCalib(o.id, data, null, 'import');
  added++;
}
console.log(`Внесени: ${added}, вече ги има: ${skipped}, нечетими редове: ${bad}`);
await store.close();
