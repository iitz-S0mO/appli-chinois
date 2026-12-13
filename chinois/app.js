// =====================================================
//  Sauvegarde (localStorage)
// =====================================================
const SAVE_KEY = 'chinois-app-v1';

const DEFAULT_STATE = {
  coins: 30,
  sfx: true,          // effets sonores activés
  showFr: true,       // traduction visible dans les dialogues
  showPy: true,       // pinyin visible dans les dialogues
  dialogs: {},        // scènes terminées : { cafe: { perfect: true } }
  oral: {},           // conversations orales terminées : { cafe: { perfect: true } }
  oralText: false,
  speechRate: 1,
  stories: {},        // mini-histoires terminées
  storyFr: false,     // traduction visible dans les mini-histoires      // vitesse des voix : 1, 0.75 ou 0.5    // afficher le texte chinois du personnage dans les conversations orales
  lessons: {},        // leçons terminées : { pronoms: { perfect: true } }
  streak: 0,
  lastDay: null,
  mastery: {},        // { '人': 0..5 }
  stats: { answered: 0, correct: 0, written: 0 },
  owned: ['theme:encre', 'font:sans', 'ink:noir', 'mascot:panda'],
  equipped: { theme: 'encre', font: 'sans', ink: 'noir', mascot: 'panda' },
};

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (saved) return { ...structuredClone(DEFAULT_STATE), ...saved };
  } catch (e) { /* sauvegarde illisible : on repart de zéro */ }
  return structuredClone(DEFAULT_STATE);
}

let state = loadState();
const save = () => localStorage.setItem(SAVE_KEY, JSON.stringify(state));

// =====================================================
//  Outils
// =====================================================
const $ = (sel, root = document) => root.querySelector(sel);
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const pick = (arr, n) => shuffle(arr).slice(0, n);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const coinHTML = (n) => `<span class="price"><span class="coin-icon">¥</span>${n}</span>`;

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 1800);
}

// ---------- Animations bonne / mauvaise réponse ----------
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Paillettes qui explosent depuis le centre d'un élément
function celebrate(el) {
  if (reduceMotion()) return;
  const r = el.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  const accent = getComputedStyle(document.body).getPropertyValue('--accent').trim();
  const colors = [accent, '#ffffff', '#ffd54a', '#ff8fc7', '#7fe7ff', '#b98cff'];
  for (let i = 0; i < 34; i++) {
    const p = document.createElement('span');
    const star = Math.random() < 0.4;
    p.className = 'sparkle' + (star ? ' star' : '');
    if (star) p.textContent = Math.random() < 0.5 ? '✦' : '★';
    const angle = Math.random() * Math.PI * 2;
    const dist = 60 + Math.random() * 110;
    const vars = {
      '--x': cx + 'px', '--y': cy + 'px',
      '--dx': Math.cos(angle) * dist + 'px',
      '--dy': Math.sin(angle) * dist - 20 + 'px', // légèrement vers le haut
      '--s': (star ? 12 + Math.random() * 12 : 4 + Math.random() * 6) + 'px',
      '--c': colors[Math.floor(Math.random() * colors.length)],
      '--r': (Math.random() * 360 - 180) + 'deg',
      '--d': (0.6 + Math.random() * 0.5) + 's',
    };
    for (const [k, v] of Object.entries(vars)) p.style.setProperty(k, v);
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 1200);
  }
}

// La mascotte équipée surgit en bas à droite pour te féliciter
const CHEERS = [
  { h: '太棒了！', p: 'tài bàng le', m: 'Génial !' },
  { h: '很好！', p: 'hěn hǎo', m: 'Très bien !' },
  { h: '对了！', p: 'duì le', m: 'C’est ça !' },
  { h: '加油！', p: 'jiāyóu', m: 'Continue !' },
  { h: '厉害！', p: 'lìhai', m: 'Trop fort !' },
];
// Fait repartir la mascotte (appelé par Continuer, la réponse suivante, quitter…)
function dismissCheer() {
  document.querySelectorAll('.cheer:not(.leaving)').forEach((x) => {
    x.classList.add('leaving');
    setTimeout(() => x.remove(), 260);
  });
}

function mascotCheer() {
  document.querySelectorAll('.cheer').forEach((x) => x.remove());
  const c = CHEERS[Math.floor(Math.random() * CHEERS.length)];
  const el = document.createElement('div');
  el.className = 'cheer';
  el.innerHTML = `
    <div class="cheer-bubble"><b class="zh">${c.h}</b><small>${c.p} · ${c.m}</small></div>
    <div class="cheer-mascot">${mascotHTML(currentMascot())}</div>`;
  document.body.appendChild(el); // elle reste jusqu'à dismissCheer()
}

// Voile rouge en haut de l'écran avec des traits sombres qui tombent (style manga)
function shame() {
  if (reduceMotion()) return;
  document.querySelectorAll('.shame').forEach((s) => s.remove());
  const o = document.createElement('div');
  o.className = 'shame';
  for (let i = 0; i < 34; i++) {
    const l = document.createElement('span');
    l.className = 'shame-line';
    l.style.setProperty('--x', (i / 34) * 100 + Math.random() * 2 + '%');
    l.style.setProperty('--w', 1.5 + Math.random() * 2.5 + 'px');
    l.style.setProperty('--h', 14 + Math.random() * 30 + 'vh');
    l.style.setProperty('--delay', Math.random() * 0.25 + 's');
    o.appendChild(l);
  }
  document.body.appendChild(o);
  setTimeout(() => o.remove(), 1700);
}

// ---------- Effets sonores (fabriqués par le navigateur, sans fichier audio) ----------
let audioCtx = null;
function getAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

// Une note courte qui s'éteint
function tone(ctx, { freq, start, dur, type = 'sine', vol = 0.2, slideTo = null, vibrato = 0 }) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
  if (vibrato) {
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 7;
    lfoGain.gain.value = vibrato;
    lfo.connect(lfoGain).connect(osc.frequency);
    lfo.start(start);
    lfo.stop(start + dur);
  }
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(vol, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + dur + 0.05);
}

// Petit « pchhh » de bruit filtré, pour l'explosion
function burst(ctx, start, { dur = 0.25, vol = 0.25, freq = 3500 } = {}) {
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = 0.8;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(start);
}

// Bonne réponse : petite explosion + carillon qui monte
function playWin() {
  if (!state.sfx) return;
  const ctx = getAudio();
  const t = ctx.currentTime + 0.01;
  burst(ctx, t, { dur: 0.3, vol: 0.3, freq: 4000 });
  [1046.5, 1318.5, 1568, 2093].forEach((f, i) =>
    tone(ctx, { freq: f, start: t + 0.03 + i * 0.06, dur: 0.35, type: 'triangle', vol: 0.14 }));
  // scintillement
  for (let i = 0; i < 6; i++) {
    tone(ctx, { freq: 2500 + Math.random() * 2500, start: t + 0.2 + i * 0.045, dur: 0.12, vol: 0.04 });
  }
}

// Mauvaise réponse : « womp womp » triste qui descend
function playLose() {
  if (!state.sfx) return;
  const ctx = getAudio();
  const t = ctx.currentTime + 0.01;
  tone(ctx, { freq: 233, start: t, dur: 0.22, type: 'sawtooth', vol: 0.09 });
  tone(ctx, { freq: 220, start: t + 0.24, dur: 0.22, type: 'sawtooth', vol: 0.09 });
  tone(ctx, { freq: 208, slideTo: 150, start: t + 0.48, dur: 0.6, type: 'sawtooth', vol: 0.1, vibrato: 6 });
}

// Prononciation :
// 1) voix chinoise installée sur l'ordinateur si elle existe,
// 2) sinon voix en ligne (Google Traduction) — nécessite internet.
const hasTTS = 'speechSynthesis' in window;
let zhVoice = null;
function findZhVoice() {
  if (!hasTTS) return;
  zhVoice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().replace('_', '-').startsWith('zh')) || null;
}
if (hasTTS) {
  findZhVoice();
  speechSynthesis.addEventListener('voiceschanged', findZhVoice);
}

let currentAudio = null;
let endCurrent = null; // termine la promesse de la prononciation en cours

// Prononciations enregistrées avec l'appli (audio/*.mp3) : marchent sans voix chinoise installée
const audioKey = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); };
const hasAudioFile = (text) => typeof AUDIO_FILES !== 'undefined' && AUDIO_FILES.has(audioKey(text));

// Les sons sont rangés en 16 paquets (audio/0.json … audio/f.json), chargés à la demande
const audioPacks = {};
const loadPack = (k) => (audioPacks[k] ||= fetch(`audio/${k}.json`).then((r) => r.json()).catch(() => { delete audioPacks[k]; return {}; }));

// Un seul lecteur réutilisé : sur iPhone, il est « débloqué » au premier toucher,
// ce qui permet ensuite de lancer un son même après un chargement.
const audioEl = new Audio();
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
document.addEventListener('pointerdown', function unlock() {
  document.removeEventListener('pointerdown', unlock, true);
  if (audioEl.src) return;
  audioEl.src = SILENCE;
  audioEl.play().catch(() => {});
}, true);

function speakFile(text, done) {
  const key = audioKey(text);
  const token = (speakFile.token = {});
  loadPack(key[0]).then((pack) => {
    if (speakFile.token !== token || !endCurrent) return; // une autre prononciation a pris la place
    if (!pack[key]) { speakOnline(text, done); return; }
    currentAudio = audioEl;
    audioEl.src = 'data:audio/mpeg;base64,' + pack[key];
    audioEl.playbackRate = state.speechRate || 1;
    audioEl.defaultPlaybackRate = state.speechRate || 1;
    currentAudio.onended = done;
    currentAudio.onerror = done;
    currentAudio.play().catch(() => { toast('Touche 🔊 pour écouter'); done(); });
  });
}

function speakOnline(text, done) {
  const url = 'https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=zh-CN&ttsspeed=0.6&q=' + encodeURIComponent(text);
  currentAudio = new Audio(url);
  currentAudio.onended = done;
  currentAudio.onerror = done;
  currentAudio.playbackRate = state.speechRate || 1;
  currentAudio.play().catch(() => { toast('Son indisponible : vérifie ta connexion internet'); done(); });
}

// Prononce le texte ; la promesse se termine quand c'est fini (ou au bout de 8 s max)
function speak(text) {
  if (endCurrent) endCurrent();
  if (currentAudio) currentAudio.pause();
  if (hasTTS) speechSynthesis.cancel();
  return new Promise((resolve) => {
    let finished = false;
    const done = () => { if (!finished) { finished = true; endCurrent = null; resolve(); } };
    endCurrent = done;
    setTimeout(done, 8000 / (state.speechRate || 1));
    if (!zhVoice) findZhVoice();
    if (!zhVoice) { if (hasAudioFile(text)) speakFile(text, done); else speakOnline(text, done); return; }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = zhVoice.lang;
    u.voice = zhVoice;
    u.rate = 0.8 * (state.speechRate || 1);
    u.onend = done;
    u.onerror = done;
    speechSynthesis.speak(u);
  });
}

