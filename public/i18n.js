/* Превод БГ → EN. Страницата е написана на български; при избран английски
   този скрипт превежда всеки текст, който се появи на екрана (и съобщенията от сървъра).
   Изборът се пази в браузъра (localStorage 'sondi.lang'). */
(function(){
const LS='sondi.lang';
const D={
'Калибровка на сонди':'Fuel probe calibration',
'Капацитивни сонди за гориво: литри в резервоара срещу сигнала на сондата в mV.':'Capacitive fuel probes: litres in the tank versus the probe signal in mV.',
'Свързване с архива…':'Connecting to the archive…',
'Потребители':'Users',
'Изход':'Log out',
'Нова калибровка':'New calibration',
'В процес':'In progress',
'Зарежда се…':'Loading…',
'Изтегли целия архив (CSV)':'Download the whole archive (CSV)',
'Внеси от CSV':'Import from CSV',
'Файл от „Изтегли целия архив“ или таблица Литри;mV.':'A file from “Download the whole archive” or a Litres;mV table.',
'Тарировка без хартия':'Calibration without paper',
'Въведи рег. номер, избери резервоар и стъпка — 20 L или друга.':'Enter the plate number, choose the tank and the step — 20 L or another.',
'На всяка стъпка налей горивото и въведи от сондата стойността в mV.':'At each step pour in the fuel and enter the probe value in mV.',
'Таблицата и кривата остават в архива под номера на автомобила.':'The table and the curve stay in the archive under the vehicle plate number.',
'Започни калибровка':'Start calibration',
'Резервоар със сонда':'Tank with probe',
'сонда':'probe',
'Архив на калибровките':'Calibration archive',
'Търси рег. номер, сонда, техник':'Search plate, probe, technician',
'Търсене в архива':'Search the archive',
'Подреждане':'Sort',
'Най-новите първо':'Newest first',
'По рег. номер':'By plate number',
'Рег. номер':'Plate no.',
'Резервоар':'Tank',
'Дата':'Date',
'Техник':'Technician',
'Сонда':'Probe',
'Точки':'Points',
'Литри':'Litres',
'Отвори':'Open',
'Калибровка':'Calibration',
'← Към архива':'← Back to archive',
'Завършена':'Completed',
'— в архива е, само за преглед.':'— in the archive, view only.',
'Отвори за промени':'Open for changes',
'Стъпка, литри':'Step, litres',
'Първи':'First','Втори':'Second','Трети':'Third','Четвърти':'Fourth',
'Друга стъпка в литри':'Other step in litres',
'Обем на резервоара, L':'Tank volume, L',
'напр. 400':'e.g. 400',
'Сериен № на сондата':'Probe serial no.',
'Дължина на сондата, mm':'Probe length, mm',
'Бележки':'Notes',
'напр. сондата е скъсена, резервоарът е D-образен':'e.g. the probe is shortened, the tank is D-shaped',
'Ниво в резервоара':'Tank level',
'Литри в резервоара':'Litres in the tank',
'Сонда, mV':'Probe, mV',
'Запиши точката':'Save point',
'Enter в полето mV записва и минава на следващата стъпка.':'Enter in the mV field saves the point and moves to the next step.',
'Таблица литри — mV':'Litres — mV table',
'Отмени':'Undo',
'Изтрий':'Delete',
'Крива на сондата':'Probe curve',
'Графика литри срещу mV':'Chart of litres versus mV',
'Копирай таблицата':'Copy table',
'Изтегли CSV':'Download CSV',
'Внеси точки от CSV':'Import points from CSV',
'Маркирай като завършена':'Mark as completed',
'Изтрий калибровката':'Delete calibration',
'FUEL CALIBRATION - Transpress. Влез с името и паролата си.':'FUEL CALIBRATION - Transpress. Sign in with your username and password.',
'Потребител':'Username',
'Парола':'Password',
'Влез':'Sign in',
'Име':'Name','Роля':'Role','Състояние':'Status','Действия':'Actions',
'Нов потребител':'New user',
'напр. petar':'e.g. peter',
'Парола (поне 8 знака)':'Password (at least 8 characters)',
'Администратор':'Administrator',
'Добави':'Add',
'Затвори':'Close',
'Записано в този браузър':'Saved in this browser',
'Браузърът не позволи запис':'The browser did not allow saving',
'Чака връзка с архива…':'Waiting for the archive connection…',
'Записва…':'Saving…',
'Записано в архива':'Saved to the archive',
'Влез отново — промяната чака':'Sign in again — the change is waiting',
'Само за четене':'Read only',
'Нямаш право да записваш в архива.':'You are not allowed to save to the archive.',
'Архивът е пълен':'The archive is full',
'Архивът е пълен.':'The archive is full.',
'Архивът е пълен — изтрий стари калибровки, за да записваш нови.':'The archive is full — delete old calibrations to save new ones.',
'Грешка при запис — опитай пак':'Save error — try again',
'Само в този браузър — онлайн архивът не е достъпен':'Only in this browser — the online archive is not available',
'Зарежда архива…':'Loading the archive…',
'Архивът не отговаря още — може да не е актуален':'The archive is not responding yet — it may not be up to date',
'Архив: онлайн':'Archive: online',
'Тази калибровка е изтрита от друго устройство.':'This calibration was deleted from another device.',
'Връзката с архива е прекъсната':'The connection to the archive was lost',
'Архивът не може да се зареди':'The archive cannot be loaded',
'Още няма завършени калибровки.':'No completed calibrations yet.',
'Без номер':'No plate',
'Нищо не отговаря на търсенето.':'Nothing matches the search.',
'Когато натиснеш „Маркирай като завършена“, калибровката идва тук и може да се отвори по всяко време.':'When you press “Mark as completed”, the calibration comes here and can be opened at any time.',
'в процес':'in progress',
'Няма започнати калибровки.':'No calibrations in progress.',
'Всичко е завършено.':'Everything is completed.',
'не расте спрямо предишната точка':'does not rise compared to the previous point',
'необичаен скок — провери':'unusual jump — check',
'Още няма точки. Започни от празен резервоар — 0 L.':'No points yet. Start from an empty tank — 0 L.',
'Няма данни.':'No data.',
'Кривата се появява след втората точка':'The curve appears after the second point',
'литри':'litres',
'обемът не е въведен':'volume not entered',
'Последната промяна е отменена.':'The last change was undone.',
'Калибровката е завършена. Натисни „Отвори за промени“.':'The calibration is completed. Press “Open for changes”.',
'Въведи колко литра има в резервоара.':'Enter how many litres are in the tank.',
'Въведи стойността на сондата в mV.':'Enter the probe value in mV.',
'Невалидно число — върнах старата стойност.':'Invalid number — the old value was restored.',
'Натисни пак за окончателно изтриване':'Press again to delete permanently',
'Нямаш право да триеш от архива.':'You are not allowed to delete from the archive.',
'Изтриването не успя — опитай пак.':'Deleting failed — try again.',
'Калибровката е изтрита':'The calibration was deleted',
'Изтеглянето не е достъпно тук. Ползвай „Копирай таблицата“.':'Downloading is not available here. Use “Copy table”.',
'Изчакай малко и опитай пак.':'Wait a moment and try again.',
'Това приложение не може да запазва файлове — отвори страницата в браузър.':'This app cannot save files — open the page in a browser.',
'Изтеглянето не успя.':'The download failed.',
'Няма точки за копиране.':'No points to copy.',
'Таблицата е копирана — постави я в Excel или в системата за мониторинг.':'The table was copied — paste it into Excel or the monitoring system.',
'Таблицата е копирана.':'The table was copied.',
'Браузърът не позволи копиране.':'The browser did not allow copying.',
'Файлът не може да се прочете.':'The file cannot be read.',
'Това е файл с целия архив — внеси го с бутона „Внеси от CSV“ в архива.':'This is a whole-archive file — import it with the “Import from CSV” button in the archive.',
'Във файла няма редове с литри и mV.':'The file has no rows with litres and mV.',
'Изчакай архивът да се зареди и опитай пак.':'Wait for the archive to load and try again.',
'Файлът е празен.':'The file is empty.',
'Във файла няма калибровки.':'The file has no calibrations.',
'Записът спря заради грешка — опитай пак, внесените няма да се дублират.':'Saving stopped because of an error — try again, imported ones will not be duplicated.',
'Въведи регистрационния номер, преди да завършиш.':'Enter the plate number before completing.',
'Запиши поне две точки, преди да завършиш.':'Save at least two points before completing.',
'Калибровката е отворена за промени. Когато си готов, натисни пак „Маркирай като завършена“.':'The calibration is open for changes. When ready, press “Mark as completed” again.',
'Няма точки за изтегляне.':'No points to download.',
'Няма връзка със сървъра.':'No connection to the server.',
'Няма връзка със сървъра':'No connection to the server',
'Влез отново.':'Sign in again.',
'Твърде голям запис.':'Record too large.',
'Грешка на сървъра.':'Server error.',
'Свързване…':'Connecting…',
'Влизане…':'Signing in…',
'Входът не успя.':'Sign-in failed.',
'Не мога да заредя потребителите.':'Cannot load the users.',
'активен':'active','спрян':'disabled',
'нова парола':'new password',
'Смени паролата':'Change password',
'Спри':'Disable','Пусни':'Enable',
'Не успя.':'Failed.',
'Паролата е сменена.':'The password was changed.',
'Потребителят е пуснат.':'The user was enabled.',
'Потребителят е спрян и не може да влиза.':'The user was disabled and cannot sign in.',
'Генерирай протокол':'Generate protocol',
'Протокол':'Protocol',
'Протокол за монтаж и по един протокол за тариране за всеки избран резервоар. Изтеглят се заедно в един архив (ZIP).':'An installation protocol and one calibration protocol for each selected tank. They are downloaded together in one archive (ZIP).',
'Генерирай и изтегли':'Generate and download',
'Резервоари':'Tanks',
'Монтирано оборудване':'Installed equipment',
'Сонда за гориво':'Fuel probe','GPS устройство':'GPS device','Разходомер':'Flow meter',
'Страни':'Parties',
'Възложител (фирма / клиент)':'Client (company / customer)',
'Град / село':'Town / village','Адрес':'Address','Представлявано от':'Represented by',
'Изпълнител':'Contractor','ЕИК на изпълнителя':'Contractor company ID',
'Данни за автомобила':'Vehicle details','Марка, модел':'Make, model','Тип двигател':'Engine type','Конски сили':'Horsepower',
'Обем на двигателя':'Engine capacity','Година на производство':'Year of manufacture','Километраж':'Mileage',
'Данни за оборудването':'Equipment details','Модел GPS':'GPS model','Номер (ID)':'Number (ID)','Номер на SIM карта':'SIM card number',
'Разходомер №':'Flow meter no.','Сонда №':'Probe no.',
'Мин. напрежение на акумулатора при запален ДВГ, V':'Min. battery voltage with the engine running, V',
'След тестовете машината работи изрядно':'After the tests the vehicle works properly',
'Гаранция, месеца':'Warranty, months','Фактура №':'Invoice no.',
'Системата работи изправно':'The system works properly','Поставени са сервизни стикери':'Service stickers applied',
'Възложител':'Client','Изпълнител (булстат BG175188574)':'Contractor (company ID BG175188574)','Дата и час (от устройството)':'Date and time (from the device)','Данни за сондата':'Probe details',
'Подпиши в полето с пръст или мишка. Ако остане празно, в документа има линия за подпис на хартия.':'Sign in the box with a finger or the mouse. If left empty, the document has a line for signing on paper.',
'Подписи':'Signatures','Приел (име)':'Received by (name)','Предал (име)':'Handed over by (name)',
'Подпис на екрана (иначе остават линии за подпис на хартия)':'Sign on screen (otherwise lines are left for signing on paper)',
'Подпис – Приел':'Signature – received by','Подпис – Предал':'Signature – handed over by',
'Изчисти':'Clear','завършена':'completed',
'Избери поне един резервоар.':'Choose at least one tank.',
'Избери поне един резервоар с калибровка.':'Choose at least one tank with a calibration.',
'Генериране…':'Generating…',
'Протоколът не може да се генерира.':'The protocol could not be generated.',
'Първо въведи рег. номер.':'Enter the plate number first.',
'Няма записани точки за този номер.':'There are no saved points for this plate.',
'Език':'Language',
/* съобщения от сървъра */
'Грешно име или парола.':'Wrong username or password.',
'Твърде много опити. Опитай след 15 минути.':'Too many attempts. Try again in 15 minutes.',
'Само администратор.':'Administrators only.',
'Завършена калибровка се трие само от администратор.':'A completed calibration can be deleted only by an administrator.',
'Потребителското име: 2–40 знака, малки латински букви, цифри, точка, тире.':'Username: 2–40 characters, lowercase Latin letters, digits, dot, dash.',
'Паролата трябва да е поне 8 знака.':'The password must be at least 8 characters.',
'Има такъв потребител.':'This user already exists.',
'Няма такъв потребител.':'No such user.',
'Не можеш да спреш или понижиш себе си.':'You cannot disable or demote yourself.'
};
const pl=(n,a,b)=>Number(n)===1?a:b;
const ORD={'първи':'first','втори':'second','трети':'third','четвърти':'fourth'};
const R=[
[/^Резервоар (\d+)$/,m=>'Tank '+m[1]],
[/^\+ Резервоар (\d+)$/,m=>'+ Tank '+m[1]],
[/^(\d+) (?:завършена калибровка|завършени калибровки) · (\d+) (?:автомобил|автомобила)$/,m=>`${m[1]} ${pl(m[1],'completed calibration','completed calibrations')} · ${m[2]} ${pl(m[2],'vehicle','vehicles')}`],
[/^(\d+) (?:точка|точки)(.*)$/,m=>`${m[1]} ${pl(m[1],'point','points')}`+m[2].replace(' · средно ',' · average ').replace(/ · (\d+) за проверка$/,' · $1 to check')],
[/^(\d+) (?:започната|започнати), още не са завършени$/,m=>`${m[1]} in progress, not completed yet`],
[/^Литри, ред (\d+)$/,m=>'Litres, row '+m[1]],
[/^mV, ред (\d+)$/,m=>'mV, row '+m[1]],
[/^Изтрий ред (\d+)$/,m=>'Delete row '+m[1]],
[/^обем (.+) L$/,m=>`volume ${m[1]} L`],
[/^(.+) mV не е повече от предишната точка \((.+) mV при (.+) L\) — провери сондата или стойността\.$/,m=>`${m[1]} mV is not more than the previous point (${m[2]} mV at ${m[3]} L) — check the probe or the value.`],
[/^Записано: (.+) L = (.+) mV\. Достигнат е обемът на резервоара — ако е пълен, маркирай калибровката като завършена\.$/,m=>`Saved: ${m[1]} L = ${m[2]} mV. The tank volume is reached — if the tank is full, mark the calibration as completed.`],
[/^(Презаписано|Записано): (.+) L = (.+) mV\. Следва (.+) L\.$/,m=>`${m[1]==='Записано'?'Saved':'Overwritten'}: ${m[2]} L = ${m[3]} mV. Next: ${m[4]} L.`],
[/^(.+) — провери$/,m=>m[1]+' — check'],
[/^Вече има точка при (.+) L\.$/,m=>`There is already a point at ${m[1]} L.`],
[/^Изтрита точка (.+) L\. Може да я върнеш с „Отмени“\.$/,m=>`Deleted point ${m[1]} L. You can restore it with “Undo”.`],
[/^Файлът е изтеглен: (.+)$/,m=>'File downloaded: '+m[1]],
[/^Внесени (\d+) точки от (.+)\. Може да ги върнеш с „Отмени“\.$/,m=>`Imported ${m[1]} points from ${m[2]}. You can revert this with “Undo”.`],
[/^Всички (\d+) калибровки от файла вече са в архива\.$/,m=>`All ${m[1]} calibrations from the file are already in the archive.`],
[/^Внасяне… (\d+) от (\d+)$/,m=>`Importing… ${m[1]} of ${m[2]}`],
[/^Внесени (\d+) (?:калибровка|калибровки)(?:, пропуснати (\d+) \(вече ги има\))?\.(.*)$/,m=>`Imported ${m[1]} ${pl(m[1],'calibration','calibrations')}${m[2]?`, skipped ${m[2]} (already there)`:''}.${m[3]?' '+(en(m[3].trim())||m[3].trim()):''}`],
[/^За (.+) вече има калибровка на (\S+) резервоар от (.+) — тази ще се пази отделно\.$/,m=>`${m[1]} already has a calibration of the ${ORD[m[2]]||m[2]} tank from ${m[3]==='по-рано'?'earlier':m[3]} — this one will be kept separately.`],
[/^(.+) · резервоар (\d+) е запазена в архива\.$/,m=>`${m[1]} · tank ${m[2]} is saved in the archive.`],
[/^Добавен: (.+)\. Дай му името и паролата\.$/,m=>`Added: ${m[1]}. Give them the username and password.`],
[/^Нова парола за (.+)$/,m=>'New password for '+m[1]],
[/^Изтеглен: (.+)$/,m=>'Downloaded: '+m[1]]
];
function en(s){
  if(Object.prototype.hasOwnProperty.call(D,s))return D[s];
  for(const[r,f]of R){const m=s.match(r);if(m)return f(m)}
  return null;
}
const CYR=/[А-Яа-яЁё]/;
const SKIP=/^(SCRIPT|STYLE|TEXTAREA)$/;
const ATTRS=['placeholder','aria-label','title'];
const tn=new WeakMap(),ta=new WeakMap();
let lang='bg';
try{lang=localStorage.getItem(LS)==='en'?'en':'bg'}catch(e){}

function tNode(n){
  const s=n.data,k=s.trim();
  if(!k||!CYR.test(k))return;
  const p=n.parentNode;if(p&&SKIP.test(p.nodeName))return;
  const e=en(k);if(e==null)return;
  const v=s.replace(k,()=>e);
  tn.set(n,{bg:s,en:v});n.data=v;
}
function tAttr(el,a){
  const s=el.getAttribute(a);if(!s||!CYR.test(s))return;
  const e=en(s.trim());if(e==null)return;
  let m=ta.get(el);if(!m){m={};ta.set(el,m)}
  m[a]={bg:s,en:e};el.setAttribute(a,e);
}
function walk(root){
  if(root.nodeType===3){tNode(root);return}
  if(root.nodeType!==1&&root.nodeType!==9&&root.nodeType!==11)return;
  if(root.nodeType===1){if(SKIP.test(root.nodeName))return;for(const a of ATTRS)if(root.hasAttribute(a))tAttr(root,a)}
  const w=document.createTreeWalker(root,5);let n;
  while(n=w.nextNode()){
    if(n.nodeType===3)tNode(n);
    else for(const a of ATTRS)if(n.hasAttribute(a))tAttr(n,a);
  }
}
function back(root){
  const w=document.createTreeWalker(root,5);let n=root;
  do{
    if(n.nodeType===3){const r=tn.get(n);if(r&&n.data===r.en)n.data=r.bg}
    else if(n.nodeType===1){const m=ta.get(n);if(m)for(const a in m)if(n.getAttribute(a)===m[a].en)n.setAttribute(a,m[a].bg)}
  }while(n=w.nextNode());
}
function relabel(){
  for(const c of document.querySelectorAll('.stack td[data-l]')){
    if(c.classList.contains('none'))continue;
    let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;
    const h=c.closest('table').rows[0].cells[i];c.dataset.l=h?h.textContent:'';
  }
}
function paintBtns(){
  for(const b of document.querySelectorAll('[data-lang-btn]')){
    b.textContent=lang==='en'?'БГ':'EN';
    b.setAttribute('aria-label',lang==='en'?'Превключи на български':'Switch to English');
  }
}
const obs=new MutationObserver(recs=>{
  if(lang==='en')for(const r of recs){
    if(r.type==='childList')r.addedNodes.forEach(walk);
    else if(r.type==='characterData')tNode(r.target);
    else if(r.type==='attributes'&&r.target.nodeType===1)tAttr(r.target,r.attributeName);
  }
  obs.takeRecords();
});
function setLang(l){
  lang=l==='en'?'en':'bg';
  try{localStorage.setItem(LS,lang)}catch(e){}
  document.documentElement.lang=lang;
  if(lang==='en')walk(document.body);else back(document.body);
  paintBtns();relabel();
  obs.takeRecords();
  dispatchEvent(new CustomEvent('fp:lang',{detail:lang}));
}
window.fpLang=()=>lang;
window.fpT=s=>lang==='en'?(en(s)||s):s;
function boot(){
  obs.observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:ATTRS});
  document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-lang-btn]');if(b){e.preventDefault();setLang(lang==='en'?'bg':'en')}});
  setLang(lang);
  document.addEventListener('DOMContentLoaded',()=>{paintBtns();relabel()});
}
if(document.body)boot();else document.addEventListener('DOMContentLoaded',boot);
})();
