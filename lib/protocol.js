// Протоколи (PDF) за монтаж и тариране, събрани в един ZIP архив.
import PDFDocument from 'pdfkit';
import JSZip from 'jszip';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const FD = path.join(ROOT, 'node_modules', 'dejavu-fonts-ttf', 'ttf');
let FONTS = null;
const fonts = () => FONTS || (FONTS = {
  r: fs.readFileSync(path.join(FD, 'DejaVuSerif.ttf')),
  b: fs.readFileSync(path.join(FD, 'DejaVuSerif-Bold.ttf')),
  i: fs.readFileSync(path.join(FD, 'DejaVuSerif-Italic.ttf')),
});

const LAT = { 'А': 'A', 'В': 'B', 'Е': 'E', 'К': 'K', 'М': 'M', 'Н': 'H', 'О': 'O', 'Р': 'P', 'С': 'C', 'Т': 'T', 'У': 'Y', 'Х': 'X' };
export const pkey = s => String(s || '').toUpperCase().replace(/[\s.\-]/g, '').replace(/[АВЕКМНОРСТУХ]/g, c => LAT[c]);
export const KEY_RE = /^[\p{L}\p{N}]{1,24}$/u;

// Полетата на формата за протокол (текст до 200 знака, отметки true/false).
const TXT = ['client', 'clientCity', 'clientAddr', 'clientRep', 'execName', 'execEik', 'make', 'engine', 'hp', 'engVol', 'year', 'km',
  'gpsModel', 'gpsId', 'sim', 'flowNo', 'probeNo', 'battery', 'testsOk', 'warranty', 'invoice', 'privName', 'predName'];
const BOOL = ['devProbe', 'devGps', 'devFlow', 'sysOk', 'stickers'];
export function sanitizeProto(d) {
  d = d && typeof d === 'object' && !Array.isArray(d) ? d : {};
  const o = { date: /^\d{4}-\d{2}-\d{2}$/.test(d.date || '') ? d.date : '' };
  for (const k of TXT) o[k] = String(d[k] ?? '').slice(0, 200).trim();
  for (const k of BOOL) o[k] = !!d[k];
  return o;
}
// Подпис от екрана: само PNG, до 300 KB.
export function pngFrom(dataUrl) {
  const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m || m[1].length > 400000) return null;
  const b = Buffer.from(m[1], 'base64');
  return b.length > 8 && b.readUInt32BE(0) === 0x89504e47 ? b : null;
}

