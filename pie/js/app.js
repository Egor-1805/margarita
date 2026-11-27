/* Pie — дневник калорий и БЖУ. Vanilla JS, данные в localStorage устройства. */
(() => {
'use strict';

// ───────────────────────── константы
const KEY = 'laguna.v1';
const KEEP_DAYS = 365;
const APP = 'Pie';
const CATS = {
  meat:['beef','#ff9b8a','#d9534f'], fish:['fish','#8fd0ff','#3b7fc4'], egg:['egg','#ffe39a','#e0a23b'], dairy:['milk','#c3d6f7','#7189c2'],
  grain:['wheat','#f6d48f','#c38a42'], bread:['croissant','#f5c98a','#c47f3e'], bake:['croissant','#ffc78f','#d27a3c'], veg:['carrot','#9fe8a8','#3f9f5c'],
  fruit:['apple','#ffa0a8','#d94f68'], berry:['cherry','#ff8fc0','#c23f7c'], dried:['grape','#cfa8ff','#8456d6'], nut:['nut','#e6bd94','#a26c43'],
  oil:['droplet','#f7e29a','#c49f35'], sauce:['droplets','#ffaa7a','#d6603a'], soup:['soup','#ffc07a','#dd7a36'], salad:['salad','#a6eaae','#3f9f60'],
  asian:['utensils-crossed','#ff9a9a','#c4486a'], dish:['cooking-pot','#ffb58f','#cc6646'], fast:['pizza','#ffc874','#dd8526'], sweet:['cake-slice','#ffb0d6','#d0558f'],
  snack:['popcorn','#ffdc7a','#d49c32'], drink:['cup-soda','#86e8e3','#2a98a2'], alcohol:['wine','#dc96bb','#8b3a68'], sport:['dumbbell','#a8baff','#5065d6'],
  sausage:['ham','#ffa3a3','#bf5555'], legume:['bean','#cde69a','#7aa23a'], mushroom:['leaf','#dcc8aa','#94775a'], custom:['star','#a6f5e6','#1d8a80'],
  off:['barcode','#c2cfdf','#66799a'], quick:['zap','#ffe08a','#e09a2a'], none:['utensils','#b8ece4','#4aa79a'],
};
const NAMEICON = [
  [/кофе|капучин|латте|раф|эспрессо|американо|флэт|мокк|какао|горячий шоколад|матча/, 'coffee', 'drink'],
  [/^пиво|сидр/, 'beer', 'alcohol'], [/вино|шампан|игрист/, 'wine', 'alcohol'],
  [/морожен|пломбир|эскимо|джелато|сорбет/, 'ice-cream-cone', 'sweet'], [/печень(?!.*(говяж|кури|жарен))|орео|крекер|кукис/, 'cookie', 'sweet'],
  [/конфет|шоколад(?!ный круассан)|мармелад|карамел|ирис|леденц|сникерс|марс|твикс|баунти|киндер|китка|рафаэлло|ферреро|зефир|пастил|халва|лукум/, 'candy', 'sweet'],
  [/банан/, 'banana', 'fruit'], [/апельсин|мандарин|лимон|грейпфрут|помело/, 'citrus', 'fruit'], [/виноград/, 'grape', 'fruit'],
  [/яйц|омлет|яичн|глазунья|скрэмбл|шакшук|бенедикт/, 'egg', 'egg'], [/сэндвич|бутерброд|бургер|сендвич|тост с/, 'sandwich', 'fast'],
  [/^вода/, 'glass-water', 'drink'], [/курин|куриц|курица|индейк|цыпл|окороч|крыл|голен|наггетс|стрипс/, 'drumstick', 'meat'],
  [/торт|пирожн|эклер|наполеон|медовик|чизкейк|тирамису|брауни|маффин|кекс|капкейк/, 'cake-slice', 'sweet'],
];
function iconFor(n, cat){
  const s = String(n||'').toLowerCase().replace(/ё/g,'е');
  for (const [re, ic, c] of NAMEICON) if (re.test(s)) return [ic, CATS[c][1], CATS[c][2]];
  return CATS[cat] || CATS.none;
}
const tile = (ic, c1, c2, cls='', sz) => `<span class="tile ${cls}" ${c1?`style="--t1:${c1};--t2:${c2}"`:''}>${icon(ic, sz || (cls.includes('lg')?30:cls.includes('sm')?17:21), 2.1)}</span>`;
const ftile = (f, cls='') => { const [ic,a,b] = iconFor(f.n, f.cat); return tile(ic,a,b,cls); };
const itile = (it, cls='') => { const f = BYID[it.fid]; return ftile({n:it.n, cat: it.cat || (f && f.cat) || (it.e==='⚡'?'quick':'none')}, cls); };
const gtile = (ic, cls='') => `<span class="tile glass ${cls}">${icon(ic, cls.includes('sm')?17:20)}</span>`;
const MEALS = [
  {id:'b',name:'Завтрак',i:'sunrise',c:['#ffd59a','#ec8a52']},
  {id:'l',name:'Обед',i:'sun',c:['#ffe48f','#e0a62e']},
  {id:'d',name:'Ужин',i:'moon',c:['#b4c1ff','#5d6bd4']},
  {id:'s',name:'Перекусы',i:'apple',c:['#a6eaae','#3f9f60']},
];
const ACT = [
  {f:1.2,  i:'bed-double', t:'Минимальная', s:'Сидячая работа, почти нет спорта'},
  {f:1.375,i:'footprints', t:'Лёгкая', s:'Тренировки 1–3 раза в неделю или много хожу'},
  {f:1.55, i:'bike', t:'Средняя', s:'Тренировки 3–5 раз в неделю'},
  {f:1.725,i:'dumbbell', t:'Высокая', s:'Тренировки 6–7 раз в неделю'},
  {f:1.9,  i:'flame', t:'Очень высокая', s:'Физическая работа + ежедневный спорт'},
];
const GOALS = [
  {id:'lose', i:'trending-down', t:'Снизить вес', s:'Мягкий дефицит калорий, больше белка'},
  {id:'keep', i:'equal', t:'Держать форму', s:'Питание на поддержание веса'},
  {id:'gain', i:'trending-up', t:'Набрать массу', s:'Небольшой профицит для роста мышц'},
];
const PACE = {lose:{soft:.9,mid:.85,fast:.8}, gain:{soft:1.07,mid:1.1,fast:1.15}};
const WD = ['Вс','Пн','Вт','Ср','Чт','Пт','Сб'];
const MONTHS = ['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'];
const MONTHS_G = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];

// ───────────────────────── хранилище
let S = load();
function blank(){ return {v:1, profile:null, goals:null, days:{}, weights:{}, custom:[], recent:[], freq:{}, favs:[]}; }
function load(){
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v) return Object.assign(blank(), s); } catch(e){}
  return blank();
}
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e){ toast('Не удалось сохранить — память переполнена'); } }
function prune(){
  const lim = dkey(addDays(new Date(), -KEEP_DAYS));
  let ch = false;
  for (const k of Object.keys(S.days)) if (k < lim) { delete S.days[k]; ch = true; }
  for (const k of Object.keys(S.weights)) if (k < dkey(addDays(new Date(), -KEEP_DAYS*2))) { delete S.weights[k]; ch = true; }
  if (ch) save();
}

// ───────────────────────── утилиты
const $ = (s, r=document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const r0 = n => Math.round(n);
const r1 = n => Math.round(n*10)/10;
const fmt1 = n => String(r1(n)).replace('.', ',');
const pad = n => String(n).padStart(2,'0');
function dkey(d){ return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()); }
function parseKey(k){ const [y,m,d] = k.split('-').map(Number); return new Date(y, m-1, d); }
function addDays(d, n){ const x = new Date(d); x.setDate(x.getDate()+n); return x; }
const todayKey = () => dkey(new Date());
function humanDate(k){
  const t = todayKey();
  if (k === t) return 'Сегодня';
  if (k === dkey(addDays(new Date(), -1))) return 'Вчера';
  const d = parseKey(k);
  return d.getDate()+' '+MONTHS_G[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' '+d.getFullYear() : '');
}
function uid(){ return Date.now().toString(36)+Math.random().toString(36).slice(2,7); }
function plural(n, a, b, c){ n = Math.abs(n)%100; const n1 = n%10; if (n>10&&n<20) return c; if (n1>1&&n1<5) return b; if (n1===1) return a; return c; }
let toastT;
function toast(msg, ic='check'){ const t = $('#toast'); t.innerHTML = icon(ic,18,2.6) + `<span>${esc(msg)}</span>`; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(()=>t.classList.remove('show'), 2200); }
function haptic(){ try { navigator.vibrate && navigator.vibrate(8); } catch(e){} }
function defaultMeal(){ const h = new Date().getHours(); return h>=5&&h<11?'b':h<16?'l':h<21?'d':'s'; }

// ───────────────────────── расчёт нормы
function calcGoals(p){
  const bmr = 10*p.weight + 6.25*p.height - 5*p.age + (p.sex==='m' ? 5 : -161);
  const tdee = bmr * ACT[p.activity].f;
  let kcal = tdee * (p.goal==='keep' ? 1 : PACE[p.goal][p.pace||'mid']);
  kcal = Math.max(kcal, p.sex==='m' ? 1500 : 1200);
  kcal = Math.round(kcal/10)*10;
  const hm = p.height/100;
  const refW = Math.min(p.weight, 27*hm*hm);           // при лишнем весе белок считаем от «нормального» веса
  const protK = p.goal==='keep' ? 1.5 : 1.8;
  let prot = refW*protK;
  let fat = Math.max(refW*0.9, kcal*0.25/9);
  let carb = (kcal - prot*4 - fat*9)/4;
  if (carb < 60){ carb = 60; fat = Math.max((kcal - prot*4 - carb*4)/9, 30); }
  return {kcal, p:r0(prot), f:r0(fat), c:r0(carb), water: Math.round(p.weight*30/250)*250, bmr:r0(bmr), tdee:r0(tdee)};
}

// ───────────────────────── поиск по базе
const STOP = new Set(['и','с','со','в','во','на','из','по','к','у','о','а','для','или','от']);
const ENDS = ['ями','ами','ых','их','ого','его','ому','ему','ыми','ими','ией','ия','ие','ий','ая','яя','ое','ее','ой','ей','ый','ые','ую','юю','ов','ев','ах','ях','ам','ям','ом','ем','ок','ек','а','я','ы','и','у','ю','е','о','ь','й'];
const norm = s => String(s).toLowerCase().replace(/ё/g,'е').replace(/[^a-zа-я0-9%]+/g,' ').trim();
function stem(w){
  if (/^\d/.test(w) || w.length < 4) return w;
  for (const e of ENDS) if (w.endsWith(e) && w.length - e.length >= 3) return w.slice(0, -e.length);
  return w;
}
// способ приготовления и уточнения — второстепенны: «жареный минтай» — это прежде всего минтай
const MODS = new Set(['жарен','варен','отварн','запечен','запеченн','тушен','копчен','солен','маринован','свеж','домашн','гриль','пар','пару','печен','сыр','сыро','жар']);
const toks = s => norm(s).split(' ').filter(w => w && !STOP.has(w)).map(stem);
function lev1(a, b){ // расстояние Левенштейна ≤ 1?
  if (Math.abs(a.length-b.length) > 1) return false;
  let i=0, j=0, d=0;
  while (i<a.length && j<b.length){
    if (a[i]===b[j]){ i++; j++; continue; }
    if (++d > 1) return false;
    if (a.length>b.length) i++; else if (b.length>a.length) j++; else { i++; j++; }
  }
  return d + (a.length-i) + (b.length-j) <= 1;
}

let FOODS = [], BYID = {};
function parsePortions(str){
  if (!str) return [];
  return str.split('|').map(x => { const [u,g] = x.split(':'); return {u, g:+g}; }).filter(x => x.u && x.g>0);
}
function mkFood(o){
  const f = Object.assign({}, o);
  f.nt = toks(f.n);
  f.st = [...new Set(toks(f.syn||''))];
  f.ph = [norm(f.n), ...String(f.syn||'').split(',').map(norm).filter(Boolean)];
  f.phs = f.ph.map(p => toks(p).join(' '));
  const rw = str => [...new Set(norm(str).split(' ').filter(w => w && !STOP.has(w)))];
  f.nw = norm(f.n).split(' ').filter(w => w && !STOP.has(w));
  const synRaw = rw(f.syn||''); const synSt = synRaw.map(stem);
  f.st = []; f.sw = [];
  synSt.forEach((w, i) => { f.st.push(w); f.sw.push(synRaw[i]); });
  return f;
}
function buildIndex(){
  FOODS = []; BYID = {};
  (window.FOODS||[]).forEach((a, i) => {
    const f = mkFood({id:'b:'+a[0], n:a[0], syn:a[1], k:a[2], p:a[3], f:a[4], c:a[5], cat:a[6], por:parsePortions(a[7]), rank:i});
    FOODS.push(f); BYID[f.id] = f;
  });
  S.custom.forEach(c => {
    const f = mkFood(Object.assign({rank:-1}, c));
    FOODS.push(f); BYID[f.id] = f;
  });
}
function search(q, limit=30, unit=null){
  // «кофе с молоком без сахара»: если такой фразы целиком нет — ищем без уточнения «без …»
  if (/(^|\s)без\s+[а-яa-z]/i.test(q)){
    const full = searchCore(q, limit, unit);
    if (full[0] && full[0].s >= 40) return full;
    const short = q.replace(/(^|\s)без\s+[а-яёa-z]+/gi, ' ').replace(/\s+/g, ' ').trim();
    const r = short ? searchCore(short, limit, unit) : [];
    return r.length ? r : full;
  }
  return searchCore(q, limit, unit);
}
function searchCore(q, limit=30, unit=null){
  const qn = norm(q); if (!qn) return [];
  const qr = norm(q).split(' ').filter(w => w && !STOP.has(w));   // исходные слова запроса
  const qt = qr.map(stem); if (!qt.length) return [];
  const qs = qt.join(' ');
  const single = qt.length === 1;
  const out = [];
  for (const f of FOODS){
    let s = 0, matched = 0;
    if (f.ph.includes(qn) || f.phs.includes(qs)) s += 40;
    else if (f.ph.some(p => p.startsWith(qn))) s += 14;
    else if (qn.length >= 4 && f.ph.some(p => p.includes(qn))) s += 6;
    for (let k=0; k<qt.length; k++){
      const t = qt[k], r = qr[k], minPre = single ? 2 : 3;
      let b = 0;
      for (const [ws, wr, full, part, tail, fz] of [[f.nt, f.nw, 10, 7, 5, 4], [f.st, f.sw, 8.5, 6, 4, 3]]){
        for (let x=0; x<ws.length; x++){
          const w = ws[x], raw = wr[x] || w;
          if (w===t) b = Math.max(b, full);
          else if (r.length>=minPre && raw.startsWith(r)) b = Math.max(b, part);   // «кури» → «курица», но «бань» ≠ «банан»
          else if (w.length>=4 && t.startsWith(w)) b = Math.max(b, tail);
          else if (t.length>=5 && lev1(t,w)) b = Math.max(b, fz);
        }
      }
      if (MODS.has(t) && qt.length > 1) b *= 0.35;
      if (b) matched++;
      s += b;
    }
    if (!matched) continue;
    const cov = matched/qt.length;
    s = s*cov*cov;
    s -= Math.max(0, f.nt.length - qt.length)*0.9;   // короче название — точнее совпадение
    s -= (f.rank>0 ? f.rank : 0)*0.0025;             // популярное выше
    s += Math.min(S.freq[f.id]||0, 6)*1.2;            // чем чаще ешь — тем выше
    if (f.rank === -1) s += 2;
    if (unit && (f.por||[]).some(p => p.u === unit)) s += 3;   // «3 шт» — у продукта есть штуки
    out.push({f, s, cov});
  }
  // случайные частичные совпадения не показываем: лучше честное «не найдено» и мировая база
  const maxCov = out.reduce((m, o) => Math.max(m, o.cov), 0);
  let res = out.filter(o => o.cov >= maxCov - 1e-9);
  if (maxCov < 1) res = res.filter(o => o.s >= 2);
  res.sort((a,b) => b.s - a.s);
  return res.slice(0, limit);
}

