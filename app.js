'use strict';

const STORAGE_KEY = 'englischTrainer.v1';

const SEED_VOCAB = [
  { en: 'house', de: 'das Haus', sentence: 'The house is big.' },
  { en: 'dog', de: 'der Hund', sentence: 'The dog is friendly.' },
  { en: 'cat', de: 'die Katze', sentence: 'The cat sleeps a lot.' },
  { en: 'book', de: 'das Buch', sentence: 'I read a book every evening.' },
  { en: 'water', de: 'das Wasser', sentence: 'Please give me some water.' },
  { en: 'bread', de: 'das Brot', sentence: 'I eat bread for breakfast.' },
  { en: 'friend', de: 'der Freund / die Freundin', sentence: 'She is my best friend.' },
  { en: 'school', de: 'die Schule', sentence: 'The school is near my house.' },
  { en: 'teacher', de: 'der Lehrer / die Lehrerin', sentence: 'Our teacher is very nice.' },
  { en: 'apple', de: 'der Apfel', sentence: 'The apple is red and sweet.' },
  { en: 'car', de: 'das Auto', sentence: 'The car is fast.' },
  { en: 'computer', de: 'der Computer', sentence: 'I work on the computer.' },
  { en: 'to eat', de: 'essen', sentence: 'I eat an apple every day.' },
  { en: 'to drink', de: 'trinken', sentence: 'I drink water.' },
  { en: 'to go', de: 'gehen', sentence: 'I go to school by bus.' },
  { en: 'to speak', de: 'sprechen', sentence: 'I speak English and German.' },
  { en: 'morning', de: 'der Morgen', sentence: 'Good morning!' },
  { en: 'evening', de: 'der Abend', sentence: 'Good evening!' },
  { en: 'big', de: 'groß', sentence: 'The house is big.' },
  { en: 'small', de: 'klein', sentence: 'The cat is small.' },
  { en: 'happy', de: 'glücklich', sentence: 'I am happy today.' },
  { en: 'English', de: 'Englisch', sentence: 'English is fun.' },
  { en: 'German', de: 'Deutsch', sentence: 'I speak German.' }
];

const TYPE_META = {
  1: 'Deutsch → Englisch (schreiben)',
  2: 'Englisch hören → Deutsch wählen',
  3: 'Englisch → Deutsch (schreiben)',
  4: 'Englisch → Deutsch wählen',
  5: 'Deutsch → Englisch wählen',
  6: 'Englisch hören → Englisch schreiben',
  7: 'Lückensatz → Wort einsetzen',
  8: 'Aussprache selbst prüfen'
};

const FALLBACK = {
  en: ['house', 'dog', 'water', 'book', 'car'],
  de: ['das Haus', 'der Hund', 'das Wasser', 'das Buch', 'das Auto']
};

function $(sel) { return document.querySelector(sel); }

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function normalize(s) {
  return String(s || '').toLowerCase().trim().replace(/[.,!?;:'"()„“]/g, '').replace(/\s+/g, ' ');
}

function variants(field) {
  return String(field || '').split(/[,;/]| oder /i).map(normalize).filter(Boolean);
}

function isCorrect(input, field) {
  const n = normalize(input);
  return variants(field).some((v) => v === n);
}

function escReg(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

function todayISO() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function defaultSettings() {
  return {
    filter: { all: false, neu: true, schwach: true, stark: false },
    types: { 1: false, 2: true, 3: false, 4: true, 5: true, 6: false, 7: false, 8: true },
    mode: 'words',
    count: 10,
    voice: 'auto',
    rate: 0.9,
    theme: 'auto'
  };
}

function seedState() {
  return {
    vocab: SEED_VOCAB.map((v) => ({
      id: uid(), en: v.en, de: v.de, sentence: v.sentence || '',
      box: 1, correct: 0, wrong: 0, lastSeen: null, createdAt: Date.now()
    })),
    settings: defaultSettings(),
    sessions: []
  };
}

function normalizeState(s) {
  const d = defaultSettings();
  s.settings = Object.assign({}, d, s.settings || {});
  s.settings.filter = Object.assign({}, d.filter, s.settings.filter || {});
  s.settings.types = Object.assign({}, d.types, s.settings.types || {});
  if (!Array.isArray(s.sessions)) s.sessions = [];
  return s;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (s && Array.isArray(s.vocab) && s.settings) return normalizeState(s);
    return null;
  } catch (err) {
    return null;
  }
}

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (err) {}
}

let state = loadState();
if (!state) {
  state = seedState();
  save();
}

function enLang() {
  return state.settings.voice === 'en-GB' ? 'en-GB' : 'en-US';
}

function pickVoice() {
  if (!('speechSynthesis' in window)) return null;
  const voices = speechSynthesis.getVoices();
  if (!voices.length) return null;
  const lang = enLang();
  return voices.find((v) => v.lang === lang)
    || voices.find((v) => v.lang && v.lang.toLowerCase().indexOf('en') === 0)
    || null;
}

function speak(text) {
  if (!('speechSynthesis' in window)) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = enLang();
    const v = pickVoice();
    if (v) u.voice = v;
    u.rate = state.settings.rate;
    speechSynthesis.speak(u);
  } catch (err) {}
}