const T = {
  bg: {
    company: 'Транспрес', file1: 'Протокол_монтаж', file2: 'Протокол_тариране', rez: 'рез',
    t1: 'ПРИЕМО-ПРЕДАВАТЕЛЕН ПРОТОКОЛ', t1s: 'за монтаж и въвеждане в експлоатация на:',
    devProbe: 'сонда за гориво', devGps: 'GPS устройство', devFlow: 'разходомер',
    today: d => `Днес, ${d} г., между`,
    p1: (c, city, addr) => `1. ${c}, гр./с. ${city}, адрес: ${addr},`,
    p1b: r => `наричан за краткост ВЪЗЛОЖИТЕЛ, представлявано от ${r},`, and: 'и',
    p2: (e, eik) => `2. ${e}${eik ? `, ЕИК ${eik}` : ''}, наричан за краткост ИЗПЪЛНИТЕЛ, се подписа настоящият приемо-предавателен протокол за следното:`,
    p3: e => `${e} предава монтираното оборудване на:`,
    car: 'Данни за автомобила', make: 'Марка, модел:', plate: 'Рег. номер:', engine: 'Тип двигател:', hp: 'Конски сили:',
    engVol: 'Обем двигател:', year: 'Година на производство:', km: 'Километраж:',
    eq: 'Данни за монтираното оборудване', gpsModel: 'Модел GPS:', gpsId: 'Номер /ID/:', sim: 'Номер на SIM карта:',
    sysOk: 'Системата работи изправно:', flowNo: 'Разходомер №:', probeNo: 'Сонда №:',
    tanks: 'Тарирани резервоари:', tankLine: (n, s, p) => `резервоар ${n}${s ? ` – сонда № ${s}` : ''} – ${p} точки`,
    annex: n => `Приложение: протокол за тариране на сонда – ${n} бр.`,
    noteH: 'Забележка:', note: 'Всички извършени дейности по монтажа/демонтажа/ремонта на описаните устройства са съгласувани и проведени в присъствието и със съгласието на ВЪЗЛОЖИТЕЛЯ.',
    after: 'След извършване на описаните дейности Изпълнителят предава машината в изправно техническо състояние.', stickers: 'Поставени са сервизни стикери.',
    battery: 'Минимална стойност на акумулатора при запален ДВГ:', tests: 'След проведените тестове машината работи изрядно:',
    copies: 'Настоящият протокол е попълнен в два еднообразни екземпляра – по един за ВЪЗЛОЖИТЕЛЯ и за ИЗПЪЛНИТЕЛЯ.',
    warranty: m => `Същият изпълнява функцията и на гаранционна карта. Гаранционният срок е ${m} месеца и тече от датата на предаване на апаратурата за експлоатация.`,
    invoice: 'Фактура №', priel: 'Приел:', predal: 'Предал:',
    t2: 'ПРОТОКОЛ ЗА ТАРИРАНЕ НА СОНДА', today2: (d, h) => `Днес, ${d} г.; час на тариране: ${h}`,
    machine: 'На машина:', tankN: n => `резервоар ${n}`, firm: 'Във фирма:', probe: 'Сонда №:', len: 'дължина', step: 'стъпка',
    litres: 'Литри', volt: 'Напрежение', calcH: 'Изчисляване на наличното гориво преди тарировката:',
    vol: 'Обем на резервоара', poured: 'Долято количество гориво', avail: 'Налично количество',
    did: 'Извършил тарировката:', page: (a, b) => `стр. ${a} от ${b}`, yes: 'да',
  },
  en: {
    company: 'Transpress', file1: 'Installation_protocol', file2: 'Calibration_protocol', rez: 'tank',
    t1: 'HANDOVER PROTOCOL', t1s: 'for installation and commissioning of:',
    devProbe: 'fuel probe', devGps: 'GPS device', devFlow: 'flow meter',
    today: d => `Today, ${d}, between`,
    p1: (c, city, addr) => `1. ${c}, town/village ${city}, address: ${addr},`,
    p1b: r => `hereinafter the CLIENT, represented by ${r},`, and: 'and',
    p2: (e, eik) => `2. ${e}${eik ? `, company ID ${eik}` : ''}, hereinafter the CONTRACTOR, this handover protocol was signed for the following:`,
    p3: e => `${e} hands over the equipment installed on:`,
    car: 'Vehicle details', make: 'Make, model:', plate: 'Plate no.:', engine: 'Engine type:', hp: 'Horsepower:',
    engVol: 'Engine capacity:', year: 'Year of manufacture:', km: 'Mileage:',
    eq: 'Installed equipment', gpsModel: 'GPS model:', gpsId: 'Number /ID/:', sim: 'SIM card number:',
    sysOk: 'The system works properly:', flowNo: 'Flow meter no.:', probeNo: 'Probe no.:',
    tanks: 'Calibrated tanks:', tankLine: (n, s, p) => `tank ${n}${s ? ` – probe no. ${s}` : ''} – ${p} points`,
    annex: n => `Annex: probe calibration protocol – ${n} pcs.`,
    noteH: 'Note:', note: 'All installation/removal/repair work on the described devices was agreed and carried out in the presence and with the consent of the CLIENT.',
    after: 'After the described work the Contractor hands over the vehicle in good technical condition.', stickers: 'Service stickers have been applied.',
    battery: 'Minimum battery voltage with the engine running:', tests: 'After the tests the vehicle works properly:',
    copies: 'This protocol was drawn up in two identical copies – one for the CLIENT and one for the CONTRACTOR.',
    warranty: m => `It also serves as a warranty card. The warranty period is ${m} months from the date the equipment is handed over for operation.`,
    invoice: 'Invoice no.', priel: 'Received by:', predal: 'Handed over by:',
    t2: 'PROBE CALIBRATION PROTOCOL', today2: (d, h) => `Today, ${d}; calibration time: ${h}`,
    machine: 'Vehicle:', tankN: n => `tank ${n}`, firm: 'Company:', probe: 'Probe no.:', len: 'length', step: 'step',
    litres: 'Litres', volt: 'Voltage', calcH: 'Fuel present before the calibration:',
    vol: 'Tank volume', poured: 'Fuel added', avail: 'Fuel present',
    did: 'Calibration performed by:', page: (a, b) => `page ${a} of ${b}`, yes: 'yes',
  },
};