// ───────────────────────── разбор «200 г курицы, 2 эклера»
const NUMW = {'один':1,'одна':1,'одно':1,'одну':1,'два':2,'две':2,'три':3,'четыре':4,'пять':5,'шесть':6,'семь':7,'восемь':8,'девять':9,'десять':10,'полтора':1.5,'полторы':1.5,'пол':.5,'половина':.5,'половинка':.5,'половину':.5,'пара':2,'пару':2,'четверть':.25};
const UNITS = [
  [/^(кг|килограмм[а-яa-z]*)$/, 'mass', 1000],
  [/^(г|гр|грамм[а-яa-z]*|g|gr)$/, 'mass', 1],
  [/^(мл|миллилитр[а-яa-z]*|ml)$/, 'mass', 1],
  [/^(л|литр[а-яa-z]*|l)$/, 'mass', 1000],
  [/^(шт|штук[а-яa-z]*|штуки|штука)$/, 'шт'],
  [/^(стл|ложк[а-яa-z]*|ложек)$/, 'ст.л.'],
  [/^(чл|ложечк[а-яa-z]*)$/, 'ч.л.'],
  [/^(стакан[а-яa-z]*|кружк[а-яa-z]*|кружек)$/, 'стакан'],
  [/^(чашк[а-яa-z]*|чашек|чашечк[а-яa-z]*)$/, 'чашка'],
  [/^(тарел[а-яa-z]*|миск[а-я]*)$/, 'тарелка'],
  [/^(порци[а-яa-z]*)$/, 'порция'],
  [/^(кусок|куска|кусков|кусочк[а-яa-z]*|кусочек)$/, 'кусок'],
  [/^(ломтик[а-яa-z]*|ломт[а-яa-z]*|слайс[а-яa-z]*)$/, 'ломтик'],
  [/^(бутыл[а-яa-z]*)$/, 'бутылка'],
  [/^(банк[а-яa-z]*|банок)$/, 'банка'],
  [/^(горст[а-яa-z]*)$/, 'горсть'],
  [/^(пач[а-яa-z]*|упаковк[а-яa-z]*)$/, 'пачка'],
  [/^(шампур[а-яa-z]*)$/, 'шампур'],
  [/^(бокал[а-яa-z]*)$/, 'бокал'],
  [/^(рюм[а-яa-z]*|стопк[а-яa-z]*|шот[а-яa-z]*)$/, 'рюмка'],
  [/^(шарик[а-яa-z]*)$/, 'шарик'],
  [/^(долек|дольк[а-яa-z]*)$/, 'долька'],
  [/^(зубчик[а-яa-z]*|зубц[а-яa-z]*)$/, 'зубчик'],
  [/^(лист[а-яa-z]*)$/, 'лист'],
  [/^(скуп[а-яa-z]*|мерн[а-яa-z]*)$/, 'скуп'],
  [/^(кесе|пиал[а-я]*)$/, 'кесе'],
  [/^(сет[а-я]*)$/, 'сет'],
  [/^(маленьк[а-яa-z]*)$/, 'маленький'],
  [/^(средн[а-яa-z]*)$/, 'средний'],
  [/^(больш[а-яa-z]*)$/, 'большой'],
];
const UNIT_DEF = {'шт':0,'ст.л.':15,'ч.л.':5,'стакан':250,'чашка':250,'тарелка':300,'порция':0,'кусок':0,'ломтик':25,'бутылка':500,'банка':330,'горсть':30,'пачка':100,'шампур':200,'бокал':150,'рюмка':50,'шарик':60,'долька':10,'зубчик':5,'лист':50,'скуп':30,'кесе':250,'сет':900};
function unitOf(word){ for (const [re, u, m] of UNITS) if (re.test(word)) return {u, m}; return null; }
function portionG(f, u){
  const p = f.por || [];
  const hit = p.find(x => x.u === u) || (u==='кусок' && p.find(x => x.u==='ломтик')) || (u==='ломтик' && p.find(x => x.u==='кусок')) || (u==='стакан' && p.find(x=>x.u==='чашка'));
  if (hit) return hit.g;
  if (u==='шт' || u==='порция' || u==='кусок') return (p.find(x=>x.u==='порция')||p[0]||{g:100}).g;
  if (['маленький','средний','большой'].includes(u)) return (p[0]||{g:100}).g;
  return UNIT_DEF[u] || 100;
}
function splitInput(text){
  text = text.replace(/(\d),(\d)/g, '$1.$2');
  if ((text.match(/\d+/g)||[]).length >= 2) text = text.replace(/\s+и\s+/gi, ',');
  const parts = text.split(/[,;\n+]|\s+и\s+(?=\d|один|одн|два|две|три|четыр|пять|пол|стакан|тарел|порци|кус|ломт|чашк|бутыл|банк)/i).map(s=>s.trim()).filter(Boolean);
  // «биг мак и картошка фри» — два продукта; «огурцы и помидоры» в составе салата — оставляем, если фраза целиком известна
  const out = [];
  for (const seg of parts){
    const m = seg.split(/\s+(?:и|с|со)\s+/i);
    if (m.length === 2){
      const whole = search(parseSeg(seg).query, 1)[0];
      const a = search(parseSeg(m[0]).query, 1)[0], b = search(parseSeg(m[1]).query, 1)[0];
      if ((!whole || whole.s < 40) && a && b && a.cov === 1 && b.cov === 1 && a.s >= 8 && b.s >= 8){ out.push(m[0].trim(), m[1].trim()); continue; }
    }
    out.push(seg);
  }
  return out;
}
function parseSeg(seg){
  let s = seg.toLowerCase().replace(/ё/g,'е')
    .replace(/столов[а-яa-z]*\s+лож[а-яa-z]*|ст\.\s*л\.?|ст\.л\.?/g, ' стл ')
    .replace(/чайн[а-яa-z]*\s+лож[а-яa-z]*|ч\.\s*л\.?|ч\.л\.?/g, ' чл ')
    .replace(/пол[-\s]?литр[а-я]*/g, ' 0.5 л ')
    .replace(/(\d)\s*\/\s*(\d)/g, (m,a,b)=> String(+a/+b))
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/(\d)([a-zа-я])/g, '$1 $2')
    .replace(/[()]/g,' ');
  let eggMass = null;
  s = s.replace(/из\s+(\d+|одного|двух|трех|трёх|четырех|четырёх|пяти)\s+яи[цч][а-я]*/, (m, n) => { const v = {'одного':1,'двух':2,'трех':3,'трёх':3,'четырех':4,'четырёх':4,'пяти':5}[n] || +n; eggMass = v*60; return ' '; });
  const words = s.split(/\s+/).filter(Boolean);
  let qty = null, unit = null, mass = null, rest = [];
  if (eggMass){ qty = 1; mass = eggMass; }
  for (let i=0; i<words.length; i++){
    const w = words[i].replace(/[.:]$/,'');
    if (/^\d+(\.\d+)?$/.test(w) && qty===null){ qty = +w; continue; }
    if (NUMW[w] !== undefined && qty===null && !(w==='пару' && words[i-1]==='на')){ qty = NUMW[w]; continue; }
    if (w==='x' || w==='х' || w==='по'){ continue; }
    const u = unitOf(w);
    if (u && !unit && !mass){ if (u.u==='mass') mass = u.m; else unit = u.u; continue; }
    rest.push(words[i]);
  }
  return {raw:seg, query:rest.join(' '), qty, unit, mass};
}
function gramsFor(f, ps){
  if (ps.mass) return (ps.qty ?? 1) * ps.mass;
  if (ps.unit) return (ps.qty ?? 1) * portionG(f, ps.unit);
  if (ps.qty != null){
    if (ps.qty >= 15) return ps.qty;                         // «курица 200» — это граммы
    return ps.qty * portionG(f, 'шт');
  }
  return defaultG(f);
}
function defaultG(f){
  const p = f.por || [], sht = p.find(x => x.u === 'шт'), por = p.find(x => x.u === 'порция' || x.u === 'тарелка');
  if (sht && por && sht.g < 60 && por.g > sht.g*3) return por.g;
  return portionG(f, 'шт');
}
function amountLabel(f, g, ps){
  if (ps && ps.unit && !ps.mass) return `${fmt1(ps.qty ?? 1)} ${ps.unit} · ${r0(g)} г`;
  if (ps && ps.qty!=null && ps.qty<15 && !ps.mass) { const u = (f.por&&f.por[0]) ? f.por[0].u : 'шт'; return `${fmt1(ps.qty)} ${u} · ${r0(g)} г`; }
  return `${r0(g)} г`;
}
const isDrink = f => f.cat==='drink' || f.cat==='alcohol' || /молоко|кефир|ряженк|айран|кумыс|шубат|сок|напит/.test(norm(f.n));

// ───────────────────────── данные дня
function day(k){ return S.days[k] || {items:[], water:0}; }
function ensureDay(k){ if (!S.days[k]) S.days[k] = {items:[], water:0}; return S.days[k]; }
function itemTot(it){ const m = it.g/100; return {k:it.k*m, p:it.p*m, f:it.f*m, c:it.c*m}; }
function totals(items){
  return items.reduce((a, it) => { const t = itemTot(it); a.k+=t.k; a.p+=t.p; a.f+=t.f; a.c+=t.c; return a; }, {k:0,p:0,f:0,c:0});
}
function addItem(k, f, g, meal, u){
  const d = ensureDay(k);
  d.items.push({id:uid(), fid:f.id, n:f.n, cat:f.cat, g:r1(g), u:u||'', m:meal, k:f.k, p:f.p, f:f.f, c:f.c, t:Date.now()});
  S.freq[f.id] = (S.freq[f.id]||0) + 1;
  S.recent = [f.id, ...S.recent.filter(x => x!==f.id)].slice(0, 40);
  save();
}

// ───────────────────────── состояние интерфейса
const UI = {tab:'today', date:todayKey(), ob:0, draft:{}, histMonth:null, histSel:null};

// ───────────────────────── иконки
const IC = {
  today:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c3.5 3.2 6 6.3 6 9.5a6 6 0 0 1-12 0C6 9.3 8.5 6.2 12 3z"/><path d="M9.5 13.5a2.5 2.5 0 0 0 2.5 2.5"/></svg>',
  history:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  progress:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19V5M4 19h16"/><path d="M7.5 14.5l3.5-4 3 2.5 5-6"/></svg>',
  profile:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.5" r="4"/><path d="M4.5 20.5c1.2-3.8 4-5.5 7.5-5.5s6.3 1.7 7.5 5.5"/></svg>',
  search:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/></svg>',
  logo:'<svg viewBox="0 0 64 64" fill="none"><defs><linearGradient id="lgC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2be6e"/><stop offset="1" stop-color="#d68a3e"/></linearGradient><linearGradient id="lgF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6d6"/><stop offset="1" stop-color="#fad18c"/></linearGradient><linearGradient id="lgP" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#def3ee"/></linearGradient></defs><path d="M32 33 L50.19 22.5 A21 21 0 1 1 32 12 Z" fill="url(#lgP)"/><path d="M32 33 L32 54 M32 33 L13.81 22.5" stroke="#1d8a80" stroke-width="1.1" stroke-linecap="round" opacity=".35"/><circle cx="32" cy="33" r="1" fill="#1d8a80" opacity=".45"/><path d="M34.6 28.6 L34.6 7.6 A21 21 0 0 1 52.79 18.1 Z" fill="url(#lgC)"/><path d="M34.6 28.6 L34.6 11 A17.6 17.6 0 0 1 49.84 19.8 Z" fill="url(#lgF)"/></svg>',
};

// ───────────────────────── маршрутизация
function render(){
  if (!S.profile){ $('#tabbar').classList.add('hidden'); renderOnboarding(); return; }
  $('#tabbar').classList.remove('hidden');
  renderTabbar();
  ({today:renderToday, history:renderHistory, progress:renderProgress, profile:renderProfile})[UI.tab]();
}
function go(tab){ UI.tab = tab; window.scrollTo(0,0); render(); }
function renderTabbar(){
  const tabs = [['today','Дневник'],['history','История'],['progress','Прогресс'],['profile','Профиль']];
  const ti = {today:'utensils', history:'calendar-days', progress:'chart-line', profile:'user-round'};
  $('#tabbar').innerHTML = tabs.map(([id, t]) => `<button class="tab ${UI.tab===id?'on':''}" data-act="tab" data-v="${id}">${icon(ti[id],24,UI.tab===id?2.3:1.9)}<span>${t}</span></button>`).join('');
}