if ('speechSynthesis' in window) {
  speechSynthesis.onvoiceschanged = () => { speechSynthesis.getVoices(); };
}

function applyTheme() {
  const t = state.settings.theme;
  const dark = t === 'dark' || (t === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#000000' : '#0a84ff');
}

function showView(name) {
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-' + name));
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.nav === name));
  if (name === 'vocab') renderVocabList();
  if (name === 'stats') renderStats();
  if (name === 'quiz') renderQuizHome();
}

let editingId = null;

function resetVocabForm() {
  editingId = null;
  $('#vocab-form').reset();
  $('#vocab-form-title').textContent = 'Vokabel hinzufügen';
  $('#vocab-submit').textContent = 'Hinzufügen';
  $('#vocab-cancel').hidden = true;
}

$('#vocab-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const en = $('#input-en').value.trim();
  const de = $('#input-de').value.trim();
  const sentence = $('#input-sentence').value.trim();
  if (!en || !de) return;
  if (editingId) {
    const v = state.vocab.find((x) => x.id === editingId);
    if (v) { v.en = en; v.de = de; v.sentence = sentence; }
  } else {
    const existing = state.vocab.find((x) => normalize(x.en) === normalize(en));
    if (existing) {
      existing.de = de;
      if (sentence) existing.sentence = sentence;
    } else {
      state.vocab.push({ id: uid(), en, de, sentence, box: 1, correct: 0, wrong: 0, lastSeen: null, createdAt: Date.now() });
    }
  }
  save();
  resetVocabForm();
  renderVocabList();
});

$('#vocab-cancel').addEventListener('click', resetVocabForm);
$('#vocab-search').addEventListener('input', renderVocabList);

function renderVocabList() {
  const q = normalize($('#vocab-search').value);
  const items = state.vocab.filter((v) =>
    !q || normalize(v.en).indexOf(q) !== -1 || normalize(v.de).indexOf(q) !== -1 || normalize(v.sentence).indexOf(q) !== -1);
  $('#vocab-empty').hidden = state.vocab.length > 0;
  $('#vocab-list').innerHTML = items.map((v) => `
    <li class="vocab-item" data-id="${v.id}">
      <div class="vocab-main">
        <span class="vocab-en">${esc(v.en)}</span>
        <span class="vocab-de">${esc(v.de)}</span>
        ${v.sentence ? `<span class="vocab-sentence">${esc(v.sentence)}</span>` : ''}
        <span class="vocab-meta">
          <span class="box-badge box-${Math.min(5, Math.max(1, v.box))}">Box ${v.box}</span>
          <span class="muted">✓ ${v.correct} · ✗ ${v.wrong}</span>
        </span>
      </div>
      <div class="vocab-actions">
        <button class="icon-btn act-speak" type="button" title="Anhören">🔊</button>
        <button class="icon-btn act-edit" type="button" title="Bearbeiten">✏️</button>
        <button class="icon-btn act-del" type="button" title="Löschen">🗑</button>
      </div>
    </li>`).join('');
}

$('#vocab-list').addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  const li = e.target.closest('.vocab-item');
  const v = state.vocab.find((x) => x.id === li.dataset.id);
  if (!v) return;
  if (btn.classList.contains('act-speak')) speak(v.en);
  if (btn.classList.contains('act-del')) {
    if (confirm('„' + v.en + '“ wirklich löschen?')) {
      state.vocab = state.vocab.filter((x) => x.id !== v.id);
      save();
      renderVocabList();
    }
  }
  if (btn.classList.contains('act-edit')) {
    editingId = v.id;
    $('#input-en').value = v.en;
    $('#input-de').value = v.de;
    $('#input-sentence').value = v.sentence;
    $('#vocab-form-title').textContent = 'Vokabel bearbeiten';
    $('#vocab-submit').textContent = 'Speichern';
    $('#vocab-cancel').hidden = false;
    $('#input-en').focus();
  }
});

