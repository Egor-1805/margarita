// Персонаж, NPC, Полина, транспорт, причёски, шляпы
import { rr, fillRR, softShadow, rimLight, tileHash, shade } from './sprite-utils.js';

function drawVehicle(ctx, sx, sy, T, vehicle, phase) {
  if (!vehicle || vehicle === 'none') return;
  const u = T / 26;
  const spin = phase * 4;
  ctx.save();

  if (vehicle === 'skateboard') {
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 12.5 * u, 8 * u, 2 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c8903a';
    rr(ctx, sx - 8 * u, sy + 9 * u, 16 * u, 3 * u, 2); ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    rr(ctx, sx - 7.5 * u, sy + 9 * u, 15 * u, 1.2 * u, 1); ctx.fill();
    for (const wx of [-5.5, 5.5]) {
      ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(sx + wx * u, sy + 12.5 * u, 1.8 * u, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#aaa'; ctx.beginPath(); ctx.arc(sx + wx * u, sy + 12.5 * u, 0.7 * u, 0, Math.PI * 2); ctx.fill();
    }
  } else if (vehicle === 'bike') {
    const wr = 5.5 * u;
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 14 * u, 11 * u, 2.5 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#222'; ctx.lineWidth = 1.6 * u;
    ctx.beginPath(); ctx.arc(sx - 8 * u, sy + 8 * u, wr, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(sx + 8 * u, sy + 8 * u, wr, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 0.7 * u;
    for (const cx2 of [-8, 8]) {
      for (let s = 0; s < 4; s++) {
        const a = spin + s * Math.PI / 2;
        ctx.beginPath(); ctx.moveTo(sx + cx2 * u, sy + 8 * u);
        ctx.lineTo(sx + cx2 * u + Math.cos(a) * wr * 0.85, sy + 8 * u + Math.sin(a) * wr * 0.85); ctx.stroke();
      }
    }
    ctx.strokeStyle = '#e63946'; ctx.lineWidth = 1.6 * u; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx - 8 * u, sy + 8 * u); ctx.lineTo(sx - 1 * u, sy + 2 * u); ctx.lineTo(sx + 8 * u, sy + 8 * u); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx - 1 * u, sy + 2 * u); ctx.lineTo(sx + 5 * u, sy + 3 * u); ctx.stroke();
    ctx.strokeStyle = '#555'; ctx.lineWidth = 1.2 * u;
    ctx.beginPath(); ctx.moveTo(sx + 5 * u, sy + 1 * u); ctx.lineTo(sx + 8 * u, sy + 3 * u); ctx.stroke();
    ctx.fillStyle = '#222'; rr(ctx, sx - 3 * u, sy + 1 * u, 5 * u, 1.5 * u, 1); ctx.fill();
  } else if (vehicle === 'scooter') {
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 14 * u, 8 * u, 2 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e63946'; rr(ctx, sx - 4 * u, sy + 3 * u, 8 * u, 6 * u, 3); ctx.fill();
    ctx.fillStyle = '#aaa'; ctx.fillRect(sx - 0.8 * u, sy - 2 * u, 1.6 * u, 6 * u);
    ctx.fillRect(sx - 5 * u, sy - 2.5 * u, 10 * u, 1.5 * u);
    ctx.strokeStyle = '#222'; ctx.lineWidth = 1.6 * u;
    ctx.beginPath(); ctx.arc(sx + 4 * u, sy + 11 * u, 3.5 * u, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(sx - 4 * u, sy + 11 * u, 2.5 * u, 0, Math.PI * 2); ctx.stroke();
  } else if (vehicle === 'horse') {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 13 * u, 11 * u, 3 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8B5A2B';
    ctx.beginPath(); ctx.ellipse(sx, sy + 6 * u, 10 * u, 5.5 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(sx + 9 * u, sy + 1 * u, 3 * u, 4 * u, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5a3010';
    ctx.beginPath(); ctx.ellipse(sx + 5 * u, sy - 1 * u, 1.5 * u, 4 * u, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(sx + 9.5 * u, sy - 0.5 * u, 0.8 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7a3a12';
    const lp = Math.sin(phase) * 2 * u;
    for (const [lx, s] of [[-5, 1], [-2, -1], [2, -1], [5, 1]]) {
      ctx.fillRect(sx + lx * u - 1.2 * u, sy + 10 * u + s * lp, 2.4 * u, 4 * u);
    }
    ctx.strokeStyle = '#5a3010'; ctx.lineWidth = 2 * u; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx - 9 * u, sy + 4 * u);
    ctx.quadraticCurveTo(sx - 13 * u, sy + 8 * u, sx - 11 * u, sy + 12 * u); ctx.stroke();
  } else if (vehicle === 'moto') {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 14 * u, 13 * u, 3 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#111'; ctx.lineWidth = 2.2 * u;
    ctx.beginPath(); ctx.arc(sx - 10 * u, sy + 7 * u, 6.5 * u, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(sx + 10 * u, sy + 7 * u, 6.5 * u, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#c0392b'; rr(ctx, sx - 8 * u, sy - 2 * u, 16 * u, 9 * u, 3); ctx.fill();
    ctx.fillStyle = '#e74c3c'; rr(ctx, sx - 7 * u, sy - 1 * u, 14 * u, 5 * u, 2); ctx.fill();
    ctx.strokeStyle = '#888'; ctx.lineWidth = 1.5 * u;
    ctx.beginPath(); ctx.moveTo(sx + 6 * u, sy + 5 * u); ctx.lineTo(sx + 11 * u, sy + 5 * u); ctx.lineTo(sx + 11.5 * u, sy + 8 * u); ctx.stroke();
    ctx.fillStyle = '#555'; ctx.fillRect(sx - 2 * u, sy - 4 * u, 4 * u, 3 * u);
    ctx.fillRect(sx - 7 * u, sy - 4 * u, 14 * u, 1.5 * u);
    ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.arc(sx + 10 * u, sy + 0 * u, 1.5 * u, 0, Math.PI * 2); ctx.fill();
  } else if (vehicle === 'car') {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 16 * u, 15 * u, 3.5 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2980b9'; rr(ctx, sx - 14 * u, sy + 1 * u, 28 * u, 10 * u, 5); ctx.fill();
    ctx.fillStyle = '#1a5276'; rr(ctx, sx - 9 * u, sy - 5 * u, 18 * u, 7 * u, 4); ctx.fill();
    ctx.fillStyle = 'rgba(180,220,255,0.7)'; rr(ctx, sx - 7 * u, sy - 4 * u, 14 * u, 5 * u, 2); ctx.fill();
    for (const [wx, wy] of [[-9, 11], [9, 11]]) {
      ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.arc(sx + wx * u, sy + wy * u, 4 * u, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#888'; ctx.beginPath(); ctx.arc(sx + wx * u, sy + wy * u, 1.8 * u, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath(); ctx.ellipse(sx + 13 * u, sy + 3 * u, 1.8 * u, 1.2 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(sx - 13 * u, sy + 3 * u, 1.8 * u, 1.2 * u, 0, 0, Math.PI * 2); ctx.fill();
  } else if (vehicle === 'heli') {
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 17 * u, 14 * u, 3.5 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#666'; ctx.lineWidth = 1.2 * u;
    ctx.beginPath(); ctx.moveTo(sx - 10 * u, sy + 11 * u); ctx.lineTo(sx + 10 * u, sy + 11 * u); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx - 3 * u, sy + 9 * u); ctx.lineTo(sx - 3 * u, sy + 11 * u); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx + 3 * u, sy + 9 * u); ctx.lineTo(sx + 3 * u, sy + 11 * u); ctx.stroke();
    ctx.fillStyle = '#f39c12'; ctx.beginPath(); ctx.ellipse(sx, sy + 4 * u, 9 * u, 6 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(150,220,255,0.75)'; ctx.beginPath(); ctx.ellipse(sx + 4 * u, sy + 3 * u, 5 * u, 4.5 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e67e22';
    ctx.beginPath(); ctx.moveTo(sx - 7 * u, sy + 3 * u); ctx.lineTo(sx - 17 * u, sy + 4 * u); ctx.lineTo(sx - 17 * u, sy + 7 * u); ctx.lineTo(sx - 7 * u, sy + 8 * u); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(100,100,100,0.75)'; ctx.lineWidth = 0.8 * u;
    for (let i = 0; i < 3; i++) {
      const a = spin * 0.8 + i * Math.PI * 2 / 3;
      ctx.beginPath(); ctx.moveTo(sx - 17 * u, sy + 5.5 * u);
      ctx.lineTo(sx - 17 * u + Math.cos(a) * 3.5 * u, sy + 5.5 * u + Math.sin(a) * 3.5 * u); ctx.stroke();
    }
    ctx.lineWidth = 1.3 * u;
    for (let i = 0; i < 3; i++) {
      const a = spin * 1.5 + i * Math.PI * 2 / 3;
      ctx.beginPath(); ctx.moveTo(sx, sy - 6 * u);
      ctx.lineTo(sx + Math.cos(a) * 14 * u, sy - 6 * u + Math.sin(a) * 5 * u); ctx.stroke();
    }
  } else if (vehicle === 'yacht') {
    ctx.fillStyle = 'rgba(0,100,200,0.12)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 14 * u, 15 * u, 4 * u, 0, 0, Math.PI * 2); ctx.fill();
    const hg = ctx.createLinearGradient(sx - 13 * u, 0, sx + 13 * u, 0);
    hg.addColorStop(0, '#f0f0f0'); hg.addColorStop(1, '#d0d0d0');
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.moveTo(sx - 13 * u, sy + 8 * u); ctx.lineTo(sx + 13 * u, sy + 8 * u);
    ctx.lineTo(sx + 10 * u, sy + 14 * u); ctx.lineTo(sx - 10 * u, sy + 14 * u); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2980b9'; ctx.fillRect(sx - 13 * u, sy + 8 * u, 26 * u, 2 * u);
    ctx.fillStyle = '#c8a060'; rr(ctx, sx - 12 * u, sy + 4 * u, 24 * u, 5 * u, 2); ctx.fill();
    ctx.strokeStyle = '#999'; ctx.lineWidth = 1.5 * u;
    ctx.beginPath(); ctx.moveTo(sx - 2 * u, sy + 4 * u); ctx.lineTo(sx - 2 * u, sy - 15 * u); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath(); ctx.moveTo(sx - 2 * u, sy - 15 * u); ctx.lineTo(sx + 12 * u, sy - 3 * u); ctx.lineTo(sx - 2 * u, sy + 2 * u); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ccc'; ctx.lineWidth = 0.6 * u; ctx.stroke();
  }
  ctx.restore();
}

// ---------- персонаж ----------
export function drawPerson(ctx, sx, sy, T, look, phase, moving) {
  const skin  = look.skin      || '#f1c9a5';
  const shirt = look.shirt     || '#e07aa8';
  const hair  = look.hairColor || '#5a3b22';
  const u     = T / 26;
  const veh   = look.vehicle;

  // на некоторых транспортных средствах персонаж сидит выше
  const vehLift = (veh === 'horse') ? -4 * u : (veh === 'moto' || veh === 'bike' || veh === 'scooter') ? -2 * u : (veh === 'car') ? -3 * u : (veh === 'yacht') ? -2 * u : (veh === 'heli') ? -5 * u : 0;
  const bob   = moving && !veh ? Math.sin(phase) * 1.4 : (veh === 'horse' ? Math.sin(phase * 3) * 1.2 : 0);
  const yy    = sy + bob + vehLift;
  const girl  = look.gender !== 'm';

  // тень (только без транспорта или для скейтборда)
  if (!veh || veh === 'none' || veh === 'skateboard') {
    softShadow(ctx, sx, sy + 11 * u, 9 * u, 4 * u, 0.22);
  }

  // ноги — скрываем если в закрытом транспорте
  const hiddenLegs = veh && veh !== 'none' && veh !== 'skateboard' && veh !== 'bike';
  const onBoard = veh === 'skateboard';
  const step = (!hiddenLegs && !onBoard && moving) ? Math.sin(phase) * 3 * u : 0;
  // на скейте — статичная стойка (одна нога впереди, одна сзади), без бега
  const boardOffX = onBoard ? 2 * u : 0;
  const boardOffY = onBoard ? 1.5 * u : 0;
  if (!hiddenLegs) {
    const legColor = girl ? shade(skin, -0.1) : '#3a4e72';
    const shoeColor = girl ? '#b5566f' : '#2a3a58';
    for (const side of [-1, 1]) {
      const lx = sx + side * 3.4 * u - boardOffX * (side < 0 ? 1 : -1);
      const ly = yy + 6 * u + side * -step + boardOffY;
      // нога — вытянутый овал, без единого угла
      const lg = ctx.createLinearGradient(lx - 2 * u, 0, lx + 2 * u, 0);
      lg.addColorStop(0, shade(legColor, -0.1)); lg.addColorStop(0.5, shade(legColor, 0.12)); lg.addColorStop(1, shade(legColor, -0.1));
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.ellipse(lx, ly + 2.9 * u, 1.85 * u, 3 * u, 0, 0, Math.PI * 2); ctx.fill();
      // ботинок — тоже овал
      const sg2 = ctx.createLinearGradient(lx - 2.4 * u, 0, lx + 2.4 * u, 0);
      sg2.addColorStop(0, shade(shoeColor, -0.12)); sg2.addColorStop(0.5, shade(shoeColor, 0.18)); sg2.addColorStop(1, shade(shoeColor, -0.12));
      ctx.fillStyle = sg2;
      ctx.beginPath(); ctx.ellipse(lx - 0.2 * u, ly + 6.1 * u, 2.5 * u, 1.7 * u, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,240,225,0.45)';
      ctx.beginPath(); ctx.ellipse(lx - 1 * u, ly + 5.5 * u, 0.9 * u, 0.4 * u, -0.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  // тело
  if (girl) {
    // платье — колокол на изогнутых bezier-боках, без единого прямого угла
    const dressG = ctx.createLinearGradient(sx - 8.8 * u, 0, sx + 8.8 * u, 0);
    dressG.addColorStop(0, shade(shirt, -0.16));
    dressG.addColorStop(0.42, shade(shirt, 0.12));
    dressG.addColorStop(0.58, shade(shirt, 0.12));
    dressG.addColorStop(1, shade(shirt, -0.16));
    ctx.fillStyle = dressG;
    ctx.beginPath();
    ctx.moveTo(sx - 6.2 * u, yy - 2 * u);
    ctx.bezierCurveTo(sx - 7.6 * u, yy + 1 * u, sx - 8.3 * u, yy + 4.8 * u, sx - 8.8 * u, yy + 9.2 * u);
    ctx.quadraticCurveTo(sx, yy + 11.2 * u, sx + 8.8 * u, yy + 9.2 * u);
    ctx.bezierCurveTo(sx + 8.3 * u, yy + 4.8 * u, sx + 7.6 * u, yy + 1 * u, sx + 6.2 * u, yy - 2 * u);
    ctx.quadraticCurveTo(sx, yy - 0.1 * u, sx - 6.2 * u, yy - 2 * u);
    ctx.closePath(); ctx.fill();
    // складки — мягкая мультиплай-тень, повторяет изгиб подола
    ctx.save(); ctx.globalCompositeOperation = 'multiply';
    ctx.strokeStyle = 'rgba(150,105,85,0.24)'; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx - 2.2 * u, yy + 0.6 * u); ctx.bezierCurveTo(sx - 3.6 * u, yy + 3.6 * u, sx - 4.1 * u, yy + 6.6 * u, sx - 4.7 * u, yy + 9 * u); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx + 2.2 * u, yy + 0.6 * u); ctx.bezierCurveTo(sx + 3.6 * u, yy + 3.6 * u, sx + 4.1 * u, yy + 6.6 * u, sx + 4.7 * u, yy + 9 * u); ctx.stroke();
    ctx.restore();
    // тёплый акварельный блик по центру платья
    ctx.fillStyle = 'rgba(255,235,210,0.22)';
    ctx.beginPath(); ctx.ellipse(sx - 1.8 * u, yy + 3.2 * u, 1.5 * u, 5.4 * u, 0.05, 0, Math.PI * 2); ctx.fill();
  } else {
    // рубашка мужская — мягкий bezier-силуэт вместо прямоугольника
    const sg = ctx.createLinearGradient(sx - 7 * u, 0, sx + 7 * u, 0);
    sg.addColorStop(0, shade(shirt, -0.14)); sg.addColorStop(0.45, shade(shirt, 0.1)); sg.addColorStop(0.55, shade(shirt, 0.1)); sg.addColorStop(1, shade(shirt, -0.14));
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(sx - 6.4 * u, yy - 1.4 * u);
    ctx.bezierCurveTo(sx - 7.4 * u, yy + 1.6 * u, sx - 7.2 * u, yy + 5.6 * u, sx - 6.4 * u, yy + 7.8 * u);
    ctx.quadraticCurveTo(sx, yy + 9.2 * u, sx + 6.4 * u, yy + 7.8 * u);
    ctx.bezierCurveTo(sx + 7.2 * u, yy + 5.6 * u, sx + 7.4 * u, yy + 1.6 * u, sx + 6.4 * u, yy - 1.4 * u);
    ctx.quadraticCurveTo(sx, yy - 0.1 * u, sx - 6.4 * u, yy - 1.4 * u);
    ctx.closePath(); ctx.fill();
    // воротник/планка
    ctx.save(); ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = 'rgba(120,100,90,0.22)';
    ctx.beginPath(); ctx.moveTo(sx - 1.6 * u, yy - 2 * u); ctx.lineTo(sx, yy + 0.6 * u); ctx.lineTo(sx + 1.6 * u, yy - 2 * u); ctx.closePath(); ctx.fill();
    ctx.fillRect(sx - 0.4 * u, yy - 1.6 * u, 0.8 * u, 9.6 * u);
    ctx.restore();
    // пуговицы с объёмом
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = shade(shirt, -0.3);
      ctx.beginPath(); ctx.arc(sx, yy + i * 2.6 * u, 0.75 * u, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = shade(shirt, 0.3);
      ctx.beginPath(); ctx.arc(sx - 0.15 * u, yy + i * 2.6 * u - 0.15 * u, 0.35 * u, 0, Math.PI * 2); ctx.fill();
    }
  }
  // плечи — овал вместо прямоугольника, с тёплым верхним рим-лайтом
  const shG = ctx.createLinearGradient(0, yy - 3.4 * u, 0, yy - 0.6 * u);
  shG.addColorStop(0, shade(shirt, 0.22)); shG.addColorStop(1, shade(shirt, 0.02));
  ctx.fillStyle = shG;
  ctx.beginPath(); ctx.ellipse(sx, yy - 1.9 * u, 8.3 * u, 2 * u, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,220,0.32)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(sx, yy - 1.9 * u, 8.3 * u, 2 * u, 0, Math.PI, Math.PI * 2); ctx.stroke();

  // шея с мягкой тенью от подбородка
  ctx.fillStyle = shade(skin, -0.05);
  ctx.beginPath(); ctx.ellipse(sx, yy - 3.8 * u, 2.3 * u, 2.1 * u, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = 'rgba(160,120,100,0.3)';
  ctx.beginPath(); ctx.ellipse(sx, yy - 4.6 * u, 2.1 * u, 0.9 * u, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // голова — фарфоровый многоступенчатый градиент (тёплый блик сверху-слева, отражённый свет снизу)
  const hg = ctx.createRadialGradient(sx - 2 * u, yy - 8.4 * u, 0.5 * u, sx, yy - 5.6 * u, 8 * u);
  hg.addColorStop(0, shade(skin, 0.24));
  hg.addColorStop(0.45, shade(skin, 0.08));
  hg.addColorStop(0.8, shade(skin, -0.05));
  hg.addColorStop(1, shade(skin, -0.14));
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.ellipse(sx, yy - 6 * u, 6.8 * u, 7 * u, 0, 0, Math.PI * 2); ctx.fill();
  // отражённый тёплый свет снизу подбородка
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = 'rgba(255,200,150,0.08)';
  ctx.beginPath(); ctx.ellipse(sx, yy - 2 * u, 4 * u, 1.6 * u, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // волосы
  drawHair(ctx, sx, yy, u, hair, look.hairStyle, girl);

  // перекрываем волосы на лице — рисуем лицо поверх (тот же премиальный градиент)
  const faceG = ctx.createRadialGradient(sx - 2 * u, yy - 8.4 * u, 0.5 * u, sx, yy - 5.6 * u, 7.6 * u);
  faceG.addColorStop(0, girl ? shade(skin, 0.3) : shade(skin, 0.2));
  faceG.addColorStop(0.55, shade(skin, 0.04));
  faceG.addColorStop(1, shade(skin, -0.08));
  ctx.fillStyle = faceG;
  ctx.beginPath(); ctx.ellipse(sx, yy - 6 * u, 6.4 * u, 6.6 * u, 0, 0, Math.PI * 2); ctx.fill();

  // мягкая тень от волос у висков/лба (multiply)
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.16;
  ctx.fillStyle = shade(hair, 0.1);
  ctx.beginPath(); ctx.ellipse(sx - 5 * u, yy - 8 * u, 1.8 * u, 2.6 * u, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(sx + 5 * u, yy - 8 * u, 1.8 * u, 2.6 * u, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // румянец — мягкий multiply-градиент на щеках
  ctx.save(); ctx.globalCompositeOperation = 'multiply';
  for (const bx of [-1, 1]) {
    const blushG = ctx.createRadialGradient(sx + bx * 3.6 * u, yy - 4.3 * u, 0, sx + bx * 3.6 * u, yy - 4.3 * u, 2.2 * u);
    blushG.addColorStop(0, girl ? 'rgba(255,150,160,0.4)' : 'rgba(255,170,150,0.22)');
    blushG.addColorStop(1, 'rgba(255,150,160,0)');
    ctx.fillStyle = blushG;
    ctx.beginPath(); ctx.ellipse(sx + bx * 3.6 * u, yy - 4.3 * u, 2.2 * u, 1.5 * u, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // брови — выше и тоньше, с явным зазором от глаз (не сливаются с ресницами)
  ctx.lineCap = 'round';
  if (girl) {
    ctx.strokeStyle = shade(hair, -0.2); ctx.lineWidth = 0.7 * u;
    ctx.beginPath(); ctx.moveTo(sx - 3.6 * u, yy - 10.1 * u); ctx.quadraticCurveTo(sx - 2.1 * u, yy - 10.8 * u, sx - 1.1 * u, yy - 10.2 * u); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx + 1.1 * u, yy - 10.2 * u); ctx.quadraticCurveTo(sx + 2.1 * u, yy - 10.8 * u, sx + 3.6 * u, yy - 10.1 * u); ctx.stroke();
  } else {
    ctx.strokeStyle = shade(hair, -0.3); ctx.lineWidth = 1.3 * u;
    ctx.beginPath(); ctx.moveTo(sx - 4.0 * u, yy - 9.7 * u); ctx.quadraticCurveTo(sx - 2 * u, yy - 10.3 * u, sx - 1.0 * u, yy - 9.7 * u); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx + 1.0 * u, yy - 9.7 * u); ctx.quadraticCurveTo(sx + 2 * u, yy - 10.3 * u, sx + 4.0 * u, yy - 9.7 * u); ctx.stroke();
  }

  // белки глаз с лёгкой тенью в уголках
  const eyeRy = girl ? 1.8 * u : 1.5 * u;
  for (const ex of [-2.8, 2.8]) {
    const eg = ctx.createRadialGradient(sx + ex * u, yy - 6.9 * u, 0, sx + ex * u, yy - 6.8 * u, 2 * u);
    eg.addColorStop(0, '#ffffff'); eg.addColorStop(1, '#eef0f2');
    ctx.fillStyle = eg;
    ctx.beginPath(); ctx.ellipse(sx + ex * u, yy - 6.8 * u, 2 * u, eyeRy, 0, 0, Math.PI * 2); ctx.fill();
  }
  // верхняя ресничная линия — один чистый штрих вдоль века + короткий акцент в уголке
  if (girl) {
    ctx.strokeStyle = shade(hair, -0.3); ctx.lineCap = 'round';
    ctx.lineWidth = 0.85 * u;
    ctx.beginPath(); ctx.moveTo(sx - 4.3 * u, yy - 7.5 * u); ctx.quadraticCurveTo(sx - 2.8 * u, yy - 8.3 * u, sx - 1.1 * u, yy - 7.75 * u); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx + 1.1 * u, yy - 7.75 * u); ctx.quadraticCurveTo(sx + 2.8 * u, yy - 8.3 * u, sx + 4.3 * u, yy - 7.5 * u); ctx.stroke();
    ctx.lineWidth = 0.65 * u;
    ctx.beginPath(); ctx.moveTo(sx - 4.3 * u, yy - 7.5 * u); ctx.lineTo(sx - 5 * u, yy - 7.95 * u); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx + 4.3 * u, yy - 7.5 * u); ctx.lineTo(sx + 5 * u, yy - 7.95 * u); ctx.stroke();
  }
  // радужка с градиентом + зрачок + двойной блик
  for (const ex of [-2.8, 2.8]) {
    const irisX = sx + ex * u, irisY = yy - 6.8 * u;
    const ig = ctx.createRadialGradient(irisX, irisY, 0.2 * u, irisX, irisY, 1.25 * u);
    ig.addColorStop(0, shade(hair, 0.3)); ig.addColorStop(0.55, shade(hair, -0.1)); ig.addColorStop(1, shade(hair, -0.4));
    ctx.fillStyle = ig;
    ctx.beginPath(); ctx.arc(irisX, irisY, 1.25 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a1210';
    ctx.beginPath(); ctx.arc(irisX, irisY, 0.62 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(irisX - 0.55 * u, irisY - 0.55 * u, 0.5 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.arc(irisX + 0.6 * u, irisY + 0.45 * u, 0.24 * u, 0, Math.PI * 2); ctx.fill();
  }

  // нос
  ctx.strokeStyle = shade(skin, girl ? -0.14 : -0.24); ctx.lineWidth = (girl ? 0.7 : 0.95) * u; ctx.lineCap = 'round';
  if (girl) {
    // маленький аккуратный носик — две точки-ноздри + мягкий блик-переносица
    ctx.fillStyle = shade(skin, girl ? -0.14 : -0.24);
    ctx.beginPath(); ctx.arc(sx - 0.9 * u, yy - 4.6 * u, 0.5 * u, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sx + 0.9 * u, yy - 4.6 * u, 0.5 * u, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 0.5 * u;
    ctx.beginPath(); ctx.moveTo(sx - 0.3 * u, yy - 6.6 * u); ctx.lineTo(sx - 0.55 * u, yy - 5 * u); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.arc(sx + 0.8 * u, yy - 4.2 * u, 1.3 * u, Math.PI * 0.65, Math.PI * 0.35, true); ctx.stroke();
  }

  // губы / улыбка
  if (girl) {
    // розовые губки с градиентом и глянцевым бликом
    const lipG = ctx.createLinearGradient(sx, yy - 3.4 * u, sx, yy - 2.2 * u);
    lipG.addColorStop(0, '#f0a3b4'); lipG.addColorStop(1, '#d9788e');
    ctx.fillStyle = lipG;
    ctx.beginPath(); ctx.ellipse(sx, yy - 2.8 * u, 1.8 * u, 0.85 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = shade(skin, -0.3); ctx.lineWidth = 0.85 * u;
    ctx.beginPath(); ctx.arc(sx, yy - 2.0 * u, 1.8 * u, Math.PI * 0.22, Math.PI * 0.78); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(sx - 0.6 * u, yy - 3 * u, 0.5 * u, 0.22 * u, -0.2, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.strokeStyle = shade(skin, -0.34); ctx.lineWidth = 1.1 * u;
    ctx.beginPath(); ctx.arc(sx, yy - 2.2 * u, 2.3 * u, Math.PI * 0.18, Math.PI * 0.82); ctx.stroke();
  }

  drawHat(ctx, sx, yy - 12.5 * u, u, look.hat);
  drawAcc(ctx, sx, yy, u, look.acc, girl);
  // транспорт рисуется поверх ног
  drawVehicle(ctx, sx, sy, T, veh, phase);
}

function drawAcc(ctx, sx, yy, u, acc, girl) {
  if (!acc || acc === 'none') return;
  ctx.save();
  ctx.lineCap = 'round';
  const eyeY = yy - 6.8 * u;

  if (acc === 'gafas') {
    ctx.fillStyle = 'rgba(180,220,240,0.45)';
    ctx.strokeStyle = '#3a3a3a'; ctx.lineWidth = 0.85 * u;
    rr(ctx, sx - 4.8 * u, eyeY - 1.2 * u, 3.4 * u, 2.2 * u, 1.2); ctx.fill(); ctx.stroke();
    rr(ctx, sx + 1.4 * u, eyeY - 1.2 * u, 3.4 * u, 2.2 * u, 1.2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx - 1.4 * u, eyeY - 0.1 * u); ctx.lineTo(sx + 1.4 * u, eyeY - 0.1 * u); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx - 4.8 * u, eyeY - 0.1 * u); ctx.lineTo(sx - 6.2 * u, eyeY + 0.6 * u); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx + 4.8 * u, eyeY - 0.1 * u); ctx.lineTo(sx + 6.2 * u, eyeY + 0.6 * u); ctx.stroke();
  } else if (acc === 'sol') {
    ctx.fillStyle = 'rgba(30,15,70,0.82)';
    rr(ctx, sx - 4.8 * u, eyeY - 1.2 * u, 3.4 * u, 2.2 * u, 1.2); ctx.fill();
    rr(ctx, sx + 1.4 * u, eyeY - 1.2 * u, 3.4 * u, 2.2 * u, 1.2); ctx.fill();
    ctx.strokeStyle = '#2a1a4a'; ctx.lineWidth = 0.85 * u;
    ctx.beginPath(); ctx.moveTo(sx - 1.4 * u, eyeY - 0.1 * u); ctx.lineTo(sx + 1.4 * u, eyeY - 0.1 * u); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx - 4.8 * u, eyeY - 0.1 * u); ctx.lineTo(sx - 6.2 * u, eyeY + 0.6 * u); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx + 4.8 * u, eyeY - 0.1 * u); ctx.lineTo(sx + 6.2 * u, eyeY + 0.6 * u); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(sx - 4.2 * u, eyeY - 0.9 * u, 0.8 * u, 0.6 * u);
    ctx.fillRect(sx + 2.0 * u, eyeY - 0.9 * u, 0.8 * u, 0.6 * u);
  } else if (acc === 'pendientes' && girl) {
    ctx.fillStyle = '#f4c430';
    ctx.beginPath(); ctx.arc(sx - 6.8 * u, eyeY + 1.6 * u, 1.4 * u, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sx + 6.8 * u, eyeY + 1.6 * u, 1.4 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.arc(sx - 7.2 * u, eyeY + 1.2 * u, 0.5 * u, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sx + 6.4 * u, eyeY + 1.2 * u, 0.5 * u, 0, Math.PI * 2); ctx.fill();
  } else if (acc === 'bufanda') {
    const scarfG = ctx.createLinearGradient(sx - 8 * u, 0, sx + 8 * u, 0);
    scarfG.addColorStop(0, '#e23a6e'); scarfG.addColorStop(0.5, '#ff6b9d'); scarfG.addColorStop(1, '#e23a6e');
    ctx.fillStyle = scarfG;
    rr(ctx, sx - 6.5 * u, yy - 4.5 * u, 13 * u, 2.8 * u, 3); ctx.fill();
    ctx.strokeStyle = '#c0306a'; ctx.lineWidth = 0.6 * u;
    for (let i = -5; i <= 5; i++) {
      ctx.beginPath(); ctx.moveTo(sx + i * 1.1 * u, yy - 1.7 * u); ctx.lineTo(sx + i * 1.1 * u, yy - 0.2 * u); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawHair(ctx, sx, yy, u, hair, style, girl) {
  // объёмный тёплый градиент: блик сверху-слева → насыщенный тон → тень снизу-справа
  const hairG = ctx.createLinearGradient(sx - 6 * u, yy - 14 * u, sx + 5 * u, yy - 3 * u);
  hairG.addColorStop(0, shade(hair, 0.34));
  hairG.addColorStop(0.35, shade(hair, 0.08));
  hairG.addColorStop(0.75, shade(hair, -0.1));
  hairG.addColorStop(1, shade(hair, -0.24));
  ctx.fillStyle = hairG;

  // купол-макушка — общий для течных причёсок
  const crown = () => { ctx.beginPath(); ctx.ellipse(sx, yy - 9.7 * u, 7 * u, 5.5 * u, 0, Math.PI, 0); ctx.fill(); };

  // текучая прядь у виска — изогнутая bezier-лента, а не блок
  const lock = (side, len) => {
    ctx.fillStyle = hairG;
    const x0 = sx + side * 6.6 * u, y0 = yy - 9.6 * u;
    const xE = sx + side * 5.2 * u, yE = y0 + len * u;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(x0 + side * 1.4 * u, y0 + len * 0.4 * u, xE + side * 1.6 * u, yE - len * 0.3 * u, xE, yE);
    ctx.quadraticCurveTo(x0 - side * 1.4 * u, (y0 + yE) / 2, x0 - side * 1.8 * u, y0 + 1.4 * u);
    ctx.closePath(); ctx.fill();
  };

  if (style === 'curly') {
    const curls = [[-6, -9], [-3.5, -11.8], [0, -13], [3.5, -11.8], [6, -9], [-5, -7.2], [5, -7.2], [0, -8]];
    for (const [dx, dy] of curls) { ctx.beginPath(); ctx.arc(sx + dx * u, yy + dy * u, 3.4 * u, 0, Math.PI * 2); ctx.fill(); }
    // лёгкий глянец на завитках — тонкие блики-полумесяцы, не «залысины»
    ctx.fillStyle = 'rgba(255,240,220,0.22)';
    ctx.beginPath(); ctx.arc(sx - 2 * u, yy - 13.3 * u, 1 * u, Math.PI * 1.1, Math.PI * 1.9); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,220,0.13)';
    ctx.beginPath(); ctx.arc(sx + 3.2 * u, yy - 11.8 * u, 0.7 * u, Math.PI * 1.1, Math.PI * 1.9); ctx.fill();
    ctx.beginPath(); ctx.arc(sx - 5.2 * u, yy - 8.6 * u, 0.9 * u, 0, Math.PI * 2); ctx.fill();
    return;
  }

  if (style === 'ponytail' || style === 'bun') {
    crown();
    lock(-1, 6.2); lock(1, 6.2);
    if (style === 'bun') {
      ctx.beginPath(); ctx.arc(sx, yy - 15.2 * u, 2.7 * u, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,240,220,0.28)';
      ctx.beginPath(); ctx.arc(sx - 0.9 * u, yy - 16 * u, 1 * u, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = hairG;
      ctx.beginPath(); ctx.moveTo(sx + 5 * u, yy - 8 * u);
      ctx.quadraticCurveTo(sx + 10 * u, yy - 4 * u, sx + 7 * u, yy + 2 * u);
      ctx.quadraticCurveTo(sx + 11 * u, yy - 3 * u, sx + 8 * u, yy - 8 * u);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,240,220,0.32)'; ctx.lineWidth = 0.9 * u; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx + 6.2 * u, yy - 6.5 * u); ctx.quadraticCurveTo(sx + 9.5 * u, yy - 3 * u, sx + 7.3 * u, yy); ctx.stroke();
    }
  } else if (style === 'long' || style === 'straight') {
    crown();
    lock(-1, girl ? 15 : 10); lock(1, girl ? 15 : 10);
  } else {
    // короткие (по умолчанию)
    crown();
    lock(-1, 6.8); lock(1, 6.8);
    if (!girl) {
      ctx.fillStyle = hairG;
      ctx.beginPath(); ctx.ellipse(sx, yy - 12.5 * u, 5.6 * u, 1.7 * u, 0, 0, Math.PI); ctx.fill();
    }
  }

  // общий тёплый блик-прядь по макушке
  ctx.strokeStyle = 'rgba(255,240,220,0.32)'; ctx.lineWidth = 0.9 * u; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx - 4 * u, yy - 14 * u); ctx.quadraticCurveTo(sx, yy - 15.7 * u, sx + 3.8 * u, yy - 13.9 * u); ctx.stroke();
}

function drawHat(ctx, x, y, u, hat) {
  if (!hat || hat === 'none') return;
  if (hat === 'gorra') {
    ctx.fillStyle = '#e76f51';
    rr(ctx, x - 6.5 * u, y, 13 * u, 3.5 * u, 2); ctx.fill();
    // козырёк
    ctx.fillStyle = '#c2563c';
    ctx.beginPath();
    ctx.ellipse(x + 1 * u, y + 2.5 * u, 6 * u, 1.8 * u, 0.2, 0, Math.PI * 2); ctx.fill();
    // блик на кепке
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.beginPath(); ctx.arc(x - 2 * u, y + 0.5 * u, 4 * u, Math.PI, 0); ctx.fill();
  } else if (hat === 'sombrero') {
    ctx.fillStyle = '#e7c873';
    ctx.beginPath(); ctx.ellipse(x, y + 3 * u, 11 * u, 3 * u, 0, 0, Math.PI * 2); ctx.fill();
    rr(ctx, x - 5 * u, y - 3 * u, 10 * u, 6 * u, 3); ctx.fill();
    ctx.strokeStyle = '#c9a850'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(x, y + 3 * u, 11 * u, 3 * u, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (hat === 'boina') {
    ctx.fillStyle = '#46587f';
    ctx.beginPath(); ctx.ellipse(x - 2 * u, y + 1 * u, 7.5 * u, 3.5 * u, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = shade('#46587f', 0.2);
    ctx.beginPath(); ctx.arc(x - 2 * u, y + 1 * u, 2 * u, 0, Math.PI * 2); ctx.fill();
  } else if (hat === 'corona') {
    ctx.fillStyle = '#f4c430';
    ctx.beginPath();
    ctx.moveTo(x - 6 * u, y + 3 * u); ctx.lineTo(x - 6 * u, y - 1 * u); ctx.lineTo(x - 2 * u, y + 1 * u);
    ctx.lineTo(x, y - 4 * u); ctx.lineTo(x + 2 * u, y + 1 * u); ctx.lineTo(x + 6 * u, y - 1 * u);
    ctx.lineTo(x + 6 * u, y + 3 * u); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#c9a215'; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.fillStyle = '#e23a6e'; ctx.beginPath(); ctx.arc(x, y - 2.5 * u, 1.3 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a8a5f';
    ctx.beginPath(); ctx.arc(x - 4 * u, y + 0.5 * u, 1 * u, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 4 * u, y + 0.5 * u, 1 * u, 0, Math.PI * 2); ctx.fill();
  } else if (hat === 'lazo') {
    ctx.fillStyle = '#e23a6e';
    ctx.beginPath(); ctx.ellipse(x - 3.5 * u, y + 2 * u, 3.8 * u, 2.5 * u, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 3.5 * u, y + 2 * u, 3.8 * u, 2.5 * u, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c22a58'; ctx.beginPath(); ctx.arc(x, y + 2 * u, 2 * u, 0, Math.PI * 2); ctx.fill();
  } else if (hat === 'flor') {
    ctx.fillStyle = '#f15b9a';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath(); ctx.ellipse(x + 5 * u + Math.cos(a) * 2.2 * u, y + 1 * u + Math.sin(a) * 2.2 * u, 2.2 * u, 1.3 * u, a, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.arc(x + 5 * u, y + 1 * u, 1.6 * u, 0, Math.PI * 2); ctx.fill();
  }
}

// ---------- NPC ----------
export function drawNPC(ctx, sx, sy, T, pal, phase) {
  const u = T / 26;
  const bob = Math.sin(phase * 0.5) * 0.8;
  const yy = sy + bob;

  const hero = !!pal.hero;
  // мягкая тень
  softShadow(ctx, sx, sy + 11 * u, 8 * u, 4 * u, 0.2);

  // героиня: длинные волосы — задний слой, ниже плеч (за телом)
  if (hero) drawHeroHairBack(ctx, sx, yy, u, pal.hair);

  // ноги — овалы, без углов
  const legColor = shade(pal.skin, -0.1);
  for (const side of [-1, 1]) {
    const lx = sx + side * 2.7 * u;
    const lg = ctx.createLinearGradient(lx - 1.9 * u, 0, lx + 1.9 * u, 0);
    lg.addColorStop(0, shade(legColor, -0.1)); lg.addColorStop(0.5, shade(legColor, 0.12)); lg.addColorStop(1, shade(legColor, -0.1));
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.ellipse(lx, yy + 8.5 * u, 1.8 * u, 2.9 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = shade(pal.shirt, -0.35);
    ctx.beginPath(); ctx.ellipse(lx, yy + 10.9 * u, 2 * u, 1.3 * u, 0, 0, Math.PI * 2); ctx.fill();
  }

  // тело — мягкий bezier-силуэт вместо прямоугольника
  const ng = ctx.createLinearGradient(sx - 6 * u, 0, sx + 6 * u, 0);
  ng.addColorStop(0, shade(pal.shirt, -0.14)); ng.addColorStop(0.45, shade(pal.shirt, 0.1)); ng.addColorStop(0.55, shade(pal.shirt, 0.1)); ng.addColorStop(1, shade(pal.shirt, -0.14));
  ctx.fillStyle = ng;
  ctx.beginPath();
  ctx.moveTo(sx - 5.6 * u, yy - 0.6 * u);
  ctx.bezierCurveTo(sx - 6.6 * u, yy + 2.4 * u, sx - 6.4 * u, yy + 6 * u, sx - 5.6 * u, yy + 7.8 * u);
  ctx.quadraticCurveTo(sx, yy + 9 * u, sx + 5.6 * u, yy + 7.8 * u);
  ctx.bezierCurveTo(sx + 6.4 * u, yy + 6 * u, sx + 6.6 * u, yy + 2.4 * u, sx + 5.6 * u, yy - 0.6 * u);
  ctx.quadraticCurveTo(sx, yy + 0.6 * u, sx - 5.6 * u, yy - 0.6 * u);
  ctx.closePath(); ctx.fill();
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.16;
  ctx.strokeStyle = shade(pal.shirt, -0.3); ctx.lineWidth = 1; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx - 1.8 * u, yy + 0.8 * u); ctx.quadraticCurveTo(sx - 2.6 * u, yy + 4 * u, sx - 2.6 * u, yy + 7.2 * u); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(sx + 1.8 * u, yy + 0.8 * u); ctx.quadraticCurveTo(sx + 2.6 * u, yy + 4 * u, sx + 2.6 * u, yy + 7.2 * u); ctx.stroke();
  ctx.restore();
  // плечи — овал с тёплым рим-лайтом
  const nshG = ctx.createLinearGradient(0, yy - 2.7 * u, 0, yy + 0.1 * u);
  nshG.addColorStop(0, shade(pal.shirt, 0.2)); nshG.addColorStop(1, shade(pal.shirt, 0.02));
  ctx.fillStyle = nshG;
  ctx.beginPath(); ctx.ellipse(sx, yy - 1.3 * u, 7.3 * u, 1.9 * u, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,220,0.28)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(sx, yy - 1.3 * u, 7.3 * u, 1.9 * u, 0, Math.PI, Math.PI * 2); ctx.stroke();

  // шея
  ctx.fillStyle = shade(pal.skin, -0.05);
  ctx.beginPath(); ctx.ellipse(sx, yy - 2.5 * u, 2.1 * u, 1.9 * u, 0, 0, Math.PI * 2); ctx.fill();

  // голова — фарфоровый градиент, как у игрока
  const nhg = ctx.createRadialGradient(sx - 1.8 * u, yy - 7.9 * u, 0.4 * u, sx, yy - 5.4 * u, 7.4 * u);
  nhg.addColorStop(0, shade(pal.skin, 0.24)); nhg.addColorStop(0.45, shade(pal.skin, 0.08));
  nhg.addColorStop(0.8, shade(pal.skin, -0.04)); nhg.addColorStop(1, shade(pal.skin, -0.12));
  ctx.fillStyle = nhg;
  ctx.beginPath(); ctx.ellipse(sx, yy - 6 * u, 6.2 * u, 6.4 * u, 0, 0, Math.PI * 2); ctx.fill();

  if (hero) {
    drawHeroHairFront(ctx, sx, yy, u, pal.hair);
  } else {
  // волосы NPC с объёмным градиентом — течные пряди вместо блоков
  const nHairG = ctx.createLinearGradient(sx - 5.5 * u, yy - 13 * u, sx + 4.5 * u, yy - 4 * u);
  nHairG.addColorStop(0, shade(pal.hair, 0.3)); nHairG.addColorStop(0.4, shade(pal.hair, 0.04));
  nHairG.addColorStop(1, shade(pal.hair, -0.2));
  ctx.fillStyle = nHairG;
  ctx.beginPath(); ctx.ellipse(sx, yy - 9.3 * u, 6.4 * u, 5 * u, 0, Math.PI, 0); ctx.fill();
  for (const side of [-1, 1]) {
    const x0 = sx + side * 6 * u, y0 = yy - 9 * u;
    const xE = sx + side * 4.6 * u, yE = y0 + 6 * u;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(x0 + side * 1.2 * u, y0 + 2.4 * u, xE + side * 1.4 * u, yE - 1.8 * u, xE, yE);
    ctx.quadraticCurveTo(x0 - side * 1.2 * u, (y0 + yE) / 2, x0 - side * 1.6 * u, y0 + 1.2 * u);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,240,220,0.3)'; ctx.lineWidth = 0.8 * u; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx - 3.6 * u, yy - 13.6 * u); ctx.quadraticCurveTo(sx, yy - 14.9 * u, sx + 3.2 * u, yy - 13.4 * u); ctx.stroke();
  }

  if (hero) {
    drawHeroFace(ctx, sx, yy, u, pal);
  } else {
  // румянец
  ctx.save(); ctx.globalCompositeOperation = 'multiply';
  for (const bx of [-1, 1]) {
    const blushG = ctx.createRadialGradient(sx + bx * 3.3 * u, yy - 4.3 * u, 0, sx + bx * 3.3 * u, yy - 4.3 * u, 1.9 * u);
    blushG.addColorStop(0, 'rgba(255,160,150,0.28)'); blushG.addColorStop(1, 'rgba(255,160,150,0)');
    ctx.fillStyle = blushG;
    ctx.beginPath(); ctx.ellipse(sx + bx * 3.3 * u, yy - 4.3 * u, 1.9 * u, 1.3 * u, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // брови
  ctx.strokeStyle = shade(pal.hair, -0.2); ctx.lineWidth = 1 * u; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx - 3.6 * u, yy - 9 * u); ctx.quadraticCurveTo(sx - 2.2 * u, yy - 9.6 * u, sx - 1 * u, yy - 9 * u); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(sx + 1 * u, yy - 9 * u); ctx.quadraticCurveTo(sx + 2.2 * u, yy - 9.6 * u, sx + 3.6 * u, yy - 9 * u); ctx.stroke();

  // глаза NPC — с радужкой-градиентом и двойным бликом
  for (const ex of [-2.4, 2.4]) {
    const eg = ctx.createRadialGradient(sx + ex * u, yy - 6.6 * u, 0, sx + ex * u, yy - 6.5 * u, 1.7 * u);
    eg.addColorStop(0, '#ffffff'); eg.addColorStop(1, '#eaecef');
    ctx.fillStyle = eg;
    ctx.beginPath(); ctx.ellipse(sx + ex * u, yy - 6.5 * u, 1.7 * u, 1.4 * u, 0, 0, Math.PI * 2); ctx.fill();
    const ig = ctx.createRadialGradient(sx + ex * u, yy - 6.5 * u, 0.15 * u, sx + ex * u, yy - 6.5 * u, 1 * u);
    ig.addColorStop(0, shade(pal.hair, 0.25)); ig.addColorStop(0.6, shade(pal.hair, -0.1)); ig.addColorStop(1, shade(pal.hair, -0.35));
    ctx.fillStyle = ig;
    ctx.beginPath(); ctx.arc(sx + ex * u, yy - 6.5 * u, 1 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a1210';
    ctx.beginPath(); ctx.arc(sx + ex * u, yy - 6.5 * u, 0.5 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(sx + ex * u - 0.45 * u, yy - 7 * u, 0.42 * u, 0, Math.PI * 2); ctx.fill();
  }

  // нос — мягкая тень-штрих
  ctx.strokeStyle = shade(pal.skin, -0.2); ctx.lineWidth = 0.65 * u; ctx.lineCap = 'round'; ctx.globalAlpha = 0.8;
  ctx.beginPath(); ctx.moveTo(sx, yy - 5.6 * u); ctx.quadraticCurveTo(sx + 0.6 * u, yy - 4.4 * u, sx, yy - 4 * u); ctx.stroke();
  ctx.globalAlpha = 1;

  // улыбка
  ctx.strokeStyle = shade(pal.skin, -0.3); ctx.lineWidth = 0.9 * u; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(sx, yy - 2.6 * u, 1.9 * u, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke();
  }

  // значок разговора — с мягким фоном
  // у героини — сбоку от головы и поменьше, чтобы не закрывать лицо и веночек
  const bk = hero ? 0.72 : 1;
  const bx = hero ? sx + 9.6 * u : sx;
  const floatY = hero ? yy - 12 * u - (1 + Math.sin(phase)) * 1.2 * u
                      : yy - 14 * u - (1 + Math.sin(phase)) * 1.5 * u;
  softShadow(ctx, bx, floatY + T * 0.05 * bk, T * 0.26 * bk, T * 0.15 * bk, 0.12);
  const bubbleG = ctx.createRadialGradient(bx - T * 0.06 * bk, floatY - T * 0.06 * bk, 0, bx, floatY, T * 0.26 * bk);
  bubbleG.addColorStop(0, '#ffffff'); bubbleG.addColorStop(1, '#f0eee8');
  ctx.fillStyle = bubbleG;
  ctx.beginPath(); ctx.arc(bx, floatY, T * 0.24 * bk, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(100,150,200,0.4)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(bx, floatY, T * 0.24 * bk, 0, Math.PI * 2); ctx.stroke();
  ctx.font = `${Math.round(T * 0.38 * bk)}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('💬', bx, floatY);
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

// ---------- дерево ----------