// ───────────────────────── онбординг
function renderOnboarding(){
  clearTimeout(UI.demoT);
  const D = UI.draft, st = UI.ob, total = 6;
  const top = st>0 ? `<div class="ob-top"><button class="icon-btn" data-act="obBack" aria-label="Назад">‹</button><div class="progress"><i style="width:${st/total*100}%"></i></div></div>` : '';
  let body = '', can = true, cta = 'Далее';
  if (st===0){
    body = `<div class="welcome">
      <div class="orb"><img src="icons/mark.png" alt="pie" class="orb-mark"></div>
      <h1 class="brand">${APP}</h1>
      <p class="tagline">Дневник питания, в который хочется возвращаться каждый день</p>
      <div class="card demo"><div class="small muted" style="margin:0 2px 8px">Просто напиши, что съел — остальное посчитаю</div>
        <div class="demo-input">${icon('pen-line',18,2.2)}<span id="demoTxt"></span><span class="caret"></span></div>
        <div class="demo-out" id="demoOut"></div></div>
      <div class="perks"><span>${icon('utensils',15)} 900+ блюд</span><span>${icon('camera',15)} Фото этикетки</span><span>${icon('calendar-days',15)} История за год</span></div>
    </div>`;
    cta = 'Начать';
  } else if (st===1){
    body = `<h1>Как тебя зовут?</h1><p class="lead">Так приложение будет к тебе обращаться.</p>
      <div class="field"><input class="input" id="obName" placeholder="Имя" maxlength="30" autocomplete="given-name" value="${esc(D.name||'')}"></div>`;
    can = !!(D.name||'').trim();
  } else if (st===2){
    body = `<h1>Твой пол</h1><p class="lead">Нужен для точной формулы обмена веществ.</p>
      ${[['f','venus','Женский'],['m','mars','Мужской']].map(([v,e,t]) => `<button class="option ${D.sex===v?'on':''}" data-act="obSet" data-k="sex" data-v="${v}">${tile(e,'','')}<div><b>${t}</b></div><span class="check">${D.sex===v?icon('check',14,3):''}</span></button>`).join('')}`;
    can = !!D.sex;
  } else if (st===3){
    body = `<h1>Немного о тебе</h1><p class="lead">Возраст, рост и текущий вес.</p>
      <div class="field"><label>Возраст</label><div class="input-unit"><input class="input" id="obAge" inputmode="numeric" placeholder="25" value="${D.age||''}"><span>лет</span></div></div>
      <div class="field"><label>Рост</label><div class="input-unit"><input class="input" id="obH" inputmode="decimal" placeholder="170" value="${D.height||''}"><span>см</span></div></div>
      <div class="field"><label>Вес</label><div class="input-unit"><input class="input" id="obW" inputmode="decimal" placeholder="65" value="${D.weight||''}"><span>кг</span></div></div>`;
    can = validBody(D);
  } else if (st===4){
    body = `<h1>Активность</h1><p class="lead">Насколько ты двигаешься в обычную неделю?</p>
      ${ACT.map((a,i) => `<button class="option ${D.activity===i?'on':''}" data-act="obSet" data-k="activity" data-v="${i}">${tile(a.i,'','')}<div><b>${a.t}</b><small>${a.s}</small></div><span class="check">${D.activity===i?icon('check',14,3):''}</span></button>`).join('')}`;
    can = D.activity!=null;
  } else if (st===5){
    body = `<h1>Твоя цель</h1><p class="lead">От неё зависит норма калорий и белка.</p>
      ${GOALS.map(g => `<button class="option ${D.goal===g.id?'on':''}" data-act="obSet" data-k="goal" data-v="${g.id}">${tile(g.i,'','')}<div><b>${g.t}</b><small>${g.s}</small></div><span class="check">${D.goal===g.id?icon('check',14,3):''}</span></button>`).join('')}
      ${D.goal && D.goal!=='keep' ? `<div class="field" style="margin-top:8px"><label>Темп</label><div class="seg">${[['soft','Мягкий'],['mid','Умеренный'],['fast','Быстрый']].map(([v,t]) => `<button class="${(D.pace||'mid')===v?'on':''}" data-act="obSet" data-k="pace" data-v="${v}">${t}</button>`).join('')}</div></div>
      <div class="field"><label>Желаемый вес (необязательно)</label><div class="input-unit"><input class="input" id="obTarget" inputmode="decimal" placeholder="${D.goal==='lose'?Math.round((D.weight||70)-5):Math.round((D.weight||70)+5)}" value="${D.target||''}"><span>кг</span></div></div>` : ''}`;
    can = !!D.goal;
  } else {
    const g = calcGoals(normDraft(D));
    body = `<h1>Готово, ${esc(D.name)}!</h1><p class="lead">Твоя дневная норма:</p>
      <div class="card"><div class="result-big"><div class="num" id="countUp">${g.kcal}</div><div class="muted">ккал в день</div></div>
      <div class="macro-tiles">
        <div class="mtile"><b style="color:var(--p)">${g.p} г</b><span class="small muted"><span class="dot" style="background:var(--p)"></span>Белки</span></div>
        <div class="mtile"><b style="color:var(--f)">${g.f} г</b><span class="small muted"><span class="dot" style="background:var(--f)"></span>Жиры</span></div>
        <div class="mtile"><b style="color:var(--c)">${g.c} г</b><span class="small muted"><span class="dot" style="background:var(--c)"></span>Углеводы</span></div>
      </div>
      <div class="note">Базовый обмен — ${g.bmr} ккал, с учётом активности — ${g.tdee} ккал. Вода — ${(g.water/1000).toString().replace('.',',')} л в день. Норму всегда можно поменять в профиле.</div></div>`;
    cta = 'Начать дневник';
  }
  $('#app').innerHTML = `<div class="screen ob">${top}<div class="ob-body">${body}</div><div class="ob-foot"><button class="btn" data-act="obNext" ${can?'':'disabled'}>${cta}</button></div></div>`;
  const bind = (id, k) => { const el = $('#'+id); if (el) el.addEventListener('input', () => { D[k] = el.value.replace(',', '.'); $('[data-act=obNext]').disabled = !(st===1 ? D.name.trim() : st===3 ? validBody(D) : true); }); };
  bind('obName','name'); bind('obAge','age'); bind('obH','height'); bind('obW','weight'); bind('obTarget','target');
  const nm = $('#obName'); if (nm && !D.name) setTimeout(()=>nm.focus(), 300);
  if (st===6) countUp($('#countUp'));
  if (st===0) runDemo();
}
const DEMOS = ['Капучино средний, круассан', '200 г курицы, гречка 150 г', 'Кусочек наполеона', 'Поке с лососем, кимчи 50 г', '2 яйца, тост, половина авокадо'];
function runDemo(){
  clearTimeout(UI.demoT); let di = 0;
  const cycle = () => {
    const txt = $('#demoTxt'), out = $('#demoOut'); if (!txt || !out) return;
    const phrase = DEMOS[di++ % DEMOS.length]; let n = 0; out.innerHTML = ''; txt.textContent = '';
    const type = () => {
      if (!$('#demoTxt')) return;
      txt.textContent = phrase.slice(0, ++n);
      if (n < phrase.length) { UI.demoT = setTimeout(type, 45 + Math.random()*55); return; }
      const rows = splitInput(phrase).map(parseSeg).map(ps => { const r = search(ps.query,1,ps.unit)[0]; return r && {f:r.f, g:gramsFor(r.f, ps), ps}; }).filter(Boolean);
      rows.forEach((r, i) => setTimeout(() => { if (!$('#demoOut')) return; out.insertAdjacentHTML('beforeend', `<div class="demo-row">${ftile(r.f,'sm')}<div class="grow"><div class="nm">${esc(r.f.n)}</div><div class="sub">${esc(amountLabel(r.f, r.g, r.ps))}</div></div><b>${r0(r.f.k*r.g/100)} <span class="tiny muted">ккал</span></b></div>`); }, 250 + i*260));
      UI.demoT = setTimeout(cycle, 3200 + rows.length*260);
    };
    UI.demoT = setTimeout(type, 400);
  };
  cycle();
}
function validBody(D){ return +D.age>=10 && +D.age<=100 && +D.height>=120 && +D.height<=230 && +D.weight>=30 && +D.weight<=300; }
function normDraft(D){ return {name:(D.name||'').trim(), sex:D.sex, age:+D.age, height:+D.height, weight:+D.weight, activity:+D.activity, goal:D.goal, pace:D.pace||'mid', target:+D.target||null}; }
function countUp(el){
  if (!el) return; const to = +el.textContent; const t0 = performance.now();
  const step = t => { const k = Math.min(1, (t-t0)/900); el.textContent = Math.round(to*(1-Math.pow(1-k,3))); if (k<1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

// ───────────────────────── сегодня
function ring(val, goal, size=150, stroke=13){
  const rad = (size-stroke)/2, len = 2*Math.PI*rad, pct = goal ? Math.min(val/goal, 1) : 0;
  const over = val > goal*1.05;
  return `<svg viewBox="0 0 ${size} ${size}"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${over?'#ffd08a':'#8fe0d3'}"/><stop offset="1" stop-color="${over?'#f0a35c':'#1d8a80'}"/></linearGradient></defs>
    <circle class="bg" cx="${size/2}" cy="${size/2}" r="${rad}" fill="none" stroke-width="${stroke}"/>
    <circle class="fg" cx="${size/2}" cy="${size/2}" r="${rad}" fill="none" stroke="url(#rg)" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${len}" stroke-dashoffset="${len}" data-off="${len*(1-pct)}"/></svg>`;
}
function animateRings(){ requestAnimationFrame(()=>requestAnimationFrame(()=>document.querySelectorAll('.ring .fg').forEach(c => c.style.strokeDashoffset = c.dataset.off))); }
function renderToday(){
  const G = S.goals, k = UI.date, d = day(k), T = totals(d.items);
  const left = G.kcal - T.k;
  const cur = parseKey(k);
  const mon = addDays(cur, -((cur.getDay()+6)%7));
  const tk = todayKey();
  const week = Array.from({length:7}, (_,i) => {
    const dd = addDays(mon, i), kk = dkey(dd), it = day(kk).items;
    let mark = '';
    if (it.length){ const kc = totals(it).k; mark = kc > G.kcal*1.1 ? 'over' : kc >= G.kcal*0.8 ? 'ok' : 'some'; }
    return `<button class="day ${kk===k?'on':''} ${kk===tk?'today':''}" data-act="pickDay" data-v="${kk}" ${kk>tk?'disabled style="opacity:.35"':''}><span class="dn">${WD[dd.getDay()]}</span><span class="dd">${dd.getDate()}</span><span class="mark ${mark}"></span></button>`;
  }).join('');
  const macro = (lbl, v, g, col) => `<div class="macro"><div class="lbl"><span>${lbl}</span><span>${g?r0(v/g*100):0}%</span></div><div class="val">${r0(v)}<small> / ${g} г</small></div><div class="bar"><i style="width:${Math.min(100, g?v/g*100:0)}%;background:${col}"></i></div></div>`;
  const glassN = Math.max(6, Math.ceil(G.water/250));
  const wFull = Math.round((d.water||0)/250);
  const meals = MEALS.map(m => {
    const its = d.items.filter(i => i.m===m.id); const mt = totals(its);
    return `<div class="card meal"><div class="meal-head">${tile(m.i, m.c[0], m.c[1])}<div><h3>${m.name}</h3>${its.length?`<div class="tiny muted">Б ${r0(mt.p)} · Ж ${r0(mt.f)} · У ${r0(mt.c)}</div>`:''}</div><span class="kc">${its.length?r0(mt.k)+' ккал':''}</span><button class="add-mini" data-act="add" data-v="${m.id}" aria-label="Добавить">${icon('plus',18,2.5)}</button></div>
      ${its.length ? its.map(it => { const t = itemTot(it); return `<button class="item" data-act="editItem" data-v="${it.id}">${itile(it,'sm')}<div class="grow"><div class="nm">${esc(it.n)}</div><div class="sub">${esc(it.u || r0(it.g)+' г')} · Б ${r0(t.p)} Ж ${r0(t.f)} У ${r0(t.c)}</div></div><span class="k">${r0(t.k)}</span></button>`; }).join('') : `<div class="empty-meal">Пока пусто — нажми «+»</div>`}
    </div>`;
  }).join('');
  const hour = new Date().getHours();
  const hi = hour<5?'Доброй ночи':hour<12?'Доброе утро':hour<18?'Добрый день':'Добрый вечер';
  $('#app').innerHTML = `<div class="screen">
    <div class="title-row"><div><div class="hello">${hi}, ${esc(S.profile.name)}</div><h1>${humanDate(k)}</h1></div>
      <div class="row"><button class="icon-btn" data-act="weekNav" data-v="-7" aria-label="Пред. неделя">${icon('chevron-left',20,2.4)}</button><button class="icon-btn" data-act="weekNav" data-v="7" aria-label="След. неделя" ${dkey(addDays(mon,7))>tk?'disabled style="opacity:.35"':''}>${icon('chevron-right',20,2.4)}</button></div></div>
    <div class="week">${week}</div>
    <div class="card">
      <div class="hero"><div class="ring">${ring(T.k, G.kcal)}<div class="center"><b>${r0(Math.abs(left))}</b><span>${left>=0?'осталось':'сверх нормы'}</span></div></div>
        <div class="hero-stats">
          <div class="hs">${gtile('utensils')}<div><b>${r0(T.k)}</b><small>съедено ккал</small></div></div>
          <div class="hs">${gtile('target')}<div><b>${G.kcal}</b><small>норма ккал</small></div></div>
        </div></div>
      <div class="macros">${macro('Белки',T.p,G.p,'var(--p)')}${macro('Жиры',T.f,G.f,'var(--f)')}${macro('Углеводы',T.c,G.c,'var(--c)')}</div>
    </div>
    ${verdictCard(k, d, T)}
    <div class="card"><div class="row between" style="margin-bottom:10px"><div class="row">${tile('droplet','#a6dcff','#3d8fe0','sm')}<h3>Вода</h3></div><span class="small muted"><b style="color:var(--text)">${String(+((d.water||0)/1000).toFixed(2)).replace('.',',')}</b> / ${(G.water/1000).toString().replace('.',',')} л</span></div>
      <div class="water"><div class="glasses">${Array.from({length:glassN},(_,i)=>`<button class="glass ${i<wFull?'full':''}" data-act="water" data-v="${i}" aria-label="Стакан ${i+1}"><i></i></button>`).join('')}</div>
      <button class="icon-btn" data-act="waterMinus" aria-label="Убрать стакан">${icon('minus',18,2.5)}</button></div></div>
    ${meals}
    ${k===tk && d.items.length && new Date().getHours() < 19 ? `<button class="btn ghost" data-act="closeDay" data-v="${k}" style="margin-top:4px">${icon('sparkles',18)} Подвести итог дня</button>` : ''}
    <p class="tiny faint" style="text-align:center;margin:18px 0 0">Значения приблизительные · 1 стакан = 250 мл</p>
  </div>`;
  if (!$('.fab')) document.body.insertAdjacentHTML('beforeend', `<button class="fab" data-act="add" aria-label="Добавить еду">${icon('plus',30,2.6)}</button>`);
  animateRings();
  autoVerdict();
}
function verdictCard(k, d, T){
  if (!d.items.length) return '';
  const tk = todayKey();
  if (!(k < tk || new Date().getHours() >= 19 || (S.closed||{})[k])) return '';
  const v = dayVerdict(T, S.goals, S.profile, k);
  return `<div class="card verdict" data-act="closeDay" data-v="${k}" role="button" style="--vc:${v.tile[2]}">${tile(v.tile[0], v.tile[1], v.tile[2])}<div class="grow"><b>${esc(v.title)}</b><span>${esc(v.text)}</span></div></div>`;
}
function showVerdict(k){
  const d = day(k), T = totals(d.items), G = S.goals;
  const v = dayVerdict(T, G, S.profile, k);
  S.closed = S.closed || {}; S.closed[k] = 1; save();
  const el = document.createElement('div'); el.className = 'vmodal';
  el.innerHTML = `<div class="vcard" style="--vc:${v.tile[2]}">${tile(v.tile[0], v.tile[1], v.tile[2], 'lg')}
    <div class="tiny faint" style="text-transform:uppercase;letter-spacing:.1em;margin-bottom:6px;position:relative">Итог · ${humanDate(k).toLowerCase()}</div>
    <h2>${esc(v.title)}</h2><p>${esc(v.text)}</p>
    <div class="sum"><div><b>${r0(T.k)}</b><small>из ${G.kcal}</small></div><div><b style="color:var(--p)">${r0(T.p)}</b><small>белки</small></div><div><b style="color:var(--f)">${r0(T.f)}</b><small>жиры</small></div><div><b style="color:var(--c)">${r0(T.c)}</b><small>углев.</small></div></div>
    <button class="btn" data-x="1">${v.state==='hit' ? 'Спасибо!' : 'Понятно, продолжаем'}</button></div>`;
  document.body.appendChild(el);
  if (v.state === 'hit'){
    const card = el.querySelector('.vcard'); const cols = ['#ffe29a','#8fe0d3','#ffb0d6','#a9d4ff','#ffffff'];
    for (let i=0; i<36; i++){ const sp = document.createElement('i'); sp.className = 'spark'; sp.style.left = Math.random()*100+'%'; sp.style.background = cols[i%cols.length]; sp.style.animationDelay = (Math.random()*0.9)+'s'; sp.style.animationDuration = (2+Math.random()*1.5)+'s'; card.appendChild(sp); }
  }
  haptic();
  el.addEventListener('click', e => { if (e.target === el || e.target.closest('[data-x]')) { el.style.transition = 'opacity .2s'; el.style.opacity = 0; setTimeout(() => { el.remove(); if (UI.tab==='today') renderToday(); }, 200); } });
}
function autoVerdict(){
  const yk = dkey(addDays(new Date(), -1));
  if (UI.autoShown || !day(yk).items.length || (S.closed||{})[yk]) return;
  UI.autoShown = true; setTimeout(() => { if (!document.querySelector('.sheet,.vmodal')) showVerdict(yk); }, 700);
}

// ───────────────────────── шторки
function openSheet(html, opts={}){
  const root = $('#sheetRoot');
  const bg = document.createElement('div'); bg.className = 'sheet-bg';
  const sh = document.createElement('div'); sh.className = 'sheet' + (opts.full?' full':'');
  sh.innerHTML = `<div class="grab"></div>` + html;
  root.append(bg, sh);
  bg.addEventListener('click', () => closeSheet(sh));
  sh._bg = bg; sh._onClose = opts.onClose;
  // свайп вниз
  let y0 = null, dy = 0;
  const startEl = sh.querySelector('.grab');
  const zone = [startEl, sh.querySelector('.sheet-head')].filter(Boolean);
  zone.forEach(z => {
    z.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; dy = 0; sh.style.transition = 'none'; }, {passive:true});
    z.addEventListener('touchmove', e => { if (y0==null) return; dy = Math.max(0, e.touches[0].clientY - y0); sh.style.transform = `translate(-50%, ${dy}px)`; }, {passive:true});
    z.addEventListener('touchend', () => { sh.style.transition = 'transform .25s'; if (dy > 90) closeSheet(sh); else sh.style.transform = ''; y0 = null; });
  });
  document.body.style.overflow = 'hidden';
  return sh;
}
function closeSheet(sh){
  sh = sh || [...document.querySelectorAll('.sheet')].pop(); if (!sh || sh.classList.contains('closing')) return;
  sh.classList.add('closing'); sh.style.transform = ''; sh._bg.style.transition = 'opacity .25s'; sh._bg.style.opacity = 0;
  setTimeout(() => { sh._bg.remove(); sh.remove(); if (!document.querySelector('.sheet')) document.body.style.overflow = ''; sh._onClose && sh._onClose(); }, 240);
}
function closeAllSheets(){ document.querySelectorAll('.sheet').forEach(s => closeSheet(s)); }

// ───────────────────────── добавление еды
let ADD = null;
function openAdd(meal){
  ADD = {meal: meal || defaultMeal(), q:'', offQ:'', off:null, offLoading:false};
  const sh = openSheet(`
    <div class="sheet-head"><h2>Добавить</h2><button class="icon-btn" data-act="close" aria-label="Закрыть">${icon('x',19,2.4)}</button></div>
    <div class="seg" style="margin-bottom:12px;flex-shrink:0">${MEALS.map(m => `<button data-act="addMeal" data-v="${m.id}" class="${m.id===ADD.meal?'on':''}">${m.name.replace('Перекусы','Перекус')}</button>`).join('')}</div>
    <div class="search"><span class="si">${icon('search',20,2.3)}</span><input class="input" id="q" placeholder="Что съели? Например: 200 г курицы" autocomplete="off" autocorrect="off" enterkeyhint="search"></div>
    <div class="sheet-body" id="addBody"></div>`, {full:true, onClose:()=>{ ADD=null; render(); }});
  const q = $('#q', sh);
  q.addEventListener('input', () => { ADD.q = q.value; renderAddBody(); scheduleOff(); });
  renderAddBody();
  setTimeout(() => q.focus(), 350);
}
function resultRow(f, g, label, extra=''){
  const kc = f.k*g/100;
  return `<div class="res ${extra}" data-act="openFood" data-v="${esc(f.id)}" data-g="${g}" role="button">${ftile(f)}
    <div class="grow"><div class="nm">${esc(f.n)}</div><div class="sub">${label} · Б ${fmt1(f.p*g/100)} Ж ${fmt1(f.f*g/100)} У ${fmt1(f.c*g/100)}</div></div>
    <div class="k">${r0(kc)}<small>ккал</small></div><button class="plus" data-act="quickAdd" data-v="${esc(f.id)}" data-g="${g}" data-l="${esc(label)}" aria-label="Добавить">${icon('plus',18,2.6)}</button></div>`;
}
function renderAddBody(){
  const body = $('#addBody'); if (!body || !ADD) return;
  const q = ADD.q.trim();
  let h = '';
  if (!q){
    // пустой поиск: как вчера, недавние, избранное
    const yk = dkey(addDays(parseKey(UI.date), -1));
    const yItems = day(yk).items.filter(i => i.m===ADD.meal);
    if (yItems.length) h += `<button class="res" data-act="copyMeal" data-v="${yk}">${tile('rotate-ccw','#a6f5e6','#1d8a80')}<div class="grow"><div class="nm">Как вчера</div><div class="sub">${yItems.map(i=>esc(i.n)).slice(0,3).join(', ')}${yItems.length>3?'…':''}</div></div><div class="k">${r0(totals(yItems).k)}<small>ккал</small></div></button>`;
    h += `<div class="chips" style="margin:6px 0 4px"><button class="chip" data-act="customFood">${icon('camera',16)} Свой продукт / фото</button><button class="chip" data-act="recipe">${icon('chef-hat',16)} Собрать блюдо</button><button class="chip" data-act="quickKcal">${icon('zap',16)} Только калории</button></div>`;
    h += `<p class="hint">Можно писать сразу несколько: «2 яйца, тост с маслом, капучино средний». Понимаю граммы, штуки, ложки, стаканы, тарелки и порции.</p>`;
    const favs = S.favs.map(id => BYID[id]).filter(Boolean);
    if (favs.length) h += `<div class="section-label">Избранное</div>` + favs.map(f => { const g = portionG(f,'шт'); return resultRow(f, g, amountLabel(f, g, {qty:1})); }).join('');
    const rec = S.recent.map(id => BYID[id]).filter(f => f && !S.favs.includes(f.id)).slice(0, 15);
    if (rec.length) h += `<div class="section-label">Недавние</div>` + rec.map(f => { const g = portionG(f,'шт'); return resultRow(f, g, amountLabel(f, g, {qty:1})); }).join('');
    if (!favs.length && !rec.length) h += `<div class="section-label">Популярное</div>` + ['b:Куриная грудка отварная','b:Гречка отварная','b:Яйцо куриное','b:Банан','b:Капучино','b:Овсянка на воде','b:Творог 5%'].map(id=>BYID[id]).filter(Boolean).map(f => { const g = portionG(f,'шт'); return resultRow(f, g, amountLabel(f, g, {qty:1})); }).join('');
    body.innerHTML = h; return;
  }
  // штрихкод
  if (/^\d{8,14}$/.test(q)){
    body.innerHTML = `<p class="hint">Похоже на штрихкод — ищу в мировой базе Open Food Facts…</p><div id="offBox"></div>`;
    renderOff(); return;
  }
  const segs = splitInput(q).map(parseSeg).filter(s => s.query);
  if (segs.length > 1){
    ADD.ovr = ADD.ovr || {};
    const rows = segs.map(ps => { const o = ADD.ovr[ps.raw]; if (o) return {ps, f:o.f, g:o.g, l:o.l}; const best = search(ps.query, 1, ps.unit)[0]; const f = best && best.f; return {ps, f, g: f ? gramsFor(f, ps) : 0, l: f ? amountLabel(f, gramsFor(f, ps), ps) : ''}; });
    ADD.multi = rows;
    const ok = rows.filter(r => r.f);
    const tot = ok.reduce((a, r) => a + r.f.k*r.g/100, 0);
    h += `<div class="multi"><div class="row between" style="margin-bottom:6px"><b>Распознано: ${ok.length} из ${rows.length}</b><b>${r0(tot)} ккал</b></div>
      ${rows.map((r,i) => r.f ? `<div class="mrow" data-act="multiEdit" data-v="${i}" role="button">${ftile(r.f,'sm')}<div class="grow"><div>${esc(r.f.n)}</div><div class="tiny muted">«${esc(r.ps.raw)}» · ${esc(r.l || r0(r.g)+' г')}</div></div><b>${r0(r.f.k*r.g/100)}</b><span class="faint">›</span></div>` : `<div class="mrow">${gtile('search','sm')}<div class="grow muted">«${esc(r.ps.raw)}» — не нашёл</div></div>`).join('')}
      <button class="btn" style="margin-top:10px;height:46px" data-act="addMulti" ${ok.length?'':'disabled'}>Добавить всё</button></div>
      <p class="hint">Нажми на строку, чтобы уточнить продукт или вес.</p>`;
    body.innerHTML = h; return;
  }
  const ps = segs[0] || parseSeg(q);
  const res = search(ps.query || q, 30, ps.unit);
  ADD.ps = ps; ADD.best = res[0] ? res[0].s : 0;
  const hasAmt = ps.qty!=null || ps.unit || ps.mass;
  if (res.length){
    if (hasAmt) h += `<p class="hint">Количество: <b style="color:var(--text)">${esc([ps.qty!=null?fmt1(ps.qty):'', ps.mass===1000?'кг':ps.mass?'г':ps.unit||''].join(' ').trim())}</b> — посчитаю для каждого варианта</p>`;
    h += res.map((r, i) => { const g = gramsFor(r.f, ps); return resultRow(r.f, g, amountLabel(r.f, g, hasAmt ? ps : {qty:1}), i===0&&hasAmt?'parsed':''); }).join('');
  } else {
    h += `<div class="note" style="margin:8px 0">В своей базе не нашёл «${esc(ps.query||q)}». Смотрю в мировой базе продуктов — или создай свой продукт за 10 секунд.</div>`;
  }
  h += `<div id="offBox"></div>`;
  h += `<div class="chips" style="margin:12px 0 20px"><button class="chip" data-act="offSearch">${icon('languages',16)} Мировая база</button><button class="chip" data-act="customFood">${icon('camera',16)} Свой продукт / фото</button><button class="chip" data-act="recipe">${icon('chef-hat',16)} Собрать блюдо</button></div>`;
  body.innerHTML = h;
  if (ADD.off && ADD.offQ === (ps.query||q)) renderOff();
}
let offT;
function scheduleOff(){
  clearTimeout(offT);
  offT = setTimeout(() => {
    if (!ADD) return; const q = ADD.q.trim();
    if (/^\d{8,14}$/.test(q)) return offFetch(q, true);
    const segs = splitInput(q); if (segs.length !== 1) return;
    const query = (ADD.ps && ADD.ps.query) || q;
    if (query.length >= 3 && ADD.best < 12 && navigator.onLine) offFetch(query);
  }, 700);
}
function fetchT(url, ms=9000){ const c = new AbortController(); const t = setTimeout(()=>c.abort(), ms); return fetch(url, {signal:c.signal}).then(r => { clearTimeout(t); if (!r.ok) throw new Error(r.status); return r; }); }
async function offFetch(query, barcode){
  if (!ADD) return;
  ADD.offQ = query; ADD.off = null; ADD.offLoading = true; renderOff();
  try {
    let list = [];
    if (barcode){
      const r = await fetchT(`https://world.openfoodfacts.org/api/v2/product/${query}.json?fields=code,product_name,product_name_ru,brands,nutriments,serving_quantity`);
      const j = await r.json(); if (j.product) list = [j.product];
    } else {
      const F = 'code,product_name,product_name_ru,brands,nutriments,serving_quantity';
      try {
        const r = await fetchT(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(query)}&page_size=20&langs=ru,en&fields=${F}`);
        const j = await r.json(); list = j.hits || [];
      } catch(e){
        const r = await fetchT(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1&page_size=15&fields=${F}`);
        const j = await r.json(); list = j.products || [];
      }
    }
    if (!ADD || ADD.offQ !== query) return;
    ADD.off = list.map(p => {
      const n = p.nutriments || {}; const k = +n['energy-kcal_100g'] || (+n['energy_100g'] ? n['energy_100g']/4.184 : 0);
      const name = (p.product_name_ru || p.product_name || '').trim(); if (!name || !k) return null;
      let br = Array.isArray(p.brands) ? p.brands[0] : (p.brands||'').split(',')[0]; br = (br||'').replace(/-/g,' ').trim();
      if (br && norm(name).replace(/ /g,'').includes(norm(br).replace(/ /g,''))) br = '';
      const f = mkFood({id:'off:'+(p.code||uid()), n: name + (br ? ' · '+br : ''), syn:'', k:r1(k), p:r1(+n.proteins_100g||0), f:r1(+n.fat_100g||0), c:r1(+n.carbohydrates_100g||0), cat:'off', por: p.serving_quantity ? [{u:'порция', g:+p.serving_quantity}] : []});
      return f;
    }).filter(Boolean).filter((f, i, a) => a.findIndex(x => x.n.toLowerCase()===f.n.toLowerCase()) === i);
  } catch(e){ if (ADD) ADD.off = 'err'; }
  if (ADD) { ADD.offLoading = false; renderOff(); }
}
function renderOff(){
  const box = $('#offBox'); if (!box || !ADD) return;
  if (ADD.offLoading){ box.innerHTML = `<div class="section-label">Мировая база</div><div class="spinner"></div>`; return; }
  if (ADD.off === 'err'){ box.innerHTML = `<div class="section-label">Мировая база</div><div class="note">Мировая база не ответила. Проверь интернет и нажми «Искать в мировой базе» ещё раз — или создай свой продукт.</div>`; return; }
  if (!ADD.off) { box.innerHTML = ''; return; }
  if (!ADD.off.length){ box.innerHTML = `<div class="section-label">Мировая база</div><div class="note">Ничего не найдено. Создай свой продукт — он сохранится в твоей базе.</div>`; return; }
  ADD.off.forEach(f => BYID[f.id] = BYID[f.id] || f);
  const ps = ADD.ps || {};
  box.innerHTML = `<div class="section-label">Мировая база · Open Food Facts</div>` + ADD.off.map(f => { const g = ps.mass||ps.unit||ps.qty!=null ? gramsFor(f, ps) : (f.por[0]?f.por[0].g:100); return resultRow(f, g, amountLabel(f, g, ps)); }).join('');
}
function persistOff(f){
  if (!f.id.startsWith('off:') || S.custom.find(c => c.id===f.id)) return;
  S.custom.push({id:f.id, n:f.n, syn:'', k:f.k, p:f.p, f:f.f, c:f.c, cat:'off', por:f.por});
  const nf = mkFood(Object.assign({rank:-1}, S.custom[S.custom.length-1])); FOODS.push(nf); BYID[nf.id] = nf;
}