let session = null;

function poolForFilter() {
  const f = state.settings.filter;
  const items = state.vocab.slice();
  if (f.all) return items;
  const cats = [];
  if (f.neu) cats.push((v) => v.correct + v.wrong === 0);
  if (f.schwach) cats.push((v) => v.box <= 2);
  if (f.stark) cats.push((v) => v.box >= 4);
  if (!cats.length) return items;
  const ids = new Set();
  cats.forEach((fn) => items.forEach((v) => { if (fn(v)) ids.add(v.id); }));
  return items.filter((v) => ids.has(v.id));
}

function allowedTypes() {
  const t = state.settings.types || {};
  const enabled = [1, 2, 3, 4, 5, 6, 7, 8].filter((i) => t[i]);
  return enabled.length ? enabled : [2, 4, 5, 8];
}

function buildQuestions() {
  const pool = poolForFilter();
  if (!pool.length) return [];
  const count = state.settings.count;
  const types = allowedTypes();
  const qs = [];
  let bag = shuffle(pool);
  while (qs.length < count) {
    if (!bag.length) bag = shuffle(pool);
    const v = bag.pop();
    let type = types[Math.floor(Math.random() * types.length)];
    if (type === 7 && !v.sentence) type = 4;
    qs.push({ vocab: v, type, answered: false });
  }
  return qs;
}

function mcOptions(v, field) {
  const correct = field === 'de' ? v.de : v.en;
  const opts = [correct];
  const pool = shuffle(state.vocab.filter((x) => x.id !== v.id));
  for (const p of pool) {
    const val = field === 'de' ? p.de : p.en;
    if (val && opts.indexOf(val) === -1) opts.push(val);
    if (opts.length === 3) break;
  }
  for (const f of FALLBACK[field]) {
    if (opts.length >= 3) break;
    if (normalize(f) !== normalize(correct) && opts.indexOf(f) === -1) opts.push(f);
  }
  return shuffle(opts);
}

function renderQuizHome() {
  const pool = poolForFilter();
  const modeLabel = state.settings.mode === 'sentences' ? 'ganze Sätze' : 'nur Wörter';
  $('#quiz-area').innerHTML = `
    <div class="card quiz-home">
      <h2>Quiz starten</h2>
      <p class="muted">${pool.length} Vokabeln in der Auswahl · ${state.settings.count} Fragen · ${allowedTypes().length}/8 Variationen aktiv · Modus: ${modeLabel}</p>
      ${pool.length
        ? '<button class="btn primary big" id="quiz-start" type="button">▶ Quiz starten</button>'
        : '<p class="muted">Keine Vokabeln in dieser Auswahl. Füge Vokabeln hinzu oder passe die Auswahl in den Settings an.</p>'}
    </div>`;
  const start = $('#quiz-start');
  if (start) start.addEventListener('click', startQuiz);
}

function startQuiz() {
  const questions = buildQuestions();
  if (!questions.length) { renderQuizHome(); return; }
  session = { questions, index: 0, correct: 0 };
  renderQuestion();
}

