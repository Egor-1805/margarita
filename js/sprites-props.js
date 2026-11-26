// Деревья, кусты, сундуки, скамейки, фонари, памятники, табличка
// Стиль «Акварель»: тёплые многоступенчатые градиенты, тени тёплые коричневые,
// мягкие органичные формы. Сложные статичные части рисуются один раз
// в offscreen-canvas (ключ: вид + T + плотность пикселей) и потом выводятся drawImage —
// так десятки объектов на телефоне стоят почти как десятки картинок.
import { rr, fillRR, softShadow, rimLight, tileHash, shade } from './sprite-utils.js';
import { CHEST_SPOTS, TREE_SPOTS, BUSH_SPOTS } from './locations.js';

const TAU = Math.PI * 2;

// ============================================================
//  Кэш спрайтов
// ============================================================
const _cache = new Map();

// плотность пикселей текущего контекста (игра масштабирует ctx на dpr)
function pxScale(ctx) {
  if (ctx.getTransform) {
    const m = ctx.getTransform();
    return Math.max(1, Math.min(3, Math.round(Math.hypot(m.a, m.b) * 4) / 4));
  }
  return 1;
}

// Возвращает закэшированный спрайт. Размеры и якорь — в долях T:
// wT×hT — размер холста, (oxT, oyT) — где внутри лежит точка (sx, sy).
// draw(g, T) рисует относительно якоря (0, 0).
function sprite(ctx, key, T, wT, hT, oxT, oyT, draw) {
  const k = pxScale(ctx);
  const full = key + '|' + Math.round(T * 8) + '|' + k;
  let e = _cache.get(full);
  if (!e) {
    if (typeof document === 'undefined') return null;
    const W = Math.ceil(wT * T * k), H = Math.ceil(hT * T * k);
    const c = document.createElement('canvas');
    c.width = Math.max(1, W); c.height = Math.max(1, H);
    const g = c.getContext('2d');
    g.scale(k, k);
    g.translate(oxT * T, oyT * T);
    g.lineJoin = 'round'; g.lineCap = 'round';
    draw(g, T);
    e = { c, x: -oxT * T, y: -oyT * T, w: c.width / k, h: c.height / k };
    if (_cache.size > 400) _cache.clear();
    _cache.set(full, e);
  }
  return e;
}

function blit(ctx, e, sx, sy) {
  if (e) ctx.drawImage(e.c, sx + e.x, sy + e.y, e.w, e.h);
}

// детерминированный «шум» для одного спрайта
function rnd(seed, i) { return tileHash(seed * 131 + 7, i * 17 + 3, 11); }

// ============================================================
//  Позиция объекта в мире (для детерминированного выбора вида)
// ============================================================
// sx, sy — экранные координаты (зависят от камеры), а вид дерева должен быть
// привязан к месту на карте. Камеру восстанавливаем по сундукам: движок рисует
// все обычные сундуки каждый кадр в порядке CHEST_SPOTS, и разница экранных
// координат двух соседних вызовов однозначно указывает на пару сундуков.
const _chests = CHEST_SPOTS.filter(c => !c.secret);
let _camT = null;          // смещение камеры в тайлах: мир = экран / T + _camT
let _prevChest = null;

function trackCamFromChest(sx, sy, T) {
  const p = _prevChest;
  if (p && p.T === T) {
    const dx = (sx - p.sx) / T, dy = (sy - p.sy) / T;
    for (let i = 1; i < _chests.length; i++) {
      const a = _chests[i - 1], b = _chests[i];
      if (Math.abs(b.x - a.x - dx) < 0.01 && Math.abs(b.y - a.y - dy) < 0.01) {
        _camT = { x: b.x - sx / T, y: b.y - sy / T };
        break;
      }
    }
  }
  _prevChest = { sx, sy, T };
}

// мировая точка объекта → целочисленный ключ для tileHash
function worldKey(spots, sx, sy, T, wx0, wy0) {
  // движок передаёт мировые координаты напрямую — это основной путь
  if (wx0 !== undefined && wy0 !== undefined) return [Math.round(wx0 * 2), Math.round(wy0 * 2)];
  if (!_camT) return [Math.round(sx), Math.round(sy)];   // вне игры (превью) — по экрану
  const wx = sx / T + _camT.x, wy = sy / T + _camT.y;
  let best = null, bd = 0.45;
  for (const s of spots) {
    const d = Math.abs(s[0] - wx) + Math.abs(s[1] - wy);
    if (d < bd) { bd = d; best = s; }
  }
  if (best) {
    // уточняем камеру по найденной точке — следующие объекты кадра попадут точно
    _camT = { x: best[0] - sx / T, y: best[1] - sy / T };
    return [Math.round(best[0] * 2), Math.round(best[1] * 2)];
  }
  return [Math.round(wx * 2), Math.round(wy * 2)];
}

// ============================================================
//  Акварельная листва
// ============================================================
// Палитры: тёмный край (тёплый оливково-коричневый), основа, свет, блик
const PAL = {
  green:   { edge: '#2c4a26', dark: '#3b6b34', base: '#5a9a48', light: '#8cc65e', hi: '#d6ef9a', shadow: 'rgba(56,44,18,0.42)' },
  meadow:  { edge: '#3a5222', dark: '#55802e', base: '#7eae3e', light: '#b2d462', hi: '#f0f5a8', shadow: 'rgba(70,52,16,0.40)' },
  blossom: { edge: '#8a4a5a', dark: '#c46f86', base: '#e99aae', light: '#f8c6cf', hi: '#fff0ea', shadow: 'rgba(110,52,50,0.34)' },
  bush:    { edge: '#2a4a26', dark: '#3d6e36', base: '#5e9e4c', light: '#94c962', hi: '#dcf0a0', shadow: 'rgba(56,44,18,0.40)' },
};

// Рисует крону из «комков» (x, y, r в пикселях): контур, объёмные градиенты,
// затенение снизу, мазки-листья. Предполагается отдельный слой (offscreen).
function foliage(g, clumps, pal, seed, T) {
  const list = clumps.slice().sort((a, b) => a.y - b.y);
  // 1. тёплый тёмный контур-подложка — мягкая «акварельная» граница
  g.fillStyle = pal.edge;
  for (const c of list) { g.beginPath(); g.arc(c.x, c.y + c.r * 0.04, c.r * 1.07, 0, TAU); g.fill(); }
  // 2. объём каждого комка — свет сверху-слева
  for (const c of list) {
    const gr = g.createRadialGradient(c.x - c.r * 0.38, c.y - c.r * 0.45, c.r * 0.05, c.x, c.y, c.r * 1.05);
    gr.addColorStop(0, pal.light);
    gr.addColorStop(0.45, pal.base);
    gr.addColorStop(0.85, pal.dark);
    gr.addColorStop(1, shade(pal.dark, -0.04));
    g.fillStyle = gr;
    g.beginPath(); g.arc(c.x, c.y, c.r, 0, TAU); g.fill();
  }
  // 3. общая светотень по всей кроне (только по уже нарисованному)
  let minY = Infinity, maxY = -Infinity, minX = Infinity, maxX = -Infinity;
  for (const c of list) {
    minY = Math.min(minY, c.y - c.r); maxY = Math.max(maxY, c.y + c.r);
    minX = Math.min(minX, c.x - c.r); maxX = Math.max(maxX, c.x + c.r);
  }
  g.save();
  g.globalCompositeOperation = 'source-atop';
  const vg = g.createLinearGradient(0, minY, 0, maxY);
  vg.addColorStop(0, 'rgba(255,240,190,0.18)');
  vg.addColorStop(0.5, 'rgba(255,240,190,0)');
  vg.addColorStop(0.78, 'rgba(60,40,14,0.08)');
  vg.addColorStop(1, pal.shadow);
  g.fillStyle = vg; g.fillRect(minX, minY, maxX - minX, maxY - minY);
  // тёплый отсвет справа-снизу (рефлекс от земли)
  const rg = g.createRadialGradient(maxX, maxY, 0, maxX, maxY, (maxX - minX) * 0.6);
  rg.addColorStop(0, 'rgba(255,190,110,0.16)'); rg.addColorStop(1, 'rgba(255,190,110,0)');
  g.fillStyle = rg; g.fillRect(minX, minY, maxX - minX, maxY - minY);
  // 4. мазки-листья: светлые сверху-слева у каждого комка, тёмные — снизу
  const lw = T * 0.05;
  let n = 0;
  for (const c of list) {
    for (let i = 0; i < 4; i++) {
      const a = -2.4 + rnd(seed, n) * 1.6;
      const rr2 = c.r * (0.35 + rnd(seed, n + 50) * 0.45);
      const x = c.x + Math.cos(a) * rr2, y = c.y + Math.sin(a) * rr2;
      g.fillStyle = i < 2 ? pal.hi : pal.light;
      g.globalAlpha = 0.38 + rnd(seed, n + 90) * 0.3;
      g.beginPath(); g.ellipse(x, y, lw * (0.7 + rnd(seed, n + 7) * 0.6), lw * 0.5, a + 1.2, 0, TAU); g.fill();
      n++;
    }
    const a2 = 0.6 + rnd(seed, n + 200) * 1.6;
    g.fillStyle = pal.edge; g.globalAlpha = 0.22;
    g.beginPath(); g.ellipse(c.x + Math.cos(a2) * c.r * 0.6, c.y + Math.sin(a2) * c.r * 0.55, lw * 0.9, lw * 0.5, a2, 0, TAU); g.fill();
  }
  g.globalAlpha = 1;
  g.restore();
}