// карточка продукта (количество)
function openFood(f, g, opts={}){
  const st = {g: r1(g), unit:null, meal: opts.meal || (ADD ? ADD.meal : defaultMeal())};
  const units = (f.por||[]).slice();
  if (!units.some(u=>u.u==='шт') && !units.length) units.push({u:'порция', g:100});
  const sh = openSheet(`
    <div class="sheet-head"><h2>${opts.item ? 'Изменить' : 'Сколько?'}</h2><button class="icon-btn ${S.favs.includes(f.id)?'star-on':''}" data-act="fav" data-v="${esc(f.id)}" aria-label="В избранное">${icon('star',19)}</button><button class="icon-btn" data-act="close" aria-label="Закрыть">${icon('x',19,2.4)}</button></div>
    <div class="sheet-body">
      <div class="detail-top">${ftile(f)}<div class="grow"><h3 style="font-size:18px">${esc(f.n)}</h3><div class="small muted">на 100 ${isDrink(f)?'мл':'г'}: ${r0(f.k)} ккал · Б ${fmt1(f.p)} · Ж ${fmt1(f.f)} · У ${fmt1(f.c)}</div></div></div>
      <div class="amount"><button class="stepper" data-r="minus">${icon('minus',22,2.5)}</button><div class="input-unit grow"><input class="input" id="amt" inputmode="decimal" value="${String(st.g).replace('.',',')}"><span>${isDrink(f)?'мл':'г'}</span></div><button class="stepper" data-r="plus">${icon('plus',22,2.5)}</button></div>
      <div class="chips scroll" id="units">${units.map(u => `<button class="chip" data-u="${esc(u.u)}" data-g="${u.g}">1 ${esc(u.u)} · ${u.g} г</button>`).join('')}<button class="chip" data-u="" data-g="100">100 г</button></div>
      <div class="sum" id="sum"></div>
      <div class="seg" id="mealSeg" style="margin-bottom:14px">${MEALS.map(m => `<button data-m="${m.id}" class="${m.id===st.meal?'on':''}">${m.name.replace('Перекусы','Перекус')}</button>`).join('')}</div>
      <button class="btn" id="okBtn">${opts.item ? 'Сохранить' : 'Добавить'}</button>
      ${opts.item ? `<button class="btn danger" id="delBtn" style="margin-top:10px">Удалить из дневника</button>` : ''}
      <div style="height:10px"></div>
    </div>`);
  const amt = $('#amt', sh);
  const draw = () => {
    const m = st.g/100;
    $('#sum', sh).innerHTML = `<div><b>${r0(f.k*m)}</b><small>ккал</small></div><div><b style="color:var(--p)">${fmt1(f.p*m)}</b><small>белки</small></div><div><b style="color:var(--f)">${fmt1(f.f*m)}</b><small>жиры</small></div><div><b style="color:var(--c)">${fmt1(f.c*m)}</b><small>углев.</small></div>`;
    sh.querySelectorAll('#units .chip').forEach(c => c.classList.toggle('on', st.unit===c.dataset.u && c.dataset.u!==''));
  };
  amt.addEventListener('input', () => { st.g = Math.max(0, parseFloat(amt.value.replace(',','.'))||0); st.unit = null; draw(); });
  amt.addEventListener('focus', () => amt.select());
  sh.querySelectorAll('.stepper').forEach(b => b.addEventListener('click', () => {
    const u = st.unit ? units.find(x=>x.u===st.unit) : null;
    const step = u ? u.g : (st.g >= 100 ? 10 : 5);
    st.g = Math.max(0, r1(st.g + (b.dataset.r==='plus'?step:-step)));
    amt.value = String(st.g).replace('.',','); draw(); haptic();
  }));
  sh.querySelectorAll('#units .chip').forEach(c => c.addEventListener('click', () => {
    const ug = +c.dataset.g;
    if (st.unit === c.dataset.u && c.dataset.u) st.g = r1(st.g + ug); else st.g = ug;
    st.unit = c.dataset.u || null; amt.value = String(st.g).replace('.',','); draw(); haptic();
  }));
  sh.querySelectorAll('#mealSeg button').forEach(b => b.addEventListener('click', () => { st.meal = b.dataset.m; sh.querySelectorAll('#mealSeg button').forEach(x => x.classList.toggle('on', x===b)); }));
  $('#okBtn', sh).addEventListener('click', () => {
    if (!st.g) return toast('Укажи количество');
    const u = st.unit ? units.find(x=>x.u===st.unit) : null;
    const label = u && Math.abs(st.g/u.g - Math.round(st.g/u.g*10)/10) < 0.01 ? `${fmt1(st.g/u.g)} ${u.u} · ${r0(st.g)} г` : '';
    if (opts.item){
      const it = opts.item; it.g = st.g; it.m = st.meal; it.u = label; save();
      toast('Сохранено'); closeSheet(sh); render();
    } else if (opts.onPick){
      opts.onPick(st.g, label); closeSheet(sh);
    } else {
      persistOff(f);
      addItem(UI.date, f, st.g, st.meal, label); haptic();
      toast(`+${r0(f.k*st.g/100)} ккал · ${f.n}`);
      closeSheet(sh);
      if (ADD){ const q = $('#q'); if (q){ q.value=''; ADD.q=''; renderAddBody(); } }
      else render();
    }
  });
  const del = $('#delBtn', sh);
  if (del) del.addEventListener('click', () => {
    const d = ensureDay(UI.date); d.items = d.items.filter(i => i !== opts.item); save();
    toast('Удалено'); closeSheet(sh); render();
  });
  draw();
}
function itemAsFood(it){
  return BYID[it.fid] || mkFood({id:it.fid||'tmp', n:it.n, syn:'', k:it.k, p:it.p, f:it.f, c:it.c, cat:'custom', por:[]});
}

