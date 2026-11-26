// Общие хелперы отрисовки (стиль «Акварель»)
// ============================================================
//  Улучшенная отрисовка мира на canvas
// ============================================================

// Скруглённый прямоугольник — полифил для старых браузеров
export function rr(ctx, x, y, w, h, r) {
  if (typeof r === 'number') r = [r, r, r, r];
  const [tl, tr, br, bl] = r;
  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
  ctx.lineTo(x + w, y + h - br);
  ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  ctx.lineTo(x + bl, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
  ctx.lineTo(x, y + tl);
  ctx.quadraticCurveTo(x, y, x + tl, y);
  ctx.closePath();
}

export function fillRR(ctx, x, y, w, h, r, color) {
  ctx.fillStyle = color;
  rr(ctx, x, y, w, h, r);
  ctx.fill();
}

// мягкая «размытая» тень — радиальный градиент вместо плоского эллипса.
// Тёплый коричневый тон вместо нейтрально-чёрного — акварельные тени никогда не серые.
export function softShadow(ctx, sx, sy, rx, ry, alpha) {
  if (alpha === undefined) alpha = 0.22;
  ctx.save();
  ctx.translate(sx, sy); ctx.scale(1, ry / rx); ctx.translate(-sx, -sy);
  const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, rx);
  g.addColorStop(0, `rgba(80,50,26,${alpha})`);
  g.addColorStop(0.65, `rgba(80,50,26,${alpha * 0.5})`);
  g.addColorStop(1, 'rgba(80,50,26,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(sx, sy, rx, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// тонкий блик-обводка по верхнему краю формы — премиальный rim-light приём
export function rimLight(ctx, drawPath, alpha) {
  ctx.save();
  ctx.strokeStyle = `rgba(255,255,255,${alpha === undefined ? 0.22 : alpha})`;
  ctx.lineWidth = 1;
  drawPath();
  ctx.stroke();
  ctx.restore();
}

// детерминированный псевдослучайный хэш по тайлу — чтобы текстура травы не мерцала между кадрами
export function tileHash(tx, ty, salt) {
  let h = (tx * 374761393 + ty * 668265263 + salt * 97531) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ---------- земля ----------
export function shade(color, amt) {
  // принимает и '#rrggbb', и свой же вывод 'rgb(r,g,b)' — можно шейдить повторно
  let r, g, b;
  const rgbMatch = color.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
  if (rgbMatch) {
    r = +rgbMatch[1]; g = +rgbMatch[2]; b = +rgbMatch[3];
  } else {
    const c = color.replace('#', '');
    r = parseInt(c.slice(0, 2), 16); g = parseInt(c.slice(2, 4), 16); b = parseInt(c.slice(4, 6), 16);
  }
  r = Math.max(0, Math.min(255, Math.round(r + amt * 255)));
  g = Math.max(0, Math.min(255, Math.round(g + amt * 255)));
  b = Math.max(0, Math.min(255, Math.round(b + amt * 255)));
  return `rgb(${r},${g},${b})`;
}

// деревянная табличка «Ежедневно»
