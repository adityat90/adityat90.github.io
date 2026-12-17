/* Cyrillic reading trainer. Plain script, no dependencies. Uses globalThis.CYR (core.js). */
(function () {
'use strict';
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
const C = globalThis.CYR;
const LESSONS = C.LESSONS;
const NO_SIGNS = l => l.lo !== 'ь' && l.lo !== 'ъ';

/* ===================== helpers ===================== */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const k in (props || {})) {
    const v = props[k];
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  (function add(list) {
    for (const c of list) {
      if (c == null || c === false) continue;
      if (Array.isArray(c)) add(c);
      else e.append(c.nodeType ? c : document.createTextNode(String(c)));
    }
  })(kids);
  return e;
}
function shuffle(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const pickN = (a, n) => shuffle(a).slice(0, n);
const pct = (c, t) => t ? Math.round(100 * c / t) : 0;
const stripAcc = s => s.replace(/́/g, '');
const cap1 = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const lcase1 = s => s ? s[0].toLowerCase() + s.slice(1) : s;

/* ===================== state ===================== */
const KEY = 'cyr.v1';
const defaults = () => ({ done: {}, best: {}, srs: {}, theme: 'dark', song: '', mode: 'show', novoice: false, run: {} });
let S = (function () {
  try { return Object.assign(defaults(), JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { return defaults(); }
})();
function ensureRun() { if (!S.run || typeof S.run !== 'object') S.run = {}; }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage full or blocked */ } }
function unlocked() {
  let m = 0;
  for (let n = 1; n <= 5; n++) if (S.done[n]) m = n;
  return Math.min(5, Math.max(1, m + 1));
}

/* ===================== theme ===================== */
function applyTheme() {
  document.documentElement.dataset.theme = S.theme;
  const m = $('meta[name="theme-color"]');
  if (m) m.content = S.theme === 'light' ? '#faf7f3' : '#0e0d14';
  const b = $('#theme');
  if (b) { b.textContent = S.theme === 'light' ? '🌙' : '☀️'; b.setAttribute('aria-label', S.theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'); }
}

/* ===================== speech ===================== */
const hasTTS = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
let ruVoice = null, voicesLoaded = false, noticeShown = false;
function pickVoice() {
  if (!hasTTS) return;
  const vs = speechSynthesis.getVoices();
  voicesLoaded = vs.length > 0;
  ruVoice = vs.find(v => v.lang && v.lang.toLowerCase().startsWith('ru')) || null;
}
if (hasTTS) { pickVoice(); speechSynthesis.addEventListener('voiceschanged', pickVoice); }

function speak(text) {
  text = stripAcc(String(text || '')).trim();
  if (!text) return;
  if (!hasTTS) { voiceNotice(true); return; }
  pickVoice();
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ru-RU';
    u.rate = 0.8;
    if (ruVoice) u.voice = ruVoice;
    speechSynthesis.speak(u);
  } catch (e) { /* ignore */ }
  if (voicesLoaded && !ruVoice) voiceNotice(false);
}
function voiceNotice(unsupported) {
  if (noticeShown || S.novoice) return;
  noticeShown = true;
  const msg = unsupported
    ? 'This browser cannot speak text aloud, so tap-to-hear is unavailable.'
    : 'Audio needs a Russian voice installed. On Windows: Settings → Time & language → Speech → add Russian. On phones it usually exists already.';
  const n = h('div', { class: 'notice', role: 'status' }, h('div', {}, msg),
    h('button', { type: 'button', 'aria-label': 'Dismiss', onclick: () => { S.novoice = true; save(); n.remove(); } }, '×'));
  const app = $('#app');
  app.prepend(n);
}

/* Wrap runs of Cyrillic in trusted intro HTML so they become tap-to-hear. */
function wrapCyr(html) {
  const t = document.createElement('template');
  t.innerHTML = html;
  const walker = document.createTreeWalker(t.content, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const n of nodes) {
    const txt = n.nodeValue;
    if (!/[а-яё]/i.test(txt)) continue;
    const frag = document.createDocumentFragment();
    let last = 0;
    txt.replace(/[а-яёА-ЯЁ́]+/g, (m, off) => {
      if (off > last) frag.append(txt.slice(last, off));
      frag.append(h('span', { class: 'say', 'data-say': m }, m));
      last = off + m.length;
      return m;
    });
    if (last < txt.length) frag.append(txt.slice(last));
    n.replaceWith(frag);
  }
  return t.content;
}

/* ===================== popover + global taps ===================== */
const pop = () => $('#pop');
function hidePop() { pop().hidden = true; }
function showPop(el, x) {
  const p = pop();
  p.innerHTML = '';
  p.append(h('div', { class: 'pw' }, C.withStress(x), x.song ? h('span', { class: 'badge', style: 'margin-left:8px' }, '♪') : null),
    h('div', { class: 'pr' }, x.rom),
    h('div', {}, x.en),
    x.say ? h('div', { class: 'pr' }, 'said: ' + x.say) : null);
  p.hidden = false;
  const r = el.getBoundingClientRect();
  const w = p.offsetWidth, ph = p.offsetHeight;
  let top = r.bottom + 8;
  if (top + ph > innerHeight - 70) top = Math.max(8, r.top - ph - 8);
  p.style.top = top + 'px';
  p.style.left = Math.min(Math.max(8, r.left), innerWidth - w - 8) + 'px';
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-say]');
  if (!el) { if (!e.target.closest('#pop')) hidePop(); return; }
  const text = el.getAttribute('data-say');
  speak(text);
  if (el.classList.contains('stok') && S.mode === 'tap') el.classList.add('rev');
  if (el.hasAttribute('data-nopop')) { hidePop(); return; }
  const x = C.lookup(text);
  if (x) showPop(el, x); else hidePop();
});
window.addEventListener('scroll', hidePop, { passive: true });

/* ===================== drill engine ===================== */
function typedInput() {
  return h('input', { type: 'text', class: 'inp', autocapitalize: 'off', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done', 'aria-label': 'Type the standard spelling', placeholder: 'type it in English letters' });
}

/* An item = { render(card, submit(ok, feedbackHtml, speakText)), record?(ok) } */
/* Holds focus for a moment while one drill item is swapped for the next,
   so focus goes input → input and the phone keyboard never closes. */
const kbKeeper = h('input', { type: 'text', class: 'kb-keeper', tabindex: '-1', 'aria-hidden': 'true', autocomplete: 'off' });
document.body.append(kbKeeper);
function mountItem(host, item, o) {
  const prev = document.activeElement;
  if (prev && prev.matches && prev.matches('input.inp') && host.contains(prev)) kbKeeper.focus({ preventScroll: true });
  host.innerHTML = '';
  const card = h('div', { class: 'card drill' });
  host.append(card);
  let answered = false;
  const fb = h('div', { class: 'fb', hidden: true, 'aria-live': 'polite' });
  function submit(ok, html, say) {
    if (answered) return;
    answered = true;
    fb.hidden = false;
    fb.className = 'fb ' + (ok ? 'good' : 'bad');
    fb.innerHTML = html;
    const label = o.last ? 'Finish' : 'Next';
    const inp = $('input.inp', card);
    const rowBtn = $('.inrow .btn', card);
    if (inp && rowBtn) {
      // Typed drill: keep the input focused so the phone keyboard stays open.
      // The Check button turns into Next, and Enter moves on.
      rowBtn.textContent = label + ' →';
      rowBtn.disabled = false;
      rowBtn.addEventListener('click', o.onNext);
      setTimeout(() => inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); o.onNext(); } }), 0);
      inp.focus({ preventScroll: true });
    } else {
      const nb = h('button', { type: 'button', class: 'btn primary big', onclick: o.onNext }, label + ' →');
      card.append(nb);
      nb.focus({ preventScroll: true });
    }
    if (say) speak(say);
    o.onResult(ok);
  }
  if (o.retry) card.append(h('span', { class: 'retry' }, 'second try'));
  item.render(card, submit);
  card.querySelectorAll('.opts .opt, .vowels button').forEach((b, i) => { if (i < 9) b.dataset.k = i + 1; });
  card.append(fb);
  const inp = $('input.inp', card);
  if (inp) inp.focus({ preventScroll: true });
  activeCard = card;
}