// свой продукт: вручную или по фото этикетки
function openCustom(prefill={}){
  const name = prefill.n || (ADD && ADD.ps ? ADD.ps.query : '') || '';
  const st = {basis:'100', lang: S.ocrLang || 'auto'};
  const sh = openSheet(`
    <div class="sheet-head"><h2>Свой продукт</h2><button class="icon-btn" data-act="close" aria-label="Закрыть">${icon('x',19,2.4)}</button></div>
    <div class="sheet-body">
      <div class="scan-opts">
        <button class="scan-opt" data-scan="camera">${tile('camera','#8fe0d3','#1d8a80')}<div><b>Сфотографировать</b><br><small>Этикетку «пищевая ценность» — цифры подставятся сами</small></div></button>
        <button class="scan-opt" data-scan="gallery">${tile('image','#b4c1ff','#5d6bd4')}<div><b>Из галереи</b><br><small>Если фото этикетки уже есть</small></div></button>
      </div>
      <input type="file" accept="image/*" capture="environment" id="fCam" hidden><input type="file" accept="image/*" id="fGal" hidden>
      <div class="field"><label>Язык этикетки</label><div class="chips scroll" id="ocrL">${OCR_LANGS.map(l => `<button class="chip ${st.lang===l[0]?'on':''}" data-l="${l[0]}">${l[1]}</button>`).join('')}</div></div>
      <div id="scanBox"></div>
      <div class="section-label">Данные продукта</div>
      <div class="field"><label>Название</label><input class="input" id="cN" value="${esc(name)}" placeholder="Например: Сырок Б.Ю. Александров"></div>
      <div class="field"><label>Значения на упаковке указаны</label><div class="seg" id="cB"><button data-v="100" class="on">на 100 г</button><button data-v="part">на порцию / упаковку</button></div></div>
      <div class="field hidden" id="cPartF"><label>Вес этой порции / упаковки, г</label><input class="input" id="cPart" inputmode="decimal" placeholder="Например: 45"></div>
      <div class="grid2">
        <div class="field"><label>Калории, ккал</label><input class="input" id="cK" inputmode="decimal" placeholder="0"></div>
        <div class="field"><label>Белки, г</label><input class="input" id="cP" inputmode="decimal" placeholder="0"></div>
        <div class="field"><label>Жиры, г</label><input class="input" id="cF" inputmode="decimal" placeholder="0"></div>
        <div class="field"><label>Углеводы, г</label><input class="input" id="cC" inputmode="decimal" placeholder="0"></div>
      </div>
      <div class="field"><label>Вес 1 штуки или упаковки, г (необязательно)</label><input class="input" id="cU" inputmode="decimal" placeholder="Например: 45"></div>
      <p class="tiny faint" id="cHint"></p>
      <button class="btn" id="cSave">Сохранить и указать сколько съел</button><div style="height:10px"></div>
    </div>`, {full:true});
  const q = id => sh.querySelector('#'+id);
  const v = id => parseFloat((q(id).value||'').replace(',','.'))||0;
  const setV = (id, val) => { if (val==null) return; q(id).value = String(r1(val)).replace('.',','); q(id).classList.add('found'); };
  const hint = () => { const k = v('cP')*4+v('cF')*9+v('cC')*4; q('cHint').textContent = k ? `По БЖУ выходит ≈ ${r0(k)} ккал${st.basis==='100'?' на 100 г':''}` : ''; };
  ['cP','cF','cC'].forEach(id => q(id).addEventListener('input', hint));
  sh.querySelectorAll('.input').forEach(i => i.addEventListener('input', () => i.classList.remove('found')));
  const setBasis = b => { st.basis = b; sh.querySelectorAll('#cB button').forEach(x => x.classList.toggle('on', x.dataset.v===b)); q('cPartF').classList.toggle('hidden', b==='100'); hint(); };
  sh.querySelectorAll('#cB button').forEach(b => b.addEventListener('click', () => setBasis(b.dataset.v)));
  sh.querySelectorAll('#ocrL .chip').forEach(c => c.addEventListener('click', () => { st.lang = c.dataset.l; S.ocrLang = st.lang; save(); sh.querySelectorAll('#ocrL .chip').forEach(x => x.classList.toggle('on', x===c)); }));
  sh.querySelector('[data-scan=camera]').addEventListener('click', () => q('fCam').click());
  sh.querySelector('[data-scan=gallery]').addEventListener('click', () => q('fGal').click());
  // рамка: выделить только табличку «пищевая ценность»
  const onFile = async e => {
    const file = e.target.files[0]; e.target.value = ''; if (!file) return;
    const box = q('scanBox'); let src = URL.createObjectURL(file);
    const R = {x:.06, y:.06, w:.88, h:.88};
    const draw = () => { const r = q('cRect'); if (r) Object.assign(r.style, {left:R.x*100+'%', top:R.y*100+'%', width:R.w*100+'%', height:R.h*100+'%'}); };
    const view = () => {
      box.innerHTML = `<div class="crop-wrap"><div class="crop" id="cBox"><img id="cImg" src="${src}" alt=""><div class="crop-rect" id="cRect"><i data-h="tl"></i><i data-h="tr"></i><i data-h="bl"></i><i data-h="br"></i></div></div></div>
        <p class="hint">Выдели рамкой только табличку с цифрами — так распознавание намного точнее</p>
        <div class="row" style="margin-bottom:14px"><button class="btn ghost small" id="cRot">${icon('rotate-ccw',16)} Повернуть</button><button class="btn small" id="cGo" style="flex:1">${icon('scan-line',17)} Распознать</button></div>`;
      draw();
      const sb = box.closest('.sheet-body'); if (sb) setTimeout(() => sb.scrollTo({top: box.getBoundingClientRect().top - sb.getBoundingClientRect().top + sb.scrollTop - 8, behavior:'smooth'}), 60);
      const cb = q('cBox'); let drag = null;
      cb.addEventListener('pointerdown', ev => {
        const h = ev.target.dataset.h || (ev.target.id === 'cRect' ? 'move' : null); if (!h) return;
        ev.preventDefault(); cb.setPointerCapture(ev.pointerId);
        drag = {h, x0:ev.clientX, y0:ev.clientY, r:Object.assign({}, R), W:cb.clientWidth, H:cb.clientHeight};
      });
      cb.addEventListener('pointermove', ev => {
        if (!drag) return; const dx = (ev.clientX-drag.x0)/drag.W, dy = (ev.clientY-drag.y0)/drag.H, o = drag.r, m = .08;
        if (drag.h === 'move'){ R.x = Math.min(Math.max(0, o.x+dx), 1-o.w); R.y = Math.min(Math.max(0, o.y+dy), 1-o.h); }
        else {
          if (drag.h.includes('l')){ const nx = Math.min(Math.max(0, o.x+dx), o.x+o.w-m); R.w = o.w + (o.x-nx); R.x = nx; }
          if (drag.h.includes('r')){ R.w = Math.min(Math.max(m, o.w+dx), 1-o.x); }
          if (drag.h.includes('t')){ const ny = Math.min(Math.max(0, o.y+dy), o.y+o.h-m); R.h = o.h + (o.y-ny); R.y = ny; }
          if (drag.h.includes('b')){ R.h = Math.min(Math.max(m, o.h+dy), 1-o.y); }
        }
        draw();
      });
      const end = () => { drag = null; }; cb.addEventListener('pointerup', end); cb.addEventListener('pointercancel', end);
      q('cRot').addEventListener('click', async () => {
        const img = q('cImg'); const c = document.createElement('canvas'); c.width = img.naturalHeight; c.height = img.naturalWidth;
        const x = c.getContext('2d'); x.translate(c.width, 0); x.rotate(Math.PI/2); x.drawImage(img, 0, 0);
        const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .95)); src = URL.createObjectURL(b);
        Object.assign(R, {x:.06, y:.06, w:.88, h:.88}); view(); haptic();
      });
      q('cGo').addEventListener('click', async () => {
        const img = q('cImg'), W = img.naturalWidth, H = img.naturalHeight;
        const c = document.createElement('canvas'); c.width = Math.round(R.w*W); c.height = Math.round(R.h*H);
        c.getContext('2d').drawImage(img, R.x*W, R.y*H, c.width, c.height, 0, 0, c.width, c.height);
        const crop = await new Promise(r => c.toBlob(r, 'image/png'));
        runScan(crop, c.toDataURL('image/jpeg', .7));
      });
    };
    view();
  };
  const runScan = async (blob, preview) => {
    const box = q('scanBox');
    box.innerHTML = `<img class="photo-prev" src="${preview}" alt=""><div class="scan-state"><div class="spinner"></div><div class="grow"><div id="scS">Готовлю фото…</div><div class="pbar"><i id="scP" style="width:4%"></i></div></div></div>`;
    try {
      const {vals, text} = await scanLabel(blob, st.lang, (t, p) => { const a = q('scS'), b = q('scP'); if (a) a.textContent = t; if (b) b.style.width = Math.round(p*100)+'%'; });
      let msg;
      if (!vals.found){
        msg = `${icon('info',18)} <span>Не получилось прочитать цифры. Проверь язык этикетки, выдели рамкой только табличку и сфотографируй ровно, при хорошем свете — или введи вручную ниже.</span>`;
      } else {
        if (vals.basis === 'serving' && vals.serving){ setBasis('part'); q('cPart').value = vals.serving; }
        else setBasis('100');
        setV('cK', vals.k); setV('cP', vals.p); setV('cF', vals.f); setV('cC', vals.c);
        if (vals.net) q('cU').value = vals.net;
        hint(); haptic();
        msg = `${icon('check',18,2.6)} <span>Распознал ${vals.found} из 4 значений${vals.basis==='serving'&&vals.serving?` (на порцию ${vals.serving} г — пересчитаю на 100 г)`:''}. Подсвеченные поля сверь с этикеткой${q('cN').value.trim()?'':' и впиши название'}.</span>`;
      }
      box.innerHTML = `<img class="photo-prev" src="${preview}" alt=""><div class="scan-state">${msg}</div>
        <details class="ocr-raw"><summary>Что прочитано с фото</summary><pre>${esc(text.trim())}</pre></details>`;
    } catch(err){
      box.innerHTML = `<div class="scan-state">${icon('info',18)} <span>Для распознавания нужен интернет (языковая модель скачивается один раз). Попробуй ещё раз или введи вручную.</span></div>`;
    }
  };
  q('fCam').addEventListener('change', onFile); q('fGal').addEventListener('change', onFile);
  q('cSave').addEventListener('click', () => {
    const n = q('cN').value.trim(); if (!n) { q('cN').focus(); return toast('Введи название', 'info'); }
    const k = v('cK') || (v('cP')*4+v('cF')*9+v('cC')*4);
    if (!k) return toast('Укажи калории или БЖУ', 'info');
    let m = 1;
    if (st.basis === 'part'){ const pg = v('cPart'); if (!pg) { q('cPart').focus(); return toast('Укажи вес порции', 'info'); } m = 100/pg; }
    const unitG = v('cU') || (st.basis==='part' ? v('cPart') : 0);
    const c = {id:'c:'+uid(), n, syn:'', k:r1(k*m), p:r1(v('cP')*m), f:r1(v('cF')*m), c:r1(v('cC')*m), cat:'custom', por: unitG ? [{u:'шт', g:unitG}] : []};
    S.custom.push(c); save(); buildIndex();
    toast('Продукт сохранён'); closeSheet(sh);
    openFood(BYID[c.id], unitG || 100);
  });
}
// только калории
function openQuickKcal(){
  const sh = openSheet(`
    <div class="sheet-head"><h2>Только калории</h2><button class="icon-btn" data-act="close" aria-label="Закрыть">${icon('x',19,2.4)}</button></div>
    <div class="sheet-body">
      <p class="hint" style="margin-top:0">Когда знаешь итог — например, из меню ресторана.</p>
      <div class="field"><label>Что это</label><input class="input" id="qN" placeholder="Ужин в ресторане"></div>
      <div class="field"><label>Ккал</label><input class="input" id="qK" inputmode="decimal" placeholder="650"></div>
      <div class="grid2" style="grid-template-columns:1fr 1fr 1fr">
        <div class="field"><label>Б, г</label><input class="input" id="qP" inputmode="decimal" placeholder="—"></div>
        <div class="field"><label>Ж, г</label><input class="input" id="qF" inputmode="decimal" placeholder="—"></div>
        <div class="field"><label>У, г</label><input class="input" id="qC" inputmode="decimal" placeholder="—"></div>
      </div>
      <button class="btn" id="qSave">Добавить</button><div style="height:10px"></div>
    </div>`);
  const v = id => parseFloat(($('#'+id, sh).value||'').replace(',','.'))||0;
  $('#qSave', sh).addEventListener('click', () => {
    const k = v('qK'); if (!k) return toast('Укажи калории');
    const d = ensureDay(UI.date);
    d.items.push({id:uid(), fid:null, n:$('#qN', sh).value.trim()||'Быстрая запись', cat:'quick', g:100, u:'1 порция', m:ADD?ADD.meal:defaultMeal(), k, p:v('qP'), f:v('qF'), c:v('qC'), t:Date.now()});
    save(); toast(`+${r0(k)} ккал`); closeSheet(sh); if (!ADD) render();
  });
}
// конструктор блюда
function openRecipe(){
  const R = {name:'', ings:[], total:''};
  const sh = openSheet(`
    <div class="sheet-head"><h2>Собрать блюдо</h2><button class="icon-btn" data-act="close" aria-label="Закрыть">${icon('x',19,2.4)}</button></div>
    <div class="sheet-body">
      <p class="hint" style="margin-top:0">Для домашних блюд: добавь ингредиенты — посчитаю БЖУ на 100 г и сохраню рецепт.</p>
      <div class="field"><label>Название блюда</label><input class="input" id="rN" placeholder="Мамин плов"></div>
      <div class="section-label">Ингредиенты</div>
      <div id="rList"></div>
      <div class="search" style="margin:10px 0 4px"><span class="si">${icon('search',20,2.3)}</span><input class="input" id="rQ" placeholder="Добавить: 300 г риса…" autocomplete="off"></div>
      <div id="rRes"></div>
      <div class="field" style="margin-top:12px"><label>Вес готового блюда, г (если знаешь — точнее)</label><input class="input" id="rT" inputmode="decimal" placeholder="авто"></div>
      <div class="sum" id="rSum"></div>
      <button class="btn" id="rSave">Сохранить блюдо</button><div style="height:10px"></div>
    </div>`, {full:true});
  const draw = () => {
    $('#rList', sh).innerHTML = R.ings.length ? R.ings.map((x,i) => `<div class="ing">${ftile(x.f,'sm')}<div class="grow">${esc(x.f.n)}<div class="tiny muted">${r0(x.g)} г · ${r0(x.f.k*x.g/100)} ккал</div></div><button class="icon-btn" data-i="${i}" style="width:34px;height:34px">${icon('x',16,2.4)}</button></div>`).join('') : `<div class="empty-meal">Пока нет ингредиентов</div>`;
    sh.querySelectorAll('#rList [data-i]').forEach(b => b.addEventListener('click', () => { R.ings.splice(+b.dataset.i,1); draw(); }));
    const raw = R.ings.reduce((a,x)=>a+x.g,0), tot = parseFloat(($('#rT',sh).value||'').replace(',','.')) || raw;
    const s = R.ings.reduce((a,x)=>{ const m=x.g/100; a.k+=x.f.k*m; a.p+=x.f.p*m; a.f+=x.f.f*m; a.c+=x.f.c*m; return a; }, {k:0,p:0,f:0,c:0});
    const per = tot ? 100/tot : 0;
    R.per = {k:s.k*per, p:s.p*per, f:s.f*per, c:s.c*per, tot};
    $('#rSum', sh).innerHTML = `<div><b>${r0(R.per.k)}</b><small>ккал/100г</small></div><div><b style="color:var(--p)">${fmt1(R.per.p)}</b><small>белки</small></div><div><b style="color:var(--f)">${fmt1(R.per.f)}</b><small>жиры</small></div><div><b style="color:var(--c)">${fmt1(R.per.c)}</b><small>углев.</small></div>`;
  };
  const rq = $('#rQ', sh);
  rq.addEventListener('input', () => {
    const ps = parseSeg(rq.value); const res = ps.query ? search(ps.query, 6) : [];
    $('#rRes', sh).innerHTML = res.map(r => { const g = gramsFor(r.f, ps); return `<button class="res" data-id="${esc(r.f.id)}" data-g="${g}">${ftile(r.f)}<div class="grow"><div class="nm">${esc(r.f.n)}</div><div class="sub">${r0(g)} г · ${r0(r.f.k*g/100)} ккал</div></div><span class="plus">${icon('plus',18,2.6)}</span></button>`; }).join('');
    sh.querySelectorAll('#rRes .res').forEach(b => b.addEventListener('click', () => { R.ings.push({f:BYID[b.dataset.id], g:+b.dataset.g}); rq.value=''; $('#rRes', sh).innerHTML=''; draw(); haptic(); }));
  });
  $('#rT', sh).addEventListener('input', draw);
  $('#rSave', sh).addEventListener('click', () => {
    const n = $('#rN', sh).value.trim(); if (!n) return toast('Назови блюдо');
    if (!R.ings.length) return toast('Добавь ингредиенты');
    const c = {id:'c:'+uid(), n, syn:'рецепт', k:r1(R.per.k), p:r1(R.per.p), f:r1(R.per.f), c:r1(R.per.c), cat:'dish', por:[{u:'порция', g:300}], recipe:true};
    S.custom.push(c); save(); buildIndex(); toast('Блюдо сохранено'); closeSheet(sh);
    if (ADD) openFood(BYID[c.id], 300);
  });
  draw();
}

