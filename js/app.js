// ============================================================
//  Linguenita — оркестратор 2D-мира
// ============================================================
import * as store from './store.js';
import { createWorld } from './world.js';
import { LOCATIONS, FORMATS, activeFormats, pickWords, isNew, makeDialogue, getCards, wordLabel } from './locations.js';
import * as srs from './srs.js';
import { speak } from './audio.js';
import { runIntro, runGame, runDialogue } from './minigames.js';
import { avatarSVG, COSMETICS, UPGRADES } from './avatar.js';

const LANG_OPTIONS = [
  { code: 'es', flag: '🇪🇸', name: 'Испанский', sub: 'español' },
  { code: 'en', flag: '🇺🇸', name: 'Английский', sub: 'English (American)' },
  { code: 'de', flag: '🇩🇪', name: 'Немецкий', sub: 'Deutsch' },
  { code: 'ko', flag: '🇰🇷', name: 'Корейский', sub: '한국어' },
  { code: 'zh', flag: '🇨🇳', name: 'Китайский', sub: '中文 (упрощённый)' },
];

const $ = (s, r = document) => r.querySelector(s);
const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild; };

let world = null;
const gameRotation = {};

// ---------- HUD ----------
function hud() {
  const g = store.getGame();
  const xp = store.xpProgress(g.xp);
  $('#hud').innerHTML = `
    <div class="hud-left">
      <img src="./icons/icon.svg" class="brand-logo" alt="">
      <div class="hud-lvl"><span>⭐ ${g.level}</span><div class="hud-xp-bar"><i style="width:${xp.pct}%"></i></div></div>
    </div>
    <div class="hud-right">
      <span class="hud-chip">🪙 ${g.coins}</span>
      <span class="hud-chip ${g.streak > 0 ? 'fire' : ''}">🔥 ${g.streak}</span>
      <button class="hud-ic" id="btnShop">🛍️</button>
      <button class="hud-ic" id="btnSettings">⚙️</button>
    </div>`;
  $('#btnShop').onclick = () => openOverlay(screenShop);
  $('#btnSettings').onclick = () => openOverlay(screenSettings);
}

// ---------- мир ----------
function showAction(nearby) {
  const b = $('#actionBtn');
  if (nearby) { b.textContent = nearby.label; b.classList.remove('hidden'); }
  else b.classList.add('hidden');
}

async function enterLocation(loc) {
  if (loc.id === 'casino') { await enterCasino(); return; }
  world.pause(); $('#actionBtn').classList.add('hidden');
  try {
    const cards = pickWords(loc.themes, 6);
    if (!cards.length) { toast('Здесь сейчас нечего повторять 👌'); return; }
    const fresh = cards.filter(isNew);
    if (fresh.length) await runIntro(fresh);
    const games = loc.easy || activeFormats();
    const idx = (gameRotation[loc.id] || 0) % games.length;
    gameRotation[loc.id] = idx + 1;
    const res = await runGame(games[idx], cards);
    store.markStudied(); hud();
    summary(loc, res);
  } finally { world.resume(); }
}

async function talkNPC(npc) {
  world.pause(); $('#actionBtn').classList.add('hidden');
  try {
    const dlg = makeDialogue();
    const res = await runDialogue(dlg);
    store.markStudied(); hud();
    const BIEN = { es: '¡Bien!', en: 'Well done!', de: 'Gut!', ko: '잘했어요!', zh: '很好！' };
    if (res.coins) toast(`${res.correct ? '✓ ' + (BIEN[store.getGame().lang] || '✓') : 'Почти!'} +${res.coins} 🪙`);
  } finally { world.resume(); }
}

const todayKey = () => store.todayKey();
function isChestOpen(id) { return store.getGame().openedChests[id] === todayKey(); }

async function openChest(chest) {
  world.pause(); $('#actionBtn').classList.add('hidden');
  try {
    if (chest.secret) {
      const code = prompt('🔒 Введи секретный код:');
      if (code === '1805') {
        store.addRewards(20000, 0);
        store.save(); hud();
        toast('🎊 +20 000 🪙');
      } else if (code !== null) {
        toast('❌ Неверный код');
      }
      return;
    }
    const loc = LOCATIONS[(Math.random() * LOCATIONS.length) | 0];
    const fmts = activeFormats();
    const fmt = fmts[(Math.random() * fmts.length) | 0];
    const cards = pickWords(loc.themes, 5);
    if (!cards.length) { toast('Сундук пока пуст 🙂'); return; }
    toast(`🎁 Сундук: ${loc.name}`);
    const fresh = cards.filter(isNew); if (fresh.length) await runIntro(fresh);
    const res = await runGame(fmt, cards);
    const bonus = 12 + (res.correct || 0) * 2;
    store.addRewards(bonus, 6);
    store.getGame().openedChests[chest.id] = todayKey();
    store.markStudied(); store.save(); hud();
    summary({ name: 'Сундук 🎁', emoji: '🎁' }, { total: res.total, correct: res.correct, coins: (res.coins || 0) + bonus });
  } finally { world.resume(); }
}

function summary(loc, res) {
  const acc = res.total ? Math.round((res.correct / res.total) * 100) : 0;
  const ov = el(`<div class="mg-overlay"><div class="mg-card">
    <div class="done2">
      <div class="done2-emoji">${loc.emoji}</div>
      <h2>${loc.name}</h2>
      <div class="done2-stats">
        <div><b>${res.total}</b><span>слов</span></div>
        <div><b>${acc}%</b><span>точность</span></div>
        <div><b>+${res.coins}</b><span>монет 🪙</span></div>
      </div>
      <button class="mg-btn" id="done2Btn">Дальше</button>
    </div></div></div>`);
  document.body.appendChild(ov);
  ov.querySelector('#done2Btn').onclick = () => ov.remove();
}

// ---------- оверлеи (магазин / настройки) ----------
function openOverlay(renderFn) {
  world && world.pause();
  const ov = $('#overlay'); ov.classList.remove('hidden'); ov.replaceChildren();
  renderFn(ov);
}
function closeOverlay() {
  const ov = $('#overlay'); ov.classList.add('hidden'); ov.replaceChildren();
  if (world) { world.setLook(store.getGame().avatar); world.resume(); }
}