const DOTS = '……………………';
const v = (s, d = DOTS) => (s === null || s === undefined || String(s).trim() === '') ? d : String(s);
const dmy = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') ? s.split('-').reverse().join('.') : '';
const num = (n, lang) => n === null || n === undefined || n === '' || !Number.isFinite(Number(n)) ? '' : (Math.round(Number(n) * 100) / 100).toString().replace('.', lang === 'bg' ? ',' : '.');
const safe = s => String(s || '').replace(/[^\p{L}\p{N}_-]+/gu, '') || 'bez-nomer';

const A4W = 595.28, A4H = 841.89, ML = 56, MR = 56, W = A4W - ML - MR;

function newDoc(title, author) {
  const doc = new PDFDocument({ size: 'A4', margins: { top: 46, bottom: 30, left: ML, right: MR }, bufferPages: true, info: { Title: title, Author: author || '' } });
  const f = fonts();
  doc.registerFont('r', f.r); doc.registerFont('b', f.b); doc.registerFont('i', f.i);
  doc.font('r').fontSize(10.5).fillColor('#000');
  return doc;
}
const toBuf = doc => new Promise((res, rej) => { const parts = []; doc.on('data', b => parts.push(b)); doc.on('end', () => res(Buffer.concat(parts))); doc.on('error', rej); doc.end(); });

function header(doc, exec) {
  doc.font('b').fontSize(9).fillColor('#444').text(exec || '', ML, 24, { width: W, align: 'left', lineBreak: false });
  doc.moveTo(ML, 37).lineTo(A4W - MR, 37).lineWidth(0.5).strokeColor('#888').stroke();
  doc.fillColor('#000').strokeColor('#000');
}
function footer(doc, t) {
  const n = doc.bufferedPageRange().count;
  for (let i = 0; i < n; i++) {
    doc.switchToPage(i);
    const mb = doc.page.margins.bottom; doc.page.margins.bottom = 0;
    doc.font('r').fontSize(8).fillColor('#666').text(t.page(i + 1, n), ML, A4H - 24, { width: W, align: 'right', lineBreak: false });
    doc.page.margins.bottom = mb;
  }
  doc.fillColor('#000');
}
function box(doc, x, y, on, s = 10) {
  doc.lineWidth(0.9).rect(x, y, s, s).stroke();
  if (on) doc.moveTo(x + 2, y + 2).lineTo(x + s - 2, y + s - 2).moveTo(x + s - 2, y + 2).lineTo(x + 2, y + s - 2).lineWidth(1.4).stroke();
}
function cell(doc, x, y, w, h, txt, o = {}) {
  if (o.fill) doc.save().rect(x, y, w, h).fill(o.fill).restore();
  doc.lineWidth(o.lw || 0.8).rect(x, y, w, h).stroke();
  if (txt === undefined || txt === null || txt === '') return;
  doc.font(o.bold ? 'b' : 'r').fontSize(o.size || 10);
  const th = doc.heightOfString(String(txt), { width: w - 8 });
  doc.text(String(txt), x + 4, y + Math.max(2, (h - th) / 2), { width: w - 8, align: o.align || 'left', height: h - 2, ellipsis: true });
}
function para(doc, txt, o = {}) {
  doc.font(o.font || 'r').fontSize(o.size || 10.5).text(txt, ML, o.y ?? doc.y, { width: W, align: o.align || 'justify', ...o.opts });
  if (o.gap !== 0) doc.moveDown(o.gap ?? 0.35);
}
function signBlock(doc, y, t, f, sign) {
  const colW = W / 2 - 10;
  const parts = [[t.priel, f.privName, sign.priel, ML], [t.predal, f.predName, sign.predal, ML + W / 2 + 10]];
  for (const [lbl, name, img, x] of parts) {
    doc.font('b').fontSize(10.5).text(lbl, x, y, { width: colW, lineBreak: false });
    const lx = x + doc.widthOfString(lbl) + 8, lw = colW - (lx - x);
    if (img) { try { doc.image(img, lx, y - 30, { fit: [lw, 42], align: 'center', valign: 'bottom' }); } catch { /* повреден подпис – остава линия */ } }
    doc.moveTo(lx, y + 12).lineTo(x + colW, y + 12).lineWidth(0.6).stroke();
    doc.font('r').fontSize(10).text(`/ ${v(name, '                              ')} /`, x, y + 22, { width: colW, align: 'center' });
  }
}