function renderQuestion() {
  const q = session.questions[session.index];
  const v = q.vocab;
  let body = '';
  let autoSpeak = false;

  if (q.type === 1) {
    body = `<div class="prompt">${esc(v.de)}</div>
      <input type="text" id="quiz-input" class="quiz-input" autocomplete="off" autocapitalize="none" placeholder="englisches Wort eingeben …">
      <div class="quiz-actions"><button class="btn primary" id="quiz-check" type="button">Antwort prüfen</button></div>`;
  } else if (q.type === 3) {
    body = `<div class="prompt">${esc(v.en)}</div>
      <input type="text" id="quiz-input" class="quiz-input" autocomplete="off" placeholder="deutsches Wort eingeben …">
      <div class="quiz-actions"><button class="btn primary" id="quiz-check" type="button">Antwort prüfen</button></div>`;
  } else if (q.type === 6) {
    autoSpeak = true;
    body = `<div class="prompt small">🔊 Englisch anhören und aufschreiben</div>
      <div class="quiz-actions"><button class="btn" id="quiz-respeak" type="button">🔁 Nochmal anhören</button></div>
      <input type="text" id="quiz-input" class="quiz-input" autocomplete="off" autocapitalize="none" placeholder="gehörtes englisches Wort …">
      <div class="quiz-actions"><button class="btn primary" id="quiz-check" type="button">Antwort prüfen</button></div>`;
  } else if (q.type === 2) {
    autoSpeak = true;
    body = `<div class="prompt small">🔊 Englisch anhören …</div>
      <div class="quiz-actions"><button class="btn" id="quiz-respeak" type="button">🔁 Nochmal anhören</button></div>
      <div class="mc" id="quiz-mc"></div>`;
  } else if (q.type === 4 || q.type === 5) {
    const prompt = q.type === 4 ? v.en : v.de;
    const ctx = state.settings.mode === 'sentences' && v.sentence ? `<div class="context">${esc(v.sentence)}</div>` : '';
    body = `<div class="prompt">${esc(prompt)}</div>${ctx}<div class="mc" id="quiz-mc"></div>`;
  } else if (q.type === 7) {
    const gap = v.sentence.replace(new RegExp(escReg(v.en), 'i'), '_____');
    body = `<div class="prompt sentence">${esc(gap)}</div>
      <input type="text" id="quiz-input" class="quiz-input" autocomplete="off" autocapitalize="none" placeholder="fehlendes Wort eingeben …">
      <div class="quiz-actions"><button class="btn primary" id="quiz-check" type="button">Antwort prüfen</button></div>`;
  } else if (q.type === 8) {
    body = `<div class="prompt">${esc(v.en)}</div>
      <div class="quiz-actions"><button class="btn" id="quiz-speak" type="button">🔊 Anhören</button></div>
      <p class="muted">Sprich das Wort laut selbst aus und bewerte dich ehrlich:</p>
      <div class="quiz-actions">
        <button class="btn good" id="quiz-self-good" type="button">Kann ich gut</button>
        <button class="btn bad" id="quiz-self-bad" type="button">Nochmal üben</button>
      </div>`;
  }

  $('#quiz-area').innerHTML = `
    <div class="card quiz-card">
      <div class="quiz-top">
        <span>Frage ${session.index + 1} / ${session.questions.length}</span>
        <span class="quiz-type">${esc(TYPE_META[q.type])}</span>
      </div>
      ${body}
      <div id="quiz-feedback"></div>
    </div>`;

  wireQuestion(q);
  if (autoSpeak) setTimeout(() => speak(v.en), 250);
}

function wireQuestion(q) {
  const v = q.vocab;
  const fb = $('#quiz-feedback');
  const input = $('#quiz-input');
  const checkBtn = $('#quiz-check');
  const mc = $('#quiz-mc');

  function finish(ok, expected, chosenBtn) {
    if (q.answered) return;
    q.answered = true;
    applyResult(v, ok);
    if (ok) session.correct++;
    if (input) input.disabled = true;
    if (checkBtn) checkBtn.disabled = true;
    if (mc) {
      Array.from(mc.children).forEach((b) => {
        b.disabled = true;
        if (normalize(b.dataset.value) === normalize(expected)) b.classList.add('correct');
      });
      if (chosenBtn && !ok) chosenBtn.classList.add('wrong');
    }
    const last = session.index + 1 >= session.questions.length;
    fb.innerHTML = (ok
      ? '<div class="feedback good">✅ Richtig!</div>'
      : '<div class="feedback bad">❌ Falsch — richtig wäre: <strong>' + esc(expected) + '</strong></div>')
      + `<div class="quiz-actions"><button class="btn primary" id="quiz-next" type="button">${last ? 'Ergebnis anzeigen' : 'Weiter ▶'}</button></div>`;
    $('#quiz-next').addEventListener('click', nextQuestion);
  }

  if (checkBtn && input) {
    const expected = q.type === 3 ? v.de : v.en;
    const doCheck = () => {
      if (!input.value.trim()) return;
      finish(isCorrect(input.value, expected), expected);
    };
    checkBtn.addEventListener('click', doCheck);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') doCheck(); });
    input.focus();
  }

  if (mc) {
    const field = (q.type === 2 || q.type === 4) ? 'de' : 'en';
    const expected = field === 'de' ? v.de : v.en;
    mc.innerHTML = mcOptions(v, field).map((o) => `<button class="btn mc-btn" type="button" data-value="${esc(o)}">${esc(o)}</button>`).join('');
    mc.addEventListener('click', (e) => {
      const btn = e.target.closest('.mc-btn');
      if (!btn) return;
      finish(normalize(btn.dataset.value) === normalize(expected), expected, btn);
    });
  }

  const respeak = $('#quiz-respeak');
  if (respeak) respeak.addEventListener('click', () => speak(v.en));
  const speakBtn = $('#quiz-speak');
  if (speakBtn) speakBtn.addEventListener('click', () => speak(v.en));
  const selfGood = $('#quiz-self-good');
  if (selfGood) {
    selfGood.addEventListener('click', () => finish(true, v.en));
    $('#quiz-self-bad').addEventListener('click', () => finish(false, v.en));
  }
}