// =====================================================
//  Pièces, série de jours, en-tête
// =====================================================
function todayStr(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

function touchStreak() {
  const today = todayStr();
  if (state.lastDay === today) return;
  state.streak = state.lastDay === todayStr(-1) ? state.streak + 1 : 1;
  state.lastDay = today;
}

function addCoins(n) {
  if (n <= 0) return;
  state.coins += n;
  touchStreak();
  save();
  renderHeader();
  const c = $('#coins');
  c.classList.remove('bump');
  void c.offsetWidth;
  c.classList.add('bump');
}

function renderHeader() {
  $('#coin-count').textContent = state.coins;
  // si la série est cassée (dernier jour avant hier), on l'affiche à 0
  const alive = state.lastDay === todayStr() || state.lastDay === todayStr(-1);
  const s = alive ? state.streak : 0;
  $('#streak').textContent = `🔥 ${s} jour${s > 1 ? 's' : ''} d’affilée`;
  $('#mascot').innerHTML = mascotHTML(currentMascot());
  $('#sfx-btn').textContent = state.sfx ? '🔔' : '🔕';
  $('#sfx-btn').title = state.sfx ? 'Couper les effets sonores' : 'Activer les effets sonores';
}

$('#sfx-btn').addEventListener('click', () => {
  state.sfx = !state.sfx;
  save();
  renderHeader();
  toast(state.sfx ? 'Effets sonores activés' : 'Effets sonores coupés');
});

// Mascotte : une image si elle existe, sinon l'emoji
const currentMascot = () => SHOP.mascots.find((m) => m.id === state.equipped.mascot);
function mascotHTML(m) {
  if (!m.img) return m.emoji;
  return `<img class="mascot-img" src="${m.img}" alt="${esc(m.name)}" onerror="this.replaceWith(document.createTextNode('${m.emoji}'))">`;
}

// Décor de la mascotte : grands éléments dans deux coins + petits éléments
// qui flottent ou tombent doucement le long des bords de l'écran
function renderDecor() {
  let layer = $('#decor');
  if (!layer) {
    layer = document.createElement('div');
    layer.id = 'decor';
    layer.setAttribute('aria-hidden', 'true');
    document.body.prepend(layer);
  }
  const d = currentMascot().decor;
  if (!d) { layer.innerHTML = ''; return; }
  const rand = (a, b) => a + Math.random() * (b - a);
  let html = `
    <span class="decor-big" style="left:-14px;bottom:calc(var(--nav-h) - 10px);--rot:-12deg">${d.big}</span>
    <span class="decor-big" style="right:-14px;top:70px;--rot:168deg">${d.big}</span>`;
  for (let i = 0; i < 14; i++) {
    const left = i % 2 === 0;                       // alternance bord gauche / bord droit
    const x = left ? rand(1, 11) : rand(89, 99);
    const falling = i % 3 === 0;                    // un sur trois tombe lentement
    const style = [
      `${left ? 'left' : 'right'}:${(left ? x : 100 - x).toFixed(1)}%`,
      `top:${falling ? -8 : rand(12, 85).toFixed(1)}%`,
      `font-size:${rand(16, 30).toFixed(0)}px`,
      `--rot:${rand(-30, 30).toFixed(0)}deg`,
      `animation-duration:${(falling ? rand(14, 24) : rand(4, 8)).toFixed(1)}s`,
      `animation-delay:-${rand(0, 20).toFixed(1)}s`,
    ].join(';');
    html += `<span class="decor-small ${falling ? 'fall' : 'float'}" style="${style}">${d.small[i % d.small.length]}</span>`;
  }
  layer.innerHTML = html;
}

// Applique les cosmétiques équipés
function applyCosmetics() {
  document.body.dataset.theme = state.equipped.theme;
  const font = SHOP.fonts.find((f) => f.id === state.equipped.font);
  document.documentElement.style.setProperty('--zh-font', font.family);
  renderHeader();
  renderDecor();
}

// =====================================================
//  Onglets
// =====================================================
const TABS = ['exercices', 'symboles', 'shop'];
let currentTab = 'exercices';

function showTab(name) {
  dismissCheer();
  currentTab = name;
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.page === name));
  document.querySelectorAll('.page').forEach((p) => p.classList.toggle('active', p.id === 'page-' + name));
  moveIndicator();
  RENDER[name]();
  window.scrollTo(0, 0);
}

function moveIndicator() {
  const tab = $(`.tab[data-page="${currentTab}"]`);
  const bar = $('.tabbar');
  bar.style.setProperty('--ind-x', tab.offsetLeft + 'px');
  bar.style.setProperty('--ind-w', tab.offsetWidth + 'px');
}

document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => showTab(t.dataset.page)));
window.addEventListener('resize', moveIndicator);

// =====================================================
//  Moteur de quiz (QCM)
// =====================================================
// question = { label, promptType: 'zh'|'text'|'audio', prompt, speakText,
//              options: [string], answer: string, optionsZh: bool, item: {h,p,m} }
function runQuiz(page, questions, { onAnswer, onQuit, onFinish }) {
  dismissCheer();
  let i = 0;
  let correct = 0;

  function renderQuestion() {
    const q = questions[i];
    let promptHTML;
    if (q.promptType === 'zh') promptHTML = `<div class="big-zh zh ${q.prompt.length > 4 ? 'long' : ''}">${q.tappable ? tappableZh(q.prompt) : esc(q.prompt)}</div>`;
    else if (q.promptType === 'audio') promptHTML = `<button class="speak-btn" id="q-speak" aria-label="Écouter">🔊</button><div class="muted" style="font-size:13px;margin-top:8px">Appuie pour réécouter</div>`;
    else promptHTML = `<div class="big-text">${esc(q.prompt)}</div>`;

    page.innerHTML = `
      <div class="quiz-head">
        <button class="icon-btn" id="q-quit" aria-label="Quitter">✕</button>
        <div class="progress"><div style="width:${(i / questions.length) * 100}%"></div></div>
        <span class="muted" style="font-size:13px">${i + 1}/${questions.length}</span>
      </div>
      <div class="quiz-label">${esc(q.label)}</div>
      <div class="prompt">${promptHTML}</div>
      <div class="options">
        ${q.options.map((o) => `<button class="option ${q.optionsZh ? 'zh' : ''}" data-v="${esc(o)}">${esc(o)}</button>`).join('')}
      </div>
      <div id="q-feedback"></div>`;

    $('#q-quit', page).onclick = onQuit;
    if (q.promptType === 'audio') {
      $('#q-speak', page).onclick = () => speak(q.speakText);
      setTimeout(() => speak(q.speakText), 250);
    }
    page.querySelectorAll('.option').forEach((btn) => (btn.onclick = () => answer(btn)));
  }

  function answer(btn) {
    const q = questions[i];
    const ok = btn.dataset.v === q.answer;
    if (ok) correct++;
    page.querySelectorAll('.option').forEach((b) => {
      b.disabled = true;
      if (b.dataset.v === q.answer) b.classList.add('correct');
      b.insertAdjacentHTML('beforeend', optionHint(q, b.dataset.v));
    });
    if (ok) { celebrate(btn); playWin(); mascotCheer(); }
    else { btn.classList.add('wrong'); shame(); playLose(); }
    onAnswer(q, ok);

    $('#q-feedback', page).innerHTML = `
      <div class="feedback ${ok ? 'good' : 'bad'}">
        <div class="fb-zh zh">${esc(q.item.h)}</div>
        <div class="fb-info"><b>${ok ? 'Bravo ! +2' : 'Pas tout à fait…'}</b>${esc(q.item.p)} · ${esc(q.item.m)}</div>
        <button class="speak-btn small" id="fb-speak" aria-label="Écouter">🔊</button>
      </div>
      <button class="btn full" id="q-next" style="margin-top:12px">Continuer</button>`;
    $('.feedback', page).insertAdjacentHTML('afterend', breakdownHTML(q.item));
    if (q.tip) {
      $('.feedback', page).insertAdjacentHTML('afterend', `<div class="breakdown"><p class="bd-text">💡 ${esc(q.tip)}</p></div>`);
    }
    $('#q-feedback', page).querySelectorAll('[data-say]').forEach((t) => (t.onclick = () => speak(t.dataset.say)));
    $('#fb-speak', page).onclick = () => speak(q.item.h);
    $('#q-next', page).onclick = next;
    $('#q-next', page).focus();
  }

  function next() {
    dismissCheer();
    i++;
    if (i < questions.length) renderQuestion();
    else onFinish(correct, questions.length);
  }

  renderQuestion();
}

// Décomposition d'un mot : chaque caractère avec son sens + comment le mot est construit
const CHAR_DICT = Object.fromEntries([...STORY_CHARS, ...ORAL_CHARS, ...LESSON_CHARS, ...DIALOGUE_CHARS, ...EXTRA_CHARS, ...CHARS].map((c) => [c.h, c]));

// =====================================================
//  Caractères cliquables dans les scènes
// =====================================================
const WORD_DICT = Object.fromEntries([...STORY_WORDS, ...ORAL_WORDS, ...LESSON_WORDS, ...DIALOGUE_WORDS].map((w) => [w.h, w]));
const MAX_WORD = Math.max(...Object.keys(WORD_DICT).map((h) => h.length));

// Découpe une phrase en mots : on prend toujours le mot connu le plus long
function segment(text) {
  const parts = [];
  let i = 0;
  while (i < text.length) {
    let len = Math.min(MAX_WORD, text.length - i);
    while (len > 1 && !WORD_DICT[text.substr(i, len)]) len--;
    parts.push(text.substr(i, len));
    i += len;
  }
  return parts;
}

// Phrase chinoise où chaque caractère connu peut être touché
function tappableZh(text) {
  return segment(text).map((part) => {
    if (part.length === 1 && !CHAR_DICT[part]) return esc(part); // ponctuation
    const chars = [...part].map((ch) => `<span class="tap-char" data-c="${ch}" data-w="${part}">${ch}</span>`).join('');
    return `<span class="tap-word">${chars}</span>`;
  }).join('');
}

function openCharPopup(ch, word) {
  const c = CHAR_DICT[ch] || { h: ch, p: '', m: '' };
  const w = word.length > 1 ? WORD_DICT[word] : null;
  const explain = EXPLAIN[ch];
  $('#modal-body').innerHTML = `
    <div class="detail-zh zh" style="font-size:96px">${ch}</div>
    <div class="detail-py">${esc(c.p)}</div>
    <div class="detail-m">${esc(c.m)}</div>
    ${w ? `
      <div class="in-word">
        <div class="in-word-label">Dans cette phrase, il fait partie du mot :</div>
        <div class="in-word-main">
          <span class="zh">${[...w.h].map((x) => (x === ch ? `<mark>${x}</mark>` : x)).join('')}</span>
          <span><b>${esc(w.p)}</b><br>${esc(w.m)}</span>
        </div>
      </div>` : ''}
    ${explain ? `<p class="bd-text" style="margin:12px 0 0">💡 ${esc(explain)}</p>` : ''}
    <div class="row">
      <button class="btn ghost" id="cp-char">🔊 ${ch}</button>
      ${w ? `<button class="btn ghost" id="cp-word">🔊 ${w.h}</button>` : ''}
    </div>
    <div class="row"><button class="btn full" id="cp-close">Fermer</button></div>`;
  $('#cp-char').onclick = () => speak(ch);
  if (w) $('#cp-word').onclick = () => speak(w.h);
  $('#cp-close').onclick = closeModal;
  $('#modal').classList.add('open');
  speak(w ? w.h : ch);
}

// Un seul écouteur pour tous les caractères cliquables de la page Exercices
$('#page-exercices').addEventListener('click', (e) => {
  const el = e.target.closest('.tap-char');
  if (!el) return;
  e.stopPropagation(); // ne pas valider une réponse en touchant un caractère
  e.preventDefault();
  openCharPopup(el.dataset.c, el.dataset.w);
}, true);

function breakdownHTML(item) {
  const chars = [...new Set([...item.h])].filter((h) => CHAR_DICT[h]);
  const tiles = item.h.length > 1
    ? `<div class="bd-tiles">${chars.map((h) => `
        <button class="bd-tile" data-say="${h}" title="Écouter">
          <span class="zh">${h}</span>
          <b>${esc(CHAR_DICT[h].p)}</b>
          <small>${esc(CHAR_DICT[h].m)}</small>
        </button>`).join('')}</div>`
    : '';
  const explain = EXPLAIN[item.h] ? `<p class="bd-text">💡 ${esc(EXPLAIN[item.h])}</p>` : '';
  if (!tiles && !explain) return '';
  return `
    <div class="breakdown">
      <div class="bd-title">${item.h.length > 1 ? 'Comment le mot est fabriqué' : 'D’où vient ce caractère'}</div>
      ${tiles}${explain}
    </div>`;
}