/* ---- Full-screen drill mode ----
   Drills run in a fixed overlay sized to the visible viewport (above the phone
   keyboard). The page behind is locked, so nothing scrolls or jumps. */
let activeCard = null;
let F = null;
function fitFocus() {
  if (!F) return;
  const vv = window.visualViewport;
  F.el.style.top = (vv ? vv.offsetTop : 0) + 'px';
  F.el.style.height = (vv ? vv.height : window.innerHeight) + 'px';
}
if (window.visualViewport) {
  visualViewport.addEventListener('resize', fitFocus);
  visualViewport.addEventListener('scroll', fitFocus);
}
function openFocus(title, onClose) {
  if (!F) {
    const ttl = h('div', { class: 'fm-title' });
    const close = h('button', { type: 'button', class: 'fm-close', 'aria-label': 'Close drill' }, '✕');
    const extra = h('div', { class: 'fm-extra' });
    const body = h('div', { class: 'fm-body' });
    const el = h('div', { class: 'focusmode', role: 'dialog', 'aria-modal': 'true' },
      h('div', { class: 'fm-head' }, ttl, close), extra, body);
    F = { el, ttl, close, extra, body, onClose: null };
    close.addEventListener('click', () => { const f = F.onClose; closeFocus(); if (f) f(); else route(); });
    document.body.append(el);
    document.documentElement.classList.add('drilling');
  }
  F.ttl.textContent = title || '';
  F.onClose = onClose || null;
  F.extra.innerHTML = '';
  F.body.innerHTML = '';
  fitFocus();
  return F;
}
function closeFocus() {
  if (!F) return;
  F.el.remove();
  F = null;
  activeCard = null;
  document.documentElement.classList.remove('drilling');
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && F) F.close.click(); });
/* Keyboard shortcuts for button drills: 1-9 pick an option or vowel. */
document.addEventListener('keydown', e => {
  if (!activeCard || !activeCard.isConnected || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.matches && e.target.matches('input, textarea')) return;
  if (/^[1-9]$/.test(e.key)) {
    const opts = activeCard.querySelectorAll('.opts .opt, .vowels button');
    const b = opts[+e.key - 1];
    if (b && !b.disabled) { e.preventDefault(); b.click(); }
  }
});