function applyResult(v, ok) {
  if (ok) {
    v.box = Math.min(5, v.box + 1);
    v.correct++;
  } else {
    v.box = 1;
    v.wrong++;
  }
  v.lastSeen = new Date().toISOString();
  save();
}

function nextQuestion() {
  session.index++;
  if (session.index >= session.questions.length) renderQuizSummary();
  else renderQuestion();
}

function renderQuizSummary() {
  const total = session.questions.length;
  const correct = session.correct;
  const pct = total ? Math.round((correct / total) * 100) : 0;
  state.sessions.push({ date: todayISO(), total, correct });
  save();
  $('#quiz-area').innerHTML = `
    <div class="card quiz-home">
      <h2>Ergebnis</h2>
      <div class="summary-big">${correct} / ${total}</div>
      <p class="muted">${pct} % richtig · Session gespeichert</p>
      <div class="quiz-actions">
        <button class="btn primary" id="quiz-again" type="button">🔁 Nochmal</button>
        <button class="btn" id="quiz-home" type="button">Zum Wortschatz</button>
      </div>
    </div>`;
  $('#quiz-again').addEventListener('click', startQuiz);
  $('#quiz-home').addEventListener('click', () => showView('vocab'));
}

function renderStats() {
  const v = state.vocab;
  const mastered = v.filter((x) => x.box >= 5).length;
  const today = state.sessions.filter((s) => s.date === todayISO());
  const todayTotal = today.reduce((a, s) => a + s.total, 0);
  const allTotal = state.sessions.reduce((a, s) => a + s.total, 0);
  const allCorrect = state.sessions.reduce((a, s) => a + s.correct, 0);
  const acc = allTotal ? Math.round((allCorrect / allTotal) * 100) : 0;
  const boxes = [1, 2, 3, 4, 5].map((b) => v.filter((x) => x.box === b).length);
  const maxBox = Math.max(1, ...boxes);
  const sessions = state.sessions.slice(-10).reverse();

  $('#stats-area').innerHTML = `
    <div class="card stats-grid">
      <div class="stat"><div class="stat-num">${v.length}</div><div class="stat-label">Vokabeln gesamt</div></div>
      <div class="stat"><div class="stat-num">${mastered}</div><div class="stat-label">gemeistert (Box 5)</div></div>
      <div class="stat"><div class="stat-num">${todayTotal}</div><div class="stat-label">heute geübt</div></div>
      <div class="stat"><div class="stat-num">${acc} %</div><div class="stat-label">Trefferquote gesamt</div></div>
    </div>
    <div class="card">
      <h2>Ranking-Verteilung</h2>
      ${[1, 2, 3, 4, 5].map((b, i) => `
        <div class="bar-row">
          <span class="bar-label">Box ${b}</span>
          <div class="bar"><div class="bar-fill box-${b}" style="width:${Math.round((boxes[i] / maxBox) * 100)}%"></div></div>
          <span class="bar-num">${boxes[i]}</span>
        </div>`).join('')}
    </div>
    <div class="card">
      <h2>Letzte Quiz-Sessions</h2>
      ${sessions.length
        ? `<ul class="session-list">${sessions.map((s) => `<li>${esc(s.date)} — ${s.correct}/${s.total} (${s.total ? Math.round((s.correct / s.total) * 100) : 0} %)</li>`).join('')}</ul>`
        : '<p class="muted">Noch keine Quiz-Sessions. Starte ein Quiz!</p>'}
    </div>`;
}

