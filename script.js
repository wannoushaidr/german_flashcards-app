/* بطاقات الكلمات - script.js: المعنى (عربي/إنجليزي) على الوجه، والكلمة بالأداة + النهاية + الجملة على الظهر */
(() => {
  'use strict';
  const KEY = 'wk.v1';
  const W = (window.WORDS || []).concat(window.VERBS || []), EN = window.EN || {}, ENDS = window.ENDINGS || [];
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const h = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const CLS = { der: 'm', die: 'f', das: 'n' }, G_ART = { m: 'der', f: 'die', n: 'das' }, G_NAME = { m: 'مذكر', f: 'مؤنث', n: 'محايد' };

  let st = { lang: 'ar', dir: 'toDe', cats: ['m', 'f', 'n', 'p'], levels: [], lessons: [], count: 20, mode: 'cards', statuses: ['hard', 'new', 'known'], shuffle: true, secs: 60, best: {}, kind: 'all', vform: 'inf', vreg: 'all', vpt: 'all', vpreps: [], vcases: [] };
  let prog = {};
  try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); prog = o.prog || {}; st = { ...st, ...(o.st || {}) }; } catch (e) { /* بدون حفظ */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ prog, st })); } catch (e) { /* تجاهل */ } };
  const status = w => prog[w.id] || 'new';
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const useEn = w => st.lang === 'en' && !!EN[w.id];
  const meaning = w => (useEn(w) ? EN[w.id] : w.ar);
  const isV = w => w.kind === 'v';
  const vClean = x => String(x || '').replace(/\[\[|\]\]/g, '');
  const vText = w => (st.vform === 'praet' ? vClean(w.praet) : st.vform === 'perf' ? vClean(w.perf) : w.de);
  const V_ASK = { inf: 'الفعل (المصدر)', praet: 'الماضي Präteritum', perf: 'الماضي Perfekt' };
  const deLabel = w => (isV(w) ? vText(w) : w.arts.join('/') + ' ' + w.de);

  const LEVEL_ORDER = ['A2.1', 'A2.2', 'B1', 'B1.1', 'B1.2', 'مضاف'];
  const allLevels = [...new Set(W.map(w => w.level))].sort((a, b) => (LEVEL_ORDER.indexOf(a) + 99) % 99 - (LEVEL_ORDER.indexOf(b) + 99) % 99);
  const lessonKey = w => `${w.level}|${w.lesson}`;
  const lessonKeys = new Set(W.map(lessonKey));
  const catsOf = w => (isV(w) ? [] : w.cat === 'p' ? ['p'] : [...new Set(w.arts.map(a => CLS[a]))]);
  const tagOf = w => (isV(w) ? 'فعل · ' : '') + (w.level === 'مضاف' ? 'مضاف من Claude' : `${w.level} · درس ${w.lesson}`);
  if (!Array.isArray(st.cats)) st.cats = ['m', 'f', 'n', 'p'];
  if (!Array.isArray(st.levels) || !st.levels.length) st.levels = [...allLevels];
  if (!['all', 'n', 'v'].includes(st.kind)) st.kind = 'all';
  if (!['inf', 'praet', 'perf'].includes(st.vform)) st.vform = 'inf';
  if (!['all', 'irr', 'reg'].includes(st.vreg)) st.vreg = 'all';
  if (!Array.isArray(st.vpreps)) st.vpreps = [];
  if (!Array.isArray(st.vcases)) st.vcases = [];
  if (!['all', '1', '2', '3'].includes(st.vpt)) st.vpt = 'all';
  if (!Array.isArray(st.lessons)) st.lessons = [];
  st.lessons = st.lessons.filter(k => lessonKeys.has(k) && st.levels.includes(k.split('|')[0]));
  if (!Number.isFinite(+st.count) || +st.count < 0) st.count = 20;
  const toggleIn = (a, v) => { const i = a.indexOf(v); if (i >= 0) a.splice(i, 1); else a.push(v); };
  const matchCommon = w => st.levels.includes(w.level)
    && (!st.lessons.length || st.lessons.includes(lessonKey(w))) && st.statuses.includes(status(w));
  const matchN = w => st.kind !== 'v' && catsOf(w).some(c => st.cats.includes(c)) && matchCommon(w);
  const matchV = w => st.kind !== 'n' && matchCommon(w)
    && (st.vreg === 'all' || (st.vreg === 'irr') === !!w.irr)
    && (st.vpt === 'all' || String(w.pt || 0) === st.vpt)
    && (!st.vpreps.length || (w.preps || []).some(pc => st.vpreps.includes(pc[0])))
    && (!st.vcases.length || (w.preps || []).some(pc => st.vcases.includes(pc[1])));
  const match = w => (isV(w) ? matchV(w) : matchN(w));

  let queue = [], idx = 0, flipped = false, answered = null, game = null, timer = null, autoNext = null;
  const cur = () => queue[idx];

  function endingOf(w) {
    if (!ENDS.length || w.cat === 'p') return null;
    const word = String(w.de).split(/[\s,\/(]/)[0].toLowerCase();
    let best = null;
    for (const e of ENDS) if (word.length > e.e.length && word.endsWith(e.e) && (!best || e.e.length > best.e.length)) best = e;
    return best;
  }
  function endingEl(w) {
    const en = endingOf(w);
    if (!en) return null;
    const box = h('div', 'ending e-' + en.g), line = h('p', 'ending-line');
    const code = h('b', '', '-' + en.e); code.lang = 'de'; code.style.direction = 'ltr'; code.style.unicodeBidi = 'isolate';
    line.append('النهاية ', code, ` غالبًا ${G_NAME[en.g]} (${G_ART[en.g]}) — ${en.pct}% من ${en.tot} اسم`);
    box.append(line);
    if (!w.arts.includes(G_ART[en.g])) box.append(h('p', 'ending-exc', 'هذه الكلمة استثناء من القاعدة'));
    return box;
  }
  function sentence(w) {
    const box = h('div', 'ex'), p = h('p', 'de');
    p.lang = 'de';
    if (isV(w)) { p.textContent = w.ex; box.append(p, h('p', 'ar', w.exAr)); return box; }
    const base = String(w.de).split(/[\s,\/(]/)[0], i = w.ex.toLowerCase().indexOf(base.toLowerCase());
    if (i >= 0) p.append(w.ex.slice(0, i), h('b', '', w.ex.slice(i, i + base.length)), w.ex.slice(i + base.length));
    else p.textContent = w.ex;
    box.append(p, h('p', 'ar', w.exAr));
    return box;
  }

  function renderFront(w) {
    const f = $('#front'); f.className = 'face front'; f.replaceChildren();
    f.append(h('span', 'tag', tagOf(w)));
    if (status(w) === 'hard') f.append(h('span', 'badge', 'صعبة'));
    if (status(w) === 'known') f.append(h('span', 'badge k', 'عرفتها'));
    if (st.dir === 'fromDe') {
      const m = h('p', 'meaning', deLabel(w)); m.lang = 'de'; m.dir = 'ltr'; m.style.fontFamily = 'var(--serif)'; f.append(m);
    } else {
      const m = h('p', 'meaning', meaning(w));
      if (useEn(w)) { m.lang = 'en'; m.dir = 'ltr'; }
      f.append(m);
      if (st.lang === 'en' && !useEn(w)) f.append(h('p', 'note', 'لا توجد ترجمة إنجليزية لهذه الكلمة بعد، معروضة بالعربي'));
    }
    if (isV(w)) f.append(h('p', 'vask', 'فعل · ' + V_ASK[st.vform]));
    const fd = st.dir === 'fromDe';
    f.append(h('p', 'prompt', st.mode === 'timed' ? (fd ? 'اختر المعنى الصحيح' : 'اختر الكلمة الألمانية الصحيحة') : (fd ? 'اضغط لرؤية المعنى والتفاصيل' : (isV(w) ? 'اضغط لرؤية الفعل وتصريفه' : 'اضغط لرؤية الكلمة بالأداة'))));
  }
  const PT_NOTE = w => {
    const list = (w.preps || []).map(pc => pc[0]).join(' / ');
    if (w.pt === 1) return 'هذا الفعل لا يأتي إلا مع حرف جر دائمًا، ولا يكتمل معناه بدونه: ' + list;
    if (w.pt === 2) return (w.preps || []).length > 1
      ? 'إذا أكملت الجملة يصير حرف الجر إجباريًا، وله أكثر من حرف حسب المعنى: ' + list
      : 'يقف الفعل وحده، لكن إذا أكملت الجملة يصير معه حرف الجر إجباريًا: ' + list;
    if (w.pt === 3) return 'لا حرف جر ثابت لهذا الفعل: يتغيّر حرف الجر حسب المعنى' + (w.pex ? ' (مثل: ' + w.pex + ')' : '') + '.';
    return '';
  };
  function markEl(cls, str) {
    const e = h('span', cls); e.lang = 'de';
    String(str).split(/(\[\[.*?\]\])/).forEach(part => {
      if (!part) return;
      if (part.startsWith('[[')) e.append(h('mark', 'irr', part.slice(2, -2))); else e.append(part);
    });
    return e;
  }
  const ADD_LAB = { praet: 'Präteritum', irr: 'هل الفعل شاذ', pt: 'نوع ارتباطه بحرف الجر', preps: 'حرف الجر وحالته', praes: 'Präsens', perf: 'Perfekt' };
  function renderBackV(w, b) {
    b.append(h('span', 'tag', tagOf(w)));
    const flag = k => (w.chk || []).includes(k);
    const flagEl = () => h('span', 'vflag', 'يرجى المراجعة: لست متأكدًا منه');
    if (w.irr) { const bg = h('span', 'badge irr', 'فعل شاذ'); b.append(bg); if (flag('irr')) b.append(flagEl()); }
    if (answered) b.append(h('p', 'verdict ' + (answered.ok ? 'ok' : 'no'), answered.ok ? 'صحيح' : `خطأ: اخترت ${answered.text}`));
    const big = h('p', 'noun long', w.de); big.lang = 'de'; b.append(big);
    const box = h('div', 'vforms');
    const row = (lab, val, ar, key) => { const r = h('p', 'vrow'); r.append(h('span', 'vlab' + (ar ? ' ar' : ''), lab), markEl('vval', val)); if (key && flag(key)) r.append(flagEl()); box.append(r); };
    if (w.praes) row('Präsens', w.praes, false, 'praes');
    row('Präteritum', w.praet, false, 'praet');
    row('Perfekt', w.perf, false, 'perf');
    const preps = (w.preps || []).map(pc => pc[0] + ' + ' + pc[1]);
    if (preps.length) row('حرف الجر', preps.join('  /  '), true, flag('pt') ? 'pt' : 'preps');
    b.append(box, h('p', 'tr', meaning(w)));
    const note = PT_NOTE(w);
    if (note) b.append(h('p', 'vnote', note));
    if (w.rel) { const n = h('p', 'note', w.rel); n.lang = 'de'; b.append(n); }
    b.append(sentence(w));
    if ((w.add || []).length) b.append(h('p', 'vadd', 'أضافها Claude من عنده (ليست في ملفك): ' + w.add.map(k => ADD_LAB[k] || k).join('، ')));
  }
  function renderBack(w) {
    const b = $('#back'); b.className = 'face back'; b.replaceChildren();
    if (isV(w)) return renderBackV(w, b);
    b.append(h('span', 'tag', tagOf(w)));
    if (answered) b.append(h('p', 'verdict ' + (answered.ok ? 'ok' : 'no'), answered.ok ? 'صحيح' : `خطأ: اخترت ${answered.text}`));
    const line = h('div', 'art-line');
    w.arts.forEach((a, i) => {
      const p = h('span', 'art-pill ' + (w.cat === 'p' ? 'p' : CLS[a]), a); p.lang = 'de'; line.append(p);
      if (i < w.arts.length - 1) line.append(h('span', 'small', '/'));
    });
    const n = h('p', 'noun', w.de); n.lang = 'de'; line.append(n);
    b.append(line);
    const en = endingEl(w); if (en) b.append(en);
    b.append(h('p', 'tr', meaning(w)));
    const pl = h('p', 'plural-line'); pl.lang = 'de';
    if (w.cat === 'p') pl.append('nur Plural');
    else if (w.plural && w.plural.trim() !== '-') { pl.append('Plural: ', h('b', '', w.plural)); }
    else pl.append('kein Plural');
    b.append(pl, sentence(w));
  }

  function showEmpty(title, text, buttons, extra) {
    const e = $('#empty');
    e.replaceChildren(h('h3', '', title), h('p', '', text));
    if (extra) e.append(extra);
    if (buttons.length) {
      const row = h('div', 'row'); row.style.justifyContent = 'center';
      buttons.forEach(([label, fn]) => { const b = h('button', 'btn', label); b.type = 'button'; b.addEventListener('click', fn); row.append(b); });
      e.append(row);
    }
    e.hidden = false; $('#card').hidden = true;
  }
  function stats() {
    $('#statTotal').textContent = `${W.length} كلمة`;
    $('#statHard').textContent = `لم أحفظها: ${W.filter(w => status(w) === 'hard').length}`;
    $('#statKnown').textContent = `عرفتها: ${W.filter(w => status(w) === 'known').length}`;
    const tb = $('#timerBox'), run = !!game && !game.over;
    tb.hidden = !run;
    if (run) { $('#timerNum').textContent = `⏱ ${Math.max(game.left, 0)} ث`; $('#timerInfo').textContent = `✓ ${game.ok} · ✗ ${game.bad}`; tb.classList.toggle('low', game.left <= 10); }
  }
  function render() {
    stats();
    const timed = st.mode === 'timed';
    const running = !!game && !game.over;
    $('#quizBtns').hidden = !running; $('#markBtns').hidden = timed; $('.nav').hidden = timed; $('#btnStop').hidden = !running;
    if (game && game.over) {
      const best = st.best[st.dir + '|' + st.secs] || 0;
      const title = { time: 'انتهى الوقت', words: 'خلصت الكلمات', stop: 'أوقفت اللعبة' }[game.reason] || 'انتهت اللعبة';
      let extra = null;
      if (game.miss.length) {
        extra = h('div', 'ex');
        extra.append(h('p', 'verdict no', 'انتقلت لقائمة "لم أحفظها":'));
        game.miss.slice(0, 15).forEach(w => { const l = h('p', 'de', `${deLabel(w)} = ${meaning(w)}`); l.dir = 'auto'; extra.append(l); });
      }
      return showEmpty(title, `الصحيح: ${game.ok} · الخطأ: ${game.bad} · أفضل نتيجة: ${best}. تقدّمك محفوظ لحد ما وقفت.`,
        [['العب مرة ثانية', () => { build(); startGame(); }], ['رجوع للإعدادات', build]], extra);
    }
    if (!queue.length) return showEmpty('لا توجد كلمات', 'غيّر الفلاتر من الإعدادات.', []);
    if (timed && !game) {
      return showEmpty('اللعبة المؤقتة', `${queue.length} كلمة حسب الفلاتر · ${st.secs} ثانية · ${st.count ? 'حتى ' + st.count + ' كلمة' : 'كل الكلمات'}`, [['ابدأ اللعبة', startGame]]);
    }
    if (idx >= queue.length) {
      if (timed) return endGame('words');
      return showEmpty('انتهت الجولة', `${queue.length} كلمة`, [['جولة جديدة', build]]);
    }
    const w = cur();
    $('#empty').hidden = true; $('#card').hidden = false;
    renderFront(w); renderBack(w);
    $('#card').classList.toggle('flipped', flipped);
    $('#posLabel').textContent = `${idx + 1} / ${queue.length}`;
    $('#barFill').style.width = `${(idx / queue.length) * 100}%`;
    if (timed) renderOpts(w);
  }

  function build() {
    clearInterval(timer); clearTimeout(autoNext); game = null;
    sync();
    queue = W.filter(match);
    if (st.shuffle) queue = shuffle(queue);
    idx = 0; flipped = false; answered = null; optsFor = null;
    render();
    if (window.APP && typeof window.APP.onBuild === 'function') window.APP.onBuild();
  }
  function startGame() {
    if (!queue.length) return;
    if (st.count > 0) queue = queue.slice(0, st.count);
    idx = 0; flipped = false; answered = null; optsFor = null;
    game = { left: st.secs, ok: 0, bad: 0, over: false, reason: '', miss: [] };
    clearInterval(timer);
    timer = setInterval(() => { game.left--; if (game.left <= 0) endGame('time'); else stats(); }, 1000);
    render();
  }
  function endGame(reason) {
    clearInterval(timer); clearTimeout(autoNext);
    if (!game || game.over) return;
    game.over = true; game.reason = reason;
    const key = st.dir + '|' + st.secs;
    if (reason !== 'stop' && game.ok > (st.best[key] || 0)) st.best[key] = game.ok;
    save(); render();
  }
  function next(step = 1) {
    clearTimeout(autoNext);
    idx = Math.max(0, idx + step); flipped = false; answered = null; render();
  }
  function flip() { if (st.mode === 'timed' || !cur()) return; flipped = !flipped; render(); }
  function mark(s) { if (st.mode === 'timed' || !cur()) return; prog[cur().id] = s; save(); next(); }
  let optsFor = null, opts = [];
  function makeOpts(w) {
    const key = w.id + st.dir + st.lang + st.vform;
    if (optsFor === key) return;
    optsFor = key;
    const txt = x => (st.dir === 'fromDe' ? meaning(x) : deLabel(x));
    const right = txt(w), seen = new Set([right]), wrong = [];
    for (const x of shuffle(W.filter(y => isV(y) === isV(w)))) { if (wrong.length === 3) break; const t = txt(x); if (!seen.has(t)) { seen.add(t); wrong.push(t); } }
    opts = shuffle([right, ...wrong]).map(t => ({ t, ok: t === right }));
  }
  function renderOpts(w) {
    makeOpts(w);
    const box = $('#quizBtns'); box.replaceChildren();
    opts.forEach(o => {
      const b = h('button', 'art-btn' + (answered ? (o.ok ? ' right' : (answered.text === o.t ? ' wrong' : '')) : ''), o.t);
      b.type = 'button'; b.disabled = !!answered; b.dir = st.dir === 'fromDe' ? 'auto' : 'ltr';
      if (st.dir !== 'fromDe') b.lang = 'de';
      b.addEventListener('click', () => answer(o));
      box.append(b);
    });
  }
  function answer(o) {
    const w = cur();
    if (!w || answered || !game || game.over) return;
    answered = { text: o.t, ok: o.ok }; flipped = true;
    if (o.ok) { game.ok++; prog[w.id] = 'known'; } else { game.bad++; game.miss.push(w); prog[w.id] = 'hard'; }
    save();
    render();
    autoNext = setTimeout(() => next(), o.ok ? 1000 : 2600);
  }

  function buildLevels() {
    const lg = $('#levelGroup');
    allLevels.forEach(l => {
      const b = h('button', 'chip', l); b.type = 'button'; b.dataset.level = l;
      b.addEventListener('click', () => {
        toggleIn(st.levels, l);
        st.lessons = st.lessons.filter(k => st.levels.includes(k.split('|')[0]));
        save(); build();
      });
      lg.append(b);
    });
  }
  function buildLessons() {
    const box = $('#lessonGroup'); box.replaceChildren();
    const all = h('button', 'chip', 'كل الدروس'); all.type = 'button';
    all.setAttribute('aria-pressed', st.lessons.length === 0);
    all.addEventListener('click', () => { st.lessons = []; save(); build(); });
    box.append(all);
    allLevels.filter(l => st.levels.includes(l)).forEach(l => {
      const nums = [...new Set(W.filter(w => w.level === l).map(w => w.lesson))].sort((a, b) => a - b);
      const grp = h('div', 'lesson-level'), row = h('div', 'chips');
      grp.append(h('span', 'lesson-level-name', l === 'مضاف' ? 'مضاف من Claude' : l));
      nums.forEach(n => {
        const k = `${l}|${n}`, b = h('button', 'chip', 'درس ' + n); b.type = 'button';
        b.setAttribute('aria-pressed', st.lessons.includes(k));
        b.addEventListener('click', () => { toggleIn(st.lessons, k); save(); build(); });
        row.append(b);
      });
      grp.append(row); box.append(grp);
    });
  }
  const verbPreps = (() => {
    const c = {};
    W.filter(isV).forEach(w => new Set((w.preps || []).map(pc => pc[0])).forEach(p => { c[p] = (c[p] || 0) + 1; }));
    return Object.entries(c).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'de'));
  })();
  function buildPreps() {
    const box = $('#vprepGroup'); box.replaceChildren();
    verbPreps.forEach(([p, n]) => {
      const b = h('button', 'chip vc', p); b.type = 'button'; b.lang = 'de';
      b.append(' ', h('small', '', n));
      b.setAttribute('aria-pressed', st.vpreps.includes(p));
      b.addEventListener('click', () => { toggleIn(st.vpreps, p); save(); build(); });
      box.append(b);
    });
  }
  function sync() {
    $$('#langGroup button').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === st.lang));
    $$('#dirGroup button').forEach(b => b.setAttribute('aria-pressed', b.dataset.dir === st.dir));
    $$('#modeGroup button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === st.mode));
    $$('#statusGroup .chip').forEach(b => b.setAttribute('aria-pressed', st.statuses.includes(b.dataset.status)));
    $$('#catGroup button').forEach(b => b.setAttribute('aria-pressed', st.cats.includes(b.dataset.cat)));
    $$('#levelGroup button').forEach(b => b.setAttribute('aria-pressed', st.levels.includes(b.dataset.level)));
    buildLessons();
    $$('#kindGroup button').forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === st.kind));
    $$('#vformGroup button').forEach(b => b.setAttribute('aria-pressed', b.dataset.vform === st.vform));
    $$('#vregGroup button').forEach(b => b.setAttribute('aria-pressed', b.dataset.vreg === st.vreg));
    $$('#vptGroup button').forEach(b => b.setAttribute('aria-pressed', b.dataset.vpt === st.vpt));
    $$('#vcaseGroup button').forEach(b => b.setAttribute('aria-pressed', st.vcases.includes(b.dataset.vcase)));
    $('#verbSection').hidden = st.kind === 'n';
    $('#catSection').hidden = st.kind === 'v';
    buildPreps();
    $('#countField').hidden = st.mode !== 'timed'; $('#gameCount').value = String(st.count);
    $('#secsField').hidden = st.mode !== 'timed'; $('#timedSecs').value = String(st.secs);
    $('#btnShuffle').setAttribute('aria-pressed', st.shuffle); $('#btnShuffle').textContent = 'الخلط: ' + (st.shuffle ? 'تشغيل' : 'إيقاف');
  }
  $('#langGroup').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.lang = b.dataset.lang; save(); sync(); render(); });
  $$('#catGroup button').forEach(b => b.addEventListener('click', () => { toggleIn(st.cats, b.dataset.cat); save(); build(); }));
  $('#gameCount').addEventListener('change', e => { st.count = +e.target.value; save(); build(); });
  $('#btnStop').addEventListener('click', () => endGame('stop'));
  $('#dirGroup').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.dir = b.dataset.dir; save(); sync(); build(); });
  $('#modeGroup').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.mode = b.dataset.mode; save(); sync(); build(); });
  $('#kindGroup').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.kind = b.dataset.kind; save(); build(); });
  $('#vformGroup').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.vform = b.dataset.vform; save(); build(); });
  $('#vregGroup').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.vreg = b.dataset.vreg; save(); build(); });
  $('#vptGroup').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.vpt = b.dataset.vpt; save(); build(); });
  $('#vcaseGroup').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; toggleIn(st.vcases, b.dataset.vcase); save(); build(); });
  $('#statusGroup').addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    const s = b.dataset.status, on = st.statuses.includes(s);
    if (on && st.statuses.length === 1) return;
    st.statuses = on ? st.statuses.filter(x => x !== s) : [...st.statuses, s];
    save(); sync(); build();
  });
  $('#timedSecs').addEventListener('change', e => { st.secs = +e.target.value; save(); build(); });
  $('#btnShuffle').addEventListener('click', () => { st.shuffle = !st.shuffle; save(); sync(); build(); });
  $('#btnRestart').addEventListener('click', build);
  $('#btnReset').addEventListener('click', () => { if (confirm('مسح كل تقدّمك في هذا التطبيق؟')) { prog = {}; save(); build(); } });
  $('#btnPanel').addEventListener('click', () => { const o = $('#panel').classList.toggle('open'); $('#btnPanel').setAttribute('aria-expanded', o); });
  $('#card').addEventListener('click', flip);
  $('#btnFlip').addEventListener('click', flip);
  $('#btnHard').addEventListener('click', () => mark('hard'));
  $('#btnKnown').addEventListener('click', () => mark('known'));
  $('#btnNext').addEventListener('click', () => next(1));
  $('#btnPrev').addEventListener('click', () => next(-1));
  document.addEventListener('keydown', e => {
    if (/SELECT|INPUT/.test(e.target.tagName)) return;
    if (st.view && st.view !== 'words') return;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); }
    else if (st.mode === 'timed' && /^[1-4]$/.test(e.key)) { if (opts[+e.key - 1]) answer(opts[+e.key - 1]); }
    else if (e.key === '1') mark('hard');
    else if (e.key === '2') mark('known');
    else if (e.key === 'ArrowLeft') next(1);
    else if (e.key === 'ArrowRight') next(-1);
  });
  window.APP = {
    W, shuffle, match, save, rebuild: () => build(), onBuild: null, isV,
    get st() { return st; }, get prog() { return prog; },
    deLabel: w => (isV(w) ? w.de : w.arts.join('/') + ' ' + w.de)
  };
  buildLevels(); build();
})();