/* Runs items one after another; wrong ones are re-queued once at the end. */
function runDrill(host, items, onDone, opts) {
  opts = opts || {};
  const r = opts.resume;
  const total = r ? r.total : items.length;
  let queue = r ? r.queue : items.map(item => ({ item, retry: false }));
  let seen = r ? r.seen : 0, good = r ? r.good : 0;
  // Saves what's left so a reload or a later visit picks up here.
  const persist = cur => opts.onSave && opts.onSave({
    total, seen, good,
    queue: (cur ? [cur] : []).concat(queue).map(q => ({ k: q.item.key, retry: q.retry })),
  });
  const f = openFocus(opts.title, opts.onClose);
  const bar = h('i', { style: 'width:0%' });
  const lab = h('span', {}, '');
  const stage = h('div');
  f.extra.append(h('div', { class: 'progress' }, bar), h('div', { class: 'prog-l' }, lab));
  f.body.append(stage);
  function step() {
    if (!queue.length) { onDone({ correct: good, total }); return; }
    const q = queue.shift();
    persist(q);
    bar.style.width = pct(seen, total) + '%';
    lab.textContent = seen + ' of ' + total + ' done · ' + good + ' right first try';
    mountItem(stage, q.item, {
      retry: q.retry,
      last: !queue.length,
      onResult: ok => {
        if (!q.retry) {
          seen++;
          if (ok) good++; else queue.push({ item: q.item, retry: true });
          if (q.item.record) q.item.record(ok);
        }
        persist(null);
        bar.style.width = pct(seen, total) + '%';
        lab.textContent = seen + ' of ' + total + ' done · ' + good + ' right first try';
      },
      onNext: step,
    });
  }
  if (!total) onDone({ correct: 0, total: 0 }); else step();
}

/* ---- item builders ---- */
function typedItem(o) {
  return {
    key: o.key,
    record: o.record,
    render(card, submit) {
      if (o.badge) card.append(h('span', { class: 'badge', title: 'Word from the song' }, '♪ song'));
      card.append(o.prompt());
      const inp = typedInput();
      const go = () => {
        const v = inp.value.trim();
        if (!v || inp.dataset.done) return;
        // Not readOnly: Android hides the keyboard for read-only inputs.
        inp.dataset.done = '1';
        const kept = inp.value;
        inp.addEventListener('input', () => { inp.value = kept; });
        const ok = o.check(v);
        submit(ok, o.fb(ok, v), o.say);
      };
      const btn = h('button', { type: 'button', class: 'btn primary', onclick: go }, 'Check');
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
      card.append(h('div', { class: 'inrow' }, inp, btn));
    },
  };
}

const LETTER_ACCEPT = L => L.lo === 'е' ? ['ye', 'e'] : [L.rom];
function letterItem(L, which, record) {
  const acc = LETTER_ACCEPT(L);
  return typedItem({
    key: 'L:' + L.lo + ':' + which,
    record,
    prompt: () => h('div', { class: 'prompt', 'data-say': L.lo, 'data-nopop': '' }, L[which]),
    check: v => acc.includes(C.normalize(v)),
    fb: ok => (ok ? '<div class="head">✓ Correct</div>' : '<div class="head">✗ Not quite</div>') +
      '<div>' + esc(L.up + ' ' + L.lo) + ' is typed <b>' + esc(L.lo === 'е' ? 'ye / e' : L.rom) + '</b> — ' + esc(L.sound) + '</div>',
    say: L.lo,
  });
}

function wordFb(x, ok, extra) {
  return '<div class="head">' + (ok ? '✓ Correct' : '✗ Standard spelling: <b>' + esc(x.rom) + '</b>') + '</div>' +
    (ok ? '<div>Spelled <b>' + esc(x.rom) + '</b></div>' : '') +
    '<div class="fw" data-say="' + esc(x.w) + '" data-nopop>' + esc(C.withStress(x)) + ' 🔊</div>' +
    '<div>' + esc(x.en) + '</div>' +
    (x.say ? '<div>Really said: <b>' + esc(x.say) + '</b></div>' : '') + (extra || '');
}
function wordItem(x, opts) {
  opts = opts || {};
  return typedItem({
    key: (opts.hand ? 'H:' : 'W:') + x.w,
    badge: x.song,
    prompt: () => h('div', { class: 'prompt ' + (opts.hand ? 'hand' : 'word'), 'data-say': x.w, 'data-nopop': '' }, C.display(x)),
    check: v => C.checkAnswer(v, x.w),
    fb: ok => wordFb(x, ok, opts.hand ? '<div class="small dim">Printed: ' + esc(C.withStress(x)) + '</div>' : ''),
    say: x.w,
  });
}

function stressItem(x) {
  return {
    key: 'S:' + x.w,
    render(card, submit) {
      if (x.song) card.append(h('span', { class: 'badge' }, '♪ song'));
      card.append(h('p', { class: 'dim small' }, 'Tap the stressed vowel.'));
      const word = C.display(x);
      const btns = [];
      const row = h('div', { class: 'vowels' });
      [...word].forEach((ch, i) => {
        if (C.VOWELS.includes(ch.toLowerCase())) {
          const b = h('button', { type: 'button', 'aria-label': 'vowel ' + ch }, ch);
          b.addEventListener('click', () => {
            btns.forEach(bb => bb.disabled = true);
            const ok = i === x.st;
            b.classList.add(ok ? 'good' : 'bad');
            if (!ok) btns.find(bb => bb._i === x.st)?.classList.add('good');
            submit(ok, (ok ? '<div class="head">✓ Correct</div>' : '<div class="head">✗ The stress is on the highlighted vowel</div>') +
              '<div class="fw" data-say="' + esc(x.w) + '" data-nopop>' + esc(C.withStress(x)) + ' 🔊</div><div>' + esc(x.en) + '</div>', x.w);
          });
          b._i = i;
          btns.push(b);
          row.append(b);
        } else row.append(h('span', {}, ch));
      });
      card.append(row);
    },
  };
}