// ───────────────────────── история
function dayClass(k){
  const it = day(k).items; if (!it.length) return '';
  const r = totals(it).k / S.goals.kcal;
  return r > 1.1 ? 'over' : r >= 0.85 ? 'ok' : 'low';
}
function renderHistory(){
  const now = new Date();
  if (!UI.histMonth) UI.histMonth = [now.getFullYear(), now.getMonth()];
  const [y, m] = UI.histMonth;
  const first = new Date(y, m, 1), days = new Date(y, m+1, 0).getDate();
  const off = (first.getDay()+6)%7, tk = todayKey();
  const minK = dkey(addDays(now, -KEEP_DAYS));
  let cells = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(w => `<div class="wd">${w}</div>`).join('') + '<div></div>'.repeat(off);
  for (let i=1; i<=days; i++){
    const k = dkey(new Date(y, m, i));
    cells += `<button class="cd ${dayClass(k)} ${k===tk?'today':''} ${k>tk||k<minK?'future':''} ${UI.histSel===k?'sel':''}" data-act="histDay" data-v="${k}" ${k>tk?'disabled':''}>${i}</button>`;
  }
  const canPrev = dkey(new Date(y, m, 0)) >= minK, canNext = y < now.getFullYear() || m < now.getMonth();
  const keys = Object.keys(S.days).filter(k => S.days[k].items.length).sort().reverse();
  const list = keys.slice(0, 60).map(k => {
    const t = totals(S.days[k].items), d = parseKey(k), pct = t.k/S.goals.kcal*100;
    return `<button class="hist-day" data-act="histDay" data-v="${k}"><div class="d"><b>${d.getDate()}</b><small>${MONTHS_G[d.getMonth()].slice(0,3)}</small></div>
      <div class="grow"><div class="row between"><b>${humanDate(k)==='Сегодня'||humanDate(k)==='Вчера'?humanDate(k):WD[d.getDay()]}</b><b>${r0(t.k)} <span class="small muted">ккал</span></b></div>
      <div class="bar" style="margin:7px 0 5px"><i style="width:${Math.min(100,pct)}%;background:${pct>110?'var(--f)':'linear-gradient(90deg,var(--aqua),var(--emerald))'}"></i></div>
      <div class="tiny muted">Б ${r0(t.p)} · Ж ${r0(t.f)} · У ${r0(t.c)} · ${S.days[k].items.length} ${plural(S.days[k].items.length,'запись','записи','записей')}</div></div></button>`;
  }).join('');
  $('#app').innerHTML = `<div class="screen">
    <div class="title-row"><h1>История</h1><span class="badge">хранится 1 год</span></div>
    <div class="card">
      <div class="row between" style="margin-bottom:12px"><button class="icon-btn" data-act="histMonth" data-v="-1" ${canPrev?'':'disabled style="opacity:.3"'}>${icon('chevron-left',20,2.4)}</button><h3 style="text-transform:capitalize">${MONTHS[m]} ${y}</h3><button class="icon-btn" data-act="histMonth" data-v="1" ${canNext?'':'disabled style="opacity:.3"'}>${icon('chevron-right',20,2.4)}</button></div>
      <div class="cal-grid">${cells}</div>
      <div class="legend"><span><i style="background:rgba(69,184,143,.85)"></i>в норме</span><span><i style="box-shadow:inset 0 0 0 1.5px rgba(95,214,200,.6)"></i>меньше нормы</span><span><i style="background:rgba(255,208,138,.6)"></i>больше нормы</span></div>
    </div>
    <div class="card">${list || `<div class="empty-meal" style="text-align:center;padding:20px">Здесь появятся прошлые дни. Начни с сегодняшнего завтрака</div>`}</div>
  </div>`;
  removeFab();
}
function openDaySheet(k){
  const d = day(k), t = totals(d.items);
  const html = MEALS.map(m => { const its = d.items.filter(i=>i.m===m.id); if (!its.length) return ''; return `<div class="section-label">${m.name} · ${r0(totals(its).k)} ккал</div>` + its.map(it => { const tt = itemTot(it); return `<div class="item">${itile(it,'sm')}<div class="grow"><div class="nm">${esc(it.n)}</div><div class="sub">${esc(it.u||r0(it.g)+' г')} · Б ${r0(tt.p)} Ж ${r0(tt.f)} У ${r0(tt.c)}</div></div><span class="k">${r0(tt.k)}</span></div>`; }).join(''); }).join('');
  openSheet(`<div class="sheet-head"><h2>${humanDate(k)}</h2><button class="icon-btn" data-act="close" aria-label="Закрыть">${icon('x',19,2.4)}</button></div>
    <div class="sheet-body">
      <div class="sum"><div><b>${r0(t.k)}</b><small>ккал</small></div><div><b style="color:var(--p)">${r0(t.p)}</b><small>белки</small></div><div><b style="color:var(--f)">${r0(t.f)}</b><small>жиры</small></div><div><b style="color:var(--c)">${r0(t.c)}</b><small>углев.</small></div></div>
      ${d.water ? `<p class="small muted">Вода: ${(d.water/1000).toString().replace('.',',')} л</p>`:''}
      ${html || `<div class="empty-meal" style="text-align:center;padding:16px">В этот день записей нет</div>`}
      <button class="btn" style="margin-top:16px" data-act="openDay" data-v="${k}">${d.items.length?'Открыть и редактировать':'Заполнить этот день'}</button><div style="height:10px"></div>
    </div>`);
}

