// Персонаж, NPC, Полина, транспорт, причёски, шляпы
import { rr, fillRR, softShadow, rimLight, tileHash, shade } from './sprite-utils.js';

// ============================================================
//  Персонажи в стиле «Акварель».
//  Всё рисуется в «единичном» пространстве: начало координат — (sx, yy),
//  1 единица = u = T/26. Голова — центр около (0,-6.2), ноги — до ~+13.
//  Благодаря translate+scale координаты градиентов постоянны, и их можно
//  кэшировать: ~20 персонажей в кадре не создают сотни новых градиентов.
// ============================================================

const TAU = Math.PI * 2;

// ---------- кэши ----------
const _shadeCache = new Map();
function sh(c, a) {
  const k = c + '|' + a;
  let v = _shadeCache.get(k);
  if (v === undefined) {
    if (_shadeCache.size > 4000) _shadeCache.clear();
    v = shade(c, a); _shadeCache.set(k, v);
  }
  return v;
}
// градиенты привязаны к контексту — кэш отдельный на каждый canvas
const _gradCache = new WeakMap();
function _gmap(ctx) {
  let m = _gradCache.get(ctx);
  if (!m) { m = new Map(); _gradCache.set(ctx, m); }
  else if (m.size > 6000) m.clear();
  return m;
}
function LG(ctx, x0, y0, x1, y1, stops) {
  const m = _gmap(ctx), k = 'L' + x0 + ',' + y0 + ',' + x1 + ',' + y1 + '|' + stops;
  let g = m.get(k);
  if (!g) {
    g = ctx.createLinearGradient(x0, y0, x1, y1);
    for (let i = 0; i < stops.length; i += 2) g.addColorStop(stops[i], stops[i + 1]);
    m.set(k, g);
  }
  return g;
}
function RG(ctx, x0, y0, r0, x1, y1, r1, stops) {
  const m = _gmap(ctx), k = 'R' + x0 + ',' + y0 + ',' + r0 + ',' + x1 + ',' + y1 + ',' + r1 + '|' + stops;
  let g = m.get(k);
  if (!g) {
    g = ctx.createRadialGradient(x0, y0, r0, x1, y1, r1);
    for (let i = 0; i < stops.length; i += 2) g.addColorStop(stops[i], stops[i + 1]);
    m.set(k, g);
  }
  return g;
}
function lum(c) {
  const m = sh(c, 0).match(/\d+/g);
  return (0.3 * m[0] + 0.59 * m[1] + 0.11 * m[2]) / 255;
}

// детерминированный хэш строки и маленький ГПСЧ (mulberry32)
function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

// тёплая мягкая тень под ногами (единичное пространство)
function shadowU(ctx, x, y, rx, ry, a) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(rx, ry);
  ctx.globalAlpha = a;
  ctx.fillStyle = RG(ctx, 0, 0, 0, 0, 0, 1, [0, 'rgba(80,50,26,1)', 0.6, 'rgba(80,50,26,0.5)', 1, 'rgba(80,50,26,0)']);
  ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill();
  ctx.restore();
}

// моргание: у каждого персонажа свой сдвиг, раз в ~4 секунды на долю секунды
function blinking(seed) {
  const t = (performance.now() / 1000 + seed * 3.7) % 4.3;
  return t < 0.13;
}

// ============================================================
//  Описание внешности (spec)
// ============================================================
const PANTS   = ['#3d4f73', '#5b6f8f', '#6b5444', '#c9b48e', '#2f3440', '#71806a'];
const SKIRTS  = ['#3d4f73', '#c8574d', '#e2b65a', '#6a8d73', '#2f3440', '#d39aab'];
const SHOES   = ['#5a3a2a', '#2f2a35', '#f2ede4', '#b5566f', '#3a5a7a', '#8a5a3a'];
const EYES    = ['#5a3a24', '#3a2a1e', '#5f7f3a', '#4a7fb0', '#8a5a2a'];
const ACCENTS = ['#f2c14e', '#e76f8a', '#f6efe2', '#7fb3d5', '#9ccf8a', '#e9a06b'];
const HATS    = ['#e76f51', '#3a6ea5', '#f2c14e', '#6a8d73', '#d9667f', '#f1ebe0'];
const BAGS    = ['#a0623a', '#c8a27a', '#3a4a5a', '#d9667f', '#6a8d73'];
const TIGHTS  = ['#3a3340', '#8a5a6a', '#f3e6d8'];

// случайный цвет из списка, отличный от base (чтобы низ не сливался с верхом)
function pickNot(r, arr, base) {
  let c = pick(r, arr);
  if (c.toLowerCase() === (base || '').toLowerCase()) c = arr[(arr.indexOf(c) + 1) % arr.length];
  return c;
}

// NPC приходят с одинаковыми палитрами (6 палитр на 15 прохожих), поэтому
// к палитре добавляем порядковый номер её появления в текущем кадре —
// прохожие стоят на месте и рисуются в стабильном порядке, так что облик
// детерминирован. Счётчик обнуляется микрозадачей после кадра.
const _npcSeen = new Map();
let _npcResetQueued = false;
function npcOrdinal(key) {
  if (!_npcResetQueued) {
    _npcResetQueued = true;
    queueMicrotask(() => { _npcSeen.clear(); _npcResetQueued = false; });
  }
  const n = _npcSeen.get(key) || 0;
  _npcSeen.set(key, n + 1);
  return n;
}

const _specCache = new Map();
// «соль» подобрана так, чтобы 15 прохожих получились разнообразными
const NPC_SALT = 's686';
function npcSpec(pal, n) {
  const key = pal.skin + pal.hair + pal.shirt + '#' + n;
  let c = _specCache.get(key);
  if (c) return c;
  const h = hashStr(NPC_SALT + key);
  const r = rng(Math.imul(h ^ (h >>> 16), 0x45d9f3b));
  r(); r();
  // девушки и парни чередуются внутри одной палитры
  const girl = ((hashStr(pal.shirt + pal.hair) + n) & 1) === 0;
  const hairStyle = girl
    ? pick(r, ['bob', 'ponytail', 'bun', 'curly', 'long', 'pigtails', 'straight'])
    : pick(r, ['short', 'quiff', 'buzz', 'curly', 'sidepart', 'short']);
  const outfit = girl
    ? pick(r, ['dress', 'dress', 'tee', 'sweater', 'hoodie', 'tee'])
    : pick(r, ['hoodie', 'vest', 'sweater', 'tee', 'shirt']);
  let bottom = 'pants';
  if (girl) bottom = outfit === 'dress' ? null : (r() < 0.55 ? 'skirt' : 'pants');
  const pants = pickNot(r, PANTS, pal.shirt);
  const skirt = pickNot(r, SKIRTS, pal.shirt);
  const legs = (girl && bottom !== 'pants' && r() < 0.3) ? pick(r, TIGHTS) : pal.skin;
  const shoes = pick(r, SHOES);
  const accent = pickNot(r, ACCENTS, pal.shirt);
  const hatRoll = r();
  let hat = null;
  if (hatRoll < 0.24 && hairStyle !== 'bun' && hairStyle !== 'pigtails') {
    hat = girl ? pick(r, ['beanie', 'boina']) : pick(r, ['beanie', 'cap']);
  }
  const hatColor = pickNot(r, HATS, pal.shirt);
  const glasses = r() < 0.2 ? 'round' : null;
  const glassCol = pick(r, ['#3a2d28', '#7a4a2a', '#2c3a5a']);
  const bag = r() < 0.36 ? pickNot(r, BAGS, pal.shirt) : null;
  const expr = pick(r, ['smile', 'grin', 'calm', 'open', 'smirk', 'smile']);
  const eyeStyle = r() < 0.14 ? 'joy' : 'normal';
  const freckles = r() < 0.28;
  const eyes = pick(r, EYES);
  c = {
    girl, skin: pal.skin, hair: pal.hair, hairStyle, outfit, bottom,
    top: pal.shirt, top2: '#f6f0e6', pants, skirt, legs, shoes, accent,
    hat, hatColor, glasses, glassCol, bag, expr, eyeStyle, freckles, eyes,
    lashes: girl, lips: false, sash: accent, collar: '#fffaf2',
    browCol: lum(pal.hair) > 0.6 ? sh(pal.hair, -0.32) : sh(pal.hair, -0.1),
    seed: (h % 997) / 97,
  };
  if (_specCache.size > 400) _specCache.clear();
  _specCache.set(key, c);
  return c;
}

function playerSpec(look) {
  const girl = look.gender !== 'm';
  const skin = look.skin || '#f1c9a5';
  const top = look.shirt || '#e07aa8';
  const hair = look.hairColor || '#5a3b22';
  const key = [girl, skin, top, hair, look.hairStyle, look.hat, look.acc].join('|');
  let c = _specCache.get(key);
  if (c) return c;
  const acc = look.acc || 'none';
  c = {
    girl, skin, hair, hairStyle: look.hairStyle || (girl ? 'curly' : 'short'),
    outfit: girl ? 'dress' : 'shirt', bottom: girl ? null : 'pants',
    top, top2: '#f6f0e6', pants: '#3a4e72', legs: skin,
    shoes: girl ? '#b5566f' : '#2a3a58', accent: '#f2c14e',
    eyes: lum(hair) > 0.7 ? '#5b86b8' : '#7a4a2c',
    lashes: girl, lips: girl, expr: 'smile', eyeStyle: 'normal', freckles: false,
    sash: '#fff4e6', collar: '#fffaf2',
    browCol: lum(hair) > 0.6 ? sh(hair, -0.32) : sh(hair, -0.1),
    hat: look.hat && look.hat !== 'none' ? look.hat : null,
    hatColor: null,
    glasses: acc === 'gafas' ? 'gafas' : acc === 'sol' ? 'sol' : null,
    glassCol: '#3a2d28',
    earrings: acc === 'pendientes', scarf: acc === 'bufanda',
    bag: null, seed: 0,
  };
  _specCache.set(key, c);
  return c;
}

function heroSpec(pal) {
  return {
    hero: true, pal, girl: true, skin: pal.skin, hair: pal.hair,
    outfit: 'dress', bottom: null, top: pal.shirt, legs: pal.skin, shoes: '#e39aae',
    sash: '#fffaf2', collar: '#fffaf2', embroidery: true,
    headRx: 6.25, headRy: 6.4, headCy: -6, noEars: true, seed: 5.5,
  };
}

// ============================================================
//  Сборка персонажа (единичное пространство, начало — (sx, yy))
// ============================================================
function drawCharacter(ctx, c, t) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  drawHairBack(ctx, c, t);
  if (!t.legsHidden) drawLegs(ctx, c, t);
  drawTorso(ctx, c, t);
  if (c.bag) drawBag(ctx, c);
  drawArms(ctx, c, t);
  if (c.scarf) drawScarf(ctx);
  drawHead(ctx, c);
  if (c.hero) drawHeroFace(ctx, 0, 0, 1, c.pal);
  else drawFace(ctx, c, t);
  drawHairFront(ctx, c, t);
  if (c.glasses) drawGlasses(ctx, c);
  if (c.earrings) drawEarrings(ctx);
  if (c.hat) drawHatU(ctx, c.hat, c);
}