function exportJSON() {
  const data = {
    exportedAt: new Date().toISOString(),
    vocab: state.vocab.map((v) => ({ en: v.en, de: v.de, sentence: v.sentence }))
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'englisch-trainer-export.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(a.href);
}

function importText(text, filename) {
  let items = [];
  const trimmed = text.trim();
  if (/\.json$/i.test(filename || '') || trimmed[0] === '[' || trimmed[0] === '{') {
    const data = JSON.parse(trimmed);
    items = Array.isArray(data) ? data : (data.vocab || []);
  } else {
    trimmed.split(/\r?\n/).forEach((line) => {
      if (!line.trim()) return;
      const parts = line.indexOf(';') !== -1 ? line.split(';') : line.split(',');
      if (parts.length >= 2 && parts[0].trim()) {
        items.push({ en: parts[0].trim(), de: (parts[1] || '').trim(), sentence: (parts[2] || '').trim() });
      }
    });
  }
  let added = 0;
  let updated = 0;
  items.forEach((it) => {
    if (!it || !it.en) return;
    const existing = state.vocab.find((v) => normalize(v.en) === normalize(it.en));
    if (existing) {
      if (it.de) existing.de = it.de;
      if (it.sentence) existing.sentence = it.sentence;
      updated++;
    } else {
      state.vocab.push({ id: uid(), en: it.en, de: it.de || '', sentence: it.sentence || '', box: 1, correct: 0, wrong: 0, lastSeen: null, createdAt: Date.now() });
      added++;
    }
  });
  save();
  return { added, updated };
}

function handleImportFile(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const res = importText(String(reader.result), file.name);
      alert('Import fertig: ' + res.added + ' neu, ' + res.updated + ' aktualisiert.');
      renderVocabList();
    } catch (err) {
      alert('Import fehlgeschlagen — bitte JSON oder CSV (englisch;deutsch;satz) verwenden.');
    }
    e.target.value = '';
  };
  reader.readAsText(file);
}

function bindSettings() {
  const s = state.settings;
  $('#set-filter-all').checked = !!s.filter.all;
  $('#set-filter-neu').checked = !!s.filter.neu;
  $('#set-filter-schwach').checked = !!s.filter.schwach;
  $('#set-filter-stark').checked = !!s.filter.stark;
  Array.from(document.querySelectorAll('input[name="mode"]')).forEach((r) => { r.checked = r.value === s.mode; });
  $('#set-count').value = String(s.count);
  $('#set-voice').value = s.voice;
  $('#set-rate').value = String(s.rate);
  $('#rate-label').textContent = Number(s.rate).toFixed(2) + '×';
  $('#set-theme').value = s.theme;
  Array.from(document.querySelectorAll('.set-type')).forEach((cb) => { cb.checked = !!s.types[cb.dataset.type]; });

  const readFilters = () => {
    s.filter.all = $('#set-filter-all').checked;
    s.filter.neu = $('#set-filter-neu').checked;
    s.filter.schwach = $('#set-filter-schwach').checked;
    s.filter.stark = $('#set-filter-stark').checked;
    save();
  };
  ['set-filter-all', 'set-filter-neu', 'set-filter-schwach', 'set-filter-stark']
    .forEach((id) => $('#' + id).addEventListener('change', readFilters));
  Array.from(document.querySelectorAll('input[name="mode"]')).forEach((r) => r.addEventListener('change', () => {
    s.mode = document.querySelector('input[name="mode"]:checked').value;
    save();
  }));
  $('#set-count').addEventListener('change', (e) => {
    s.count = parseInt(e.target.value, 10) || 10;
    save();
  });
  $('#set-voice').addEventListener('change', (e) => { s.voice = e.target.value; save(); });
  $('#set-rate').addEventListener('input', (e) => {
    s.rate = parseFloat(e.target.value) || 0.9;
    $('#rate-label').textContent = s.rate.toFixed(2) + '×';
    save();
  });
  $('#set-theme').addEventListener('change', (e) => {
    s.theme = e.target.value;
    save();
    applyTheme();
  });
  Array.from(document.querySelectorAll('.set-type')).forEach((cb) => cb.addEventListener('change', () => {
    s.types[cb.dataset.type] = cb.checked;
    save();
  }));

  $('#btn-export').addEventListener('click', exportJSON);
  $('#btn-import').addEventListener('click', () => $('#import-file').click());
  $('#import-file').addEventListener('change', handleImportFile);
  $('#btn-reset').addEventListener('click', () => {
    if (!confirm('Wirklich alles löschen (Wortschatz, Ranking, Statistik)?')) return;
    state = seedState();
    save();
    applyTheme();
    bindSettings();
    renderVocabList();
    renderQuizHome();
    alert('Zurückgesetzt.');
  });
}

function init() {
  $('#module-badge').textContent = 'Modul: Vokabeln';
  applyTheme();
  bindSettings();
  renderVocabList();
  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => showView(t.dataset.nav)));
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