function choiceItem(x, others) {
  return {
    key: 'C:' + x.w,
    render(card, submit) {
      card.append(h('div', { class: 'prompt word', 'data-say': x.w, 'data-nopop': '' }, C.display(x)),
        h('p', { class: 'dim small' }, 'How is it really said?'));
      const sayOpts = [x.say, x.rom];
      const spare = shuffle(others.filter(s => !sayOpts.includes(s)))[0];
      const opts = shuffle([x.say, x.rom, spare].filter(Boolean));
      const wrap = h('div', { class: 'opts' });
      const bs = opts.map(o => {
        const b = h('button', { type: 'button', class: 'opt' }, o);
        b.addEventListener('click', () => {
          bs.forEach(bb => { bb.disabled = true; if (bb.textContent === x.say) bb.classList.add('good'); });
          const ok = o === x.say;
          if (!ok) b.classList.add('bad');
          submit(ok, (ok ? '<div class="head">✓ Correct</div>' : '<div class="head">✗ Said: <b>' + esc(x.say) + '</b></div>') +
            '<div>Letter by letter it looks like <b>' + esc(x.rom) + '</b>, but it is said <b>' + esc(x.say) + '</b>.</div>' +
            '<div class="fw" data-say="' + esc(x.w) + '" data-nopop>' + esc(C.withStress(x)) + ' 🔊</div><div>' + esc(x.en) + '</div>', x.w);
        });
        return b;
      });
      wrap.append(...bs);
      card.append(wrap);
    },
  };
}

/* ===================== views ===================== */
const root = () => $('#app');
let cleanups = [];

/* ---- Learn ---- */
function nextLesson() {
  for (let n = 1; n <= LESSONS.length; n++) if (!S.done[n]) return n;
  return 0;
}
function viewLearn(el) {
  const U = unlocked();
  const N = C.songWordsReadableBy(U).length;
  el.append(h('h1', {}, 'Learn to read Russian'));
  el.append(h('div', { class: 'strip' },
    h('div', {}, '♪ Your goal: read the song'),
    h('b', {}, N + ' of ' + C.SONG_TOTAL + ' song words you can read'),
    h('div', { class: 'bar' }, h('i', { style: 'width:' + pct(N, C.SONG_TOTAL) + '%' }))));
  const nxt = nextLesson();
  for (const L of LESSONS) {
    const done = !!S.done[L.n];
    const pv = L.kind === 'letters' ? L.letters.map(c => c.toUpperCase()).join(' ')
      : ({ stress: 'Ударе́ние', cursive: 'Рукопись', exceptions: 'Что?', test: '★ ★ ★' })[L.kind];
    const status = done ? '✓ Done' + (S.best[L.n] != null ? ' · best ' + S.best[L.n] + '%' : '')
      : S.run && S.run[L.n] ? 'In progress'
      : (L.n === nxt ? 'Up next' : (S.best[L.n] != null ? 'Best ' + S.best[L.n] + '%' : ''));
    el.append(h('a', { class: 'lcard' + (done ? ' done' : '') + (L.n === nxt ? ' next' : ''), href: '#/lesson/' + L.n },
      h('div', { class: 'num' }, done ? '✓' : String(L.n)),
      h('div', {}, h('div', { class: 't' }, L.title), h('div', { class: 's' }, L.sub)),
      h('div', { class: 'pv' + (L.kind === 'cursive' ? ' hand' : '') }, pv),
      h('div', { class: 'st' }, status)));
  }
  el.append(h('p', { class: 'dim small' }, 'All lessons are open any time. Complete a lesson by scoring 80% or more on its final drill. Letters unlocked so far: lessons 1 to ' + U + '.'));
  el.append(h('button', {
    type: 'button', class: 'btn ghost',
    onclick: () => {
      if (!confirm('Reset all progress (completed lessons, scores, flashcards)? Your saved song text stays.')) return;
      S.done = {}; S.best = {}; S.srs = {}; save(); route();
    },
  }, 'Reset progress'));
}

/* Rebuild a saved drill item from its key. */
function itemFromKey(k) {
  const [t, a, b] = k.split(':');
  if (t === 'L') { const L = C.LETTERS.find(l => l.lo === a); return L && letterItem(L, b); }
  const x = C.lookup(a);
  if (!x) return null;
  if (t === 'W') return wordItem(x);
  if (t === 'H') return wordItem(x, { hand: true });
  if (t === 'S') return stressItem(x);
  if (t === 'C') return choiceItem(x, C.WORDS.filter(w => w.say).map(w => w.say));
  return null;
}

/* ---- lesson helpers ---- */
function lessonHeader(L) {
  return h('div', {}, h('p', { class: 'dim small' }, h('a', { href: '#/' }, '← All lessons'), ' · Lesson ' + L.n),
    h('h1', {}, L.title), h('p', { class: 'dim' }, L.sub),
    h('div', { class: 'card intro' }, wrapCyr(L.intro)));
}

