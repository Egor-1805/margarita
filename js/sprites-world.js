// Земля, дорожки, фонтан, здания
import { rr, fillRR, softShadow, rimLight, tileHash, shade } from './sprite-utils.js';

export function drawGround(ctx, cam, vw, vh, T) {
  const grad = ctx.createLinearGradient(0, 0, 0, vh);
  grad.addColorStop(0, '#6db84d');
  grad.addColorStop(1, '#82c460');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, vw, vh);
  const x0 = Math.floor(cam.x / T), y0 = Math.floor(cam.y / T);
  for (let ty = y0 - 1; ty < y0 + vh / T + 1; ty++) {
    for (let tx = x0 - 1; tx < x0 + vw / T + 1; tx++) {
      const px = tx * T - cam.x, py = ty * T - cam.y;
      if (((tx + ty) & 1) === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        ctx.fillRect(px, py, T, T);
      }
      // лёгкая вариация тона тайла — убирает однородность газона
      const shade = tileHash(tx, ty, 1);
      ctx.fillStyle = shade > 0.72 ? 'rgba(30,70,20,0.05)' : shade < 0.16 ? 'rgba(255,255,255,0.05)' : 'transparent';
      if (shade > 0.72 || shade < 0.16) ctx.fillRect(px, py, T, T);
      // травинки-пучки — 0-2 на тайл, позиция и наклон детерминированы
      const tuftN = tileHash(tx, ty, 2) > 0.55 ? (tileHash(tx, ty, 3) > 0.8 ? 2 : 1) : 0;
      for (let i = 0; i < tuftN; i++) {
        const fx = px + 6 + tileHash(tx, ty, 10 + i) * (T - 12);
        const fy = py + 8 + tileHash(tx, ty, 20 + i) * (T - 14);
        const lean = (tileHash(tx, ty, 30 + i) - 0.5) * 3;
        const bh = T * (0.1 + tileHash(tx, ty, 40 + i) * 0.06);
        ctx.strokeStyle = 'rgba(40,95,35,0.35)'; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
        for (const dx of [-2, 0, 2]) {
          ctx.beginPath(); ctx.moveTo(fx + dx, fy); ctx.lineTo(fx + dx + lean, fy - bh); ctx.stroke();
        }
      }
      // редкие полевые цветочки
      if (tileHash(tx, ty, 5) > 0.93) {
        const fx = px + 6 + tileHash(tx, ty, 6) * (T - 12);
        const fy = py + 6 + tileHash(tx, ty, 7) * (T - 12);
        const hue = tileHash(tx, ty, 8) > 0.5 ? '#fff6b8' : '#ffd6ec';
        ctx.fillStyle = hue;
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2;
          ctx.beginPath(); ctx.ellipse(fx + Math.cos(a) * 2.2, fy + Math.sin(a) * 2.2, 1.6, 1.1, a, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#f4c430';
        ctx.beginPath(); ctx.arc(fx, fy, 1.3, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

// дорожки
export function drawPaths(ctx, cam, T, paths) {
  for (const p of paths) {
    const px = p.x * T - cam.x, py = p.y * T - cam.y;
    ctx.fillStyle = '#d4c4a0';
    ctx.fillRect(px, py, p.w * T, p.h * T);
    ctx.fillStyle = '#c2ad88';
    ctx.fillRect(px, py, p.w * T, 1.5);
    ctx.fillRect(px, py + p.h * T - 1.5, p.w * T, 1.5);
    // плиточный узор
    ctx.strokeStyle = 'rgba(180,160,120,0.3)';
    ctx.lineWidth = 0.5;
    const ts = T * 0.6;
    for (let i = 0; i < p.w * T; i += ts) {
      ctx.beginPath(); ctx.moveTo(px + i, py); ctx.lineTo(px + i, py + p.h * T); ctx.stroke();
    }
  }
}

// фонтан
export function drawFountain(ctx, sx, sy, T) {
  softShadow(ctx, sx + 3, sy + 5, T * 1.1, T * 0.6, 0.24);
  // внешний бортик — камень с градиентом и объёмом
  const rimG = ctx.createRadialGradient(sx - T * 0.3, sy - T * 0.3, T * 0.2, sx, sy, T * 1.1);
  rimG.addColorStop(0, '#b6c4d2'); rimG.addColorStop(0.7, '#8a9db0'); rimG.addColorStop(1, '#6f8296');
  ctx.fillStyle = rimG;
  ctx.beginPath(); ctx.ellipse(sx, sy, T * 1.05, T * 0.62, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(sx, sy - T * 0.02, T * 1.03, T * 0.6, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  // внутренний бортик (глубина чаши)
  ctx.fillStyle = shade('#8a9db0', -0.22);
  ctx.beginPath(); ctx.ellipse(sx, sy + T * 0.03, T * 0.86, T * 0.5, 0, 0, Math.PI * 2); ctx.fill();
  // вода с многоступенчатым градиентом
  const wg = ctx.createRadialGradient(sx - T * 0.2, sy - T * 0.1, 0, sx, sy, T * 0.85);
  wg.addColorStop(0, '#d4f4ff'); wg.addColorStop(0.45, '#a8e4f6'); wg.addColorStop(1, '#5fa8c8');
  ctx.fillStyle = wg;
  ctx.beginPath(); ctx.ellipse(sx, sy, T * 0.82, T * 0.48, 0, 0, Math.PI * 2); ctx.fill();
  // рябь — тонкие концентрические кольца
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1;
  for (const rr2 of [0.35, 0.58]) {
    ctx.beginPath(); ctx.ellipse(sx, sy, T * 0.82 * rr2, T * 0.48 * rr2, 0, 0, Math.PI * 2); ctx.stroke();
  }
  // блик на воде
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.beginPath(); ctx.ellipse(sx - T * 0.28, sy - T * 0.15, T * 0.22, T * 0.1, -0.3, 0, Math.PI * 2); ctx.fill();
  // центральный столб с бликом
  const pg = ctx.createLinearGradient(sx - T * 0.1, 0, sx + T * 0.1, 0);
  pg.addColorStop(0, '#7c8b98'); pg.addColorStop(0.5, '#b8c6d2'); pg.addColorStop(1, '#7c8b98');
  ctx.fillStyle = pg;
  ctx.beginPath(); ctx.ellipse(sx, sy, T * 0.1, T * 0.06, 0, 0, Math.PI * 2); ctx.fill();
  // струи воды
  ctx.strokeStyle = 'rgba(210,245,255,0.85)'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + Math.cos(a) * T * 0.32, sy + Math.sin(a) * T * 0.18 - T * 0.2, sx + Math.cos(a) * T * 0.46, sy + Math.sin(a) * T * 0.26);
    ctx.stroke();
  }
  // мелкие искрящиеся капли-блики
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    ctx.beginPath(); ctx.arc(sx + Math.cos(a) * T * 0.4, sy + Math.sin(a) * T * 0.22 - T * 0.15, T * 0.02, 0, Math.PI * 2); ctx.fill();
  }
}

// ---------- здание ----------
export function drawBuilding(ctx, sx, sy, w, h, loc, T, glow) {
  const dark = shade(loc.color, -0.28);
  const light = shade(loc.color, 0.18);

  // мягкая тень под зданием
  softShadow(ctx, sx + w / 2, sy + h + 4, w / 1.7, 9, 0.2);

  // стены — тёплый акварельный пергамент вместо холодного бело-серого
  const wallG = ctx.createLinearGradient(sx, 0, sx + w, 0);
  wallG.addColorStop(0, '#f0e2c8');
  wallG.addColorStop(0.45, '#fbf1dc');
  wallG.addColorStop(1, '#ecdcbc');
  ctx.fillStyle = wallG;
  rr(ctx, sx, sy + T * 0.65, w, h - T * 0.65, [0, 0, 7, 7]); ctx.fill();

  // горизонтальная обшивка стен — тонкие линии для фактуры
  ctx.save();
  rr(ctx, sx, sy + T * 0.65, w, h - T * 0.65, [0, 0, 4, 4]); ctx.clip();
  ctx.strokeStyle = 'rgba(0,0,0,0.04)'; ctx.lineWidth = 1;
  for (let ly = sy + T * 0.65 + 8; ly < sy + h; ly += 8) {
    ctx.beginPath(); ctx.moveTo(sx, ly); ctx.lineTo(sx + w, ly); ctx.stroke();
  }
  // мягкая тень (AO) в стыке стены с крышей
  const wallAO = ctx.createLinearGradient(0, sy + T * 0.65, 0, sy + T * 0.65 + 10);
  wallAO.addColorStop(0, 'rgba(60,40,20,0.14)'); wallAO.addColorStop(1, 'rgba(60,40,20,0)');
  ctx.fillStyle = wallAO;
  ctx.fillRect(sx, sy + T * 0.65, w, 10);
  ctx.restore();

  // нижний плинтус
  ctx.fillStyle = shade('#f0e2c8', -0.1);
  rr(ctx, sx, sy + h - 9, w, 9, [0, 0, 4, 4]); ctx.fill();

  // крыша с градиентом
  const roofG = ctx.createLinearGradient(sx, sy, sx, sy + T * 0.8);
  roofG.addColorStop(0, light); roofG.addColorStop(1, loc.color);
  ctx.fillStyle = roofG;
  rr(ctx, sx - 4, sy, w + 8, T * 0.82, [5, 5, 0, 0]); ctx.fill();
  // черепица — диагональная штриховка поверх крыши
  ctx.save();
  rr(ctx, sx - 4, sy, w + 8, T * 0.82, [5, 5, 0, 0]); ctx.clip();
  ctx.strokeStyle = 'rgba(0,0,0,0.08)'; ctx.lineWidth = 1;
  for (let lx = sx - w; lx < sx + w + 8; lx += 7) {
    ctx.beginPath(); ctx.moveTo(lx, sy); ctx.lineTo(lx + T * 0.5, sy + T * 0.82); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.beginPath(); ctx.moveTo(sx - 4, sy + 2); ctx.lineTo(sx + w + 4, sy + 2); ctx.stroke();
  ctx.restore();
  // карниз под крышей
  ctx.fillStyle = dark;
  ctx.fillRect(sx - 4, sy + T * 0.7, w + 8, 5);

  // окна + цветочные ящики под ними
  drawWindow(ctx, sx + w * 0.13, sy + T * 1.0, T * 0.52, T * 0.54);
  drawWindow(ctx, sx + w * 0.6,  sy + T * 1.0, T * 0.52, T * 0.54);
  drawFlowerBox(ctx, sx + w * 0.13 - 2, sy + T * 1.0 + T * 0.54 + 2, T * 0.56);
  drawFlowerBox(ctx, sx + w * 0.6 - 2,  sy + T * 1.0 + T * 0.54 + 2, T * 0.56);

  // ступенька
  const dw = T * 0.74, dx = sx + w / 2 - dw / 2;
  ctx.fillStyle = shade('#f0e2c8', -0.18);
  rr(ctx, dx - 5, sy + h - 5, dw + 10, 5, 2); ctx.fill();

  // тент-маркиза над дверью
  const awnY = sy + h - T * 1.12;
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(dx - 6, awnY + 10); ctx.lineTo(dx + dw + 6, awnY + 10);
  ctx.lineTo(dx + dw + 2, awnY); ctx.lineTo(dx - 2, awnY);
  ctx.closePath(); ctx.fill();
  const stripes = 5, stripeW = (dw + 8) / stripes;
  for (let i = 0; i < stripes; i += 2) {
    ctx.fillStyle = shade(loc.color, 0.1);
    ctx.beginPath();
    const x0 = dx - 4 + i * stripeW, x1 = dx - 4 + (i + 1) * stripeW;
    ctx.moveTo(x0, awnY + 10); ctx.lineTo(x1, awnY + 10);
    ctx.lineTo(x1 - 3, awnY); ctx.lineTo(x0 - 3, awnY);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = dark;
  for (let i = 0; i < stripes + 1; i++) {
    const x = dx - 5 + i * stripeW;
    ctx.beginPath(); ctx.moveTo(x, awnY + 10); ctx.lineTo(x + 2, awnY + 15); ctx.lineTo(x - 2, awnY + 15); ctx.closePath(); ctx.fill();
  }

  // дверь с деревянным градиентом и филёнками
  const doorG = ctx.createLinearGradient(dx, 0, dx + dw, 0);
  doorG.addColorStop(0, shade(dark, -0.08)); doorG.addColorStop(0.5, shade(dark, 0.1)); doorG.addColorStop(1, shade(dark, -0.08));
  ctx.fillStyle = doorG;
  rr(ctx, dx, sy + h - T * 0.98, dw, T * 0.98, [3, 3, 0, 0]); ctx.fill();
  // филёнки (панели)
  ctx.strokeStyle = shade(dark, -0.2); ctx.lineWidth = 1.4;
  rr(ctx, dx + dw * 0.15, sy + h - T * 0.86, dw * 0.7, T * 0.34, 2); ctx.stroke();
  rr(ctx, dx + dw * 0.15, sy + h - T * 0.44, dw * 0.7, T * 0.34, 2); ctx.stroke();
  // блик на двери
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(dx + 3, sy + h - T * 0.95, dw / 2.2 - 2, T * 0.4);
  // ручка с бликом
  ctx.fillStyle = '#c9932e';
  ctx.beginPath(); ctx.arc(dx + dw - 8, sy + h - T * 0.48, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe9b0';
  ctx.beginPath(); ctx.arc(dx + dw - 8.8, sy + h - T * 0.48 - 0.6, 1.1, 0, Math.PI * 2); ctx.fill();

  // эмодзи
  ctx.font = `${Math.round(T * 0.7)}px serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(loc.emoji, sx + w / 2, sy + T * 0.37);

  // подпись
  ctx.font = `bold ${Math.round(T * 0.32)}px -apple-system,system-ui,sans-serif`;
  const lw = ctx.measureText(loc.name).width + 12;
  fillRR(ctx, sx + w / 2 - lw / 2, sy - T * 0.62, lw, T * 0.48, 4, 'rgba(30,28,24,0.84)');
  ctx.fillStyle = '#fff';
  ctx.fillText(loc.name, sx + w / 2, sy - T * 0.37);
}

function drawWindow(ctx, x, y, w, h) {
  // внешняя рамка с объёмом
  const frameG = ctx.createLinearGradient(x, y, x + w, y + h);
  frameG.addColorStop(0, shade('#7aa0b8', 0.15)); frameG.addColorStop(1, shade('#7aa0b8', -0.15));
  ctx.fillStyle = frameG;
  rr(ctx, x - 1.5, y - 1.5, w + 3, h + 3, 3); ctx.fill();
  // стекло — небо + мягкое отражение
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#dff3fa'); g.addColorStop(0.55, '#b8e2f0'); g.addColorStop(1, '#8fc8e0');
  ctx.fillStyle = g;
  rr(ctx, x, y, w, h, 2); ctx.fill();
  // перекладина
  ctx.strokeStyle = '#7aa0b8'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y + h / 2); ctx.lineTo(x + w, y + h / 2); ctx.stroke();
  // диагональный блик-отражение
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath();
  ctx.moveTo(x + 2, y + h * 0.1); ctx.lineTo(x + w * 0.42, y + 2); ctx.lineTo(x + w * 0.2, y + h * 0.55); ctx.lineTo(x + 2, y + h * 0.4);
  ctx.closePath(); ctx.fill();
}

// цветочный ящик под окном — премиальная деталь фасада
function drawFlowerBox(ctx, x, y, w) {
  const h = w * 0.24;
  const boxG = ctx.createLinearGradient(x, y, x, y + h);
  boxG.addColorStop(0, '#a9743f'); boxG.addColorStop(1, '#8a5a2e');
  ctx.fillStyle = boxG;
  rr(ctx, x, y, w, h, 1.5); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.15)'; ctx.lineWidth = 0.7;
  for (let i = 1; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x + (w / 3) * i, y); ctx.lineTo(x + (w / 3) * i, y + h); ctx.stroke(); }
  // цветы
  const colors = ['#ff6b9d', '#ffd166', '#ff9a6b'];
  for (let i = 0; i < 5; i++) {
    const fx = x + w * (0.12 + i * 0.19), fy = y - h * 0.32;
    ctx.fillStyle = '#5fa85f';
    ctx.beginPath(); ctx.ellipse(fx, fy + 2, 1.4, 2.4, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = colors[i % colors.length];
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      ctx.beginPath(); ctx.ellipse(fx + Math.cos(a) * 1.6, fy + Math.sin(a) * 1.6, 1.3, 0.8, a, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#ffe9a0';
    ctx.beginPath(); ctx.arc(fx, fy, 0.9, 0, Math.PI * 2); ctx.fill();
  }
}

// светящийся хот-спот у двери
export function drawHotspot(ctx, sx, sy, T, pulse) {
  const r = T * (0.5 + 0.12 * pulse);
  const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, r);
  g.addColorStop(0, 'rgba(255,225,120,0.85)');
  g.addColorStop(1, 'rgba(255,225,120,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = `${Math.round(T * 0.5)}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('❗', sx, sy - T * 0.05);
}

// ---------- транспорт (рисуется ДО персонажа) ----------
