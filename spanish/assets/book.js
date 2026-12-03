/* Español A1 — book runtime: themes, reading mode, progress, exercises, search, speech. */
(function () {
  'use strict';
  const KEY = 'esA1';
  const d = document, html = d.documentElement, body = d.body;
  const ROOT = body.dataset.root || '';
  const PAGE = body.dataset.page || 'index.html';
  const BOOK = window.BOOK || { pages: [], ex: {} };
  const $ = (s, el) => (el || d).querySelector(s);
  const $$ = (s, el) => Array.from((el || d).querySelectorAll(s));

  // ---------- storage ----------
  let st;
  try { st = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { st = {}; }
  st.prefs = st.prefs || {}; st.ex = st.ex || {}; st.seen = st.seen || {};
  let saveT, lastPrefs = JSON.stringify(st.prefs), onSave = null;
  const save = (now) => {
    clearTimeout(saveT);
    const w = () => {
      const pj = JSON.stringify(st.prefs);
      if (pj !== lastPrefs) { lastPrefs = pj; st.prefsAt = Date.now(); }
      try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* quota/private mode */ }
      if (onSave) onSave();
    };
    now ? w() : (saveT = setTimeout(w, 250));
  };
  const toast = (msg) => { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('show'), Math.max(5000, msg.length * 70)); };
  $('#toast').addEventListener('click', (e) => e.currentTarget.classList.remove('show'));

  // ---------- prefs (controls live in the Aa panel and on the preferences page) ----------
  const on = (sel, fn) => $$(sel).forEach((b) => b.addEventListener('click', fn));
  const setBtn = (sel, isOn, yes, no) => $$(sel).forEach((b) => { b.innerHTML = isOn ? yes : no; b.classList.toggle('on', !!isOn); });
  const segOn = () => {
    $$('.js-theme button').forEach((b) => b.classList.toggle('on', b.dataset.theme === html.dataset.theme));
    setBtn('.js-focus', html.classList.contains('focus'), 'Desactivar<small>Turn off</small>', 'Activar<small>Turn on</small>');
    setBtn('.js-accent', st.prefs.strict, 'Estricto<small>Strict</small>', 'Flexible<small>Lenient</small>');
    setBtn('.js-sol', st.prefs.sol, 'Mostrar<small>Show</small>', 'Ocultar<small>Hide</small>');
    setBtn('.js-gender', st.prefs.gender !== false, 'Activados<small>On</small>', 'Desactivados<small>Off</small>');
    $$('.js-fs-val').forEach((x) => { x.textContent = (st.prefs.font || BASE_FS) + ' px'; });
  };
  on('.js-theme button', (e) => { html.dataset.theme = st.prefs.theme = e.currentTarget.dataset.theme; save(); segOn(); });
  const BASE_FS = innerWidth <= 600 ? 17 : 18;
  const setFs = (n) => { n = Math.max(14, Math.min(26, n)); st.prefs.font = n; html.style.setProperty('--fs', n + 'px'); save(); segOn(); };
  const curFs = () => st.prefs.font || BASE_FS;
  on('.js-fs-minus', () => setFs(curFs() - 1));
  on('.js-fs-plus', () => setFs(curFs() + 1));
  on('.js-fs-reset', () => { delete st.prefs.font; html.style.removeProperty('--fs'); save(); segOn(); });
  const setFocus = (v) => { html.classList.toggle('focus', v); st.prefs.focus = v; save(); segOn(); };
  on('.js-focus', () => { setFocus(!html.classList.contains('focus')); $('#settings').hidden = true; });
  $('#focus-exit').onclick = () => setFocus(false);
  on('.js-sol', () => { st.prefs.sol = !st.prefs.sol; save(); segOn(); $$('section.ex').forEach((x) => x._sol && x._sol()); toast(st.prefs.sol ? 'Soluciones visibles · Solutions are shown under each drill after you check it. Your answers are not changed.' : 'Soluciones ocultas · Solutions hidden — use the answer-key pages.'); });
  on('.js-gender', () => { st.prefs.gender = st.prefs.gender === false; html.classList.toggle('nogender', st.prefs.gender === false); save(); segOn(); toast(st.prefs.gender === false ? 'Colores de género desactivados · Gender colours off' : 'Azul = masculino (el) · Blue = masculine — Naranja = femenino (la) · Orange = feminine'); });
  on('.js-accent', () => { st.prefs.strict = !st.prefs.strict; save(); segOn(); toast(st.prefs.strict ? 'Estricto · Strict: a missing accent counts as wrong.' : 'Flexible · Lenient: a missing accent is accepted, with a warning.'); });
  $('#btn-settings').onclick = (e) => { e.stopPropagation(); const p = $('#settings'); p.hidden = !p.hidden; segOn(); };
  d.addEventListener('click', (e) => { const p = $('#settings'); if (!p.hidden && !p.contains(e.target) && e.target.id !== 'btn-settings') p.hidden = true; });
  segOn();

  // focus mode: reveal top bar when scrolling up
  let lastY = scrollY;
  addEventListener('scroll', () => {
    if (html.classList.contains('focus')) html.classList.toggle('showbar', scrollY < lastY - 4 || scrollY < 60);
    lastY = scrollY;
  }, { passive: true });

  // ---------- sidebar ----------
  const mobile = () => innerWidth < 1100;
  const setSidebar = (open) => { html.classList.toggle('nosidebar', !open); if (!mobile()) { st.prefs.sidebar = open; save(); } };
  $('#btn-menu').onclick = () => { if (html.classList.contains('focus')) setFocus(false); setSidebar(html.classList.contains('nosidebar')); };
  $('#scrim').onclick = () => setSidebar(false);
  $$('#sidebar a').forEach((a) => a.addEventListener('click', () => { if (mobile()) html.classList.add('nosidebar'); }));
  // expandable menu: ▸ opens/closes a chapter, section or part without leaving the page; choices are remembered
  st.nav = st.nav || {};
  const setOpen = (li, open) => { li.classList.toggle('open', open); const t = li.querySelector(':scope > .tw, :scope > .part-t'); if (t) t.setAttribute('aria-expanded', open); };
  $$('#sidebar li.has-kids').forEach((li) => {
    const k = li.dataset.k;
    const onPath = !!li.querySelector('.active') || li.classList.contains('active');
    if (k in st.nav && !onPath) setOpen(li, st.nav[k]);
  });
  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  // slide a branch open or closed (height + fade); a second tap mid-animation reverses it
  function toggleBranch(li, open) {
    const kids = li.querySelector(':scope > .kids');
    if (kids._anim) { kids._anim.onfinish = null; kids._anim.cancel(); kids._anim = null; }
    li.classList.remove('closing');
    if (!kids.animate || reduceMotion()) { setOpen(li, open); return; }
    if (open) setOpen(li, true);
    const h = kids.scrollHeight, ms = Math.min(380, 160 + h / 6);
    kids.style.overflow = 'hidden';
    if (!open) { li.classList.add('closing'); const t = li.querySelector(':scope > .tw, :scope > .part-t'); if (t) t.setAttribute('aria-expanded', false); }
    const frames = [{ height: '0px', opacity: 0 }, { height: h + 'px', opacity: 1 }];
    kids._anim = kids.animate(open ? frames : frames.reverse(), { duration: ms, easing: 'cubic-bezier(.2,.7,.3,1)' });
    kids._anim.onfinish = () => { kids.style.overflow = ''; kids._anim = null; if (!open) { li.classList.remove('closing'); setOpen(li, false); } };
  }
  $('#sidebar').addEventListener('click', (e) => {
    const t = e.target.closest('.tw, .part-t'); if (!t) return;
    e.preventDefault();
    const li = t.parentElement, open = !li.classList.contains('open') || li.classList.contains('closing');
    toggleBranch(li, open); (st.nav = st.nav || {})[li.dataset.k] = open; save();
  });
  const act = $('#sidebar .active');
  if (act) act.scrollIntoView({ block: 'center' });

  // swipe right anywhere to pull the menu out, swipe left to push it back (phones and tablets)
  (function swipe() {
    const sb = $('#sidebar'), scrim = $('#scrim');
    let sx = null, sy = 0, drag = null, wasOpen = false, w = 300, off = 0, lx = 0, lt = 0, vx = 0;
    d.addEventListener('touchstart', (e) => {
      sx = null;
      if (!mobile() || html.classList.contains('focus') || e.touches.length !== 1) return;
      wasOpen = !html.classList.contains('nosidebar');
      // leave sideways scrolling of tables, grids and text fields alone
      if (!wasOpen && e.target.closest('input, textarea, select, .table-wrap, .conj-grid, .opts')) return;
      const t = e.touches[0]; sx = lx = t.clientX; sy = t.clientY; lt = e.timeStamp; vx = 0; drag = null; w = sb.offsetWidth;
    }, { passive: true });
    d.addEventListener('touchmove', (e) => {
      if (sx === null) return;
      const t = e.touches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (drag === null) {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        drag = Math.abs(dx) > Math.abs(dy) * 1.4 && (wasOpen ? dx < 0 : dx > 0);
        if (!drag) { sx = null; return; }
        html.classList.add('sb-drag');
      }
      e.preventDefault();
      off = wasOpen ? Math.min(0, Math.max(-w, dx)) : Math.min(0, -w + dx);
      sb.style.transform = 'translateX(' + off + 'px)';
      scrim.style.opacity = String(1 + off / w);
      const dt = e.timeStamp - lt; if (dt > 0) vx = (t.clientX - lx) / dt; lx = t.clientX; lt = e.timeStamp;
    }, { passive: false });
    const end = () => {
      if (sx === null || !drag) { sx = null; return; }
      sx = null;
      const open = vx > 0.4 ? true : vx < -0.4 ? false : off > -w / 2;
      html.classList.remove('sb-drag');
      sb.style.transform = ''; scrim.style.opacity = '';
      setSidebar(open);
    };
    d.addEventListener('touchend', end);
    d.addEventListener('touchcancel', end);
  })();

  // ---------- reading position ----------
  const prevLast = st.last;
  st.seen[PAGE] = Date.now();
  const title = (BOOK.pages.find((p) => p.u === PAGE) || {}).t || d.title;
  const docH = () => Math.max(1, d.documentElement.scrollHeight - innerHeight);
  let posT;
  const onScroll = () => {
    const r = Math.min(1, scrollY / docH());
    $('#readbar span').style.width = (r * 100).toFixed(1) + '%';
    clearTimeout(posT);
    posT = setTimeout(() => { st.last = { u: PAGE, t: title, y: r, ts: Date.now() }; save(); }, 400);
  };
  addEventListener('scroll', onScroll, { passive: true });

  // ---------- bottom bar (phones/tablets) + back to top ----------
  const bbar = $('#bbar'), totop = $('#totop');
  function showBar(v) { if (bbar) bbar.classList.toggle('away', !v); }
  let barY = scrollY;
  addEventListener('scroll', () => {
    const y = scrollY, dy = y - barY;
    const nearEnd = y > d.documentElement.scrollHeight - innerHeight - 80;
    if (y < 60 || nearEnd || dy < -6) showBar(true);
    else if (dy > 6) showBar(false);
    if (Math.abs(dy) > 6) barY = y;
    if (totop) totop.hidden = y < innerHeight * 1.5;
  }, { passive: true });
  if (bbar) $('.bb-mid', bbar).onclick = () => { if (html.classList.contains('focus')) setFocus(false); setSidebar(true); };
  if (totop) totop.onclick = () => scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
  if (/[?&]resume\b/.test(location.search) && st.last && st.last.u === PAGE) {
    addEventListener('load', () => scrollTo(0, st.last.y * docH()));
  } else if (!location.hash) { st.last = { u: PAGE, t: title, y: 0, ts: Date.now() }; save(); }

  const resumeEl = $('#resume');
  if (resumeEl) {
    const L = prevLast && prevLast.u !== PAGE ? prevLast : null;
    resumeEl.innerHTML = L
      ? `<div class="resume">📖 <span>Continúa donde lo dejaste · Continue where you left off:</span> <a href="${ROOT}${L.u}?resume">${L.t}</a> <small>(${Math.round(L.y * 100)}%)</small></div>`
      : `<div class="resume">👋 <span>¡Bienvenido! · Welcome! Start with</span> <a href="${ROOT}ch01/index.html">Capítulo 1 · Chapter 1</a></div>`;
  }

  // ---------- progress ----------
  function stats(filter) {
    let c = 0, n = 0, done = 0, total = 0;
    for (const [id, m] of Object.entries(BOOK.ex)) {
      if (filter && !filter(m)) continue;
      total++; n += m.n;
      const s = st.ex[id];
      if (s && s.r && s.h === m.h) { c += Math.min(s.r[0], m.n); if (s.r[0] >= m.n) done++; }
    }
    return { c, n, done, total, pct: n ? Math.round((c / n) * 100) : 0 };
  }
  function pageDone(u) {
    const ids = Object.entries(BOOK.ex).filter(([, m]) => m.p === u);
    const pg = BOOK.pages.find((p) => p.u === u);
    if (!ids.length && pg && pg.k) { // section intro: done when all its lessons are
      const ks = pg.k.map(pageDone);
      return ks.every((s) => s === 'done') ? 'done' : (st.seen[u] || ks.some(Boolean)) ? 'visited' : '';
    }
    if (!ids.length) return st.seen[u] ? 'visited' : '';
    return ids.every(([id, m]) => st.ex[id] && st.ex[id].h === m.h && st.ex[id].r && st.ex[id].r[0] >= m.n) ? 'done' : st.seen[u] ? 'visited' : '';
  }
  function refreshNav() {
    $$('#sidebar a[data-page], .lessons a[data-page], .dots a[data-page]').forEach((a) => { a.classList.remove('done', 'visited'); const s = pageDone(a.dataset.page); if (s) a.classList.add(s); });
    const s = stats();
    $('#side-bar').style.width = s.pct + '%';
    $('#side-pct').textContent = s.pct + '%';
    const pd = $('.page-done');
    const done = pageDone(PAGE) === 'done' && !!$('.ex');
    if (pd) pd.hidden = !done;
    const bn = $('#bbar .bb-next');
    if (bn) bn.classList.toggle('ready', done);
    // the moment the last drill is finished: point to the next lesson
    justFinished = done && wasDone === false;
    if (justFinished) {
      const nc = $('.next-card b');
      toast(nc ? '✓ ¡Lección completada! · Lesson complete — Siguiente · Next: ' + nc.textContent : '✓ ¡Página completada! · Page complete');
      showBar(true);
    }
    wasDone = done;
  }
  let wasDone = null, justFinished = false;

  // ---------- answer checking ----------
  const decode = (s) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0))));
  const norm = (s) => s.normalize('NFC').toLowerCase().replace(/[’`´]/g, "'").replace(/[¿?¡!.,;:"«»()]/g, ' ').replace(/\s+/g, ' ').trim();
  const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
  function judge(val, alts) {
    const v = norm(val || '');
    if (!v) return 'empty';
    const A = alts.map(norm);
    if (A.includes(v)) return 'ok';
    if (A.map(fold).includes(fold(v))) return 'near';
    return 'bad';
  }

  function setupExercise(sec) {
    const id = sec.dataset.ex;
    const type = sec.dataset.type;
    const items = $$('.ex-item', sec);
    let saved = (st.ex[id] = st.ex[id] || {});
    // Drill content changed since the answers were saved → start it fresh.
    if (saved.h !== sec.dataset.h) saved = st.ex[id] = {};
    saved.h = sec.dataset.h;
    saved.v = saved.v || {};
    items.forEach((li, i) => {
      li._a = decode(li.dataset.a);
      const v = saved.v[i];
      if (type === 'choice') {
        $$('.opt', li).forEach((b) => b.addEventListener('click', () => {
          $$('.opt', li).forEach((o) => o.classList.remove('sel', 'ok', 'bad'));
          b.classList.add('sel'); saved.v[i] = b.dataset.k; saved.t = Date.now(); clearMark(li); save();
        }));
        if (v != null) { const b = $(`.opt[data-k="${v}"]`, li); if (b) b.classList.add('sel'); }
      } else {
        $$('input[data-b]', li).forEach((inp) => {
          const b = +inp.dataset.b;
          if (v && v[b] != null) inp.value = v[b];
          inp.addEventListener('input', () => { saved.v[i] = saved.v[i] || []; saved.v[i][b] = inp.value; saved.t = Date.now(); inp.classList.remove('ok', 'bad', 'near'); clearMark(li); save(); });
        });
      }
    });
    // Enter moves to the next field; on the last one, checks
    const inputs = $$('input[data-b]', sec);
    inputs.forEach((inp, k) => inp.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (k < inputs.length - 1) inputs[k + 1].focus(); else { check(); inp.blur(); }
    }));
    function clearMark(li) { const m = $('.mark', li); m.className = 'mark'; m.innerHTML = ''; }
    function check(silent) {
      let ok = 0, near = 0, answered = 0;
      items.forEach((li, i) => {
        let res;
        if (type === 'choice') {
          const sel = $('.opt.sel', li);
          res = !sel ? 'empty' : li._a[0].includes(sel.dataset.k) ? 'ok' : 'bad';
          if (sel) sel.classList.add(res);
        } else {
          const rs = $$('input[data-b]', li).map((inp) => {
            const r = judge(inp.value, li._a[+inp.dataset.b]);
            inp.classList.remove('ok', 'bad', 'near');
            if (r !== 'empty') inp.classList.add(r);
            return r;
          });
          res = rs.includes('empty') && rs.every((r) => r === 'empty') ? 'empty'
            : rs.includes('bad') || rs.includes('empty') ? 'bad' : rs.includes('near') ? 'near' : 'ok';
        }
        const m = $('.mark', li);
        m.className = 'mark ' + (res === 'empty' ? '' : res);
        m.innerHTML = res === 'ok' ? '✓' : res === 'near' ? '≈ <small>¡Ojo con las tildes! · Check the accents</small>' : res === 'bad' ? '✗' : '';
        if (res !== 'empty') answered++;
        if (res === 'ok') ok++;
        if (res === 'near') near++;
      });
      const credit = ok + (st.prefs.strict ? 0 : near);
      saved.r = [credit, items.length];
      saved.at = saved.t = Date.now();
      save();
      showScore();
      sec._sol();
      refreshNav();
      if (!silent && !justFinished) {
        if (credit === items.length) toast(near && !st.prefs.strict ? '¡Muy bien! · Well done! All correct — but check the accents marked ≈.' : '¡Perfecto! 🎉 · Perfect! All correct.');
        else if (answered < items.length) toast(`${credit}/${items.length} correctas · correct — ${items.length - answered} sin responder · unanswered`);
        else toast(`${credit}/${items.length} correctas · correct. Fix the ones marked ✗ and check again.`);
      }
    }
    // inline solutions: shown next to the reader's answers, which are left exactly as typed
    const escH = (x) => String(x).replace(/[<&]/g, (c) => (c === '<' ? '&lt;' : '&amp;'));
    function showSolutions(on) {
      $$('.sol, .sol-why', sec).forEach((x) => x.remove());
      $$('.opt.sol-opt', sec).forEach((x) => x.classList.remove('sol-opt'));
      sec.classList.toggle('sol-on', on);
      if (!on) return;
      items.forEach((li) => {
        if (type === 'choice') {
          li._a[0].forEach((k) => { const o = $('.opt[data-k="' + k + '"]', li); if (o) o.classList.add('sol-opt'); });
        } else {
          $$('input[data-b]', li).forEach((inp) => {
            const alts = li._a[+inp.dataset.b] || [];
            const s = d.createElement('span'); s.className = 'sol';
            s.innerHTML = '→ ' + escH(alts[0] || '') + (alts.length > 1 ? ' <small>(o · or ' + alts.slice(1, 3).map(escH).join(' / ') + ')</small>' : '');
            inp.insertAdjacentElement('afterend', s);
          });
        }
        if (li.dataset.w) {
          const w = d.createElement('span'); w.className = 'sol-why';
          w.textContent = decode(li.dataset.w);
          $('.mark', li).insertAdjacentElement('afterend', w);
        }
      });
    }
    sec._sol = () => showSolutions(!!(st.prefs.sol && saved.r));
    function showScore() {
      const sc = $('.ex-score', sec);
      if (saved.r) { sc.textContent = `${saved.r[0]}/${saved.r[1]}`; sc.classList.toggle('perfect', saved.r[0] >= saved.r[1]); }
      else { sc.textContent = ''; }
    }
    $('.ex-check', sec).onclick = () => check(false);
    $('.ex-reset', sec).onclick = () => {
      if (!confirm('¿Borrar tus respuestas? · Clear your answers for this exercise?')) return;
      saved.v = {}; delete saved.r; delete saved.sol; saved.t = Date.now(); showSolutions(false); save();
      $$('input[data-b]', sec).forEach((x) => { x.value = ''; x.classList.remove('ok', 'bad', 'near'); });
      $$('.opt', sec).forEach((o) => o.classList.remove('sel', 'ok', 'bad'));
      items.forEach(clearMark); showScore(); refreshNav();
    };
    if (saved.r) check(true); else showScore();
  }
  $$('section.ex').forEach(setupExercise);
  refreshNav();

  // ---------- progress page ----------
  const pr = $('#progress-root');
  if (pr) {
    const chapters = [...new Set(BOOK.pages.map((p) => p.c).filter(Boolean))];
    const all = stats();
    const seenN = BOOK.pages.filter((p) => st.seen[p.u]).length;
    let h = `<p><span class="prog-big">${all.pct}%</span> correcto · of all drill items correct<br>${all.done}/${all.total} ejercicios perfectos · drills 100% correct<br>${seenN}/${BOOK.pages.length} páginas leídas · pages read</p>`;
    h += '<div class="table-wrap"><table class="prog-table"><thead><tr><th>Capítulo · Chapter</th><th>Ejercicios · Drills</th><th>Aciertos · Correct</th><th>Progreso · Progress</th></tr></thead><tbody>';
    for (const c of chapters) {
      const s = stats((m) => m.c === c);
      const first = BOOK.pages.find((p) => p.c === c);
      h += `<tr><td><a href="${ROOT}${first.u}">${first.t}</a></td><td>${s.done}/${s.total}</td><td>${s.c}/${s.n}</td><td><div class="pbar"><span style="width:${s.pct}%"></span></div></td></tr>`;
    }
    h += '</tbody></table></div>';
    // per-page detail
    h += '<h2 id="detalle">Detalle por página · Page by page</h2><div class="table-wrap"><table><thead><tr><th>Página · Page</th><th>Estado · Status</th><th>Ejercicios · Drills</th></tr></thead><tbody>';
    for (const p of BOOK.pages) {
      const exs = Object.entries(BOOK.ex).filter(([, m]) => m.p === p.u);
      if (!exs.length && !p.c) continue;
      const pd = pageDone(p.u);
      const cells = exs.map(([id, m]) => { const s = st.ex[id]; const r = s && s.r && s.h === m.h ? s.r[0] : null; return `<a href="${ROOT}${p.u}#ex-${id.replace(/[^a-zA-Z0-9]+/g, '-')}" title="${id}">${r == null ? '·' : r >= m.n ? '✓' : r + '/' + m.n}</a>`; }).join(' ');
      h += `<tr><td><a href="${ROOT}${p.u}">${p.t}</a></td><td>${pd === 'done' ? '✅ Completa · Done' : pd === 'visited' ? '👀 Leída · Read' : '—'}</td><td>${cells || '—'}</td></tr>`;
    }
    h += '</tbody></table></div>';
    h += `<h2 id="copia">Copia de seguridad · Backup</h2><p>Your progress is saved in this browser only. To move it to another device, <b>export</b> it here and <b>import</b> the file there.</p>
      <p><button class="btn" id="exp">Exportar · Export</button> <label class="btn ghost" style="display:inline-block">Importar · Import… <input type="file" id="imp" accept=".json,application/json" hidden></label> <button class="btn ghost" id="rst">Borrar todo · Reset all</button></p>`;
    pr.innerHTML = h;
    $('#exp').onclick = () => {
      const a = d.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(st, null, 1)], { type: 'application/json' }));
      a.download = 'espanol-a1-progreso.json'; a.click();
    };
    $('#imp').onchange = (e) => {
      const f = e.target.files[0]; if (!f) return;
      f.text().then((t) => { const o = JSON.parse(t); if (!o.ex) throw new Error('formato'); o.cloud = st.cloud; st = o; save(true); location.reload(); }).catch(() => toast('Archivo no válido · Invalid file'));
    };
    $('#rst').onclick = () => { if (confirm('¿Borrar TODO? · Delete ALL your progress and answers? This cannot be undone.')) { const p = st.prefs; st = { prefs: p, prefsAt: st.prefsAt, ex: {}, seen: {}, resetAt: Date.now(), cloud: st.cloud }; save(true); location.reload(); } };
  }

  // ---------- speech ----------
  let voice = null;
  const pickVoice = () => {
    if (!('speechSynthesis' in window)) return;
    const vs = speechSynthesis.getVoices();
    voice = vs.find((v) => /^es[-_]ES/i.test(v.lang) && /google|natural|online/i.test(v.name)) || vs.find((v) => /^es[-_]ES/i.test(v.lang)) || vs.find((v) => /^es/i.test(v.lang)) || null;
  };
  if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  function speak(text, el) {
    if (!('speechSynthesis' in window)) { toast('Sin voz · Your browser has no text-to-speech.'); return; }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = voice ? voice.lang : 'es-ES'; if (voice) u.voice = voice;
    u.rate = el && el._slow ? 0.6 : 0.85;
    if (el) { el._slow = !el._slow; el.classList.add('speaking'); u.onend = u.onerror = () => el.classList.remove('speaking'); }
    speechSynthesis.speak(u);
    if (!voice && !speak._warned) { speak._warned = true; toast('No Spanish voice installed — add "Spanish (Spain)" in your device settings for a better accent.'); }
  }
  d.addEventListener('click', (e) => {
    const el = e.target.closest('.say, .say-btn');
    if (el) { e.preventDefault(); speak(el.dataset.say, el); showTip(el, true); } else hideTip();
  });
  // ---------- English tooltip for Spanish words (tap on mobile, hover on desktop) ----------
  const tip = d.createElement('div');
  tip.id = 'tip'; tip.setAttribute('role', 'tooltip'); tip.hidden = true;
  d.body.appendChild(tip);
  let tipT;
  function showTip(el, sticky) {
    if (!el.dataset.en) return;
    clearTimeout(tipT);
    const G = { m: 'masculino · masculine', f: 'femenino · feminine', mf: 'masc. y fem. · both' };
    const g = el.dataset.g && !el.closest('.ex') ? '<span class="tip-g g-' + el.dataset.g + '">' + G[el.dataset.g] + '</span>' : '';
    tip.innerHTML = '<span class="tip-en">' + el.dataset.en.replace(/[<&]/g, (c) => (c === '<' ? '&lt;' : '&amp;')) + '</span>' + g;
    tip.hidden = false;
    const r = el.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
    let x = r.left + r.width / 2 - tw / 2;
    x = Math.max(8, Math.min(x, innerWidth - tw - 8));
    let y = r.top - th - 8; let below = false;
    if (y < 56) { y = r.bottom + 8; below = true; }
    tip.style.left = x + 'px'; tip.style.top = (y + scrollY) + 'px';
    tip.classList.toggle('below', below);
    tip.style.setProperty('--ax', (r.left + r.width / 2 - x) + 'px');
    if (sticky) tipT = setTimeout(hideTip, 4000);
  }
  function hideTip() { tip.hidden = true; }
  const canHover = matchMedia('(hover: hover)').matches;
  if (canHover) {
    d.addEventListener('mouseover', (e) => { const el = e.target.closest && e.target.closest('.say[data-en]'); if (el) showTip(el, false); });
    d.addEventListener('mouseout', (e) => { const el = e.target.closest && e.target.closest('.say[data-en]'); if (el && !el.contains(e.relatedTarget)) { clearTimeout(tipT); tipT = setTimeout(hideTip, 150); } });
  }
  d.addEventListener('focusin', (e) => { if (e.target.matches && e.target.matches('.say[data-en]')) showTip(e.target, false); });
  addEventListener('scroll', () => { if (!tip.hidden && !canHover) hideTip(); }, { passive: true });
  d.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('say')) { e.preventDefault(); speak(e.target.dataset.say, e.target); } });
  on('.js-voice', () => speak('Hola, ¿qué tal? Bienvenido a tu libro de español.'));

  // ---------- search ----------
  const sb = $('#searchbox'), si = $('#search-input'), sr = $('#search-results');
  let loaded = false;
  function openSearch() {
    sb.hidden = false; si.focus();
    if (!loaded) { loaded = true; const s = d.createElement('script'); s.src = ROOT + 'assets/search.js'; s.onload = runSearch; d.head.appendChild(s); }
  }
  const H = (s) => String(s).replace(/[<&"]/g, (c) => ({ '<': '&lt;', '&': '&amp;', '"': '&quot;' })[c]);
  const ART = /^(el|la|los|las|un|una|unos|unas|el\/la)\s+/;
  function runSearch() {
    const S = window.SEARCH;
    const q = fold(si.value.toLowerCase().trim()).replace(/[¿?¡!.,]/g, '');
    if (!q || !S) { sr.innerHTML = ''; return; }
    const terms = q.split(/\s+/);
    let out = '';
    // "1.4.7" → straight to that drill
    const raw = si.value.trim(), byId = /^\d+\.\d+\.\d+$/.test(raw) && S.docs.find((x) => x.k === 'd' && x.id === raw);
    if (byId) out += `<li class="sr-go"><a href="${ROOT}${byId.u}"><b>✎ Ir al ejercicio · Go to drill ${H(byId.t)}</b><small>${H(S.labels[byId.p] || '')}</small></a></li>`;
    // words: Spanish (with or without its article) or English
    const words = [];
    for (const w of S.words) {
      const es = fold(w[0].toLowerCase()).replace(/[¿?¡!.,]/g, ''), bare = es.replace(ART, ''), en = fold(w[1].toLowerCase()), enBare = en.replace(/^(the|a|an|to) /, '');
      let sc = 0;
      if (es === q || bare === q) sc = 100;
      else if (enBare === q || en === q) sc = 90;
      else if (bare.startsWith(q) || es.startsWith(q)) sc = 60;
      else if (new RegExp('\\b' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(en)) sc = 40 - Math.min(20, en.length / 4);
      else if (q.length > 2 && es.includes(q)) sc = 20;
      if (sc) words.push([sc - es.split(' ').length + (w[3] ? 3 : 0), w]); // nouns with their article first
    }
    words.sort((a, b) => b[0] - a[0]);
    if (words.length) {
      out += `<li class="sr-h">Palabras · Words</li>` + words.slice(0, 8).map(([, w]) => `<li class="sr-w"><a href="${ROOT}${w[2]}"><span${w[3] ? ` data-g="${w[3]}"` : ''}>${H(w[0])}</span> — ${H(w[1])}<small>${H(S.labels[w[2].split('#')[0]] || '')}</small></a></li>`).join('');
    }
    const res = [];
    for (const doc of S.docs) {
      const hay = fold((doc.t + ' ' + doc.x).toLowerCase());
      if (!terms.every((t) => hay.includes(t))) continue;
      const score = terms.reduce((s, t) => s + (fold(doc.t.toLowerCase()).includes(t) ? 10 : 0) + hay.split(t).length, 0);
      const fx = fold(doc.x.toLowerCase()); const at = Math.max(0, fx.indexOf(terms[0]) - 50);
      let snip = doc.x.slice(at, at + 160);
      const re = new RegExp('(' + terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
      snip = snip.replace(/[<&]/g, '');
      const fs = fold(snip);
      // highlight using folded positions (same length after NFD-fold of NFC text is not guaranteed; fall back to plain)
      let hl = snip; if (fs.length === snip.length) { let out = '', last = 0; fs.replace(re, (m, g, off) => { out += snip.slice(last, off) + '<mark>' + snip.slice(off, off + m.length) + '</mark>'; last = off + m.length; return m; }); hl = out + snip.slice(last); }
      res.push({ doc, score, hl: (at ? '…' : '') + hl + '…' });
    }
    // group by lesson: best lesson first, its sections and drills under it
    const groups = new Map();
    for (const r of res) { const g = groups.get(r.doc.p) || { best: 0, items: [] }; g.best = Math.max(g.best, r.score); g.items.push(r); groups.set(r.doc.p, g); }
    const gs = [...groups.entries()].sort((a, b) => b[1].best - a[1].best).slice(0, 12);
    if (gs.length) out += `<li class="sr-h">Lecciones · Lessons</li>`;
    for (const [p, g] of gs) {
      g.items.sort((a, b) => b.score - a.score);
      out += `<li class="sr-g"><a class="sr-gt" href="${ROOT}${p}">${H(S.labels[p] || p)}</a><ol>` + g.items.slice(0, 4).map((r) =>
        `<li><a href="${ROOT}${r.doc.u}"><b>${r.doc.k === 'd' ? '✎ ' : '§ '}${H(r.doc.t)}</b>${r.hl}</a></li>`).join('') +
        (g.items.length > 4 ? `<li class="sr-more">+${g.items.length - 4} más · more</li>` : '') + '</ol></li>';
    }
    sr.innerHTML = out || '<li class="sr-none">Sin resultados · No results</li>';
  }
  si.addEventListener('input', runSearch);
  si.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const a = $('a', sr); if (a) { e.preventDefault(); location.href = a.href; sb.hidden = true; } } });
  $('#btn-search').onclick = () => (sb.hidden ? openSearch() : (sb.hidden = true));
  sr.addEventListener('click', () => { sb.hidden = true; });
  d.addEventListener('keydown', (e) => {
    const typing = /INPUT|TEXTAREA/.test(e.target.tagName);
    if (e.key === 'Escape') { sb.hidden = true; $('#settings').hidden = true; if (mobile()) html.classList.add('nosidebar'); }
    if (typing) return;
    if (e.key === '/') { e.preventDefault(); openSearch(); }
    else if (e.key === 't') setSidebar(html.classList.contains('nosidebar'));
    else if (e.key === 'ArrowLeft' && !e.altKey) { const a = $('.pager .prev'); if (a) location.href = a.href; }
    else if (e.key === 'ArrowRight' && !e.altKey) { const a = $('.pager .next'); if (a) location.href = a.href; }
  });

  // shared with the gender trainer (assets/trainer.js)
  window.ESA1 = { state: () => st, replace: (o) => { st = o; lastPrefs = JSON.stringify(st.prefs); save(true); }, onSave: (fn) => { onSave = fn; }, save, toast, speak, fold, ROOT, PAGE };

  // persist "seen" immediately
  save();
  addEventListener('pagehide', () => save(true));
})();
