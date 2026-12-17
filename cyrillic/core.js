// Shared logic, used by app.js in the browser and tools/check.js in Node.
// Load after data/letters.js, data/words.js, data/song-words.js, data/lessons.js.
(function (G) {
  const VOWELS = 'аеёиоуыэюя';
  const ACUTE = '́';
  const MAP = {
    а:'a', б:'b', в:'v', г:'g', д:'d', ё:'yo', ж:'zh', з:'z', и:'i', й:'y',
    к:'k', л:'l', м:'m', н:'n', о:'o', п:'p', р:'r', с:'s', т:'t', у:'u',
    ф:'f', х:'kh', ц:'ts', ч:'ch', ш:'sh', щ:'shch', ъ:'', ы:'y', ь:'', э:'e',
    ю:'yu', я:'ya',
  };
  const isCyr = c => /[а-яё]/i.test(c);

  // Standard spelling (simplified BGN/PCGN). е = ye at the start of a word,
  // after a vowel or after ь/ъ; otherwise e. ь and ъ are written as nothing.
  function romanize(s) {
    s = s.toLowerCase().replace(/́/g, '');
    let out = '';
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === 'е') {
        const p = i > 0 ? s[i - 1] : '';
        out += (!isCyr(p) || VOWELS.includes(p) || p === 'ь' || p === 'ъ') ? 'ye' : 'e';
      } else if (c in MAP) out += MAP[c];
      else out += c;
    }
    return out;
  }

  // Answer checking ignores case, spaces and hyphens only.
  const normalize = s => (s || '').toLowerCase().replace(/[\s\-]+/g, '');
  const checkAnswer = (typed, cyr) => normalize(typed) === normalize(romanize(cyr));

  const LETTERS = G.LETTERS;
  const letterLesson = {};
  for (const L of LETTERS) letterLesson[L.lo] = L.lesson;

  // Lesson a word needs = the latest lesson of any of its letters.
  function wordLesson(w) {
    let n = 1;
    for (const c of w.toLowerCase()) if (letterLesson[c]) n = Math.max(n, letterLesson[c]);
    return n;
  }

  const SONG = new Set(G.SONG_WORDS);

  function parseWord(line) {
    const [rawIn, en, say] = line.split('|');
    const cap = rawIn.startsWith('^');
    const raw = rawIn.replace('^', '');
    const w = raw.toLowerCase();
    let st = -1;
    for (let i = 0; i < raw.length; i++) {
      if (VOWELS.includes(w[i]) && raw[i] !== w[i]) { st = i; break; }
    }
    if (st < 0 && w.includes('ё')) st = w.indexOf('ё');
    if (st < 0) {
      const v = [...w].map((c, i) => VOWELS.includes(c) ? i : -1).filter(i => i >= 0);
      if (v.length === 1) st = v[0];
    }
    return { w, st, en, say: say || null, cap, song: SONG.has(w), lesson: wordLesson(w), rom: romanize(w) };
  }

  const WORDS = G.WORDS_RAW.map(parseWord);
  const byForm = new Map();
  for (const x of WORDS) {
    byForm.set(x.w, x);
    if (!byForm.has(x.w.replace(/ё/g, 'е'))) byForm.set(x.w.replace(/ё/g, 'е'), x);
  }

  // Word with an acute accent on the stressed vowel (none for ё or one-vowel words).
  function withStress(x) {
    let s = x.w;
    const vowels = [...s].filter(c => VOWELS.includes(c)).length;
    if (x.st >= 0 && s[x.st] !== 'ё' && vowels > 1) s = s.slice(0, x.st + 1) + ACUTE + s.slice(x.st + 1);
    return x.cap ? s[0].toUpperCase() + s.slice(1) : s;
  }
  const display = x => x.cap ? x.w[0].toUpperCase() + x.w.slice(1) : x.w;

  // Look up any token (any case, with or without stress marks, е for ё).
  function lookup(token) {
    const t = token.toLowerCase().replace(/́/g, '');
    return byForm.get(t) || byForm.get(t.replace(/ё/g, 'е')) || null;
  }

  const lettersUpTo = n => LETTERS.filter(L => L.lesson <= n);
  const wordsForLesson = n => WORDS.filter(x => x.lesson === n);
  const songWordsReadableBy = n => WORDS.filter(x => x.song && x.lesson <= n);

  G.CYR = {
    VOWELS, ACUTE, romanize, normalize, checkAnswer, isCyr, LETTERS, letterLesson,
    wordLesson, WORDS, lookup, withStress, display, lettersUpTo, wordsForLesson,
    songWordsReadableBy, SONG_TOTAL: SONG.size, LESSONS: G.LESSONS,
  };
})(globalThis);