/* stages: [{title, sub, items: () => [item]}] */
function playStages(host, stages, onFinish, n) {
  ensureRun();
  let results = [];
  const saveRun = (stage, drill) => { S.run[n] = { stage, results: results.slice(), drill: drill || null }; save(); };
  function intro(i, label) {
    host.innerHTML = '';
    host.append(h('div', { class: 'card' }, h('h2', {}, stages[i].title), stages[i].sub ? h('p', { class: 'dim' }, stages[i].sub) : null,
      h('button', { type: 'button', class: 'btn primary big', onclick: () => run(i) }, label || 'Start')));
  }
  function run(i, resume) {
    runDrill(null, resume ? [] : stages[i].items(), res => {
      results.push(res);
      if (i + 1 < stages.length) saveRun(i + 1, null); else { delete S.run[n]; save(); }
      if (i + 1 < stages.length) {
        const f = openFocus(stages[i].title);
        f.body.append(h('div', { class: 'card' }, h('div', { class: 'score' }, res.correct + ' / ' + res.total),
          h('p', { class: 'dim', style: 'text-align:center' }, 'right first try'),
          h('p', {}, 'Next: ' + stages[i + 1].title + (stages[i + 1].sub ? '. ' + stages[i + 1].sub : '')),
          h('button', { type: 'button', class: 'btn primary big', onclick: () => run(i + 1) }, 'Continue →')));
        $('.btn.primary', f.body).focus({ preventScroll: true });
      } else { closeFocus(); onFinish(results); }
    }, { resume, title: stages[i].title, onSave: d => saveRun(i, d) });
  }
  // A drill left half-way is offered back.
  const saved = S.run[n];
  if (saved && stages[saved.stage]) {
    results = saved.results || [];
    const d = saved.drill;
    const queue = d ? d.queue.map(q => ({ item: itemFromKey(q.k), retry: q.retry })).filter(q => q.item) : null;
    const st = stages[saved.stage];
    host.innerHTML = '';
    host.append(h('div', { class: 'card' }, h('h2', {}, 'Pick up where you left off'),
      h('p', { class: 'dim' }, st.title + (d ? ' · ' + d.seen + ' of ' + d.total + ' done · ' + d.good + ' right first try' : '')),
      h('button', { type: 'button', class: 'btn primary big', 'data-resume': '', onclick: () => {
        if (queue && queue.length) run(saved.stage, { queue, seen: d.seen, good: d.good, total: d.total });
        else run(saved.stage);
      } }, 'Resume'),
      h('button', { type: 'button', class: 'btn ghost', style: 'width:100%;margin-top:8px', onclick: () => { delete S.run[n]; save(); results = []; intro(0, 'Start'); } }, 'Start over')));
    return;
  }
  intro(0, 'Start');
}

function endScreen(host, L, results, score) {
  const c = score.correct, t = score.total, p = pct(c, t);
  const pass = p >= 80;
  if (pass) S.done[L.n] = true;
  if (S.best[L.n] == null || p > S.best[L.n]) S.best[L.n] = p;
  save();
  host.innerHTML = '';
  const readable = C.songWordsReadableBy(L.n).length;
  const card = h('div', { class: 'card' },
    h('div', { class: 'score' }, p + '%'),
    h('p', { class: 'dim', style: 'text-align:center' }, c + ' of ' + t + ' right first try' +
      (results.length > 1 ? ' (' + results.map(r => r.correct + '/' + r.total).join(' + ') + ')' : '')),
    h('p', { style: 'text-align:center;font-weight:800' }, pass ? '✓ Lesson ' + L.n + ' complete!' : 'You need 80% to complete this lesson. Have another go.'),
    h('div', { class: 'strip' }, h('b', {}, '♪ ' + readable + ' of ' + C.SONG_TOTAL + ' song words you can now read')));
  host.append(card);
  const newSong = L.kind === 'letters' ? shuffle(C.wordsForLesson(L.n).filter(x => x.song)) : [];
  if (newSong.length) {
    host.append(h('div', { class: 'card' }, h('h2', {}, 'New song words from this lesson'), h('p', { class: 'dim small' }, 'Tap to hear them.'),
      h('div', { class: 'chips' }, newSong.map(x => h('span', { class: 'chip', 'data-say': x.w }, C.display(x))))));
  }
  const nextHref = L.n < LESSONS.length ? '#/lesson/' + (L.n + 1) : '#/song';
  host.append(h('div', { class: 'row' },
    h('a', { class: 'btn primary', href: nextHref }, L.n < LESSONS.length ? 'Next lesson →' : 'Go to the Song →'),
    h('button', { type: 'button', class: 'btn', onclick: () => route() }, 'Try again'),
    h('a', { class: 'btn ghost', href: '#/' }, 'All lessons')));
  host.scrollIntoView({ block: 'start' });
}

function letterCard(l) {
  const sign = !NO_SIGNS(l);
  const typeTxt = sign ? '(nothing)' : (l.lo === 'е' ? 'ye / e (see rule)' : l.rom);
  const sayTxt = l.lo === 'ь' ? 'мягкий знак' : l.lo === 'ъ' ? 'твёрдый знак' : l.lo;
  return h('div', { class: 'card lc' },
    h('button', { type: 'button', class: 'glyph', 'data-say': sayTxt, 'data-nopop': '', 'aria-label': 'Hear ' + l.lo }, l.up + ' ' + l.lo),
    h('div', { class: 'hd' }, l.up + ' ' + l.lo),
    h('div', { class: 'type' }, 'Type: ', h('b', {}, typeTxt)),
    h('div', { class: 'sound' }, l.sound),
    h('div', { class: 'tip' }, l.tip));
}

function lessonWords(n) {
  const mine = C.wordsForLesson(n);
  const song = mine.filter(x => x.song);
  const rest = shuffle(mine.filter(x => !x.song));
  return shuffle(song.concat(rest.slice(0, Math.max(0, 15 - song.length))));
}

