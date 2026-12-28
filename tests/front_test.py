"""Проверка на логиката на index.html без браузър.
Взима скрипта от страницата, слага празни заместители на браузъра и пуска проверки
(износ в CSV -> внасяне -> сравнение, кирилица/латиница в номера, предупреждения и др.).
Ползва node (C:\Program Files\nodejs).
Употреба:  python -I tests\\front_test.py
"""
import io
import os
import re
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = os.path.join(HERE, "..", "public", "index.html")
import shutil
CODE = shutil.which("node") or r"C:\Program Files\nodejs\node.exe"

STUB = r"""
const mkEl=()=>({value:'',textContent:'',className:'',innerHTML:'',hidden:false,disabled:false,dataset:{},style:{},classList:{toggle(){},add(){},remove(){},contains(){return false}},querySelectorAll:()=>[],setAttribute(){},focus(){},blur(){},select(){},scrollIntoView(){},addEventListener(){},closest(){return null},tBodies:[{innerHTML:''}],clientWidth:600});
const els={};
globalThis.document={body:mkEl(),activeElement:null,getElementById:id=>els[id]||(els[id]=mkEl()),querySelectorAll:()=>[],addEventListener(){},createElement:()=>mkEl()};
globalThis.localStorage={getItem:()=>null,setItem(){}};
globalThis.innerWidth=1200;globalThis.scrollTo=()=>{};globalThis.addEventListener=()=>{};
globalThis.ResizeObserver=class{observe(){}};globalThis.window=globalThis;
globalThis.claude={use:()=>Promise.resolve(null)};
"""

TESTS = r"""
let fails=0;const eq=(a,b,m)=>{const A=JSON.stringify(a),B2=JSON.stringify(b);if(A!==B2){fails++;console.log('FAIL',m,'\n got',A,'\n exp',B2)}else console.log('ok',m)};
S.mode='local';
const a=newC({plate:'СВ 1234 АВ',tank:1,step:20,vol:410,serial:'LLS-555',len:700,tech:'Иван',date:'2026-12-20',notes:'бележка; с "кавички"',p:[{l:0,mv:12},{l:20,mv:55.5},{l:40,mv:101}]});delete a.fresh;S.all.set(a.id,a);
const b=newC({plate:'CB1234AB',tank:2,step:25,date:'2026-12-20',p:[{l:0,mv:10},{l:25,mv:60}]});delete b.fresh;S.all.set(b.id,b);
const c3=newC({plate:'PB0001XX',tank:1,date:'2026-12-19',p:[]});delete c3.fresh;S.all.set(c3.id,c3);
const rows=parseCSV(csvAll());
eq(rows[0].length,12,'колони в заглавието на архива');
const back=archiveFrom(rows);
eq(back.length,3,'три калибровки обратно');
const A=back.find(x=>x.tank===1&&pkey(x.plate)===pkey('СВ1234АВ'));
eq(A&&A.p,[{l:0,mv:12},{l:20,mv:55.5},{l:40,mv:101}],'точките с десетична запетая');
eq(A&&[A.serial,A.len,A.vol,A.step,A.tech,A.date,A.notes,A.done],['LLS-555',700,410,20,'Иван','2026-12-20','бележка; с "кавички"',false],'данните на калибровката');
eq(new Set([...S.all.values()].map(sig)).has(sig(A)),true,'дубликат се разпознава');
eq(pkey('св 1234 ав'),pkey('CB1234AB'),'номер с кирилица = с латиница');
eq(pointsFrom(parseCSV(csvOne(a))),a.p,'CSV на една калибровка -> точки');
eq(pointsFrom(parseCSV('Литри\tmV\n0\t1\n20\t2,5\n')),[{l:0,mv:1},{l:20,mv:2.5}],'поставено от Excel (табулации)');
eq(flags([{l:0,mv:10},{l:20,mv:30},{l:40,mv:25}]),['','','bad'],'mV, които не растат, се отбелязват');
eq(nextL({p:[{l:0,mv:1},{l:400,mv:9}],step:20,vol:410}),410,'последната непълна стъпка до обема');
eq(isoDate('05.01.2026'),'2026-01-05','дата от CSV');
a.done=true;c3.done=true;b.done=false;
eq(archList('','date').map(x=>x.id),[a.id,c3.id],'архивът показва само завършените, най-новите първо');
eq(archList('cb 1234','date').map(x=>x.id),[a.id],'търсене в архива с латиница намира номер с кирилица');
eq(archList('иван','date').map(x=>x.id),[a.id],'търсене в архива по техник');
eq(archList('','plate').map(x=>pkey(x.plate)),['CB1234AB','PB0001XX'],'подреждане по рег. номер');
// --- целият път през бутоните
S.mode='local';
startNew({plate:'СВ1111АА'});
const k=cur();
$('lv').value='0';$('mv').value='100';savePoint();
$('mv').value='150';savePoint();
eq(k.p,[{l:0,mv:100},{l:20,mv:150}],'две точки през полетата, литрите се предлагат сами');
eq($('lv').value,'40','следващата стъпка е 40 L');
finish();
eq([k.done,S.open,k.doneAt===today()],[true,null,true],'„Маркирай като завършена“ затваря калибровката');
eq(archList('','date').some(x=>x.id===k.id),true,'завършената е в архива');
eq($('atb').tBodies[0].innerHTML.includes('СВ1111АА')&&$('atb').tBodies[0].innerHTML.includes('Отвори'),true,'редът с бутон „Отвори“ е в списъка');
eq($('list').innerHTML.includes('СВ1111АА'),false,'завършената не стои в „В процес“');
openC(k.id);
eq(S.open,k.id,'отваря се от архива');
$('mv').value='999';savePoint();
eq(k.p.length,2,'завършената не се променя по невнимание');
reopen();
eq(k.done,false,'„Отвори за промени“ я връща за поправка');
$('lv').value='40';$('mv').value='200';savePoint();
eq(k.p.length,3,'след отваряне може да се добави точка');
const e2=newC({plate:'',p:[]});S.all.set(e2.id,e2);openC(e2.id);finish();
eq(e2.done,false,'без рег. номер не се завършва');
console.log(fails?('НЕУСПЕШНИ: '+fails):'ВСИЧКО Е НАРЕД');
process.exitCode=fails?1:0;
"""


def main():
    html = io.open(PAGE, encoding="utf-8").read()
    m = re.search(r"\n<script>\n(.*?)\n</script>", html, re.S)
    if not m:
        sys.exit("Не намерих основния <script> в index.html")
    js = m.group(1).rstrip()
    if not js.endswith("}"):
        sys.exit("Скриптът не завършва с }")
    src = STUB + js[:-1] + TESTS + "\n}\n"
    fd, path = tempfile.mkstemp(suffix=".js")
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(src)
    env = dict(os.environ, ELECTRON_RUN_AS_NODE="1")
    r = subprocess.run([CODE, path], env=env, capture_output=True)
    os.remove(path)
    out = (r.stdout + r.stderr).decode("utf-8", "replace")
    report = os.path.join(HERE, "rezultat.txt")
    with io.open(report, "w", encoding="utf-8") as f:
        f.write(out)
    print(out)
    print("Резултатът е записан и в", report)
    sys.exit(r.returncode)


if __name__ == "__main__":
    main()
