// Деревья, кусты, сундуки, скамейки, фонари, памятники, табличка
import { rr, fillRR, softShadow, rimLight, tileHash, shade } from './sprite-utils.js';

export function drawTree(ctx, sx, sy, T) {
  softShadow(ctx, sx + T * 0.1, sy + T * 0.43, T * 0.42, T * 0.14, 0.18);
  // ствол с объёмным градиентом коры
  const trunkG = ctx.createLinearGradient(sx - T * 0.07, 0, sx + T * 0.07, 0);
  trunkG.addColorStop(0, shade('#7a5a30', -0.15)); trunkG.addColorStop(0.5, shade('#7a5a30', 0.1)); trunkG.addColorStop(1, shade('#7a5a30', -0.15));
  ctx.fillStyle = trunkG;
  rr(ctx, sx - T * 0.065, sy + T * 0.06, T * 0.13, T * 0.38, 3); ctx.fill();
  // тёмный слой кроны (тень внутри)
  ctx.fillStyle = '#2f6538';
  ctx.beginPath(); ctx.arc(sx, sy - T * 0.08, T * 0.46, 0, Math.PI * 2); ctx.fill();
  // основная крона
  ctx.fillStyle = '#3f8848';
  ctx.beginPath(); ctx.arc(sx, sy - T * 0.12, T * 0.42, 0, Math.PI * 2); ctx.fill();
  // боковые кустики
  ctx.fillStyle = '#4e9e58';
  ctx.beginPath(); ctx.arc(sx - T * 0.2, sy - T * 0.26, T * 0.28, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(sx + T * 0.18, sy - T * 0.24, T * 0.26, 0, Math.PI * 2); ctx.fill();
  // верхний светлый слой
  ctx.fillStyle = '#60b268';
  ctx.beginPath(); ctx.arc(sx, sy - T * 0.32, T * 0.22, 0, Math.PI * 2); ctx.fill();
  // блик
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath(); ctx.arc(sx - T * 0.12, sy - T * 0.3, T * 0.13, 0, Math.PI * 2); ctx.fill();
  // отдельные листья-мазки для объёма кроны
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (let i = 0; i < 6; i++) {
    const a = tileHash((sx | 0), (sy | 0), i) * Math.PI * 2;
    const r = T * (0.16 + tileHash((sx | 0), (sy | 0), i + 30) * 0.2);
    ctx.beginPath();
    ctx.ellipse(sx + Math.cos(a) * r, sy - T * 0.12 + Math.sin(a) * r * 0.7, T * 0.05, T * 0.03, a, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------- сундук ----------
export function drawChest(ctx, sx, sy, T, open, pulse) {
  const w = T * 0.7, h = T * 0.52;
  if (!open) {
    const r = T * (0.55 + 0.12 * pulse);
    const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, r);
    g.addColorStop(0, 'rgba(255,225,120,0.75)'); g.addColorStop(1, 'rgba(255,225,120,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
  }
  softShadow(ctx, sx, sy + h * 0.58, w * 0.62, 4.5, 0.22);

  const bodyC = open ? '#8a7d6a' : '#9a6b3a';
  const lidC  = open ? '#a99a86' : '#c08a50';
  // корпус — деревянный градиент с волокнами
  const bodyG = ctx.createLinearGradient(sx - w / 2, 0, sx + w / 2, 0);
  bodyG.addColorStop(0, shade(bodyC, -0.16)); bodyG.addColorStop(0.5, shade(bodyC, 0.08)); bodyG.addColorStop(1, shade(bodyC, -0.16));
  ctx.fillStyle = bodyG;
  rr(ctx, sx - w / 2, sy - h * 0.1, w, h * 0.6, [0, 0, 4, 4]); ctx.fill();
  ctx.save();
  rr(ctx, sx - w / 2, sy - h * 0.1, w, h * 0.6, [0, 0, 4, 4]); ctx.clip();
  ctx.strokeStyle = 'rgba(0,0,0,0.1)'; ctx.lineWidth = 0.8;
  for (let ly = sy - h * 0.06; ly < sy + h * 0.5; ly += 4) { ctx.beginPath(); ctx.moveTo(sx - w / 2, ly); ctx.lineTo(sx + w / 2, ly); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = shade(bodyC, -0.28); ctx.lineWidth = 1.5;
  ctx.strokeRect(sx - w / 2 + 3, sy - h * 0.1 + 3, w - 6, h * 0.6 - 4);
  // металлические уголки корпуса
  ctx.fillStyle = shade('#f4c430', -0.1);
  for (const cx2 of [sx - w / 2 + 2, sx + w / 2 - 6]) { rr(ctx, cx2, sy - h * 0.06, 4, 6, 1); ctx.fill(); }

  // крышка — объёмный градиент
  const lg = ctx.createLinearGradient(sx - w / 2, sy - h * 0.5, sx + w / 2, sy - h * 0.1);
  lg.addColorStop(0, shade(lidC, 0.2)); lg.addColorStop(0.5, shade(lidC, 0.02)); lg.addColorStop(1, shade(lidC, -0.14));
  ctx.fillStyle = lg;
  rr(ctx, sx - w / 2, sy - h * 0.5, w, h * 0.45, [4, 4, 0, 0]); ctx.fill();
  rimLight(ctx, () => rr(ctx, sx - w / 2, sy - h * 0.5, w, h * 0.45, [4, 4, 0, 0]), 0.3);

  // латунная окантовка с бликом
  const bandG = ctx.createLinearGradient(0, sy - h * 0.14, 0, sy - h * 0.1);
  bandG.addColorStop(0, '#ffe089'); bandG.addColorStop(1, '#c9932e');
  ctx.fillStyle = bandG;
  ctx.fillRect(sx - w / 2, sy - h * 0.12, w, 3);
  rr(ctx, sx - w / 2, sy - h * 0.5, w, 3, 2); ctx.fill();

  if (!open) {
    const lockG = ctx.createLinearGradient(sx - 4.5, sy - h * 0.45, sx + 4.5, sy - h * 0.35);
    lockG.addColorStop(0, '#ffe089'); lockG.addColorStop(1, '#c9932e');
    ctx.fillStyle = lockG;
    rr(ctx, sx - 4.5, sy - h * 0.45, 9, 10, 2); ctx.fill();
    ctx.fillStyle = shade('#f4c430', -0.3);
    ctx.beginPath(); ctx.arc(sx, sy - h * 0.18, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.arc(sx - 1, sy - h * 0.4, 1, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawBush(ctx, sx, sy, T) {
  softShadow(ctx, sx + T * 0.06, sy + T * 0.33, T * 0.36, T * 0.1, 0.15);
  ctx.fillStyle = '#469450';
  ctx.beginPath(); ctx.arc(sx, sy, T * 0.32, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#58ad62';
  ctx.beginPath(); ctx.arc(sx - T * 0.14, sy - T * 0.1, T * 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(sx + T * 0.13, sy - T * 0.08, T * 0.18, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath(); ctx.arc(sx - T * 0.1, sy - T * 0.12, T * 0.1, 0, Math.PI * 2); ctx.fill();
  // мелкие тёмные проколы — имитация листвы
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let i = 0; i < 4; i++) {
    const a = tileHash((sx | 0), (sy | 0), i + 50) * Math.PI * 2;
    const r = T * 0.16 * tileHash((sx | 0), (sy | 0), i + 60);
    ctx.beginPath(); ctx.arc(sx + Math.cos(a) * r, sy + Math.sin(a) * r, T * 0.03, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawBench(ctx, sx, sy, T) {
  const u = T / 26;
  softShadow(ctx, sx, sy + 4 * u, 5.5 * u, 1.4 * u, 0.16);
  ctx.fillStyle = shade('#7a5a30', -0.1);
  ctx.fillRect(sx - 4.5 * u, sy, 1.2 * u, 3.5 * u);
  ctx.fillRect(sx + 3.3 * u, sy, 1.2 * u, 3.5 * u);
  const seatG = ctx.createLinearGradient(0, sy - 2.5 * u, 0, sy - 0.5 * u);
  seatG.addColorStop(0, shade('#c4944a', 0.15)); seatG.addColorStop(1, shade('#c4944a', -0.1));
  ctx.fillStyle = seatG;
  rr(ctx, sx - 5 * u, sy - 2.5 * u, 10 * u, 2 * u, 1); ctx.fill();
  const backG = ctx.createLinearGradient(0, sy - 6 * u, 0, sy - 4.5 * u);
  backG.addColorStop(0, shade('#b58438', 0.15)); backG.addColorStop(1, shade('#b58438', -0.1));
  ctx.fillStyle = backG;
  rr(ctx, sx - 5 * u, sy - 6 * u, 10 * u, 1.5 * u, 1); ctx.fill();
  ctx.fillStyle = shade('#7a5a30', -0.1);
  ctx.fillRect(sx - 3.5 * u, sy - 6 * u, 1 * u, 3.5 * u);
  ctx.fillRect(sx + 2.5 * u, sy - 6 * u, 1 * u, 3.5 * u);
}

export function drawLamp(ctx, sx, sy, T) {
  const u = T / 26;
  softShadow(ctx, sx + 1.5 * u, sy + 4.2 * u, 3 * u, 1.2 * u, 0.14);
  const poleG = ctx.createLinearGradient(sx - 1.2 * u, 0, sx + 1.2 * u, 0);
  poleG.addColorStop(0, '#3a3a3a'); poleG.addColorStop(0.5, '#6a6a6a'); poleG.addColorStop(1, '#3a3a3a');
  ctx.fillStyle = poleG;
  ctx.fillRect(sx - 1.2 * u, sy - 8 * u, 1.8 * u, 12 * u);
  ctx.fillStyle = shade('#555', -0.15);
  rr(ctx, sx - 2.5 * u, sy + 3.5 * u, 5 * u, 2 * u, 1); ctx.fill();
  ctx.strokeStyle = '#666'; ctx.lineWidth = 1.2 * u;
  ctx.beginPath(); ctx.moveTo(sx, sy - 8 * u); ctx.lineTo(sx + 4 * u, sy - 8 * u); ctx.stroke();
  const bulbG = ctx.createRadialGradient(sx + 3.3 * u, sy - 7.9 * u, 0, sx + 4 * u, sy - 7.5 * u, 2.4 * u);
  bulbG.addColorStop(0, '#fff6d8'); bulbG.addColorStop(1, '#ffc94a');
  ctx.fillStyle = bulbG;
  ctx.beginPath(); ctx.ellipse(sx + 4 * u, sy - 7.5 * u, 2 * u, 1.5 * u, 0, 0, Math.PI * 2); ctx.fill();
  const gl = ctx.createRadialGradient(sx + 4 * u, sy - 7.5 * u, 0, sx + 4 * u, sy - 7.5 * u, 6 * u);
  gl.addColorStop(0, 'rgba(255,220,100,0.4)'); gl.addColorStop(1, 'rgba(255,220,100,0)');
  ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(sx + 4 * u, sy - 7.5 * u, 6 * u, 0, Math.PI * 2); ctx.fill();
}

export function drawMonument(ctx, sx, sy, T, type, pulse) {
  const u = T / 26;
  softShadow(ctx, sx, sy + 6 * u, 6.5 * u, 2 * u, 0.17);

  if (type === 'statue') {
    ctx.fillStyle = '#b8a89a';
    rr(ctx, sx - 4 * u, sy, 8 * u, 6 * u, 1); ctx.fill();
    ctx.fillStyle = '#a09080';
    ctx.beginPath(); ctx.arc(sx, sy - 5 * u, 3.5 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(sx - 2.5 * u, sy - 5 * u, 5 * u, 7 * u);
    ctx.fillRect(sx - 1 * u, sy - 9 * u, 2 * u, 5 * u);
    ctx.strokeStyle = `rgba(255,220,120,${0.3 + 0.15 * pulse})`; ctx.lineWidth = 1.5 * u;
    ctx.beginPath(); ctx.arc(sx, sy - 3 * u, 5.5 * u, 0, Math.PI * 2); ctx.stroke();
  } else if (type === 'arch') {
    ctx.fillStyle = '#d4c4b0';
    rr(ctx, sx - 8 * u, sy - 10 * u, 3 * u, 16 * u, 1); ctx.fill();
    rr(ctx, sx + 5 * u, sy - 10 * u, 3 * u, 16 * u, 1); ctx.fill();
    ctx.beginPath(); ctx.arc(sx - 1 * u, sy - 8 * u, 7 * u, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#c4b4a0';
    ctx.fillRect(sx - 8 * u, sy - 0.5 * u, 16 * u, 1.5 * u);
  } else if (type === 'obelisk') {
    ctx.fillStyle = '#8a9aa0';
    rr(ctx, sx - 3.5 * u, sy + 1 * u, 7 * u, 5 * u, 1); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(sx - 3 * u, sy + 1 * u); ctx.lineTo(sx + 3 * u, sy + 1 * u);
    ctx.lineTo(sx + 1.5 * u, sy - 11 * u); ctx.lineTo(sx - 1.5 * u, sy - 11 * u);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f4c430';
    ctx.beginPath();
    ctx.moveTo(sx - 1.5 * u, sy - 11 * u); ctx.lineTo(sx + 1.5 * u, sy - 11 * u);
    ctx.lineTo(sx, sy - 14.5 * u); ctx.closePath(); ctx.fill();
  } else if (type === 'fountain_small') {
    ctx.fillStyle = '#8a9db0';
    ctx.beginPath(); ctx.ellipse(sx, sy + 2 * u, 5.5 * u, 3 * u, 0, 0, Math.PI * 2); ctx.fill();
    const wg = ctx.createRadialGradient(sx, sy + 2 * u, 0, sx, sy + 2 * u, 4.5 * u);
    wg.addColorStop(0, '#c8f0ff'); wg.addColorStop(1, '#72c0dc');
    ctx.fillStyle = wg;
    ctx.beginPath(); ctx.ellipse(sx, sy + 2 * u, 4.5 * u, 2.5 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(180,230,250,0.7)'; ctx.lineWidth = 1.2 * u;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(sx, sy + 1 * u);
      ctx.quadraticCurveTo(sx + Math.cos(a) * 3 * u, sy + 1 * u + Math.sin(a) * 1.5 * u - 3 * u,
        sx + Math.cos(a) * 4 * u, sy + 2 * u + Math.sin(a) * 2 * u); ctx.stroke();
    }
  }

  // floating emoji above monument
  ctx.font = `${Math.round(T * 0.36)}px serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const ey = sy - 16 * u - (1 + Math.sin(pulse * Math.PI * 2)) * 1.2 * u;
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.beginPath(); ctx.arc(sx, ey, T * 0.22, 0, Math.PI * 2); ctx.fill();
  ctx.fillText('❓', sx, ey);
}

// ---------- утилита затемнения цвета ----------
export function drawDailySign(ctx, sx, sy, T, pulse, done) {
  const u = T / 26;
  softShadow(ctx, sx, sy + 10 * u, 9.5 * u, 3.8 * u, 0.2);
  // столбики
  ctx.fillStyle = '#6b4a2b';
  rr(ctx, sx - 8 * u, sy - 6 * u, 2.6 * u, 16 * u, 1); ctx.fill();
  rr(ctx, sx + 5.4 * u, sy - 6 * u, 2.6 * u, 16 * u, 1); ctx.fill();
  // доска
  const g = ctx.createLinearGradient(sx, sy - 10 * u, sx, sy + 1 * u);
  g.addColorStop(0, '#a9743f'); g.addColorStop(1, '#8a5a2e');
  ctx.fillStyle = g;
  rr(ctx, sx - 11 * u, sy - 10 * u, 22 * u, 10.5 * u, 2.5); ctx.fill();
  ctx.strokeStyle = '#5d3d20'; ctx.lineWidth = Math.max(1, u * 0.8);
  rr(ctx, sx - 11 * u, sy - 10 * u, 22 * u, 10.5 * u, 2.5); ctx.stroke();
  // прожилки дерева
  ctx.strokeStyle = 'rgba(93,61,32,0.35)'; ctx.lineWidth = Math.max(1, u * 0.5);
  ctx.beginPath(); ctx.moveTo(sx - 9 * u, sy - 7.4 * u); ctx.lineTo(sx + 9 * u, sy - 7.4 * u); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(sx - 9 * u, sy - 2.6 * u); ctx.lineTo(sx + 9 * u, sy - 2.6 * u); ctx.stroke();
  // гвоздики
  ctx.fillStyle = '#4a3018';
  for (const dx of [-9.5, 9.5]) { ctx.beginPath(); ctx.arc(sx + dx * u, sy - 8.6 * u, 0.7 * u, 0, Math.PI * 2); ctx.fill(); }
  // надпись
  ctx.save();
  const fs = Math.max(8, T * 0.24);
  ctx.font = `bold ${fs}px sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fdf3e3';
  ctx.fillText('Ежедневно', sx, sy - 4.7 * u);
  ctx.restore();
  // маркер: галочка если пройдено, пульсирующий ❗ если нет
  ctx.save();
  ctx.font = `${Math.max(10, T * 0.3)}px sans-serif`;
  ctx.textAlign = 'center';
  if (done) ctx.fillText('✅', sx, sy - 12 * u);
  else { ctx.globalAlpha = 0.6 + pulse * 0.4; ctx.fillText('❗', sx, sy - 12 * u - pulse * 2 * u); }
  ctx.restore();
}