function viewLesson(el, n) {
  const L = LESSONS[n - 1];
  if (!L) { el.append(h('p', {}, 'No such lesson. '), h('a', { href: '#/' }, 'Back')); return; }
  el.append(lessonHeader(L));
  if (S.run && S.run[n]) el.append(h('div', { class: 'card resume-top' }, h('b', {}, 'You\'re part-way through a drill.'),
    h('button', { type: 'button', class: 'btn primary', onclick: () => $('[data-resume]', stageHost)?.click() }, 'Resume →')));
  const stageHost = h('div');
  const finish = (results, score) => endScreen(stageHost, L, results, score);
  const lastScore = r => r[r.length - 1];

  if (L.kind === 'letters') {
    const letters = L.letters.map(c => C.LETTERS.find(l => l.lo === c)).filter(Boolean);
    letters.forEach(l => el.append(letterCard(l)));
    el.append(stageHost);
    playStages(stageHost, [
      { title: 'Drill 1 · Letters', sub: 'Type the standard spelling of each letter (capital and small). ь and ъ are silent signs, so they are not in the drill.',
        items: () => shuffle(letters.filter(NO_SIGNS).flatMap(l => [letterItem(l, 'up'), letterItem(l, 'lo')])) },
      { title: 'Drill 2 · Read words', sub: 'Sound out each word and type its standard spelling. Song words are marked ♪.',
        items: () => lessonWords(n).map(x => wordItem(x)) },
    ], r => finish(r, lastScore(r)), n);
  } else if (L.kind === 'stress') {
    el.append(stageHost);
    playStages(stageHost, [{ title: 'Drill · Find the stress', sub: 'Tap the vowel that is stressed.',
      items: () => L.drill.map(w => C.lookup(w)).filter(x => x && x.st >= 0).map(stressItem) }], r => finish(r, lastScore(r)), n);
  } else if (L.kind === 'cursive') {
    el.append(h('div', { class: 'card' }, h('h2', {}, 'All 33 letters'), h('div', { class: 'grid' },
      C.LETTERS.map(l => h('div', { class: 'gc', 'data-say': l.lo, 'data-nopop': '' },
        h('div', { class: 'a' }, l.up + ' ' + l.lo), h('div', { class: 'b' }, l.up + ' ' + l.lo))))));
    el.append(stageHost);
    playStages(stageHost, [{ title: 'Drill · Read the handwriting', sub: 'Type the standard spelling of each handwritten word.',
      items: () => shuffle(L.drill.map(w => C.lookup(w) || { w, st: -1, en: '', say: null, cap: false, song: false, rom: C.romanize(w) })).map(x => wordItem(x, { hand: true })) }],
      r => finish(r, lastScore(r)), n);
  } else if (L.kind === 'exceptions') {
    el.append(stageHost);
    const ex = C.WORDS.filter(x => x.say);
    playStages(stageHost, [{ title: 'Drill · How is it really said?', sub: 'Pick the real pronunciation.',
      items: () => shuffle(ex).map(x => choiceItem(x, ex.map(e => e.say))) }], r => finish(r, lastScore(r)), n);
  } else if (L.kind === 'test') {
    el.append(stageHost);
    playStages(stageHost, [
      { title: 'Round 1 · Mixed words', sub: L.testSize + ' words from across the course.',
        items: () => pickN(C.WORDS.filter(x => !x.song), L.testSize).map(x => wordItem(x)) },
      { title: 'Song round', sub: L.songSize + ' words from the song, one at a time.',
        items: () => pickN(C.WORDS.filter(x => x.song), L.songSize).map(x => wordItem(x)) },
    ], r => finish(r, { correct: r.reduce((a, b) => a + b.correct, 0), total: r.reduce((a, b) => a + b.total, 0) }), n);
  }
}

/* ---- Cards (Leitner SRS) ---- */
const DAY = 86400000;
const INTERVAL = [0, 1, 2, 4, 8];
function viewCards(el) {
  const U = unlocked();
  const cards = C.lettersUpTo(U).filter(NO_SIGNS).flatMap(L => [{ key: L.lo + 'U', L, which: 'up' }, { key: L.lo + 'L', L, which: 'lo' }]);
  const st = c => S.srs[c.key] || { box: 1, due: 0 };
  const now = Date.now();
  const due = cards.filter(c => st(c).due <= now);
  el.append(h('h1', {}, 'Flashcards'),
    h('p', { class: 'dim' }, 'Each letter is two cards: capital and small. Right moves a card up a box; wrong sends it back to box 1. Letters from lessons 1 to ' + U + '.'));
  const counts = [1, 2, 3, 4, 5].map(b => cards.filter(c => st(c).box === b).length);
  el.append(h('div', { class: 'boxes' }, counts.map((n, i) => h('div', {}, h('b', {}, n), 'Box ' + (i + 1) + ' · ' + INTERVAL[i] + 'd'))));
  const host = h('div');
  el.append(host);
  function session(list, label) {
    host.innerHTML = '';
    const items = pickN(list, 20).map(c => letterItem(c.L, c.which, ok => {
      const s = st(c);
      const box = ok ? Math.min(5, s.box + 1) : 1;
      S.srs[c.key] = { box, due: Date.now() + INTERVAL[box - 1] * DAY };
      save();
    }));
    const box = h('div');
    host.append(box);
    runDrill(box, items, res => {
      closeFocus();
      box.innerHTML = '';
      box.append(h('div', { class: 'card' }, h('div', { class: 'score' }, res.correct + ' / ' + res.total),
        h('p', { class: 'dim', style: 'text-align:center' }, 'right first try'),
        h('button', { type: 'button', class: 'btn primary big', onclick: () => route() }, 'Done')));
    }, { title: 'Flashcards' });
  }
  if (due.length) {
    host.append(h('div', { class: 'card' }, h('h2', {}, due.length + ' card' + (due.length === 1 ? '' : 's') + ' due'),
      h('button', { type: 'button', class: 'btn primary big', onclick: () => session(due) }, 'Start (up to 20)')));
  } else {
    host.append(h('div', { class: 'card' }, h('h2', {}, 'Nothing due right now ✓'), h('p', { class: 'dim' }, 'Come back later, or practise anyway.'),
      h('button', { type: 'button', class: 'btn primary big', onclick: () => session(cards) }, 'Practise anyway')));
  }
}