// Petite ligne sous chaque réponse, une fois qu'on a répondu : ce que veut dire ce choix
function optionHint(q, value) {
  if (q.hints) return q.hints[value] ? `<span class="opt-hint">${esc(q.hints[value])}</span>` : '';
  if (!q.pool) return '';
  const it = q.pool.find((x) => x[q.key] === value);
  if (!it) return '';
  let txt;
  if (q.key === 'h') txt = `${esc(it.p)} · ${esc(it.m)}`;                       // caractère → pinyin + français
  else if (q.key === 'p') txt = `<span class="zh">${esc(it.h)}</span> · ${esc(it.m)}`; // pinyin → caractère + français
  else txt = `<span class="zh">${esc(it.h)}</span> · ${esc(it.p)}`;              // français → caractère + pinyin
  return `<span class="opt-hint">${txt}</span>`;
}

// Écran de fin de série
function renderResult(page, correct, total, earned, { onRetry, onBack }) {
  const ratio = correct / total;
  const emoji = ratio === 1 ? '🏆' : ratio >= 0.7 ? '🎉' : ratio >= 0.4 ? '💪' : '🌱';
  const title = ratio === 1 ? 'Parfait !' : ratio >= 0.7 ? 'Très bien !' : ratio >= 0.4 ? 'Pas mal !' : 'Continue, ça vient !';
  page.innerHTML = `
    <div class="result">
      <div class="result-emoji">${emoji}</div>
      <h2>${title}</h2>
      <p>${correct} bonne${correct > 1 ? 's' : ''} réponse${correct > 1 ? 's' : ''} sur ${total}</p>
      <div class="earned">+${earned} pièces</div>
      <button class="btn full" id="r-retry">Rejouer</button>
      <button class="btn ghost full" id="r-back">Retour</button>
    </div>`;
  $('#r-retry', page).onclick = onRetry;
  $('#r-back', page).onclick = onBack;
}

// Construit des options : la bonne réponse + 3 distracteurs différents
// « bonjour » et « bonjour (le matin) » ont le même sens de base :
// on ne les met jamais ensemble, sinon il y aurait deux bonnes réponses.
const coreMeaning = (m) => m.replace(/\s*\(.*?\)/g, '').trim().toLowerCase();

function makeOptions(pool, item, key) {
  const others = shuffle(pool.filter((x) =>
    x[key] !== item[key] &&
    coreMeaning(x.m) !== coreMeaning(item.m) &&
    x.p.replace(/\s/g, '') !== item.p.replace(/\s/g, '') // même prononciation (ex. 木 / 目 = mù)
  )).map((x) => x[key]);
  const uniq = [...new Set(others)].slice(0, 3);
  return shuffle([item[key], ...uniq]);
}

// =====================================================
//  Onglet EXERCICES
// =====================================================
const EXO_MODES = {
  vocab: {
    icon: '文', title: 'Vocabulaire', desc: 'Le mot en français → trouve-le en chinois',
    build: (w) => ({ label: 'Comment dit-on…', promptType: 'text', prompt: w.m, options: makeOptions(WORDS, w, 'h'), pool: WORDS, key: 'h', answer: w.h, optionsZh: true, item: w }),
  },
  sens: {
    icon: '？', title: 'Traduction', desc: 'Le mot en chinois → trouve sa signification',
    build: (w) => ({ label: 'Que veut dire…', promptType: 'zh', prompt: w.h, options: makeOptions(WORDS, w, 'm'), pool: WORDS, key: 'm', answer: w.m, item: w }),
  },
  pinyin: {
    icon: 'ā', title: 'Pinyin', desc: 'Retrouve la bonne prononciation écrite',
    build: (w) => ({ label: 'Quel est le pinyin de…', promptType: 'zh', prompt: w.h, options: makeOptions(WORDS, w, 'p'), pool: WORDS, key: 'p', answer: w.p, item: w }),
  },
  ecoute: {
    icon: '🔊', title: 'Écoute', desc: 'Écoute et choisis ce que tu entends',
    build: (w) => ({ label: 'Qu’est-ce que tu entends ?', promptType: 'audio', speakText: w.h, options: makeOptions(WORDS, w, 'h'), pool: WORDS, key: 'h', answer: w.h, optionsZh: true, item: w }),
  },
};

function startExercise(modeId) {
  const page = $('#page-exercices');
  const mode = modeId === 'mix' ? null : EXO_MODES[modeId];
  const modeIds = Object.keys(EXO_MODES);
  const questions = pick(WORDS, 10).map((w) => (mode || EXO_MODES[modeIds[Math.floor(Math.random() * modeIds.length)]]).build(w));
  let earned = 0;

  runQuiz(page, questions, {
    onAnswer: (q, ok) => {
      state.stats.answered++;
      if (ok) { state.stats.correct++; earned += 2; addCoins(2); } else save();
    },
    onQuit: () => RENDER.exercices(),
    onFinish: (correct, total) => {
      const bonus = 10 + (correct === total ? 10 : 0);
      earned += bonus;
      addCoins(bonus);
      renderResult(page, correct, total, earned, { onRetry: () => startExercise(modeId), onBack: () => RENDER.exercices() });
    },
  });
}

// Les catégories de la page Exercices
const EXO_CATEGORIES = [
  { icon: '📖', title: 'Les mots', sub: 'Apprendre le sens du vocabulaire', modes: ['vocab', 'sens'] },
  { icon: '👂', title: 'La prononciation', sub: 'Lire le pinyin et reconnaître les sons', modes: ['pinyin', 'ecoute'] },
];

function modeCard(id, m) {
  return `
    <button class="mode-card" data-mode="${id}">
      <div class="mode-icon zh">${m.icon}</div>
      <h3>${m.title}</h3>
      <p>${m.desc}</p>
      <span class="mode-reward">+2 par bonne réponse</span>
    </button>`;
}

function categoryHead(icon, title, sub) {
  return `
    <div class="cat-head">
      <span class="cat-icon">${icon}</span>
      <div><h2>${title}</h2><p>${sub}</p></div>
    </div>`;
}

function renderExercices() {
  dismissCheer();
  const page = $('#page-exercices');
  const { answered, correct, written } = state.stats;
  const rate = answered ? Math.round((correct / answered) * 100) : 0;
  const done = DIALOGUES.filter((d) => state.dialogs[d.id]).length;

  page.innerHTML = `
    <h1 class="page-title">Exercices</h1>
    <p class="page-sub">Choisis une catégorie et lance-toi !</p>

    <section class="category">
      ${categoryHead('📚', 'Leçons', `Les bases de la grammaire, expliquées pas à pas. ${LESSONS.filter((l) => state.lessons[l.id]).length}/${LESSONS.length} terminées`)}
      <div class="scene-list">
        ${LESSONS.map((l, i) => {
          const done = state.lessons[l.id];
          return `
            <button class="scene-card" data-lesson="${l.id}">
              <span class="scene-emoji">${l.emoji}</span>
              <span class="scene-main">
                <b>${i + 1}. ${esc(l.title)}</b>
                <small>${esc(l.desc)}</small>
              </span>
              <span class="scene-badge ${done ? 'done' : ''}">${done ? (done.perfect ? '⭐' : '✓') : '▶'}</span>
            </button>`;
        }).join('')}
      </div>
    </section>

    ${EXO_CATEGORIES.map((cat) => `
      <section class="category">
        ${categoryHead(cat.icon, cat.title, cat.sub)}
        <div class="modes">${cat.modes.map((id) => modeCard(id, EXO_MODES[id])).join('')}</div>
      </section>`).join('')}

    <section class="category">
      ${categoryHead('🎲', 'Révision', 'Tout mélangé, pour vérifier tes acquis')}
      <div class="modes">
        <button class="mode-card wide" data-mode="mix">
          <div class="mode-icon">🎲</div>
          <h3>Mélange</h3>
          <p>Un peu de tout : vocabulaire, traduction, pinyin et écoute</p>
          <span class="mode-reward">+10 bonus en fin de série, +10 si parfait</span>
        </button>
      </div>
    </section>

    <section class="category">
      ${categoryHead('💬', 'Tranches de vie', `Des scènes de la vraie vie : un personnage te parle, à toi de répondre. ${done}/${DIALOGUES.length} terminées`)}
      <div class="scene-list">
        ${DIALOGUES.map((d) => {
          const best = state.dialogs[d.id];
          return `
            <button class="scene-card" data-scene="${d.id}">
              <span class="scene-emoji">${d.emoji}</span>
              <span class="scene-main">
                <b>${esc(d.title)}</b>
                <small>${esc(d.desc)}</small>
              </span>
              <span class="scene-badge ${best ? 'done' : ''}">${best ? (best.perfect ? '⭐' : '✓') : '▶'}</span>
            </button>`;
        }).join('')}
      </div>
    </section>

    <section class="category">
      ${categoryHead('🎙️', 'Conversations orales', `Le personnage te parle en chinois, tu lui réponds à voix haute. ${ORAL_SCENES.filter((o) => state.oral[o.id]).length}/${ORAL_SCENES.length} terminées`)}
      ${hasSR ? '' : '<p class="oral-note">ℹ️ Ce navigateur ne sait pas reconnaître la voix : tu pourras dicter ta réponse avec le micro du clavier, l’écrire (caractères ou pinyin) ou t’évaluer toi-même.</p>'}
      <div class="scene-list">
        ${ORAL_SCENES.map((o) => {
          const best = state.oral[o.id];
          return `
            <button class="scene-card" data-oral="${o.id}">
              <span class="scene-emoji">${o.emoji}</span>
              <span class="scene-main">
                <b>${esc(o.title)}</b>
                <small>${esc(o.desc)}</small>
              </span>
              <span class="scene-badge ${best ? 'done' : ''}">${best ? (best.perfect ? '⭐' : '✓') : '🎤'}</span>
            </button>`;
        }).join('')}
      </div>
    </section>

    <section class="category">
      ${categoryHead('📖', 'Mini-histoires', `Lis ou écoute une petite histoire, puis réponds aux questions. ${STORIES.filter((s) => state.stories[s.id]).length}/${STORIES.length} terminées`)}
      <div class="scene-list">
        ${STORIES.map((s) => {
          const best = state.stories[s.id];
          return `
            <button class="scene-card" data-story="${s.id}">
              <span class="scene-emoji">${s.emoji}</span>
              <span class="scene-main">
                <b>${esc(s.title)}</b>
                <small>${esc(s.desc)}</small>
              </span>
              <span class="scene-badge ${best ? 'done' : ''}">${best ? (best.perfect ? '⭐' : '✓') : '▶'}</span>
            </button>`;
        }).join('')}
      </div>
    </section>

    <h2 class="section-title">Ta progression</h2>
    <div class="stats">
      <div class="stat"><b>${answered}</b><span>réponses</span></div>
      <div class="stat"><b>${rate}%</b><span>de réussite</span></div>
      <div class="stat"><b>${written}</b><span>caractères écrits</span></div>
    </div>`;
  page.querySelectorAll('.mode-card').forEach((c) => (c.onclick = () => startExercise(c.dataset.mode)));
  page.querySelectorAll('[data-scene]').forEach((c) => (c.onclick = () => startDialogue(DIALOGUES.find((d) => d.id === c.dataset.scene))));
  page.querySelectorAll('[data-story]').forEach((c) => (c.onclick = () => startStory(STORIES.find((s) => s.id === c.dataset.story))));
  page.querySelectorAll('[data-oral]').forEach((c) => (c.onclick = () => startOral(ORAL_SCENES.find((o) => o.id === c.dataset.oral))));
  page.querySelectorAll('[data-lesson]').forEach((c) => (c.onclick = () => startLesson(LESSONS.find((l) => l.id === c.dataset.lesson))));
}

