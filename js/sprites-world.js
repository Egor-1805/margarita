// Земля, дорожки, фонтан, здания — стиль «Акварель»
// ------------------------------------------------------------
// Всё статичное (текстура травы, брусчатка, площадь, сами здания) рисуется
// ОДИН раз в offscreen-canvas и кэшируется по размеру тайла T. Каждый кадр —
// только заливка паттерном и drawImage, поэтому детализация почти бесплатна.
import { rr, softShadow, tileHash, shade } from './sprite-utils.js';

// ============================================================
//  Внутренние хелперы
// ============================================================

// масштаб offscreen-кэшей: под ретину, но не больше 2 (память на телефонах)
function cacheScale() {
  return Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1) || 1;
}

function makeCanvas(w, h) {
  w = Math.max(1, Math.ceil(w)); h = Math.max(1, Math.ceil(h));
  if (typeof OffscreenCanvas !== 'undefined') {
    try { return new OffscreenCanvas(w, h); } catch (e) { /* fallback ниже */ }
  }
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// детерминированный ГПСЧ — текстуры одинаковы при каждом запуске
function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function strHash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// '#rrggbb' или 'rgb(r,g,b)' → [r,g,b]
function toRGB(c) {
  const m = c.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (m) return [+m[1], +m[2], +m[3]];
  const h = c.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function mix(a, b, t) {
  const A = toRGB(a), B = toRGB(b);
  return `rgb(${Math.round(A[0] + (B[0] - A[0]) * t)},${Math.round(A[1] + (B[1] - A[1]) * t)},${Math.round(A[2] + (B[2] - A[2]) * t)})`;
}
function rgba(c, a) {
  const [r, g, b] = toRGB(c);
  return `rgba(${r},${g},${b},${a})`;
}

// арочный контур (окно/дверь): прямоугольник с полукруглым верхом
function archPath(ctx, x, y, w, h) {
  const r = w / 2;
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + r);
  ctx.arc(x + r, y + r, r, Math.PI, 0);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
}

// мягкая размытая тень от произвольной фигуры — только при построении кэша
// (shadowBlur не масштабируется трансформацией, поэтому домножаем на S)
function blurredShadow(ctx, S, blur, ox, oy, color, pathFn) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = blur * S;
  ctx.shadowOffsetX = (10000 + ox) * S;
  ctx.shadowOffsetY = oy * S;
  ctx.translate(-10000, 0);
  pathFn();
  ctx.fillStyle = '#000';
  ctx.fill();
  ctx.restore();
}

// маленький цветок из 5 лепестков
function flower(ctx, x, y, r, petal, center) {
  ctx.fillStyle = petal;
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5, r * 0.36, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = center;
  ctx.beginPath(); ctx.arc(x, y, r * 0.32, 0, Math.PI * 2); ctx.fill();
}

// ============================================================
//  ЗЕМЛЯ: два бесшовных паттерна с несоизмеримыми периодами
//  (детальный газон + крупные акварельные пятна тона) — без «шахматки»
// ============================================================
const groundCache = { key: '', grass: null, flowers: null, atlas: null, tone: null, PT: 0, R: 1 };

// каждый элемент рисуем с «заворотом» через края — тайл бесшовный
function wrapper(P) {
  return (x, y, m, fn) => {
    for (const ox of [-P, 0, P]) for (const oy of [-P, 0, P]) {
      const X = x + ox, Y = y + oy;
      if (X < -m || Y < -m || X > P + m || Y > P + m) continue;
      fn(X, Y);
    }
  };
}

// слой 1: сам газон (основа, пятна, крап, травинки)
function buildGrassTile(P, T, R) {
  const c = makeCanvas(P * R, P * R);
  const g = c.getContext('2d');
  g.scale(R, R);
  const rand = rng(1337);
  const wrap = wrapper(P);
  const k = (P / T) * (P / T) / 45; // плотность деталей не зависит от периода

  // основа — тёплая сочная зелень
  g.fillStyle = '#79bf55';
  g.fillRect(0, 0, P, P);

  // мягкие акварельные пятна: светлые «солнечные» и глубокие тенистые
  const blobs = [
    ['#93d06a', 0.55, 22], ['#62aa45', 0.4, 18], ['#a6d877', 0.35, 10], ['#d9cf7a', 0.16, 6], ['#4f9a3d', 0.22, 8],
  ];
  for (const [col, a, n] of blobs) {
    for (let i = 0; i < Math.round(n * k); i++) {
      const x = rand() * P, y = rand() * P, r = T * (0.5 + rand() * 1.3);
      const sy = 0.55 + rand() * 0.35;
      wrap(x, y, r, (X, Y) => {
        g.save();
        g.translate(X, Y); g.scale(1, sy);
        const rg = g.createRadialGradient(0, 0, 0, 0, 0, r);
        rg.addColorStop(0, rgba(col, a));
        rg.addColorStop(0.6, rgba(col, a * 0.45));
        rg.addColorStop(1, rgba(col, 0));
        g.fillStyle = rg;
        g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
        g.restore();
      });
    }
  }

  // мелкий «зернистый» крап — фактура бумаги/травы
  for (let i = 0; i < 260 * k; i++) {
    const x = rand() * P, y = rand() * P, r = 0.5 + rand() * 1.1;
    const light = rand() > 0.45;
    g.fillStyle = light ? 'rgba(190,235,150,0.35)' : 'rgba(55,110,40,0.22)';
    wrap(x, y, 3, (X, Y) => { g.beginPath(); g.arc(X, Y, r, 0, Math.PI * 2); g.fill(); });
  }

  // пучки травинок: тёмный силуэт + светлый блик сверху
  g.lineCap = 'round';
  for (let i = 0; i < 90 * k; i++) {
    const x = rand() * P, y = rand() * P;
    const bh = T * (0.12 + rand() * 0.1);
    const lean = (rand() - 0.5) * 0.6;
    const blades = 3 + (rand() * 2 | 0);
    wrap(x, y, T * 0.3, (X, Y) => {
      for (let b = 0; b < blades; b++) {
        const off = (b - (blades - 1) / 2) * 1.9;
        const a = lean + off * 0.12;
        const tx = X + off + Math.sin(a) * bh, ty = Y - Math.cos(a) * bh * (0.8 + (b % 2) * 0.25);
        g.strokeStyle = 'rgba(52,112,40,0.55)'; g.lineWidth = 1.3;
        g.beginPath(); g.moveTo(X + off * 0.5, Y); g.quadraticCurveTo(X + off, Y - bh * 0.5, tx, ty); g.stroke();
        g.strokeStyle = 'rgba(176,226,128,0.45)'; g.lineWidth = 0.7;
        g.beginPath(); g.moveTo(X + off * 0.5 - 0.4, Y - bh * 0.35); g.quadraticCurveTo(X + off - 0.4, Y - bh * 0.6, tx - 0.4, ty + 0.5); g.stroke();
      }
    });
  }

  return c;
}

