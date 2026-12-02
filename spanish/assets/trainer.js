/* Español A1 — gender trainer: el/la, English → Spanish, plurals; Leitner spaced repetition. */
(function () {
  'use strict';
  const NOUNS = window.NOUNS || [];
  const API = window.ESA1;
  if (!API || !NOUNS.length) return;
  const d = document, ROOT = d.body.dataset.root || '';
  const esc = (s) => String(s).replace(/[<&"]/g, (c) => ({ '<': '&lt;', '&': '&amp;', '"': '&quot;' }[c]));
  const st = () => { const s = API.state(); s.nouns = s.nouns || {}; return s; };
  const SESSION = 20;
  const H = 3600e3, DAY = 24 * H;
  // wait before a card is due again, by the box it just moved into (box 5 = mastered)
  const WAIT = [0, 0, 20 * 60e3, DAY, 3 * DAY, 8 * DAY];
  const MODES = {
    g: { es: '¿El o la?', en: 'Pick the article' },
    en: { es: 'Inglés → español', en: 'Type the noun with el/la' },
    pl: { es: 'El plural', en: 'Type the plural with los/las' },
  };
  const id = (n) => (n.g === 'mf' ? 'el/la' : n.a) + ' ' + n.n;
  const full = (n) => id(n);
  const plArt = (n) => (n.g === 'mf' ? 'los/las' : n.g === 'f' ? 'las' : 'los');
  const EL_FEM = /^(agua|ama|aula|hacha|águila|alma|arma|hambre|área|ave|hada|ala|ancla|alga)$/;

  // ---------- the rule behind each noun ----------
  function ruleFor(n) {
    const w = n.n.split(/\s+/)[0].toLowerCase();
    if (n.g === 'mf') return { t: 'Misma palabra · Same word for a man or a woman: el/la shows who it is.', exc: false };
    if (n.g === 'f' && EL_FEM.test(w)) return { t: `Femenino, pero «el» delante de a- tónica · Feminine, but takes el (stressed a-): ${n.a} ${w} → las ${n.pl || w + 's'}.`, exc: true };
    const person = /#(people|professions)$/.test(n.u) && (NOUNS.some((m) => m !== n && m.en === n.en && m.g !== n.g) || /\b(man|woman|wife|husband|father|mother|mum|dad|son|daughter|brother|sister|uncle|aunt|grand\w+|boyfriend|girlfriend|mr|mrs|miss|lady|gentleman|actor|actress|boss)\b/i.test(n.en));
    let exp = null, why = '';
    if (/(ión|dad|tad|tud|umbre)$/.test(w)) { exp = 'f'; why = '-ión (-ción, -sión), -dad, -tad, -tud, -umbre → femenino · feminine'; }
    else if (/ma$/.test(w) && n.g === 'm') { return { t: 'Excepción · Exception: many Greek words in -ma are masculine (el problema, el idioma, el tema).', exc: true }; }
    else if (/a$/.test(w)) { exp = 'f'; why = '-a → normalmente femenino · usually feminine'; }
    else if (/o$/.test(w)) { exp = 'm'; why = '-o → normalmente masculino · usually masculine'; }
    else if (/(aje|or)$/.test(w)) { exp = 'm'; why = '-aje, -or → masculino · masculine'; }
    else if (/[dz]$/.test(w)) { exp = 'f'; why = '-d, -z → normalmente femenino · usually feminine (D-IÓN-Z-A)'; }
    else if (/[lnrs]$/.test(w)) { exp = 'm'; why = '-l, -n, -r, -s → normalmente masculino · usually masculine (LONERS)'; }
    else if (/e$/.test(w)) return { t: person ? 'Persona · Person: the article follows the person.' : '-e: sin regla · no reliable rule — memorise the article.', exc: false };
    else return { t: 'Sin regla clara · No clear rule — memorise the article.', exc: false };
    if (exp === n.g) return { t: why, exc: false };
    if (person) return { t: 'Persona · Person: the gender follows the person (el hombre, la mujer).', exc: false };
    const endTxt = why.split(' → ')[0];
    return { t: `⚠ Excepción · Exception: ends in ${endTxt} but is ${n.g === 'm' ? 'masculine (el)' : 'feminine (la)'}.`, exc: true };
  }

  // ---------- state ----------
  const box = (mode, n) => (st().nouns[mode] || {})[id(n)];
  function record(mode, n, ok) {
    const s = st(); s.nouns[mode] = s.nouns[mode] || {};
    const cur = s.nouns[mode][id(n)] || [0, 0, 0];
    const b = ok ? Math.min(5, (cur[0] || 0) + 1) : 1;
    s.nouns[mode][id(n)] = [b, Date.now() + (ok ? (cur[0] === 5 ? 21 * DAY : WAIT[b]) : 0), cur[2] + (ok ? 0 : 1), Date.now()];
    API.save();
  }
  const pref = () => { const s = st(); s.nouns.prefs = s.nouns.prefs || { mode: 'g', ch: '', sec: '', exc: false, mist: false }; return s.nouns.prefs; };

  function pool(mode, p) {
    return NOUNS.filter((n) => {
      if (mode === 'g' && n.g === 'mf') return false;
      if (mode === 'pl' && !n.pl) return false;
      if (p.ch && n.c !== p.ch) return false;
      if (p.sec && n.s !== p.sec) return false;
      if (p.exc && !ruleFor(n).exc) return false;
      if (p.mist) { const b = box(mode, n); if (!b || !b[2] || b[0] >= 4) return false; }
      return true;
    });
  }
  function counts(mode, list) {
    const now = Date.now(); const c = { nw: 0, learn: 0, mast: 0, due: 0 };
    for (const n of list) { const b = box(mode, n); if (!b) c.nw++; else { if (b[0] >= 5) c.mast++; else c.learn++; if (b[1] <= now) c.due++; } }
    return c;
  }
  function buildSession(mode, list) {
    const now = Date.now();
    const due = list.filter((n) => { const b = box(mode, n); return b && b[1] <= now; }).sort((a, b) => box(mode, a)[0] - box(mode, b)[0]);
    const fresh = list.filter((n) => !box(mode, n));
    let q = due.slice(0, SESSION);
    q = q.concat(fresh.slice(0, SESSION - q.length));
    if (q.length < SESSION) {
      const rest = list.filter((n) => !q.includes(n)).sort((a, b) => box(mode, a)[1] - box(mode, b)[1]);
      q = q.concat(rest.slice(0, SESSION - q.length));
    }
    for (let i = q.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; }
    return q;
  }

  // ---------- answer checking ----------
  const norm = (s) => s.toLowerCase().replace(/[¿?¡!.,;:]/g, '').replace(/\s*\/\s*/g, '/').replace(/\s+/g, ' ').trim();
  function judge(mode, n, raw) {
    const v = norm(raw); if (!v) return null;
    let accepted;
    if (mode === 'en') {
      const same = NOUNS.filter((m) => m.en.toLowerCase() === n.en.toLowerCase());
      accepted = [];
      for (const m of same) { if (m.g === 'mf') accepted.push('el ' + m.n, 'la ' + m.n, 'el/la ' + m.n); else accepted.push(m.a + ' ' + m.n); }
    } else {
      accepted = n.g === 'mf' ? ['los ' + n.pl, 'las ' + n.pl, 'los/las ' + n.pl] : [plArt(n) + ' ' + n.pl];
    }
    accepted = accepted.map(norm);
    if (accepted.includes(v)) return 'ok';
    if (accepted.map(API.fold).includes(API.fold(v))) return 'near';
    const bare = accepted.map((a) => a.replace(/^(el\/la|los\/las|el|la|los|las) /, ''));
    if (bare.includes(v) || bare.map(API.fold).includes(API.fold(v))) return 'noart';
    return 'bad';
  }

  // ---------- UI ----------
  const root = d.getElementById('trainer');
  if (root) {
    let sess = [], idx = 0, wrong = [], answered = false, right = 0, requeued = new Set();
    const P = pref();
    const chapters = [...new Set(NOUNS.map((n) => n.c))];
    const chName = (c) => { const p = (window.BOOK && window.BOOK.pages || []).find((x) => x.c === c); return p ? p.t : c; };

    function home() {
      const p = pref(), mode = p.mode;
      const list = pool(mode, p);
      const c = counts(mode, list);
      const secs = [...new Set(NOUNS.filter((n) => !p.ch || n.c === p.ch).map((n) => n.s))];
      root.innerHTML = `
        <div class="tr-modes">${Object.entries(MODES).map(([k, m]) => `<button data-mode="${k}" class="${k === mode ? 'on' : ''}">${m.es}<small>${m.en}</small></button>`).join('')}</div>
        <div class="tr-filters">
          <label>Capítulo · Chapter <select id="tr-ch"><option value="">Todos · All</option>${chapters.map((x) => `<option value="${x}"${x === p.ch ? ' selected' : ''}>${esc(chName(x))}</option>`).join('')}</select></label>
          <label>Tema · Topic <select id="tr-sec"><option value="">Todos · All</option>${secs.map((x) => `<option${x === p.sec ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
          <label><input type="checkbox" id="tr-exc"${p.exc ? ' checked' : ''}> Solo excepciones · Exceptions only</label>
          <label><input type="checkbox" id="tr-mist"${p.mist ? ' checked' : ''}> Mis errores · My mistakes</label>
        </div>
        <div class="tr-stats"><div><b>${list.length}</b>palabras · nouns</div><div><b>${c.nw}</b>nuevas · new</div><div><b>${c.learn}</b>aprendiendo · learning</div><div><b>${c.mast}</b>dominadas · mastered</div></div>
        <div class="pbar"><span style="width:${list.length ? Math.round(100 * c.mast / list.length) : 0}%"></span></div>
        <p style="text-align:center;margin-top:1em">${list.length ? `<button class="btn" id="tr-go">Empezar · Start (${Math.min(SESSION, list.length)})</button><br><small style="color:var(--fg2)">${c.due} para repasar ahora · due for review now</small>` : '<i>No hay palabras con estos filtros · No nouns match these filters.</i>'}</p>`;
      root.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => { pref().mode = b.dataset.mode; API.save(); home(); }));
      root.querySelector('#tr-ch').onchange = (e) => { const q = pref(); q.ch = e.target.value; q.sec = ''; API.save(); home(); };
      root.querySelector('#tr-sec').onchange = (e) => { pref().sec = e.target.value; API.save(); home(); };
      root.querySelector('#tr-exc').onchange = (e) => { pref().exc = e.target.checked; API.save(); home(); };
      root.querySelector('#tr-mist').onchange = (e) => { pref().mist = e.target.checked; API.save(); home(); };
      const go = root.querySelector('#tr-go');
      if (go) go.onclick = () => { sess = buildSession(mode, list); idx = 0; wrong = []; right = 0; requeued = new Set(); card(); };
    }

    function card() {
      if (idx >= sess.length) return done();
      const n = sess[idx], mode = pref().mode;
      answered = false;
      let prompt, input;
      if (mode === 'g') {
        prompt = `<div class="tr-word">${esc(n.n)}</div><div class="tr-en">${esc(n.en)}</div>`;
        input = `<div class="tr-choice"><button class="c-m" data-a="el">el<small>masculino</small></button><button class="c-f" data-a="la">la<small>femenino</small></button></div>`;
      } else if (mode === 'en') {
        prompt = `<div class="tr-en">¿Cómo se dice…? · How do you say…?</div><div class="tr-word">${esc(n.en)}</div>`;
        input = `<form class="tr-input"><input autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="el / la …" aria-label="Respuesta · Answer"><button class="btn">Comprobar <small>· Check</small></button></form>`;
      } else {
        prompt = `<div class="tr-en">Plural de · Plural of</div><div class="tr-word"><span class="say" role="button" tabindex="0" data-say="${esc(full(n))}">${esc(full(n))}</span></div><div class="tr-en">${esc(n.en)}</div>`;
        input = `<form class="tr-input"><input autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="los / las …" aria-label="Respuesta · Answer"><button class="btn">Comprobar <small>· Check</small></button></form>`;
      }
      root.innerHTML = `<div class="tr-card"><div class="tr-count">${idx + 1} / ${sess.length} · ✓ ${right}</div>${prompt}${input}<div class="tr-out"></div></div>
        <p style="text-align:center"><button class="btn ghost" id="tr-quit">Terminar · Finish</button></p>`;
      root.querySelector('#tr-quit').onclick = done;
      if (mode === 'g') {
        root.querySelectorAll('.tr-choice button').forEach((b) => (b.onclick = () => answer(b.dataset.a === n.a ? 'ok' : 'bad')));
      } else {
        const f = root.querySelector('form'), inp = f.querySelector('input');
        inp.focus();
        f.onsubmit = (e) => { e.preventDefault(); if (answered) return next(); const r = judge(mode, n, inp.value); if (r) answer(r); };
      }
    }

    function answer(r) {
      if (answered) return; answered = true;
      const n = sess[idx], mode = pref().mode;
      const strict = !!(API.state().prefs || {}).strict;
      const ok = r === 'ok' || (r === 'near' && !strict);
      record(mode, n, ok);
      if (ok) right++; else { wrong.push(n); if (!requeued.has(id(n))) { requeued.add(id(n)); sess.push(n); } }
      const ans = mode === 'pl' ? (n.g === 'mf' ? 'los/las ' : plArt(n) + ' ') + n.pl : full(n);
      const rule = mode === 'pl' ? null : ruleFor(n);
      const msg = r === 'ok' ? '✓ ¡Correcto! · Correct!' : r === 'near' ? '≈ Casi · Almost — check the accents' : r === 'noart' ? '✗ Falta el artículo · Include the article (el/la, los/las)' : '✗ No · Not quite';
      const out = root.querySelector('.tr-out');
      out.innerHTML = `<div class="tr-fb ${ok ? (r === 'near' ? 'near' : 'ok') : 'bad'}">${msg}
        <span class="tr-ans"><span class="say" role="button" tabindex="0" data-say="${esc(ans.replace('el/la', 'el').replace('los/las', 'los'))}" data-g="${n.g}">${esc(ans)}</span></span>
        <span style="color:var(--fg2)">${esc(n.en)} · <a href="${ROOT}${n.u}">${esc(n.s)}</a></span>
        ${rule ? `<span class="tr-rule${rule.exc ? ' exc' : ''}">${esc(rule.t)}</span>` : ''}</div>
        <button class="btn tr-next">Siguiente · Next →</button>`;
      root.querySelectorAll('.tr-choice button, .tr-input .btn').forEach((b) => (b.disabled = true));
      const inp = root.querySelector('.tr-input input'); if (inp) inp.readOnly = true;
      API.speak(ans.replace('el/la', 'el').replace('los/las', 'los'));
      const nb = out.querySelector('.tr-next'); nb.onclick = next;
      if (mode === 'g') nb.focus();
    }
    function next() { idx++; card(); }

    function done() {
      const mode = pref().mode;
      const uniq = [...new Map(wrong.map((n) => [id(n), n])).values()];
      const c = counts(mode, pool(mode, pref()));
      root.innerHTML = `<div class="tr-card"><div class="tr-word">${right} / ${Math.max(idx, right)}</div><div class="tr-en">${uniq.length ? 'Repasa estas · Review these:' : '¡Sin errores! · No mistakes! 🎉'}</div>
        ${uniq.length ? `<ul class="tr-mist">${uniq.map((n) => `<li><span class="say" role="button" tabindex="0" data-say="${esc(full(n).replace('el/la', 'el'))}" data-g="${n.g}" data-en="${esc(n.en)}">${esc(mode === 'pl' ? plArt(n) + ' ' + n.pl : full(n))}</span> — ${esc(n.en)}</li>`).join('')}</ul>` : ''}
        <p style="color:var(--fg2);font-size:14px">${c.mast} dominadas · mastered — ${c.learn} aprendiendo · learning — ${c.nw} nuevas · new</p>
        <button class="btn" id="tr-again">Otra ronda · Another round</button> <button class="btn ghost" id="tr-home">Opciones · Options</button></div>`;
      root.querySelector('#tr-again').onclick = () => { const l = pool(mode, pref()); sess = buildSession(mode, l); idx = 0; wrong = []; right = 0; requeued = new Set(); card(); };
      root.querySelector('#tr-home').onclick = home;
    }

    d.addEventListener('keydown', (e) => {
      if (!root.querySelector('.tr-card') || /INPUT|SELECT/.test(e.target.tagName)) return;
      if (pref().mode === 'g' && !answered) {
        const k = e.key.toLowerCase();
        if (k === 'e' || k === '1' || k === 'arrowleft') { e.preventDefault(); const b = root.querySelector('.c-m'); if (b) b.click(); }
        if (k === 'l' || k === '2' || k === 'arrowright') { e.preventDefault(); const b = root.querySelector('.c-f'); if (b) b.click(); }
      } else if (answered && e.key === 'Enter') { e.preventDefault(); next(); }
    }, true);
    home();
  }

  // ---------- summary on the progress page ----------
  const pr = d.getElementById('progress-root');
  if (pr) {
    const rows = Object.entries(MODES).map(([k, m]) => { const c = counts(k, pool(k, {})); const tot = c.nw + c.learn + c.mast; return `<tr><td>${m.es} · ${m.en}</td><td>${c.mast}/${tot}</td><td>${c.learn}</td><td><div class="pbar"><span style="width:${tot ? Math.round(100 * c.mast / tot) : 0}%"></span></div></td></tr>`; }).join('');
    const sec = d.createElement('div');
    sec.innerHTML = `<h2 id="genero">Entrenador de género · Gender trainer</h2><div class="table-wrap"><table class="prog-table"><thead><tr><th>Modo · Mode</th><th>Dominadas · Mastered</th><th>Aprendiendo · Learning</th><th>Progreso · Progress</th></tr></thead><tbody>${rows}</tbody></table></div><p><a href="${ROOT}trainer.html">Abrir el entrenador · Open the trainer →</a></p>`;
    const anchor = pr.querySelector('#detalle');
    if (anchor) pr.insertBefore(sec, anchor); else pr.appendChild(sec);
  }
})();