// =====================================================
//  Leçons : explications pas à pas, puis quiz
// =====================================================
function startLesson(lesson, startAt = 0) {
  dismissCheer();
  const page = $('#page-exercices');
  const total = lesson.sections.length;
  let s = startAt;

  function render() {
    const sec = lesson.sections[s];
    page.innerHTML = `
      <div class="quiz-head">
        <button class="icon-btn" id="ls-quit" aria-label="Quitter">✕</button>
        <div class="progress"><div style="width:${(s / total) * 100}%"></div></div>
        <span class="muted" style="font-size:13px">${s + 1}/${total}</span>
      </div>
      <div class="lesson-kicker">${lesson.emoji} ${esc(lesson.title)}</div>
      <h1 class="lesson-title">${esc(sec.title)}</h1>
      <p class="lesson-text">${esc(sec.text)}</p>
      <div class="lesson-examples">
        ${sec.examples.map(([h, p, m]) => `
          <div class="ex-row">
            <div class="ex-zh zh">${tappableZh(h)}</div>
            <div class="ex-info"><b>${esc(p)}</b><span>${esc(m)}</span></div>
            <button class="say-btn" data-speak="${esc(h)}" aria-label="Écouter">🔊</button>
          </div>`).join('')}
      </div>
      ${sec.rule ? `<div class="lesson-rule">💡 ${esc(sec.rule)}</div>` : ''}
      <p class="lesson-hint">Touche un caractère pour voir son sens.</p>
      <div class="row lesson-nav">
        ${s > 0 ? '<button class="btn ghost" id="ls-prev">◀ Précédent</button>' : ''}
        <button class="btn" id="ls-next">${s < total - 1 ? 'Suivant ▶' : '📝 Passer au quiz'}</button>
      </div>`;
    window.scrollTo(0, 0);
    $('#ls-quit').onclick = () => RENDER.exercices();
    page.querySelectorAll('[data-speak]').forEach((b) => (b.onclick = () => speak(b.dataset.speak)));
    if (s > 0) $('#ls-prev').onclick = () => { s--; render(); };
    $('#ls-next').onclick = () => {
      if (s < total - 1) { s++; render(); }
      else startLessonQuiz(lesson);
    };
  }
  render();
}

function startLessonQuiz(lesson) {
  const page = $('#page-exercices');
  const questions = lesson.quiz.map((q) => ({
    label: q.label,
    promptType: q.zh ? 'zh' : 'text',
    prompt: q.prompt,
    tappable: true,
    options: shuffle(q.opts.map((o) => o[0])),
    answer: q.opts[0][0],
    optionsZh: !!q.optsZh,
    hints: Object.fromEntries(q.opts.map((o) => [o[0], o[1]])),
    item: q.item,
    tip: q.tip,
  }));
  let earned = 0;

  runQuiz(page, questions, {
    onAnswer: (q, ok) => {
      state.stats.answered++;
      if (ok) { state.stats.correct++; earned += 2; addCoins(2); } else save();
    },
    onQuit: () => RENDER.exercices(),
    onFinish: (correct, total) => {
      const perfect = correct === total;
      const bonus = 15 + (perfect ? 10 : 0);
      earned += bonus;
      addCoins(bonus);
      const prev = state.lessons[lesson.id];
      state.lessons[lesson.id] = { perfect: perfect || !!(prev && prev.perfect) };
      save();
      renderResult(page, correct, total, earned, {
        onRetry: () => startLessonQuiz(lesson),
        onBack: () => RENDER.exercices(),
      });
      // proposer de relire la leçon depuis l'écran de résultat
      $('#r-back', page).insertAdjacentHTML('beforebegin',
        '<button class="btn ghost full" id="r-reread" style="margin-bottom:10px">📖 Relire la leçon</button>');
      $('#r-reread', page).onclick = () => startLesson(lesson);
    },
  });
}

// =====================================================
//  Tranches de vie : lecteur de dialogue
// =====================================================
function startDialogue(d) {
  dismissCheer();
  const page = $('#page-exercices');
  const total = d.lines.filter((l) => l.who === 'me').length;
  let idx = 0;
  let turnsDone = 0;
  let firstTry = 0;
  let earned = 0;

  page.innerHTML = `
    <div class="quiz-head">
      <button class="icon-btn" id="dl-quit" aria-label="Quitter">✕</button>
      <div class="progress"><div id="dl-progress" style="width:0%"></div></div>
    </div>
    <div class="scene-title">
      <span>${d.emoji}</span>
      <div><b>${esc(d.title)}</b><small>avec ${d.who.emoji} ${esc(d.who.name)}</small></div>
    </div>
    <div class="show-toggles">
      <span>Afficher :</span>
      <button class="show-toggle" id="dl-py" aria-pressed="${state.showPy}"><span class="check"></span>Pinyin</button>
      <button class="show-toggle" id="dl-fr" aria-pressed="${state.showFr}"><span class="check"></span>Français</button>
    </div>
    <div id="dl-body" class="${state.showPy ? '' : 'hide-py'} ${state.showFr ? '' : 'hide-fr'}">
      <div class="chat" id="chat"></div>
      <div id="dl-actions"></div>
    </div>`;

  const chat = $('#chat');
  const actions = $('#dl-actions');
  const body = $('#dl-body');
  $('#dl-quit').onclick = () => RENDER.exercices();

  // Boutons Pinyin / Français : cachent ou réaffichent la ligne correspondante
  const setupToggle = (btnId, key, cls) => {
    $(btnId).onclick = (e) => {
      state[key] = !state[key];
      save();
      e.currentTarget.setAttribute('aria-pressed', state[key]);
      body.classList.toggle(cls, !state[key]);
    };
  };
  setupToggle('#dl-py', 'showPy', 'hide-py');
  setupToggle('#dl-fr', 'showFr', 'hide-fr');

  const scrollDown = () => setTimeout(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }), 30);

  function bubble(line, side) {
    const avatar = side === 'a' ? d.who.emoji : mascotHTML(currentMascot());
    chat.insertAdjacentHTML('beforeend', `
      <div class="msg msg-${side}">
        <span class="msg-avatar">${avatar}</span>
        <div class="bubble">
          <div class="zh bubble-zh">${tappableZh(line.h)}</div>
          <div class="bubble-py">${esc(line.p)}</div>
          <div class="bubble-fr">${esc(line.m)}</div>
        </div>
        <button class="say-btn" aria-label="Écouter">🔊</button>
      </div>`);
    const msg = chat.lastElementChild;
    $('.say-btn', msg).onclick = () => speak(line.h);
    scrollDown();
    return speak(line.h);
  }

  function step() {
    if (!chat.isConnected) return; // on a quitté la scène entre-temps
    $('#dl-progress').style.width = (turnsDone / total) * 100 + '%';
    actions.innerHTML = '';
    if (idx >= d.lines.length) return finish();
    const line = d.lines[idx];

    if (line.who === 'narr') {
      chat.insertAdjacentHTML('beforeend', `<div class="narr">${esc(line.m)}</div>`);
      scrollDown();
      idx++;
      // la narration enchaîne directement si c'est à toi de parler, sinon petit bouton
      if (d.lines[idx] && d.lines[idx].who === 'me') return step();
      actions.innerHTML = `<button class="btn full" id="dl-next">Continuer</button>`;
      $('#dl-next').onclick = () => { dismissCheer(); step(); };
      return;
    }

    if (line.who === 'a') {
      bubble(line, 'a');
      idx++;
      if (d.lines[idx] && d.lines[idx].who === 'me') return setTimeout(step, 500);
      actions.innerHTML = `<button class="btn full" id="dl-next">${idx >= d.lines.length ? 'Terminer' : 'Continuer'}</button>`;
      $('#dl-next').onclick = () => { dismissCheer(); step(); };
      return;
    }

    // À toi de répondre
    let mistakes = 0;
    const choices = shuffle(line.choices);
    actions.innerHTML = `
      <div class="your-turn">À toi de répondre : <small>(touche un caractère pour voir son sens)</small></div>
      <div class="choices">
        ${choices.map((c, i) => `
          <button class="choice" data-i="${i}">
            <span class="zh choice-zh">${tappableZh(c.h)}</span>
            <span class="choice-py">${esc(c.p)}</span>
            <span class="choice-fr">${esc(c.m)}</span>
          </button>`).join('')}
      </div>`;
    scrollDown();

    actions.querySelectorAll('.choice').forEach((btn) => (btn.onclick = () => {
      dismissCheer();
      const c = choices[Number(btn.dataset.i)];
      if (!c.ok) {
        mistakes++;
        btn.disabled = true;
        btn.classList.add('wrong');
        btn.insertAdjacentHTML('beforeend', `<span class="choice-why">✗ ${esc(c.why || 'Ce n’est pas la bonne réponse.')}</span>`);
        shame();
        playLose();
        return;
      }
      celebrate(btn);
      playWin(); mascotCheer();
      turnsDone++;
      if (mistakes === 0) { firstTry++; earned += 3; addCoins(3); }
      actions.innerHTML = '';
      idx++;
      // on attend la fin de ta réplique avant que le personnage réponde
      bubble(c, 'me').then(() => setTimeout(() => { if (chat.isConnected) step(); }, 350));
    }));
  }

  function finish() {
    const perfect = firstTry === total;
    const bonus = 15 + (perfect ? 10 : 0);
    earned += bonus;
    addCoins(bonus);
    const prev = state.dialogs[d.id];
    state.dialogs[d.id] = { perfect: perfect || !!(prev && prev.perfect) };
    save();
    $('#dl-progress').style.width = '100%';
    chat.insertAdjacentHTML('beforeend', `
      <div class="scene-end">
        <div class="result-emoji">${perfect ? '🏆' : '🎉'}</div>
        <h2>Scène terminée !</h2>
        <p>${firstTry} / ${total} réponses trouvées du premier coup</p>
        <div class="earned">+${earned} pièces</div>
      </div>`);
    actions.innerHTML = `
      <button class="btn full" id="dl-retry">Rejouer la scène</button>
      <button class="btn ghost full" id="dl-back" style="margin-top:10px">Retour aux exercices</button>`;
    $('#dl-retry').onclick = () => startDialogue(d);
    $('#dl-back').onclick = () => RENDER.exercices();
    scrollDown();
  }

  step();
}

// =====================================================
//  Conversations orales : le personnage parle, tu réponds au micro
// =====================================================
const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition || null;
const hasSR = !!SpeechRec;
let srBroken = false; // micro refusé ou service indisponible : on passe au clavier

// Dans l'aperçu Claude, le micro du navigateur est bloqué : on passe par la dictée de Claude
let dict = null;
let dictBroken = false;
let dictHandler = null; // le tour de parole en cours reçoit les événements ici
if (window.claude && typeof window.claude.use === 'function') {
  window.claude.use('dictation').then((d) => {
    if (!d) return;
    dict = d;
    d.onPartial((e) => dictHandler && dictHandler('partial', e));
    d.onFinal((e) => dictHandler && dictHandler('final', e));
    d.onState((e) => dictHandler && dictHandler('state', e));
    // si un tour attend déjà sans micro, on le réaffiche avec le micro
    const mic = document.getElementById('ol-mic');
    if (mic && mic.hidden && typeof refreshTurn === 'function') refreshTurn();
  }).catch(() => {});
}
let refreshTurn = null;