/* ---- Reader ---- */
function viewReader(el) {
  const U = unlocked();
  let songOnly = false, streak = 0, best = 0, right = 0, tries = 0;
  const recent = [];
  el.append(h('h1', {}, 'Reader'), h('p', { class: 'dim' }, 'Endless words using letters from lessons 1 to ' + U + '. Sound it out and type the standard spelling.'));
  const sStreak = h('b', {}, '0'), sAcc = h('b', {}, '–'), sBest = h('b', {}, '0');
  el.append(h('div', { class: 'stats' }, h('div', {}, sStreak, 'streak'), h('div', {}, sBest, 'best streak'), h('div', {}, sAcc, 'accuracy')));
  const cb = h('input', { type: 'checkbox', id: 'songonly' });
  cb.addEventListener('change', () => { songOnly = cb.checked; recent.length = 0; });
  el.append(h('label', { class: 'toggle' }, cb, '♪ Song words only'));
  const startBtn = h('button', { type: 'button', class: 'btn primary big' }, 'Start reading');
  el.append(h('div', { class: 'card' }, startBtn));
  let host = null;
  startBtn.addEventListener('click', () => {
    const f = openFocus('Reader', () => route());
    f.extra.append(h('div', { class: 'fm-stats' }, 'Streak ', sStreak, ' · best ', sBest, ' · accuracy ', sAcc));
    host = h('div');
    f.body.append(host);
    recent.length = 0;
    next();
  });
  function pool() { return C.WORDS.filter(x => x.lesson <= U && (!songOnly || x.song)); }
  function next() {
    const all = pool();
    if (!all.length) { host.innerHTML = ''; host.append(h('div', { class: 'card' }, 'No words available with these settings yet.')); return; }
    const avoid = recent.slice(-Math.min(10, all.length - 1));
    const x = shuffle(all.filter(w => !avoid.includes(w.w)))[0];
    recent.push(x.w);
    mountItem(host, wordItem(x), {
      onNext: next,
      onResult: ok => {
        tries++;
        if (ok) { right++; streak++; best = Math.max(best, streak); } else streak = 0;
        sStreak.textContent = streak; sBest.textContent = best; sAcc.textContent = pct(right, tries) + '%';
      },
    });
    host.querySelector('input')?.focus({ preventScroll: true });
  }
}

