/* Распознавание этикетки «Пищевая ценность» по фото (Tesseract.js, работает в браузере). */
(() => {
'use strict';
const TESS = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
window.OCR_LANGS = [
  ['auto','Русский / English','rus+eng'],
  ['en','English','eng'],
  ['es','Español','spa+eng'],
  ['de','Deutsch','deu+eng'],
  ['ko','한국어','kor+eng'],
  ['zh','中文','chi_sim+eng'],
  ['vi','Tiếng Việt','vie+eng'],
  ['hi','हिन्दी','hin+eng'],
];
let loading = null;
function loadTess(){
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (loading) return loading;
  loading = new Promise((res, rej) => { const s = document.createElement('script'); s.src = TESS; s.onload = () => res(window.Tesseract); s.onerror = () => { loading = null; rej(new Error('net')); }; document.head.appendChild(s); });
  return loading;
}
// уменьшаем, переводим в ч/б и повышаем контраст — так OCR читает заметно лучше
function prep(file){
  return new Promise((res, rej) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      const max = 2000, k = Math.min(1, max/Math.max(img.width, img.height));
      const w = Math.round(img.width*k), h = Math.round(img.height*k);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h);
      const d = x.getImageData(0, 0, w, h), p = d.data;
      let sum = 0; for (let i=0; i<p.length; i+=4){ const g = .299*p[i]+.587*p[i+1]+.114*p[i+2]; p[i]=g; sum+=g; }
      const avg = sum/(p.length/4), dark = avg < 110;           // светлый текст на тёмном — инвертируем
      for (let i=0; i<p.length; i+=4){ let g = p[i]; if (dark) g = 255-g; g = (g-128)*1.45+128; g = g<0?0:g>255?255:g; p[i]=p[i+1]=p[i+2]=g; }
      x.putImageData(d, 0, 0); URL.revokeObjectURL(url);
      c.toBlob(b => res(b), 'image/png');
    };
    img.onerror = () => rej(new Error('img')); img.src = url;
  });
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
  if (tok == null) return [null];
  const v = parseFloat(tok.replace(',', '.')); const out = [];
  if (v <= 100) out.push(v);
  if (/^\d{2,4}$/.test(tok) && /[89]$/.test(tok)) out.push(parseFloat(tok.slice(0,-1)));
  if (!out.length) out.push(null);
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
window.parseLabel = function(raw){
  let t = raw.replace(/\r/g,'').replace(/([\u3000-\u9fff\uac00-\ud7af])[ \t]+(?=[\u3000-\u9fff\uac00-\ud7af])/g,'$1').replace(/\(\s*[gq9]\s*\)/gi,'(g)').replace(/\((\d{1,3})[98]\)/g,'($1g)').replace(/[“”«»"#。]/g,' ').replace(/[|]/g,' ').replace(/(\d)\s*[oOоО](?=\s*[гgr])/g,'$10').replace(/[ \t]+/g,' ');
  const flat = t.replace(/\n/g,' ; ');
  const out = {k: findKcal(flat)};
  const tp = findVal(flat, KW.p), tf = findVal(flat, KW.f, {skipSat:true}), tc = findVal(flat, KW.c);
  let best = null;
  for (const p of cands(tp)) for (const f of cands(tf)) for (const c of cands(tc)){
    let err = 0;
    if (out.k != null && p != null && f != null && c != null) err = Math.abs(out.k - (p*4+f*9+c*4)) / out.k;
    if (!best || err < best.err - 1e-9) best = {p, f, c, err};
  }
  Object.assign(out, {p:best.p, f:best.f, c:best.c});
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
window.scanLabel = async function(file, langKey, onStep){
  onStep && onStep('Готовлю фото…', 0.05);
  const blob = await prep(file);
  onStep && onStep('Загружаю распознавание…', 0.1);
  const T = await loadTess();
  const langs = (OCR_LANGS.find(l => l[0]===langKey) || OCR_LANGS[0])[2];
  const worker = await T.createWorker(langs, 1, {logger: m => {
    if (!onStep) return;
    if (m.status === 'recognizing text') onStep('Читаю этикетку…', 0.35 + m.progress*0.65);
    else if (/load|initializ/.test(m.status)) onStep('Загружаю язык этикетки… (только в первый раз)', 0.1 + (m.progress||0)*0.25);
  }});
  try {
    const {data} = await worker.recognize(blob);
    return {text: data.text, vals: parseLabel(data.text)};
  } finally { worker.terminate(); }
};
})();