// ---------- ноги ----------
function drawLegs(ctx, c, t) {
  const pants = c.bottom === 'pants';
  const col = pants ? c.pants : c.legs;
  const w = pants ? 1.95 : 1.6;
  if (pants) {
    // бёдра — связывают штанины с корпусом
    ctx.fillStyle = LG(ctx, -5.4, 0, 5.4, 0, [0, sh(col, -0.12), 0.5, sh(col, 0.06), 1, sh(col, -0.16)]);
    ctx.beginPath(); ctx.ellipse(0, 6.4, 5.3, 2.1, 0, 0, TAU); ctx.fill();
  }
  for (const side of [-1, 1]) {
    const lx = side * (2.65 + (t.legSpread || 0));
    ctx.save();
    ctx.translate(lx, -side * t.step);
    // нога / штанина — капсула без углов
    ctx.fillStyle = LG(ctx, -w, 0, w, 0, [0, sh(col, -0.12), 0.45, sh(col, 0.1), 1, sh(col, -0.17)]);
    rr(ctx, -w, 5.2, w * 2, 6.2, w * 0.95); ctx.fill();
    if (pants) {
      // отворот штанины
      ctx.strokeStyle = sh(col, 0.16); ctx.lineWidth = 0.4;
      ctx.beginPath(); ctx.moveTo(-w + 0.3, 10.5); ctx.quadraticCurveTo(0, 10.9, w - 0.3, 10.5); ctx.stroke();
    }
    // ботинок: светлый верх, тёмная подошва, блик на носке
    const sc = c.shoes;
    ctx.fillStyle = LG(ctx, 0, 10.4, 0, 12.9, [0, sh(sc, 0.16), 0.6, sc, 1, sh(sc, -0.2)]);
    ctx.beginPath(); ctx.ellipse(side * 0.2, 11.85, 2.3, 1.35, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = sh(sc, -0.32); ctx.lineWidth = 0.35;
    ctx.beginPath(); ctx.ellipse(side * 0.2, 11.85, 2.3, 1.35, 0, 0.12 * Math.PI, 0.88 * Math.PI); ctx.stroke();
    ctx.fillStyle = 'rgba(255,246,232,0.5)';
    ctx.beginPath(); ctx.ellipse(side * 0.2 - 0.7, 11.3, 0.8, 0.35, -0.2, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

// ---------- корпус ----------
// силуэт торса: покатые плечи, мягкие бока, скруглённый подол.
// b — уровень подола, f — расклёшенность, sw — покачивание подола, waist — талия
function torsoPath(ctx, b, f, sw, waist) {
  const wi = waist || 0;
  ctx.beginPath();
  ctx.moveTo(-2.4, -2.5);
  ctx.bezierCurveTo(-4.9, -2.7, -6.6, -1.7, -6.7, 0.7);
  ctx.bezierCurveTo(-6.8 + wi, 3.4, -6.5 - f * 0.4, b - 3, -6.3 - f + sw, b);
  ctx.quadraticCurveTo(sw * 0.6, b + 1.3, 6.3 + f + sw, b);
  ctx.bezierCurveTo(6.5 + f * 0.4, b - 3, 6.8 - wi, 3.4, 6.7, 0.7);
  ctx.bezierCurveTo(6.6, -1.7, 4.9, -2.7, 2.4, -2.5);
  ctx.quadraticCurveTo(0, -1.7, -2.4, -2.5);
  ctx.closePath();
}
function clothGrad(ctx, col) {
  return LG(ctx, -7, -3, 6, 10, [0, sh(col, 0.17), 0.45, sh(col, 0.04), 1, sh(col, -0.17)]);
}
// мягкие складки (multiply, тёплый коричневый)
function folds(ctx, paths, alpha) {
  ctx.save(); ctx.globalCompositeOperation = 'multiply';
  ctx.strokeStyle = `rgba(120,70,40,${alpha || 0.2})`; ctx.lineWidth = 0.45;
  for (const p of paths) {
    ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.quadraticCurveTo(p[2], p[3], p[4], p[5]); ctx.stroke();
  }
  ctx.restore();
}
// рим-лайт по плечам
function shoulderRim(ctx) {
  ctx.strokeStyle = 'rgba(255,244,228,0.38)'; ctx.lineWidth = 0.45;
  ctx.beginPath(); ctx.moveTo(-6.5, 0.2); ctx.bezierCurveTo(-6.3, -1.6, -4.7, -2.4, -2.6, -2.35); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6.5, 0.2); ctx.bezierCurveTo(6.3, -1.6, 4.7, -2.4, 2.6, -2.35); ctx.stroke();
}
// ребристая резинка внизу кофты
function ribHem(ctx, col, b) {
  ctx.fillStyle = sh(col, -0.1);
  ctx.beginPath();
  ctx.moveTo(-6.4, b - 0.9); ctx.quadraticCurveTo(0, b + 0.4, 6.4, b - 0.9);
  ctx.lineTo(6.3, b); ctx.quadraticCurveTo(0, b + 1.3, -6.3, b); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.globalCompositeOperation = 'multiply';
  ctx.strokeStyle = 'rgba(120,70,40,0.25)'; ctx.lineWidth = 0.25;
  for (let i = -5; i <= 5; i += 1.25) {
    const yb = b - 0.6 + (1 - (i / 6.4) * (i / 6.4)) * 0.9;
    ctx.beginPath(); ctx.moveTo(i, yb - 0.25); ctx.lineTo(i, yb + 0.6); ctx.stroke();
  }
  ctx.restore();
}

function drawTorso(ctx, c, t) {
  const top = c.top, o = c.outfit, sw = t.sway;
  if (o === 'dress') {
    // платье: приталенный силуэт, подол покачивается при ходьбе
    ctx.fillStyle = clothGrad(ctx, top);
    torsoPath(ctx, 9.0, 2.1, sw, 1.4); ctx.fill();
    folds(ctx, [[-1.6, 4.6, -2.6 + sw * 0.3, 7, -3.6 + sw * 0.7, 9.6], [1.6, 4.6, 2.6 + sw * 0.3, 7, 3.6 + sw * 0.7, 9.6], [0, 4.9, sw * 0.3, 7.5, sw * 0.6, 10.1]], 0.22);
    // светлый кант по подолу
    ctx.strokeStyle = 'rgba(255,246,232,0.55)'; ctx.lineWidth = 0.45;
    ctx.beginPath(); ctx.moveTo(-7.9 + sw, 8.8); ctx.quadraticCurveTo(sw * 0.6, 10.1, 7.9 + sw, 8.8); ctx.stroke();
    if (c.embroidery) {
      // вышивка по подолу — красно-синие точки
      for (let i = -3; i <= 3; i++) {
        const x = i * 2.1 + sw * 0.8, y = 9.3 - (i * i) * 0.045 + 0.55;
        ctx.fillStyle = i % 2 ? '#d9545f' : '#4a7fc0';
        ctx.beginPath(); ctx.arc(x, y - 0.5, 0.32, 0, TAU); ctx.fill();
      }
    }
    // пояс-лента
    ctx.fillStyle = c.sash;
    ctx.beginPath();
    ctx.moveTo(-5.5, 2.9); ctx.quadraticCurveTo(0, 3.9, 5.5, 2.9);
    ctx.lineTo(5.55, 4.1); ctx.quadraticCurveTo(0, 5.1, -5.55, 4.1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(120,70,40,0.12)';
    ctx.beginPath(); ctx.ellipse(0, 4.3, 5.2, 0.35, 0, 0, TAU); ctx.fill();
  } else {
    const b = c.bottom === 'skirt' ? 5.8 : 7.6;
    const base = o === 'vest' ? c.top2 : top;
    ctx.fillStyle = clothGrad(ctx, base);
    torsoPath(ctx, b, 0, 0, 0.3); ctx.fill();
    folds(ctx, [[-2.2, 1, -3.4, 3.6, -3.1, b - 0.4], [3.4, 2.4, 3.9, 4.4, 2.8, b - 0.2]], 0.16);
    if (o === 'hoodie') {
      // капюшон за шеей
      ctx.fillStyle = sh(top, -0.13);
      ctx.beginPath(); ctx.ellipse(0, -2.3, 4.3, 2.0, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = sh(top, -0.24);
      ctx.beginPath(); ctx.ellipse(0, -2.1, 2.9, 1.25, 0, 0, TAU); ctx.fill();
      // карман-кенгуру
      ctx.fillStyle = sh(top, -0.05);
      ctx.beginPath();
      ctx.moveTo(-3.8, 3.6); ctx.quadraticCurveTo(0, 3.3, 3.8, 3.6);
      ctx.quadraticCurveTo(4.9, 5.4, 4.7, 6.7); ctx.quadraticCurveTo(0, 7.2, -4.7, 6.7);
      ctx.quadraticCurveTo(-4.9, 5.4, -3.8, 3.6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = sh(top, -0.24); ctx.lineWidth = 0.3; ctx.stroke();
      ribHem(ctx, top, b);
    } else if (o === 'sweater') {
      // жаккардовая полоса на груди
      ctx.fillStyle = c.accent;
      ctx.beginPath();
      ctx.moveTo(-6.7, 1.6); ctx.quadraticCurveTo(0, 2.5, 6.7, 1.6);
      ctx.lineTo(6.75, 3.0); ctx.quadraticCurveTo(0, 3.9, -6.75, 3.0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = sh(top, 0.08);
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath(); ctx.arc(i * 1.8, 2.75 - (i * i) * 0.03, 0.33, 0, TAU); ctx.fill();
      }
      ribHem(ctx, top, b);
    } else if (o === 'tee') {
      // принт на груди
      ctx.fillStyle = c.accent;
      if (c.girl) {
        ctx.beginPath();
        ctx.moveTo(0, 3.9);
        ctx.bezierCurveTo(-2.2, 2.6, -1.6, 0.7, 0, 1.7);
        ctx.bezierCurveTo(1.6, 0.7, 2.2, 2.6, 0, 3.9); ctx.fill();
      } else {
        ctx.beginPath(); ctx.arc(0, 2.6, 1.5, 0, TAU); ctx.fill();
        ctx.strokeStyle = sh(top, 0.06); ctx.lineWidth = 0.35;
        ctx.beginPath(); ctx.arc(0, 2.6, 0.85, 0, TAU); ctx.stroke();
      }
    } else if (o === 'vest') {
      // жилет поверх светлой рубашки: V-вырез, без рукавов
      ctx.fillStyle = clothGrad(ctx, top);
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * 2.0, -2.4);
        ctx.quadraticCurveTo(s * 4.4, -2.5, s * 5.4, -0.6);
        ctx.quadraticCurveTo(s * 5.3, 1.6, s * 6.7, 2.6);
        ctx.bezierCurveTo(s * 6.7, 4.6, s * 6.5, 6.4, s * 6.3, b);
        ctx.quadraticCurveTo(s * 3.2, b + 1.2, 0, b + 1.3);
        ctx.lineTo(0, 4.0);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = sh(top, -0.3);
      for (const y of [5.2, 6.8]) { ctx.beginPath(); ctx.arc(-0.55, y, 0.33, 0, TAU); ctx.fill(); }
    }
    if (c.bottom === 'skirt') drawSkirt(ctx, c, sw);
  }
  shoulderRim(ctx);

  // шея
  ctx.fillStyle = sh(c.skin, -0.06);
  ctx.beginPath(); ctx.ellipse(0, -2.5, 1.9, 1.7, 0, 0, TAU); ctx.fill();
  ctx.save(); ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = 'rgba(160,100,70,0.28)';
  ctx.beginPath(); ctx.ellipse(0, -1.9, 1.9, 0.75, 0, 0, TAU); ctx.fill();
  ctx.restore();

  // вороты
  if (o === 'dress') {
    ctx.fillStyle = c.collar;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(s * 1.45, -1.55, 1.75, 0.95, s * 0.35, 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(150,110,80,0.35)'; ctx.lineWidth = 0.22;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 1.45, -1.55, 1.75, 0.95, s * 0.35, 0, Math.PI); ctx.stroke(); }
  } else if (o === 'shirt' || o === 'vest') {
    const cc = o === 'vest' ? '#ffffff' : sh(top, 0.22);
    for (const s of [-1, 1]) {
      ctx.fillStyle = cc;
      ctx.beginPath();
      ctx.moveTo(0, -0.7);
      ctx.quadraticCurveTo(s * 1.2, -2.6, s * 2.7, -2.8);
      ctx.quadraticCurveTo(s * 3.0, -1.5, s * 1.5, -0.1);
      ctx.quadraticCurveTo(s * 0.7, -0.2, 0, -0.7); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(120,80,60,0.3)'; ctx.lineWidth = 0.2; ctx.stroke();
    }
    if (o === 'shirt') {
      // планка, пуговицы, нагрудный карман
      ctx.strokeStyle = sh(top, -0.18); ctx.lineWidth = 0.3;
      ctx.beginPath(); ctx.moveTo(0, -0.5); ctx.lineTo(0, 8.2); ctx.stroke();
      for (const y of [1.2, 3.7, 6.2]) {
        ctx.fillStyle = sh(top, 0.3); ctx.beginPath(); ctx.arc(0.45, y, 0.38, 0, TAU); ctx.fill();
        ctx.fillStyle = sh(top, -0.25); ctx.beginPath(); ctx.arc(0.5, y + 0.08, 0.16, 0, TAU); ctx.fill();
      }
      ctx.strokeStyle = sh(top, -0.2); ctx.lineWidth = 0.28;
      rr(ctx, -4.7, 1.2, 2.5, 2.5, 0.6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-4.7, 1.9); ctx.lineTo(-2.2, 1.9); ctx.stroke();
    } else {
      // галстук
      ctx.fillStyle = c.accent;
      ctx.beginPath();
      ctx.moveTo(-0.5, -0.6); ctx.lineTo(0.5, -0.6); ctx.lineTo(0.85, 3.4); ctx.lineTo(0, 4.4); ctx.lineTo(-0.85, 3.4);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = sh(c.accent, -0.15);
      ctx.beginPath(); ctx.ellipse(0, -0.4, 0.65, 0.5, 0, 0, TAU); ctx.fill();
    }
  } else if (o === 'tee' || o === 'sweater') {
    ctx.strokeStyle = sh(top, o === 'sweater' ? -0.16 : -0.12); ctx.lineWidth = o === 'sweater' ? 0.9 : 0.55;
    ctx.beginPath(); ctx.ellipse(0, -2.15, 2.35, 1.05, 0, 0.05 * Math.PI, 0.95 * Math.PI); ctx.stroke();
  } else if (o === 'hoodie') {
    // шнурки капюшона
    ctx.strokeStyle = '#f6efe4'; ctx.lineWidth = 0.3;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * 1.1, -1.0); ctx.quadraticCurveTo(s * 1.4, 1, s * 1.2, 2.6); ctx.stroke();
      ctx.fillStyle = sh(top, -0.3); ctx.beginPath(); ctx.ellipse(s * 1.2, 2.9, 0.22, 0.4, 0, 0, TAU); ctx.fill();
    }
  }
}

function drawSkirt(ctx, c, sw) {
  const sk = c.skirt;
  ctx.fillStyle = LG(ctx, -8, 0, 8, 0, [0, sh(sk, -0.16), 0.45, sh(sk, 0.1), 1, sh(sk, -0.18)]);
  ctx.beginPath();
  ctx.moveTo(-5.4, 4.0); ctx.quadraticCurveTo(0, 4.8, 5.4, 4.0);
  ctx.bezierCurveTo(6.4, 5.6, 7.4 + sw * 0.5, 7.6, 7.8 + sw, 9.0);
  ctx.quadraticCurveTo(sw * 0.6, 10.4, -7.8 + sw, 9.0);
  ctx.bezierCurveTo(-7.4 + sw * 0.5, 7.6, -6.4, 5.6, -5.4, 4.0);
  ctx.closePath(); ctx.fill();
  folds(ctx, [[-2.6, 4.8, -3.6 + sw * 0.3, 7, -4.4 + sw * 0.8, 9.4], [0, 5.0, sw * 0.3, 7.4, sw * 0.6, 9.9], [2.6, 4.8, 3.6 + sw * 0.3, 7, 4.4 + sw * 0.8, 9.4]], 0.24);
  ctx.strokeStyle = sh(sk, -0.22); ctx.lineWidth = 0.6;
  ctx.beginPath(); ctx.moveTo(-5.4, 4.3); ctx.quadraticCurveTo(0, 5.1, 5.4, 4.3); ctx.stroke();
}

// ---------- сумка через плечо ----------
function drawBag(ctx, c) {
  const b = c.bag;
  ctx.strokeStyle = sh(b, -0.2); ctx.lineWidth = 0.55;
  ctx.beginPath(); ctx.moveTo(-4.8, -1.7); ctx.quadraticCurveTo(-0.5, 2.4, 3.9, 4.8); ctx.stroke();
  ctx.fillStyle = LG(ctx, 0, 4.4, 0, 7.8, [0, sh(b, 0.14), 1, sh(b, -0.14)]);
  rr(ctx, 2.6, 4.4, 4.2, 3.4, 1.0); ctx.fill();
  ctx.fillStyle = sh(b, -0.08);
  rr(ctx, 2.6, 4.4, 4.2, 1.8, [1, 1, 0.8, 0.8]); ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath(); ctx.arc(4.7, 6.1, 0.35, 0, TAU); ctx.fill();
}

// ---------- руки ----------
function drawArms(ctx, c, t) {
  const o = c.outfit;
  const longSleeve = o === 'hoodie' || o === 'sweater' || o === 'shirt' || o === 'vest';
  const sleeveCol = o === 'vest' ? c.top2 : c.top;
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(s * 5.9, -0.4);
    ctx.rotate(s * (t.armSwing || 0) * 0.14);
    const skinG = LG(ctx, -s * 1, 0, s * 3, 0, [0, sh(c.skin, 0.06), 1, sh(c.skin, -0.14)]);
    // рука целиком (кожа)
    ctx.strokeStyle = skinG; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * 2.0, 3.2, s * 1.6, 6.5); ctx.stroke();
    const slG = LG(ctx, -s * 1.2, 0, s * 3.2, 0, [0, sh(sleeveCol, 0.12), 1, sh(sleeveCol, -0.16)]);
    if (longSleeve) {
      ctx.strokeStyle = slG; ctx.lineWidth = 3.0;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * 2.0, 3.2, s * 1.62, 5.7); ctx.stroke();
      // манжета
      ctx.fillStyle = sh(sleeveCol, -0.12);
      ctx.beginPath(); ctx.ellipse(s * 1.62, 5.75, 1.45, 0.55, 0, 0, TAU); ctx.fill();
    } else if (o === 'dress') {
      // рукав-фонарик
      ctx.fillStyle = slG;
      ctx.beginPath(); ctx.ellipse(s * 0.7, 0.9, 2.1, 1.9, s * 0.2, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,246,232,0.5)'; ctx.lineWidth = 0.35;
      ctx.beginPath(); ctx.ellipse(s * 0.7, 0.9, 2.1, 1.9, s * 0.2, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    } else {
      ctx.strokeStyle = slG; ctx.lineWidth = 3.3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * 1.4, 1.0, s * 1.7, 2.5); ctx.stroke();
    }
    // кисть
    ctx.fillStyle = RG(ctx, s * 1.3, 6.6, 0.1, s * 1.6, 7.0, 1.4, [0, sh(c.skin, 0.12), 1, sh(c.skin, -0.1)]);
    ctx.beginPath(); ctx.arc(s * 1.6, 7.0, 1.25, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

// ---------- шарф ----------
function drawScarf(ctx) {
  const col = '#e23a6e';
  ctx.fillStyle = LG(ctx, -6, 0, 6, 0, [0, sh(col, -0.15), 0.5, sh(col, 0.1), 1, sh(col, -0.18)]);
  // свисающий конец
  ctx.beginPath();
  ctx.moveTo(1.6, -0.4); ctx.quadraticCurveTo(2.6, 3, 2.1, 6.4);
  ctx.lineTo(4.6, 6.6); ctx.quadraticCurveTo(5.0, 3, 4.3, -0.4); ctx.closePath(); ctx.fill();
  // оборот вокруг шеи
  ctx.beginPath();
  ctx.moveTo(-5.4, -2.6); ctx.quadraticCurveTo(0, -0.6, 5.4, -2.6);
  ctx.quadraticCurveTo(6.3, -0.6, 4.8, 0.7); ctx.quadraticCurveTo(0, 2.5, -4.8, 0.7);
  ctx.quadraticCurveTo(-6.3, -0.6, -5.4, -2.6); ctx.closePath(); ctx.fill();
  // полоски и бахрома
  ctx.strokeStyle = '#ffd4e2'; ctx.lineWidth = 0.55;
  ctx.beginPath(); ctx.moveTo(-5.2, -0.9); ctx.quadraticCurveTo(0, 1.0, 5.2, -0.9); ctx.stroke();
  for (const y of [2.6, 4.4]) { ctx.beginPath(); ctx.moveTo(2.4, y); ctx.lineTo(4.7, y + 0.1); ctx.stroke(); }
  ctx.strokeStyle = sh(col, -0.1); ctx.lineWidth = 0.3;
  for (let i = 0; i < 5; i++) {
    const x = 2.3 + i * 0.58;
    ctx.beginPath(); ctx.moveTo(x, 6.5); ctx.lineTo(x + 0.05, 7.4); ctx.stroke();
  }
}

// ---------- голова ----------
function drawHead(ctx, c) {
  const skin = c.skin;
  const rx = c.headRx || 6.7, ry = c.headRy || 6.5, cy = c.headCy === undefined ? -6.2 : c.headCy;
  if (!c.noEars) {
    for (const s of [-1, 1]) {
      ctx.fillStyle = sh(skin, -0.04);
      ctx.beginPath(); ctx.ellipse(s * 6.45, -5.6, 1.25, 1.6, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = sh(skin, -0.2); ctx.lineWidth = 0.3;
      ctx.beginPath(); ctx.ellipse(s * 6.6, -5.6, 0.55, 0.85, 0, s > 0 ? -0.5 * Math.PI : 0.5 * Math.PI, s > 0 ? 0.5 * Math.PI : 1.5 * Math.PI); ctx.stroke();
    }
  }
  // фарфоровый многоступенчатый градиент: тёплый блик сверху-слева, тень снизу
  ctx.fillStyle = RG(ctx, -2.2, cy - 3, 0.4, 0, cy + 0.2, 8, [0, sh(skin, 0.2), 0.5, sh(skin, 0.05), 0.85, sh(skin, -0.05), 1, sh(skin, -0.13)]);
  ctx.beginPath(); ctx.ellipse(0, cy, rx, ry, 0, 0, TAU); ctx.fill();
}

// ---------- лицо ----------
function drawEye(ctx, ex, ey, s, c, closed) {
  const lid = '#3b2418';
  if (closed || c.eyeStyle === 'joy') {
    ctx.strokeStyle = lid; ctx.lineWidth = 0.55;
    ctx.beginPath();
    if (closed) { ctx.moveTo(ex - 1.4, ey + 0.1); ctx.quadraticCurveTo(ex, ey + 1.0, ex + 1.4, ey + 0.1); }
    else { ctx.moveTo(ex - 1.35, ey + 0.4); ctx.quadraticCurveTo(ex, ey - 1.4, ex + 1.35, ey + 0.4); }
    ctx.stroke();
    if (c.lashes) {
      ctx.lineWidth = 0.4;
      ctx.beginPath(); ctx.moveTo(ex + s * 1.35, ey + (closed ? 0.1 : 0.4)); ctx.lineTo(ex + s * 1.9, ey - 0.3); ctx.stroke();
    }
    return;
  }
  // белок
  ctx.fillStyle = RG(ctx, ex, ey - 0.4, 0.1, ex, ey, 2, [0, '#fffcf8', 1, '#eee2d8']);
  ctx.beginPath(); ctx.ellipse(ex, ey, 1.55, 1.85, 0, 0, TAU); ctx.fill();
  // радужка: светлее снизу, темнее под веком
  const eye = c.eyes;
  ctx.fillStyle = RG(ctx, ex, ey + 0.8, 0.1, ex, ey + 0.1, 1.7, [0, sh(eye, 0.32), 0.5, eye, 1, sh(eye, -0.32)]);
  ctx.beginPath(); ctx.ellipse(ex, ey + 0.2, 1.25, 1.5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#1c120d';
  ctx.beginPath(); ctx.ellipse(ex, ey + 0.15, 0.6, 0.78, 0, 0, TAU); ctx.fill();
  // тень от века
  ctx.save(); ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = 'rgba(120,80,60,0.25)';
  ctx.beginPath(); ctx.ellipse(ex, ey - 1.35, 1.5, 0.6, 0, 0, TAU); ctx.fill();
  ctx.restore();
  // верхнее веко
  ctx.strokeStyle = lid; ctx.lineWidth = c.lashes ? 0.62 : 0.48;
  ctx.beginPath(); ctx.ellipse(ex, ey, 1.6, 1.9, 0, Math.PI * 1.06, Math.PI * 1.94); ctx.stroke();
  if (c.lashes) {
    ctx.lineWidth = 0.45;
    ctx.beginPath(); ctx.moveTo(ex + s * 1.45, ey - 0.75); ctx.quadraticCurveTo(ex + s * 1.9, ey - 0.9, ex + s * 2.1, ey - 1.35); ctx.stroke();
  }
  // блики
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath(); ctx.arc(ex - 0.45, ey - 0.5, 0.48, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath(); ctx.arc(ex + 0.42, ey + 0.62, 0.22, 0, TAU); ctx.fill();
}

function drawFace(ctx, c, t) {
  const skin = c.skin;
  // румянец + веснушки
  ctx.save(); ctx.globalCompositeOperation = 'multiply';
  for (const s of [-1, 1]) {
    ctx.fillStyle = RG(ctx, s * 3.9, -3.6, 0, s * 3.9, -3.6, 2.1, [0, c.girl ? 'rgba(255,140,150,0.45)' : 'rgba(250,150,130,0.3)', 1, 'rgba(255,150,150,0)']);
    ctx.beginPath(); ctx.ellipse(s * 3.9, -3.6, 2.1, 1.45, 0, 0, TAU); ctx.fill();
  }
  if (c.freckles) {
    ctx.fillStyle = 'rgba(160,90,50,0.5)';
    for (const s of [-1, 1]) {
      for (const [fx, fy] of [[3.3, -4.3], [4.2, -4.0], [3.8, -3.4]]) {
        ctx.beginPath(); ctx.arc(s * fx, fy, 0.2, 0, TAU); ctx.fill();
      }
    }
  }
  ctx.restore();

  // брови — с зазором от глаз
  const raise = (c.expr === 'open' || c.expr === 'grin') ? -0.3 : 0;
  ctx.strokeStyle = c.browCol; ctx.lineWidth = c.girl ? 0.5 : 0.85;
  for (const s of [-1, 1]) {
    const tilt = (c.expr === 'smirk' && s > 0) ? -0.35 : 0;
    ctx.beginPath();
    ctx.moveTo(s * 1.2, -8.5 + raise);
    ctx.quadraticCurveTo(s * 2.5, -9.3 + raise + tilt, s * 3.9, -8.6 + raise + tilt * 0.6);
    ctx.stroke();
  }

  // глаза
  const closed = t.blink;
  for (const s of [-1, 1]) drawEye(ctx, s * 2.75, -5.9, s, c, closed);

  // нос — нижняя дуга-тень и блик на кончике
  ctx.strokeStyle = sh(skin, -0.24); ctx.lineWidth = c.girl ? 0.42 : 0.5;
  ctx.beginPath(); ctx.moveTo(-0.55, -3.75); ctx.quadraticCurveTo(0, -3.25, 0.55, -3.75); ctx.stroke();
  if (!c.girl) {
    ctx.strokeStyle = 'rgba(150,90,60,0.25)'; ctx.lineWidth = 0.4;
    ctx.beginPath(); ctx.moveTo(0.5, -5.2); ctx.quadraticCurveTo(0.85, -4.3, 0.55, -3.8); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,250,240,0.55)';
  ctx.beginPath(); ctx.arc(-0.15, -4.35, 0.3, 0, TAU); ctx.fill();

  // рот
  const mc = c.girl ? '#b0525a' : sh(skin, -0.42);
  if (c.lips) {
    // розовые губки с бликом
    ctx.fillStyle = LG(ctx, 0, -2.9, 0, -1.3, [0, '#f2a1b0', 1, '#d97088']);
    ctx.beginPath();
    ctx.moveTo(-1.5, -2.3);
    ctx.quadraticCurveTo(-0.7, -2.85, 0, -2.45);
    ctx.quadraticCurveTo(0.7, -2.85, 1.5, -2.3);
    ctx.quadraticCurveTo(0, -0.85, -1.5, -2.3); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(160,60,80,0.6)'; ctx.lineWidth = 0.28;
    ctx.beginPath(); ctx.moveTo(-1.4, -2.25); ctx.quadraticCurveTo(0, -1.8, 1.4, -2.25); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(-0.4, -1.6, 0.45, 0.17, -0.1, 0, TAU); ctx.fill();
    return;
  }
  const e = c.expr;
  if (e === 'grin' || e === 'open') {
    ctx.fillStyle = '#8a3b3b';
    ctx.beginPath();
    if (e === 'grin') {
      ctx.moveTo(-1.7, -2.45); ctx.quadraticCurveTo(0, -2.05, 1.7, -2.45);
      ctx.quadraticCurveTo(0, 0.4, -1.7, -2.45);
    } else {
      ctx.ellipse(0, -1.85, 0.75, 0.85, 0, 0, TAU);
    }
    ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = '#e9837f';
    ctx.beginPath(); ctx.ellipse(0, -0.9, 1.0, 0.55, 0, 0, TAU); ctx.fill();
    if (e === 'grin') {
      ctx.fillStyle = '#fffaf4';
      ctx.beginPath(); ctx.ellipse(0, -2.3, 1.5, 0.35, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
  } else {
    ctx.strokeStyle = mc; ctx.lineWidth = 0.52;
    ctx.beginPath();
    if (e === 'calm') { ctx.moveTo(-0.9, -2.05); ctx.quadraticCurveTo(0, -1.6, 0.9, -2.05); }
    else if (e === 'smirk') { ctx.moveTo(-1.1, -2.0); ctx.quadraticCurveTo(0.3, -1.45, 1.5, -2.55); }
    else { ctx.moveTo(-1.5, -2.35); ctx.quadraticCurveTo(0, -0.95, 1.5, -2.35); }
    ctx.stroke();
  }
}

// ============================================================
//  Волосы
// ============================================================
function hairGrad(ctx, hair) {
  return LG(ctx, -6, -15, 5, 2, [0, sh(hair, 0.32), 0.38, sh(hair, 0.07), 0.78, sh(hair, -0.1), 1, sh(hair, -0.22)]);
}
function hairGradBack(ctx, hair) {
  return LG(ctx, -8, -12, 8, 8, [0, sh(hair, 0.04), 0.6, sh(hair, -0.12), 1, sh(hair, -0.24)]);
}

// макушка + край чёлки одним контуром. vol — объём, ty — где волосы заканчиваются у виска
function crownPath(ctx, fringe, vol, ty) {
  const top = -14.3 - vol;
  ctx.beginPath();
  ctx.moveTo(-7.0, ty);
  ctx.bezierCurveTo(-7.6 - vol * 0.3, -11.5, -5, top, 0, top);
  ctx.bezierCurveTo(5, top, 7.6 + vol * 0.3, -11.5, 7.0, ty);
  if (fringe === 'part') {
    // прямой пробор — лоб открыт аркой
    ctx.quadraticCurveTo(6.2, -9.6, 3.2, -10.6);
    ctx.quadraticCurveTo(1.0, -11.0, 0, -11.9);
    ctx.quadraticCurveTo(-1.0, -11.0, -3.2, -10.6);
    ctx.quadraticCurveTo(-6.2, -9.6, -7.0, ty);
  } else if (fringe === 'bangs') {
    // чёлка мягкими фестонами
    ctx.quadraticCurveTo(6.6, -8.6, 5.0, -9.5);
    ctx.quadraticCurveTo(3.9, -10.5, 2.5, -9.7);
    ctx.quadraticCurveTo(1.3, -10.7, 0, -9.9);
    ctx.quadraticCurveTo(-1.3, -10.7, -2.5, -9.7);
    ctx.quadraticCurveTo(-3.9, -10.5, -5.0, -9.5);
    ctx.quadraticCurveTo(-6.6, -8.6, -7.0, ty);
  } else if (fringe === 'swept') {
    // чёлка, зачёсанная набок
    ctx.quadraticCurveTo(6.8, -8.8, 5.0, -9.6);
    ctx.quadraticCurveTo(2.0, -9.7, -0.6, -10.7);
    ctx.quadraticCurveTo(-3.2, -11.6, -4.7, -10.3);
    ctx.quadraticCurveTo(-6.6, -9.3, -7.0, ty);
  } else if (fringe === 'side') {
    // косой пробор
    ctx.quadraticCurveTo(6.9, -8.9, 4.6, -9.6);
    ctx.quadraticCurveTo(1.0, -10.0, -2.6, -11.7);
    ctx.quadraticCurveTo(-5.6, -10.7, -7.0, ty);
  } else {
    // «ёжик» — ровная короткая линия
    ctx.quadraticCurveTo(6.6, -10.2, 3, -10.9);
    ctx.quadraticCurveTo(0, -11.2, -3, -10.9);
    ctx.quadraticCurveTo(-6.6, -10.2, -7.0, ty);
  }
  ctx.closePath();
}

// пряди-«шторки» у лица; len — длина, inward — насколько кончик заходит к щеке
function curtains(ctx, len, inward, sw) {
  for (const s of [-1, 1]) {
    const x0 = s * 7.0, y0 = -9.6, yE = y0 + len;
    const tipX = x0 - s * inward + sw * Math.min(1, len / 12);
    ctx.beginPath();
    ctx.moveTo(x0 - s * 1.7, y0 + 0.4);
    ctx.bezierCurveTo(x0 + s * 1.1, y0 - 0.6, x0 + s * 1.3, y0 + len * 0.55, tipX + s * 0.6, yE);
    ctx.quadraticCurveTo(tipX - s * 0.4, yE + 0.5, tipX - s * 1.0, yE - 0.6);
    ctx.bezierCurveTo(x0 - s * 1.2, y0 + len * 0.6, x0 - s * 1.6, y0 + len * 0.3, x0 - s * 1.7, y0 + 0.4);
    ctx.closePath(); ctx.fill();
  }
}

// блики и пряди поверх волос
function hairShine(ctx, c, style) {
  const dark = lum(c.hair) < 0.25;
  ctx.strokeStyle = dark ? 'rgba(255,236,214,0.26)' : 'rgba(255,248,232,0.42)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  if (style === 'buzz') { ctx.moveTo(-3.6, -12.6); ctx.quadraticCurveTo(-0.5, -13.9, 3.0, -12.7); }
  else { ctx.moveTo(-4.4, -12.4); ctx.quadraticCurveTo(-0.8, -14.6, 3.4, -13.0); }
  ctx.stroke();
  ctx.lineWidth = 0.4;
  ctx.beginPath(); ctx.moveTo(-5.6, -10.4); ctx.quadraticCurveTo(-5.3, -12.4, -3.6, -13.4); ctx.stroke();
  // тонкие пряди (multiply)
  ctx.save(); ctx.globalCompositeOperation = 'multiply';
  ctx.strokeStyle = sh(c.hair, -0.12); ctx.globalAlpha = 0.5; ctx.lineWidth = 0.3;
  ctx.beginPath(); ctx.moveTo(-0.5, -14.2); ctx.quadraticCurveTo(-2.4, -12.8, -3.0, -10.8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(1.2, -14.1); ctx.quadraticCurveTo(3.2, -12.6, 4.4, -10.2); ctx.stroke();
  ctx.restore();
}

function tie(ctx, x, y, r, col) {
  ctx.fillStyle = RG(ctx, x - r * 0.4, y - r * 0.4, 0.05, x, y, r, [0, sh(col, 0.25), 1, sh(col, -0.15)]);
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}

const CURLS_FRONT = [[-6.3, -9.3, 2.5], [-4.7, -12.3, 2.6], [-1.7, -13.9, 2.6], [1.7, -13.9, 2.6], [4.7, -12.3, 2.6], [6.3, -9.3, 2.5],
  [-7.0, -6.6, 2.1], [7.0, -6.6, 2.1], [-3.2, -11.3, 1.9], [0, -11.7, 1.9], [3.2, -11.3, 1.9]];
const CURLS_BACK = [[-7.8, -5.6, 2.4], [7.8, -5.6, 2.4], [-8.2, -2.2, 2.3], [8.2, -2.2, 2.3], [-7.6, 1.0, 2.1], [7.6, 1.0, 2.1]];
function curl(ctx, hair, x, y, r) {
  ctx.fillStyle = RG(ctx, x - r * 0.35, y - r * 0.4, 0.1, x, y, r, [0, sh(hair, 0.3), 0.55, sh(hair, 0.02), 1, sh(hair, -0.2)]);
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}

function drawHairBack(ctx, c, t) {
  if (c.hero) { drawHeroHairBack(ctx, 0, 0, 1, c.hair); return; }
  const st = c.hairStyle, sw = t.sway;
  ctx.fillStyle = hairGradBack(ctx, c.hair);
  if (st === 'long') {
    // длинные волнистые — ниже плеч, кончики покачиваются
    ctx.beginPath();
    ctx.moveTo(-6.8, -11);
    ctx.bezierCurveTo(-9.6, -6, -9.8, 0, -8.8 + sw, 4.6);
    ctx.quadraticCurveTo(-8.4 + sw, 7.6, -6 + sw, 6.6);
    ctx.quadraticCurveTo(-4, 8, -2 + sw * 0.6, 6.8);
    ctx.quadraticCurveTo(0, 7.8, 2 + sw * 0.6, 6.8);
    ctx.quadraticCurveTo(4, 8, 6 + sw, 6.6);
    ctx.quadraticCurveTo(8.4 + sw, 7.6, 8.8 + sw, 4.6);
    ctx.bezierCurveTo(9.8, 0, 9.6, -6, 6.8, -11);
    ctx.closePath(); ctx.fill();
  } else if (st === 'straight') {
    ctx.beginPath();
    ctx.moveTo(-6.8, -11);
    ctx.bezierCurveTo(-9.0, -6, -8.8, -1, -8.3 + sw * 0.6, 2.6);
    ctx.quadraticCurveTo(0, 3.8, 8.3 + sw * 0.6, 2.6);
    ctx.bezierCurveTo(8.8, -1, 9.0, -6, 6.8, -11);
    ctx.closePath(); ctx.fill();
  } else if (st === 'bob') {
    // каре — объём по линии подбородка, кончики подкручены внутрь
    ctx.beginPath();
    ctx.moveTo(-7.0, -11);
    ctx.bezierCurveTo(-9.4, -7, -9.4, -2.4, -7.6 + sw * 0.4, -0.6);
    ctx.quadraticCurveTo(0, 1.2, 7.6 + sw * 0.4, -0.6);
    ctx.bezierCurveTo(9.4, -2.4, 9.4, -7, 7.0, -11);
    ctx.closePath(); ctx.fill();
  } else if (st === 'ponytail') {
    // высокий хвост за головой, раскачивается при ходьбе
    ctx.fillStyle = hairGrad(ctx, c.hair);
    ctx.beginPath();
    ctx.moveTo(3.6, -12.6);
    ctx.bezierCurveTo(9.4, -13.2, 10.8 + sw * 0.5, -6.5, 8.8 + sw, -0.4);
    ctx.quadraticCurveTo(9.2 + sw, 1.8, 7.4 + sw * 1.2, 2.2);
    ctx.quadraticCurveTo(8.2 + sw * 0.8, -0.2, 7.6 + sw * 0.6, -4.2);
    ctx.bezierCurveTo(7.2, -7.8, 6.6, -9.4, 3.2, -10.0);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,244,226,0.32)'; ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(6.8, -11.2); ctx.quadraticCurveTo(9.4 + sw * 0.4, -7, 8.5 + sw, -1.5); ctx.stroke();
  } else if (st === 'pigtails') {
    ctx.fillStyle = hairGrad(ctx, c.hair);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 6.2, -9.4);
      ctx.bezierCurveTo(s * 10.6, -9.0, s * 10.6 + sw * 0.5, -2.5, s * 8.8 + sw, 1.8);
      ctx.quadraticCurveTo(s * 8.0 + sw, 2.4, s * 7.6 + sw * 0.8, 0.6);
      ctx.bezierCurveTo(s * 8.4, -2.8, s * 8.0, -6.2, s * 6.2, -7.4);
      ctx.closePath(); ctx.fill();
    }
  } else if (st === 'curly' && c.girl) {
    for (const [x, y, r] of CURLS_BACK) curl(ctx, sh(c.hair, -0.06), x + (y > -3 ? sw * 0.4 : 0), y, r);
  }
}

function drawHairFront(ctx, c, t) {
  if (c.hero) { drawHeroHairFront(ctx, 0, 0, 1, c.hair); return; }
  const hair = c.hair, st = c.hairStyle, sw = t.sway;
  const g = hairGrad(ctx, hair);
  ctx.fillStyle = g;
  if (st === 'curly') {
    // кудри: подложка + пушистые завитки с собственным объёмом
    crownPath(ctx, 'bangs', 0.8, -6.2); ctx.fill();
    for (const [x, y, r] of CURLS_FRONT) curl(ctx, hair, x, y, r);
    ctx.strokeStyle = lum(hair) < 0.25 ? 'rgba(255,236,214,0.26)' : 'rgba(255,248,232,0.4)';
    ctx.lineWidth = 0.45;
    for (const [x, y, r] of [CURLS_FRONT[1], CURLS_FRONT[2], CURLS_FRONT[3], CURLS_FRONT[9]]) {
      ctx.beginPath(); ctx.arc(x, y, r * 0.6, Math.PI * 1.1, Math.PI * 1.55); ctx.stroke();
    }
    return;
  }
  switch (st) {
    case 'bun': {
      // пучок на макушке + резинка
      ctx.fillStyle = RG(ctx, -1, -16.6, 0.2, 0, -15.6, 3.3, [0, sh(hair, 0.3), 0.6, sh(hair, 0.02), 1, sh(hair, -0.2)]);
      ctx.beginPath(); ctx.arc(0, -15.8, 3.1, 0, TAU); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'multiply';
      ctx.strokeStyle = sh(hair, -0.15); ctx.globalAlpha = 0.55; ctx.lineWidth = 0.35;
      ctx.beginPath(); ctx.arc(0.3, -15.6, 1.7, Math.PI * 0.9, Math.PI * 2.2); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = g;
      crownPath(ctx, 'part', 0.1, -6.0); ctx.fill();
      ctx.fillStyle = sh(c.accent || '#e76f8a', 0);
      ctx.beginPath(); ctx.ellipse(0, -13.4, 2.0, 0.6, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = g;
      curtains(ctx, 4.6, 0.3, sw * 0.5);
      break;
    }
    case 'ponytail':
      crownPath(ctx, 'side', 0.4, -6.0); ctx.fill();
      curtains(ctx, 5.4, 0.4, sw * 0.5);
      tie(ctx, 5.3, -12.0, 1.05, c.accent || '#e76f8a');
      break;
    case 'pigtails':
      crownPath(ctx, 'part', 0.3, -6.0); ctx.fill();
      tie(ctx, -6.6, -8.8, 1.0, c.accent || '#e76f8a');
      tie(ctx, 6.6, -8.8, 1.0, c.accent || '#e76f8a');
      break;
    case 'bob':
      crownPath(ctx, 'bangs', 0.8, -6.0); ctx.fill();
      curtains(ctx, 9.0, 0.9, sw * 0.5);
      break;
    case 'straight':
      crownPath(ctx, 'part', 0.6, -6.0); ctx.fill();
      curtains(ctx, 11.4, 0.5, sw);
      break;
    case 'long':
      crownPath(ctx, 'part', 0.8, -6.0); ctx.fill();
      curtains(ctx, 13.2, 0.2, sw);
      break;
    case 'quiff':
      crownPath(ctx, 'swept', 0.3, -6.8); ctx.fill();
      // приподнятая волна надо лбом
      ctx.beginPath();
      ctx.moveTo(-4.6, -11.8);
      ctx.bezierCurveTo(-4.4, -15.8, 0.4, -17.0, 4.2, -15.0);
      ctx.quadraticCurveTo(5.6, -13.8, 4.8, -12.0);
      ctx.quadraticCurveTo(0, -13.4, -4.6, -11.8); ctx.closePath(); ctx.fill();
      break;
    case 'buzz':
      crownPath(ctx, 'buzz', -0.9, -7.4); ctx.fill();
      break;
    case 'sidepart':
      crownPath(ctx, 'side', 0.3, -6.8); ctx.fill();
      break;
    default:
      if (c.girl) {
        // короткая женская стрижка (пикси)
        crownPath(ctx, 'side', 0.5, -6.0); ctx.fill();
        curtains(ctx, 5.6, 0.4, sw * 0.4);
      } else {
        crownPath(ctx, 'swept', 0.5, -6.8); ctx.fill();
        // торчащие пряди-вихры на макушке
        ctx.beginPath();
        ctx.moveTo(-2.2, -14.4); ctx.quadraticCurveTo(-1.6, -16.4, 0.4, -16.2);
        ctx.quadraticCurveTo(-0.6, -15.4, -0.2, -14.4); ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0.8, -14.5); ctx.quadraticCurveTo(2.4, -16.0, 3.9, -15.2);
        ctx.quadraticCurveTo(2.9, -14.9, 2.9, -14.0); ctx.closePath(); ctx.fill();
      }
  }
  hairShine(ctx, c, st);
}

// ============================================================
//  Аксессуары
// ============================================================
function drawGlasses(ctx, c) {
  const kind = c.glasses;
  ctx.save();
  ctx.lineWidth = 0.42; ctx.strokeStyle = kind === 'sol' ? '#2a1a3a' : c.glassCol;
  for (const s of [-1, 1]) {
    const ex = s * 2.75, ey = -5.9;
    ctx.beginPath();
    if (kind === 'round') ctx.arc(ex, ey, 1.95, 0, TAU);
    else rr(ctx, ex - 2.05, ey - 1.75, 4.1, 3.4, 1.4);
    if (kind === 'sol') {
      ctx.fillStyle = LG(ctx, 0, -7.7, 0, -4.2, [0, 'rgba(70,45,95,0.95)', 1, 'rgba(25,18,40,0.95)']);
    } else {
      ctx.fillStyle = 'rgba(215,236,250,0.22)';
    }
    ctx.fill(); ctx.stroke();
    // блик на стекле
    ctx.strokeStyle = kind === 'sol' ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 0.3;
    ctx.beginPath(); ctx.moveTo(ex - 1.1, ey - 0.2); ctx.lineTo(ex - 0.2, ey - 1.1); ctx.stroke();
    ctx.strokeStyle = kind === 'sol' ? '#2a1a3a' : c.glassCol; ctx.lineWidth = 0.42;
    // дужка к уху
    ctx.beginPath(); ctx.moveTo(s * (kind === 'round' ? 4.7 : 4.8), -6.3); ctx.lineTo(s * 6.5, -6.6); ctx.stroke();
  }
  // перемычка
  ctx.beginPath(); ctx.moveTo(-0.8, -6.3); ctx.quadraticCurveTo(0, -6.9, 0.8, -6.3); ctx.stroke();
  ctx.restore();
}

function drawEarrings(ctx) {
  for (const s of [-1, 1]) {
    const x = s * 6.55;
    ctx.fillStyle = '#e0a82e';
    ctx.beginPath(); ctx.arc(x, -3.9, 0.4, 0, TAU); ctx.fill();
    ctx.fillStyle = RG(ctx, x - 0.3, -2.9, 0.05, x, -2.6, 1.0, [0, '#fff3b0', 0.5, '#f4c430', 1, '#b8860b']);
    ctx.beginPath(); ctx.ellipse(x, -2.65, 0.75, 0.95, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath(); ctx.arc(x - 0.25, -2.95, 0.22, 0, TAU); ctx.fill();
  }
}

// ============================================================
//  Головные уборы
// ============================================================
function drawHatU(ctx, hat, c) {
  ctx.save();
  if (hat === 'gorra' || hat === 'cap') {
    const col = hat === 'gorra' ? '#e76f51' : c.hatColor;
    ctx.fillStyle = RG(ctx, -2.5, -15, 0.5, 0, -11, 8.5, [0, sh(col, 0.22), 0.6, col, 1, sh(col, -0.2)]);
    ctx.beginPath();
    ctx.moveTo(-7.1, -9.3);
    ctx.bezierCurveTo(-7.6, -14.4, -4.4, -16.4, 0, -16.4);
    ctx.bezierCurveTo(4.4, -16.4, 7.6, -14.4, 7.1, -9.3);
    ctx.quadraticCurveTo(0, -10.6, -7.1, -9.3); ctx.closePath(); ctx.fill();
    // швы панелей
    ctx.strokeStyle = sh(col, -0.25); ctx.lineWidth = 0.3;
    ctx.beginPath(); ctx.moveTo(0, -16.2); ctx.quadraticCurveTo(-2.6, -13.6, -3.4, -10.0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -16.2); ctx.quadraticCurveTo(2.6, -13.6, 3.4, -10.0); ctx.stroke();
    ctx.fillStyle = sh(col, -0.1);
    ctx.beginPath(); ctx.arc(0, -16.2, 0.7, 0, TAU); ctx.fill();
    // козырёк смотрит на зрителя
    ctx.fillStyle = LG(ctx, 0, -11, 0, -8, [0, sh(col, -0.08), 1, sh(col, -0.3)]);
    ctx.beginPath();
    ctx.moveTo(-6.4, -9.8);
    ctx.quadraticCurveTo(0.6, -11.3, 7.5, -9.4);
    ctx.quadraticCurveTo(7.9, -8.2, 1.2, -8.0);
    ctx.quadraticCurveTo(-5.8, -8.1, -6.4, -9.8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,225,0.35)'; ctx.lineWidth = 0.3;
    ctx.beginPath(); ctx.moveTo(-5.6, -9.9); ctx.quadraticCurveTo(0.6, -11.1, 6.8, -9.6); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,225,0.3)'; ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.moveTo(-4.6, -13.6); ctx.quadraticCurveTo(-2.6, -15.6, 0, -15.8); ctx.stroke();
  } else if (hat === 'beanie') {
    const col = c.hatColor;
    ctx.fillStyle = RG(ctx, -2.5, -15, 0.5, 0, -11, 8.5, [0, sh(col, 0.2), 0.6, col, 1, sh(col, -0.2)]);
    ctx.beginPath();
    ctx.moveTo(-7.2, -9.4);
    ctx.bezierCurveTo(-7.7, -14.6, -4.4, -16.6, 0, -16.6);
    ctx.bezierCurveTo(4.4, -16.6, 7.7, -14.6, 7.2, -9.4);
    ctx.closePath(); ctx.fill();
    // вязка
    ctx.save(); ctx.globalCompositeOperation = 'multiply';
    ctx.strokeStyle = 'rgba(120,70,40,0.22)'; ctx.lineWidth = 0.3;
    for (const x of [-4.2, -1.4, 1.4, 4.2]) {
      ctx.beginPath(); ctx.moveTo(x * 0.4, -16.2); ctx.quadraticCurveTo(x * 0.95, -14, x, -10.6); ctx.stroke();
    }
    ctx.restore();
    // отворот
    ctx.fillStyle = LG(ctx, 0, -11.6, 0, -8.4, [0, sh(col, -0.02), 1, sh(col, -0.2)]);
    ctx.beginPath();
    ctx.moveTo(-7.5, -10.8); ctx.quadraticCurveTo(0, -12.3, 7.5, -10.8);
    ctx.lineTo(7.4, -8.7); ctx.quadraticCurveTo(0, -10.1, -7.4, -8.7); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(120,70,40,0.25)'; ctx.lineWidth = 0.25;
    for (let x = -6.3; x <= 6.4; x += 1.05) {
      const yc = -11.55 + (x / 7.5) * (x / 7.5) * 0.75;
      ctx.beginPath(); ctx.moveTo(x, yc + 0.2); ctx.lineTo(x, yc + 1.95); ctx.stroke();
    }
    // помпон
    const pc = sh(col, 0.32);
    ctx.fillStyle = RG(ctx, -0.6, -17.9, 0.1, 0, -17.2, 2.1, [0, sh(pc, 0.12), 1, sh(pc, -0.12)]);
    ctx.beginPath(); ctx.arc(0, -17.2, 2.0, 0, TAU); ctx.fill();
    for (const [dx, dy] of [[-1.5, -16.4], [1.5, -16.5], [-1.1, -18.5], [1.2, -18.4]]) {
      ctx.beginPath(); ctx.arc(dx, dy, 0.8, 0, TAU); ctx.fill();
    }
  } else if (hat === 'sombrero') {
    // соломенная шляпа с широкими полями
    ctx.fillStyle = RG(ctx, -3, -12.6, 1, 0, -11.2, 13, [0, '#f6dc98', 0.6, '#e6c070', 1, '#c99a4a']);
    ctx.beginPath(); ctx.ellipse(0, -11.2, 12.6, 3.0, 0, 0, TAU); ctx.fill();
    ctx.save(); ctx.globalCompositeOperation = 'multiply';
    ctx.strokeStyle = 'rgba(150,100,40,0.35)'; ctx.lineWidth = 0.3;
    ctx.beginPath(); ctx.ellipse(0, -11.2, 10.2, 2.35, 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, -11.2, 7.8, 1.8, 0, 0, TAU); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = '#b8873e'; ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.ellipse(0, -11.2, 12.6, 3.0, 0, 0, TAU); ctx.stroke();
    // тулья
    ctx.fillStyle = RG(ctx, -2, -18, 0.5, 0, -14.5, 6.5, [0, '#f8e2a6', 0.6, '#e3bc6a', 1, '#b98a3e']);
    ctx.beginPath();
    ctx.moveTo(-5, -11.5);
    ctx.bezierCurveTo(-5.4, -16.8, -3.2, -19.2, 0, -19.2);
    ctx.bezierCurveTo(3.2, -19.2, 5.4, -16.8, 5, -11.5);
    ctx.quadraticCurveTo(0, -10.3, -5, -11.5); ctx.closePath(); ctx.fill();
    // лента с узором
    ctx.fillStyle = '#d0463f';
    ctx.beginPath();
    ctx.moveTo(-5.1, -12.9); ctx.quadraticCurveTo(0, -11.7, 5.1, -12.9);
    ctx.lineTo(5.0, -11.6); ctx.quadraticCurveTo(0, -10.4, -5.0, -11.6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#f6d36b'; ctx.lineWidth = 0.28;
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      const x = -4.4 + i * 1.1, y = -12.15 + (x / 5) * (x / 5) * -0.5 + 0.55 + (i % 2 ? -0.35 : 0.35);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  } else if (hat === 'boina') {
    const col = c.hatColor || '#46587f';
    ctx.fillStyle = RG(ctx, -3.5, -15, 0.5, -1, -12.6, 8.5, [0, sh(col, 0.22), 0.6, col, 1, sh(col, -0.2)]);
    ctx.beginPath(); ctx.ellipse(-1.2, -13.0, 8.0, 3.8, -0.16, 0, TAU); ctx.fill();
    ctx.strokeStyle = sh(col, -0.2); ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.ellipse(0, -11.2, 6.3, 1.3, 0, 0.05 * Math.PI, 0.95 * Math.PI); ctx.stroke();
    ctx.strokeStyle = sh(col, -0.22); ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(-1.6, -16.6); ctx.quadraticCurveTo(-1.2, -17.6, -0.4, -17.8); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,244,230,0.3)'; ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.ellipse(-1.2, -13.0, 6.6, 2.7, -0.16, 1.1 * Math.PI, 1.5 * Math.PI); ctx.stroke();
  } else if (hat === 'corona') {
    ctx.fillStyle = LG(ctx, 0, -17.5, 0, -10.6, [0, '#fff1a8', 0.45, '#f4c430', 1, '#b8860b']);
    ctx.beginPath();
    ctx.moveTo(-5.6, -10.8);
    ctx.lineTo(-6.3, -15.0); ctx.lineTo(-3.3, -12.8);
    ctx.lineTo(0, -16.8); ctx.lineTo(3.3, -12.8);
    ctx.lineTo(6.3, -15.0); ctx.lineTo(5.6, -10.8);
    ctx.quadraticCurveTo(0, -10.0, -5.6, -10.8); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#a8780a'; ctx.lineWidth = 0.32; ctx.stroke();
    // обод
    ctx.strokeStyle = '#d9a520'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(-5.7, -11.9); ctx.quadraticCurveTo(0, -11.1, 5.7, -11.9); ctx.stroke();
    // шарики на зубцах
    for (const [x, y] of [[-6.3, -15.0], [0, -16.8], [6.3, -15.0]]) {
      ctx.fillStyle = RG(ctx, x - 0.25, y - 0.25, 0.05, x, y, 0.8, [0, '#fffbe0', 1, '#e0a82e']);
      ctx.beginPath(); ctx.arc(x, y, 0.75, 0, TAU); ctx.fill();
    }
    // камни
    ctx.fillStyle = RG(ctx, -0.3, -12.8, 0.05, 0, -12.5, 1.1, [0, '#ff9ab0', 0.5, '#e23a6e', 1, '#8a1438']);
    ctx.beginPath(); ctx.ellipse(0, -12.5, 0.95, 1.1, 0, 0, TAU); ctx.fill();
    for (const s of [-1, 1]) {
      ctx.fillStyle = RG(ctx, s * 3.5 - 0.2, -12.1, 0.05, s * 3.5, -11.9, 0.7, [0, '#9ff0c8', 1, '#1f7a52']);
      ctx.beginPath(); ctx.arc(s * 3.5, -11.9, 0.62, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(-0.3, -12.9, 0.28, 0, TAU); ctx.fill();
  } else if (hat === 'lazo') {
    // бант: две петли со складками, узелок и хвостики
    const col = '#e23a6e', bx = 2.8, by = -12.6;
    ctx.fillStyle = sh(col, -0.1);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + s * 1.4, by + 2.0, bx + s * 1.0, by + 3.8);
      ctx.lineTo(bx + s * 2.2, by + 3.4);
      ctx.quadraticCurveTo(bx + s * 1.8, by + 1.6, bx + s * 0.6, by);
      ctx.closePath(); ctx.fill();
    }
    for (const s of [-1, 1]) {
      ctx.fillStyle = RG(ctx, bx + s * 2.6, by - 1.2, 0.2, bx + s * 2.2, by, 4.2, [0, sh(col, 0.28), 0.6, col, 1, sh(col, -0.2)]);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.bezierCurveTo(bx + s * 1.4, by - 3.6, bx + s * 5.4, by - 3.4, bx + s * 4.8, by);
      ctx.bezierCurveTo(bx + s * 5.2, by + 2.6, bx + s * 1.6, by + 2.4, bx, by);
      ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'multiply';
      ctx.strokeStyle = 'rgba(140,30,70,0.4)'; ctx.lineWidth = 0.35;
      ctx.beginPath(); ctx.moveTo(bx + s * 0.9, by - 0.3); ctx.quadraticCurveTo(bx + s * 2.6, by - 0.4, bx + s * 3.6, by - 1.6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bx + s * 0.9, by + 0.3); ctx.quadraticCurveTo(bx + s * 2.6, by + 0.6, bx + s * 3.6, by + 1.4); ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = RG(ctx, bx - 0.3, by - 0.3, 0.05, bx, by, 1.3, [0, sh(col, 0.15), 1, sh(col, -0.22)]);
    ctx.beginPath(); ctx.ellipse(bx, by, 1.05, 1.25, 0, 0, TAU); ctx.fill();
  } else if (hat === 'flor') {
    // гибискус у виска
    const fx = 5.0, fy = -11.4;
    ctx.fillStyle = '#5f9a55';
    ctx.beginPath(); ctx.ellipse(fx + 2.6, fy + 1.6, 2.2, 0.9, 0.7, 0, TAU); ctx.fill();
    ctx.fillStyle = '#7fb069';
    ctx.beginPath(); ctx.ellipse(fx - 2.2, fy + 2.0, 2.0, 0.85, -0.6, 0, TAU); ctx.fill();
    ctx.fillStyle = RG(ctx, fx, fy, 0, fx, fy, 3.6, [0, '#ffd6e4', 0.35, '#f78fb5', 0.75, '#ef5f98', 1, '#d63c78']);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU - Math.PI / 2;
      ctx.beginPath(); ctx.ellipse(fx + Math.cos(a) * 1.7, fy + Math.sin(a) * 1.7, 1.95, 1.5, a, 0, TAU); ctx.fill();
    }
    ctx.save(); ctx.globalCompositeOperation = 'multiply';
    ctx.strokeStyle = 'rgba(170,40,90,0.35)'; ctx.lineWidth = 0.25;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU - Math.PI / 2;
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + Math.cos(a) * 2.6, fy + Math.sin(a) * 2.6); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath(); ctx.arc(fx, fy, 0.75, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f4a259';
    for (const [dx, dy] of [[0.5, -1.2], [1.1, -0.7], [-0.2, -1.4]]) { ctx.beginPath(); ctx.arc(fx + dx, fy + dy, 0.25, 0, TAU); ctx.fill(); }
  }
  ctx.restore();
}

// ============================================================
//  Транспорт. layer: 'back' — рисуется до персонажа, 'front' — после.
//  Начало координат — (sx, sy), единица — u.
// ============================================================
const VEH_LIFT = { horse: -4, moto: -2, bike: -2, scooter: -1.7, car: -3, yacht: -2, heli: -5, skateboard: -1.9 };

function wheel(ctx, x, y, r, tire, spin, spokes) {
  ctx.strokeStyle = '#2b2522'; ctx.lineWidth = tire;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
  ctx.strokeStyle = '#cfc6ba'; ctx.lineWidth = 0.4;
  ctx.beginPath(); ctx.arc(x, y, r - tire * 0.6, 0, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(210,200,188,0.85)'; ctx.lineWidth = 0.22;
  ctx.beginPath();
  for (let i = 0; i < spokes; i++) {
    const a = spin + i * TAU / spokes;
    ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * (r - tire * 0.6), y + Math.sin(a) * (r - tire * 0.6));
  }
  ctx.stroke();
  ctx.fillStyle = '#d8d0c4';
  ctx.beginPath(); ctx.arc(x, y, 0.7, 0, TAU); ctx.fill();
}

function drawVehicleU(ctx, veh, phase, layer, moving) {
  const spin = phase * 4;
  const back = layer === 'back';
  if (veh === 'skateboard') {
    if (!back) return;
    shadowU(ctx, 0, 14.4, 10.5, 2.0, 0.25);
    for (const wx of [-6.2, 6.2]) {
      ctx.fillStyle = '#8a817a'; rr(ctx, wx - 1.6, 12.8, 3.2, 0.7, 0.3); ctx.fill();
      ctx.fillStyle = RG(ctx, wx - 0.4, 13.6, 0.1, wx, 13.9, 1.6, [0, '#fff0b0', 1, '#e0a840']);
      ctx.beginPath(); ctx.ellipse(wx, 13.9, 1.45, 1.2, 0, 0, TAU); ctx.fill();
    }
    // дека с загнутыми концами
    ctx.fillStyle = LG(ctx, 0, 11, 0, 13.4, [0, '#e2aa62', 1, '#a8692e']);
    ctx.beginPath();
    ctx.moveTo(-8.4, 11.2); ctx.quadraticCurveTo(-10.6, 10.4, -10.2, 12.2);
    ctx.quadraticCurveTo(-9.8, 13.4, -8.2, 13.2); ctx.lineTo(8.2, 13.2);
    ctx.quadraticCurveTo(9.8, 13.4, 10.2, 12.2); ctx.quadraticCurveTo(10.6, 10.4, 8.4, 11.2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e76f51';
    ctx.beginPath(); ctx.ellipse(0, 12.6, 3.4, 0.45, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2f2a2e';
    ctx.beginPath();
    ctx.moveTo(-8.4, 11.0); ctx.quadraticCurveTo(-10.2, 10.4, -9.8, 11.6);
    ctx.lineTo(9.8, 11.6); ctx.quadraticCurveTo(10.2, 10.4, 8.4, 11.0); ctx.closePath(); ctx.fill();
  } else if (veh === 'scooter') {
    // самокат: дека и колёса сзади, руль — спереди
    if (back) {
      shadowU(ctx, 0.5, 14.2, 10.5, 2.0, 0.24);
      wheel(ctx, -7.0, 12.4, 1.8, 0.9, spin, 4);
      wheel(ctx, 7.6, 12.4, 1.9, 0.9, spin, 4);
      ctx.fillStyle = LG(ctx, 0, 10.4, 0, 12.4, [0, '#7fb3e0', 1, '#3a6ea5']);
      rr(ctx, -7.6, 10.4, 15.6, 1.8, 0.9); ctx.fill();
      ctx.fillStyle = '#2f2a2e'; rr(ctx, -6.8, 10.3, 13, 0.6, 0.3); ctx.fill();
      ctx.strokeStyle = '#3a6ea5'; ctx.lineWidth = 0.6;
      ctx.beginPath(); ctx.arc(-7.0, 12.4, 2.4, Math.PI * 1.05, Math.PI * 1.6); ctx.stroke();
    } else {
      ctx.strokeStyle = LG(ctx, 6, 0, 8, 0, [0, '#f0ebe4', 1, '#9a9088']); ctx.lineWidth = 1.0;
      ctx.beginPath(); ctx.moveTo(7.4, 11.2); ctx.lineTo(6.6, -0.6); ctx.stroke();
      ctx.strokeStyle = '#8a817a'; ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.moveTo(4.0, -0.9); ctx.quadraticCurveTo(6.6, -1.4, 9.2, -0.9); ctx.stroke();
      ctx.strokeStyle = '#2f2a2e'; ctx.lineWidth = 0.95;
      ctx.beginPath(); ctx.moveTo(3.6, -0.85); ctx.lineTo(4.6, -0.95); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8.6, -0.95); ctx.lineTo(9.6, -0.85); ctx.stroke();
      ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(5.6, -1.6, 0.5, 0, TAU); ctx.fill();
    }
  } else if (veh === 'bike') {
    if (back) return;
    shadowU(ctx, 0, 14.6, 13.5, 2.4, 0.24);
    const wy = 8.8;
    wheel(ctx, -8.5, wy, 5.3, 1.3, spin, 8);
    wheel(ctx, 8.5, wy, 5.3, 1.3, spin, 8);
    // рама
    ctx.strokeStyle = LG(ctx, 0, 1, 0, 9, [0, '#f07a83', 1, '#c2414f']); ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-8.5, wy); ctx.lineTo(-2.6, 2.6); ctx.lineTo(0.6, 8.4); ctx.closePath();
    ctx.moveTo(-2.6, 2.6); ctx.lineTo(6.2, 2.8); ctx.lineTo(0.6, 8.4);
    ctx.moveTo(6.2, 2.8); ctx.lineTo(8.5, wy);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,230,0.45)'; ctx.lineWidth = 0.3;
    ctx.beginPath(); ctx.moveTo(-2.4, 2.3); ctx.lineTo(6.0, 2.5); ctx.stroke();
    // шатун и педаль
    ctx.fillStyle = '#8a817a'; ctx.beginPath(); ctx.arc(0.6, 8.4, 1.3, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#5a524c'; ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.moveTo(0.6, 8.4); ctx.lineTo(0.6 + Math.cos(spin * 0.5) * 2.2, 8.4 + Math.sin(spin * 0.5) * 2.2); ctx.stroke();
    // руль и корзинка с цветами
    ctx.strokeStyle = '#6a625c'; ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.moveTo(6.2, 2.8); ctx.lineTo(6.5, 0.2); ctx.quadraticCurveTo(7.4, -0.6, 8.8, -0.4); ctx.stroke();
    ctx.fillStyle = LG(ctx, 0, 0.6, 0, 4.2, [0, '#e0b478', 1, '#a8743e']);
    rr(ctx, 6.6, 0.8, 4.6, 3.4, [0.4, 0.4, 1.4, 1.4]); ctx.fill();
    ctx.strokeStyle = 'rgba(110,60,30,0.4)'; ctx.lineWidth = 0.25;
    ctx.beginPath();
    for (const x of [7.8, 9.0, 10.2]) { ctx.moveTo(x, 1.0); ctx.lineTo(x, 4.0); }
    ctx.moveTo(6.8, 2.5); ctx.lineTo(11.0, 2.5);
    ctx.stroke();
    for (const [x, col] of [[7.6, '#f78fb5'], [8.9, '#f6d36b'], [10.2, '#fffaf2']]) {
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, 0.5, 0.75, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = '#7fb069'; ctx.beginPath(); ctx.ellipse(9.6, 0.9, 0.9, 0.4, 0.4, 0, TAU); ctx.fill();
  } else if (veh === 'horse') {
    const sw = moving ? Math.sin(phase * 1.5) * 0.8 : 0;
    if (back) {
      // хвост
      ctx.fillStyle = LG(ctx, -13, 2, -8, 12, [0, '#6a3f22', 1, '#3a2214']);
      ctx.beginPath();
      ctx.moveTo(-8.8, 2.6);
      ctx.bezierCurveTo(-12.6, 3.0, -13.2 + sw, 8, -11.8 + sw, 12.4);
      ctx.quadraticCurveTo(-10.6 + sw, 10, -10.2, 7.4);
      ctx.quadraticCurveTo(-9.6, 5, -8.4, 4.6); ctx.closePath(); ctx.fill();
      return;
    }
    shadowU(ctx, 0, 15, 12.5, 2.8, 0.26);
    // ноги с рысью
    const legs = [[-6.6, 0], [-3.8, Math.PI], [4.2, Math.PI], [7.0, 0]];
    legs.forEach(([lx, ph], i) => {
      const lift = moving ? Math.max(0, Math.sin(phase * 1.5 + ph)) * 1.6 : 0;
      ctx.save(); ctx.translate(lx, -lift);
      ctx.fillStyle = LG(ctx, -1.1, 0, 1.1, 0, [0, '#9a5a2c', 1, '#6a3a1a']);
      rr(ctx, -1.1, 7, 2.2, 6.6, 1.0); ctx.fill();
      if (i === 1 || i === 3) { ctx.fillStyle = '#f6efe4'; rr(ctx, -1.15, 11.0, 2.3, 1.6, 0.6); ctx.fill(); }
      ctx.fillStyle = '#4a3428'; rr(ctx, -1.25, 12.4, 2.5, 1.3, 0.5); ctx.fill();
      ctx.restore();
    });
    // тело
    ctx.fillStyle = RG(ctx, -3, 3, 1, 0, 6, 11, [0, '#c98a50', 0.6, '#a8642e', 1, '#7a4520']);
    ctx.beginPath(); ctx.ellipse(0, 5.8, 10.2, 5.0, 0, 0, TAU); ctx.fill();
    // шея и голова
    ctx.beginPath();
    ctx.moveTo(5.0, 2.4);
    ctx.bezierCurveTo(7.0, -1.0, 8.4, -4.4, 10.2, -5.6);
    ctx.lineTo(12.4, -2.8);
    ctx.bezierCurveTo(11.0, -1.0, 10.4, 2.2, 9.4, 5.4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = RG(ctx, 10.4, -5, 0.5, 11.4, -3.4, 4.2, [0, '#c98a50', 0.7, '#a8642e', 1, '#7a4520']);
    ctx.beginPath(); ctx.ellipse(11.4, -3.4, 2.5, 3.8, 0.55, 0, TAU); ctx.fill();
    ctx.fillStyle = '#d9a878';
    ctx.beginPath(); ctx.ellipse(13.0, -1.2, 1.7, 1.4, 0.5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#5a3420';
    ctx.beginPath(); ctx.arc(13.5, -1.0, 0.3, 0, TAU); ctx.fill();
    // глаз с бликом
    ctx.fillStyle = '#2a1a12'; ctx.beginPath(); ctx.arc(11.0, -4.6, 0.55, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(10.85, -4.8, 0.2, 0, TAU); ctx.fill();
    // ухо
    ctx.fillStyle = '#8a4e24';
    ctx.beginPath(); ctx.ellipse(10.0, -7.2, 0.6, 1.4, -0.25, 0, TAU); ctx.fill();
    // грива
    ctx.fillStyle = '#4a2c1a';
    ctx.beginPath();
    ctx.moveTo(9.6, -6.6);
    ctx.quadraticCurveTo(7.0, -4.6, 5.6, -0.6 + sw * 0.3);
    ctx.quadraticCurveTo(5.0, 1.4, 4.4, 2.6);
    ctx.quadraticCurveTo(6.6, 1.2, 7.4, -1.2);
    ctx.quadraticCurveTo(8.6, -3.8, 10.6, -5.6);
    ctx.closePath(); ctx.fill();
    // уздечка
    ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 0.35;
    ctx.beginPath(); ctx.moveTo(12.6, -2.2); ctx.quadraticCurveTo(10.8, -2.6, 9.8, -5.4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(12.4, -1.6); ctx.quadraticCurveTo(8, 1.2, 4.2, 2.4); ctx.stroke();
    // попона и седло
    ctx.fillStyle = LG(ctx, 0, 1, 0, 8, [0, '#e0646a', 1, '#a83a44']);
    rr(ctx, -5.2, 1.2, 10.4, 6.2, 2.4); ctx.fill();
    ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 0.4;
    rr(ctx, -4.6, 1.8, 9.2, 5.0, 2.0); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,246,232,0.35)'; ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.ellipse(0, 5.8, 9.4, 4.4, 0, 1.08 * Math.PI, 1.3 * Math.PI); ctx.stroke();
  } else if (veh === 'moto') {
    if (back) return;
    shadowU(ctx, 0, 15, 14.5, 2.8, 0.26);
    for (const wx of [-10, 10]) {
      wheel(ctx, wx, 8.6, 5.4, 2.0, spin, 5);
      ctx.fillStyle = RG(ctx, wx - 0.6, 8, 0.2, wx, 8.6, 2.2, [0, '#f2eee8', 1, '#8a8480']);
      ctx.beginPath(); ctx.arc(wx, 8.6, 1.6, 0, TAU); ctx.fill();
    }
    // крыло над задним колесом
    ctx.strokeStyle = '#a83232'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(-10, 8.6, 6.6, Math.PI * 1.05, Math.PI * 1.55); ctx.stroke();
    // мотор и выхлоп
    ctx.fillStyle = LG(ctx, 0, 6, 0, 10, [0, '#7a7480', 1, '#45404a']);
    rr(ctx, -3.2, 6.2, 6.4, 3.8, 1.3); ctx.fill();
    ctx.strokeStyle = LG(ctx, 0, 8.6, 0, 10.2, [0, '#fbf8f4', 1, '#9a948e']); ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(-1.8, 9.4); ctx.quadraticCurveTo(-7, 10.2, -12.6, 9.6); ctx.stroke();
    // вилка
    ctx.strokeStyle = '#c8c2bc'; ctx.lineWidth = 1.0;
    ctx.beginPath(); ctx.moveTo(6.4, 0.8); ctx.lineTo(10, 8.6); ctx.stroke();
    // бак и корпус
    ctx.fillStyle = RG(ctx, -2, 2.6, 0.5, 0, 5, 9, [0, '#f07a6a', 0.6, '#d0453a', 1, '#8a2424']);
    ctx.beginPath();
    ctx.moveTo(-9.6, 4.6);
    ctx.quadraticCurveTo(-9.0, 2.0, -5.0, 2.2);
    ctx.quadraticCurveTo(-1.0, 0.6, 4.0, 1.4);
    ctx.quadraticCurveTo(8.2, 1.6, 8.0, 4.4);
    ctx.quadraticCurveTo(7.0, 6.8, 2.4, 6.6);
    ctx.lineTo(-6.0, 6.6);
    ctx.quadraticCurveTo(-9.8, 6.6, -9.6, 4.6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,230,0.4)';
    ctx.beginPath(); ctx.ellipse(-1, 2.6, 3.6, 0.8, -0.05, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f6efe4';
    ctx.beginPath(); ctx.ellipse(1.6, 4.4, 1.5, 0.6, 0, 0, TAU); ctx.fill();
    // фара
    ctx.fillStyle = RG(ctx, 8.6, 1.2, 0.2, 8.6, 1.2, 3.4, [0, 'rgba(255,243,196,0.9)', 0.4, 'rgba(255,230,150,0.35)', 1, 'rgba(255,230,150,0)']);
    ctx.beginPath(); ctx.arc(8.6, 1.2, 3.4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff6d2'; ctx.beginPath(); ctx.arc(8.6, 1.2, 1.3, 0, TAU); ctx.fill();
    // руль
    ctx.strokeStyle = '#3a3438'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(4.0, -1.4); ctx.quadraticCurveTo(6.4, -0.4, 8.6, -0.6); ctx.stroke();
  } else if (veh === 'car') {
    // кабриолет: сиденье сзади, кузов и стекло спереди
    if (back) {
      ctx.fillStyle = '#4a3a34';
      rr(ctx, -11, -1.2, 22, 4, 2); ctx.fill();
      ctx.fillStyle = LG(ctx, 0, -3.6, 0, 1, [0, '#dcbc8e', 1, '#a8825a']);
      rr(ctx, -7.2, -3.6, 14.4, 4.4, 2); ctx.fill();
      return;
    }
    shadowU(ctx, 0, 16.6, 17, 3.2, 0.26);
    const col = '#4a90c8';
    ctx.fillStyle = LG(ctx, 0, 1, 0, 12.4, [0, sh(col, 0.2), 0.5, col, 1, sh(col, -0.22)]);
    ctx.beginPath();
    ctx.moveTo(-15, 4.2); ctx.quadraticCurveTo(-15, 1.2, -12, 1.2);
    ctx.lineTo(12, 1.2); ctx.quadraticCurveTo(15.2, 1.4, 15.2, 4.6);
    ctx.lineTo(15.2, 9.4); ctx.quadraticCurveTo(15.2, 12.2, 12.4, 12.2);
    ctx.lineTo(-12.4, 12.2); ctx.quadraticCurveTo(-15, 12.2, -15, 9.6);
    ctx.closePath(); ctx.fill();
    // колёсные арки и колёса
    for (const wx of [-9.8, 9.8]) {
      ctx.fillStyle = sh(col, -0.35);
      ctx.beginPath(); ctx.ellipse(wx, 12.2, 4.8, 4.0, 0, Math.PI, TAU); ctx.fill();
      ctx.fillStyle = '#231f1d';
      ctx.beginPath(); ctx.arc(wx, 12.4, 3.7, 0, TAU); ctx.fill();
      ctx.fillStyle = RG(ctx, wx - 0.6, 11.8, 0.2, wx, 12.4, 2.2, [0, '#ffffff', 1, '#9a948e']);
      ctx.beginPath(); ctx.arc(wx, 12.4, 1.9, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(90,84,80,0.6)'; ctx.lineWidth = 0.25;
      ctx.beginPath();
      for (let i = 0; i < 5; i++) { const a = spin + i * TAU / 5; ctx.moveTo(wx, 12.4); ctx.lineTo(wx + Math.cos(a) * 1.8, 12.4 + Math.sin(a) * 1.8); }
      ctx.stroke();
    }
    // полоса, дверь, ручка
    ctx.fillStyle = '#f6efe4';
    ctx.beginPath(); ctx.moveTo(-14.6, 6.0); ctx.lineTo(14.8, 6.0); ctx.lineTo(14.8, 6.8); ctx.lineTo(-14.6, 6.8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = sh(col, -0.25); ctx.lineWidth = 0.3;
    ctx.beginPath(); ctx.moveTo(-4.6, 1.6); ctx.quadraticCurveTo(-4.8, 6, -4.2, 10.6); ctx.moveTo(4.6, 1.6); ctx.quadraticCurveTo(4.8, 6, 4.2, 10.6); ctx.stroke();
    ctx.fillStyle = '#e6e0d8'; rr(ctx, 1.6, 3.4, 2.0, 0.6, 0.3); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.moveTo(-12, 1.7); ctx.lineTo(12, 1.7); ctx.stroke();
    // бампер, фары
    ctx.fillStyle = LG(ctx, 0, 9.6, 0, 11, [0, '#fbf8f4', 1, '#9a948e']);
    rr(ctx, 13.6, 9.0, 2.2, 2.0, 0.9); ctx.fill();
    rr(ctx, -15.6, 9.0, 2.2, 2.0, 0.9); ctx.fill();
    ctx.fillStyle = RG(ctx, 14.4, 3.6, 0.2, 14.4, 3.6, 3, [0, 'rgba(255,243,196,0.95)', 0.4, 'rgba(255,230,150,0.35)', 1, 'rgba(255,230,150,0)']);
    ctx.beginPath(); ctx.arc(14.4, 3.6, 3, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff6d2'; ctx.beginPath(); ctx.ellipse(14.4, 3.6, 0.9, 1.2, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e0505a'; ctx.beginPath(); ctx.ellipse(-14.5, 3.8, 0.6, 1.0, 0, 0, TAU); ctx.fill();
    // лобовое стекло перед водителем
    ctx.fillStyle = 'rgba(205,232,250,0.3)';
    ctx.beginPath(); ctx.moveTo(-8.4, 1.3); ctx.lineTo(-6.8, -3.0); ctx.quadraticCurveTo(0, -3.6, 6.8, -3.0); ctx.lineTo(8.4, 1.3); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#d8d2cc'; ctx.lineWidth = 0.5; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 0.35;
    ctx.beginPath(); ctx.moveTo(-5.4, 0.4); ctx.lineTo(-3.8, -2.4); ctx.moveTo(-4.2, 0.6); ctx.lineTo(-3.0, -1.4); ctx.stroke();
  } else if (veh === 'heli') {
    const col = '#f39c12';
    if (back) {
      shadowU(ctx, 0, 17.5, 15, 3.0, 0.14);
      // мачта несущего винта
      ctx.strokeStyle = '#6a625c'; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, -21.5); ctx.stroke();
      // хвостовая балка и хвостовой винт
      ctx.fillStyle = LG(ctx, 0, 0, 0, 6, [0, sh(col, 0.15), 1, sh(col, -0.2)]);
      ctx.beginPath(); ctx.moveTo(-7, 1.6); ctx.quadraticCurveTo(-14, 2.0, -19.2, 1.2); ctx.lineTo(-19.6, 3.4); ctx.quadraticCurveTo(-13, 5.2, -7, 6.2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = sh(col, -0.1);
      ctx.beginPath(); ctx.ellipse(-19.2, 0.4, 1.0, 2.6, -0.2, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(240,236,228,0.35)';
      ctx.beginPath(); ctx.arc(-19.2, 2.2, 3.3, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(70,64,60,0.75)'; ctx.lineWidth = 0.5;
      ctx.beginPath();
      for (let i = 0; i < 2; i++) { const a = spin * 1.2 + i * Math.PI; ctx.moveTo(-19.2 - Math.cos(a) * 3.2, 2.2 - Math.sin(a) * 3.2); ctx.lineTo(-19.2 + Math.cos(a) * 3.2, 2.2 + Math.sin(a) * 3.2); }
      ctx.stroke();
      // кабина сзади
      ctx.fillStyle = RG(ctx, -3, -2, 1, 0, 2, 11, [0, sh(col, 0.2), 0.6, col, 1, sh(col, -0.25)]);
      ctx.beginPath(); ctx.ellipse(0, 2.2, 10.4, 8.6, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#5a4a44';
      ctx.beginPath(); ctx.ellipse(0, 0.6, 8.2, 6.2, 0, 0, TAU); ctx.fill();
      return;
    }
    // полозья
    ctx.strokeStyle = '#6a625c'; ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-4, 9.6); ctx.lineTo(-4.6, 13.2); ctx.moveTo(4, 9.6); ctx.lineTo(4.6, 13.2);
    ctx.moveTo(-10, 13.2); ctx.lineTo(9.6, 13.2); ctx.quadraticCurveTo(11.6, 13.2, 11.8, 11.6);
    ctx.stroke();
    // нижняя часть кабины
    ctx.fillStyle = LG(ctx, 0, 3, 0, 11, [0, sh(col, 0.08), 1, sh(col, -0.25)]);
    ctx.beginPath();
    ctx.moveTo(-10.2, 3.6); ctx.quadraticCurveTo(0, 5.2, 10.2, 3.6);
    ctx.bezierCurveTo(9.6, 8.2, 5.6, 10.8, 0, 10.8);
    ctx.bezierCurveTo(-5.6, 10.8, -9.6, 8.2, -10.2, 3.6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f6efe4';
    ctx.beginPath(); ctx.moveTo(-9.6, 5.8); ctx.quadraticCurveTo(0, 7.4, 9.6, 5.8); ctx.lineTo(9.2, 6.8); ctx.quadraticCurveTo(0, 8.4, -9.2, 6.8); ctx.closePath(); ctx.fill();
    // стеклянный купол
    ctx.fillStyle = 'rgba(200,232,252,0.28)';
    ctx.beginPath(); ctx.ellipse(0, 0.4, 8.6, 6.8, 0, Math.PI, TAU); ctx.lineTo(8.6, 3.9); ctx.quadraticCurveTo(0, 5.2, -8.6, 3.9); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 0.45;
    ctx.beginPath(); ctx.ellipse(0, 0.4, 7.4, 5.8, 0, 1.15 * Math.PI, 1.4 * Math.PI); ctx.stroke();
    // несущий винт: размытый диск + две лопасти
    ctx.fillStyle = 'rgba(240,236,228,0.22)';
    ctx.beginPath(); ctx.ellipse(0, -21.5, 17, 2.4, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(60,54,50,0.8)'; ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let i = 0; i < 2; i++) { const a = spin * 1.5 + i * Math.PI; ctx.moveTo(0, -21.5); ctx.lineTo(Math.cos(a) * 16.5, -21.5 + Math.sin(a) * 2.2); }
    ctx.stroke();
    ctx.fillStyle = '#5a524c'; ctx.beginPath(); ctx.ellipse(0, -21.5, 1.2, 0.7, 0, 0, TAU); ctx.fill();
  } else if (veh === 'yacht') {
    const t = performance.now() / 600;
    if (back) {
      // мачта, грот и стаксель за персонажем (мачта сбоку, чтобы паруса было видно)
      const mx = 7.6;
      ctx.strokeStyle = '#8a6a48'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(mx, 5); ctx.lineTo(mx, -22); ctx.stroke();
      ctx.fillStyle = LG(ctx, mx, -20, mx + 7, 4, [0, '#fffdf8', 1, '#e6dccb']);
      ctx.beginPath(); ctx.moveTo(mx + 0.4, -21); ctx.quadraticCurveTo(mx + 4.6, -8, mx + 6.8, 3.6); ctx.lineTo(mx + 0.4, 3.6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(150,120,90,0.35)'; ctx.lineWidth = 0.25;
      ctx.beginPath(); ctx.moveTo(mx + 0.4, -12); ctx.lineTo(mx + 4.2, -11); ctx.moveTo(mx + 0.4, -4); ctx.lineTo(mx + 5.8, -3.2); ctx.stroke();
      ctx.fillStyle = LG(ctx, mx, -18, mx - 14, 3, [0, '#fffaf0', 1, '#efe4d2']);
      ctx.beginPath(); ctx.moveTo(mx - 0.4, -19); ctx.quadraticCurveTo(mx - 8, -8, mx - 15.6, 3.4); ctx.lineTo(mx - 0.4, 3.4); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(150,120,90,0.3)'; ctx.lineWidth = 0.25;
      ctx.beginPath(); ctx.moveTo(mx - 0.4, -19); ctx.quadraticCurveTo(mx - 8, -8, mx - 15.6, 3.4); ctx.stroke();
      // вымпел
      ctx.fillStyle = '#e23a6e';
      ctx.beginPath(); ctx.moveTo(mx, -22); ctx.quadraticCurveTo(mx + 2.6, -21.8 + Math.sin(t * 3) * 0.4, mx + 4.4, -21.2); ctx.lineTo(mx, -20.6); ctx.closePath(); ctx.fill();
      return;
    }
    // вода
    ctx.fillStyle = 'rgba(70,140,190,0.2)';
    ctx.beginPath(); ctx.ellipse(0, 14.2, 17, 3.2, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 0.4;
    ctx.beginPath();
    for (let i = -2; i <= 2; i++) {
      const x = i * 5.6 + Math.sin(t + i) * 0.8;
      ctx.moveTo(x - 1.6, 15.2); ctx.quadraticCurveTo(x, 14.4, x + 1.6, 15.2);
    }
    ctx.stroke();
    // корпус
    ctx.fillStyle = LG(ctx, 0, 5, 0, 13.8, [0, '#ffffff', 0.6, '#f1ece4', 1, '#cfc6b8']);
    ctx.beginPath();
    ctx.moveTo(-14.2, 5.6); ctx.lineTo(14.6, 5.6);
    ctx.quadraticCurveTo(13.4, 12.6, 9, 13.6);
    ctx.lineTo(-9, 13.6);
    ctx.quadraticCurveTo(-13.2, 12.8, -14.2, 5.6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2c5a8a';
    ctx.beginPath(); ctx.moveTo(-13.9, 7.4); ctx.lineTo(14.3, 7.4); ctx.lineTo(14.0, 8.6); ctx.lineTo(-13.6, 8.6); ctx.closePath(); ctx.fill();
    // планширь
    ctx.fillStyle = LG(ctx, 0, 4.4, 0, 6.2, [0, '#d8a466', 1, '#9a6a3a']);
    rr(ctx, -14.6, 4.4, 29.6, 1.6, 0.8); ctx.fill();
    // иллюминаторы
    for (const x of [-7, -2, 3]) {
      ctx.fillStyle = '#c8a26a'; ctx.beginPath(); ctx.arc(x, 10.6, 0.9, 0, TAU); ctx.fill();
      ctx.fillStyle = '#9fd0ea'; ctx.beginPath(); ctx.arc(x, 10.6, 0.6, 0, TAU); ctx.fill();
    }
  }
}

// ---------- персонаж игрока ----------
export function drawPerson(ctx, sx, sy, T, look, phase, moving) {
  const u = T / 26;
  const veh = look.vehicle && look.vehicle !== 'none' ? look.vehicle : null;
  const c = playerSpec(look);
  const lift = veh ? (VEH_LIFT[veh] || 0) : 0;
  // шаг: двойной «подскок» за цикл; на лошади — покачивание рысью
  const bob = moving && !veh ? -Math.abs(Math.sin(phase)) * 0.9 : (veh === 'horse' && moving ? Math.sin(phase * 3) * 0.8 : 0);
  const legsHidden = !!veh && veh !== 'skateboard' && veh !== 'bike' && veh !== 'scooter';
  const standing = veh === 'skateboard' || veh === 'scooter';
  const walking = moving && !veh;
  const now = performance.now() / 1000;
  const t = {
    phase, moving,
    step: (moving && !legsHidden && !standing) ? Math.sin(phase) * 1.5 : 0,
    armSwing: walking ? Math.sin(phase) : Math.sin(now * 1.6) * 0.12,
    // волосы и подол слегка отстают от движения
    sway: walking ? Math.sin(phase - 0.9) * 0.9 : Math.sin(now * 1.3) * 0.2,
    blink: blinking(c.seed),
    legsHidden, legSpread: veh === 'skateboard' ? 0.7 : 0,
  };
  ctx.save();
  ctx.translate(sx, sy); ctx.scale(u, u);
  if (!veh) shadowU(ctx, 0, 11.9, 8.6, 2.6, 0.26);
  if (veh) drawVehicleU(ctx, veh, phase, 'back', moving);
  const dy = lift + bob;
  ctx.translate(0, dy);
  drawCharacter(ctx, c, t);
  ctx.translate(0, -dy);
  // транспорт рисуется поверх ног
  if (veh) drawVehicleU(ctx, veh, phase, 'front', moving);
  ctx.restore();
}

// ---------- NPC ----------
export function drawNPC(ctx, sx, sy, T, pal, phase, ordinal) {
  const u = T / 26;
  const hero = !!pal.hero;
  const c = hero ? heroSpec(pal) : npcSpec(pal, ordinal !== undefined ? ordinal : npcOrdinal(pal.skin + pal.hair + pal.shirt));
  const bobU = Math.sin(phase * 0.5) * 0.5;
  const yy = sy + bobU * u;
  const t = {
    phase, moving: false, step: 0,
    armSwing: Math.sin(phase * 0.5 + c.seed) * 0.2,
    sway: Math.sin(phase * 0.6 + c.seed) * 0.3,
    blink: blinking(c.seed), legsHidden: false, legSpread: 0,
  };
  ctx.save();
  ctx.translate(sx, sy); ctx.scale(u, u);
  shadowU(ctx, 0, 11.9, 8, 2.5, 0.22);
  ctx.translate(0, bobU);
  drawCharacter(ctx, c, t);
  ctx.restore();

  // значок разговора — с мягким фоном, над головой
  // у героини — сбоку от головы и поменьше, чтобы не закрывать лицо и веночек
  const bk = hero ? 0.72 : 1;
  const bx = hero ? sx + 9.6 * u : sx;
  const floatY = hero ? yy - 12 * u - (1 + Math.sin(phase)) * 1.2 * u
                      : yy - 20.5 * u - (1 + Math.sin(phase)) * 1.5 * u;
  ctx.save();
  softShadow(ctx, bx, floatY + T * 0.05 * bk, T * 0.26 * bk, T * 0.15 * bk, 0.12);
  const bubbleG = ctx.createRadialGradient(bx - T * 0.06 * bk, floatY - T * 0.06 * bk, 0, bx, floatY, T * 0.26 * bk);
  bubbleG.addColorStop(0, '#ffffff'); bubbleG.addColorStop(1, '#f0eee8');
  ctx.fillStyle = bubbleG;
  ctx.beginPath(); ctx.arc(bx, floatY, T * 0.24 * bk, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(100,150,200,0.4)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(bx, floatY, T * 0.24 * bk, 0, Math.PI * 2); ctx.stroke();
  ctx.font = `${Math.round(T * 0.38 * bk)}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#000';
  ctx.fillText('💬', bx, floatY);
  ctx.restore();
}

// ---------- героиня (Полина): длинные светло-русые волосы, веночек, нежное лицо ----------
function heroHairGrad(ctx, sx, yy, u, hair, top, bottom) {
  const g = ctx.createLinearGradient(sx - 6 * u, yy + top * u, sx + 5 * u, yy + bottom * u);
  g.addColorStop(0, shade(hair, 0.32)); g.addColorStop(0.4, shade(hair, 0.06));
  g.addColorStop(0.8, shade(hair, -0.12)); g.addColorStop(1, shade(hair, -0.22));
  return g;
}

function drawHeroHairBack(ctx, sx, yy, u, hair) {
  // задняя масса волос — мягкие волны ниже плеч
  ctx.fillStyle = heroHairGrad(ctx, sx, yy, u, shade(hair, -0.08), -14, 6);
  ctx.beginPath();
  ctx.moveTo(sx - 6.4 * u, yy - 10.5 * u);
  ctx.bezierCurveTo(sx - 8.8 * u, yy - 5 * u, sx - 8.9 * u, yy + 1 * u, sx - 7.6 * u, yy + 4.6 * u);
  ctx.quadraticCurveTo(sx - 6.6 * u, yy + 6.6 * u, sx - 5 * u, yy + 5.2 * u);
  ctx.quadraticCurveTo(sx - 2.5 * u, yy + 6.4 * u, sx, yy + 5.2 * u);
  ctx.quadraticCurveTo(sx + 2.5 * u, yy + 6.4 * u, sx + 5 * u, yy + 5.2 * u);
  ctx.quadraticCurveTo(sx + 6.6 * u, yy + 6.6 * u, sx + 7.6 * u, yy + 4.6 * u);
  ctx.bezierCurveTo(sx + 8.9 * u, yy + 1 * u, sx + 8.8 * u, yy - 5 * u, sx + 6.4 * u, yy - 10.5 * u);
  ctx.closePath(); ctx.fill();
  // тёплые блики-пряди сзади
  ctx.save();
  ctx.strokeStyle = 'rgba(255,236,200,0.3)'; ctx.lineWidth = 0.6 * u; ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(sx + side * 7.2 * u, yy - 5 * u);
    ctx.quadraticCurveTo(sx + side * 8.2 * u, yy, sx + side * 7 * u, yy + 4 * u); ctx.stroke();
  }
  ctx.restore();
}

function drawHeroHairFront(ctx, sx, yy, u, hair) {
  const g = heroHairGrad(ctx, sx, yy, u, hair, -15, -2);
  ctx.fillStyle = g;
  // длинные передние пряди — спадают на плечи
  for (const side of [-1, 1]) {
    const x0 = sx + side * 6.5 * u, y0 = yy - 9.6 * u;
    const xE = sx + side * 5.4 * u, yE = yy + 3.4 * u;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(x0 + side * 1.6 * u, y0 + 5 * u, xE + side * 2 * u, yE - 5 * u, xE, yE);
    ctx.bezierCurveTo(xE - side * 0.6 * u, yE - 3.5 * u, x0 - side * 1.6 * u, y0 + 6 * u, x0 - side * 1.9 * u, y0 + 1.2 * u);
    ctx.closePath(); ctx.fill();
  }
  // макушка + чёлка единым контуром — без плоского края, лоб и брови открыты
  ctx.beginPath();
  ctx.moveTo(sx - 6.4 * u, yy - 8.4 * u);
  ctx.bezierCurveTo(sx - 7 * u, yy - 15.6 * u, sx + 6.8 * u, yy - 15.8 * u, sx + 6.4 * u, yy - 8.6 * u);
  // нижний край — мягкие фестоны-прядки
  ctx.quadraticCurveTo(sx + 5 * u, yy - 10.4 * u, sx + 3.1 * u, yy - 10 * u);
  ctx.quadraticCurveTo(sx + 1.6 * u, yy - 11 * u, sx, yy - 10.3 * u);
  ctx.quadraticCurveTo(sx - 1.7 * u, yy - 11 * u, sx - 3.2 * u, yy - 10 * u);
  ctx.quadraticCurveTo(sx - 5.2 * u, yy - 10.3 * u, sx - 6.4 * u, yy - 8.4 * u);
  ctx.closePath(); ctx.fill();
  // блики по прядям
  ctx.save();
  ctx.strokeStyle = 'rgba(255,244,220,0.45)'; ctx.lineWidth = 0.8 * u; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx - 4.2 * u, yy - 12.6 * u); ctx.quadraticCurveTo(sx - 0.5 * u, yy - 14.2 * u, sx + 3 * u, yy - 12.9 * u); ctx.stroke();
  ctx.lineWidth = 0.5 * u; ctx.strokeStyle = 'rgba(255,244,220,0.32)';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(sx + side * 6.6 * u, yy - 7 * u);
    ctx.quadraticCurveTo(sx + side * 7.4 * u, yy - 2 * u, sx + side * 6 * u, yy + 2 * u); ctx.stroke();
  }
  ctx.restore();
  drawHeroWreath(ctx, sx, yy, u);
}

function drawHeroWreath(ctx, sx, yy, u) {
  // веночек: васильки, ромашки, розовые цветочки
  const cx = sx, cy = yy - 10.4 * u, rx = 6.3 * u, ry = 3.6 * u;
  const n = 7;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = Math.PI * (1.12 + 0.76 * i / (n - 1));
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  // листики между цветами
  ctx.fillStyle = '#7fb069';
  for (let i = 0; i < n - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
    const ang = Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]);
    ctx.beginPath(); ctx.ellipse(mx, my - 0.3 * u, 1.1 * u, 0.5 * u, ang - 0.5, 0, Math.PI * 2); ctx.fill();
  }
  const colors = ['#ffc4d3', '#7fa8e8', '#fffaf2', '#ff9fb6', '#fffaf2', '#7fa8e8', '#ffc4d3'];
  pts.forEach(([px, py], i) => {
    const big = i === 3;
    const pr = (big ? 0.85 : 0.65) * u, off = (big ? 0.85 : 0.65) * u;
    ctx.fillStyle = colors[i];
    for (let k = 0; k < 5; k++) {
      const a = k * Math.PI * 2 / 5 - Math.PI / 2;
      ctx.beginPath(); ctx.arc(px + Math.cos(a) * off, py + Math.sin(a) * off, pr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = colors[i] === '#7fa8e8' ? '#fff3c4' : '#f6c14b';
    ctx.beginPath(); ctx.arc(px, py, (big ? 0.55 : 0.42) * u, 0, Math.PI * 2); ctx.fill();
  });
}

function drawHeroFace(ctx, sx, yy, u, pal) {
  // нежный румянец
  ctx.save(); ctx.globalCompositeOperation = 'multiply';
  for (const bx of [-1, 1]) {
    const bxp = sx + bx * 3.5 * u, byp = yy - 4 * u;
    const bg = ctx.createRadialGradient(bxp, byp, 0, bxp, byp, 1.8 * u);
    bg.addColorStop(0, 'rgba(255,150,165,0.42)'); bg.addColorStop(1, 'rgba(255,150,165,0)');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.ellipse(bxp, byp, 1.8 * u, 1.2 * u, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // тонкие брови дугой, чуть темнее волос
  ctx.strokeStyle = shade(pal.hair, -0.24); ctx.lineWidth = 0.48 * u; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx - 3.7 * u, yy - 8.9 * u); ctx.quadraticCurveTo(sx - 2.4 * u, yy - 9.7 * u, sx - 1.1 * u, yy - 9.1 * u); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(sx + 1.1 * u, yy - 9.1 * u); ctx.quadraticCurveTo(sx + 2.4 * u, yy - 9.7 * u, sx + 3.7 * u, yy - 8.9 * u); ctx.stroke();

  // голубые глаза
  const eye = pal.eyes || pal.hair;
  for (const side of [-1, 1]) {
    const ex = sx + side * 2.4 * u, ey = yy - 6.4 * u;
    const wg = ctx.createRadialGradient(ex, ey - 0.1 * u, 0, ex, ey, 1.8 * u);
    wg.addColorStop(0, '#ffffff'); wg.addColorStop(1, '#eef0f4');
    ctx.fillStyle = wg;
    ctx.beginPath(); ctx.ellipse(ex, ey, 1.75 * u, 1.5 * u, 0, 0, Math.PI * 2); ctx.fill();
    const ig = ctx.createRadialGradient(ex, ey + 0.35 * u, 0.1 * u, ex, ey, 1.15 * u);
    ig.addColorStop(0, shade(eye, 0.45)); ig.addColorStop(0.55, shade(eye, 0.05)); ig.addColorStop(1, shade(eye, -0.35));
    ctx.fillStyle = ig;
    ctx.beginPath(); ctx.arc(ex, ey + 0.05 * u, 1.15 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e2a3a';
    ctx.beginPath(); ctx.arc(ex, ey + 0.05 * u, 0.48 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.arc(ex - 0.42 * u, ey - 0.42 * u, 0.4 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath(); ctx.arc(ex + 0.45 * u, ey + 0.45 * u, 0.2 * u, 0, Math.PI * 2); ctx.fill();
    // ресницы — одна тонкая линия по верхнему веку с лёгким хвостиком наружу
    ctx.strokeStyle = '#6b4a36'; ctx.lineWidth = 0.32 * u; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 1.76 * u, 1.5 * u, 0, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    const ox = ex + side * 1.76 * u * Math.cos(Math.PI * 0.1), oy = ey - 1.5 * u * Math.sin(Math.PI * 0.1);
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.quadraticCurveTo(ox + side * 0.35 * u, oy - 0.1 * u, ox + side * 0.55 * u, oy - 0.45 * u); ctx.stroke();
  }

  // тонкий маленький носик — короткий светлый штрих
  ctx.save();
  ctx.strokeStyle = shade(pal.skin, -0.16); ctx.lineWidth = 0.42 * u; ctx.lineCap = 'round'; ctx.globalAlpha = 0.6;
  ctx.beginPath(); ctx.arc(sx, yy - 4.35 * u, 0.42 * u, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke();
  ctx.restore();

  // розовые губки-улыбка
  const mY = yy - 2.1 * u;
  const lg = ctx.createLinearGradient(0, mY - 0.4 * u, 0, mY + 0.8 * u);
  lg.addColorStop(0, '#f08a9b'); lg.addColorStop(1, '#e06a80');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.moveTo(sx - 1.3 * u, mY);
  ctx.quadraticCurveTo(sx, mY + 1.5 * u, sx + 1.3 * u, mY);
  ctx.quadraticCurveTo(sx, mY + 0.5 * u, sx - 1.3 * u, mY);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#d4607a'; ctx.lineWidth = 0.35 * u; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx - 1.3 * u, mY); ctx.quadraticCurveTo(sx, mY + 0.5 * u, sx + 1.3 * u, mY); ctx.stroke();
}
