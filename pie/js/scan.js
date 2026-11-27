/* Распознавание этикетки «Пищевая ценность» по фото (Tesseract.js, работает в браузере). */
(() => {
'use strict';
const TESS = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
window.OCR_LANGS = [
  ['auto','Русский + английский','rus+eng'],
  ['en','Английский','eng'],
  ['es','Испанский','spa+eng'],
  ['de','Немецкий','deu+eng'],
  ['ko','Корейский','kor+eng'],
  ['zh','Китайский','chi_sim+eng'],
  ['vi','Вьетнамский','vie+eng'],
  ['hi','Хинди (Индия)','hin+eng'],
];
let loading = null;
function loadTess(){
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (loading) return loading;
  loading = new Promise((res, rej) => { const s = document.createElement('script'); s.src = TESS; s.onload = () => res(window.Tesseract); s.onerror = () => { loading = null; rej(new Error('net')); }; document.head.appendChild(s); });
  return loading;
}
// Подготовка картинки: масштаб под OCR (мелкий текст увеличиваем), ч/б, растяжка контраста; второй вариант — бинаризация Оцу
function loadImg(src){ return new Promise((res, rej) => { const img = new Image(); img.onload = () => res(img); img.onerror = () => rej(new Error('img')); img.src = src; }); }
async function variants(blob){
  const url = URL.createObjectURL(blob); const img = await loadImg(url); URL.revokeObjectURL(url);
  const big = Math.max(img.width, img.height);
  let k = Math.min(2600/big, Math.max(1, 1700/img.width)); if (k > 3) k = 3;
  const w = Math.round(img.width*k), h = Math.round(img.height*k);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h), p = d.data, n = p.length/4;
  const gray = new Uint8ClampedArray(n), hist = new Uint32Array(256);
  for (let i=0, j=0; i<p.length; i+=4, j++){ const g = .299*p[i]+.587*p[i+1]+.114*p[i+2]; gray[j] = g; hist[gray[j]]++; }
  // растяжка контраста по 2% и 98% перцентилям
  let lo = 0, hi = 255, acc = 0;
  for (let v=0; v<256; v++){ acc += hist[v]; if (acc > n*0.02){ lo = v; break; } }
  acc = 0; for (let v=255; v>=0; v--){ acc += hist[v]; if (acc > n*0.02){ hi = v; break; } }
  if (hi - lo < 30){ lo = 0; hi = 255; }
  let mean = 0; for (let j=0; j<n; j++) mean += gray[j]; mean /= n;
  const inv = mean < 110;                                  // светлый текст на тёмном фоне
  const st = new Uint8ClampedArray(n);
  for (let j=0; j<n; j++){ let g = (gray[j]-lo)*255/(hi-lo); if (inv) g = 255-g; st[j] = g; }
  // порог Оцу
  const h2 = new Uint32Array(256); for (let j=0; j<n; j++) h2[st[j]]++;
  let sum = 0; for (let v=0; v<256; v++) sum += v*h2[v];
  let sB = 0, wB = 0, best = 0, thr = 128;
  for (let v=0; v<256; v++){ wB += h2[v]; if (!wB) continue; const wF = n - wB; if (!wF) break; sB += v*h2[v]; const mB = sB/wB, mF = (sum-sB)/wF, between = wB*wF*(mB-mF)*(mB-mF); if (between > best){ best = between; thr = v; } }
  const mk = fn => { const o = x.createImageData(w, h); for (let j=0, i=0; j<n; j++, i+=4){ const g = fn(j); o.data[i]=o.data[i+1]=o.data[i+2]=g; o.data[i+3]=255; } const cc = document.createElement('canvas'); cc.width = w; cc.height = h; cc.getContext('2d').putImageData(o, 0, 0); return cc; };
  return [mk(j => st[j]), mk(j => st[j] > thr ? 255 : 0)];
}
const NUM = '(\\d{1,4}(?:[.,]\\d{1,2})?)';
const KW = {
  k: /(энерг[а-я]*\s*ценн|калорийн|ккал|kcal|energ[a-zíéä]*|brennwert|calor[ií]a?s?|열량|칼로리|에너지|能量|热量|熱量|năng\s*lượng|nang\s*luong|ऊर्जा|कैलोरी)/i,
  p: /(белк[а-я]*|белок|protein[a-z]*|prote[ií]na?s?|eiwei[sß]+|단백질|蛋白质|蛋白|chất\s*đạm|đạm|प्रोटीन)/i,
  f: /(жир[а-я]*|total\s*fat|fat|grasas?|l[ií]pidos|fett|지방|脂肪|chất\s*béo|béo|वसा)/i,
  c: /(углевод[а-я]*|carbohydrate?s?|carbs?|hidratos\s*de\s*carbono|carbohidratos|kohlenhydrate?|탄수화물|碳水化合物|碳水|chất\s*bột\s*đường|bột\s*đường|kार्बोहाइड्रेट|कार्बोहाइड्रेट)/i,
};
const SAT = /(насыщ|saturat|saturad|gesättig|gesattig|포화|饱和|bão\s*hòa|संतृप्त|trans|транс)/i;
function firstNum(str){
  const m = str.match(new RegExp(NUM)); return m ? parseFloat(m[1].replace(',', '.')) : null;
}
function firstTok(str){ const m = str.match(new RegExp(NUM)); return m ? m[1] : null; }
// OCR часто читает «г/g» как 9 или 8: «30g» → «308». Даём оба варианта, выберем по сходимости с калориями
function cands(tok){
  // варианты прочтения с «штрафом»: 0 — как есть, дальше — типичные ошибки OCR
  if (tok == null) return [];
  const out = [], add = (v, pen) => { if (v != null && v >= 0 && v <= 100 && !out.some(o => o.v === v)) out.push({v, pen}); };
  const v = parseFloat(tok.replace(',', '.'));
  // на этикетках почти не бывает двух знаков после запятой: «11.09» — это «11.0g», «4,71» — «4,7 г»
  if (/^\d+[.,]\d{2}$/.test(tok)) add(parseFloat(tok.slice(0,-1).replace(',', '.')), 0);
  add(v, /^\d+[.,]\d{2}$/.test(tok) ? .05 : 0);
  if (/^\d{2,4}$/.test(tok) && /[89]$/.test(tok)) add(parseFloat(tok.slice(0,-1)), .03);     // 30g → 308
  if (/^\d+[.,]\d[89]$/.test(tok)) add(parseFloat(tok.slice(0,-1).replace(',', '.')), .02); // 11.0g → 11.09
  if (/^\d{2,3}$/.test(tok)) add(parseFloat(tok.slice(0,-1) + '.' + tok.slice(-1)), .06);   // 4,7 → 47
  if (/^\d+[.,]\d{2}$/.test(tok)) add(parseFloat(tok.slice(0,-1).replace(',', '.')), .05);   // 3,2 г → 3,21
  return out;
}
function findVal(text, re, opts={}){
  const g = new RegExp(re.source, 'gi'); let m;
  while ((m = g.exec(text))){
    const before = text.slice(Math.max(0, m.index-16), m.index);
    if (opts.skipSat && SAT.test(before + m[0])) continue;
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 40);
    const tok = firstTok(after.replace(/%.*$/,''));
    if (tok != null) return tok;
  }
  return null;
}
function findKcal(text){
  let m = text.match(new RegExp(NUM + '\\s*(ккал|kcal|кал\\b|大卡|千卡|칼로리)', 'i'));
  if (m) return parseFloat(m[1].replace(',', '.'));
  const g = new RegExp(KW.k.source, 'gi'); let km;
  while ((km = g.exec(text))){
    const after = text.slice(km.index + km[0].length, km.index + km[0].length + 60);
    const kj = after.match(new RegExp(NUM + '\\s*(кдж|kj|千焦|킬로줄)', 'i'));
    const kc = after.match(new RegExp(NUM + '\\s*(ккал|kcal|大卡|千卡)', 'i'));
    if (kc) return parseFloat(kc[1].replace(',', '.'));
    if (kj) return Math.round(parseFloat(kj[1].replace(',', '.'))/4.184);
    const v = firstNum(after); if (v != null && v < 1000) return v;
  }
  m = text.match(new RegExp(NUM + '\\s*(кдж|kj|千焦)', 'i'));
  if (m) return Math.round(parseFloat(m[1].replace(',', '.'))/4.184);
  return null;
}
// выбираем сочетание Б/Ж/У (и ккал), которое лучше всего сходится по формуле 4·Б + 9·Ж + 4·У
function pickBest(kcals, C){
  const ks = [...new Set(kcals.filter(k => k != null))];
  const L = x => C[x].length ? C[x] : [{v:null, pen:0}];
  let best = null;
  for (const k of (ks.length ? ks : [null])) for (const p of L('p')) for (const f of L('f')) for (const c of L('c')){
    let err = (p.pen + f.pen + c.pen) - ((p.sup||0) + (f.sup||0) + (c.sup||0));
    if (k != null && p.v != null && f.v != null && c.v != null) err += Math.abs(k - (p.v*4 + f.v*9 + c.v*4)) / k;
    if (!best || err < best.err - 1e-9) best = {k, p:p.v, f:f.v, c:c.v, err};
  }
  return best;
}
window.parseLabel = function(raw){
  let t = raw.replace(/\r/g,'').replace(/([\u3000-\u9fff\uac00-\ud7af])[ \t]+(?=[\u3000-\u9fff\uac00-\ud7af])/g,'$1').replace(/\(\s*[gq9]\s*\)/gi,'(g)').replace(/\((\d{1,3})[98]\)/g,'($1g)').replace(/[“”«»"#。]/g,' ').replace(/[|]/g,' ').replace(/(\d)\s*[oOоО](?=\s*[гgr])/g,'$10').replace(/[ \t]+/g,' ');
  const flat = t.replace(/\n/g,' ; ');
  // латинский «двойник» текста: OCR в режиме рус+англ путает похожие буквы (Рrotein → Рго\ет)
  const LAT = {'А':'A','В':'B','Е':'E','К':'K','М':'M','Н':'H','О':'O','Р':'P','С':'C','Т':'T','Х':'X','а':'a','е':'e','о':'o','р':'p','с':'c','у':'y','х':'x','г':'r','к':'k','т':'t','п':'n','і':'i'};
  const lat = flat.replace(/[А-яі]/g, ch => LAT[ch] || ch);
  const FZ = {p:/(pr[o0].{0,3}e\S*)/i, f:/(\bf[a@]t\b|\bfat)/i, c:/(carb\S*|c[a@]rbo\S*)/i, k:/(energ\S*|kca[l1])/i};
  const tryTok = (x, opts) => findVal(flat, KW[x], opts) ?? findVal(lat, KW[x], opts) ?? findVal(lat, FZ[x], opts);
  const out = {k: findKcal(flat) ?? findKcal(lat)};
  out.tok = {p: tryTok('p'), f: tryTok('f', {skipSat:true}), c: tryTok('c')};
  const pick = pickBest([out.k], {p:cands(out.tok.p), f:cands(out.tok.f), c:cands(out.tok.c)});
  Object.assign(out, {p:pick.p, f:pick.f, c:pick.c});
  // основа: на 100 г или на порцию
  const per100 = /(100\s*(г|гр|g|gr|ml|мл|克|毫升|그램)\b|100g|100 g|per 100|на 100|pro 100|por 100|每100|100\s*g당|trong 100)/i.test(flat);
  const sm = flat.match(new RegExp('(serving\\s*size|порци[а-я]*|porci[oó]n|portion|1회\\s*제공량|每份|khẩu\\s*phần|सर्विंग)[^;]{0,40}?' + NUM + '\\s*(г|g|гр|克|ml|мл)', 'i'));
  const nm = flat.match(new RegExp('(масса\\s*нетто|нетто|вес|net\\s*w(?:eigh)?t|peso\\s*neto|nettogewicht|füllmenge|총\\s*내용량|内容量|净含量|khối\\s*lượng\\s*tịnh|शुद्ध\\s*वजन)[^;]{0,30}?' + NUM + '\\s*(г|g|гр|克|ml|мл|kg|кг)', 'i'));
  out.serving = sm ? parseFloat(sm[2].replace(',','.')) : null;
  out.net = nm ? parseFloat(nm[2].replace(',','.')) * (/kg|кг/i.test(nm[3]) ? 1000 : 1) : null;
  out.basis = per100 ? '100' : (out.serving ? 'serving' : '100');
  if (out.k == null && out.p != null && out.f != null && out.c != null) out.k = Math.round(out.p*4 + out.f*9 + out.c*4);
  if (out.k != null && out.k > 950) out.k = null;
  out.found = ['k','p','f','c'].filter(x => out[x] != null).length;
  return out;
};
function score(v){
  let sc = v.found*10;
  if (v.found === 4 && v.k){ const e = Math.abs(v.k - (v.p*4+v.f*9+v.c*4))/v.k; sc += e < .12 ? 8 : e < .25 ? 3 : -4; }
  return sc;
}
// Несколько проходов с разной подготовкой и разметкой страницы — берём лучший, недостающее добираем из остальных
window.scanLabel = async function(blob, langKey, onStep){
  const step = (t, p) => onStep && onStep(t, p);
  step('Готовлю фото…', 0.04);
  const imgs = await variants(blob);
  step('Загружаю распознавание…', 0.08);
  const T = await loadTess();
  const langs = (OCR_LANGS.find(l => l[0]===langKey) || OCR_LANGS[0])[2];
  let pass = 0; const PASSES = [[0,'6'],[1,'6'],[0,'4'],[1,'11']];
  const worker = await T.createWorker(langs, 1, {logger: m => {
    if (m.status === 'recognizing text') step(`Читаю этикетку… проход ${pass+1}`, 0.3 + (pass + m.progress)/PASSES.length*0.7);
    else if (/load|initializ/.test(m.status)) step('Загружаю язык этикетки (только в первый раз)…', 0.08 + (m.progress||0)*0.2);
  }});
  const results = [];
  try {
    await worker.setParameters({preserve_interword_spaces:'1'});
    for (; pass < PASSES.length; pass++){
      const [vi, psm] = PASSES[pass];
      await worker.setParameters({tessedit_pageseg_mode: psm});
      const {data} = await worker.recognize(imgs[vi]);
      const vals = parseLabel(data.text);
      results.push({text: data.text, vals, sc: score(vals)});
      if (vals.found === 4 && score(vals) >= 48) break;     // уверенный результат — дальше не мучаем
    }
  } finally { worker.terminate(); }
  results.sort((a, b) => b.sc - a.sc);
  const best = results[0], v = Object.assign({}, best.vals);
  // голосование проходов: значение, прочитанное несколько раз одинаково, получает бонус
  const C = {p:[], f:[], c:[]};
  for (const x of ['p','f','c']) for (const r of results) for (const cd of cands(r.vals.tok[x])){
    const e = C[x].find(o => o.v === cd.v); if (e){ e.sup = (e.sup||0) + .015; e.pen = Math.min(e.pen, cd.pen); } else C[x].push(Object.assign({}, cd));
  }
  const kc = results.map(r => r.vals.k);
  const pb = pickBest(kc, C);
  if (pb){ for (const x of ['k','p','f','c']) if (pb[x] != null) v[x] = pb[x]; }
  for (const r of results.slice(1)) for (const key of ['serving','net']) if (v[key] == null && r.vals[key] != null) v[key] = r.vals[key];
  if (v.basis !== 'serving' && results.some(r => r.vals.basis === 'serving') && !results.some(r => /100/.test(r.text))) v.basis = 'serving';
  v.found = ['k','p','f','c'].filter(x => v[x] != null).length;
  return {text: best.text, vals: v};
};
})();