// маленький пятилепестковый цветок
function flower(g, x, y, r, petal, center) {
  g.fillStyle = petal;
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * TAU - Math.PI / 2;
    g.beginPath(); g.arc(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.5, 0, TAU); g.fill();
  }
  g.fillStyle = center;
  g.beginPath(); g.arc(x, y, r * 0.34, 0, TAU); g.fill();
}

// ягода/плод с бликом
function berry(g, x, y, r, col) {
  const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  gr.addColorStop(0, shade(col, 0.28)); gr.addColorStop(0.6, col); gr.addColorStop(1, shade(col, -0.2));
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,250,235,0.85)';
  g.beginPath(); g.arc(x - r * 0.35, y - r * 0.38, r * 0.25, 0, TAU); g.fill();
}

// ============================================================
//  Деревья
// ============================================================
// виды: лиственное (2 палитры), фруктовое, цветущее, ель
function treeKind(h) {
  if (h < 0.34) return 'oak';
  if (h < 0.50) return 'meadow';
  if (h < 0.62) return 'fruit';
  if (h < 0.80) return 'blossom';
  return 'pine';
}

// ствол + тень на земле (+ лепестки под цветущим деревом)
function drawTrunk(g, T, kind, seed) {
  softShadow(g, T * 0.08, T * 0.42, T * 0.46, T * 0.15, 0.26);
  if (kind === 'blossom') {
    // опавшие лепестки на траве
    for (let i = 0; i < 9; i++) {
      const a = rnd(seed, i + 300) * TAU, r = T * (0.18 + rnd(seed, i + 310) * 0.26);
      g.fillStyle = i % 3 ? 'rgba(247,180,196,0.85)' : 'rgba(255,236,236,0.9)';
      g.beginPath(); g.ellipse(Math.cos(a) * r + T * 0.05, T * 0.42 + Math.sin(a) * r * 0.32, T * 0.022, T * 0.013, a, 0, TAU); g.fill();
    }
  }
  const top = kind === 'pine' ? T * 0.16 : -T * 0.02, bot = T * 0.44;
  const hw = T * (kind === 'pine' ? 0.055 : 0.065);
  // силуэт ствола с расширением у корней
  g.beginPath();
  g.moveTo(-hw * 0.85, top);
  g.lineTo(hw * 0.85, top);
  g.quadraticCurveTo(hw, bot - T * 0.1, hw * 1.9, bot);
  g.quadraticCurveTo(0, bot + T * 0.03, -hw * 1.9, bot);
  g.quadraticCurveTo(-hw, bot - T * 0.1, -hw * 0.85, top);
  g.closePath();
  const tg = g.createLinearGradient(-hw * 1.5, 0, hw * 1.5, 0);
  tg.addColorStop(0, '#9a6e44'); tg.addColorStop(0.35, '#b88656'); tg.addColorStop(0.7, '#7a5232'); tg.addColorStop(1, '#5a3a22');
  g.fillStyle = tg; g.fill();
  g.strokeStyle = 'rgba(70,40,20,0.55)'; g.lineWidth = Math.max(0.8, T * 0.012); g.stroke();
  // прожилки коры
  g.strokeStyle = 'rgba(80,48,24,0.45)'; g.lineWidth = Math.max(0.6, T * 0.008);
  for (let i = 0; i < 3; i++) {
    const x = (-0.5 + i * 0.45) * hw;
    g.beginPath(); g.moveTo(x, top + T * 0.06); g.quadraticCurveTo(x + hw * 0.25, (top + bot) / 2, x - hw * 0.1, bot - T * 0.04); g.stroke();
  }
  // тень от кроны на стволе
  const sg = g.createLinearGradient(0, top, 0, top + T * 0.14);
  sg.addColorStop(0, 'rgba(50,32,14,0.55)'); sg.addColorStop(1, 'rgba(50,32,14,0)');
  g.fillStyle = sg; g.fillRect(-hw * 1.2, top, hw * 2.4, T * 0.14);
}

function drawLeafCrown(g, T, kind, seed) {
  const pal = kind === 'blossom' ? PAL.blossom : kind === 'meadow' ? PAL.meadow : PAL.green;
  const j = (i, amp) => (rnd(seed, i) - 0.5) * amp * T;
  // комки — относительно точки крепления кроны (0, 0) = верх ствола
  const base = [
    [-0.20, -0.32, 0.20], [0.18, -0.34, 0.20], [0.0, -0.44, 0.21],
    [-0.30, -0.15, 0.19], [0.30, -0.13, 0.19], [0.0, -0.22, 0.25],
    [-0.16, 0.01, 0.19], [0.17, 0.02, 0.18], [0.0, -0.02, 0.17],
  ];
  const clumps = base.map((b, i) => ({ x: (b[0] * T) + j(i, 0.06), y: (b[1] * T) + j(i + 20, 0.05), r: b[2] * T * (0.92 + rnd(seed, i + 40) * 0.16) }));
  foliage(g, clumps, pal, seed, T);
  if (kind === 'blossom') {
    // цветки по кроне
    for (let i = 0; i < 16; i++) {
      const c = clumps[i % clumps.length];
      const a = rnd(seed, i + 500) * TAU, r = c.r * rnd(seed, i + 520) * 0.8;
      flower(g, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r * 0.9, T * 0.03,
        i % 3 ? '#fff4f2' : '#ffd6de', '#f0b44a');
    }
  } else if (kind === 'fruit') {
    for (let i = 0; i < 7; i++) {
      const c = clumps[(i * 2 + 3) % clumps.length];
      const a = 0.2 + rnd(seed, i + 600) * 2.6, r = c.r * (0.3 + rnd(seed, i + 620) * 0.5);
      berry(g, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, T * 0.04, i % 3 ? '#e2553a' : '#f29a2e');
    }
  }
}

function drawPineCrown(g, T, seed) {
  // ярусы снизу вверх: [верх, низ, полуширина]
  const tiers = [[-0.18, 0.24, 0.40], [-0.38, 0.06, 0.33], [-0.56, -0.13, 0.25], [-0.72, -0.31, 0.16]];
  for (let t = 0; t < tiers.length; t++) {
    const [ty, by, hw0] = tiers[t];
    const top = ty * T, bot = by * T, hw = hw0 * T * (0.95 + rnd(seed, t) * 0.1);
    const path = () => {
      g.beginPath();
      g.moveTo(0, top);
      g.quadraticCurveTo(-hw * 0.45, top + (bot - top) * 0.5, -hw, bot);
      // зубчатый нижний край — лапы ели
      const n = 4 + (t < 2 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const x0 = -hw + (2 * hw) * (i / n), x1 = -hw + (2 * hw) * ((i + 1) / n);
        g.quadraticCurveTo((x0 + x1) / 2, bot + T * 0.05, x1, bot);
      }
      g.quadraticCurveTo(hw * 0.45, top + (bot - top) * 0.5, 0, top);
      g.closePath();
    };
    // тень предыдущего яруса на нижнем
    path();
    g.fillStyle = '#21412c'; g.lineWidth = T * 0.03; g.strokeStyle = '#21412c'; g.stroke();
    const lg = g.createLinearGradient(-hw, top, hw, bot);
    lg.addColorStop(0, '#7fb070'); lg.addColorStop(0.4, '#4f8a55'); lg.addColorStop(0.8, '#2f6343'); lg.addColorStop(1, '#264f37');
    g.fillStyle = lg; g.fill();
    // затемнение к низу яруса
    g.save(); path(); g.clip();
    const bg = g.createLinearGradient(0, top, 0, bot + T * 0.05);
    bg.addColorStop(0, 'rgba(255,245,200,0.12)'); bg.addColorStop(0.6, 'rgba(40,30,12,0)'); bg.addColorStop(1, 'rgba(40,30,12,0.32)');
    g.fillStyle = bg; g.fillRect(-hw, top, hw * 2, bot - top + T * 0.06);
    // хвоинки-штрихи
    g.strokeStyle = 'rgba(200,235,170,0.45)'; g.lineWidth = Math.max(0.7, T * 0.012);
    for (let i = 0; i < 6; i++) {
      const fx = -hw * 0.7 + rnd(seed, t * 10 + i) * hw * 1.1, fy = top + (bot - top) * (0.45 + rnd(seed, t * 10 + i + 5) * 0.45);
      g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx - T * 0.035, fy + T * 0.04); g.stroke();
    }
    g.restore();
  }
  // снежно-светлая «шапочка» на макушке — тёплый блик
  g.fillStyle = 'rgba(255,248,214,0.35)';
  g.beginPath(); g.ellipse(-T * 0.03, -T * 0.62, T * 0.04, T * 0.06, -0.4, 0, TAU); g.fill();
}