// ---------- Comparaison souple de ta réponse avec les réponses attendues ----------
const toneless = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const ZH_DIGITS = '零一二三四五六七八九';

// 25 → 二十五, 550 → 五百五十, 808 → 八百零八
function numToZh(n) {
  if (n < 10) return ZH_DIGITS[n];
  if (n >= 10000) return String(n).split('').map((d) => ZH_DIGITS[d]).join('');
  const units = ['千', '百', '十', ''];
  const digits = String(n).padStart(4, '0').split('').map(Number);
  let out = '';
  let zero = false;
  digits.forEach((d, i) => {
    if (d === 0) { if (out) zero = true; return; }
    if (zero) { out += '零'; zero = false; }
    out += ZH_DIGITS[d] + units[i];
  });
  return out.replace(/^一十/, '十');
}

// Une phrase reconnue peut contenir des chiffres : on essaie « nombre » et « chiffre par chiffre »
function numberVariants(text) {
  if (!/\d/.test(text)) return [text];
  return [
    text.replace(/\d+/g, (m) => numToZh(Number(m))),
    text.replace(/\d/g, (d) => ZH_DIGITS[d]),
  ];
}

const cleanText = (s) => s.toLowerCase().replace(/[\s\p{P}\p{S}…]/gu, '');

// Chaque caractère devient sa syllabe sans ton (他 / 她 / 它 se valent), les mots latins restent entiers
function toKeys(text) {
  const keys = [];
  const re = /[a-z0-9]+|./gu;
  for (const [tok] of cleanText(text).matchAll(re)) {
    if (/^[a-z0-9]+$/.test(tok)) { keys.push(tok); continue; }
    const c = CHAR_DICT[tok];
    keys.push(c && c.p ? toneless(c.p.split(/[\s,;/]/)[0]) : tok);
  }
  return keys;
}

function levenshtein(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return row[b.length];
}
const similarity = (a, b) => (a.length || b.length ? 1 - levenshtein(a, b) / Math.max(a.length, b.length) : 1);

// Compare deux suites ; si la réponse attendue contient *, le milieu est libre (ex. ton prénom)
function matchScore(heard, expected, isWild) {
  if (!isWild) return similarity(heard, expected[0]);
  const [pre, post] = expected;
  const free = heard.length - pre.length - post.length;
  if (free < 1) return similarity(heard, [...pre, ...post]) * 0.8;
  return similarity([...heard.slice(0, pre.length), ...heard.slice(heard.length - post.length)], [...pre, ...post]);
}

const isLatin = (s) => /[a-z]/i.test(s) && !/[一-鿿]/.test(s);

// Renvoie la meilleure correspondance parmi les réponses acceptées
function scoreAnswer(candidates, answers) {
  let best = { score: 0, answer: answers[0], heard: candidates[0] || '' };
  for (const raw of candidates) {
    const latin = isLatin(raw);
    for (const text of latin ? [raw] : numberVariants(raw)) {
      for (const ans of answers) {
        const isWild = ans.h.includes('*');
        let score;
        if (latin) {
          // réponse tapée en pinyin : on compare lettre par lettre, sans les tons
          const letters = (s) => [...toneless(s).replace(/[^a-z]/g, '')];
          const [pre, post = ''] = ans.p.split('…');
          score = matchScore(letters(text), isWild ? [letters(pre), letters(post)] : [letters(ans.p)], isWild);
        } else {
          const [pre, post = ''] = ans.h.split('*');
          score = matchScore(toKeys(text), isWild ? [toKeys(pre), toKeys(post)] : [toKeys(ans.h)], isWild);
        }
        if (score > best.score) best = { score, answer: ans, heard: raw };
      }
    }
  }
  return best;
}

const ORAL_PERFECT = 0.85; // au-dessus : parfait
const ORAL_OK = 0.6;       // au-dessus : accepté (petites erreurs tolérées)

const speedLabel = () => ({ 1: '1×', 0.75: '0,75×', 0.5: '0,5×' }[state.speechRate] || '1×');