// ───────────────────────── прогресс
function renderProgress(){
  const G = S.goals, now = new Date();
  const last = n => Array.from({length:n}, (_,i) => dkey(addDays(now, -(n-1-i))));
  const k7 = last(7), k30 = last(30);
  const avg = keys => { const f = keys.filter(k => day(k).items.length); if (!f.length) return null; const s = f.reduce((a,k)=>{ const t=totals(day(k).items); a.k+=t.k;a.p+=t.p;a.f+=t.f;a.c+=t.c; return a; },{k:0,p:0,f:0,c:0}); return {k:s.k/f.length,p:s.p/f.length,f:s.f/f.length,c:s.c/f.length,n:f.length}; };
  const a7 = avg(k7), a30 = avg(k30);
  // серия дней
  let streak = 0; for (let i=0;;i++){ const k = dkey(addDays(now,-i)); if (day(k).items.length) streak++; else if (i===0) continue; else break; if (i>KEEP_DAYS) break; }
  const inNorm = k30.filter(k => dayClass(k)==='ok').length;
  const max = Math.max(G.kcal*1.25, ...k7.map(k => totals(day(k).items).k));
  const bars = k7.map(k => { const v = totals(day(k).items).k; return `<div class="bcol"><div class="b ${v>G.kcal*1.1?'over':''}" style="height:${v/max*100}%"></div><span class="bl">${WD[parseKey(k).getDay()]}</span></div>`; }).join('');
  // вес
  const wk = Object.keys(S.weights).sort();
  const curW = wk.length ? S.weights[wk[wk.length-1]] : S.profile.weight;
  const firstW = wk.length ? S.weights[wk[0]] : S.profile.weight;
  const diff = curW - firstW;
  const tgt = S.profile.target;
  $('#app').innerHTML = `<div class="screen">
    <div class="title-row"><h1>Прогресс</h1></div>
    <div class="stat-grid">
      <div class="stat">${tile('flame','#ffc07a','#e0663a','sm')}<b>${streak}</b><small>${plural(streak,'день','дня','дней')} подряд с записями</small></div>
      <div class="stat">${tile('trophy','#ffe08a','#d99a2a','sm')}<b>${inNorm}<span class="small muted"> / 30</span></b><small>дней в норме за месяц</small></div>
      <div class="stat">${tile('chart-line','#a6f5e6','#2fa58a','sm')}<b>${a7?r0(a7.k):'—'}</b><small>ккал в среднем за 7 дней</small></div>
      <div class="stat">${tile('calendar-days','#b4c1ff','#5d6bd4','sm')}<b>${a30?r0(a30.k):'—'}</b><small>ккал в среднем за 30 дней</small></div>
    </div>
    <div class="card"><div class="row between"><h3>Калории за неделю</h3><span class="tiny muted">норма ${G.kcal}</span></div>
      <div class="bars" style="margin-top:12px"><div class="goal-line" style="bottom:calc(${G.kcal/max*100}% * (130 - 22) / 130 + 22px)"></div>${bars}</div></div>
    <div class="card"><h3 style="margin-bottom:12px">Среднее БЖУ за 7 дней</h3>
      ${a7 ? [['Белки',a7.p,G.p,'var(--p)'],['Жиры',a7.f,G.f,'var(--f)'],['Углеводы',a7.c,G.c,'var(--c)']].map(([l,v,g,c]) => `<div style="margin-bottom:12px"><div class="row between small" style="margin-bottom:6px"><span class="muted">${l}</span><span><b>${r0(v)}</b> <span class="muted">/ ${g} г</span></span></div><div class="bar"><i style="width:${Math.min(100,v/g*100)}%;background:${c}"></i></div></div>`).join('') : `<div class="empty-meal">Добавь еду хотя бы за один день</div>`}
    </div>
    <div class="card"><div class="row between" style="margin-bottom:8px"><div><h3>Вес</h3><div class="small muted">${fmt1(curW)} кг ${wk.length>1?`· ${diff>0?'+':''}${fmt1(diff)} кг с начала`:''}${tgt?` · цель ${fmt1(tgt)} кг`:''}</div></div><button class="btn small" data-act="addWeight">${icon('plus',16,2.6)} Вес</button></div>
      ${weightChart(wk)}</div>
  </div>`;
  removeFab();
}
function weightChart(wk){
  if (wk.length < 2) return `<div class="note">Записывай вес раз в несколько дней (лучше утром натощак) — здесь появится график.</div>`;
  const pts = wk.slice(-60).map(k => ({k, v:S.weights[k]}));
  const W = 340, H = 170, P = {l:30, r:10, t:12, b:22};
  const vs = pts.map(p=>p.v); if (S.profile.target) vs.push(S.profile.target);
  let mn = Math.min(...vs), mx = Math.max(...vs); if (mx-mn < 2){ mn -= 1; mx += 1; }
  const t0 = parseKey(pts[0].k).getTime(), t1 = parseKey(pts[pts.length-1].k).getTime() || t0+1;
  const X = k => P.l + (parseKey(k).getTime()-t0)/Math.max(1,t1-t0)*(W-P.l-P.r);
  const Y = v => P.t + (mx-v)/(mx-mn)*(H-P.t-P.b);
  const line = pts.map((p,i)=>(i?'L':'M')+X(p.k).toFixed(1)+' '+Y(p.v).toFixed(1)).join(' ');
  const area = line + ` L${X(pts[pts.length-1].k).toFixed(1)} ${H-P.b} L${X(pts[0].k).toFixed(1)} ${H-P.b} Z`;
  const yt = [mx, (mx+mn)/2, mn].map(v => `<text x="2" y="${Y(v)+3}">${Math.round(v)}</text><line x1="${P.l}" x2="${W-P.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="rgba(255,255,255,.07)"/>`).join('');
  const d0 = parseKey(pts[0].k), d1 = parseKey(pts[pts.length-1].k);
  const tg = S.profile.target ? `<line x1="${P.l}" x2="${W-P.r}" y1="${Y(S.profile.target)}" y2="${Y(S.profile.target)}" stroke="#ffd08a" stroke-dasharray="4 4" opacity=".7"/>` : '';
  return `<svg class="chart" viewBox="0 0 ${W} ${H}"><defs><linearGradient id="wg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3fb7a8" stop-opacity=".35"/><stop offset="1" stop-color="#3fb7a8" stop-opacity="0"/></linearGradient></defs>
    ${yt}${tg}<path d="${area}" fill="url(#wg)"/><path d="${line}" fill="none" stroke="#5cc9ba" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${pts.map(p=>`<circle cx="${X(p.k)}" cy="${Y(p.v)}" r="3" fill="#061f24" stroke="#5cc9ba" stroke-width="2"/>`).join('')}
    <text x="${P.l}" y="${H-5}">${d0.getDate()} ${MONTHS_G[d0.getMonth()].slice(0,3)}</text><text x="${W-P.r}" y="${H-5}" text-anchor="end">${d1.getDate()} ${MONTHS_G[d1.getMonth()].slice(0,3)}</text></svg>`;
}
function openWeight(){
  const last = Object.keys(S.weights).sort().pop();
  const sh = openSheet(`<div class="sheet-head"><h2>Записать вес</h2><button class="icon-btn" data-act="close" aria-label="Закрыть">${icon('x',19,2.4)}</button></div>
    <div class="sheet-body"><div class="field"><label>Вес сегодня</label><div class="input-unit"><input class="input" id="wv" inputmode="decimal" value="${String(last?S.weights[last]:S.profile.weight).replace('.',',')}" style="font-size:24px;font-weight:700;text-align:center"><span>кг</span></div></div>
    <label class="row small muted" style="margin:4px 4px 16px;gap:10px"><input type="checkbox" id="wr" checked style="width:20px;height:20px;accent-color:#45b88f"> Пересчитать норму под новый вес</label>
    <button class="btn" id="wsave">Сохранить</button><div style="height:10px"></div></div>`);
  const inp = $('#wv', sh); setTimeout(()=>{ inp.focus(); inp.select(); }, 300);
  $('#wsave', sh).addEventListener('click', () => {
    const v = parseFloat(inp.value.replace(',','.')); if (!(v>=30 && v<=300)) return toast('Проверь вес');
    S.weights[todayKey()] = r1(v); S.profile.weight = r1(v);
    if ($('#wr', sh).checked && !S.goalsManual) S.goals = calcGoals(S.profile);
    save(); toast('Вес записан'); closeSheet(sh); render();
  });
}