export function drawTree(ctx, sx, sy, T, wx, wy) {
  const [kx, ky] = worldKey(TREE_SPOTS, sx, sy, T, wx, wy);
  const h = tileHash(kx, ky, 24);   // соль подобрана: виды равномерно перемешаны по карте
  const kind = treeKind(h);
  const shapeV = Math.floor(tileHash(kx, ky, 7) * 3);
  const seed = shapeV * 7 + (kind.length * 13);
  // ствол и тень — статичны
  blit(ctx, sprite(ctx, 'trunk:' + kind + shapeV, T, 1.3, 0.7, 0.62, 0.12, (g) => drawTrunk(g, T, kind, seed)), sx, sy);
  // крона — кэш + лёгкое покачивание вокруг верха ствола
  const crown = kind === 'pine'
    ? sprite(ctx, 'pine' + shapeV, T, 1.0, 1.2, 0.5, 0.85, (g) => drawPineCrown(g, T, seed))
    : sprite(ctx, 'crown:' + kind + shapeV, T, 1.2, 1.05, 0.6, 0.78, (g) => drawLeafCrown(g, T, kind, seed));
  if (!crown) return;
  const now = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
  const ph = tileHash(kx, ky, 9) * TAU;
  const sway = Math.sin(now * 1.3 + ph) * 0.018 + Math.sin(now * 2.9 + ph * 2) * 0.006;
  const ay = sy + (kind === 'pine' ? T * 0.2 : T * 0.04);
  ctx.save();
  ctx.translate(sx, ay);
  ctx.rotate(sway);
  ctx.drawImage(crown.c, crown.x, crown.y - (ay - sy), crown.w, crown.h);
  ctx.restore();
}

// ============================================================
//  Кусты
// ============================================================
function drawBushSprite(g, T, kind, seed) {
  softShadow(g, T * 0.05, T * 0.3, T * 0.38, T * 0.11, 0.24);
  const base = [[-0.17, -0.02, 0.17], [0.17, 0.0, 0.16], [0.0, -0.13, 0.19], [-0.08, 0.08, 0.17], [0.11, 0.1, 0.15]];
  const clumps = base.map((b, i) => ({
    x: b[0] * T + (rnd(seed, i) - 0.5) * T * 0.05,
    y: b[1] * T + (rnd(seed, i + 9) - 0.5) * T * 0.04,
    r: b[2] * T * (0.92 + rnd(seed, i + 30) * 0.16),
  }));
  foliage(g, clumps, PAL.bush, seed, T);
  if (kind === 'flowers') {
    const cols = [['#fff6f0', '#f2b43c'], ['#ffb3c4', '#fff0a8'], ['#c9a6ff', '#ffe6a0'], ['#ffe27a', '#e58a2a']];
    const [pc, cc] = cols[seed % cols.length];
    for (let i = 0; i < 7; i++) {
      const c = clumps[i % clumps.length];
      const a = -2.6 + rnd(seed, i + 70) * 2.4, r = c.r * (0.25 + rnd(seed, i + 80) * 0.5);
      flower(g, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, T * 0.034, pc, cc);
    }
  } else if (kind === 'berries') {
    for (let i = 0; i < 8; i++) {
      const c = clumps[i % clumps.length];
      const a = rnd(seed, i + 90) * TAU, r = c.r * (0.2 + rnd(seed, i + 95) * 0.55);
      berry(g, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r * 0.9, T * 0.026, i % 4 ? '#d83a4a' : '#7a3fa8');
    }
  }
}

export function drawBush(ctx, sx, sy, T, wx, wy) {
  const [kx, ky] = worldKey(BUSH_SPOTS, sx, sy, T, wx, wy);
  const h = tileHash(kx, ky, 5);
  const kind = h < 0.4 ? 'plain' : h < 0.75 ? 'flowers' : 'berries';
  const v = Math.floor(tileHash(kx, ky, 6) * 4);
  blit(ctx, sprite(ctx, 'bush:' + kind + v, T, 0.95, 0.85, 0.47, 0.42, (g) => drawBushSprite(g, T, kind, v + 1)), sx, sy);
}

// ============================================================
//  Сундук
// ============================================================
// металл: золото/латунь с бликом
function goldGrad(g, x0, y0, x1, y1) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, '#fff0b0'); gr.addColorStop(0.35, '#f2c24e'); gr.addColorStop(0.7, '#c98a26'); gr.addColorStop(1, '#8f5a18');
  return gr;
}

function rivet(g, x, y, r) {
  const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
  gr.addColorStop(0, '#fff6d0'); gr.addColorStop(0.5, '#e0a83a'); gr.addColorStop(1, '#7a4a14');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
}

// корпус сундука (общий для открытого и закрытого)
function chestBody(g, T, open) {
  const L = -0.34 * T, R = 0.34 * T, top = -0.07 * T, bot = 0.25 * T;
  const ol = '#4a2814';
  const wood = open ? '#9a6a46' : '#a8582e';
  // силуэт
  g.fillStyle = ol;
  rr(g, L - T * 0.012, top - T * 0.012, R - L + T * 0.024, bot - top + T * 0.024, T * 0.05); g.fill();
  const bg = g.createLinearGradient(0, top, 0, bot);
  bg.addColorStop(0, shade(wood, 0.12)); bg.addColorStop(0.55, wood); bg.addColorStop(1, shade(wood, -0.18));
  g.fillStyle = bg;
  rr(g, L, top, R - L, bot - top, T * 0.04); g.fill();
  // доски и волокна
  g.save(); rr(g, L, top, R - L, bot - top, T * 0.04); g.clip();
  g.strokeStyle = 'rgba(60,28,10,0.45)'; g.lineWidth = Math.max(0.8, T * 0.01);
  for (const fy of [0.035, 0.14]) { g.beginPath(); g.moveTo(L, fy * T); g.lineTo(R, fy * T); g.stroke(); }
  g.strokeStyle = 'rgba(255,220,170,0.18)';
  for (const fy of [0.045, 0.15]) { g.beginPath(); g.moveTo(L, fy * T); g.lineTo(R, fy * T); g.stroke(); }
  g.strokeStyle = 'rgba(70,32,12,0.18)'; g.lineWidth = Math.max(0.6, T * 0.006);
  for (let i = 0; i < 6; i++) {
    const y = top + (i + 0.5) * (bot - top) / 6;
    g.beginPath(); g.moveTo(L + T * (0.05 + i * 0.03), y); g.quadraticCurveTo(0, y + T * 0.012, R - T * (0.06 + i * 0.02), y - T * 0.006); g.stroke();
  }
  // тёплая затенённость по бокам
  const sg = g.createLinearGradient(L, 0, R, 0);
  sg.addColorStop(0, 'rgba(60,28,10,0.25)'); sg.addColorStop(0.2, 'rgba(60,28,10,0)'); sg.addColorStop(0.8, 'rgba(60,28,10,0)'); sg.addColorStop(1, 'rgba(60,28,10,0.35)');
  g.fillStyle = sg; g.fillRect(L, top, R - L, bot - top);
  g.restore();
  // металлические полосы
  for (const bx of [-0.22, 0.22]) {
    const x = bx * T - T * 0.03;
    g.fillStyle = goldGrad(g, x, top, x + T * 0.06, bot);
    rr(g, x, top, T * 0.06, bot - top, T * 0.012); g.fill();
    g.strokeStyle = 'rgba(90,50,10,0.6)'; g.lineWidth = Math.max(0.6, T * 0.008); g.stroke();
    rivet(g, x + T * 0.03, top + T * 0.06, T * 0.013);
    rivet(g, x + T * 0.03, bot - T * 0.05, T * 0.013);
  }
  // уголки-накладки снизу
  for (const s of [-1, 1]) {
    const x = s < 0 ? L : R;
    g.fillStyle = goldGrad(g, x - T * 0.06, bot - T * 0.08, x + T * 0.06, bot);
    g.beginPath();
    g.moveTo(x, bot - T * 0.09);
    g.lineTo(x, bot - T * 0.02);
    g.quadraticCurveTo(x, bot, x - s * T * 0.02, bot);
    g.lineTo(x - s * T * 0.09, bot);
    g.closePath(); g.fill();
  }
}