// ---------- Lecteur de conversation orale ----------
function startOral(d) {
  dismissCheer();
  const page = $('#page-exercices');
  const total = d.lines.filter((l) => l.who === 'me').length;
  let idx = 0;
  let turnsDone = 0;
  let firstTry = 0;
  let earned = 0;
  let rec = null;

  const stopListening = () => { if (dict && dict.active()) dict.stop().catch(() => {}); if (rec) { rec.onend = rec.onresult = rec.onerror = null; try { rec.abort(); } catch (e) {} rec = null; } };
  const stopSpeaking = () => {
    if (endCurrent) endCurrent();
    if (currentAudio) currentAudio.pause();
    if (hasTTS) speechSynthesis.cancel();
  };

  page.innerHTML = `
    <div class="quiz-head">
      <button class="icon-btn" id="ol-quit" aria-label="Quitter">✕</button>
      <div class="progress"><div id="ol-progress" style="width:0%"></div></div>
    </div>
    <div class="scene-title">
      <span>${d.emoji}</span>
      <div><b>${esc(d.title)} · à l’oral</b><small>avec ${d.who.emoji} ${esc(d.who.name)}</small></div>
    </div>
    <div class="show-toggles">
      <span>Afficher :</span>
      <button class="show-toggle" id="ol-txt" aria-pressed="${state.oralText}"><span class="check"></span>Texte</button>
      <button class="show-toggle" id="ol-py" aria-pressed="${state.showPy}"><span class="check"></span>Pinyin</button>
      <button class="show-toggle" id="ol-fr" aria-pressed="${state.showFr}"><span class="check"></span>Français</button>
      <button class="show-toggle speed-toggle" id="ol-speed" aria-pressed="${state.speechRate < 1}">🐢 Vitesse <b>${speedLabel()}</b></button>
    </div>
    <div id="ol-body" class="${state.oralText ? '' : 'hide-text'} ${state.showPy ? '' : 'hide-py'} ${state.showFr ? '' : 'hide-fr'}">
      <div class="chat" id="chat"></div>
      <div id="ol-actions"></div>
    </div>`;

  const chat = $('#chat');
  const actions = $('#ol-actions');
  const body = $('#ol-body');
  $('#ol-quit').onclick = () => { stopListening(); stopSpeaking(); RENDER.exercices(); };

  const setupToggle = (btnId, key, cls) => {
    $(btnId).onclick = (e) => {
      state[key] = !state[key];
      save();
      e.currentTarget.setAttribute('aria-pressed', state[key]);
      body.classList.toggle(cls, !state[key]);
    };
  };
  setupToggle('#ol-txt', 'oralText', 'hide-text');
  $('#ol-speed').onclick = (e) => {
    const rates = [1, 0.75, 0.5];
    state.speechRate = rates[(rates.indexOf(state.speechRate) + 1) % rates.length];
    save();
    e.currentTarget.setAttribute('aria-pressed', state.speechRate < 1);
    $('b', e.currentTarget).textContent = speedLabel();
    const last = lastPartnerLine();
    if (last) speak(last.h); // on réécoute tout de suite à la nouvelle vitesse
  };
  setupToggle('#ol-py', 'showPy', 'hide-py');
  setupToggle('#ol-fr', 'showFr', 'hide-fr');

  const scrollDown = () => setTimeout(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }), 30);

  // Réplique du personnage : on l'entend, le texte reste caché tant que tu ne le demandes pas
  function partnerBubble(line) {
    chat.insertAdjacentHTML('beforeend', `
      <div class="msg msg-a">
        <span class="msg-avatar">${d.who.emoji}</span>
        <div class="bubble oral-bubble">
          <div class="oral-mask"><span class="wave"><i></i><i></i><i></i><i></i><i></i></span> Écoute bien…</div>
          <div class="oral-text">
            <div class="zh bubble-zh">${tappableZh(line.h)}</div>
            <div class="bubble-py">${esc(line.p)}</div>
            <div class="bubble-fr">${esc(line.m)}</div>
          </div>
        </div>
        <div class="oral-side">
          <button class="say-btn" data-act="say" aria-label="Réécouter">🔊</button>
          <button class="say-btn" data-act="see" aria-label="Voir le texte">👁</button>
        </div>
      </div>`);
    const msg = chat.lastElementChild;
    $('[data-act="say"]', msg).onclick = () => speak(line.h);
    $('[data-act="see"]', msg).onclick = () => $('.oral-bubble', msg).classList.toggle('revealed');
    scrollDown();
    return speak(line.h);
  }

  function myBubble(line, heard) {
    chat.insertAdjacentHTML('beforeend', `
      <div class="msg msg-me">
        <span class="msg-avatar">${mascotHTML(currentMascot())}</span>
        <div class="bubble">
          <div class="zh bubble-zh">${tappableZh(line.h)}</div>
          ${line.p ? `<div class="bubble-py">${esc(line.p)}</div>` : ''}
          <div class="bubble-fr">${esc(line.m)}</div>
          ${heard ? `<div class="oral-said">🗣️ Tu as dit : <span class="zh">${esc(heard)}</span></div>` : ''}
        </div>
        <button class="say-btn" aria-label="Écouter">🔊</button>
      </div>`);
    const msg = chat.lastElementChild;
    $('.say-btn', msg).onclick = () => speak(line.h);
    scrollDown();
    return speak(line.h);
  }

  const lastPartnerLine = () => d.lines.slice(0, idx).reverse().find((l) => l.who === 'a');

  function step() {
    if (!chat.isConnected) return;
    $('#ol-progress').style.width = (turnsDone / total) * 100 + '%';
    actions.innerHTML = '';
    if (idx >= d.lines.length) return finish();
    const line = d.lines[idx];

    if (line.who === 'narr') {
      chat.insertAdjacentHTML('beforeend', `<div class="narr">${esc(line.m)}</div>`);
      scrollDown();
      idx++;
      actions.innerHTML = `<button class="btn full" id="ol-next">Continuer</button>`;
      $('#ol-next').onclick = () => { dismissCheer(); step(); };
      return;
    }

    if (line.who === 'a') {
      const spoken = partnerBubble(line);
      idx++;
      if (d.lines[idx] && d.lines[idx].who === 'me') {
        // on te laisse la parole une fois que le personnage a fini de parler
        return spoken.then(() => setTimeout(() => { if (chat.isConnected) step(); }, 250));
      }
      actions.innerHTML = `<button class="btn full" id="ol-next">${idx >= d.lines.length ? 'Terminer' : 'Continuer'}</button>`;
      $('#ol-next').onclick = () => { dismissCheer(); step(); };
      return;
    }

    myTurn(line);
  }

  // ---------- À toi de parler ----------
  function myTurn(line) {
    let fails = 0;
    let usedHint = false;
    let sawAnswer = false;
    const model = line.answers[0];
    const useDict = () => !!dict && !dictBroken;
    const micOk = () => useDict() || (hasSR && !srBroken);
    refreshTurn = () => { if (actions.isConnected && $('#ol-mic', actions)) myTurn(line); };
    const partner = lastPartnerLine();

    actions.innerHTML = `
      <div class="your-turn">🎙️ À toi de parler !</div>
      <div class="oral-turn">
        <button class="mic-btn" id="ol-mic" aria-label="Parler" ${micOk() ? '' : 'hidden'}>
          <span class="mic-ico">🎤</span>
        </button>
        <div class="mic-status" id="ol-status">${micOk() ? 'Touche le micro, puis réponds en chinois' : 'Écris ou dicte ta réponse ci-dessous'}</div>
        <div class="oral-heard zh" id="ol-heard"></div>
        <div class="oral-fb" id="ol-fb"></div>
        <div class="oral-extra" id="ol-extra"></div>
        <div class="oral-tools">
          ${partner ? '<button class="chip-btn" id="ol-replay">🔁 Réécouter</button>' : ''}
          <button class="chip-btn" id="ol-hint">💡 Indice</button>
          <button class="chip-btn" id="ol-show">👀 Réponse</button>
        </div>
        <form class="oral-type" id="ol-form" autocomplete="off">
          <input id="ol-input" lang="zh-CN" placeholder="${micOk() ? '…ou écris ta réponse' : 'Ta réponse (汉字 ou pinyin)'}" />
          <button class="btn" type="submit">OK</button>
        </form>
        ${micOk() ? '' : '<p class="oral-tip">Astuce : sur téléphone, ajoute le clavier chinois et touche son micro 🎤 pour dicter ta réponse.</p>'}
        <div class="oral-links">
          <button class="link-btn" id="ol-self">Je ne peux pas parler au micro : je m’évalue moi-même</button>
          <button class="link-btn" id="ol-skip">Passer</button>
        </div>
      </div>`;
    scrollDown();

    const status = $('#ol-status');
    const heardEl = $('#ol-heard');
    const fb = $('#ol-fb');
    const extra = $('#ol-extra');
    const micBtn = $('#ol-mic');

    const showHint = () => {
      if (usedHint) return;
      usedHint = true;
      extra.insertAdjacentHTML('beforeend', `<div class="oral-hint">💡 ${esc(line.hint)}</div>`);
      $('#ol-hint').disabled = true;
      scrollDown();
    };
    const showAnswer = () => {
      if (sawAnswer) return;
      sawAnswer = true;
      extra.insertAdjacentHTML('beforeend', `
        <div class="oral-answer">
          <div class="oral-answer-row">
            <span class="zh">${tappableZh(model.h)}</span>
            <button class="say-btn" aria-label="Écouter">🔊</button>
          </div>
          <b>${esc(model.p)}</b><span>${esc(model.m)}</span>
          ${line.answers.length > 1 ? `<small>Aussi accepté : ${line.answers.slice(1).map((a) => esc(a.h.replace('*', '…'))).join(' · ')}</small>` : ''}
        </div>`);
      $('.oral-answer .say-btn', extra).onclick = () => speak(model.h);
      $('#ol-show').disabled = true;
      speak(model.h);
      scrollDown();
    };

    if (partner) $('#ol-replay').onclick = () => { stopListening(); speak(partner.h); };
    $('#ol-hint').onclick = showHint;
    $('#ol-show').onclick = showAnswer;
    $('#ol-skip').onclick = () => { stopListening(); succeed(model, '', 'skip'); };
    $('#ol-self').onclick = selfCheck;
    $('#ol-form').onsubmit = (e) => {
      e.preventDefault();
      const v = $('#ol-input').value.trim();
      if (!v) return;
      stopListening();
      judge([v]);
    };

    // Résultat d'une tentative (une ou plusieurs transcriptions possibles)
    function judge(candidates) {
      const best = scoreAnswer(candidates, line.answers);
      heardEl.textContent = best.heard ? `« ${best.heard} »` : '';
      if (best.score >= ORAL_OK) {
        const wild = best.answer.h.includes('*');
        const shown = wild ? { h: best.heard, p: '', m: best.answer.m } : best.answer;
        succeed(shown, wild ? '' : best.heard, best.score >= ORAL_PERFECT ? 'perfect' : 'ok');
        return;
      }
      fails++;
      shame();
      playLose();
      fb.className = 'oral-fb bad';
      fb.innerHTML = fails === 1
        ? '✗ Pas tout à fait… Réécoute et réessaie !'
        : fails === 2 ? '✗ Toujours pas. Voici un indice :' : '✗ Regarde la réponse, écoute-la, puis répète-la.';
      if (fails === 2) showHint();
      if (fails >= 3) showAnswer();
      scrollDown();
    }

    function succeed(shown, heard, how) {
      stopListening();
      dismissCheer();
      turnsDone++;
      let gain = 0;
      if (how !== 'skip') {
        celebrate(how === 'self' ? $('#ol-self-ok') || actions : micBtn && !micBtn.hidden ? micBtn : actions);
        playWin(); mascotCheer();
        if (how === 'self') gain = 1;
        else if (!sawAnswer && fails === 0) { gain = usedHint ? 2 : 3; if (!usedHint) firstTry++; }
        else if (!sawAnswer) gain = 1;
      }
      if (gain) { earned += gain; addCoins(gain); }
      const msg = { perfect: '✓ Parfait !', ok: '✓ Compris ! Écoute la bonne prononciation :', self: '✓ Bravo !', skip: 'Voici ce qu’on pouvait répondre :' }[how];
      actions.innerHTML = `<div class="oral-fb ${how === 'skip' ? '' : 'good'}">${msg}${gain ? ` <span class="price"><span class="coin-icon">¥</span>+${gain}</span>` : ''}</div>`;
      idx++;
      myBubble(shown, heard).then(() => setTimeout(() => { if (chat.isConnected) step(); }, 400));
    }

    // Sans micro : tu dis la phrase à voix haute et tu juges toi-même
    function selfCheck() {
      stopListening();
      showHint();
      $('.oral-tools', actions).hidden = true;
      $('#ol-form').hidden = true;
      $('.oral-links', actions).hidden = true;
      if (micBtn) micBtn.hidden = true;
      status.textContent = 'Dis ta réponse à voix haute, puis touche « Voir la réponse ».';
      extra.insertAdjacentHTML('beforeend', '<button class="btn full" id="ol-reveal">👀 Voir la réponse</button>');
      $('#ol-reveal').onclick = () => {
        $('#ol-reveal').remove();
        const wasSeen = sawAnswer;
        showAnswer();
        sawAnswer = wasSeen;
        status.textContent = 'Tu avais bien dit ça ?';
        extra.insertAdjacentHTML('beforeend', `
          <div class="row oral-self">
            <button class="btn rate-bad" id="ol-self-no">✗ Pas vraiment</button>
            <button class="btn rate-good" id="ol-self-ok">✓ Oui !</button>
          </div>`);
        $('#ol-self-ok').onclick = () => succeed(model, '', 'self');
        $('#ol-self-no').onclick = () => { playLose(); succeed(model, '', 'skip'); };
        scrollDown();
      };
      scrollDown();
    }

    // ---------- Dictée de Claude (dans l'aperçu) ----------
    function setupDictation() {
      let text = '';
      let silence = null;
      let judging = false;
      const stopAndJudge = async () => {
        clearTimeout(silence);
        if (judging) return;
        judging = true;
        try { await dict.stop(); } catch (e) {}
        clearTimeout(silence);
        micBtn.classList.remove('listening');
        const said = text.trim();
        text = '';
        judging = false;
        if (!actions.isConnected || !said) { if (!said) status.textContent = 'Je n’ai rien entendu. Touche le micro pour réessayer.'; return; }
        status.textContent = 'Touche le micro pour réessayer';
        judge([said]);
      };
      dictHandler = (kind, e) => {
        if (!actions.isConnected || !$('#ol-mic', actions)) return;
        if (kind === 'partial') {
          if (e.text) heardEl.textContent = `« ${(text + e.text).trim()} »`;
          clearTimeout(silence);
        } else if (kind === 'final') {
          text += e.text;
          heardEl.textContent = `« ${text.trim()} »`;
          clearTimeout(silence);
          silence = setTimeout(stopAndJudge, 1300); // une petite pause = tu as fini ta phrase
        } else if (kind === 'state') {
          if (e.state === 'listening') { micBtn.classList.add('listening'); status.textContent = 'Je t’écoute… (touche encore quand tu as fini)'; }
          if (e.state === 'idle') {
            micBtn.classList.remove('listening');
            if (['not_granted', 'unavailable'].includes(e.reason)) {
              dictBroken = true; micBtn.hidden = true;
              status.textContent = 'Micro indisponible ici. Écris ou dicte ta réponse, ou évalue-toi toi-même.';
            } else if (e.reason === 'viewer_stopped' && text.trim()) stopAndJudge();
          }
        }
      };
      micBtn.onclick = () => {
        if (dict.active()) { stopAndJudge(); return; }
        stopSpeaking();
        fb.className = 'oral-fb';
        fb.textContent = '';
        heardEl.textContent = '';
        text = '';
        dict.start({ language: 'zh' }).catch((err) => {
          micBtn.classList.remove('listening');
          const code = err && err.code;
          if (code === 'not_granted' || code === 'unavailable') {
            dictBroken = true; micBtn.hidden = true;
            status.textContent = code === 'unavailable'
              ? 'La dictée en chinois n’est pas disponible ici. Écris ta réponse ou évalue-toi toi-même.'
              : 'Micro refusé. Tu peux l’autoriser dans le menu Permissions de la page, ou écrire ta réponse.';
          } else if (code === 'dismissed') status.textContent = 'Touche le micro et accepte la demande pour parler.';
          else if (code !== 'stopped') status.textContent = 'Le micro n’a pas démarré, réessaie dans un instant.';
        });
      };
    }

    // ---------- Reconnaissance vocale ----------
    if (!micOk()) return;
    if (useDict()) { setupDictation(); return; }
    micBtn.onclick = () => {
      if (rec) { rec.stop(); return; } // deuxième appui : on arrête d'écouter
      stopSpeaking(); // pour que le micro n'entende pas la voix de l'appli
      fb.className = 'oral-fb';
      fb.textContent = '';
      heardEl.textContent = '';
      let gotFinal = false;
      let failed = false;
      rec = new SpeechRec();
      rec.lang = 'zh-CN';
      rec.interimResults = true;
      rec.maxAlternatives = 5;
      rec.continuous = false;
      rec.onstart = () => { micBtn.classList.add('listening'); status.textContent = 'Je t’écoute… (touche encore pour arrêter)'; };
      rec.onresult = (e) => {
        const res = e.results[e.results.length - 1];
        const texts = [...res].map((alt) => alt.transcript);
        heardEl.textContent = `« ${texts[0]} »`;
        if (res.isFinal) { gotFinal = true; rec = null; micBtn.classList.remove('listening'); status.textContent = 'Touche le micro pour réessayer'; judge(texts); }
      };
      rec.onerror = (e) => {
        failed = true;
        if (e.error === 'no-speech') status.textContent = 'Je n’ai rien entendu. Touche le micro et parle un peu plus fort.';
        else if (e.error === 'aborted') return;
        else if (e.error === 'network') status.textContent = 'La reconnaissance vocale a besoin d’internet. Écris ta réponse ou évalue-toi.';
        else {
          // micro refusé ou service indisponible (fréquent dans l'appli installée sur iPhone)
          srBroken = true;
          micBtn.hidden = true;
          status.textContent = 'Micro indisponible ici. Écris ou dicte ta réponse, ou évalue-toi toi-même.';
          $('#ol-input').placeholder = 'Ta réponse (汉字 ou pinyin)';
        }
      };
      rec.onend = () => {
        micBtn.classList.remove('listening');
        rec = null;
        if (!gotFinal && !failed) status.textContent = 'Je n’ai rien entendu. Touche le micro pour réessayer.';
      };
      try { rec.start(); } catch (e) { rec = null; srBroken = true; micBtn.hidden = true; status.textContent = 'Micro indisponible ici. Écris ou dicte ta réponse, ou évalue-toi toi-même.'; }
    };
  }

  function finish() {
    dictHandler = null;
    const perfect = firstTry === total;
    const bonus = 20 + (perfect ? 10 : 0);
    earned += bonus;
    addCoins(bonus);
    const prev = state.oral[d.id];
    state.oral[d.id] = { perfect: perfect || !!(prev && prev.perfect) };
    save();
    $('#ol-progress').style.width = '100%';
    chat.insertAdjacentHTML('beforeend', `
      <div class="scene-end">
        <div class="result-emoji">${perfect ? '🏆' : '🎉'}</div>
        <h2>Conversation terminée !</h2>
        <p>${firstTry} / ${total} réponses réussies du premier coup, sans aide</p>
        <div class="earned">+${earned} pièces</div>
      </div>`);
    actions.innerHTML = `
      <button class="btn full" id="ol-retry">Rejouer la conversation</button>
      <button class="btn ghost full" id="ol-back" style="margin-top:10px">Retour aux exercices</button>`;
    $('#ol-retry').onclick = () => startOral(d);
    $('#ol-back').onclick = () => RENDER.exercices();
    scrollDown();
  }

  step();
}