// ---------- протокол за монтаж ----------
function installPdf({ f, plate, calibs, sign, lang }) {
  const t = T[lang];
  const doc = newDoc(`${t.t1} ${plate}`, f.execName);
  header(doc, f.execName);
  doc.font('b').fontSize(15).text(t.t1, ML, 52, { width: W, align: 'center' });
  doc.moveDown(0.15);
  doc.font('b').fontSize(11).text(t.t1s, { width: W, align: 'center' });
  // отметки за вида оборудване
  const items = [[t.devProbe, f.devProbe], [t.devGps, f.devGps], [t.devFlow, f.devFlow]];
  doc.font('r').fontSize(10.5);
  const totalW = items.reduce((s, [l]) => s + 16 + doc.widthOfString(l) + 22, -22);
  let x = ML + (W - totalW) / 2; const yb = doc.y + 6;
  for (const [l, on] of items) { box(doc, x, yb + 1, on); doc.font(on ? 'b' : 'r').text(l, x + 16, yb, { lineBreak: false }); x += 16 + doc.widthOfString(l) + 22; }
  doc.y = yb + 24;
  para(doc, t.today(v(dmy(f.date))), { align: 'left' });
  para(doc, t.p1(v(f.client), v(f.clientCity), v(f.clientAddr)), { align: 'left', gap: 0.1 });
  para(doc, t.p1b(v(f.clientRep)), { align: 'left', gap: 0.2 });
  para(doc, t.and, { align: 'center', font: 'b', gap: 0.2 });
  para(doc, t.p2(v(f.execName), f.execEik), { gap: 0.1 });
  para(doc, t.p3(v(f.execName)), { gap: 0.5 });
  // таблица
  const cw = [W * 0.22, W * 0.28, W * 0.26, W * 0.24], rh = 22;
  let y = doc.y; const y1 = y;
  const hOf = (s, w, bold) => { doc.font(bold ? 'b' : 'r').fontSize(10); return s ? doc.heightOfString(String(s), { width: w - 8 }) + 9 : 0; };
  let last = rh;
  const row = (a, b, c, d) => {
    const h = Math.max(rh, ...[a, b, c, d].map((s, i) => hOf(s, cw[i], i % 2 === 0)));
    let xx = ML; [a, b, c, d].forEach((s, i) => { cell(doc, xx, y, cw[i], h, s, { bold: i % 2 === 0 }); xx += cw[i]; }); y += h; last = h;
  };
  const head = s => { cell(doc, ML, y, W, rh, s, { bold: true, align: 'center', fill: '#eef1f8', lw: 1.6 }); y += rh; };
  head(t.car);
  row(t.make, f.make, t.plate, plate);
  row(t.engine, f.engine, t.hp, f.hp);
  row(t.engVol, f.engVol, t.year, f.year);
  row(t.km, f.km, '', '');
  head(t.eq);
  row(t.gpsModel, f.gpsModel, t.gpsId, f.gpsId);
  const ys = y; row(t.sim, f.sim, t.sysOk, '');
  box(doc, ML + cw[0] + cw[1] + cw[2] + cw[3] / 2 - 6, ys + last / 2 - 6, f.sysOk, 12);
  row(t.flowNo, f.flowNo, t.probeNo, f.probeNo);
  doc.lineWidth(1.6).rect(ML, y1, W, y - y1).stroke();
  doc.y = y + 8;
  // тарирани резервоари
  if (calibs.length) {
    para(doc, `${t.tanks} ${calibs.map(c => t.tankLine(c.tank, c.serial, c.p.length)).join('; ')}.`, { align: 'left', gap: 0.1, size: 10 });
    para(doc, t.annex(calibs.length), { align: 'left', size: 10, gap: 0.4 });
  }
  doc.font('i').fontSize(10.5).text(t.noteH + ' ', ML, doc.y, { continued: true, width: W, align: 'justify' }).font('r').text(t.note, { width: W, align: 'justify' });
  doc.moveDown(0.35);
  para(doc, t.after + (f.stickers ? ' ' + t.stickers : ''));
  doc.font('b').fontSize(10.5).text(t.battery + ' ', ML, doc.y, { continued: true }).font('r').text(f.battery ? `${f.battery} V` : DOTS);
  doc.moveDown(0.3);
  doc.font('b').fontSize(10.5).text(t.tests + ' ', ML, doc.y, { continued: true }).font('r').text(v(f.testsOk));
  doc.moveDown(0.35);
  para(doc, t.copies);
  para(doc, t.warranty(v(f.warranty, '……')), { font: 'b' });
  if (f.invoice) para(doc, `${t.invoice} ${f.invoice}`, { align: 'left' });
  let sy = Math.max(doc.y + 46, A4H - 150);
  if (sy > A4H - 90) { doc.addPage(); header(doc, f.execName); sy = 120; }
  signBlock(doc, sy, t, f, sign);
  footer(doc, t);
  return toBuf(doc);
}