/* ---- Song ---- */
const CYR_WORD = /[а-яёА-ЯЁ́]+(?:-[а-яёА-ЯЁ́]+)*/g;
function songNeeded(text, U) {
  const need = new Set();
  for (const ch of text.toLowerCase()) { const l = C.LETTERS.find(L => L.lo === ch); if (l && l.lesson > U) need.add(l); }
  return C.LETTERS.filter(l => need.has(l));
}
function markLetters(word, U) {
  const frag = document.createDocumentFragment();
  const chars = [...word];
  for (let i = 0; i < chars.length; i++) {
    let s = chars[i];
    while (chars[i + 1] === '́') { s += chars[i + 1]; i++; }
    const l = C.LETTERS.find(L => L.lo === s[0].toLowerCase());
    frag.append(l && l.lesson > U ? h('mark', {}, s) : s);
  }
  return frag;
}
function songToken(tok, tail, U) {
  const x = C.lookup(tok);
  let shown = tok, rom = C.romanize(tok);
  if (x) {
    shown = C.withStress(x);
    shown = /^[А-ЯЁ]/.test(tok) ? cap1(shown) : lcase1(shown);
    rom = x.rom;
  }
  const sw = h('span', { class: 'sw' }, markLetters(shown, U), tail ? h('span', { class: 'pn' }, tail) : null);
  return h('span', { class: 'stok' + (x && x.say ? ' exc' : ''), 'data-say': tok },
    sw, h('span', { class: 'sr' }, rom), x && x.say ? h('span', { class: 'sd' }, 'said: ' + x.say) : null);
}
function songLine(line, U) {
  const wrap = h('div', { class: 'line' });
  let last = 0, m;
  CYR_WORD.lastIndex = 0;
  const found = [];
  while ((m = CYR_WORD.exec(line))) found.push({ t: m[0], i: m.index });
  const lead = line.slice(0, found.length ? found[0].i : 0).trim();
  if (lead) wrap.append(h('span', { class: 'plain' }, lead));
  found.forEach((f, k) => {
    const end = f.i + f.t.length;
    const between = line.slice(end, k + 1 < found.length ? found[k + 1].i : line.length);
    const tail = (between.match(/^\S*/) || [''])[0];
    const rest = between.slice(tail.length).trim();
    wrap.append(songToken(f.t, tail, U));
    if (rest) wrap.append(h('span', { class: 'plain' }, rest));
  });
  wrap.append(h('button', { type: 'button', class: 'spk', 'aria-label': 'Hear this line', onclick: () => speak(line.replace(/[^а-яёА-ЯЁ́\s'-]/g, ' ')) }, '🔊'));
  return wrap;
}
function viewSong(el, forceEdit) {
  if (!S.song.trim() || forceEdit) { songEditor(el); return; }
  const U = unlocked();
  el.append(h('h1', {}, 'Song'));
  el.append(h('div', { class: 'note' }, 'Stress marks come from the built-in word list; words not in it show none. See lesson 6 and 8.'));
  const need = songNeeded(S.song, U);
  el.append(h('div', { class: 'card' }, need.length
    ? [h('b', {}, 'Letters you still need for this text: '), need.map(l => h('a', { class: 'chip', href: '#/lesson/' + l.lesson, title: 'Lesson ' + l.lesson, style: 'margin:2px 4px 2px 0' }, l.up))]
    : h('b', {}, 'You know every letter in this text ✓')));
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Romanization' });
  const body = h('div', { class: 'mode-' + S.mode });
  [['show', 'Show'], ['tap', 'Tap'], ['hide', 'Hide']].forEach(([k, t]) => {
    seg.append(h('button', { type: 'button', class: S.mode === k ? 'on' : '', onclick: e => {
      S.mode = k; save();
      [...seg.children].forEach(b => b.classList.remove('on'));
      e.currentTarget.classList.add('on');
      body.className = 'mode-' + k;
      body.querySelectorAll('.rev').forEach(n => n.classList.remove('rev'));
    } }, t));
  });
  el.append(seg);
  for (const raw of S.song.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) { body.append(h('div', { style: 'height:10px' })); continue; }
    if (/^\s*\[.*\]\s*$/.test(line)) body.append(h('div', { class: 'sec' }, line.replace(/^\[|\]$/g, '')));
    else if (!/[а-яё]/i.test(line)) body.append(h('div', { class: 'eng' }, line));
    else body.append(songLine(line, U));
  }
  el.append(body);
  el.append(h('button', { type: 'button', class: 'btn', onclick: () => { el.innerHTML = ''; songEditor(el); } }, 'Edit text'));
}
function songEditor(el) {
  el.append(h('h1', {}, 'Song'),
    h('p', { class: 'dim' }, 'Paste the text you want to learn to read. It is stored only in this browser.'));
  const ta = h('textarea', { class: 'song', placeholder: 'Paste the lyrics (or any Russian text) here', spellcheck: 'false', 'aria-label': 'Text' });
  ta.value = S.song;
  el.append(ta, h('div', { class: 'row', style: 'margin-top:12px' },
    h('button', { type: 'button', class: 'btn primary', onclick: () => { S.song = ta.value; save(); route(); } }, 'Save'),
    S.song.trim() ? h('button', { type: 'button', class: 'btn', onclick: () => route() }, 'Cancel') : null,
    S.song.trim() ? h('button', { type: 'button', class: 'btn ghost', onclick: () => { if (confirm('Clear the saved text?')) { S.song = ''; save(); route(); } } }, 'Clear') : null));
}

/* ---- Chart ---- */
function viewChart(el) {
  el.append(h('h1', {}, 'Alphabet chart'), h('p', { class: 'dim' }, 'Tap a letter to hear it. Columns: print, handwriting, standard spelling.'));
  const card = h('div', { class: 'card' });
  for (const l of C.LETTERS) {
    const sign = !NO_SIGNS(l);
    const say = l.lo === 'ь' ? 'мягкий знак' : l.lo === 'ъ' ? 'твёрдый знак' : l.lo;
    card.append(h('div', { class: 'crow' },
      h('button', { type: 'button', class: 'g', 'data-say': say, 'data-nopop': '', 'aria-label': 'Hear ' + l.lo }, l.up + ' ' + l.lo),
      h('div', { class: 'h' }, l.up + ' ' + l.lo),
      h('div', { class: 'r' }, h('b', {}, sign ? '(nothing)' : (l.lo === 'е' ? 'ye / e' : l.rom)), h('div', {}, l.sound),
        h('div', {}, h('a', { href: '#/lesson/' + l.lesson }, 'Lesson ' + l.lesson)))));
  }
  el.append(card);
}

/* ===================== router ===================== */
function route() {
  closeFocus();
  cleanups.forEach(f => f()); cleanups = [];
  hidePop();
  if (hasTTS) { try { speechSynthesis.cancel(); } catch (e) { /* ignore */ } }
  noticeShown = false;
  const hash = location.hash || '#/';
  const parts = hash.replace(/^#\/?/, '').split('/');
  const el = root();
  el.innerHTML = '';
  let tab = 'learn';
  const r = parts[0];
  if (r === 'lesson') { viewLesson(el, parseInt(parts[1], 10)); }
  else if (r === 'cards') { tab = 'cards'; viewCards(el); }
  else if (r === 'reader') { tab = 'reader'; viewReader(el); }
  else if (r === 'song') { tab = 'song'; viewSong(el); }
  else if (r === 'chart') { tab = 'chart'; viewChart(el); }
  else viewLearn(el);
  document.querySelectorAll('.tabbar a').forEach(a => a.classList.toggle('on', a.dataset.tab === tab));
  window.scrollTo(0, 0);
}

/* ===================== boot ===================== */
$('#theme').addEventListener('click', () => { S.theme = S.theme === 'light' ? 'dark' : 'light'; save(); applyTheme(); });
window.addEventListener('hashchange', route);
applyTheme();
route();
})();