// =====================================================
//  Mini-histoires : lire / écouter un passage, puis répondre aux questions
// =====================================================
function startStory(story) {
  dismissCheer();
  const page = $('#page-exercices');
  const total = story.parts.reduce((n, p) => n + p.questions.length, 0);
  let partIdx = 0;
  let qIdx = 0;
  let done = 0;
  let firstTry = 0;
  let earned = 0;
  let reading = 0; // pour arrêter une lecture en cours

  page.innerHTML = `
    <div class="quiz-head">
      <button class="icon-btn" id="st-quit" aria-label="Quitter">✕</button>
      <div class="progress"><div id="st-progress" style="width:0%"></div></div>
    </div>
    <div class="scene-title">
      <span>${story.emoji}</span>
      <div><b>${esc(story.title)}</b><small>Mini-histoire · ${story.parts.length} passages</small></div>
    </div>
    <div class="show-toggles">
      <span>Afficher :</span>
      <button class="show-toggle" id="st-py" aria-pressed="${state.showPy}"><span class="check"></span>Pinyin</button>
      <button class="show-toggle" id="st-fr" aria-pressed="${state.storyFr}"><span class="check"></span>Traduction</button>
      <button class="show-toggle speed-toggle" id="st-speed" aria-pressed="${state.speechRate < 1}">🐢 Vitesse <b>${speedLabel()}</b></button>
    </div>
    <div id="st-body" class="${state.showPy ? '' : 'hide-py'} ${state.storyFr ? '' : 'hide-fr'}">
      <div id="st-passages"></div>
      <div id="st-actions"></div>
    </div>`;

  const body = $('#st-body');
  const passages = $('#st-passages');
  const actions = $('#st-actions');
  const stopReading = () => { reading++; if (endCurrent) endCurrent(); if (currentAudio) currentAudio.pause(); if (hasTTS) speechSynthesis.cancel(); };
  $('#st-quit').onclick = () => { stopReading(); RENDER.exercices(); };
  $('#st-py').onclick = (e) => {
    state.showPy = !state.showPy; save();
    e.currentTarget.setAttribute('aria-pressed', state.showPy);
    body.classList.toggle('hide-py', !state.showPy);
  };
  $('#st-fr').onclick = (e) => {
    state.storyFr = !state.storyFr; save();
    e.currentTarget.setAttribute('aria-pressed', state.storyFr);
    body.classList.toggle('hide-fr', !state.storyFr);
  };
  $('#st-speed').onclick = (e) => {
    const rates = [1, 0.75, 0.5];
    state.speechRate = rates[(rates.indexOf(state.speechRate) + 1) % rates.length];
    save();
    e.currentTarget.setAttribute('aria-pressed', state.speechRate < 1);
    $('b', e.currentTarget).textContent = speedLabel();
  };

  const scrollTo = (el) => setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40);

  // Lit les phrases l'une après l'autre en surlignant celle qu'on entend
  async function readAll(card, lines, my = ++reading) {
    const rows = card.querySelectorAll('.st-line');
    for (let i = 0; i < lines.length; i++) {
      if (my !== reading || !card.isConnected) break;
      rows.forEach((r, k) => r.classList.toggle('speaking', k === i));
      await speak(lines[i].h);
      await new Promise((r) => setTimeout(r, 250));
    }
    rows.forEach((r) => r.classList.remove('speaking'));
  }

  function showPart() {
    const part = story.parts[partIdx];
    passages.querySelectorAll('.st-passage').forEach((p) => p.classList.add('past'));
    passages.insertAdjacentHTML('beforeend', `
      <div class="st-passage">
        <div class="st-head">
          <span>Passage ${partIdx + 1} / ${story.parts.length}</span>
          <button class="chip-btn" data-act="read">🔊 Écouter le passage</button>
        </div>
        ${part.lines.map((l, i) => `
          <div class="st-line" data-i="${i}">
            <div class="st-text">
              <div class="zh st-zh">${tappableZh(l.h)}</div>
              <div class="bubble-py">${esc(l.p)}</div>
              <div class="bubble-fr">${esc(l.m)}</div>
            </div>
            <button class="say-btn" aria-label="Écouter">🔊</button>
          </div>`).join('')}
      </div>`);
    const card = passages.lastElementChild;
    card.querySelectorAll('.st-line').forEach((row) => {
      $('.say-btn', row).onclick = () => { reading++; speak(part.lines[Number(row.dataset.i)].h); };
    });
    $('[data-act="read"]', card).onclick = () => readAll(card, part.lines);
    qIdx = 0;
    actions.innerHTML = `
      <p class="st-hint">Lis (ou écoute) le passage. Touche un caractère pour voir son sens.</p>
      <button class="btn full" id="st-go">J’ai compris, aux questions ! ▶</button>`;
    $('#st-go').onclick = () => { dismissCheer(); showQuestion(); };
    scrollTo(card);
  }

  function showQuestion() {
    const part = story.parts[partIdx];
    const q = part.questions[qIdx];
    let mistakes = 0;
    const opts = shuffle(q.opts.map((o, i) => ({ text: o[0], why: o[1], ok: i === 0 })));
    actions.innerHTML = `
      <div class="st-question">
        <div class="st-qnum">Question ${qIdx + 1} / ${part.questions.length}</div>
        <div class="st-q-zh">
          <span class="zh">${tappableZh(q.qh)}</span>
          <button class="say-btn" aria-label="Écouter la question">🔊</button>
        </div>
        <div class="bubble-py">${esc(q.qp)}</div>
        <div class="st-q-fr">${esc(q.q)}</div>
        <div class="choices">
          ${opts.map((o, i) => `<button class="choice" data-i="${i}"><span class="st-opt">${esc(o.text)}</span></button>`).join('')}
        </div>
      </div>`;
    $('.st-q-zh .say-btn', actions).onclick = () => speak(q.qh);
    speak(q.qh);
    scrollTo(actions);

    actions.querySelectorAll('.choice').forEach((btn) => (btn.onclick = () => {
      dismissCheer();
      const o = opts[Number(btn.dataset.i)];
      if (!o.ok) {
        mistakes++;
        btn.disabled = true;
        btn.classList.add('wrong');
        btn.insertAdjacentHTML('beforeend', `<span class="choice-why">✗ ${esc(o.why || 'Ce n’est pas ça. Relis le passage !')}</span>`);
        shame(); playLose();
        return;
      }
      celebrate(btn); playWin(); mascotCheer();
      done++;
      state.stats.answered++;
      if (mistakes === 0) { firstTry++; state.stats.correct++; earned += 3; addCoins(3); } else save();
      $('#st-progress').style.width = (done / total) * 100 + '%';
      actions.querySelectorAll('.choice').forEach((b) => (b.disabled = true));
      btn.classList.add('st-right');
      const last = qIdx === part.questions.length - 1;
      const lastPart = partIdx === story.parts.length - 1;
      $('.st-question', actions).insertAdjacentHTML('beforeend', `
        <div class="oral-hint st-tip">💡 ${esc(q.tip)}</div>
        <button class="btn full" id="st-next" style="margin-top:12px">${!last ? 'Question suivante ▶' : lastPart ? 'Terminer l’histoire 🏁' : 'Passage suivant ▶'}</button>`);
      $('#st-next').onclick = () => {
        dismissCheer();
        if (!last) { qIdx++; showQuestion(); }
        else if (!lastPart) { partIdx++; showPart(); }
        else finish();
      };
    }));
  }

  function finish() {
    const perfect = firstTry === total;
    const bonus = 20 + (perfect ? 10 : 0);
    earned += bonus;
    addCoins(bonus);
    const prev = state.stories[story.id];
    state.stories[story.id] = { perfect: perfect || !!(prev && prev.perfect) };
    save();
    $('#st-progress').style.width = '100%';
    actions.innerHTML = `
      <div class="scene-end">
        <div class="result-emoji">${perfect ? '🏆' : '📖'}</div>
        <h2>Histoire terminée !</h2>
        <p>${firstTry} / ${total} questions réussies du premier coup</p>
        <div class="earned">+${earned} pièces</div>
      </div>
      <button class="btn full" id="st-full">🔊 Réécouter toute l’histoire</button>
      <button class="btn ghost full" id="st-retry" style="margin-top:10px">Rejouer</button>
      <button class="btn ghost full" id="st-back" style="margin-top:10px">Retour aux exercices</button>`;
    passages.querySelectorAll('.st-passage').forEach((p) => p.classList.remove('past'));
    $('#st-full').onclick = async () => {
      const my = ++reading;
      for (const card of passages.querySelectorAll('.st-passage')) {
        if (my !== reading) return;
        const i = [...passages.children].indexOf(card);
        await readAll(card, story.parts[i].lines, my);
      }
    };
    $('#st-retry').onclick = () => { stopReading(); startStory(story); };
    $('#st-back').onclick = () => { stopReading(); RENDER.exercices(); };
    scrollTo(actions);
  }

  showPart();
}

// =====================================================
//  Onglet SYMBOLES
// =====================================================
const MAX_MASTERY = 5;
const mastery = (h) => state.mastery[h] || 0;
function setMastery(h, delta) {
  state.mastery[h] = Math.max(0, Math.min(MAX_MASTERY, mastery(h) + delta));
}

// Les caractères les moins maîtrisés sortent en priorité
function weakestChars(n) {
  return shuffle(CHARS).sort((a, b) => mastery(a.h) - mastery(b.h)).slice(0, n);
}

function renderSymboles() {
  dismissCheer();
  const page = $('#page-symboles');
  const learned = CHARS.filter((c) => mastery(c.h) >= 3).length;
  page.innerHTML = `
    <h1 class="page-title">Symboles</h1>
    <p class="page-sub">${learned} / ${CHARS.length} caractères maîtrisés</p>
    <div class="modes">
      <button class="mode-card" id="sym-recog">
        <div class="mode-icon zh">认</div>
        <h3>Reconnaître</h3>
        <p>Retrouve le sens ou le caractère</p>
        <span class="mode-reward">+2 par bonne réponse</span>
      </button>
      <button class="mode-card" id="sym-write">
        <div class="mode-icon zh">写</div>
        <h3>Écrire</h3>
        <p>Trace le caractère au doigt ou à la souris</p>
        <span class="mode-reward">jusqu’à +8 par caractère</span>
      </button>
    </div>
    <h2 class="section-title">Tous les caractères</h2>
    <div class="legend"><span>Touche un caractère pour le découvrir</span></div>
    <div class="char-grid">
      ${CHARS.map((c) => `
        <button class="char-cell" data-h="${c.h}">
          <span class="zh">${c.h}</span>
          <span class="py">${c.p}</span>
          <span class="mastery">${Array.from({ length: MAX_MASTERY }, (_, k) => `<i class="${k < mastery(c.h) ? 'on' : ''}"></i>`).join('')}</span>
        </button>`).join('')}
    </div>`;

  $('#sym-recog', page).onclick = startRecognition;
  $('#sym-write', page).onclick = () => startWriting();
  page.querySelectorAll('.char-cell').forEach((cell) => (cell.onclick = () => openCharDetail(CHARS.find((c) => c.h === cell.dataset.h))));
}