// ---------- протокол за тариране (един резервоар) ----------
function calibPdf({ f, plate, c, sign, lang }) {
  const t = T[lang];
  const doc = newDoc(`${t.t2} ${plate} ${t.tankN(c.tank)}`, f.execName);
  const time = c.created ? new Date(c.created).toLocaleTimeString('bg-BG', { timeZone: 'Europe/Sofia', hour: '2-digit', minute: '2-digit' }) : '';
  const top = () => {
    header(doc, f.execName);
    doc.font('b').fontSize(15).text(t.t2, ML, 52, { width: W, align: 'center' });
    doc.moveDown(0.6);
    para(doc, t.today2(v(dmy(c.date || f.date)), v(time, '………')), { align: 'left', gap: 0.15 });
    doc.font('b').fontSize(10.5).text(t.machine + ' ', ML, doc.y, { continued: true }).font('r').text([f.make, plate, t.tankN(c.tank)].filter(Boolean).join(' · '));
    doc.moveDown(0.15);
    doc.font('b').text(t.firm + ' ', ML, doc.y, { continued: true }).font('r').text(v(f.client));
    doc.moveDown(0.15);
    const extra = [c.len ? `${t.len} ${num(c.len, lang)} mm` : '', c.step ? `${t.step} ${num(c.step, lang)} L` : ''].filter(Boolean).join('; ');
    doc.font('b').text(t.probe + ' ', ML, doc.y, { continued: true }).font('r').text(v(c.serial) + (extra ? `; ${extra}` : ''));
    doc.moveDown(0.6);
  };
  top();
  const pts = c.p || [], rh = 19, cw = [W * 0.18, W * 0.32, W * 0.18, W * 0.32];
  const FOOT = 150; // място за сметката и подписа
  let i = 0;
  do {
    let y = doc.y;
    let xx = ML;
    [t.litres, t.volt, t.litres, t.volt].forEach((s, k) => { cell(doc, xx, y, cw[k], rh + 4, s, { bold: true, align: 'center', lw: 1.6, fill: '#eef1f8' }); xx += cw[k]; });
    y += rh + 4;
    const left = pts.length - i;
    const fitRows = Math.floor((A4H - 40 - y - FOOT) / rh);
    const maxRows = Math.max(1, Math.floor((A4H - 40 - y) / rh));
    let rows = Math.ceil(left / 2);
    if (rows > fitRows) rows = Math.min(maxRows, rows); // няма място за долната част – продължава на нова страница
    rows = Math.max(rows, i === 0 ? Math.min(fitRows, 12) : 1, 1); // празни редове само на първата страница, като на хартия
    const chunk = pts.slice(i, i + rows * 2);
    for (let r = 0; r < rows; r++) {
      const a = chunk[r], b = chunk[r + rows];
      const vals = [a ? num(a.l, lang) : '', a ? num(a.mv, lang) : '', b ? num(b.l, lang) : '', b ? num(b.mv, lang) : ''];
      xx = ML; vals.forEach((s, k) => { cell(doc, xx, y, cw[k], rh, s, { align: 'center' }); xx += cw[k]; }); y += rh;
    }
    i += rows * 2;
    doc.y = y + 10;
    if (i < pts.length || doc.y > A4H - 40 - FOOT + 10) { doc.addPage(); top(); }
  } while (i < pts.length);
  // сметка за наличното гориво
  const maxL = pts.length ? pts[pts.length - 1].l : null;
  const avail = c.vol != null && maxL != null ? Math.max(0, c.vol - maxL) : null;
  para(doc, t.calcH, { align: 'left', gap: 0.2 });
  const y0 = doc.y;
  const line = `${t.vol}: ${c.vol != null ? num(c.vol, lang) + ' L' : '……'}  −  ${t.poured}: ${maxL != null ? num(maxL, lang) + ' L' : '……'}  =  ${t.avail}: ${avail != null ? num(avail, lang) + ' L' : '……'}`;
  doc.font('r').fontSize(10);
  const lh = doc.heightOfString(line, { width: W - 12 });
  doc.text(line, ML + 6, y0 + 6, { width: W - 12 });
  doc.lineWidth(0.8).rect(ML, y0, W, lh + 12).stroke();
  doc.y = y0 + lh + 28;
  doc.font('b').fontSize(10.5).text(t.did, ML, doc.y);
  const sy = doc.y + 34, name = c.tech || f.predName;
  if (sign.predal && (!c.tech || !f.predName || pkey(c.tech) === pkey(f.predName))) { try { doc.image(sign.predal, ML, sy - 40, { fit: [200, 42], valign: 'bottom' }); } catch { /* */ } }
  doc.moveTo(ML, sy).lineTo(ML + 240, sy).lineWidth(0.6).stroke();
  doc.font('r').fontSize(10).text(`/ ${v(name, '                              ')} /`, ML, sy + 6, { width: 240, align: 'center' });
  footer(doc, t);
  return toBuf(doc);
}