// крышка закрытого сундука — выпуклая дуга
function chestLidClosed(g, T) {
  const L = -0.34 * T, R = 0.34 * T, base = -0.06 * T, sh = -0.17 * T, top = -0.29 * T;
  const path = () => {
    g.beginPath();
    g.moveTo(L, base);
    g.lineTo(L, sh);
    g.bezierCurveTo(L, top, R, top, R, sh);
    g.lineTo(R, base);
    g.closePath();
  };
  g.save(); g.translate(0, -T * 0.012); g.scale(1.03, 1.05); path(); g.fillStyle = '#4a2814'; g.fill(); g.restore();
  path();
  const lg = g.createLinearGradient(0, top, 0, base);
  lg.addColorStop(0, '#e2925a'); lg.addColorStop(0.45, '#c06a36'); lg.addColorStop(1, '#8e4422');
  g.fillStyle = lg; g.fill();
  g.save(); path(); g.clip();
  // доски крышки по дуге
  g.strokeStyle = 'rgba(70,30,10,0.4)'; g.lineWidth = Math.max(0.8, T * 0.01);
  for (const k of [0.33, 0.66]) {
    g.beginPath(); g.moveTo(L, sh + (base - sh) * k * 0.2 - T * 0.02 + k * T * 0.07);
    g.bezierCurveTo(L, top + k * T * 0.1, R, top + k * T * 0.1, R, sh + (base - sh) * k * 0.2 - T * 0.02 + k * T * 0.07);
    g.stroke();
  }
  // блик по верху крышки
  const hg = g.createRadialGradient(-T * 0.12, top + T * 0.03, 0, -T * 0.12, top + T * 0.03, T * 0.3);
  hg.addColorStop(0, 'rgba(255,236,200,0.45)'); hg.addColorStop(1, 'rgba(255,236,200,0)');
  g.fillStyle = hg; g.fillRect(L, top, R - L, base - top);
  g.restore();
  rimLight(g, () => { g.beginPath(); g.moveTo(L + T * 0.02, sh); g.bezierCurveTo(L + T * 0.02, top + T * 0.015, R - T * 0.02, top + T * 0.015, R - T * 0.02, sh); }, 0.5);
  // полосы металла на крышке (повторяют дугу)
  for (const bx of [-0.22, 0.22]) {
    const x = bx * T - T * 0.03;
    g.save(); path(); g.clip();
    g.fillStyle = goldGrad(g, x, top, x + T * 0.06, base);
    g.fillRect(x, top - T * 0.02, T * 0.06, base - top + T * 0.02);
    g.strokeStyle = 'rgba(90,50,10,0.6)'; g.lineWidth = Math.max(0.6, T * 0.008);
    g.strokeRect(x, top - T * 0.02, T * 0.06, base - top + T * 0.02);
    g.restore();
    rivet(g, x + T * 0.03, -T * 0.21, T * 0.012);
  }
  // окантовка у стыка крышки и корпуса
  g.fillStyle = goldGrad(g, 0, base - T * 0.03, 0, base + T * 0.01);
  rr(g, L - T * 0.01, base - T * 0.028, R - L + T * 0.02, T * 0.036, T * 0.012); g.fill();
  g.strokeStyle = 'rgba(90,50,10,0.55)'; g.lineWidth = Math.max(0.6, T * 0.008); g.stroke();
  // замок-щиток с самоцветом
  const lx = 0, ly = -0.06 * T;
  g.beginPath();
  g.moveTo(lx - T * 0.075, ly - T * 0.07);
  g.lineTo(lx + T * 0.075, ly - T * 0.07);
  g.lineTo(lx + T * 0.075, ly + T * 0.03);
  g.quadraticCurveTo(lx + T * 0.07, ly + T * 0.09, lx, ly + T * 0.12);
  g.quadraticCurveTo(lx - T * 0.07, ly + T * 0.09, lx - T * 0.075, ly + T * 0.03);
  g.closePath();
  g.fillStyle = goldGrad(g, lx - T * 0.08, ly - T * 0.07, lx + T * 0.08, ly + T * 0.12); g.fill();
  g.strokeStyle = '#6e4210'; g.lineWidth = Math.max(0.8, T * 0.011); g.stroke();
  // самоцвет
  const gy = ly - T * 0.02;
  const gg = g.createRadialGradient(lx - T * 0.012, gy - T * 0.015, 0, lx, gy, T * 0.04);
  gg.addColorStop(0, '#e8fbff'); gg.addColorStop(0.35, '#5fd6e8'); gg.addColorStop(1, '#1f6f9a');
  g.fillStyle = gg;
  g.beginPath(); g.moveTo(lx, gy - T * 0.04); g.lineTo(lx + T * 0.035, gy); g.lineTo(lx, gy + T * 0.04); g.lineTo(lx - T * 0.035, gy); g.closePath(); g.fill();
  g.strokeStyle = '#7a4a12'; g.lineWidth = Math.max(0.6, T * 0.008); g.stroke();
  // замочная скважина
  g.fillStyle = '#3a1e08';
  g.beginPath(); g.arc(lx, ly + T * 0.05, T * 0.013, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(lx - T * 0.008, ly + T * 0.055); g.lineTo(lx + T * 0.008, ly + T * 0.055); g.lineTo(lx + T * 0.004, ly + T * 0.085); g.lineTo(lx - T * 0.004, ly + T * 0.085); g.closePath(); g.fill();
}

// открытый сундук: откинутая крышка (видна изнанка) и пустое нутро
function chestLidOpen(g, T) {
  const L = -0.32 * T, R = 0.32 * T, base = -0.1 * T, top = -0.36 * T;
  // изнанка крышки — трапеция, откинутая назад
  g.beginPath();
  g.moveTo(L, base); g.lineTo(L + T * 0.03, top + T * 0.04);
  g.quadraticCurveTo(0, top - T * 0.03, R - T * 0.03, top + T * 0.04);
  g.lineTo(R, base); g.closePath();
  g.fillStyle = '#4a2814'; g.fill();
  g.save(); g.clip();
  const ig = g.createLinearGradient(0, top, 0, base);
  ig.addColorStop(0, '#a8784e'); ig.addColorStop(1, '#6a4024');
  g.fillStyle = ig; g.fillRect(L, top - T * 0.05, R - L, base - top + T * 0.05);
  g.strokeStyle = 'rgba(60,28,10,0.35)'; g.lineWidth = Math.max(0.7, T * 0.009);
  for (let i = 1; i < 4; i++) { const x = L + (R - L) * i / 4; g.beginPath(); g.moveTo(x, top); g.lineTo(x, base); g.stroke(); }
  g.restore();
  g.beginPath();
  g.moveTo(L, base); g.lineTo(L + T * 0.03, top + T * 0.04);
  g.quadraticCurveTo(0, top - T * 0.03, R - T * 0.03, top + T * 0.04);
  g.lineTo(R, base); g.closePath();
  g.lineWidth = Math.max(0.8, T * 0.012); g.strokeStyle = '#4a2814'; g.stroke();
  // золотая кайма крышки
  g.strokeStyle = goldGrad(g, L, top, R, base); g.lineWidth = T * 0.022;
  g.beginPath(); g.moveTo(L + T * 0.03, top + T * 0.05); g.quadraticCurveTo(0, top - T * 0.02, R - T * 0.03, top + T * 0.05); g.stroke();
  // горловина сундука — тёмное пустое нутро
  g.fillStyle = '#4a2814';
  rr(g, -0.355 * T, -0.15 * T, 0.71 * T, 0.1 * T, T * 0.025); g.fill();
  const hg = g.createLinearGradient(0, -0.14 * T, 0, -0.07 * T);
  hg.addColorStop(0, '#2a140a'); hg.addColorStop(1, '#6a3c1c');
  g.fillStyle = hg;
  rr(g, -0.325 * T, -0.135 * T, 0.65 * T, 0.08 * T, T * 0.02); g.fill();
  // тёплый отблеск от остатков волшебной пыли на дне
  const dg = g.createRadialGradient(0, -0.09 * T, 0, 0, -0.09 * T, T * 0.25);
  dg.addColorStop(0, 'rgba(255,214,120,0.45)'); dg.addColorStop(1, 'rgba(255,214,120,0)');
  g.fillStyle = dg; rr(g, -0.325 * T, -0.135 * T, 0.65 * T, 0.08 * T, T * 0.02); g.fill();
}

export function drawChest(ctx, sx, sy, T, open, pulse) {
  trackCamFromChest(sx, sy, T);
  const now = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
  if (!open) {
    // магическое свечение под сундуком (живое)
    const r = T * (0.58 + 0.12 * pulse);
    const g = ctx.createRadialGradient(sx, sy, T * 0.05, sx, sy, r);
    g.addColorStop(0, 'rgba(255,226,130,0.7)');
    g.addColorStop(0.5, 'rgba(255,196,90,0.28)');
    g.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.fill();
  }
  const key = open ? 'chestO' : 'chestC';
  blit(ctx, sprite(ctx, key, T, 0.9, 0.78, 0.45, 0.44, (g) => {
    softShadow(g, 0, T * 0.26, T * 0.42, T * 0.08, 0.3);
    if (open) { chestLidOpen(g, T); chestBody(g, T, true); }
    else { chestBody(g, T, false); chestLidClosed(g, T); }
  }), sx, sy);

  if (!open) {
    // мерцание самоцвета
    const gy = sy - 0.08 * T;
    const gl = ctx.createRadialGradient(sx, gy, 0, sx, gy, T * (0.09 + 0.04 * pulse));
    gl.addColorStop(0, `rgba(200,250,255,${0.55 + 0.35 * pulse})`); gl.addColorStop(1, 'rgba(120,220,255,0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(sx, gy, T * 0.13, 0, TAU); ctx.fill();
    // искры, поднимающиеся над крышкой
    for (let i = 0; i < 4; i++) {
      const t = (now * 0.55 + i / 4) % 1;
      const x = sx + Math.sin(i * 2.4 + now * 1.3) * T * 0.26;
      const y = sy - T * 0.2 - t * T * 0.4;
      sparkle(ctx, x, y, T * 0.045 * (1 - t * 0.5), Math.sin(t * Math.PI) * 0.95, '255,240,170');
    }
  } else {
    // слабая искрящаяся пыль в пустом нутре
    for (let i = 0; i < 3; i++) {
      const t = (now * 0.35 + i / 3) % 1;
      const x = sx + (i - 1) * T * 0.17 + Math.sin(now + i) * T * 0.03;
      const y = sy - T * 0.08 - t * T * 0.18;
      sparkle(ctx, x, y, T * 0.028, Math.sin(t * Math.PI) * 0.7, '255,236,190');
    }
  }
}

// четырёхлучевая искра
function sparkle(ctx, x, y, r, a, rgb) {
  if (a <= 0.02) return;
  ctx.fillStyle = `rgba(${rgb},${a})`;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
  ctx.fillStyle = `rgba(255,255,255,${a})`;
  ctx.beginPath(); ctx.arc(x, y, r * 0.22, 0, TAU); ctx.fill();
}

// ============================================================
//  Скамейка
// ============================================================
// кованый металл — тёплый тёмный, с бликом
const IRON = '#3b2c25', IRON_HI = '#8a6e5c';

function ironStroke(g, w, draw) {
  g.strokeStyle = IRON; g.lineWidth = w; draw(); g.stroke();
  g.strokeStyle = IRON_HI; g.lineWidth = w * 0.35; g.globalAlpha = 0.55;
  g.save(); g.translate(-w * 0.18, -w * 0.18); draw(); g.stroke(); g.restore();
  g.globalAlpha = 1;
}

function plank(g, x, y, w, h, c, T) {
  const pg = g.createLinearGradient(0, y, 0, y + h);
  pg.addColorStop(0, shade(c, 0.16)); pg.addColorStop(0.5, c); pg.addColorStop(1, shade(c, -0.14));
  g.fillStyle = '#5a3418';
  rr(g, x - 0.6, y - 0.6, w + 1.2, h + 1.2, Math.min(h / 2, T * 0.02)); g.fill();
  g.fillStyle = pg;
  rr(g, x, y, w, h, Math.min(h / 2, T * 0.018)); g.fill();
  // волокна
  g.strokeStyle = 'rgba(110,60,24,0.3)'; g.lineWidth = Math.max(0.5, T * 0.005);
  g.beginPath(); g.moveTo(x + w * 0.08, y + h * 0.5); g.quadraticCurveTo(x + w * 0.5, y + h * 0.35, x + w * 0.9, y + h * 0.55); g.stroke();
  g.strokeStyle = 'rgba(255,236,200,0.35)';
  g.beginPath(); g.moveTo(x + w * 0.05, y + h * 0.2); g.lineTo(x + w * 0.95, y + h * 0.2); g.stroke();
}

function drawBenchSprite(g, T) {
  const u = T / 26;
  softShadow(g, 0, 4 * u, 6.2 * u, 1.6 * u, 0.24);
  const lw = Math.max(1, 0.75 * u);
  // задние стойки спинки
  for (const s of [-1, 1]) ironStroke(g, lw, () => { g.beginPath(); g.moveTo(s * 3.9 * u, -6.6 * u); g.lineTo(s * 3.9 * u, -1 * u); });
  // спинка — две доски
  plank(g, -5 * u, -6.5 * u, 10 * u, 0.95 * u, '#c98e4e', T);
  plank(g, -5 * u, -5.25 * u, 10 * u, 0.95 * u, '#c08546', T);
  // ажурный завиток по центру спинки
  ironStroke(g, lw * 0.7, () => {
    g.beginPath();
    g.moveTo(-1.6 * u, -4 * u); g.quadraticCurveTo(-0.8 * u, -3.1 * u, 0, -3.9 * u); g.quadraticCurveTo(0.8 * u, -3.1 * u, 1.6 * u, -4 * u);
  });
  // сиденье: три доски (вид сверху-спереди) + передний торец
  plank(g, -5.2 * u, -2.75 * u, 10.4 * u, 0.7 * u, '#d79b58', T);
  plank(g, -5.2 * u, -1.95 * u, 10.4 * u, 0.7 * u, '#cf9452', T);
  plank(g, -5.2 * u, -1.15 * u, 10.4 * u, 0.7 * u, '#c88c4a', T);
  const fg = g.createLinearGradient(0, -0.45 * u, 0, 0.1 * u);
  fg.addColorStop(0, '#8e5a2c'); fg.addColorStop(1, '#6a4020');
  g.fillStyle = fg; rr(g, -5.2 * u, -0.45 * u, 10.4 * u, 0.55 * u, 0.4 * u); g.fill();
  // кованые боковины: ножка с завитком-«лапкой» и подлокотник-волюта
  for (const s of [-1, 1]) {
    const x = s * 4.3 * u;
    ironStroke(g, lw * 1.15, () => {
      g.beginPath();
      g.moveTo(x, -0.2 * u);
      g.quadraticCurveTo(x + s * 0.2 * u, 1.8 * u, x + s * 0.9 * u, 3.3 * u);
    });
    // завиток у ноги
    ironStroke(g, lw * 0.8, () => {
      g.beginPath();
      g.arc(x + s * 0.55 * u, 3.3 * u, 0.42 * u, s > 0 ? Math.PI : 0, s > 0 ? Math.PI * 2.6 : -Math.PI * 1.6, s < 0);
    });
    // подлокотник
    ironStroke(g, lw, () => {
      g.beginPath();
      g.moveTo(s * 3.9 * u, -5.6 * u);
      g.bezierCurveTo(s * 5.6 * u, -5.4 * u, s * 5.8 * u, -3.6 * u, s * 5.1 * u, -2.6 * u);
      g.quadraticCurveTo(s * 4.6 * u, -1.9 * u, x, -0.5 * u);
    });
    ironStroke(g, lw * 0.7, () => {
      g.beginPath(); g.arc(s * 4.95 * u, -3.4 * u, 0.55 * u, 0, Math.PI * 1.5, s < 0);
    });
    // латунная заклёпка
    g.fillStyle = '#d6a44a';
    g.beginPath(); g.arc(x, -0.2 * u, 0.32 * u, 0, TAU); g.fill();
  }
}

export function drawBench(ctx, sx, sy, T) {
  blit(ctx, sprite(ctx, 'bench', T, 0.56, 0.55, 0.28, 0.3, (g) => drawBenchSprite(g, T)), sx, sy);
}

// ============================================================
//  Фонарь
// ============================================================
function drawLampSprite(g, T) {
  const u = T / 26;
  softShadow(g, 1.2 * u, 5 * u, 3.4 * u, 1.2 * u, 0.24);
  const metal = (x0, x1) => {
    const mg = g.createLinearGradient(x0, 0, x1, 0);
    mg.addColorStop(0, '#5a463c'); mg.addColorStop(0.35, '#9a8070'); mg.addColorStop(0.65, '#463630'); mg.addColorStop(1, '#2e221e');
    return mg;
  };
  // ступенчатое основание
  g.fillStyle = metal(-2.6 * u, 2.6 * u);
  rr(g, -2.6 * u, 4.1 * u, 5.2 * u, 1.3 * u, 0.6 * u); g.fill();
  g.fillStyle = metal(-1.8 * u, 1.8 * u);
  rr(g, -1.8 * u, 2.7 * u, 3.6 * u, 1.6 * u, 0.7 * u); g.fill();
  // столб
  g.fillStyle = metal(-0.6 * u, 0.6 * u);
  g.beginPath();
  g.moveTo(-0.85 * u, 2.8 * u); g.lineTo(-0.5 * u, -6.6 * u); g.lineTo(0.5 * u, -6.6 * u); g.lineTo(0.85 * u, 2.8 * u);
  g.closePath(); g.fill();
  // кольца на столбе
  for (const y of [0.6, -3.6]) { g.fillStyle = metal(-1.1 * u, 1.1 * u); rr(g, -1.05 * u, y * u, 2.1 * u, 0.7 * u, 0.35 * u); g.fill(); }
  // завитки-кронштейны под фонарём
  g.strokeStyle = IRON; g.lineWidth = Math.max(1, 0.55 * u);
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(0, -5.2 * u);
    g.quadraticCurveTo(s * 2.2 * u, -5.2 * u, s * 2.1 * u, -6.8 * u);
    g.stroke();
    g.beginPath(); g.arc(s * 1.6 * u, -5.6 * u, 0.45 * u, 0, TAU * 0.75, s < 0); g.stroke();
  }
  // поддон фонаря
  g.fillStyle = metal(-2.2 * u, 2.2 * u);
  rr(g, -2.2 * u, -7.2 * u, 4.4 * u, 0.8 * u, 0.4 * u); g.fill();
  // стекло (тёплый свет внутри)
  const gx0 = -1.8 * u, gx1 = 1.8 * u;
  g.beginPath();
  g.moveTo(gx0 + 0.3 * u, -7.2 * u); g.lineTo(gx0 - 0.2 * u, -10.6 * u); g.lineTo(gx1 + 0.2 * u, -10.6 * u); g.lineTo(gx1 - 0.3 * u, -7.2 * u); g.closePath();
  const lg = g.createRadialGradient(0, -8.8 * u, 0.2 * u, 0, -8.8 * u, 2.6 * u);
  lg.addColorStop(0, '#fffbe6'); lg.addColorStop(0.45, '#ffe08a'); lg.addColorStop(1, '#f0a83c');
  g.fillStyle = lg; g.fill();
  // переплёт стекла
  g.strokeStyle = IRON; g.lineWidth = Math.max(0.8, 0.4 * u); g.stroke();
  g.beginPath(); g.moveTo(0, -7.2 * u); g.lineTo(0, -10.6 * u); g.stroke();
  // блик на стекле
  g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = Math.max(0.6, 0.3 * u);
  g.beginPath(); g.moveTo(-1.3 * u, -7.8 * u); g.lineTo(-1.6 * u, -10 * u); g.stroke();
  // крышка-купол
  g.fillStyle = metal(-2.6 * u, 2.6 * u);
  g.beginPath();
  g.moveTo(-2.6 * u, -10.4 * u); g.quadraticCurveTo(-1.6 * u, -11.2 * u, -0.7 * u, -12 * u);
  g.lineTo(0.7 * u, -12 * u); g.quadraticCurveTo(1.6 * u, -11.2 * u, 2.6 * u, -10.4 * u);
  g.closePath(); g.fill();
  // навершие-шарик
  const fg = g.createRadialGradient(-0.25 * u, -12.8 * u, 0, 0, -12.6 * u, 0.8 * u);
  fg.addColorStop(0, '#f6d48a'); fg.addColorStop(1, '#8a5a1c');
  g.fillStyle = fg; g.beginPath(); g.arc(0, -12.6 * u, 0.7 * u, 0, TAU); g.fill();
  // rim-light по левому краю столба
  g.strokeStyle = 'rgba(255,214,150,0.35)'; g.lineWidth = Math.max(0.5, 0.25 * u);
  g.beginPath(); g.moveTo(-0.62 * u, 2.6 * u); g.lineTo(-0.38 * u, -6.4 * u); g.stroke();
}

export function drawLamp(ctx, sx, sy, T) {
  const u = T / 26;
  const now = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
  const flick = 0.92 + Math.sin(now * 7.3 + sx * 0.01) * 0.04 + Math.sin(now * 12.1) * 0.03;
  // тёплое пятно света на земле
  const pg = ctx.createRadialGradient(sx, sy + 4.5 * u, 0, sx, sy + 4.5 * u, 7 * u);
  pg.addColorStop(0, `rgba(255,214,130,${0.2 * flick})`); pg.addColorStop(1, 'rgba(255,214,130,0)');
  ctx.save(); ctx.translate(sx, sy + 4.5 * u); ctx.scale(1, 0.45); ctx.translate(-sx, -(sy + 4.5 * u));
  ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(sx, sy + 4.5 * u, 7 * u, 0, TAU); ctx.fill();
  ctx.restore();
  blit(ctx, sprite(ctx, 'lamp', T, 0.42, 0.8, 0.21, 0.54, (g) => drawLampSprite(g, T)), sx, sy);
  // ореол фонаря
  const cy = sy - 8.9 * u;
  const gl = ctx.createRadialGradient(sx, cy, 0, sx, cy, 7.5 * u * flick);
  gl.addColorStop(0, `rgba(255,236,160,${0.5 * flick})`);
  gl.addColorStop(0.35, `rgba(255,200,100,${0.2 * flick})`);
  gl.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(sx, cy, 7.5 * u * flick, 0, TAU); ctx.fill();
}

// ============================================================
//  Памятники
// ============================================================
// тёплый камень: многоступенчатый градиент слева-светлый, справа-тень
function stoneGrad(g, x0, x1, c) {
  const sg = g.createLinearGradient(x0, 0, x1, 0);
  sg.addColorStop(0, shade(c, 0.14)); sg.addColorStop(0.4, shade(c, 0.04)); sg.addColorStop(0.75, shade(c, -0.08)); sg.addColorStop(1, shade(c, -0.2));
  return sg;
}

function stoneBlock(g, x, y, w, h, r, c) {
  g.fillStyle = shade(c, -0.34);
  rr(g, x - 0.6, y - 0.6, w + 1.2, h + 1.2, r); g.fill();
  g.fillStyle = stoneGrad(g, x, x + w, c);
  rr(g, x, y, w, h, r); g.fill();
  // светлая верхняя грань
  g.fillStyle = 'rgba(255,246,226,0.35)';
  rr(g, x + 0.5, y + 0.3, w - 1, Math.min(h * 0.22, 2.5), r * 0.5); g.fill();
}

function drawStatue(g, T) {
  const u = T / 26, S = '#d8c6ae';
  // ступенчатый пьедестал
  stoneBlock(g, -5.6 * u, 4.2 * u, 11.2 * u, 1.9 * u, 0.6 * u, shade(S, -0.06));
  stoneBlock(g, -4.3 * u, -0.4 * u, 8.6 * u, 4.8 * u, 0.5 * u, S);
  stoneBlock(g, -4.9 * u, -1.4 * u, 9.8 * u, 1.2 * u, 0.5 * u, shade(S, 0.04));
  // золотая табличка
  g.fillStyle = goldGrad(g, -2 * u, 0.9 * u, 2 * u, 2.9 * u);
  rr(g, -2 * u, 0.9 * u, 4 * u, 2 * u, 0.4 * u); g.fill();
  g.strokeStyle = 'rgba(110,70,20,0.6)'; g.lineWidth = Math.max(0.5, 0.2 * u);
  for (const y of [1.6, 2.2]) { g.beginPath(); g.moveTo(-1.3 * u, y * u); g.lineTo(1.3 * u, y * u); g.stroke(); }
  // бронзовая фигура с патиной: мантия, голова, поднятая рука с факелом
  const B = '#6f9a86';
  const bz = (x0, x1) => {
    const bg = g.createLinearGradient(x0, 0, x1, 0);
    bg.addColorStop(0, '#b4d6c0'); bg.addColorStop(0.35, B); bg.addColorStop(0.8, '#3f6a5c'); bg.addColorStop(1, '#2f5048');
    return bg;
  };
  g.strokeStyle = '#2a4038'; g.lineWidth = Math.max(0.7, 0.3 * u);
  // мантия
  g.beginPath();
  g.moveTo(-1.4 * u, -6.6 * u);
  g.quadraticCurveTo(-2.4 * u, -3.8 * u, -2.9 * u, -1.4 * u);
  g.lineTo(2.9 * u, -1.4 * u);
  g.quadraticCurveTo(2.2 * u, -3.8 * u, 1.4 * u, -6.6 * u);
  g.closePath();
  g.fillStyle = bz(-2.9 * u, 2.9 * u); g.fill(); g.stroke();
  // складки
  g.strokeStyle = 'rgba(40,64,56,0.45)';
  for (const x of [-0.9, 0.2, 1.2]) { g.beginPath(); g.moveTo(x * u, -5 * u); g.quadraticCurveTo((x + 0.3) * u, -3 * u, (x - 0.1) * u, -1.6 * u); g.stroke(); }
  // поднятая рука
  g.strokeStyle = '#4a7466'; g.lineWidth = 1.1 * u;
  g.beginPath(); g.moveTo(1 * u, -6 * u); g.quadraticCurveTo(2.4 * u, -7.6 * u, 2.4 * u, -9.6 * u); g.stroke();
  // факел с золотым пламенем
  g.fillStyle = goldGrad(g, 1.8 * u, -10.6 * u, 3 * u, -9.4 * u);
  rr(g, 1.85 * u, -10.4 * u, 1.1 * u, 1 * u, 0.3 * u); g.fill();
  const fl = g.createRadialGradient(2.4 * u, -11.2 * u, 0, 2.4 * u, -11.4 * u, 1.4 * u);
  fl.addColorStop(0, '#fff6c8'); fl.addColorStop(0.5, '#ffc44a'); fl.addColorStop(1, '#f07a2a');
  g.fillStyle = fl;
  g.beginPath(); g.moveTo(1.7 * u, -10.4 * u); g.quadraticCurveTo(1.6 * u, -11.8 * u, 2.4 * u, -12.8 * u); g.quadraticCurveTo(3.3 * u, -11.6 * u, 3.1 * u, -10.4 * u); g.closePath(); g.fill();
  // голова
  g.fillStyle = bz(-1.3 * u, 1.3 * u);
  g.strokeStyle = '#2a4038'; g.lineWidth = Math.max(0.7, 0.3 * u);
  g.beginPath(); g.arc(0, -7.7 * u, 1.35 * u, 0, TAU); g.fill(); g.stroke();
  // лавровый венок
  g.strokeStyle = '#e4b850'; g.lineWidth = Math.max(0.6, 0.35 * u);
  g.beginPath(); g.arc(0, -7.9 * u, 1.25 * u, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
  // блик на голове и плече
  g.fillStyle = 'rgba(230,255,240,0.55)';
  g.beginPath(); g.arc(-0.5 * u, -8.2 * u, 0.4 * u, 0, TAU); g.fill();
}

function drawArch(g, T) {
  const u = T / 26, S = '#e2cba6';
  // колонны
  for (const s of [-1, 1]) {
    const x = s > 0 ? 4.9 * u : -8 * u;
    stoneBlock(g, x - 0.5 * u, 4.4 * u, 4.1 * u, 1.7 * u, 0.5 * u, shade(S, -0.08)); // база
    // ствол колонны с каннелюрами
    g.fillStyle = shade(S, -0.34); rr(g, x - 0.1 * u, -8.6 * u, 3.3 * u, 13.2 * u, 0.4 * u); g.fill();
    g.fillStyle = stoneGrad(g, x, x + 3.1 * u, S); rr(g, x, -8.5 * u, 3.1 * u, 13 * u, 0.4 * u); g.fill();
    g.strokeStyle = 'rgba(120,88,52,0.35)'; g.lineWidth = Math.max(0.5, 0.22 * u);
    for (const fx of [0.8, 1.55, 2.3]) { g.beginPath(); g.moveTo(x + fx * u, -7.8 * u); g.lineTo(x + fx * u, 4 * u); g.stroke(); }
    // внутренняя тень проёма
    if (s < 0) { g.fillStyle = 'rgba(80,50,26,0.22)'; g.fillRect(x + 2.3 * u, -8.5 * u, 0.8 * u, 13 * u); }
    stoneBlock(g, x - 0.5 * u, -9.4 * u, 4.1 * u, 1.3 * u, 0.4 * u, shade(S, 0.04)); // капитель
  }
  // арка из клинчатых камней
  const cx = 0, cy = -8.6 * u, R1 = 7.9 * u, R0 = 5 * u;
  g.fillStyle = shade(S, -0.34);
  g.beginPath(); g.arc(cx, cy, R1 + 0.5, Math.PI, 0); g.arc(cx, cy, R0 - 0.5, 0, Math.PI, true); g.closePath(); g.fill();
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a0 = Math.PI + (i / n) * Math.PI + 0.012, a1 = Math.PI + ((i + 1) / n) * Math.PI - 0.012;
    const mid = (a0 + a1) / 2;
    const lightK = 0.12 - (Math.cos(mid) + 1) * 0.08 - (i === 3 ? 0 : 0);
    g.fillStyle = shade(S, lightK);
    g.beginPath(); g.arc(cx, cy, R1, a0, a1); g.arc(cx, cy, R0, a1, a0, true); g.closePath(); g.fill();
  }
  // замковый камень — золотой
  g.fillStyle = goldGrad(g, -1.2 * u, cy - R1 - 0.8 * u, 1.2 * u, cy - R0 + 0.4 * u);
  g.beginPath();
  g.moveTo(-1.4 * u, cy - R1 - 0.8 * u); g.lineTo(1.4 * u, cy - R1 - 0.8 * u);
  g.lineTo(0.9 * u, cy - R0 + 0.3 * u); g.lineTo(-0.9 * u, cy - R0 + 0.3 * u); g.closePath(); g.fill();
  g.strokeStyle = '#7a4a14'; g.lineWidth = Math.max(0.6, 0.25 * u); g.stroke();
  // блик по верху арки
  g.strokeStyle = 'rgba(255,248,228,0.5)'; g.lineWidth = Math.max(0.6, 0.35 * u);
  g.beginPath(); g.arc(cx, cy, R1 - 0.5 * u, Math.PI * 1.1, Math.PI * 1.45); g.stroke();
  // плющ, вьющийся по левой колонне
  g.strokeStyle = '#4a6e2a'; g.lineWidth = Math.max(0.6, 0.3 * u);
  g.beginPath(); g.moveTo(-7.8 * u, 4.4 * u);
  g.bezierCurveTo(-5 * u, 1 * u, -8.5 * u, -2 * u, -5.4 * u, -5 * u);
  g.quadraticCurveTo(-4.2 * u, -8 * u, -6.5 * u, -11 * u); g.stroke();
  const leaves = [[-7.1, 3], [-6.2, 1.2], [-7.3, -0.6], [-6.3, -2.8], [-5.2, -4.6], [-4.9, -6.8], [-5.8, -9], [-6.6, -10.8]];
  leaves.forEach(([lx, ly], i) => {
    const lgr = g.createRadialGradient(lx * u - 0.2 * u, ly * u - 0.2 * u, 0, lx * u, ly * u, 0.9 * u);
    lgr.addColorStop(0, '#a8d46a'); lgr.addColorStop(1, '#4e8a36');
    g.fillStyle = lgr;
    g.beginPath(); g.ellipse(lx * u, ly * u, 0.85 * u, 0.55 * u, i * 0.9, 0, TAU); g.fill();
  });
}

function drawObelisk(g, T) {
  const u = T / 26, S = '#a9a0b2';
  stoneBlock(g, -5 * u, 4.4 * u, 10 * u, 1.7 * u, 0.5 * u, shade(S, -0.06));
  stoneBlock(g, -3.9 * u, 1.6 * u, 7.8 * u, 3 * u, 0.5 * u, S);
  // ствол — две грани для объёма
  const bl = -2.8 * u, br = 2.8 * u, tl = -1.5 * u, tr = 1.5 * u, by = 1.7 * u, ty = -11 * u, mid = 0.3 * u;
  g.fillStyle = shade(S, -0.38);
  g.beginPath(); g.moveTo(bl - 0.6, by); g.lineTo(tl - 0.6, ty - 0.6); g.lineTo(tr + 0.6, ty - 0.6); g.lineTo(br + 0.6, by); g.closePath(); g.fill();
  const lf = g.createLinearGradient(0, ty, 0, by);
  lf.addColorStop(0, shade(S, 0.2)); lf.addColorStop(1, shade(S, 0.04));
  g.fillStyle = lf;
  g.beginPath(); g.moveTo(bl, by); g.lineTo(tl, ty); g.lineTo(mid * 0.5, ty); g.lineTo(mid, by); g.closePath(); g.fill();
  const rf = g.createLinearGradient(0, ty, 0, by);
  rf.addColorStop(0, shade(S, -0.06)); rf.addColorStop(1, shade(S, -0.2));
  g.fillStyle = rf;
  g.beginPath(); g.moveTo(mid, by); g.lineTo(mid * 0.5, ty); g.lineTo(tr, ty); g.lineTo(br, by); g.closePath(); g.fill();
  // золотые гравированные знаки
  g.strokeStyle = 'rgba(214,164,64,0.9)'; g.lineWidth = Math.max(0.6, 0.3 * u);
  for (let i = 0; i < 5; i++) {
    const y = (-9 + i * 2.1) * u, w = (0.6 + i * 0.12) * u;
    g.beginPath();
    if (i % 2) { g.arc(-0.9 * u, y, w * 0.6, 0, TAU); }
    else { g.moveTo(-0.9 * u - w, y); g.lineTo(-0.9 * u + w, y); g.moveTo(-0.9 * u, y - w * 0.7); g.lineTo(-0.9 * u, y + w * 0.7); }
    g.stroke();
  }
  // золотой пирамидион
  g.fillStyle = goldGrad(g, tl, ty - 3.6 * u, tr, ty);
  g.beginPath(); g.moveTo(tl - 0.3 * u, ty + 0.2 * u); g.lineTo(0, ty - 3.6 * u); g.lineTo(tr + 0.3 * u, ty + 0.2 * u); g.closePath(); g.fill();
  g.fillStyle = 'rgba(140,90,20,0.45)';
  g.beginPath(); g.moveTo(0, ty - 3.6 * u); g.lineTo(tr + 0.3 * u, ty + 0.2 * u); g.lineTo(0.3 * u, ty + 0.2 * u); g.closePath(); g.fill();
  // блик по левому ребру
  g.strokeStyle = 'rgba(255,250,240,0.45)'; g.lineWidth = Math.max(0.5, 0.25 * u);
  g.beginPath(); g.moveTo(bl + 0.4 * u, by - 0.4 * u); g.lineTo(tl + 0.3 * u, ty + 0.4 * u); g.stroke();
}

function drawFountainBasin(g, T) {
  const u = T / 26, S = '#cdb89c';
  // внешний бортик чаши
  g.fillStyle = shade(S, -0.36);
  g.beginPath(); g.ellipse(0, 2.5 * u, 6.2 * u, 3.6 * u, 0, 0, TAU); g.fill();
  const og = g.createLinearGradient(0, -1 * u, 0, 6 * u);
  og.addColorStop(0, shade(S, 0.14)); og.addColorStop(0.5, S); og.addColorStop(1, shade(S, -0.2));
  g.fillStyle = og;
  g.beginPath(); g.ellipse(0, 2.3 * u, 5.9 * u, 3.3 * u, 0, 0, TAU); g.fill();
  // боковая стенка чаши
  g.fillStyle = shade(S, -0.14);
  g.beginPath(); g.ellipse(0, 3 * u, 5.9 * u, 3 * u, 0, 0, Math.PI); g.fill();
  g.fillStyle = og;
  g.beginPath(); g.ellipse(0, 2 * u, 5.9 * u, 3 * u, 0, 0, TAU); g.fill();
  // вода (базовый слой; рябь рисуется живой)
  const wg = g.createRadialGradient(-1 * u, 1.4 * u, 0, 0, 2 * u, 4.8 * u);
  wg.addColorStop(0, '#d8f6ff'); wg.addColorStop(0.6, '#86cfe6'); wg.addColorStop(1, '#4f9fc0');
  g.fillStyle = wg;
  g.beginPath(); g.ellipse(0, 2 * u, 4.7 * u, 2.3 * u, 0, 0, TAU); g.fill();
  // центральная тумба
  stoneBlock(g, -0.9 * u, -2 * u, 1.8 * u, 4 * u, 0.4 * u, S);
  g.fillStyle = shade(S, 0.08);
  g.beginPath(); g.ellipse(0, -2.1 * u, 1.6 * u, 0.7 * u, 0, 0, TAU); g.fill();
}

export function drawMonument(ctx, sx, sy, T, type, pulse) {
  const u = T / 26;
  const now = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
  const draw = type === 'statue' ? drawStatue : type === 'arch' ? drawArch : type === 'obelisk' ? drawObelisk : type === 'fountain_small' ? drawFountainBasin : null;
  if (draw) {
    blit(ctx, sprite(ctx, 'mon:' + type, T, 0.72, 1.05, 0.36, 0.7, (g) => {
      softShadow(g, 0.6 * u, 6 * u, 7.2 * u, 2.2 * u, 0.26);
      draw(g, T);
    }), sx, sy);
  }
  if (type === 'statue') {
    // мягкое золотое сияние факела и кольцо-ореол
    const fy = sy - 11.4 * u, fx = sx + 2.4 * u;
    const gl = ctx.createRadialGradient(fx, fy, 0, fx, fy, 4 * u);
    gl.addColorStop(0, `rgba(255,220,120,${0.35 + 0.25 * pulse})`); gl.addColorStop(1, 'rgba(255,200,100,0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(fx, fy, 4 * u, 0, TAU); ctx.fill();
    ctx.strokeStyle = `rgba(255,214,120,${0.22 + 0.18 * pulse})`; ctx.lineWidth = 1.2 * u;
    ctx.beginPath(); ctx.ellipse(sx, sy - 4 * u, 6 * u, 6.4 * u, 0, 0, TAU); ctx.stroke();
  } else if (type === 'obelisk') {
    const gy = sy - 12.6 * u;
    const gl = ctx.createRadialGradient(sx, gy, 0, sx, gy, 3.6 * u);
    gl.addColorStop(0, `rgba(255,232,150,${0.3 + 0.3 * pulse})`); gl.addColorStop(1, 'rgba(255,220,120,0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(sx, gy, 3.6 * u, 0, TAU); ctx.fill();
  } else if (type === 'fountain_small') {
    // живая вода: струи и рябь
    ctx.strokeStyle = 'rgba(214,244,255,0.85)'; ctx.lineWidth = Math.max(1, 0.7 * u);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.4;
      const ex = Math.cos(a) * 3.6 * u, ey = Math.sin(a) * 1.7 * u;
      ctx.beginPath(); ctx.moveTo(sx, sy - 2.4 * u);
      ctx.quadraticCurveTo(sx + ex * 0.5, sy - 5.2 * u, sx + ex, sy + 2 * u + ey);
      ctx.stroke();
    }
    for (let i = 0; i < 2; i++) {
      const t = (now * 0.5 + i / 2) % 1;
      ctx.strokeStyle = `rgba(255,255,255,${0.5 * (1 - t)})`; ctx.lineWidth = Math.max(0.6, 0.35 * u);
      ctx.beginPath(); ctx.ellipse(sx, sy + 2 * u, (1.6 + t * 3) * u, (0.8 + t * 1.4) * u, 0, 0, TAU); ctx.stroke();
    }
  }

  // плавающий ❓ над памятником — в мягком «пузыре»
  ctx.font = `${Math.round(T * 0.36)}px serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const ey = sy - 16 * u - (1 + Math.sin(pulse * Math.PI * 2)) * 1.2 * u;
  const br = T * 0.22;
  ctx.fillStyle = 'rgba(90,56,26,0.2)';
  ctx.beginPath(); ctx.arc(sx + 0.5 * u, ey + 0.8 * u, br, 0, TAU); ctx.fill();
  const bg = ctx.createRadialGradient(sx - br * 0.35, ey - br * 0.4, br * 0.1, sx, ey, br);
  bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, '#fff1d6');
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.arc(sx, ey, br, 0, TAU); ctx.fill();
  ctx.strokeStyle = `rgba(232,170,70,${0.55 + 0.35 * pulse})`; ctx.lineWidth = Math.max(1, 0.5 * u);
  ctx.stroke();
  ctx.fillStyle = '#000';
  ctx.fillText('❓', sx, ey);
}

// ============================================================
//  Табличка «Ежедневно»
// ============================================================
function drawSignSprite(g, T) {
  const u = T / 26;
  softShadow(g, 0, 10 * u, 10 * u, 3.6 * u, 0.26);
  // травинки у основания столбиков
  g.strokeStyle = '#5f9a3e'; g.lineWidth = Math.max(0.7, 0.4 * u);
  for (const px of [-6.7, 6.7]) {
    for (let i = -2; i <= 2; i++) {
      g.beginPath(); g.moveTo((px + i * 0.5) * u, 10 * u); g.quadraticCurveTo((px + i * 0.9) * u, 8.6 * u, (px + i * 1.3) * u, 7.6 * u + Math.abs(i) * 0.5 * u); g.stroke();
    }
  }
  // столбики-брёвнышки с закруглённым верхом
  for (const px of [-6.7, 6.7]) {
    const x = px * u - 1.3 * u;
    g.fillStyle = '#4a2c14'; rr(g, x - 0.4, -11.9 * u - 0.4, 2.6 * u + 0.8, 21.9 * u + 0.8, 1.3 * u); g.fill();
    const pgr = g.createLinearGradient(x, 0, x + 2.6 * u, 0);
    pgr.addColorStop(0, '#a87446'); pgr.addColorStop(0.45, '#8a5a32'); pgr.addColorStop(1, '#5e3a1e');
    g.fillStyle = pgr; rr(g, x, -11.9 * u, 2.6 * u, 21.9 * u, 1.3 * u); g.fill();
    g.fillStyle = 'rgba(255,230,190,0.3)';
    g.beginPath(); g.ellipse(x + 1.3 * u, -11.2 * u, 0.9 * u, 0.45 * u, 0, 0, TAU); g.fill();
  }
  // доска: две горизонтальные планки
  const L = -11 * u, W = 22 * u;
  const planks = [[-10.2, 5.1], [-5.0, 5.1]];
  g.fillStyle = '#4a2c14';
  rr(g, L - 0.6 * u, -10.8 * u, W + 1.2 * u, 11.6 * u, 2.2 * u); g.fill();
  planks.forEach(([py, ph], i) => {
    const y = py * u, h = ph * u;
    const bg = g.createLinearGradient(0, y, 0, y + h);
    bg.addColorStop(0, i ? '#c08a52' : '#cc955a'); bg.addColorStop(0.55, i ? '#a87240' : '#b57c46'); bg.addColorStop(1, i ? '#8a5a30' : '#966236');
    g.fillStyle = bg;
    rr(g, L, y, W, h, i ? [0, 0, 1.8 * u, 1.8 * u] : [1.8 * u, 1.8 * u, 0, 0]); g.fill();
    // волокна
    g.strokeStyle = 'rgba(100,58,24,0.28)'; g.lineWidth = Math.max(0.5, 0.25 * u);
    for (let k = 0; k < 2; k++) {
      const fy = y + h * (0.32 + k * 0.36);
      g.beginPath(); g.moveTo(L + 1 * u, fy); g.bezierCurveTo(L + 7 * u, fy - 0.6 * u, L + 14 * u, fy + 0.6 * u, L + W - 1 * u, fy); g.stroke();
    }
    // сучок
    g.strokeStyle = 'rgba(90,50,20,0.35)';
    g.beginPath(); g.ellipse(L + (i ? 16.5 : 4.5) * u, y + h * 0.6, 0.8 * u, 0.4 * u, 0, 0, TAU); g.stroke();
  });
  // щель между планками
  g.fillStyle = 'rgba(60,32,12,0.6)'; g.fillRect(L + 0.4 * u, -5.15 * u, W - 0.8 * u, 0.3 * u);
  // блик по верхнему краю
  g.strokeStyle = 'rgba(255,236,200,0.5)'; g.lineWidth = Math.max(0.6, 0.3 * u);
  g.beginPath(); g.moveTo(L + 2 * u, -9.85 * u); g.lineTo(L + W - 2 * u, -9.85 * u); g.stroke();
  // гвоздики
  for (const dx of [-9.6, 9.6]) for (const dy of [-8.6, -1.6]) rivet(g, dx * u, dy * u, 0.5 * u);
  // зелёный листочек-акцент в углу
  g.fillStyle = '#7cb34a';
  g.beginPath(); g.ellipse(9.4 * u, -10.4 * u, 1.4 * u, 0.7 * u, -0.6, 0, TAU); g.fill();
  g.fillStyle = '#5c9438';
  g.beginPath(); g.ellipse(8 * u, -10.9 * u, 1.1 * u, 0.55 * u, 0.5, 0, TAU); g.fill();
  // надпись — кремовая с тёмной «вырезанной» обводкой
  let fs = Math.max(8, T * 0.25);
  g.font = `800 ${fs}px "Nunito", "Trebuchet MS", system-ui, sans-serif`;
  const maxW = 18.5 * u;
  const mw = g.measureText('Ежедневно').width;
  if (mw > maxW) { fs *= maxW / mw; g.font = `800 ${fs}px "Nunito", "Trebuchet MS", system-ui, sans-serif`; }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const ty = -4.9 * u;
  g.lineWidth = Math.max(2, fs * 0.2); g.strokeStyle = '#4a2a12';
  g.strokeText('Ежедневно', 0, ty + 0.25 * u);
  g.fillStyle = '#4a2a12'; g.fillText('Ежедневно', 0, ty + 0.5 * u);
  g.fillStyle = '#fff4dc'; g.fillText('Ежедневно', 0, ty);
}

export function drawDailySign(ctx, sx, sy, T, pulse, done) {
  const u = T / 26;
  blit(ctx, sprite(ctx, 'daily', T, 1.0, 1.05, 0.5, 0.5, (g) => drawSignSprite(g, T)), sx, sy);
  // маркер: галочка если пройдено, пульсирующий ❗ если нет
  ctx.save();
  ctx.font = `${Math.max(10, T * 0.3)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#000';
  if (done) ctx.fillText('✅', sx, sy - 12 * u);
  else {
    const my = sy - 12 * u - pulse * 2 * u;
    // тёплое свечение за восклицательным знаком
    const gl = ctx.createRadialGradient(sx, my - T * 0.1, 0, sx, my - T * 0.1, T * 0.28);
    gl.addColorStop(0, `rgba(255,210,120,${0.25 + 0.3 * pulse})`); gl.addColorStop(1, 'rgba(255,200,110,0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(sx, my - T * 0.1, T * 0.28, 0, TAU); ctx.fill();
    ctx.fillStyle = '#000';
    ctx.globalAlpha = 0.6 + pulse * 0.4; ctx.fillText('❗', sx, my);
  }
  ctx.restore();
}