function openCharDetail(c) {
  const lvl = mastery(c.h);
  const lvlName = lvl >= 3 ? 'Maîtrisé' : lvl > 0 ? 'En cours' : 'Nouveau';
  $('#modal-body').innerHTML = `
    <div class="detail-zh zh">${c.h}</div>
    <div class="detail-py">${c.p}</div>
    <div class="detail-m">${esc(c.m)}</div>
    ${EXPLAIN[c.h] ? `<p class="bd-text" style="margin-bottom:12px">💡 ${esc(EXPLAIN[c.h])}</p>` : ''}
    <div class="muted" style="font-size:13px">Niveau : ${lvlName} (${lvl}/${MAX_MASTERY})</div>
    <div class="row">
      <button class="btn ghost" id="d-speak">🔊 Écouter</button>
      <button class="btn" id="d-write">✍️ L’écrire</button>
    </div>
    <div class="row"><button class="btn ghost full" id="d-close">Fermer</button></div>`;
  $('#d-speak').onclick = () => speak(c.h);
  $('#d-write').onclick = () => { closeModal(); startWriting(c); };
  $('#d-close').onclick = closeModal;
  $('#modal').classList.add('open');
}
function closeModal() { $('#modal').classList.remove('open'); }
$('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeModal(); });

// --- Reconnaître ---
function startRecognition() {
  const page = $('#page-symboles');
  const questions = weakestChars(10).map((c) =>
    Math.random() < 0.5
      ? { label: 'Que signifie ce caractère ?', promptType: 'zh', prompt: c.h, options: makeOptions(CHARS, c, 'm'), pool: CHARS, key: 'm', answer: c.m, item: c }
      : { label: 'Quel caractère signifie…', promptType: 'text', prompt: c.m, options: makeOptions(CHARS, c, 'h'), pool: CHARS, key: 'h', answer: c.h, optionsZh: true, item: c }
  );
  let earned = 0;
  runQuiz(page, questions, {
    onAnswer: (q, ok) => {
      state.stats.answered++;
      setMastery(q.item.h, ok ? 1 : -1);
      if (ok) { state.stats.correct++; earned += 2; addCoins(2); } else save();
    },
    onQuit: () => RENDER.symboles(),
    onFinish: (correct, total) => {
      const bonus = 10 + (correct === total ? 10 : 0);
      earned += bonus;
      addCoins(bonus);
      renderResult(page, correct, total, earned, { onRetry: startRecognition, onBack: () => RENDER.symboles() });
    },
  });
}

// --- Écrire ---
let writeGuide = true;

function startWriting(char) {
  dismissCheer();
  const page = $('#page-symboles');
  const c = char || weakestChars(1)[0];

  page.innerHTML = `
    <div class="quiz-head">
      <button class="icon-btn" id="w-quit" aria-label="Quitter">✕</button>
      <div style="flex:1;font-weight:700">Écriture</div>
      <label class="toggle"><input type="checkbox" id="w-guide" ${writeGuide ? 'checked' : ''}/> Modèle visible</label>
    </div>
    <div class="write-wrap">
      <div class="write-target">
        <b>${esc(c.m)}</b>
        <span>${c.p}</span>
        <button class="speak-btn small" id="w-speak" aria-label="Écouter" style="margin-left:6px;vertical-align:middle">🔊</button>
      </div>
      <div class="canvas-box">
        <div class="model-char zh ${writeGuide ? '' : 'hidden'}" id="w-ghost">${c.h}</div>
        <canvas id="w-canvas"></canvas>
      </div>
      <div class="row" id="w-actions">
        <button class="btn ghost" id="w-clear">Effacer</button>
        <button class="btn" id="w-check">Vérifier</button>
      </div>
      <div id="w-rate" style="width:100%"></div>
    </div>`;

  const ghost = $('#w-ghost');
  $('#w-quit').onclick = () => RENDER.symboles();
  $('#w-speak').onclick = () => speak(c.h);
  $('#w-guide').onchange = (e) => {
    writeGuide = e.target.checked;
    ghost.classList.toggle('hidden', !writeGuide);
  };

  const pad = setupCanvas($('#w-canvas'));
  $('#w-clear').onclick = pad.clear;

  $('#w-check').onclick = () => {
    if (pad.isEmpty()) { toast('Trace d’abord le caractère !'); return; }
    const usedGuide = writeGuide;
    ghost.classList.remove('hidden');
    ghost.classList.add('reveal');
    pad.lock();
    $('#w-actions').remove();
    $('#w-guide').disabled = true;
    $('#w-rate').innerHTML = `
      <p class="rate-title">Compare ton tracé avec le modèle. Comment ça s’est passé ?</p>
      <div class="row" style="margin-top:10px">
        <button class="btn rate-bad" data-r="0">Raté</button>
        <button class="btn rate-mid" data-r="1">Presque</button>
        <button class="btn rate-good" data-r="2">Réussi</button>
      </div>`;
    $('#w-rate').querySelectorAll('button').forEach((b) => (b.onclick = () => {
      const r = Number(b.dataset.r);
      if (r === 2) { celebrate($('.canvas-box')); playWin(); mascotCheer(); }
      if (r === 0) { shame(); playLose(); }
      // sans modèle, l'effort vaut plus
      const gain = r === 2 ? (usedGuide ? 5 : 8) : r === 1 ? 2 : 0;
      setMastery(c.h, r === 2 ? 1 : r === 0 ? -1 : 0);
      state.stats.written++;
      if (gain) { addCoins(gain); toast(`+${gain} pièces`); } else save();
      $('#w-rate').innerHTML = `
        <div class="row">
          <button class="btn ghost" id="w-again">Recommencer ${c.h}</button>
          <button class="btn" id="w-next">Caractère suivant</button>
        </div>`;
      $('#w-again').onclick = () => startWriting(c);
      $('#w-next').onclick = () => startWriting();
    }));
  };
}

// Zone de dessin à la souris / au doigt
function setupCanvas(canvas) {
  const ctx = canvas.getContext('2d');
  const ratio = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  canvas.width = rect.width * ratio;
  canvas.height = rect.height * ratio;
  ctx.scale(ratio, ratio);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(8, rect.width / 26);

  const ink = SHOP.inks.find((k) => k.id === state.equipped.ink);
  const textColor = getComputedStyle(document.body).getPropertyValue('--text').trim();
  let hue = 0;
  let drawing = false;
  let locked = false;
  let strokes = 0;
  let last = null;

  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (locked) return;
    drawing = true;
    strokes++;
    last = pos(e);
    canvas.setPointerCapture(e.pointerId);
    // un point pour les touches rapides
    ctx.strokeStyle = colorNow();
    ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(last.x + 0.1, last.y); ctx.stroke();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    const p = pos(e);
    ctx.strokeStyle = colorNow();
    ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    last = p;
  });
  const stop = () => { drawing = false; };
  canvas.addEventListener('pointerup', stop);
  canvas.addEventListener('pointercancel', stop);

  function colorNow() {
    if (ink.color === 'rainbow') { hue = (hue + 4) % 360; return `hsl(${hue} 90% 60%)`; }
    if (ink.color === 'theme') return textColor;
    return ink.color;
  }

  return {
    clear: () => { ctx.clearRect(0, 0, canvas.width, canvas.height); strokes = 0; },
    isEmpty: () => strokes === 0,
    lock: () => { locked = true; drawing = false; },
  };
}

// =====================================================
//  Onglet SHOP
// =====================================================
const SHOP_SECTIONS = [
  { key: 'themes', slot: 'theme', title: 'Thèmes de couleurs' },
  { key: 'fonts', slot: 'font', title: 'Police des caractères' },
  { key: 'inks', slot: 'ink', title: 'Encre pour l’écriture' },
  { key: 'mascots', slot: 'mascot', title: 'Mascottes' },
];

function previewHTML(slot, it) {
  if (slot === 'theme') return `<div class="item-preview" style="background:linear-gradient(135deg, ${it.preview[0]} 55%, ${it.preview[1]} 55%)"></div>`;
  if (slot === 'font') return `<div class="item-preview" style="font-family:${esc(it.family)}">你好</div>`;
  if (slot === 'ink') {
    return it.color === 'rainbow'
      ? `<div class="item-preview zh"><span class="rainbow-text">写</span></div>`
      : `<div class="item-preview zh" style="color:${it.color === 'theme' ? 'var(--text)' : it.color}">写</div>`;
  }
  return `<div class="item-preview">${mascotHTML(it)}</div>`;
}

function renderShop() {
  const page = $('#page-shop');
  page.innerHTML = `
    <h1 class="page-title">Shop</h1>
    <p class="page-sub">Gagne des pièces en t’entraînant, puis personnalise ton appli. Tu as ${coinHTML(state.coins)}</p>
    <button class="trial-toggle ${state.trial ? 'on' : ''}" id="trial-toggle">
      <span class="trial-icon">🧪</span>
      <span class="trial-text">
        <b>Mode essai ${state.trial ? 'activé' : ''}</b>
        <small>${state.trial
          ? 'Tout est gratuit à essayer. Désactive-le pour retrouver tes vrais achats.'
          : 'Essaie tous les cosmétiques gratuitement, sans dépenser tes pièces.'}</small>
      </span>
      <span class="trial-switch"></span>
    </button>
    ${SHOP_SECTIONS.map(({ key, slot, title }) => `
      <h2 class="section-title">${title}</h2>
      <div class="shop-grid">
        ${SHOP[key].map((it) => {
          const id = `${slot}:${it.id}`;
          const owned = state.owned.includes(id);
          const equipped = state.equipped[slot] === it.id;
          let btn;
          if (equipped) btn = `<button class="btn ghost" disabled>Équipé ✓</button>`;
          else if (owned) btn = `<button class="btn ghost" data-equip="${id}">Équiper</button>`;
          else if (state.trial) btn = `<button class="btn ghost" data-equip="${id}">🧪 Essayer</button>`;
          else btn = `<button class="btn" data-buy="${id}" data-price="${it.price}" ${state.coins < it.price ? 'disabled' : ''}>${coinHTML(it.price)}</button>`;
          return `
            <div class="item ${equipped ? 'equipped' : ''}">
              ${previewHTML(slot, it)}
              <div class="item-name">${esc(it.name)}</div>
              ${btn}
            </div>`;
        }).join('')}
      </div>`).join('')}`;

  page.querySelectorAll('[data-buy]').forEach((b) => (b.onclick = () => {
    const price = Number(b.dataset.price);
    if (state.coins < price) return;
    state.coins -= price;
    state.owned.push(b.dataset.buy);
    equip(b.dataset.buy);
    toast('Acheté et équipé !');
  }));
  page.querySelectorAll('[data-equip]').forEach((b) => (b.onclick = () => equip(b.dataset.equip)));
  $('#trial-toggle', page).onclick = toggleTrial;
}

// Mode essai : on peut équiper sans acheter. En le quittant,
// chaque cosmétique non acheté est remplacé par celui offert au départ.
function toggleTrial() {
  state.trial = !state.trial;
  if (!state.trial) {
    for (const { key, slot } of SHOP_SECTIONS) {
      if (!state.owned.includes(`${slot}:${state.equipped[slot]}`)) {
        state.equipped[slot] = SHOP[key].find((it) => it.price === 0).id;
      }
    }
  }
  save();
  applyCosmetics();
  renderShop();
  toast(state.trial ? 'Mode essai activé : tout est gratuit' : 'Mode essai désactivé');
}

function equip(id) {
  const [slot, itemId] = id.split(':');
  state.equipped[slot] = itemId;
  save();
  applyCosmetics();
  renderShop();
}

// =====================================================
//  Démarrage
// =====================================================
const RENDER = { exercices: renderExercices, symboles: renderSymboles, shop: renderShop };

applyCosmetics();
showTab('exercices');
// la position de l'indicateur dépend des polices chargées
document.fonts && document.fonts.ready.then(moveIndicator);