// Всичко за един номер: протокол за монтаж + по един за тариране на всеки избран резервоар.
export async function buildZip({ calibs, form, sign = {}, lang = 'bg', now = new Date() }) {
  lang = lang === 'en' ? 'en' : 'bg';
  const t = T[lang];
  const f = sanitizeProto(form);
  const list = [...calibs].map(c => ({ ...c, p: [...(c.p || [])].sort((a, b) => a.l - b.l) })).sort((a, b) => a.tank - b.tank || String(a.date).localeCompare(String(b.date)));
  const plate = (list[0] && list[0].plate) || '';
  const today = new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Sofia' }));
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  if (!f.date) f.date = iso;
  if (!f.probeNo) f.probeNo = [...new Set(list.map(c => c.serial).filter(Boolean))].join(', ');
  const zip = new JSZip();
  const sp = safe(plate);
  zip.file(`01_${t.file1}_${sp}.pdf`, await installPdf({ f, plate, calibs: list, sign, lang }));
  let n = 2;
  const seen = {};
  for (const c of list) {
    seen[c.tank] = (seen[c.tank] || 0) + 1;
    const suffix = seen[c.tank] > 1 ? `_${seen[c.tank]}` : '';
    zip.file(`${String(n++).padStart(2, '0')}_${t.file2}_${sp}_${t.rez}${c.tank}${suffix}.pdf`, await calibPdf({ f, plate, c, sign, lang }));
  }
  const buf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  return { name: `${t.company}_${iso}_${sp}.zip`, buf, form: f };
}
