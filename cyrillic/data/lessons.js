// Lesson content. intro is HTML; any Cyrillic in it becomes tap-to-hear.
// kind: letters (cards + letter drill + word drill of words unlocked by this lesson),
// stress (tap the stressed vowel), cursive (read handwriting), exceptions
// (pick how it is really said), test (mixed final test + song round).
globalThis.LESSONS = [
  { n:1, kind:'letters', title:'True friends', sub:'Five letters that work like English',
    letters:['а','к','м','о','т'],
    intro:`<p>Start with the easy wins. These five look and sound like English. With them you can already read real Russian words like кот (cat) and там (there).</p>
<p>Two of the song's words use only these letters: о (about) and так (so).</p>` },

  { n:2, kind:'letters', title:'False friends', sub:'They look English. They are not.',
    letters:['в','е','н','р','с','у','х'],
    intro:`<p>This is the lesson that trips everyone up. Each of these looks like an English letter but says something else: В is v, Н is n, Р is r, С is s, У is "oo", Х is a throaty "kh". Once this clicks, signs and menus start to make sense: метро, ресторан, Москва.</p>
<p><b>The Е rule.</b> Е says "ye" as in yes. After a consonant the y-sound melts into the consonant (нет sounds like "nyet"), so the standard spelling just writes e: <i>net</i>. At the start of a word or after a vowel it's written ye.</p>` },

  { n:3, kind:'letters', title:'New shapes', sub:'Ten letters English doesn\'t have',
    letters:['б','г','д','з','и','й','л','п','ф','э'],
    intro:`<p>Several come from Greek: Г (gamma), Д (delta), Л (lambda), П (pi), Ф (phi). If you've seen maths symbols, you've seen them.</p>
<p>И is "ee", and Й (И with a hat) is a short y that glides off a vowel: чай, музей. Э is a plain "e" with no y-sound, as in это (this), a word the song uses a lot.</p>
<p>After this lesson you can read a big chunk of Детство: детство, место, глаза, просто, футболку.</p>` },

  { n:4, kind:'letters', title:'Combo sounds', sub:'One letter where English needs two',
    letters:['ж','ц','ч','ш','щ','ы'],
    intro:`<p>Russian has single letters for sounds English spells with two: Ж zh, Ц ts, Ч ch, Ш sh, Щ shch (a long, soft "sh").</p>
<p>Ы is the one vowel English doesn't have. Say "ee", then pull your tongue back as if you were about to say "oo". It's close to the "i" in kit, said from further back. You'll hear it in ты (you) and каждый (every).</p>` },

  { n:5, kind:'letters', title:'Ya-vowels and signs', sub:'Я Ю Ё, plus two silent letters',
    letters:['ё','ю','я','ь','ъ'],
    intro:`<p>Я (ya), Ю (yu) and Ё (yo), like Е (ye) from lesson 2, add a y-sound before the vowel. Я on its own is the word "I".</p>
<p>Ё is always stressed. Books and lyrics often print it without the dots, so всё (everything) may show up as все. Read it as "vsyo" anyway.</p>
<p><b>Ь, the soft sign,</b> makes no sound of its own. It softens the consonant before it with a faint y-glide: день ≈ "dyen", теперь ≈ "tipyer". <b>Ъ, the hard sign,</b> is rare. It keeps the next vowel separate: объект = "ob-yekt". Neither is written in the standard spelling.</p>
<p>That's all 33 letters. Every word in Детство is now readable.</p>` },

  { n:6, kind:'stress', title:'Stress and weak vowels', sub:'Why the audio doesn\'t match letter by letter',
    intro:`<p>Every Russian word with more than one vowel has <b>one stressed syllable</b>, and normal text never marks it. The stressed vowel is long and clear. The others go weak:</p>
<ul><li>Unstressed О sounds like "a": молоко is said "malako", хорошо is "kharasho".</li>
<li>Unstressed Е and Я sound close to "i": теперь ≈ "tipyer" (the second е is the stressed one), ошибался ≈ "ashibalsya".</li></ul>
<p>This is why the audio sometimes sounds different from what you sound out. Singers hold the stressed vowel, so knowing it helps you fit words to the beat. This site marks stress with an accent: молоко́, де́тство.</p>
<p>The standard spelling you type stays letter by letter. In this lesson's drill, tap the vowel that's stressed.</p>`,
    drill:['молоко','хорошо','москва','вода','город','спасибо','говори','детство','помню','глаза','целоваться','ошибался','яблоко','телефон','теперь','футболку','пожалуйста','шестнадцать','каждый','вспоминаю'] },

  { n:7, kind:'cursive', title:'Handwriting', sub:'Reading cursive Cyrillic',
    intro:`<p>Lyrics are printed, but handwritten Russian (and many fonts on cards and posters) looks very different. The big surprises:</p>
<ul><li><b>т</b> looks like an English <i>m</i></li>
<li><b>д</b> looks like a <i>g</i></li>
<li><b>и</b> looks like a <i>u</i>, and <b>й</b> like <i>ŭ</i></li>
<li><b>п</b> looks like an <i>n</i></li>
<li><b>ш</b> looks like a <i>w</i></li>
<li><b>л</b>, <b>м</b> and <b>я</b> start with a small hook from below</li></ul>
<p>Handwriting varies from person to person. Below, each letter is shown in print and in a handwriting font. Then read the words in handwriting and type them.</p>`,
    drill:['детство','место','помню','теперь','живи','дурак','глаза','мою','толку','просто','ничего','говори','молчи','так','смотри','отпустил','зачем','взяла','кот','мама','привет','спасибо','шоколад','день'] },

  { n:8, kind:'exceptions', title:'Words that break the rules', sub:'The ones Детство hits',
    intro:`<p>A few words aren't said the way they're spelled. Learn these as wholes:</p>
<ul><li><b>-ться / -тся</b> at the end of a verb is said "tsa": целоваться → "tselavatsa", учиться → "uchitsa".</li>
<li><b>Г said as "v"</b> in the endings -его / -ого: ничего → "nichevo", его → "yevo", сегодня → "sivodnya".</li>
<li><b>Silent letters</b>: шестнадцать drops the т and the д → "shisnatsat"; здравствуйте drops the first в → "zdrastvuyte"; солнце drops the л → "sontse".</li>
<li><b>Everyday shortcuts</b>: пожалуйста is usually "pazhalsta"; что is "shto"; конечно is "kaneshna".</li>
<li><b>Ё without dots</b>: всё is often printed все. In the song it means "it's all over", so read it "vsyo".</li></ul>
<p>In the drill, pick how each word is really said.</p>` },

  { n:9, kind:'test', title:'Final reading test', sub:'Everything, plus a song round',
    intro:`<p>Two rounds. First, 20 words from across all the lessons. Then the <b>song round</b>: 20 words from Детство, one at a time, in random order.</p>
<p>When you pass, open <b>Song</b>, paste the lyrics and read along.</p>`,
    testSize:20, songSize:20 },
];