// слой 2: прозрачный — клевер; период несоизмерим с газоном,
// поэтому повтор узора на экране практически не читается
function buildFlowerTile(P, T, R) {
  const c = makeCanvas(P * R, P * R);
  const g = c.getContext('2d');
  g.scale(R, R);
  const rand = rng(9001);
  const wrap = wrapper(P);
  const k = (P / T) * (P / T) / 45;
  // клевер — тройные листики потемнее
  for (let i = 0; i < 14 * k; i++) {
    const x = rand() * P, y = rand() * P, s = T * 0.05;
    wrap(x, y, 6, (X, Y) => {
      g.fillStyle = 'rgba(70,135,52,0.6)';
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 - Math.PI / 2;
        g.beginPath(); g.arc(X + Math.cos(a) * s, Y + Math.sin(a) * s, s * 0.95, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = 'rgba(160,215,120,0.4)';
      g.beginPath(); g.arc(X - s * 0.3, Y - s * 0.9, s * 0.4, 0, Math.PI * 2); g.fill();
    });
  }

  return c;
}

// атлас букетиков полевых цветов: рисуется один раз, а на карте раскладывается
// по хэшу мировых ячеек — расположение случайное, без видимой сетки
const FLOWER_VARIANTS = 10;
function buildFlowerAtlas(T, R) {
  const C = Math.ceil(T * 1.1);
  const c = makeCanvas(C * FLOWER_VARIANTS * R, C * R);
  const g = c.getContext('2d');
  g.scale(R, R);
  const rand = rng(2024);
  const petals = [['#fffaf0', '#f6c445'], ['#ffe27a', '#e8a33a'], ['#ffc4dc', '#f6d36b'], ['#d9c6ff', '#fff1a8'], ['#ffffff', '#f4b942'], ['#ffb38a', '#ffe08a']];
  for (let v = 0; v < FLOWER_VARIANTS; v++) {
    const ox = v * C + C / 2, oy = C / 2;
    const [pc, cc] = petals[v % petals.length];
    const n = 1 + (rand() * 4 | 0);
    for (let k = 0; k < n; k++) {
      const x = ox + (rand() - 0.5) * C * 0.6, y = oy + (rand() - 0.5) * C * 0.4;
      const r = T * (0.065 + rand() * 0.035);
      g.fillStyle = 'rgba(60,110,40,0.22)';
      g.beginPath(); g.ellipse(x + 1, y + r * 0.9, r * 1.1, r * 0.45, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(80,150,60,0.85)';
      g.beginPath(); g.ellipse(x - r * 0.9, y + r * 0.5, r * 0.7, r * 0.3, -0.5, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(x + r * 0.8, y + r * 0.7, r * 0.6, r * 0.26, 0.5, 0, Math.PI * 2); g.fill();
      flower(g, x, y, r, pc, cc);
    }
  }
  return { canvas: c, C };
}

// низкочастотный тон: маленькая бесшовная карта (сумма синусов с целыми периодами),
// растягивается с билинейным сглаживанием в огромные мягкие пятна
function buildToneMap(N) {
  const c = makeCanvas(N, N);
  const g = c.getContext('2d');
  const img = g.createImageData(N, N);
  const TAU = Math.PI * 2;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N;
      const n = Math.sin(TAU * (u + 0.13)) * 0.5 + Math.sin(TAU * (v * 2 + u + 0.4)) * 0.35 +
        Math.sin(TAU * (u * 3 - v * 2 + 0.7)) * 0.25 + Math.sin(TAU * (v * 3 + 0.2)) * 0.2;
      const i = (y * N + x) * 4;
      if (n > 0) { // солнечный тёплый тон
        img.data[i] = 255; img.data[i + 1] = 236; img.data[i + 2] = 140; img.data[i + 3] = Math.min(255, n * 70);
      } else {     // тенистый глубокий зелёный
        img.data[i] = 34; img.data[i + 1] = 88; img.data[i + 2] = 40; img.data[i + 3] = Math.min(255, -n * 60);
      }
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

export function drawGround(ctx, cam, vw, vh, T) {
  const R = cacheScale();
  const key = Math.round(T * 10) + '|' + R;
  if (groundCache.key !== key) {
    groundCache.key = key;
    groundCache.R = R;
    // три периода несоизмеримы (7.6T, 5.3T, 13.3T) — общий узор не повторяется глазу
    groundCache.grass = ctx.createPattern(buildGrassTile(Math.round(T * 7.6), T, R), 'repeat');
    groundCache.flowers = ctx.createPattern(buildFlowerTile(Math.round(T * 5.3), T, R), 'repeat');
    groundCache.atlas = buildFlowerAtlas(T, R);
    groundCache.PT = T * 13.3;
    groundCache.tone = ctx.createPattern(buildToneMap(32), 'repeat');
  }
  const { grass, flowers, tone, PT } = groundCache;
  // 1) детальный газон и 2) клевер — привязаны к миру (не «плывут» с камерой)
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  ctx.scale(1 / R, 1 / R);
  ctx.fillStyle = grass;
  ctx.fillRect(cam.x * R, cam.y * R, vw * R, vh * R);
  ctx.fillStyle = flowers;
  ctx.fillRect(cam.x * R, cam.y * R, vw * R, vh * R);
  ctx.restore();
  // 3) букетики цветов: одна проверка хэша на ячейку 2.2×2.2 тайла, ~10–20 drawImage за кадр
  const { canvas: atl, C } = groundCache.atlas;
  const cs = T * 2.2;
  const cx0 = Math.floor((cam.x - C) / cs), cy0 = Math.floor((cam.y - C) / cs);
  const cx1 = Math.floor((cam.x + vw) / cs), cy1 = Math.floor((cam.y + vh) / cs);
  for (let cy = cy0; cy <= cy1; cy++) {
    for (let cx = cx0; cx <= cx1; cx++) {
      if (tileHash(cx, cy, 11) < 0.4) continue;
      const v = (tileHash(cx, cy, 12) * FLOWER_VARIANTS) | 0;
      const x = cx * cs + tileHash(cx, cy, 13) * (cs - C) - cam.x;
      const y = cy * cs + tileHash(cx, cy, 14) * (cs - C) - cam.y;
      ctx.drawImage(atl, v * C * R, 0, C * R, C * R, x, y, C, C);
    }
  }
  // 4) крупные мягкие пятна тона поверх
  const k = PT / 32;
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  ctx.scale(k, k);
  ctx.fillStyle = tone;
  ctx.fillRect(cam.x / k, cam.y / k, vw / k + 1, vh / k + 1);
  ctx.restore();
}

// ============================================================
//  ДОРОЖКИ: тёплая брусчатка из песчаника с бордюром
// ============================================================
const pathCache = { key: '', cobble: null, plaza: null, R: 1 };

function buildCobbleTile(T, R) {
  const P = Math.round(T * 2);
  const c = makeCanvas(P * R, P * R);
  const g = c.getContext('2d');
  g.scale(R, R);
  const rand = rng(4242);
  // раствор между камнями
  g.fillStyle = '#c2a982';
  g.fillRect(0, 0, P, P);
  const rows = 7, rh = P / rows, gap = Math.max(1.2, T * 0.035);
  const tones = ['#e8d8b4', '#dfcba6', '#ecdfc2', '#d8c29a', '#e3d0ae', '#d5bd96', '#eadbb8', '#dccdb0'];
  for (let r = 0; r < rows; r++) {
    const n = 6;
    // случайные ширины, нормированные на период — ряд стыкуется сам с собой
    const ws = []; let sum = 0;
    for (let i = 0; i < n; i++) { const v = 0.75 + rand() * 0.5; ws.push(v); sum += v; }
    let x = (r % 2) * (P / n / 2) + rand() * 3;
    const y = r * rh;
    for (let i = 0; i < n; i++) {
      const sw = ws[i] / sum * P;
      const col = tones[(rand() * tones.length) | 0];
      for (const ox of [-P, 0, P]) {
        const X = x + ox;
        if (X > P || X + sw < 0) continue;
        const sx = X + gap / 2, sy = y + gap / 2, w = sw - gap, h = rh - gap;
        // тело камня — мягкий вертикальный градиент
        const gr = g.createLinearGradient(0, sy, 0, sy + h);
        gr.addColorStop(0, shade(col, 0.05)); gr.addColorStop(1, shade(col, -0.06));
        g.fillStyle = gr;
        rr(g, sx, sy, w, h, Math.min(h * 0.42, T * 0.1)); g.fill();
        // нижняя тёплая тень и верхний блик — объём
        g.strokeStyle = 'rgba(120,88,50,0.28)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(sx + 2, sy + h - 0.5); g.lineTo(sx + w - 2, sy + h - 0.5); g.stroke();
        g.strokeStyle = 'rgba(255,250,235,0.55)';
        g.beginPath(); g.moveTo(sx + 2.5, sy + 1); g.lineTo(sx + w - 3, sy + 1); g.stroke();
        // пара пятнышек-пор
        g.fillStyle = 'rgba(140,110,70,0.14)';
        g.beginPath(); g.arc(sx + w * (0.25 + rand() * 0.5), sy + h * (0.35 + rand() * 0.4), 0.9 + rand(), 0, Math.PI * 2); g.fill();
      }
      x += sw;
    }
  }
  // тонкий мох в швах кое-где
  for (let i = 0; i < 10; i++) {
    g.fillStyle = 'rgba(120,160,70,0.28)';
    g.beginPath(); g.arc(rand() * P, Math.round(rand() * rows) * rh, 1 + rand() * 1.5, 0, Math.PI * 2); g.fill();
  }
  return { canvas: c, P };
}

// круглая площадь вокруг фонтана — концентрические кольца плитки (кэш)
function buildPlaza(T, R, rad) {
  const size = (rad + T * 0.3) * 2;
  const c = makeCanvas(size * R, size * R);
  const g = c.getContext('2d');
  g.scale(R, R);
  const cx = size / 2, cy = size / 2;
  // мягкая кайма и бордюр
  g.fillStyle = 'rgba(90,64,30,0.16)';
  g.beginPath(); g.arc(cx, cy, rad + T * 0.2, 0, Math.PI * 2); g.fill();
  const curb = g.createLinearGradient(0, cy - rad, 0, cy + rad);
  curb.addColorStop(0, '#e2cfa6'); curb.addColorStop(1, '#b99c70');
  g.fillStyle = curb;
  g.beginPath(); g.arc(cx, cy, rad + T * 0.1, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#b59b74';
  g.beginPath(); g.arc(cx, cy, rad, 0, Math.PI * 2); g.fill();
  const rand = rng(77);
  const ring = T * 0.3, gap = Math.max(1.2, T * 0.035);
  const tones = ['#ecdfc1', '#e2d0aa', '#d8c29a', '#efe3c8', '#dcc8a2'];
  for (let r0 = T * 1.0; r0 < rad - 1; r0 += ring) {
    const r1 = Math.min(rad, r0 + ring);
    const n = Math.max(8, Math.round((Math.PI * 2 * (r0 + r1) / 2) / (T * 0.42)));
    const off = rand() * Math.PI;
    for (let i = 0; i < n; i++) {
      const a0 = off + (i / n) * Math.PI * 2 + gap / r1 / 2, a1 = off + ((i + 1) / n) * Math.PI * 2 - gap / r1 / 2;
      g.fillStyle = tones[(rand() * tones.length) | 0];
      g.beginPath();
      g.arc(cx, cy, r1 - gap / 2, a0, a1);
      g.arc(cx, cy, r0 + gap / 2, a1, a0, true);
      g.closePath(); g.fill();
    }
  }
  // центральная «роза» под фонтаном
  g.fillStyle = '#d9c39a';
  g.beginPath(); g.arc(cx, cy, T * 1.0 - gap, 0, Math.PI * 2); g.fill();
  // лёгкий объём — свет сверху-слева
  const lg = g.createLinearGradient(cx - rad, cy - rad, cx + rad, cy + rad);
  lg.addColorStop(0, 'rgba(255,248,225,0.22)'); lg.addColorStop(0.55, 'rgba(255,248,225,0)'); lg.addColorStop(1, 'rgba(110,75,35,0.14)');
  g.fillStyle = lg;
  g.beginPath(); g.arc(cx, cy, rad, 0, Math.PI * 2); g.fill();
  return { canvas: c, size };
}

export function drawPaths(ctx, cam, T, paths, plaza) {
  const R = cacheScale();
  const key = Math.round(T * 10) + '|' + R;
  if (pathCache.key !== key) {
    pathCache.key = key; pathCache.R = R;
    const cob = buildCobbleTile(T, R);
    pathCache.cobble = ctx.createPattern(cob.canvas, 'repeat');
    pathCache.plazaRad = T * 2.1;
    pathCache.plaza = buildPlaza(T, R, pathCache.plazaRad);
  }
  const e1 = T * 0.16, e2 = T * 0.08;
  // 1) мягкая кайма в траве (все дорожки сразу — перекрёстки сливаются)
  ctx.fillStyle = 'rgba(96,70,30,0.15)';
  for (const p of paths) {
    rr(ctx, p.x * T - cam.x - e1, p.y * T - cam.y - e1 + 1.5, p.w * T + e1 * 2, p.h * T + e1 * 2, e1 * 1.6); ctx.fill();
  }
  // 2) бордюр из светлого камня
  ctx.fillStyle = '#cdb48a';
  for (const p of paths) {
    rr(ctx, p.x * T - cam.x - e2, p.y * T - cam.y - e2, p.w * T + e2 * 2, p.h * T + e2 * 2, e2 * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,246,220,0.55)'; ctx.lineWidth = 1;
  for (const p of paths) {
    rr(ctx, p.x * T - cam.x - e2 + 1, p.y * T - cam.y - e2 + 1, p.w * T + e2 * 2 - 2, p.h * T + e2 * 2 - 2, e2 * 2); ctx.stroke();
  }
  // 3) брусчатка паттерном в мировых координатах
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  ctx.scale(1 / R, 1 / R);
  ctx.fillStyle = pathCache.cobble;
  for (const p of paths) ctx.fillRect(p.x * T * R, p.y * T * R, p.w * T * R, p.h * T * R);
  ctx.restore();
  // 4) круглая площадь у фонтана
  if (plaza) {
    const { canvas, size } = pathCache.plaza;
    ctx.drawImage(canvas, plaza.x * T - cam.x - size / 2, plaza.y * T - cam.y - size / 2, size, size);
  }
}

// ============================================================
//  ФОНТАН: двухъярусная каменная чаша с живой водой
// ============================================================
export function drawFountain(ctx, sx, sy, T) {
  const t = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
  softShadow(ctx, sx + T * 0.1, sy + T * 0.22, T * 1.2, T * 0.6, 0.3);

  // нижняя чаша: внешняя стенка (видна снизу — перспектива 3/4)
  const RX = T * 1.08, RY = T * 0.64, wallH = T * 0.2;
  const sideG = ctx.createLinearGradient(sx - RX, 0, sx + RX, 0);
  sideG.addColorStop(0, '#cdbb9c'); sideG.addColorStop(0.4, '#e8dcc2'); sideG.addColorStop(1, '#a8916f');
  ctx.fillStyle = sideG;
  ctx.beginPath();
  ctx.ellipse(sx, sy + wallH, RX, RY, 0, 0, Math.PI);
  ctx.lineTo(sx - RX, sy);
  ctx.ellipse(sx, sy, RX, RY, 0, Math.PI, 0, true);
  ctx.closePath(); ctx.fill();
  // декоративный поясок на стенке
  ctx.strokeStyle = 'rgba(140,110,72,0.45)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(sx, sy + wallH * 0.55, RX, RY, 0, 0.15, Math.PI - 0.15); ctx.stroke();

  // верхний бортик
  const rimG = ctx.createLinearGradient(0, sy - RY, 0, sy + RY);
  rimG.addColorStop(0, '#fbf3e0'); rimG.addColorStop(1, '#d8c7a5');
  ctx.fillStyle = rimG;
  ctx.beginPath(); ctx.ellipse(sx, sy, RX, RY, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(150,118,78,0.5)'; ctx.lineWidth = 1;
  ctx.stroke();

  // вода в нижней чаше
  const WX = RX - T * 0.16, WY = RY - T * 0.12;
  const wg = ctx.createLinearGradient(0, sy - WY, 0, sy + WY);
  wg.addColorStop(0, '#3f8fb4'); wg.addColorStop(0.35, '#69b8d6'); wg.addColorStop(1, '#a9e2f1');
  ctx.fillStyle = wg;
  ctx.beginPath(); ctx.ellipse(sx, sy + T * 0.02, WX, WY, 0, 0, Math.PI * 2); ctx.fill();
  // внутренняя тень от бортика
  ctx.save();
  ctx.beginPath(); ctx.ellipse(sx, sy + T * 0.02, WX, WY, 0, 0, Math.PI * 2); ctx.clip();
  ctx.strokeStyle = 'rgba(25,70,100,0.25)'; ctx.lineWidth = T * 0.12;
  ctx.beginPath(); ctx.ellipse(sx, sy + T * 0.09, WX, WY, 0, Math.PI, Math.PI * 2); ctx.stroke();
  // бегущие круги ряби от центра
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 3; i++) {
    const ph = (t * 0.45 + i / 3) % 1;
    ctx.strokeStyle = `rgba(255,255,255,${0.45 * (1 - ph)})`;
    ctx.beginPath(); ctx.ellipse(sx, sy + T * 0.04, T * 0.25 + ph * (WX - T * 0.3), (T * 0.25 + ph * (WX - T * 0.3)) * (WY / WX), 0, 0, Math.PI * 2); ctx.stroke();
  }
  // блики-«зайчики»
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + t * 0.3;
    const bx = sx + Math.cos(a) * WX * 0.62, by = sy + Math.sin(a) * WY * 0.6;
    ctx.beginPath(); ctx.ellipse(bx, by, T * 0.07, T * 0.022, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // пьедестал-ножка
  const stemW = T * 0.17, stemTop = sy - T * 0.55, stemBot = sy + T * 0.06;
  const stG = ctx.createLinearGradient(sx - stemW, 0, sx + stemW, 0);
  stG.addColorStop(0, '#d9c8a6'); stG.addColorStop(0.45, '#f7eedb'); stG.addColorStop(1, '#a8916f');
  ctx.fillStyle = stG;
  ctx.beginPath();
  ctx.moveTo(sx - stemW * 1.3, stemBot);
  ctx.quadraticCurveTo(sx - stemW * 0.5, stemBot - T * 0.15, sx - stemW * 0.55, stemTop + T * 0.2);
  ctx.lineTo(sx + stemW * 0.55, stemTop + T * 0.2);
  ctx.quadraticCurveTo(sx + stemW * 0.5, stemBot - T * 0.15, sx + stemW * 1.3, stemBot);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(40,90,120,0.25)';
  ctx.beginPath(); ctx.ellipse(sx, stemBot, stemW * 1.4, stemW * 0.5, 0, 0, Math.PI * 2); ctx.fill();

  // верхняя чаша
  const BX = T * 0.48, BY = T * 0.24, by = stemTop + T * 0.1;
  const bowlG = ctx.createLinearGradient(sx - BX, 0, sx + BX, 0);
  bowlG.addColorStop(0, '#d4c19d'); bowlG.addColorStop(0.4, '#f6ecd6'); bowlG.addColorStop(1, '#a28a67');
  ctx.fillStyle = bowlG;
  ctx.beginPath();
  ctx.ellipse(sx, by, BX, BY, 0, 0, Math.PI);
  ctx.quadraticCurveTo(sx - BX * 0.6, by + T * 0.24, sx, by + T * 0.26);
  ctx.quadraticCurveTo(sx + BX * 0.6, by + T * 0.24, sx + BX, by);
  ctx.closePath(); ctx.fill();
  // стекающая вода — полупрозрачные «занавески» по краю чаши
  ctx.strokeStyle = 'rgba(200,240,255,0.55)'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (0.08 + i * 0.14);
    const x0 = sx + Math.cos(a) * BX, y0 = by + Math.sin(a) * BY;
    const drop = T * (0.3 + 0.06 * Math.sin(t * 4 + i));
    ctx.beginPath(); ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x0 + Math.cos(a) * T * 0.14, y0 + drop * 0.4, x0 + Math.cos(a) * T * 0.2, y0 + drop);
    ctx.stroke();
  }
  // кромка и вода верхней чаши
  ctx.fillStyle = '#efe3c9';
  ctx.beginPath(); ctx.ellipse(sx, by, BX, BY, 0, 0, Math.PI * 2); ctx.fill();
  const tw = ctx.createLinearGradient(0, by - BY, 0, by + BY);
  tw.addColorStop(0, '#5aa6c8'); tw.addColorStop(1, '#b7e8f5');
  ctx.fillStyle = tw;
  ctx.beginPath(); ctx.ellipse(sx, by + 1, BX - T * 0.07, BY - T * 0.05, 0, 0, Math.PI * 2); ctx.fill();

  // центральная струя: столбик + брызги, разлетающиеся по дуге
  const jetH = T * (0.5 + 0.04 * Math.sin(t * 6));
  const jg = ctx.createLinearGradient(0, by - jetH, 0, by);
  jg.addColorStop(0, 'rgba(255,255,255,0.95)'); jg.addColorStop(1, 'rgba(190,235,250,0.5)');
  ctx.fillStyle = jg;
  ctx.beginPath();
  ctx.moveTo(sx - T * 0.035, by);
  ctx.quadraticCurveTo(sx - T * 0.02, by - jetH * 0.6, sx, by - jetH);
  ctx.quadraticCurveTo(sx + T * 0.02, by - jetH * 0.6, sx + T * 0.035, by);
  ctx.closePath(); ctx.fill();
  // «шапка» струи
  ctx.strokeStyle = 'rgba(220,246,255,0.75)'; ctx.lineWidth = 1.3;
  for (let i = 0; i < 6; i++) {
    const dir = (i / 5) * 2 - 1; // -1..1
    ctx.beginPath(); ctx.moveTo(sx, by - jetH);
    ctx.quadraticCurveTo(sx + dir * T * 0.22, by - jetH - T * 0.06, sx + dir * T * 0.32, by - jetH * 0.45);
    ctx.stroke();
  }
  // капли — движутся по параболам
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 8; i++) {
    const ph = (t * 0.9 + i / 8) % 1;
    const dir = ((i * 0.618) % 1) * 2 - 1;
    const x = sx + dir * T * 0.42 * ph;
    const y = by - jetH + (-T * 0.2 * ph + T * 0.9 * ph * ph) * 1.0;
    ctx.globalAlpha = 1 - ph * 0.7;
    ctx.beginPath(); ctx.arc(x, y, T * 0.022, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // блик на бортике
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(sx, sy, RX - 1.5, RY - 1.5, 0, Math.PI * 1.08, Math.PI * 1.55); ctx.stroke();
}

// ============================================================
//  ЗДАНИЯ — каждое один раз рисуется в offscreen-canvas
// ============================================================

// вариации по типу здания: стены, крыша, витрины, эмблема на фасаде
const VARIANTS = {
  cafe:     { shop: 'cafe', awning: 'stripe', chimney: true },
  salon:    { shop: 'salon', awning: 'stripe', emblem: 'round' },
  teatro:   { bulbs: true, emblem: 'star', door: 'curtain' },
  love:     { emblem: 'heart', bunting: true },
  home:     { chimney: true, emblem: 'round' },
  bank:     { wall: 'stone', roof: 'slate', columns: true },
  gym:      { wall: 'modern', roof: 'slate', emblem: 'round', wideWin: true },
  mercado:  { shop: 'produce', awning: 'stripe', crates: true },
  school:   { wall: 'brick', emblem: 'clock' },
  park:     { pavilion: true },
  market:   { shop: 'clothes', awning: 'solid' },
  hospital: { wall: 'white', emblem: 'cross', roof: 'slate' },
  nursery:  { bunting: true, emblem: 'round', chimney: true },
  casino:   { bulbs: true, emblem: 'star', door: 'gold' },
};

const buildingCache = new Map();

export function drawBuilding(ctx, sx, sy, w, h, loc, T, glow) {
  const S = cacheScale();
  const key = `${loc.id}|${loc.color}|${loc.name}|${loc.emoji}|${Math.round(w)}|${Math.round(h)}|${Math.round(T * 10)}|${S}`;
  let entry = buildingCache.get(loc.id);
  if (!entry || entry.key !== key) {
    entry = renderBuildingCache(loc, w, h, T, S);
    entry.key = key;
    buildingCache.set(loc.id, entry);
  }
  ctx.drawImage(entry.canvas, sx - entry.padL, sy - entry.padT, entry.cw, entry.ch);
}

function renderBuildingCache(loc, w, h, T, S) {
  const padL = T * 0.4, padR = T * 0.6, padT = T * 1.05, padB = T * 0.55;
  const cw = w + padL + padR, ch = h + padT + padB;
  const c = makeCanvas(cw * S, ch * S);
  const g = c.getContext('2d');
  g.scale(S, S);
  g.translate(padL, padT);
  paintBuilding(g, w, h, loc, T, S);
  return { canvas: c, padL, padT, cw, ch };
}

// главная «картина» здания. Начало координат — левый верх прямоугольника коллизии.
function paintBuilding(g, w, h, loc, T, S) {
  const v = VARIANTS[loc.id] || {};
  const rand = rng(strHash(loc.id));
  const col = loc.color;
  const dark = shade(col, -0.22), deep = shade(col, -0.36), light = shade(col, 0.16);

  const roofTop = -T * 0.1, eave = T * 1.05, ov = T * 0.16;
  const plinthH = T * 0.3, plinthY = h - plinthH;
  const ledgeY = eave + T * 1.12;
  const dw = T * 0.8, dh = T * 1.1, dx = w / 2 - dw / 2, doorBot = h - T * 0.12, doorTop = doorBot - dh;
  const narrow = w < T * 4;

  if (v.pavilion) { paintPavilion(g, w, h, loc, T, S); return; }

  // --- тень здания на земле: мягкая, тёплая, падает вправо-вниз ---
  blurredShadow(g, S, T * 0.28, T * 0.22, T * 0.2, 'rgba(78,48,22,0.42)', () => {
    rr(g, 0, eave, w, h - eave + T * 0.05, T * 0.1);
  });
  softShadow(g, w / 2 + T * 0.1, h + T * 0.05, w * 0.6, T * 0.22, 0.25);

  // --- стены ---
  let wallBase;
  if (v.wall === 'white') wallBase = '#fbf6ee';
  else if (v.wall === 'stone') wallBase = '#eadcc0';
  else if (v.wall === 'modern') wallBase = mix('#f1ebe0', col, 0.08);
  else if (v.wall === 'brick') wallBase = '#c9765c';
  else wallBase = mix('#f8e9cb', col, 0.12);
  const wallG = g.createLinearGradient(0, 0, w, 0);
  wallG.addColorStop(0, shade(wallBase, 0.03));
  wallG.addColorStop(0.35, shade(wallBase, 0.05));
  wallG.addColorStop(1, shade(wallBase, -0.07));
  g.fillStyle = wallG;
  g.fillRect(0, eave - 2, w, h - eave + 2);

  g.save();
  g.beginPath(); g.rect(0, eave - 2, w, h - eave + 2); g.clip();
  if (v.wall === 'brick') {
    // кирпичная кладка: ряды с перевязкой, лёгкая разнотонность
    const bh = T * 0.15, bw = T * 0.34;
    for (let y = eave, r = 0; y < h; y += bh, r++) {
      for (let x = -(r % 2) * bw / 2; x < w; x += bw) {
        g.fillStyle = rand() > 0.5 ? 'rgba(255,220,190,0.12)' : 'rgba(110,40,20,0.1)';
        g.fillRect(x + 0.6, y + 0.6, bw - 1.2, bh - 1.2);
      }
      g.fillStyle = 'rgba(245,225,200,0.55)';
      g.fillRect(0, y, w, 0.8);
    }
  } else if (v.wall === 'stone') {
    // рустованный камень — крупные блоки
    const bh = T * 0.28;
    g.strokeStyle = 'rgba(140,110,70,0.25)'; g.lineWidth = 1;
    for (let y = eave + bh, r = 0; y < h; y += bh, r++) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
      for (let x = (r % 2) * T * 0.35; x < w; x += T * 0.7) {
        g.beginPath(); g.moveTo(x, y - bh); g.lineTo(x, y); g.stroke();
      }
    }
  } else {
    // штукатурка с мягкими акварельными разводами
    for (let i = 0; i < 12; i++) {
      const x = rand() * w, y = eave + rand() * (h - eave), r = T * (0.3 + rand() * 0.7);
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      const tone = rand() > 0.5 ? 'rgba(255,255,245,0.22)' : 'rgba(170,120,70,0.08)';
      rg.addColorStop(0, tone); rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  // угловые камни-рустовка (квадры) по краям фасада
  if (v.wall !== 'stone' && v.wall !== 'modern') {
    const qc = v.wall === 'brick' ? '#f0e1c4' : mix('#efe0c2', col, 0.06);
    for (let y = eave + T * 0.05, i = 0; y < plinthY - 2; y += T * 0.24, i++) {
      const qw = i % 2 ? T * 0.17 : T * 0.25;
      for (const side of [0, 1]) {
        const x = side ? w - qw : 0;
        g.fillStyle = qc;
        g.fillRect(x, y, qw, T * 0.21);
        g.fillStyle = 'rgba(120,85,45,0.18)';
        g.fillRect(x, y + T * 0.21 - 1, qw, 1);
      }
    }
  }
  // AO под карнизом и у цоколя
  const ao = g.createLinearGradient(0, eave, 0, eave + T * 0.35);
  ao.addColorStop(0, 'rgba(90,55,25,0.32)'); ao.addColorStop(1, 'rgba(90,55,25,0)');
  g.fillStyle = ao; g.fillRect(0, eave, w, T * 0.35);
  const ao2 = g.createLinearGradient(0, plinthY - T * 0.25, 0, plinthY);
  ao2.addColorStop(0, 'rgba(90,55,25,0)'); ao2.addColorStop(1, 'rgba(90,55,25,0.14)');
  g.fillStyle = ao2; g.fillRect(0, plinthY - T * 0.25, w, T * 0.25);
  g.restore();

  // межэтажный карниз
  g.fillStyle = v.wall === 'brick' ? '#efe0c3' : shade(wallBase, -0.08);
  g.fillRect(-1, ledgeY, w + 2, T * 0.07);
  g.fillStyle = 'rgba(255,252,240,0.6)';
  g.fillRect(-1, ledgeY, w + 2, 1);
  g.fillStyle = 'rgba(90,55,25,0.18)';
  g.fillRect(0, ledgeY + T * 0.07, w, T * 0.06);

  // --- каменный цоколь ---
  const plG = g.createLinearGradient(0, plinthY, 0, h);
  plG.addColorStop(0, '#c4ad8a'); plG.addColorStop(1, '#9c8264');
  g.fillStyle = plG;
  rr(g, -T * 0.04, plinthY, w + T * 0.08, plinthH, [2, 2, 3, 3]); g.fill();
  g.strokeStyle = 'rgba(80,55,30,0.28)'; g.lineWidth = 1;
  for (let x = T * 0.2 + rand() * T * 0.2; x < w; x += T * (0.4 + rand() * 0.25)) {
    g.beginPath(); g.moveTo(x, plinthY + 2); g.lineTo(x, h - 1); g.stroke();
  }
  g.beginPath(); g.moveTo(0, plinthY + plinthH / 2); g.lineTo(w, plinthY + plinthH / 2); g.stroke();
  g.fillStyle = 'rgba(255,248,230,0.55)';
  g.fillRect(-T * 0.04, plinthY, w + T * 0.08, 1.2);

  // --- окна верхнего этажа ---
  const zoneL = [T * 0.28, dx - T * 0.22];
  const zoneR = [w - (dx - T * 0.22), w - T * 0.28];
  const upY = eave + T * 0.28, upH = T * 0.62;
  for (const z of [zoneL, zoneR]) {
    const zw = z[1] - z[0];
    const n = zw > T * 2.0 ? 2 : 1;
    const cell = zw / n;
    for (let i = 0; i < n; i++) {
      const shutters = cell >= T * 0.95 && !v.wideWin;
      const ww = v.wideWin ? Math.min(cell * 0.82, T * 0.95) : Math.min(T * 0.5, cell * 0.7);
      const cx = z[0] + cell * (i + 0.5);
      drawWindow(g, cx - ww / 2, upY, ww, upH, T, {
        arch: !v.wideWin, shutters, shutterColor: dark, frame: v.wall === 'brick' ? '#fff6e6' : '#fffaf0',
      });
      if (!v.wideWin) drawFlowerBox(g, cx - ww / 2 - T * 0.05, upY + upH + T * 0.04, ww + T * 0.1, T, rand);
    }
  }

  // --- эмблема по центру фасада (над дверью) ---
  drawEmblem(g, v.emblem, w / 2, eave + T * 0.6, T, col, dark);

  // --- гирлянда-флажки ---
  if (v.bunting) drawBunting(g, T * 0.1, eave + T * 0.12, w - T * 0.2, T, rand);

  // --- окна/витрины первого этажа ---
  const lowTop = ledgeY + T * 0.32, lowBot = plinthY - T * 0.06;
  if (!narrow) {
    const lz = [[T * 0.24, dx - T * 0.5], [dx + dw + T * 0.5, w - T * 0.24]];
    for (const z of lz) {
      const zw = z[1] - z[0];
      if (zw < T * 0.4) continue;
      if (v.shop) {
        drawShopWindow(g, z[0], lowTop, zw, lowBot - lowTop, T, v.shop, deep, rand);
      } else {
        const ww = Math.min(T * 0.56, zw * 0.75);
        const cx = (z[0] + z[1]) / 2;
        drawWindow(g, cx - ww / 2, lowTop, ww, lowBot - lowTop - T * 0.05, T, {
          arch: false, shutters: zw >= T * 1.0 && !v.columns, shutterColor: dark, frame: '#fffaf0',
        });
      }
      if (v.awning) drawAwning(g, z[0] - T * 0.06, ledgeY + T * 0.1, zw + T * 0.12, T * 0.3, T, col, v.awning);
      if (v.crates) drawCrates(g, z[0] + T * 0.02, h - T * 0.02, zw - T * 0.04, T, rand);
    }
  }

  // --- колонны банка + фронтон над входом ---
  if (v.columns) {
    const colXs = [dx - T * 0.3, dx + dw + T * 0.3, T * 0.12, w - T * 0.12];
    for (const cx of colXs) drawColumn(g, cx, ledgeY + T * 0.1, plinthY, T);
    g.fillStyle = '#f3e8d2';
    g.beginPath();
    g.moveTo(dx - T * 0.5, ledgeY + T * 0.12); g.lineTo(w / 2, ledgeY - T * 0.3); g.lineTo(dx + dw + T * 0.5, ledgeY + T * 0.12);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(120,90,55,0.4)'; g.lineWidth = 1; g.stroke();
    g.fillStyle = dark;
    g.beginPath(); g.arc(w / 2, ledgeY - T * 0.04, T * 0.07, 0, Math.PI * 2); g.fill();
  }

  // --- вход: каменный портал, дверь, ступени, фонари ---
  drawDoor(g, dx, doorTop, dw, dh, T, col, v.door);
  // ступени — две плиты, выходят чуть за прямоугольник вниз
  const stG = g.createLinearGradient(0, h - T * 0.14, 0, h + T * 0.08);
  stG.addColorStop(0, '#e9dcc0'); stG.addColorStop(1, '#bba37f');
  g.fillStyle = stG;
  rr(g, dx - T * 0.16, h - T * 0.13, dw + T * 0.32, T * 0.12, 2); g.fill();
  g.fillStyle = '#d8c6a2';
  rr(g, dx - T * 0.28, h - T * 0.02, dw + T * 0.56, T * 0.1, 2); g.fill();
  g.fillStyle = 'rgba(255,250,235,0.7)';
  g.fillRect(dx - T * 0.14, h - T * 0.13, dw + T * 0.28, 1);
  g.fillRect(dx - T * 0.26, h - T * 0.02, dw + T * 0.52, 1);
  // навес над дверью
  if (!v.columns) drawAwning(g, dx - T * 0.14, doorTop - T * 0.34, dw + T * 0.28, T * 0.26, T, col, v.awning === 'stripe' ? 'stripe' : 'solid');
  // настенные фонари по бокам
  if (!narrow) {
    drawWallLamp(g, dx - T * 0.2, doorTop + T * 0.2, T);
    drawWallLamp(g, dx + dw + T * 0.2, doorTop + T * 0.2, T);
  }
  // кадки с растениями у крыльца
  if (!v.crates && !narrow) {
    drawPot(g, dx - T * 0.42, h + T * 0.02, T, rand, col);
    drawPot(g, dx + dw + T * 0.42, h + T * 0.02, T, rand, col);
  }

  // --- крыша ---
  paintRoof(g, w, roofTop, eave, ov, T, col, light, dark, deep, v, rand);
  if (v.bulbs) {
    for (let x = -ov + T * 0.12; x < w + ov; x += T * 0.22) drawBulb(g, x, eave + T * 0.02, T);
  }

  // --- медальон с эмодзи на крыше ---
  const mx = w / 2, my = (roofTop + eave) / 2 + T * 0.02, mr = T * 0.38;
  softShadow(g, mx + T * 0.04, my + T * 0.1, mr * 1.15, mr * 0.75, 0.35);
  const mg = g.createLinearGradient(0, my - mr, 0, my + mr);
  mg.addColorStop(0, '#fffdf6'); mg.addColorStop(1, '#f1e2c4');
  g.fillStyle = mg;
  g.beginPath(); g.arc(mx, my, mr, 0, Math.PI * 2); g.fill();
  g.strokeStyle = deep; g.lineWidth = 2;
  g.beginPath(); g.arc(mx, my, mr - 1, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = rgba(light, 0.9); g.lineWidth = 1;
  g.beginPath(); g.arc(mx, my, mr - 3.5, 0, Math.PI * 2); g.stroke();
  g.font = `${Math.round(T * 0.5)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(loc.emoji, mx, my + T * 0.02);

  // --- вывеска с названием ---
  drawSign(g, w / 2, roofTop - T * 0.42, loc.name, T, col, deep);
}

// черепичная крыша-трапеция: ряды «чешуи» или прямоугольный сланец
function paintRoof(g, w, top, eave, ov, T, col, light, dark, deep, v, rand) {
  const inset = T * 0.12;
  const roofPath = () => {
    g.beginPath();
    g.moveTo(-ov, eave);
    g.lineTo(inset, top + T * 0.06);
    g.quadraticCurveTo(inset + 2, top, inset + T * 0.08, top);
    g.lineTo(w - inset - T * 0.08, top);
    g.quadraticCurveTo(w - inset - 2, top, w - inset, top + T * 0.06);
    g.lineTo(w + ov, eave);
    g.closePath();
  };
  // тень крыши на стену
  g.fillStyle = 'rgba(80,45,20,0.25)';
  g.fillRect(-ov * 0.5, eave, w + ov, T * 0.08);

  const rg = g.createLinearGradient(0, top, 0, eave);
  rg.addColorStop(0, light); rg.addColorStop(0.55, col); rg.addColorStop(1, dark);
  g.fillStyle = rg;
  roofPath(); g.fill();

  g.save();
  roofPath(); g.clip();
  const rowH = T * 0.19;
  if (v.roof === 'slate') {
    // сланцевая плитка — прямоугольники вперевязку
    const tw = T * 0.28;
    for (let y = top + T * 0.12, r = 0; y < eave; y += rowH, r++) {
      for (let x = -ov - (r % 2) * tw / 2; x < w + ov; x += tw) {
        g.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(60,30,10,0.07)';
        rr(g, x + 0.8, y, tw - 1.6, rowH - 1, 2); g.fill();
      }
      g.fillStyle = 'rgba(60,30,12,0.22)';
      g.fillRect(-ov, y + rowH - 1.2, w + ov * 2, 1.2);
    }
  } else {
    // черепица «рыбья чешуя»: полукруглые края, тень под каждым рядом
    const sw = T * 0.26;
    for (let y = top + T * 0.1, r = 0; y < eave + rowH; y += rowH, r++) {
      for (let x = -ov - (r % 2) * sw / 2; x < w + ov + sw; x += sw) {
        const tone = rand();
        g.fillStyle = tone > 0.66 ? rgba(light, 0.35) : tone < 0.25 ? 'rgba(70,30,10,0.1)' : 'rgba(0,0,0,0)';
        g.beginPath();
        g.moveTo(x, y); g.lineTo(x, y + rowH * 0.6);
        g.arc(x + sw / 2, y + rowH * 0.6, sw / 2, Math.PI, 0, true);
        g.lineTo(x + sw, y); g.closePath(); g.fill();
        // тёмная дуга нижнего края плитки
        g.strokeStyle = rgba(deep, 0.45); g.lineWidth = 1;
        g.beginPath(); g.arc(x + sw / 2, y + rowH * 0.6, sw / 2, Math.PI * 0.05, Math.PI * 0.95); g.stroke();
      }
    }
  }
  // свет слева-сверху, лёгкая тень справа
  const lg = g.createLinearGradient(-ov, 0, w + ov, 0);
  lg.addColorStop(0, 'rgba(255,250,230,0.22)'); lg.addColorStop(0.45, 'rgba(255,250,230,0)'); lg.addColorStop(1, 'rgba(60,25,10,0.18)');
  g.fillStyle = lg;
  g.fillRect(-ov, top, w + ov * 2, eave - top);
  g.restore();

  // конёк
  const ridge = g.createLinearGradient(0, top - T * 0.05, 0, top + T * 0.1);
  ridge.addColorStop(0, light); ridge.addColorStop(1, deep);
  g.fillStyle = ridge;
  rr(g, inset - 1, top - T * 0.05, w - inset * 2 + 2, T * 0.13, T * 0.06); g.fill();
  // свес-карниз (фриз) по низу крыши
  const fg = g.createLinearGradient(0, eave - T * 0.07, 0, eave + T * 0.05);
  fg.addColorStop(0, shade(deep, 0.05)); fg.addColorStop(1, shade(deep, -0.08));
  g.fillStyle = fg;
  rr(g, -ov - 1, eave - T * 0.07, w + ov * 2 + 2, T * 0.12, 2); g.fill();
  g.fillStyle = 'rgba(255,240,220,0.35)';
  g.fillRect(-ov, eave - T * 0.07, w + ov * 2, 1);
  // обводка краёв крыши — тонкая тёплая «акварельная» линия
  g.strokeStyle = rgba(deep, 0.55); g.lineWidth = 1;
  roofPath(); g.stroke();

  // печная труба
  if (v.chimney) {
    const cx = w * 0.78, cy = top + T * 0.05, cwid = T * 0.26, chH = T * 0.42;
    g.fillStyle = 'rgba(70,35,15,0.25)';
    g.fillRect(cx + cwid, cy + T * 0.08, T * 0.08, chH - T * 0.1);
    const cg = g.createLinearGradient(cx, 0, cx + cwid, 0);
    cg.addColorStop(0, '#c9775a'); cg.addColorStop(1, '#9a4f37');
    g.fillStyle = cg;
    g.fillRect(cx, cy - T * 0.1, cwid, chH);
    g.strokeStyle = 'rgba(250,225,200,0.5)'; g.lineWidth = 0.8;
    for (let y = cy - T * 0.02; y < cy + chH - T * 0.1; y += T * 0.1) {
      g.beginPath(); g.moveTo(cx, y); g.lineTo(cx + cwid, y); g.stroke();
    }
    g.fillStyle = '#6e3c2a';
    rr(g, cx - T * 0.04, cy - T * 0.16, cwid + T * 0.08, T * 0.09, 2); g.fill();
  }
}

function drawWindow(g, x, y, w, h, T, o) {
  o = o || {};
  const fr = T * 0.055;
  const path = (ox, oy, ow, oh) => o.arch ? archPath(g, ox, oy, ow, oh) : rr(g, ox, oy, ow, oh, Math.max(1.5, T * 0.04));
  // ставни
  if (o.shutters) {
    const sw = w * 0.42;
    for (const side of [-1, 1]) {
      const sx = side < 0 ? x - sw - fr - 1 : x + w + fr + 1;
      const sg = g.createLinearGradient(sx, 0, sx + sw, 0);
      sg.addColorStop(0, shade(o.shutterColor, 0.06)); sg.addColorStop(1, shade(o.shutterColor, -0.06));
      g.fillStyle = sg;
      rr(g, sx, y + (o.arch ? w * 0.3 : 0), sw, h - (o.arch ? w * 0.3 : 0), 1.5); g.fill();
      g.strokeStyle = 'rgba(40,20,10,0.22)'; g.lineWidth = 0.8;
      for (let ly = y + (o.arch ? w * 0.3 : 0) + 3; ly < y + h - 2; ly += 3) {
        g.beginPath(); g.moveTo(sx + 1.5, ly); g.lineTo(sx + sw - 1.5, ly); g.stroke();
      }
    }
  }
  // тень от рамы на стене
  g.fillStyle = 'rgba(90,55,25,0.2)';
  path(x - fr + 1.5, y - fr + 2, w + fr * 2, h + fr * 2); g.fill();
  // рама
  g.fillStyle = o.frame || '#fffaf0';
  path(x - fr, y - fr, w + fr * 2, h + fr * 2); g.fill();
  // стекло: небо сверху, тёплый уютный свет комнаты снизу
  const gl = g.createLinearGradient(0, y, 0, y + h);
  gl.addColorStop(0, '#cfeaf3'); gl.addColorStop(0.45, '#8fc3d9'); gl.addColorStop(0.75, '#e9c98a'); gl.addColorStop(1, '#f5dca6');
  g.fillStyle = gl;
  path(x, y, w, h); g.fill();
  // занавески по бокам (уют)
  g.save();
  path(x, y, w, h); g.clip();
  g.fillStyle = 'rgba(255,245,230,0.55)';
  g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w * 0.3, y + h * 0.5, x, y + h); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(x + w, y); g.quadraticCurveTo(x + w * 0.7, y + h * 0.5, x + w, y + h); g.closePath(); g.fill();
  // диагональный блик
  g.fillStyle = 'rgba(255,255,255,0.45)';
  g.beginPath();
  g.moveTo(x + w * 0.15, y + h); g.lineTo(x + w * 0.55, y); g.lineTo(x + w * 0.75, y); g.lineTo(x + w * 0.35, y + h);
  g.closePath(); g.fill();
  g.restore();
  // переплёт
  g.strokeStyle = o.frame || '#fffaf0'; g.lineWidth = Math.max(1, T * 0.035);
  g.beginPath(); g.moveTo(x + w / 2, y + (o.arch ? 0 : 0)); g.lineTo(x + w / 2, y + h); g.stroke();
  g.beginPath(); g.moveTo(x, y + h * (o.arch ? 0.52 : 0.45)); g.lineTo(x + w, y + h * (o.arch ? 0.52 : 0.45)); g.stroke();
  // подоконник
  g.fillStyle = '#efe2c6';
  rr(g, x - fr - T * 0.04, y + h + fr - 1, w + fr * 2 + T * 0.08, T * 0.07, 1.5); g.fill();
  g.fillStyle = 'rgba(90,55,25,0.22)';
  g.fillRect(x - fr - T * 0.02, y + h + fr - 1 + T * 0.07, w + fr * 2 + T * 0.04, 1.5);
}

// ящик с цветами под окном
function drawFlowerBox(g, x, y, w, T, rand) {
  const h = T * 0.12;
  // пышная зелень
  g.fillStyle = '#4f9a45';
  for (let i = 0; i <= 5; i++) {
    g.beginPath(); g.arc(x + w * (i / 5), y + 1, T * 0.07, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = '#6fbb5a';
  for (let i = 0; i < 5; i++) {
    g.beginPath(); g.arc(x + w * ((i + 0.5) / 5), y - T * 0.02, T * 0.055, 0, Math.PI * 2); g.fill();
  }
  const cols = [['#ff7aa6', '#ffe08a'], ['#ffd25e', '#f08a3a'], ['#ffffff', '#ffd25e'], ['#ff9b6b', '#ffe8a0'], ['#c9a6ff', '#fff1a8']];
  for (let i = 0; i < 5; i++) {
    const [p, cc] = cols[(rand() * cols.length) | 0];
    flower(g, x + w * (0.1 + i * 0.2) + (rand() - 0.5) * 2, y - T * 0.04 + (rand() - 0.5) * 3, T * 0.065, p, cc);
  }
  // сам ящик — тёплое дерево
  const bg = g.createLinearGradient(0, y, 0, y + h);
  bg.addColorStop(0, '#b47a45'); bg.addColorStop(1, '#84552d');
  g.fillStyle = bg;
  rr(g, x, y + T * 0.02, w, h, 2); g.fill();
  g.fillStyle = 'rgba(255,230,190,0.35)';
  g.fillRect(x + 1, y + T * 0.02, w - 2, 1);
}

// витрина первого этажа (магазины/кафе)
function drawShopWindow(g, x, y, w, h, T, kind, frameCol, rand) {
  g.fillStyle = 'rgba(90,55,25,0.22)';
  rr(g, x + 1.5, y + 2, w, h, 3); g.fill();
  g.fillStyle = frameCol;
  rr(g, x, y, w, h, 3); g.fill();
  const p = T * 0.06;
  const gx = x + p, gy = y + p, gw = w - p * 2, gh = h - p * 2;
  const gl = g.createLinearGradient(0, gy, 0, gy + gh);
  gl.addColorStop(0, '#fbe7b8'); gl.addColorStop(1, '#f2c97e');
  g.fillStyle = gl;
  rr(g, gx, gy, gw, gh, 2); g.fill();
  g.save();
  rr(g, gx, gy, gw, gh, 2); g.clip();
  // содержимое витрины
  if (kind === 'cafe') {
    // полка с чашками и тортом
    g.fillStyle = 'rgba(140,90,50,0.6)'; g.fillRect(gx, gy + gh * 0.62, gw, 2);
    for (let i = 0; i < 3; i++) {
      const cx = gx + gw * (0.2 + i * 0.3);
      g.fillStyle = i === 1 ? '#f5a3b5' : '#fffaf2';
      rr(g, cx - T * 0.08, gy + gh * 0.62 - T * 0.13, T * 0.16, T * 0.13, [1, 1, 3, 3]); g.fill();
    }
  } else if (kind === 'clothes' || kind === 'salon') {
    // вешалка с платьями
    g.strokeStyle = 'rgba(110,70,40,0.6)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(gx + 2, gy + gh * 0.22); g.lineTo(gx + gw - 2, gy + gh * 0.22); g.stroke();
    const dress = ['#e07aa8', '#7aa7e0', '#f2b84b', '#8fcf9a'];
    const n = Math.max(2, Math.floor(gw / (T * 0.24)));
    for (let i = 0; i < n; i++) {
      const cx = gx + gw * ((i + 0.5) / n);
      g.fillStyle = dress[i % dress.length];
      g.beginPath();
      g.moveTo(cx - T * 0.04, gy + gh * 0.24); g.lineTo(cx + T * 0.04, gy + gh * 0.24);
      g.lineTo(cx + T * 0.09, gy + gh * 0.75); g.lineTo(cx - T * 0.09, gy + gh * 0.75);
      g.closePath(); g.fill();
    }
  } else if (kind === 'produce') {
    g.fillStyle = 'rgba(140,90,50,0.55)'; g.fillRect(gx, gy + gh * 0.6, gw, 2);
    const fr = ['#ff8a3d', '#e84a3a', '#8fcf4a', '#ffd24a'];
    for (let i = 0; i < Math.floor(gw / (T * 0.1)); i++) {
      g.fillStyle = fr[i % fr.length];
      g.beginPath(); g.arc(gx + T * 0.07 + i * T * 0.1, gy + gh * 0.6 - T * 0.045, T * 0.045, 0, Math.PI * 2); g.fill();
    }
  }
  g.fillStyle = 'rgba(255,255,255,0.4)';
  g.beginPath();
  g.moveTo(gx + gw * 0.1, gy + gh); g.lineTo(gx + gw * 0.4, gy); g.lineTo(gx + gw * 0.55, gy); g.lineTo(gx + gw * 0.25, gy + gh);
  g.closePath(); g.fill();
  g.restore();
  // переплёт витрины
  g.fillStyle = frameCol;
  g.fillRect(gx + gw / 2 - 1, gy, 2, gh);
}

// навес-маркиза: полосатый или однотонный, с фестонами снизу
function drawAwning(g, x, y, w, h, T, col, kind) {
  const n = Math.max(3, Math.round(w / (T * 0.2)));
  const sw = w / n;
  const slope = T * 0.05;
  // тень на стене
  g.fillStyle = 'rgba(80,45,20,0.22)';
  g.fillRect(x + 2, y + h, w - 2, T * 0.1);
  // полотно
  for (let i = 0; i < n; i++) {
    const x0 = x + i * sw;
    const c = kind === 'stripe' ? (i % 2 ? '#fff7ea' : col) : (i % 2 ? shade(col, -0.05) : col);
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(x0 + slope * (1 - i / n * 2) * 0, y);
    g.lineTo(x0 + sw, y);
    g.lineTo(x0 + sw, y + h);
    g.arc(x0 + sw / 2, y + h, sw / 2, 0, Math.PI);
    g.lineTo(x0, y);
    g.closePath(); g.fill();
  }
  // объём — светлее сверху, темнее у кромки
  const ag = g.createLinearGradient(0, y, 0, y + h + sw / 2);
  ag.addColorStop(0, 'rgba(255,255,255,0.25)'); ag.addColorStop(0.6, 'rgba(255,255,255,0)'); ag.addColorStop(1, 'rgba(80,30,10,0.2)');
  g.fillStyle = ag;
  g.fillRect(x, y, w, h + sw / 2);
  // планка крепления сверху
  g.fillStyle = shade(col, -0.32);
  rr(g, x - 1, y - T * 0.04, w + 2, T * 0.06, 2); g.fill();
}

function drawWallLamp(g, x, y, T) {
  // тёплое свечение на стене
  const rg = g.createRadialGradient(x, y, 0, x, y, T * 0.42);
  rg.addColorStop(0, 'rgba(255,214,120,0.55)'); rg.addColorStop(1, 'rgba(255,214,120,0)');
  g.fillStyle = rg;
  g.beginPath(); g.arc(x, y, T * 0.42, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#3d2a1e'; g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(x, y - T * 0.16); g.lineTo(x, y - T * 0.1); g.stroke();
  g.fillStyle = '#3d2a1e';
  rr(g, x - T * 0.07, y - T * 0.11, T * 0.14, T * 0.04, 1); g.fill();
  const lg = g.createLinearGradient(0, y - T * 0.07, 0, y + T * 0.08);
  lg.addColorStop(0, '#fff3c4'); lg.addColorStop(1, '#f6b44a');
  g.fillStyle = lg;
  rr(g, x - T * 0.055, y - T * 0.07, T * 0.11, T * 0.15, 2); g.fill();
  g.fillStyle = '#3d2a1e';
  rr(g, x - T * 0.07, y + T * 0.08, T * 0.14, T * 0.03, 1); g.fill();
}

function drawPot(g, x, y, T, rand, col) {
  softShadow(g, x + T * 0.03, y, T * 0.17, T * 0.06, 0.35);
  // куст
  g.fillStyle = '#4c9341';
  g.beginPath(); g.arc(x, y - T * 0.24, T * 0.14, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#69b453';
  g.beginPath(); g.arc(x - T * 0.05, y - T * 0.28, T * 0.09, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(200,240,160,0.5)';
  g.beginPath(); g.arc(x - T * 0.07, y - T * 0.32, T * 0.035, 0, Math.PI * 2); g.fill();
  for (let i = 0; i < 3; i++) {
    flower(g, x + (rand() - 0.5) * T * 0.18, y - T * 0.22 - rand() * T * 0.12, T * 0.05, rand() > 0.5 ? '#ffffff' : shade(col, 0.2), '#ffd25e');
  }
  // терракотовый горшок
  const pg = g.createLinearGradient(x - T * 0.1, 0, x + T * 0.1, 0);
  pg.addColorStop(0, '#d9834f'); pg.addColorStop(1, '#a95a30');
  g.fillStyle = pg;
  g.beginPath();
  g.moveTo(x - T * 0.11, y - T * 0.14); g.lineTo(x + T * 0.11, y - T * 0.14);
  g.lineTo(x + T * 0.08, y); g.lineTo(x - T * 0.08, y); g.closePath(); g.fill();
  g.fillStyle = '#c56e3e';
  rr(g, x - T * 0.125, y - T * 0.17, T * 0.25, T * 0.045, 1.5); g.fill();
}

// ящики с овощами у рынка
function drawCrates(g, x, y, w, T, rand) {
  const cw = T * 0.36, chh = T * 0.2;
  const n = Math.max(1, Math.floor(w / (cw + T * 0.06)));
  const fruit = ['#ff8a3d', '#e84a3a', '#8fcf4a', '#ffd24a', '#b45ad0'];
  for (let i = 0; i < n; i++) {
    const cx = x + (w - n * cw - (n - 1) * T * 0.06) / 2 + i * (cw + T * 0.06);
    softShadow(g, cx + cw / 2 + 2, y, cw * 0.6, T * 0.06, 0.3);
    const f = fruit[(rand() * fruit.length) | 0];
    for (let k = 0; k < 4; k++) {
      g.fillStyle = shade(f, (k % 2) * -0.08);
      g.beginPath(); g.arc(cx + cw * (0.18 + k * 0.21), y - chh + 1, T * 0.055, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.beginPath(); g.arc(cx + cw * 0.16, y - chh - 1, T * 0.018, 0, Math.PI * 2); g.fill();
    const cg = g.createLinearGradient(0, y - chh, 0, y);
    cg.addColorStop(0, '#c89058'); cg.addColorStop(1, '#94612f');
    g.fillStyle = cg;
    rr(g, cx, y - chh, cw, chh, 2); g.fill();
    g.strokeStyle = 'rgba(70,40,15,0.4)'; g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(cx + 1, y - chh / 2); g.lineTo(cx + cw - 1, y - chh / 2); g.stroke();
  }
}

function drawColumn(g, cx, top, bot, T) {
  const cw = T * 0.16;
  g.fillStyle = 'rgba(90,55,25,0.2)';
  g.fillRect(cx + cw / 2, top, T * 0.06, bot - top);
  const cg = g.createLinearGradient(cx - cw / 2, 0, cx + cw / 2, 0);
  cg.addColorStop(0, '#f8f0de'); cg.addColorStop(0.5, '#fffaf0'); cg.addColorStop(1, '#d3c1a0');
  g.fillStyle = cg;
  g.fillRect(cx - cw / 2, top, cw, bot - top);
  g.strokeStyle = 'rgba(150,120,80,0.35)'; g.lineWidth = 0.8;
  for (const k of [-0.2, 0.2]) { g.beginPath(); g.moveTo(cx + cw * k, top + 3); g.lineTo(cx + cw * k, bot - 3); g.stroke(); }
  g.fillStyle = '#efe3c8';
  rr(g, cx - cw * 0.8, top - T * 0.02, cw * 1.6, T * 0.07, 1.5); g.fill();
  rr(g, cx - cw * 0.8, bot - T * 0.07, cw * 1.6, T * 0.07, 1.5); g.fill();
}

// эмблемы на фасаде: часы, крест, сердце, звезда, круглое окошко
function drawEmblem(g, type, x, y, T, col, dark) {
  if (!type) return;
  const r = T * 0.24;
  if (type === 'round' || type === 'clock' || type === 'cross') {
    g.fillStyle = 'rgba(90,55,25,0.22)';
    g.beginPath(); g.arc(x + 1.5, y + 2, r + T * 0.05, 0, Math.PI * 2); g.fill();
    g.fillStyle = type === 'cross' ? '#ffffff' : '#fffaf0';
    g.beginPath(); g.arc(x, y, r + T * 0.05, 0, Math.PI * 2); g.fill();
    g.strokeStyle = dark; g.lineWidth = 1.5;
    g.beginPath(); g.arc(x, y, r + T * 0.05, 0, Math.PI * 2); g.stroke();
  }
  if (type === 'round') {
    const gl = g.createLinearGradient(0, y - r, 0, y + r);
    gl.addColorStop(0, '#cfeaf3'); gl.addColorStop(0.55, '#8fc3d9'); gl.addColorStop(1, '#f2d395');
    g.fillStyle = gl;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#fffaf0'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(x - r, y); g.lineTo(x + r, y); g.moveTo(x, y - r); g.lineTo(x, y + r); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.beginPath(); g.arc(x - r * 0.35, y - r * 0.35, r * 0.28, 0, Math.PI * 2); g.fill();
  } else if (type === 'clock') {
    g.fillStyle = '#fffdf5';
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#5b4636';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.beginPath(); g.arc(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8, i % 3 ? 0.6 : 1.1, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = '#3d2a1e'; g.lineCap = 'round';
    g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r * 0.35, y - r * 0.3); g.stroke();
    g.lineWidth = 1.1; g.beginPath(); g.moveTo(x, y); g.lineTo(x - r * 0.05, y - r * 0.65); g.stroke();
    g.fillStyle = dark; g.beginPath(); g.arc(x, y, 1.6, 0, Math.PI * 2); g.fill();
  } else if (type === 'cross') {
    const a = r * 0.3, b = r * 0.85;
    g.fillStyle = '#e04848';
    rr(g, x - a, y - b, a * 2, b * 2, 1.5); g.fill();
    rr(g, x - b, y - a, b * 2, a * 2, 1.5); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(x - a + 1, y - b + 1, a * 0.7, b * 0.8);
  } else if (type === 'heart') {
    const s = r * 1.1;
    const heart = (ox, oy, k) => {
      g.beginPath();
      g.moveTo(ox, oy + s * 0.75 * k);
      g.bezierCurveTo(ox - s * 1.2 * k, oy - s * 0.1 * k, ox - s * 0.55 * k, oy - s * 0.9 * k, ox, oy - s * 0.35 * k);
      g.bezierCurveTo(ox + s * 0.55 * k, oy - s * 0.9 * k, ox + s * 1.2 * k, oy - s * 0.1 * k, ox, oy + s * 0.75 * k);
      g.closePath();
    };
    g.fillStyle = 'rgba(90,30,30,0.22)'; heart(x + 1.5, y + 2, 1); g.fill();
    g.fillStyle = '#fffaf0'; heart(x, y, 1.18); g.fill();
    const hg = g.createLinearGradient(0, y - s, 0, y + s);
    hg.addColorStop(0, shade(col, 0.15)); hg.addColorStop(1, shade(col, -0.12));
    g.fillStyle = hg; heart(x, y, 1); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.beginPath(); g.ellipse(x - s * 0.35, y - s * 0.3, s * 0.15, s * 0.09, -0.6, 0, Math.PI * 2); g.fill();
  } else if (type === 'star') {
    const star = (ox, oy, R) => {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, rad = i % 2 ? R * 0.45 : R;
        const px = ox + Math.cos(a) * rad, py = oy + Math.sin(a) * rad;
        i ? g.lineTo(px, py) : g.moveTo(px, py);
      }
      g.closePath();
    };
    g.fillStyle = 'rgba(90,55,25,0.25)'; star(x + 1.5, y + 2, r * 1.15); g.fill();
    const sg = g.createLinearGradient(0, y - r, 0, y + r);
    sg.addColorStop(0, '#fff0a8'); sg.addColorStop(1, '#e0a326');
    g.fillStyle = sg; star(x, y, r * 1.15); g.fill();
    g.strokeStyle = '#b07818'; g.lineWidth = 1; g.stroke();
  }
}

// гирлянда разноцветных флажков на фасаде
function drawBunting(g, x, y, w, T, rand) {
  const sag = T * 0.14;
  g.strokeStyle = 'rgba(90,60,35,0.6)'; g.lineWidth = 0.9;
  g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y + sag * 2, x + w, y); g.stroke();
  const cols = ['#ff7aa6', '#ffd25e', '#7fc8f8', '#8fd694', '#c9a6ff', '#ff9b6b'];
  const n = Math.max(5, Math.round(w / (T * 0.24)));
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const px = x + w * t, py = y + sag * 2 * 2 * t * (1 - t);
    g.fillStyle = cols[i % cols.length];
    g.beginPath();
    g.moveTo(px - T * 0.07, py); g.lineTo(px + T * 0.07, py); g.lineTo(px, py + T * 0.15);
    g.closePath(); g.fill();
  }
}

// лампочка гирлянды-«маркизы» (театр, казино)
function drawBulb(g, x, y, T) {
  const rg = g.createRadialGradient(x, y, 0, x, y, T * 0.1);
  rg.addColorStop(0, 'rgba(255,230,140,0.8)'); rg.addColorStop(1, 'rgba(255,230,140,0)');
  g.fillStyle = rg;
  g.beginPath(); g.arc(x, y, T * 0.1, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff6d0';
  g.beginPath(); g.arc(x, y, T * 0.035, 0, Math.PI * 2); g.fill();
}

// дверь: каменный портал, арочное полотно из досок, окошко-веерок, ручка
function drawDoor(g, x, y, w, h, T, col, kind) {
  const pr = T * 0.08;
  // портал
  g.fillStyle = 'rgba(90,55,25,0.25)';
  archPath(g, x - pr + 2, y - pr + 2, w + pr * 2, h + pr); g.fill();
  const pg = g.createLinearGradient(x - pr, 0, x + w + pr, 0);
  pg.addColorStop(0, '#efe2c6'); pg.addColorStop(1, '#cdb994');
  g.fillStyle = pg;
  archPath(g, x - pr, y - pr, w + pr * 2, h + pr); g.fill();
  // замковый камень
  g.fillStyle = '#e8d9b8';
  g.beginPath();
  g.moveTo(x + w / 2 - T * 0.07, y - pr - 1); g.lineTo(x + w / 2 + T * 0.07, y - pr - 1);
  g.lineTo(x + w / 2 + T * 0.05, y + T * 0.06); g.lineTo(x + w / 2 - T * 0.05, y + T * 0.06);
  g.closePath(); g.fill();

  let c0, c1;
  if (kind === 'curtain') { c0 = '#c4334a'; c1 = '#7d1a2c'; }
  else if (kind === 'gold') { c0 = '#5a2a6e'; c1 = '#361543'; }
  else { const wood = mix('#8a5532', col, 0.3); c0 = shade(wood, 0.08); c1 = shade(wood, -0.12); }
  const dg = g.createLinearGradient(x, 0, x + w, 0);
  dg.addColorStop(0, c1); dg.addColorStop(0.35, c0); dg.addColorStop(1, c1);
  g.fillStyle = dg;
  archPath(g, x, y, w, h); g.fill();

  g.save();
  archPath(g, x, y, w, h); g.clip();
  if (kind === 'curtain') {
    // складки бархатного занавеса
    g.strokeStyle = 'rgba(60,5,15,0.35)'; g.lineWidth = 1.2;
    for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(x + w * i / 6, y); g.lineTo(x + w * i / 6 + (i - 3) * 0.6, y + h); g.stroke(); }
    g.fillStyle = '#f2c14e';
    g.fillRect(x, y + h * 0.12, w, 1.5);
  } else {
    // доски
    g.strokeStyle = 'rgba(40,20,10,0.3)'; g.lineWidth = 1;
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(x + w * i / 4, y); g.lineTo(x + w * i / 4, y + h); g.stroke(); }
    g.strokeStyle = 'rgba(255,230,190,0.15)';
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(x + w * i / 4 + 1, y); g.lineTo(x + w * i / 4 + 1, y + h); g.stroke(); }
    // окошко-веерок со светом
    const fg = g.createLinearGradient(0, y, 0, y + w / 2);
    fg.addColorStop(0, '#fff2c4'); fg.addColorStop(1, '#f2b452');
    g.fillStyle = fg;
    g.beginPath(); g.arc(x + w / 2, y + w / 2, w * 0.36, Math.PI, 0); g.closePath(); g.fill();
    g.strokeStyle = c1; g.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const a = Math.PI + (i / 4) * Math.PI;
      g.beginPath(); g.moveTo(x + w / 2, y + w / 2); g.lineTo(x + w / 2 + Math.cos(a) * w * 0.36, y + w / 2 + Math.sin(a) * w * 0.36); g.stroke();
    }
    // металлические петли
    g.fillStyle = 'rgba(40,25,15,0.65)';
    g.fillRect(x, y + h * 0.5, w * 0.3, 1.6);
    g.fillRect(x, y + h * 0.82, w * 0.3, 1.6);
  }
  // мягкий блик слева
  g.fillStyle = 'rgba(255,240,210,0.12)';
  g.fillRect(x, y, w * 0.28, h);
  g.restore();
  // ручка
  g.fillStyle = '#d9a440';
  g.beginPath(); g.arc(x + w * 0.78, y + h * 0.62, T * 0.045, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff0b8';
  g.beginPath(); g.arc(x + w * 0.78 - 0.8, y + h * 0.62 - 0.8, T * 0.016, 0, Math.PI * 2); g.fill();
}

// вывеска: кремовая доска на двух латунных кронштейнах, тёплая тень
function drawSign(g, cx, cy, text, T, col, deep) {
  const fs = Math.round(T * 0.3);
  g.font = `800 ${fs}px "Nunito","Rounded Mplus 1c",-apple-system,system-ui,sans-serif`;
  const tw = g.measureText(text).width;
  const w = tw + T * 0.56, h = T * 0.46, x = cx - w / 2, y = cy - h / 2;
  // подвесы к коньку крыши
  g.strokeStyle = '#6b4a2e'; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(x + T * 0.3, y + h); g.lineTo(x + T * 0.3, y + h + T * 0.18); g.stroke();
  g.beginPath(); g.moveTo(x + w - T * 0.3, y + h); g.lineTo(x + w - T * 0.3, y + h + T * 0.18); g.stroke();
  // тень
  blurredShadow(g, 1, T * 0.12, T * 0.05, T * 0.08, 'rgba(70,40,18,0.45)', () => rr(g, x, y, w, h, h * 0.42));
  // обод в цвет здания
  g.fillStyle = deep;
  rr(g, x - 1.5, y - 1.5, w + 3, h + 3, h * 0.45); g.fill();
  // кремовое поле
  const bg = g.createLinearGradient(0, y, 0, y + h);
  bg.addColorStop(0, '#fffaf0'); bg.addColorStop(1, '#f2e3c4');
  g.fillStyle = bg;
  rr(g, x, y, w, h, h * 0.42); g.fill();
  g.strokeStyle = rgba(col, 0.55); g.lineWidth = 1;
  rr(g, x + 2.5, y + 2.5, w - 5, h - 5, h * 0.32); g.stroke();
  // «гвоздики» по бокам
  g.fillStyle = col;
  for (const px of [x + T * 0.15, x + w - T * 0.15]) {
    g.beginPath(); g.arc(px, cy, T * 0.04, 0, Math.PI * 2); g.fill();
  }
  // текст
  g.fillStyle = '#4a2f1d';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, cx, cy + 0.5);
}

// парк: садовый павильон-беседка с решётками и вьюнками
function paintPavilion(g, w, h, loc, T, S) {
  const col = loc.color, dark = shade(col, -0.22), deep = shade(col, -0.36), light = shade(col, 0.16);
  const rand = rng(strHash(loc.id) + 7);
  const roofTop = -T * 0.1, eave = T * 1.05, ov = T * 0.16;
  blurredShadow(g, S, T * 0.28, T * 0.2, T * 0.2, 'rgba(60,50,20,0.38)', () => rr(g, 0, eave, w, h - eave + T * 0.05, T * 0.1));
  // деревянный настил
  const fl = g.createLinearGradient(0, h - T * 0.5, 0, h);
  fl.addColorStop(0, '#d8b07c'); fl.addColorStop(1, '#a87a48');
  g.fillStyle = fl;
  rr(g, -T * 0.04, h - T * 0.32, w + T * 0.08, T * 0.32, 3); g.fill();
  g.strokeStyle = 'rgba(90,55,25,0.3)'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(0, h - T * 0.16); g.lineTo(w, h - T * 0.16); g.stroke();
  // тенистая глубина беседки
  const inG = g.createLinearGradient(0, eave, 0, h - T * 0.32);
  inG.addColorStop(0, '#5f8f4c'); inG.addColorStop(0.5, '#8db86a'); inG.addColorStop(1, '#b4d08a');
  g.fillStyle = inG;
  g.fillRect(0, eave, w, h - T * 0.32 - eave);
  // дальняя стенка-шпалера из реек (видна сквозь беседку)
  g.strokeStyle = 'rgba(250,236,205,0.35)'; g.lineWidth = 1;
  for (let x = T * 0.15; x < w; x += T * 0.22) {
    g.beginPath(); g.moveTo(x, eave + T * 0.1); g.lineTo(x, h - T * 1.1); g.stroke();
  }
  for (let y = eave + T * 0.3; y < h - T * 1.1; y += T * 0.22) {
    g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
  }
  // тень от крыши внутрь
  const roofSh = g.createLinearGradient(0, eave, 0, eave + T * 0.6);
  roofSh.addColorStop(0, 'rgba(40,60,25,0.45)'); roofSh.addColorStop(1, 'rgba(40,60,25,0)');
  g.fillStyle = roofSh;
  g.fillRect(0, eave, w, T * 0.6);
  // скамейки внутри по бокам
  for (const bx of [w * 0.12, w * 0.62]) {
    g.fillStyle = 'rgba(70,45,20,0.25)';
    rr(g, bx + 2, h - T * 1.3 + 3, w * 0.26, T * 0.1, 2); g.fill();
    g.fillStyle = '#c98c52';
    rr(g, bx, h - T * 1.3, w * 0.26, T * 0.1, 2); g.fill();
    g.fillStyle = 'rgba(255,230,190,0.5)';
    g.fillRect(bx + 1, h - T * 1.3, w * 0.26 - 2, 1);
  }
  // светлые солнечные пятна внутри
  for (let i = 0; i < 6; i++) {
    g.fillStyle = 'rgba(230,240,160,0.18)';
    g.beginPath(); g.ellipse(rand() * w, eave + T * 0.6 + rand() * T * 1.6, T * 0.25, T * 0.1, 0, 0, Math.PI * 2); g.fill();
  }
  // решётчатые панели (перила) внизу
  const railTop = h - T * 1.05, railBot = h - T * 0.32;
  const dw = T * 0.9, dx = w / 2 - dw / 2;
  g.save();
  g.beginPath(); g.rect(0, railTop, dx, railBot - railTop); g.rect(dx + dw, railTop, w - dx - dw, railBot - railTop); g.clip();
  g.fillStyle = 'rgba(70,45,20,0.25)'; g.fillRect(0, railTop, w, railBot - railTop);
  g.strokeStyle = '#f3e3c2'; g.lineWidth = Math.max(1.2, T * 0.035);
  for (let k = -h; k < w + h; k += T * 0.2) {
    g.beginPath(); g.moveTo(k, railTop); g.lineTo(k + (railBot - railTop), railBot); g.stroke();
    g.beginPath(); g.moveTo(k, railBot); g.lineTo(k + (railBot - railTop), railTop); g.stroke();
  }
  g.restore();
  g.fillStyle = '#e8d3a8';
  rr(g, -T * 0.02, railTop - T * 0.07, dx + T * 0.02, T * 0.08, 2); g.fill();
  rr(g, dx + dw, railTop - T * 0.07, w - dx - dw + T * 0.02, T * 0.08, 2); g.fill();
  // столбы
  const posts = [0, dx, dx + dw, w];
  for (const px of posts) {
    const pw = T * 0.14, x = Math.min(Math.max(px - pw / 2, -pw * 0.2), w - pw * 0.8);
    const pg = g.createLinearGradient(x, 0, x + pw, 0);
    pg.addColorStop(0, '#f6e7c8'); pg.addColorStop(1, '#c7a675');
    g.fillStyle = 'rgba(70,45,20,0.2)'; g.fillRect(x + pw, eave, T * 0.05, h - T * 0.32 - eave);
    g.fillStyle = pg; g.fillRect(x, eave, pw, h - T * 0.32 - eave);
    // вьюнок с цветами по столбу
    for (let y = eave + T * 0.2; y < h - T * 0.4; y += T * 0.2) {
      const lx = x + pw / 2 + Math.sin(y * 0.3) * pw * 0.6;
      g.fillStyle = rand() > 0.5 ? '#5aa548' : '#3f8a3a';
      g.beginPath(); g.ellipse(lx, y, T * 0.06, T * 0.035, rand() * 3, 0, Math.PI * 2); g.fill();
      if (rand() > 0.6) flower(g, lx + 2, y - 2, T * 0.045, rand() > 0.5 ? '#ffb3cf' : '#ffffff', '#ffd25e');
    }
  }
  // арка входа из цветов
  g.strokeStyle = '#4f9a45'; g.lineWidth = T * 0.1;
  g.beginPath(); g.arc(w / 2, h - T * 1.05, dw / 2, Math.PI, 0); g.stroke();
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI + (i / 8) * Math.PI;
    flower(g, w / 2 + Math.cos(a) * dw / 2, h - T * 1.05 + Math.sin(a) * dw / 2, T * 0.06, ['#ff7aa6', '#ffffff', '#ffd25e'][i % 3], '#f08a3a');
  }
  // подвесные кашпо под карнизом
  for (const px of [dx / 2, w - dx / 2]) {
    g.strokeStyle = '#6b4a2e'; g.lineWidth = 0.9;
    g.beginPath(); g.moveTo(px, eave); g.lineTo(px, eave + T * 0.35); g.stroke();
    g.fillStyle = '#4f9a45';
    g.beginPath(); g.arc(px, eave + T * 0.42, T * 0.15, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#c56e3e';
    g.beginPath(); g.arc(px, eave + T * 0.46, T * 0.11, 0, Math.PI); g.fill();
    flower(g, px - T * 0.06, eave + T * 0.36, T * 0.05, '#ff7aa6', '#ffe08a');
    flower(g, px + T * 0.06, eave + T * 0.38, T * 0.05, '#ffffff', '#ffd25e');
  }
  // ступенька
  g.fillStyle = '#d6b583';
  rr(g, dx - T * 0.1, h - T * 0.06, dw + T * 0.2, T * 0.12, 2); g.fill();
  // крыша, медальон и вывеска — как у обычных зданий
  paintRoof(g, w, roofTop, eave, ov, T, col, light, dark, deep, {}, rand);
  const mx = w / 2, my = (roofTop + eave) / 2 + T * 0.02, mr = T * 0.38;
  softShadow(g, mx + T * 0.04, my + T * 0.1, mr * 1.15, mr * 0.75, 0.35);
  g.fillStyle = '#fffaf0';
  g.beginPath(); g.arc(mx, my, mr, 0, Math.PI * 2); g.fill();
  g.strokeStyle = deep; g.lineWidth = 2;
  g.beginPath(); g.arc(mx, my, mr - 1, 0, Math.PI * 2); g.stroke();
  g.font = `${Math.round(T * 0.5)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(loc.emoji, mx, my + T * 0.02);
  drawSign(g, w / 2, roofTop - T * 0.42, loc.name, T, col, deep);
}

// ============================================================
//  ХОТ-СПОТ входа: пульсирующее кольцо на земле + парящий маркер
// ============================================================
export function drawHotspot(ctx, sx, sy, T, pulse) {
  // кольцо на земле — расходится и тает
  const rx = T * (0.38 + 0.12 * pulse), ry = rx * 0.5;
  ctx.save();
  ctx.translate(sx, sy + T * 0.18);
  ctx.scale(1, ry / rx);
  const gg = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  gg.addColorStop(0, 'rgba(255,214,110,0.42)');
  gg.addColorStop(0.7, 'rgba(255,214,110,0.16)');
  gg.addColorStop(1, 'rgba(255,214,110,0)');
  ctx.fillStyle = gg;
  ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = `rgba(255,248,225,${0.9 - pulse * 0.5})`;
  ctx.lineWidth = 2 * (rx / ry) > 3 ? 1.6 : 2;
  ctx.beginPath(); ctx.arc(0, 0, rx * 0.86, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();

  // парящий маркер-капля с шевроном
  const bob = Math.sin(pulse * Math.PI) * T * 0.08;
  const mx = sx, my = sy - T * 0.42 - bob, r = T * 0.2;
  softShadow(ctx, sx, sy + T * 0.18, T * 0.16 - bob * 0.4, T * 0.06, 0.3);
  ctx.fillStyle = 'rgba(80,45,20,0.2)';
  ctx.beginPath(); ctx.arc(mx + 1, my + 2, r + 2, 0, Math.PI * 2); ctx.fill();
  // белая обводка + тёплый золотой градиент
  ctx.fillStyle = '#fffaf0';
  ctx.beginPath();
  ctx.arc(mx, my, r + 2.5, Math.PI * 0.8, Math.PI * 0.2);
  ctx.lineTo(mx, my + r * 1.75);
  ctx.closePath(); ctx.fill();
  const pg = ctx.createLinearGradient(0, my - r, 0, my + r * 1.4);
  pg.addColorStop(0, '#ffd56b'); pg.addColorStop(1, '#f08a2c');
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.arc(mx, my, r, Math.PI * 0.8, Math.PI * 0.2);
  ctx.lineTo(mx, my + r * 1.5);
  ctx.closePath(); ctx.fill();
  // шеврон «вниз» — войти
  ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = Math.max(1.6, T * 0.055); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(mx - r * 0.45, my - r * 0.15); ctx.lineTo(mx, my + r * 0.3); ctx.lineTo(mx + r * 0.45, my - r * 0.15);
  ctx.stroke();
  // блик
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.ellipse(mx - r * 0.4, my - r * 0.5, r * 0.22, r * 0.12, -0.6, 0, Math.PI * 2); ctx.fill();
}