// ---------- МАГАЗИН ----------
let shopTab = 'avatar';
function screenShop(ov) {
  const g = store.getGame();
  const tabs = [['avatar', '🧑 Персонаж'], ['boost', '⚡ Улучшения']];
  let body = '';
  if (shopTab === 'avatar') {
    const cats = [...new Set(COSMETICS.map(i => i.cat))];
    const groups = cats.map(cat => {
      const items = COSMETICS.filter(i => i.cat === cat).map(i => shopItemHTML(i, {
        owned: store.owns(i.id), equipped: g.avatar[i.slot] === i.val, coins: g.coins,
      })).join('');
      return `<div class="shop-cat">${cat}</div><div class="shop-grid">${items}</div>`;
    }).join('');
    body = `<div class="avatar-preview">${avatarSVG(g.avatar)}</div>${groups}`;
  } else {
    body = `<p class="screen-lead">Улучшения за монеты 🪙</p><div class="upgrade-list">${UPGRADES.map(u => upgradeHTML(u, g)).join('')}</div>`;
  }
  const scr = el(`<div class="screen shop-screen">
    <div class="ov-head"><button class="ov-back" id="ovBack">‹ Назад</button><h2 class="screen-title">🛍️ Магазин</h2><div class="shop-coins">🪙 ${g.coins}</div></div>
    <div class="shop-tabs">${tabs.map(([k, n]) => `<button class="shop-tab ${shopTab === k ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('')}</div>
    <div class="shop-body">${body}</div>
  </div>`);
  ov.replaceChildren(scr);
  $('#ovBack').onclick = closeOverlay;
  scr.querySelectorAll('.shop-tab').forEach(b => b.onclick = () => { shopTab = b.dataset.tab; screenShop(ov); });
  scr.querySelectorAll('.shop-item[data-buy]').forEach(b => b.onclick = () => { buyCosmetic(b.dataset.buy); screenShop(ov); });
  scr.querySelectorAll('.upgrade-buy').forEach(b => b.onclick = () => { buyUpgrade(b.dataset.up); screenShop(ov); });
}
function shopItemHTML(i, { owned, equipped, coins }) {
  const can = owned || coins >= i.cost;
  const tag = equipped ? '<span class="si-tag eq">✓ надето</span>'
    : owned ? '<span class="si-tag own">надеть</span>'
      : `<span class="si-tag ${can ? '' : 'no'}">🪙 ${i.cost}</span>`;
  return `<button class="shop-item ${equipped ? 'equipped' : ''} ${!can && !owned ? 'locked' : ''}" data-buy="${i.id}">
    <span class="si-emoji">${i.emoji || '🎴'}</span><span class="si-name">${i.name}</span>${tag}</button>`;
}
function upgradeHTML(u, g) {
  let status = '', actionable = true;
  if (u.type === 'hint') { if (g.boosts.hint) { status = 'куплено'; actionable = false; } }
  else if (u.type === 'freeze') { status = `есть: ${g.boosts.freezes}/${u.max}`; if (g.boosts.freezes >= u.max) actionable = false; }
  else if (u.type === 'newPerDay') { status = g.boosts.extraNewPerDay ? `сейчас +${g.boosts.extraNewPerDay}/день` : ''; }
  else if (u.type === 'double') { status = g.boosts.doubleLeft ? `активно: ${g.boosts.doubleLeft} карт` : ''; }
  const can = actionable && g.coins >= u.cost;
  return `<div class="upgrade-row"><span class="up-emoji">${u.emoji}</span>
    <span class="up-mid"><span class="up-name">${u.name}</span><span class="up-desc">${u.desc}</span>${status ? `<span class="up-status">${status}</span>` : ''}</span>
    <button class="upgrade-buy ${!can ? 'dis' : ''}" data-up="${u.id}" ${!actionable ? 'disabled' : ''}>${!actionable ? '✓' : `🪙 ${u.cost}`}</button></div>`;
}
function buyCosmetic(id) {
  const g = store.getGame(); const c = COSMETICS.find(x => x.id === id); if (!c) return;
  if (store.owns(id)) { store.setAvatarPart(c.slot, c.val); return; }
  if (!store.spend(c.cost)) { toast('Не хватает монет 🪙'); return; }
  store.addOwned(id); store.setAvatarPart(c.slot, c.val); store.save(); hud(); toast('✨ Куплено и надето!');
}
function buyUpgrade(id) {
  const g = store.getGame(); const u = UPGRADES.find(x => x.id === id); if (!u) return;
  if (u.type === 'hint' && g.boosts.hint) return;
  if (u.type === 'freeze' && g.boosts.freezes >= u.max) { toast('Максимум заморозок'); return; }
  if (!store.spend(u.cost)) { toast('Не хватает монет 🪙'); return; }
  if (u.type === 'newPerDay') g.boosts.extraNewPerDay += 5;
  else if (u.type === 'freeze') g.boosts.freezes += 1;
  else if (u.type === 'hint') g.boosts.hint = true;
  else if (u.type === 'double') g.boosts.doubleLeft += 10;
  store.save(); hud(); toast('⚡ Улучшение активно!');
}

// ---------- НАСТРОЙКИ ----------
function screenSettings(ov) {
  const g = store.getGame();
  const curLang = LANG_OPTIONS.find(l => l.code === g.lang) || LANG_OPTIONS[0];
  const voiceTestPhrases = { es: 'hola, ¿qué tal?', en: 'Hello, how are you?', de: 'Hallo, wie geht es dir?' };
  const scr = el(`<div class="screen settings-screen">
    <div class="ov-head"><button class="ov-back" id="ovBack">‹ Назад</button><h2 class="screen-title">⚙️ Настройки</h2><div></div></div>
    <div class="set-row"><label>🌍 Язык для изучения</label><div class="seg lang-seg">
      ${LANG_OPTIONS.map(l => `<button class="seg-btn ${g.lang === l.code ? 'on' : ''}" data-lang="${l.code}">${l.flag} ${l.name}</button>`).join('')}
    </div></div>
    <div class="set-row"><label>🔊 Озвучка слов</label><button class="toggle ${g.settings.sound ? 'on' : ''}" id="tSound"><span></span></button></div>
    <div class="set-row"><label>🎙️ Голос носителя</label><div class="seg">
      <button class="seg-btn ${g.settings.voice !== 'male' ? 'on' : ''}" data-voice="female">♀ Женский</button>
      <button class="seg-btn ${g.settings.voice === 'male' ? 'on' : ''}" data-voice="male">♂ Мужской</button></div></div>
    <div class="set-row"><label>🧍 Персонаж</label><div class="seg">
      <button class="seg-btn ${g.avatar.gender !== 'm' ? 'on' : ''}" data-gender="f">👧 Девочка</button>
      <button class="seg-btn ${g.avatar.gender === 'm' ? 'on' : ''}" data-gender="m">👦 Мальчик</button></div></div>
    <div class="set-row col"><label>🆕 Новых слов в день (база): <b id="npdVal">${g.newPerDay}</b></label>
      <input type="range" min="5" max="40" step="5" value="${g.newPerDay}" id="npd">
      ${g.boosts.extraNewPerDay ? `<span class="set-note">+${g.boosts.extraNewPerDay} из магазина · итого ${store.effectiveNewPerDay()}/день</span>` : ''}</div>
    <div class="set-stats">
      <div><b>${g.bestStreak}</b><span>рекорд 🔥</span></div>
      <div><b>${g.daysStudied}</b><span>дней</span></div>
      <div><b>${store.xpProgress(g.xp).lvl}</b><span>уровень ⭐</span></div>
    </div>
    <div class="sync-section">
      <div class="sync-title">☁️ Синхронизация прогресса</div>
      <p class="screen-lead">Скопируй код и вставь на другом устройстве чтобы перенести прогресс.</p>
      <textarea class="sync-code" id="syncCode" readonly rows="3">${store.syncExport()}</textarea>
      <div class="sync-btns">
        <button class="mg-btn" id="syncCopy">📋 Копировать код</button>
        <button class="mg-btn ghost" id="syncImportBtn">📥 Вставить код</button>
      </div>
    </div>
    <button class="btn btn-ghost" id="resetBtn">Сбросить весь прогресс</button>
    <p class="screen-lead small">Данные хранятся в этом браузере. Используй синхронизацию чтобы делиться прогрессом.</p>
  </div>`);
  ov.replaceChildren(scr);
  $('#ovBack').onclick = closeOverlay;
  $('#tSound').onclick = () => { g.settings.sound = !g.settings.sound; store.save(); $('#tSound').classList.toggle('on'); };
  scr.querySelectorAll('.seg-btn[data-lang]').forEach(b => b.onclick = () => {
    g.lang = b.dataset.lang; store.save();
    scr.querySelectorAll('.seg-btn[data-lang]').forEach(x => x.classList.toggle('on', x === b));
    toast(`Язык: ${LANG_OPTIONS.find(l => l.code === b.dataset.lang)?.name}`);
  });
  scr.querySelectorAll('.seg-btn[data-voice]').forEach(b => b.onclick = () => {
    g.settings.voice = b.dataset.voice; store.save();
    scr.querySelectorAll('.seg-btn[data-voice]').forEach(x => x.classList.toggle('on', x === b));
    import('./audio.js').then(a => a.previewVoice());
  });
  scr.querySelectorAll('.seg-btn[data-gender]').forEach(b => b.onclick = () => {
    const gd = b.dataset.gender;
    store.setAvatarPart('gender', gd);
    if (gd === 'm') { store.setAvatarPart('shirt', '#3a6ea5'); store.setAvatarPart('hairStyle', 'short'); store.addOwned('shirt_blue'); store.addOwned('style_short'); }
    else { store.setAvatarPart('shirt', '#e07aa8'); store.setAvatarPart('hairStyle', 'curly'); }
    scr.querySelectorAll('.seg-btn[data-gender]').forEach(x => x.classList.toggle('on', x === b));
    if (world) world.setLook(store.getGame().avatar);
  });
  $('#npd').oninput = (e) => { g.newPerDay = Number(e.target.value); $('#npdVal').textContent = g.newPerDay; store.save(); };
  $('#syncCopy').onclick = () => { navigator.clipboard.writeText($('#syncCode').value).then(() => toast('Код скопирован!')).catch(() => { $('#syncCode').select(); document.execCommand('copy'); toast('Код скопирован!'); }); };
  $('#syncImportBtn').onclick = () => {
    const code = prompt('Вставь код синхронизации:');
    if (!code) return;
    if (store.syncImport(code)) { toast('✅ Прогресс загружен!'); hud(); screenSettings(ov); }
    else toast('❌ Неверный код');
  };
  $('#resetBtn').onclick = () => { if (confirm('Сбросить весь прогресс?')) { store.reset(); hud(); closeOverlay(); toast('Прогресс сброшен'); } };
}

// ---------- выбор языка (при первом запуске) ----------
function showLangPicker() {
  world && world.pause();
  const ov = el(`<div class="mg-overlay"><div class="mg-card"><div class="lp">
    <h2>Что изучаем?</h2>
    <p class="screen-lead">Выбери язык для изучения. Сменить можно в настройках.</p>
    <div class="lp-list">
      ${LANG_OPTIONS.map(l => `<button class="lp-opt" data-lang="${l.code}">
        <span class="lp-flag">${l.flag}</span>
        <span class="lp-name">${l.name}</span>
        <span class="lp-sub">${l.sub}</span>
      </button>`).join('')}
    </div></div></div></div>`);
  document.body.appendChild(ov);
  ov.querySelectorAll('.lp-opt').forEach(b => b.onclick = () => {
    store.getGame().lang = b.dataset.lang;
    store.save();
    ov.remove();
    if (!store.getGame().pickedGender) showGenderPicker();
    else { world && world.resume(); }
  });
}

// ---------- выбор персонажа (мальчик/девочка) ----------
function showGenderPicker() {
  world && world.pause();
  const av = store.getGame().avatar;
  const ov = el(`<div class="mg-overlay"><div class="mg-card"><div class="gp">
    <h2>Кто ты?</h2>
    <p class="screen-lead">Выбери персонажа — потом наряжаешь в магазине. Сменить можно в настройках.</p>
    <div class="gp-row">
      <button class="gp-opt" data-g="f"><div class="gp-av">${avatarSVG({ ...av, gender: 'f', shirt: '#e07aa8' })}</div><span>👧 Девочка</span></button>
      <button class="gp-opt" data-g="m"><div class="gp-av">${avatarSVG({ ...av, gender: 'm', shirt: '#3a6ea5', hairStyle: 'short' })}</div><span>👦 Мальчик</span></button>
    </div></div></div></div>`);
  document.body.appendChild(ov);
  ov.querySelectorAll('.gp-opt').forEach(b => b.onclick = () => {
    const g = b.dataset.g;
    store.setAvatarPart('gender', g);
    if (g === 'm') { store.setAvatarPart('shirt', '#3a6ea5'); store.setAvatarPart('hairStyle', 'short'); store.addOwned('shirt_blue'); store.addOwned('style_short'); }
    store.getGame().pickedGender = true; store.save();
    world && world.setLook(store.getGame().avatar); hud();
    ov.remove();
    runTutorial();
  });
}

// ---------- Обучение ----------
const TUTORIAL_STEPS = [
  {
    emoji: '👋',
    text: 'Привет! Я — Полина, и помогу тебе выучить язык играючи. Начнём с небольшой экскурсии по моему студенческому городку!',
  },
  {
    emoji: '🏛️',
    text: 'Подходи к зданиям и нажимай «Взаимодействовать» — внутри тебя ждут задания и новые слова.',
    highlight: 'buildings',
  },
  {
    emoji: '💬',
    text: 'Горожане охотно поболтают! Подойди к персонажу и нажми кнопку внизу.',
    highlight: 'npc',
  },
  {
    emoji: '🎁',
    text: 'Ищи сундуки и особые объекты по всему городу — они скрывают приятные сюрпризы.',
    highlight: 'chest',
  },
  {
    emoji: '🛍️',
    text: 'Зарабатывай монеты 🪙 за ответы и трать их в магазине на новые образы.',
    highlight: 'shop',
  },
  {
    emoji: '🎯',
    text: 'Твоя цель — играючи выучить язык. Исследуй город, общайся с жителями и не забывай заходить каждый день. Удачи! 🌟',
  },
];

function runTutorial() {
  world && world.pause();
  return new Promise(resolve => {
    let step = 0;

    const ayaSVG = `<svg viewBox="0 0 80 98" width="80" height="98" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="polHair" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#e6c58f"/><stop offset="0.55" stop-color="#c9a06a"/><stop offset="1" stop-color="#a77f4e"/>
        </linearGradient>
        <linearGradient id="polHairBack" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#c9a06a"/><stop offset="1" stop-color="#94703f"/>
        </linearGradient>
        <radialGradient id="polSkin" cx="0.45" cy="0.42" r="0.65">
          <stop offset="0" stop-color="#fff1e4"/><stop offset="0.7" stop-color="#fbdcc4"/><stop offset="1" stop-color="#f1c4a3"/>
        </radialGradient>
        <linearGradient id="polNeck" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#ebbd9c"/><stop offset="1" stop-color="#f8d8bf"/>
        </linearGradient>
        <radialGradient id="polBlush" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stop-color="#ff9aa8" stop-opacity="0.55"/><stop offset="1" stop-color="#ff9aa8" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="polIris" cx="0.5" cy="0.38" r="0.6">
          <stop offset="0" stop-color="#8fc8f0"/><stop offset="0.6" stop-color="#4a8fd0"/><stop offset="1" stop-color="#2a5f9e"/>
        </radialGradient>
        <linearGradient id="polDress" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#c8e2f6"/><stop offset="1" stop-color="#9cc6ea"/>
        </linearGradient>
        <linearGradient id="polLips" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#ec8f9f"/><stop offset="1" stop-color="#f7aab5"/>
        </linearGradient>
        <filter id="polSoft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="0.6"/></filter>
        <filter id="polShade" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.4"/></filter>
        <clipPath id="polEyeL"><path d="M28 48.2 Q32.6 43.4 37.6 47.6 Q37 51.6 32.6 51.9 Q29.4 51.4 28 48.2 Z"/></clipPath>
        <clipPath id="polEyeR"><path d="M52 48.2 Q47.4 43.4 42.4 47.6 Q43 51.6 47.4 51.9 Q50.6 51.4 52 48.2 Z"/></clipPath>
      </defs>
      <!-- волосы за спиной -->
      <path d="M22 34 Q16 52 17 72 Q17 86 22 94 Q30 90 30 80 L30 50 Z" fill="url(#polHairBack)"/>
      <path d="M58 34 Q64 52 63 72 Q63 86 58 94 Q50 90 50 80 L50 50 Z" fill="url(#polHairBack)"/>
      <ellipse cx="40" cy="38" rx="20" ry="19" fill="url(#polHairBack)"/>
      <!-- платье -->
      <path d="M20 98 Q19 80 27 75 Q33 72 40 74 Q47 72 53 75 Q61 80 60 98 Z" fill="url(#polDress)"/>
      <path d="M31 73.5 Q40 82 49 73.5" stroke="#fff6ee" stroke-width="2.4" fill="none" stroke-linecap="round" opacity="0.9"/>
      <circle cx="36" cy="88" r="1.1" fill="#fff" opacity="0.6"/><circle cx="45" cy="92" r="1.1" fill="#fff" opacity="0.6"/><circle cx="29" cy="93" r="1" fill="#fff" opacity="0.55"/><circle cx="52" cy="86" r="1" fill="#fff" opacity="0.55"/>
      <!-- шея -->
      <path d="M35 62 L35 73 Q40 77 45 73 L45 62 Z" fill="url(#polNeck)"/>
      <ellipse cx="40" cy="66" rx="3" ry="2" fill="#d89f7e" opacity="0.45" filter="url(#polShade)"/>
      <!-- голова -->
      <path d="M24 44 Q24 30 40 29 Q56 30 56 44 Q56 57 48 63.5 Q44 66.5 40 66.5 Q36 66.5 32 63.5 Q24 57 24 44 Z" fill="url(#polSkin)"/>
      <!-- передние пряди по плечам -->
      <path d="M25 38 Q19 52 21 66 Q22.5 76 19 87 Q24 86 26.5 80 Q28 84 27 89 Q31 84 30 74 Q29.5 62 28.5 50 Z" fill="url(#polHair)"/>
      <path d="M55 38 Q61 52 59 66 Q57.5 76 61 87 Q56 86 53.5 80 Q52 84 53 89 Q49 84 50 74 Q50.5 62 51.5 50 Z" fill="url(#polHair)"/>
      <!-- верх волос, пробор и чёлка набок -->
      <path d="M23.5 48 Q20 23 40 20.5 Q60 21.5 56.5 48 Q55.5 38 51 33 Q46 30 35 26.5 Q31 34 26 38 Q24 42 23.5 48 Z" fill="url(#polHair)"/>
      <path d="M35 26 Q38 35 50 37.5 Q54 39 56 44 Q57 33 50 28 Q43 24.5 35 26 Z" fill="url(#polHair)"/>
      <path d="M35 26 Q32 33 27 37.5 Q30 31 33 26.5 Z" fill="#b48a55" opacity="0.5"/>
      <!-- блики на волосах -->
      <path d="M27 29 Q31 23.5 36 22.8" stroke="#fbe9c4" stroke-width="1.5" fill="none" stroke-linecap="round" opacity="0.8" filter="url(#polSoft)"/>
      <path d="M41 23 Q48 23.5 53 28" stroke="#fbe9c4" stroke-width="1.5" fill="none" stroke-linecap="round" opacity="0.8" filter="url(#polSoft)"/>
      <path d="M40 30 Q45 34.5 51 35.5" stroke="#f6dfb2" stroke-width="0.9" fill="none" stroke-linecap="round" opacity="0.6"/>
      <!-- веночек -->
      <ellipse cx="25.6" cy="30.5" rx="1.6" ry="0.75" fill="#9cc79a" transform="rotate(-50 25.6 30.5)"/>
      <ellipse cx="30.3" cy="25.6" rx="1.5" ry="0.7" fill="#9cc79a" transform="rotate(-30 30.3 25.6)"/>
      <circle cx="27.6" cy="28.4" r="2.2" fill="#f9c6d3"/><circle cx="27.6" cy="28.4" r="0.8" fill="#f6d98c"/>
      <circle cx="32.4" cy="24.6" r="1.8" fill="#fffaf6"/><circle cx="32.4" cy="24.6" r="0.7" fill="#f6d98c"/>
      <circle cx="24.3" cy="33" r="1.6" fill="#cfe4fa"/><circle cx="24.3" cy="33" r="0.6" fill="#f6d98c"/>
      <!-- брови -->
      <path d="M28.6 42.4 Q32 40.6 35.8 41.8" stroke="#c19a68" stroke-width="0.9" fill="none" stroke-linecap="round"/>
      <path d="M44.2 41.8 Q48 40.6 51.4 42.4" stroke="#c19a68" stroke-width="0.9" fill="none" stroke-linecap="round"/>
      <!-- глаза -->
      <path d="M28 48.2 Q32.6 43.4 37.6 47.6 Q37 51.6 32.6 51.9 Q29.4 51.4 28 48.2 Z" fill="#fffdfb"/>
      <path d="M52 48.2 Q47.4 43.4 42.4 47.6 Q43 51.6 47.4 51.9 Q50.6 51.4 52 48.2 Z" fill="#fffdfb"/>
      <g clip-path="url(#polEyeL)"><circle cx="33" cy="48.4" r="3.3" fill="url(#polIris)"/><circle cx="33" cy="48.6" r="1.35" fill="#1d3557"/><ellipse cx="33" cy="45.6" rx="4" ry="1.1" fill="#2a4f80" opacity="0.25"/></g>
      <g clip-path="url(#polEyeR)"><circle cx="47" cy="48.4" r="3.3" fill="url(#polIris)"/><circle cx="47" cy="48.6" r="1.35" fill="#1d3557"/><ellipse cx="47" cy="45.6" rx="4" ry="1.1" fill="#2a4f80" opacity="0.25"/></g>
      <circle cx="34.1" cy="47.5" r="1.05" fill="#fff"/><circle cx="31.9" cy="49.8" r="0.5" fill="#fff" opacity="0.9"/>
      <circle cx="48.1" cy="47.5" r="1.05" fill="#fff"/><circle cx="45.9" cy="49.8" r="0.5" fill="#fff" opacity="0.9"/>
      <!-- верхние веки с ресницами (одна линия) -->
      <path d="M37.8 47.9 Q33 43.2 28.3 47.4 Q27.4 47.6 26.6 47 Q27.4 48.2 27.9 48.6 Q32.8 44.9 37.8 47.9 Z" fill="#7a5634" stroke="#7a5634" stroke-width="0.35" stroke-linejoin="round"/>
      <path d="M42.2 47.9 Q47 43.2 51.7 47.4 Q52.6 47.6 53.4 47 Q52.6 48.2 52.1 48.6 Q47.2 44.9 42.2 47.9 Z" fill="#7a5634" stroke="#7a5634" stroke-width="0.35" stroke-linejoin="round"/>
      <path d="M29.6 50.6 Q32.8 52.6 36.6 50.3" stroke="#c99a7a" stroke-width="0.45" fill="none" stroke-linecap="round" opacity="0.6"/>
      <path d="M43.4 50.3 Q47.2 52.6 50.4 50.6" stroke="#c99a7a" stroke-width="0.45" fill="none" stroke-linecap="round" opacity="0.6"/>
      <!-- нос -->
      <path d="M40.6 53 Q41.3 55.2 40.3 56.3" stroke="#e0a988" stroke-width="0.6" fill="none" stroke-linecap="round" opacity="0.6"/>
      <ellipse cx="40" cy="56.8" rx="1.5" ry="0.6" fill="#e7ab8c" opacity="0.35" filter="url(#polSoft)"/>
      <!-- румянец -->
      <ellipse cx="29.5" cy="54.6" rx="4.4" ry="2.8" fill="url(#polBlush)"/>
      <ellipse cx="50.5" cy="54.6" rx="4.4" ry="2.8" fill="url(#polBlush)"/>
      <!-- губы, лёгкая улыбка -->
      <path d="M37.2 59.8 Q38.8 59.1 40 59.6 Q41.2 59.1 42.8 59.8 Q40 62.6 37.2 59.8 Z" fill="url(#polLips)"/>
      <path d="M36.4 59.5 Q40 61.4 43.6 59.5" stroke="#d26f84" stroke-width="0.55" fill="none" stroke-linecap="round"/>
      <ellipse cx="40.5" cy="61" rx="0.9" ry="0.3" fill="#fff" opacity="0.45"/>
      </svg>`;

    const highlights = {
      buildings: '🏛️ Здания — подойди к двери',
      npc: '💬 Персонажи — подойди и поговори',
      chest: '🎁 Сундуки — ищи по всему городу',
      shop: '🛍️ Магазин — кнопка в правом верхнем углу',
    };

    const render = () => {
      const s = TUTORIAL_STEPS[step];
      const isLast = step === TUTORIAL_STEPS.length - 1;
      const dots = TUTORIAL_STEPS.map((_, i) =>
        `<span class="tut-dot ${i === step ? 'on' : ''}"></span>`).join('');

      ov.querySelector('.tut-inner').innerHTML = `
        <div class="tut-aya">${ayaSVG}</div>
        <div class="tut-name">Полина</div>
        <div class="tut-bubble">
          <div class="tut-emoji">${s.emoji}</div>
          <p class="tut-text">${s.text}</p>
          ${s.highlight ? `<div class="tut-hint">👆 ${highlights[s.highlight]}</div>` : ''}
        </div>
        <div class="tut-dots">${dots}</div>
        <div class="tut-btns">
          ${step > 0 ? '<button class="tut-back">‹ Назад</button>' : '<div></div>'}
          <button class="tut-next ${isLast ? 'last' : ''}">${isLast ? 'Поехали! 🚀' : 'Далее ›'}</button>
        </div>
        ${step === 0 ? '<button class="tut-skip">Пропустить</button>' : ''}
      `;

      ov.querySelector('.tut-next').onclick = () => {
        if (isLast) { finish(); } else { step++; render(); }
      };
      const back = ov.querySelector('.tut-back');
      if (back) back.onclick = () => { step--; render(); };
      const skip = ov.querySelector('.tut-skip');
      if (skip) skip.onclick = finish;
    };

    const finish = () => {
      ov.remove();
      world && world.resume();
      resolve();
    };

    const ov = el(`<div class="tut-overlay"><div class="tut-card"><div class="tut-inner"></div></div></div>`);
    document.body.appendChild(ov);
    render();
  });
}

// ---------- Ая (секретный NPC) ----------
async function talkAya() {
  world.pause(); $('#actionBtn').classList.add('hidden');
  try {
    const g = store.getGame();
    const dayKey = store.todayKey();
    if (g.ayaGiftDay === dayKey) {
      toast('🌸 Полина улыбается, но бонус уже дала сегодня!');
      return;
    }
    await new Promise((resolve) => {
      const ov = el(`<div class="mg-overlay"><div class="mg-card"><div class="mg-intro" style="text-align:center;padding:2rem 1.5rem">
        <div style="font-size:3.5rem;margin-bottom:.5rem">🌸</div>
        <h2 style="margin:.25rem 0;font-size:1.4rem">Полина</h2>
        <div style="font-size:1.1rem;margin:1rem 0;color:var(--c-text)">Подарок от Полины!</div>
        <div style="font-size:2.5rem;font-weight:700;color:#e6b800">🪙 +50</div>
        <button class="mg-btn" id="ayaOk" style="margin-top:1.5rem">Спасибо! 😊</button>
      </div></div></div>`);
      document.body.appendChild(ov);
      ov.querySelector('#ayaOk').onclick = () => { ov.remove(); resolve(); };
    });
    g.ayaGiftDay = dayKey;
    store.addRewards(50, 0);
    store.save(); hud();
    toast('🌸 +50 🪙 от Полины!');
  } finally { world.resume(); }
}

// ---------- Ежедневная тренировка (деревянная табличка) ----------
const DAILY_N = 20;
const dShuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

function pickDailyWords(n) {
  const CARDS = getCards();
  const now = Date.now();
  const fresh = [], due = [], rest = [];
  for (const c of CARDS) {
    const st = store.getCardState(c.id);
    if (!st.seen) fresh.push(c);
    else if (st.due <= now) due.push(c);
    else rest.push(c);
  }
  const pick = dShuffle(fresh).slice(0, n);
  for (const c of dShuffle(due)) { if (pick.length >= n) break; pick.push(c); }
  for (const c of dShuffle(rest)) { if (pick.length >= n) break; pick.push(c); }
  return pick;
}

function isDailyDone() { return store.getGame().dailyDone === store.todayKey(); }

async function runDaily() {
  world.pause(); $('#actionBtn').classList.add('hidden');
  try {
    const g = store.getGame();
    const today = store.todayKey();
    // набор слов дня фиксируется на день и на язык
    if (!g.daily || g.daily.day !== today || g.daily.lang !== g.lang) {
      g.daily = { day: today, lang: g.lang, ids: pickDailyWords(DAILY_N).map(c => c.id) };
      store.save();
    }
    const CARDS = getCards();
    const words = g.daily.ids.map(id => CARDS.find(c => c.id === id)).filter(Boolean);
    if (words.length < 4) { toast('Пока мало слов — загляни завтра 👌'); return; }
    const repeat = isDailyDone();
    if (!(await dailyIntro(words.length, repeat))) return;
    if (!(await dailyFlashcards(words))) return;
    for (let round = 1; round <= 3; round++) {
      if (!(await dailyQuizRound(words, round))) return;
    }
    if (!repeat) {
      // отметить слова в SRS как изученные (без дневного лимита новых)
      const now = Date.now();
      for (const c of words) {
        const st = store.getCardState(c.id);
        if (!st.seen) { const { st: ns } = srs.grade(st, 'good', now); store.setCardState(c.id, ns); }
      }
      g.dailyDone = today;
      store.addRewards(80, 50);
      store.markStudied(); store.save(); hud();
    }
    await dailyFinish(repeat);
  } finally { world.resume(); }
}

function dailyIntro(n, repeat) {
  return new Promise((resolve) => {
    const ov = el(`<div class="mg-overlay"><div class="mg-card"><div class="mg-intro" style="text-align:center;padding:1.8rem 1.4rem">
      <div style="font-size:3rem">🪧</div>
      <h2 style="margin:.4rem 0">Ежедневные слова</h2>
      <p style="color:var(--c-text);margin:.6rem 0 1rem">${repeat
        ? 'Сегодня уже пройдено ✅ Можно повторить ещё раз — награды не будет, но памяти полезно!'
        : `${n} слов на сегодня. Сначала карточки: смотри и переворачивай. Потом 3 круга закрепления — пока всё не запомнишь. Награда: +80 🪙 +50 ⭐`}</p>
      <button class="mg-btn" id="dGo">${repeat ? 'Повторить' : 'Начать!'}</button>
      <button class="mg-btn ghost" id="dLater" style="margin-top:.5rem">Позже</button>
    </div></div></div>`);
    document.body.appendChild(ov);
    ov.querySelector('#dGo').onclick = () => { ov.remove(); resolve(true); };
    ov.querySelector('#dLater').onclick = () => { ov.remove(); resolve(false); };
  });
}

// Фаза 1: карточки — русское слово, тап → перевод
function dailyFlashcards(words) {
  return new Promise((resolve) => {
    let i = 0, flipped = false;
    const ov = el(`<div class="mg-overlay"><div class="mg-card">
      <div class="mg-top"><button class="mg-x">✕</button><div class="mg-title">Карточки</div><div class="mg-prog"></div></div>
      <div class="mg-body"></div></div></div>`);
    document.body.appendChild(ov);
    ov.querySelector('.mg-x').onclick = () => { ov.remove(); resolve(false); };
    const body = ov.querySelector('.mg-body');
    const render = () => {
      const c = words[i];
      ov.querySelector('.mg-prog').textContent = `${i + 1}/${words.length}`;
      body.replaceChildren(el(`<div class="mg-intro" style="text-align:center">
        <div id="dCard" style="cursor:pointer;border:2px solid var(--c-line,#e5d9c5);border-radius:16px;padding:1.6rem 1rem;margin:.4rem 0;min-height:9.5rem;display:flex;flex-direction:column;justify-content:center;gap:.4rem">
          ${flipped
            ? `<div class="mg-es" style="font-size:1.6rem">${wordLabel(c)} <button class="mg-speak" id="dSay">🔊</button></div>
               <div class="mg-emoji" style="font-size:2rem">${c.emoji}</div>
               <div class="mg-ex" style="font-size:.9rem"><span>${c.exEs}</span><br><em>${c.exRu}</em></div>`
            : `<div class="mg-ru" style="font-size:1.5rem;font-weight:700">${c.ru}</div>
               <div class="mg-emoji" style="font-size:2rem">${c.emoji}</div>
               <div style="color:var(--c-muted,#999);font-size:.85rem">Нажми на карточку — увидишь перевод</div>`}
        </div>
        ${flipped ? `<button class="mg-btn" id="dNext">${i < words.length - 1 ? 'Дальше →' : 'К закреплению!'}</button>` : ''}
      </div>`));
      const card = body.querySelector('#dCard');
      if (!flipped) card.onclick = () => { flipped = true; render(); speak(words[i].es); };
      else {
        const say = body.querySelector('#dSay'); if (say) say.onclick = (e) => { e.stopPropagation(); speak(c.es); };
        card.onclick = null;
        body.querySelector('#dNext').onclick = () => {
          i++; flipped = false;
          if (i < words.length) render();
          else { ov.remove(); resolve(true); }
        };
      }
    };
    render();
  });
}

// Фазы 2-4: круг закрепления — слово на изучаемом языке + 3 русских варианта.
// Ошибся — слово вернётся в конец круга, пока не ответишь верно.
function dailyQuizRound(words, round) {
  return new Promise((resolve) => {
    let queue = dShuffle(words);
    let total = queue.length, done = 0;
    const ov = el(`<div class="mg-overlay"><div class="mg-card">
      <div class="mg-top"><button class="mg-x">✕</button><div class="mg-title">Круг ${round}/3</div><div class="mg-prog"></div></div>
      <div class="mg-body"></div></div></div>`);
    document.body.appendChild(ov);
    ov.querySelector('.mg-x').onclick = () => { ov.remove(); resolve(false); };
    const body = ov.querySelector('.mg-body');
    const step = () => {
      if (!queue.length) { ov.remove(); return resolve(true); }
      const c = queue[0];
      ov.querySelector('.mg-prog').textContent = `${done}/${total}`;
      const distr = dShuffle(words.filter(w => w !== c && w.ru !== c.ru)).slice(0, 2).map(w => w.ru);
      const opts = dShuffle([c.ru, ...distr]);
      body.replaceChildren(el(`<div class="mg-quiz">
        <div class="mg-es" style="font-size:1.5rem;text-align:center">${wordLabel(c)} <button class="mg-speak" id="dSay">🔊</button></div>
        <div class="mg-q">Что это значит?</div>
        <div class="mg-opts">${opts.map(o => `<button class="mg-opt" data-v="${encodeURIComponent(o)}">${o}</button>`).join('')}</div>
      </div>`));
      body.querySelector('#dSay').onclick = () => speak(c.es);
      speak(c.es);
      body.querySelectorAll('.mg-opt').forEach(b => b.onclick = () => {
        const ok = decodeURIComponent(b.dataset.v) === c.ru;
        body.querySelectorAll('.mg-opt').forEach(x => { x.disabled = true; if (decodeURIComponent(x.dataset.v) === c.ru) x.classList.add('right'); });
        if (!ok) b.classList.add('wrong');
        queue.shift();
        if (ok) done++;
        else queue.push(c); // не запомнил — вернётся в конце круга
        setTimeout(step, ok ? 550 : 1100);
      });
    };
    step();
  });
}

function dailyFinish(repeat) {
  return new Promise((resolve) => {
    const ov = el(`<div class="mg-overlay"><div class="mg-card"><div class="mg-intro" style="text-align:center;padding:1.8rem 1.4rem">
      <div style="font-size:3rem">🎉</div>
      <h2 style="margin:.4rem 0">${repeat ? 'Отличное повторение!' : 'Все 3 круга пройдены!'}</h2>
      <p style="color:var(--c-text)">${repeat ? 'Слова закрепились ещё лучше.' : 'Награда: <b>+80 🪙 +50 ⭐</b><br>Приходи завтра за новыми словами!'}</p>
      <button class="mg-btn" id="dOk">Ура!</button>
    </div></div></div>`);
    document.body.appendChild(ov);
    ov.querySelector('#dOk').onclick = () => { ov.remove(); resolve(); };
  });
}

// ---------- памятники / декорации ----------
async function talkMonument(mon) {
  world.pause(); $('#actionBtn').classList.add('hidden');
  try {
    const cards = pickWords([mon.region], 8);
    if (!cards.length) { toast('...'); return; }
    const card = cards[(Math.random() * cards.length) | 0];
    const wrong = cards.filter(c => c !== card).slice(0, 2).map(c => c.ru);
    if (wrong.length < 2) { toast('Не хватает слов для задания'); return; }
    const opts = [...wrong, card.ru].sort(() => Math.random() - 0.5);
    const coins = await new Promise(resolve => {
      const ov = el(`<div class="mg-overlay"><div class="mg-card"><div class="mg-quiz" style="text-align:center;padding:1.5rem">
        <div style="font-size:1.8rem;margin-bottom:.5rem">${mon.label}</div>
        <div style="font-size:1.4rem;font-weight:700;margin:.75rem 0">${card.es}</div>
        <div style="font-size:2rem">${card.emoji}</div>
        <div class="mg-q" style="margin:.75rem 0">Что это значит?</div>
        <div class="mg-opts">${opts.map(o => `<button class="mg-opt" data-v="${encodeURIComponent(o)}">${o}</button>`).join('')}</div>
      </div></div></div>`);
      document.body.appendChild(ov);
      ov.querySelectorAll('.mg-opt').forEach(b => b.onclick = () => {
        const ok = decodeURIComponent(b.dataset.v) === card.ru;
        ov.querySelectorAll('.mg-opt').forEach(x => { x.disabled = true; if (decodeURIComponent(x.dataset.v) === card.ru) x.classList.add('right'); });
        if (!ok) b.classList.add('wrong');
        setTimeout(() => { ov.remove(); resolve(ok ? 2 : 1); }, ok ? 900 : 1100);
      });
    });
    store.addRewards(coins, 0); store.save(); hud();
    toast(`${coins === 2 ? '✓ ' : ''}+${coins} 🪙`);
  } finally { world.resume(); }
}

// ---------- казино ----------
async function enterCasino() {
  world.pause(); $('#actionBtn').classList.add('hidden');
  try {
    const COST = 5;
    const g = store.getGame();
    if (g.coins < COST) { toast(`Нужно хотя бы ${COST} 🪙`); return; }

    const SYMS = ['🍒','🍋','🍊','🍇','⭐'];
    function spin() { return SYMS[(Math.random() * SYMS.length) | 0]; }
    function outcome() {
      const r = Math.random() * 100;
      if (r < 1.5)  return { reels: ['⭐','⭐','⭐'], coins: 20, label: '🎉 ДЖЕКПОТ!' };
      if (r < 8.5)  { const s = SYMS[(Math.random()*4)|0]; return { reels: [s,s,s], coins: 15, label: '🏆 Три в ряд!' }; }
      if (r < 20.5) { const s = spin(); return { reels: ['⭐', s, '⭐'], coins: 10, label: '✨ Отлично!' }; }
      if (r < 45.5) { const s = spin(), b = spin(); return { reels: [s, s, b !== s ? b : SYMS[(SYMS.indexOf(b)+1)%5]], coins: 5, label: '👍 Неплохо!' }; }
      return { reels: [spin(), spin(), spin()], coins: 1 + (Math.random() < 0.5 ? 1 : 0), label: '🍀 Везунчик!' };
    }

    await new Promise(resolve => {
      const ov = el(`<div class="mg-overlay"><div class="mg-card cas-wrap">
        <div class="cas-title">🎰 Казино — ставка ${COST} 🪙</div>
        <div class="cas-reels">
          <div class="cas-reel" id="r0">🎰</div>
          <div class="cas-reel" id="r1">🎰</div>
          <div class="cas-reel" id="r2">🎰</div>
        </div>
        <div class="cas-result" id="casResult"></div>
        <div class="cas-btns">
          <button class="mg-btn" id="casPlay">Крутить 🎲 (−${COST} 🪙)</button>
          <button class="mg-btn cas-close" id="casClose">Выйти</button>
        </div>
      </div></div>`);
      document.body.appendChild(ov);

      let spinning = false;
      const play = async () => {
        if (spinning || store.getGame().coins < COST) { if (store.getGame().coins < COST) toast(`Нужно ${COST} 🪙`); return; }
        spinning = true;
        store.addRewards(-COST, 0); store.save(); hud();
        ov.querySelector('#casResult').textContent = '';

        const r0 = ov.querySelector('#r0'), r1 = ov.querySelector('#r1'), r2 = ov.querySelector('#r2');
        const res = outcome();
        // анимация
        let t = 0;
        const anim = setInterval(() => {
          t++;
          r0.textContent = spin();
          if (t > 6) r1.textContent = spin();
          if (t > 12) r2.textContent = spin();
          if (t > 18) {
            clearInterval(anim);
            r0.textContent = res.reels[0];
            r1.textContent = res.reels[1];
            r2.textContent = res.reels[2];
            store.addRewards(res.coins, 0); store.save(); hud();
            ov.querySelector('#casResult').textContent = `${res.label} +${res.coins} 🪙`;
            spinning = false;
          }
        }, 80);
      };

      ov.querySelector('#casPlay').onclick = play;
      ov.querySelector('#casClose').onclick = () => { ov.remove(); resolve(); };
    });
  } finally { world.resume(); }
}

// ---------- тост ----------
function toast(msg) {
  const t = el(`<div class="toast">${msg}</div>`); document.body.appendChild(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 1900);
}

// ---------- старт ----------
function init() {
  const used = store.checkStreakBreak(); store.save();
  hud();
  world = createWorld($('#game'), store.getGame().avatar, {
    onNearby: showAction, onEnter: enterLocation, onTalk: talkNPC, onChest: openChest, isChestOpen, onAya: talkAya, onMonument: talkMonument, onDaily: runDaily, isDailyDone,
  });
  world.attachJoystick($('#joystick'), $('#joynub'));
  $('#actionBtn').onclick = () => world.interact();
  if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    window.__dev = { enterLocation, talkNPC, openChest, LOCATIONS, world, runDaily };
  }
  if (!store.getGame().lang) showLangPicker();
  else if (!store.getGame().pickedGender) showGenderPicker();
  else runTutorial();
  if (used > 0) setTimeout(() => toast(`🧊 Заморозка спасла серию (×${used})`), 700);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
}
document.addEventListener('DOMContentLoaded', init);