// ───────────────────────── профиль
function renderProfile(){
  const P = S.profile, G = S.goals;
  const daysN = Object.values(S.days).filter(d=>d.items.length).length;
  let bytes = 0; try { bytes = (localStorage.getItem(KEY)||'').length*2; } catch(e){}
  const bmi = P.weight/Math.pow(P.height/100,2);
  const bmiT = bmi<18.5?'ниже нормы':bmi<25?'норма':bmi<30?'избыточный':'ожирение';
  $('#app').innerHTML = `<div class="screen">
    <div class="title-row"><div class="row"><div class="avatar">${esc(P.name[0]||'?').toUpperCase()}</div><div><h1 style="font-size:24px">${esc(P.name)}</h1><div class="small muted">${P.sex==='m'?'Мужчина':'Женщина'} · ${P.age} ${plural(P.age,'год','года','лет')} · ${P.height} см · ${fmt1(P.weight)} кг</div></div></div></div>
    <div class="card"><div class="row between" style="margin-bottom:12px"><h3>Дневная норма</h3>${S.goalsManual?'<span class="badge">своя</span>':''}</div>
      <div class="sum" style="margin:0"><div><b>${G.kcal}</b><small>ккал</small></div><div><b style="color:var(--p)">${G.p}</b><small>белки</small></div><div><b style="color:var(--f)">${G.f}</b><small>жиры</small></div><div><b style="color:var(--c)">${G.c}</b><small>углев.</small></div></div>
      <p class="tiny muted" style="margin:10px 2px 0">ИМТ ${fmt1(bmi)} — ${bmiT} · Цель: ${GOALS.find(g=>g.id===P.goal).t.toLowerCase()} · ${ACT[P.activity].t.toLowerCase()} активность</p></div>
    <div class="card" style="padding:4px 16px">
      <button class="list-row" data-act="editProfile">${tile('user-round','#a6f5e6','#2fa58a','sm')}<div><b>Мои данные и цель</b><div class="tiny muted">Пересчитать норму</div></div><span class="chev">${icon('chevron-right',18,2.2)}</span></button>
      <button class="list-row" data-act="editGoals">${tile('target','#ffb58f','#cc6646','sm')}<div><b>Задать норму вручную</b><div class="tiny muted">Если тебе её посчитал тренер или врач</div></div><span class="chev">${icon('chevron-right',18,2.2)}</span></button>
      <button class="list-row" data-act="addWeight">${tile('scale','#b4c1ff','#5d6bd4','sm')}<div><b>Записать вес</b></div><span class="chev">${icon('chevron-right',18,2.2)}</span></button>
      <button class="list-row" data-act="myFoods">${tile('star','#ffe08a','#d99a2a','sm')}<div><b>Мои продукты и блюда</b><div class="tiny muted">${S.custom.length} ${plural(S.custom.length,'продукт','продукта','продуктов')}</div></div><span class="chev">${icon('chevron-right',18,2.2)}</span></button>
    </div>
    <div class="card" style="padding:4px 16px">
      <button class="list-row" data-act="share">${tile('share-2','#8fd0ff','#3b7fc4','sm')}<div><b>Поделиться приложением</b><div class="tiny muted">У каждого — свой личный дневник</div></div><span class="chev">${icon('chevron-right',18,2.2)}</span></button>
      <button class="list-row" data-act="install">${tile('smartphone','#c3d6f7','#7189c2','sm')}<div><b>Установить на iPhone</b><div class="tiny muted">Иконка на главном экране, работает офлайн</div></div><span class="chev">${icon('chevron-right',18,2.2)}</span></button>
      <button class="list-row" data-act="export">${tile('download','#a6eaae','#3f9f60','sm')}<div><b>Сохранить резервную копию</b><div class="tiny muted">Файл со всеми данными</div></div><span class="chev">${icon('chevron-right',18,2.2)}</span></button>
      <button class="list-row" data-act="import">${tile('upload','#dcc8aa','#94775a','sm')}<div><b>Восстановить из копии</b></div><span class="chev">${icon('chevron-right',18,2.2)}</span></button>
    </div>
    <div class="card"><p class="small muted" style="margin:0">Записей: ${daysN} ${plural(daysN,'день','дня','дней')} · история хранится 365 дней · занято ${(bytes/1024).toFixed(0)} КБ из ~5 МБ. Данные хранятся только на этом устройстве.</p></div>
    <button class="btn danger" data-act="reset">Удалить все данные</button>
    <p class="tiny faint" style="text-align:center;margin:18px 0">${APP} · база ${(window.FOODS||[]).length} продуктов и блюд + мировая база Open Food Facts</p>
  </div>`;
  removeFab();
}
function openEditProfile(){
  const P = Object.assign({}, S.profile);
  const sh = openSheet(`<div class="sheet-head"><h2>Мои данные</h2><button class="icon-btn" data-act="close" aria-label="Закрыть">${icon('x',19,2.4)}</button></div>
    <div class="sheet-body">
      <div class="field"><label>Имя</label><input class="input" id="pN" value="${esc(P.name)}"></div>
      <div class="field"><label>Пол</label><div class="seg" id="pS">${[['f','Женский'],['m','Мужской']].map(([v,t])=>`<button data-v="${v}" class="${P.sex===v?'on':''}">${t}</button>`).join('')}</div></div>
      <div class="grid2" style="grid-template-columns:1fr 1fr 1fr">
        <div class="field"><label>Возраст</label><input class="input" id="pA" inputmode="numeric" value="${P.age}"></div>
        <div class="field"><label>Рост, см</label><input class="input" id="pH" inputmode="decimal" value="${P.height}"></div>
        <div class="field"><label>Вес, кг</label><input class="input" id="pW" inputmode="decimal" value="${String(P.weight).replace('.',',')}"></div>
      </div>
      <div class="field"><label>Активность</label><select class="input" id="pAct">${ACT.map((a,i)=>`<option value="${i}" ${P.activity===i?'selected':''}>${a.e} ${a.t} — ${a.s}</option>`).join('')}</select></div>
      <div class="field"><label>Цель</label><div class="seg" id="pG">${GOALS.map(g=>`<button data-v="${g.id}" class="${P.goal===g.id?'on':''}">${g.t.split(' ')[0]}</button>`).join('')}</div></div>
      <div class="field"><label>Темп</label><div class="seg" id="pP">${[['soft','Мягкий'],['mid','Умеренный'],['fast','Быстрый']].map(([v,t])=>`<button data-v="${v}" class="${(P.pace||'mid')===v?'on':''}">${t}</button>`).join('')}</div></div>
      <div class="field"><label>Желаемый вес, кг</label><input class="input" id="pT" inputmode="decimal" value="${P.target?String(P.target).replace('.',','):''}" placeholder="необязательно"></div>
      <div class="sum" id="pSum"></div>
      <button class="btn" id="pSave">Сохранить и пересчитать</button><div style="height:10px"></div>
    </div>`, {full:true});
  const segBind = (id, k) => sh.querySelectorAll('#'+id+' button').forEach(b => b.addEventListener('click', () => { P[k] = b.dataset.v; sh.querySelectorAll('#'+id+' button').forEach(x=>x.classList.toggle('on', x===b)); draw(); }));
  segBind('pS','sex'); segBind('pG','goal'); segBind('pP','pace');
  const num = id => parseFloat(($('#'+id, sh).value||'').replace(',','.'));
  const read = () => { P.name = $('#pN',sh).value.trim()||P.name; P.age = num('pA'); P.height = num('pH'); P.weight = num('pW'); P.activity = +$('#pAct',sh).value; P.target = num('pT')||null; };
  const draw = () => { read(); if (!validBody(P)) { $('#pSum',sh).innerHTML=''; return; } const g = calcGoals(P); $('#pSum', sh).innerHTML = `<div><b>${g.kcal}</b><small>ккал</small></div><div><b style="color:var(--p)">${g.p}</b><small>белки</small></div><div><b style="color:var(--f)">${g.f}</b><small>жиры</small></div><div><b style="color:var(--c)">${g.c}</b><small>углев.</small></div>`; };
  sh.querySelectorAll('input,select').forEach(i => i.addEventListener('input', draw));
  $('#pSave', sh).addEventListener('click', () => {
    read(); if (!validBody(P)) return toast('Проверь возраст, рост и вес');
    if (P.weight !== S.profile.weight) S.weights[todayKey()] = r1(P.weight);
    S.profile = P; S.goals = calcGoals(P); S.goalsManual = false; save();
    toast('Норма пересчитана'); closeSheet(sh); render();
  });
  draw();
}
function openEditGoals(){
  const G = S.goals;
  const sh = openSheet(`<div class="sheet-head"><h2>Своя норма</h2><button class="icon-btn" data-act="close" aria-label="Закрыть">${icon('x',19,2.4)}</button></div>
    <div class="sheet-body">
      <div class="field"><label>Калории</label><input class="input" id="gK" inputmode="numeric" value="${G.kcal}"></div>
      <div class="grid2" style="grid-template-columns:1fr 1fr 1fr">
        <div class="field"><label>Белки, г</label><input class="input" id="gP" inputmode="numeric" value="${G.p}"></div>
        <div class="field"><label>Жиры, г</label><input class="input" id="gF" inputmode="numeric" value="${G.f}"></div>
        <div class="field"><label>Углев., г</label><input class="input" id="gC" inputmode="numeric" value="${G.c}"></div>
      </div>
      <div class="field"><label>Вода, мл</label><input class="input" id="gW" inputmode="numeric" value="${G.water}"></div>
      <p class="tiny muted" id="gHint"></p>
      <button class="btn" id="gSave">Сохранить</button>
      <button class="btn ghost" id="gAuto" style="margin-top:10px">Вернуть автоматический расчёт</button><div style="height:10px"></div>
    </div>`);
  const v = id => +($('#'+id, sh).value||'').replace(',','.')||0;
  const hint = () => { $('#gHint', sh).textContent = `По БЖУ получается ${r0(v('gP')*4+v('gF')*9+v('gC')*4)} ккал`; };
  ['gP','gF','gC'].forEach(id => $('#'+id, sh).addEventListener('input', hint)); hint();
  $('#gSave', sh).addEventListener('click', () => {
    if (v('gK') < 800) return toast('Слишком мало калорий');
    S.goals = Object.assign({}, G, {kcal:v('gK'), p:v('gP'), f:v('gF'), c:v('gC'), water:v('gW')||G.water}); S.goalsManual = true; save();
    toast('Норма сохранена'); closeSheet(sh); render();
  });
  $('#gAuto', sh).addEventListener('click', () => { S.goals = calcGoals(S.profile); S.goalsManual = false; save(); toast('Норма пересчитана'); closeSheet(sh); render(); });
}
function openMyFoods(){
  const draw = sh => {
    $('#mf', sh).innerHTML = S.custom.length ? S.custom.slice().reverse().map(c => `<div class="ing">${ftile(c,'sm')}<div class="grow">${esc(c.n)}<div class="tiny muted">${r0(c.k)} ккал · Б ${fmt1(c.p)} Ж ${fmt1(c.f)} У ${fmt1(c.c)} на 100 г${c.recipe?' · рецепт':''}</div></div><button class="icon-btn" data-del="${esc(c.id)}" style="width:34px;height:34px">${icon('x',16,2.4)}</button></div>`).join('') : `<div class="empty-meal">Пока пусто. Свои продукты и блюда создаются в окне «Добавить».</div>`;
    sh.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => { if (!confirm('Удалить продукт из своей базы? Записи в дневнике останутся.')) return; S.custom = S.custom.filter(c => c.id !== b.dataset.del); S.favs = S.favs.filter(x => x!==b.dataset.del); save(); buildIndex(); draw(sh); }));
  };
  const sh = openSheet(`<div class="sheet-head"><h2>Мои продукты</h2><button class="icon-btn" data-act="close" aria-label="Закрыть">${icon('x',19,2.4)}</button></div>
    <div class="sheet-body"><div class="chips" style="margin-bottom:10px"><button class="chip" data-act="customFood">${icon('plus',16)} Продукт</button><button class="chip" data-act="recipe">${icon('chef-hat',16)} Блюдо</button></div><div id="mf"></div><div style="height:10px"></div></div>`, {onClose:()=>render()});
  draw(sh);
}
function openInstall(){
  openSheet(`<div class="sheet-head"><h2>На главный экран</h2><button class="icon-btn" data-act="close" aria-label="Закрыть">${icon('x',19,2.4)}</button></div>
    <div class="sheet-body">
      <div class="feature" style="margin-bottom:10px"><span class="step-n">1</span><div>Открой эту страницу в <b>Safari</b></div></div>
      <div class="feature" style="margin-bottom:10px"><span class="step-n">2</span><div>Нажми кнопку <b>«Поделиться»</b> <span style="display:inline-block;vertical-align:-3px">${icon('share-2',16)}</span> внизу экрана</div></div>
      <div class="feature" style="margin-bottom:10px"><span class="step-n">3</span><div>Выбери <b>«На экран „Домой“»</b></div></div>
      <div class="feature" style="margin-bottom:16px"><span class="step-n">4</span><div>Готово — ${APP} открывается как приложение, на весь экран и без интернета</div></div>
      <p class="note">Данные хранятся в памяти телефона. Время от времени сохраняй резервную копию в профиле — так ничего не потеряется при смене телефона.</p><div style="height:10px"></div>
    </div>`);
}

// ───────────────────────── действия
function removeFab(){ const f = $('.fab'); if (f) f.remove(); }
const A = {
  tab: el => go(el.dataset.v),
  obBack: () => { UI.ob = Math.max(0, UI.ob-1); renderOnboarding(); },
  obSet: el => { const k = el.dataset.k; UI.draft[k] = k==='activity' ? +el.dataset.v : el.dataset.v; renderOnboarding(); haptic(); },
  obNext: () => {
    if (UI.ob < 6){ UI.ob++; renderOnboarding(); window.scrollTo(0,0); return; }
    const p = normDraft(UI.draft);
    S.profile = p; S.goals = calcGoals(p); S.weights[todayKey()] = r1(p.weight); save();
    UI.tab = 'today'; render(); toast(`Добро пожаловать, ${p.name}`);
  },
  pickDay: el => { UI.date = el.dataset.v; renderToday(); },
  weekNav: el => { let d = addDays(parseKey(UI.date), +el.dataset.v); if (dkey(d) > todayKey()) d = new Date(); UI.date = dkey(d); renderToday(); },
  add: el => openAdd(el.dataset.v),
  addMeal: el => { ADD.meal = el.dataset.v; el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b===el)); renderAddBody(); },
  close: () => closeSheet(),
  openFood: el => { const f = BYID[el.dataset.v]; if (f) openFood(f, +el.dataset.g); },
  quickAdd: (el, e) => {
    e.stopPropagation(); const f = BYID[el.dataset.v]; if (!f) return;
    persistOff(f); const g = +el.dataset.g; addItem(UI.date, f, g, ADD.meal, el.dataset.l.includes('·') ? el.dataset.l : ''); haptic();
    toast(`+${r0(f.k*g/100)} ккал · ${f.n}`);
    el.innerHTML = icon('check',18,3); el.classList.add('done');
  },
  multiEdit: el => {
    const r = ADD.multi[+el.dataset.v]; if (!r) return;
    const alts = search(r.ps.query, 10, r.ps.unit);
    const sh = openSheet(`<div class="sheet-head"><h2>Уточнить</h2><button class="icon-btn" data-act="close" aria-label="Закрыть">${icon('x',19,2.4)}</button></div>
      <div class="sheet-body"><p class="hint" style="margin-top:0">«${esc(r.ps.raw)}» — выбери подходящий вариант:</p>
      ${alts.map(a => { const g = gramsFor(a.f, r.ps); return `<button class="res" data-alt="${esc(a.f.id)}" data-g="${g}">${ftile(a.f)}<div class="grow"><div class="nm">${esc(a.f.n)}</div><div class="sub">${esc(amountLabel(a.f, g, r.ps))}</div></div><div class="k">${r0(a.f.k*g/100)}<small>ккал</small></div></button>`; }).join('')}<div style="height:10px"></div></div>`);
    sh.querySelectorAll('[data-alt]').forEach(b => b.addEventListener('click', () => {
      const f = BYID[b.dataset.alt];
      openFood(f, +b.dataset.g, {onPick:(g, l) => { ADD.ovr[r.ps.raw] = {f, g, l}; closeSheet(sh); renderAddBody(); }});
    }));
  },
  addMulti: () => {
    let n = 0, kc = 0;
    ADD.multi.forEach(r => { if (!r.f) return; addItem(UI.date, r.f, r.g, ADD.meal, (r.l||'').includes('·') ? r.l : ''); n++; kc += r.f.k*r.g/100; });
    haptic(); toast(`Добавлено ${n} · +${r0(kc)} ккал`); closeSheet();
  },
  copyMeal: el => {
    const its = day(el.dataset.v).items.filter(i => i.m===ADD.meal); const d = ensureDay(UI.date);
    its.forEach(i => d.items.push(Object.assign({}, i, {id:uid(), t:Date.now()}))); save();
    toast(`Добавлено как вчера · +${r0(totals(its).k)} ккал`); closeSheet();
  },
  customFood: () => openCustom(),
  recipe: () => openRecipe(),
  quickKcal: () => openQuickKcal(),
  offSearch: () => { const q = (ADD.ps && ADD.ps.query) || ADD.q.trim(); if (q) offFetch(q); },
  fav: el => { const id = el.dataset.v; const i = S.favs.indexOf(id); if (i>=0) S.favs.splice(i,1); else { S.favs.unshift(id); const f = BYID[id]; if (f) persistOff(f); } save(); el.classList.toggle('star-on', S.favs.includes(id)); haptic(); toast(S.favs.includes(id)?'В избранном':'Убрано из избранного'); },
  editItem: el => { const it = day(UI.date).items.find(i => i.id===el.dataset.v); if (it) openFood(itemAsFood(it), it.g, {item:it, meal:it.m}); },
  water: el => { const d = ensureDay(UI.date); const i = +el.dataset.v; const full = Math.round((d.water||0)/250); d.water = (i < full ? i : i+1)*250; save(); haptic(); renderToday(); },
  waterMinus: () => { const d = ensureDay(UI.date); d.water = Math.max(0, (d.water||0)-250); save(); renderToday(); },
  histMonth: el => { let [y,m] = UI.histMonth; m += +el.dataset.v; if (m<0){m=11;y--;} if (m>11){m=0;y++;} UI.histMonth=[y,m]; renderHistory(); },
  histDay: el => { UI.histSel = el.dataset.v; openDaySheet(el.dataset.v); },
  openDay: el => { closeAllSheets(); UI.date = el.dataset.v; setTimeout(()=>go('today'), 250); },
  addWeight: () => openWeight(),
  closeDay: el => showVerdict(el.dataset.v),
  editProfile: () => openEditProfile(),
  editGoals: () => openEditGoals(),
  myFoods: () => openMyFoods(),
  install: () => openInstall(),
  share: async () => {
    const url = location.href.split('?')[0].split('#')[0];
    const data = {title:APP, text:'Красивый счётчик калорий и БЖУ — попробуй, у каждого свой дневник', url};
    try { if (navigator.share) { await navigator.share(data); return; } } catch(e){ return; }
    try { await navigator.clipboard.writeText(url); toast('Ссылка скопирована'); } catch(e){ prompt('Скопируй ссылку:', url); }
  },
  export: () => {
    const blob = new Blob([JSON.stringify(S)], {type:'application/json'});
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `backup-${todayKey()}.json`;
    document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    toast('Копия сохранена в «Файлы»');
  },
  import: () => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json';
    inp.onchange = () => { const f = inp.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => {
      try { const d = JSON.parse(rd.result); if (!d.v || !d.days) throw 0; if (!confirm('Заменить текущие данные данными из копии?')) return; S = Object.assign(blank(), d); save(); buildIndex(); prune(); render(); toast('Данные восстановлены'); }
      catch(e){ toast('Это не файл резервной копии'); } }; rd.readAsText(f); };
    inp.click();
  },
  reset: () => { if (!confirm('Удалить профиль, дневник и всю историю? Это нельзя отменить.')) return; localStorage.removeItem(KEY); S = blank(); UI.ob = 0; UI.draft = {}; buildIndex(); removeFab(); render(); },
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
  const fn = A[el.dataset.act]; if (fn) fn(el, e);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'q'){ e.target.blur(); }
  if (e.key === 'Enter' && e.target.id === 'obName' && UI.draft.name){ A.obNext(); }
  if (e.key === 'Escape') closeSheet();
});
// новый день в полночь, когда приложение открыто
let lastToday = todayKey();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && todayKey() !== lastToday){ if (UI.date === lastToday) UI.date = todayKey(); lastToday = todayKey(); prune(); render(); }
});

// ───────────────────────── старт
buildIndex(); prune(); render();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(()=>{});
if (location.hostname === 'localhost') window.__laguna = {S:()=>S, search, parseSeg, splitInput, gramsFor, calcGoals};
})();
