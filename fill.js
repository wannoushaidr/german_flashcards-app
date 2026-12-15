/* fill.js - المرحلة 2: «املأ الفراغ» و«رتّب الجملة» (ضمن قسم الاختبارات).
   يعتمد على sent.js (window.SENTAPI) وعلى بيانات words.js وverbs.js وsentences.js. لا يؤلّف أي جملة: يحذف جزءًا من جملة جاهزة فقط.
   أنواع الحذف (لا يُحذف إلا ما أنا متأكد منه من بياناتك):
     art  = أداة (der/die/das/ein...) قبل اسم موجود في words.js وجنسه يوافق الأداة
     noun = اسم من words.js يظهر في الجملة بشكله المسجّل (يكتبه المتعلّم، والمعنى العربي تلميح)
     prep = حرف جر في جملة فعل ثابت الحرف (pt = 1 أو 2 في verbs.js)
     verb = Präteritum أو partizip من Perfekt للفعل في جملته (من verbs.js)
   الحالة: الخطأ أو انتهاء الوقت ينقل الجملة إلى «لم أحفظها»؛ الصحيح لا يغيّر حالتها. */
(() => {
  'use strict';
  const X = window.SENTAPI;
  if (!X) return;
  const { S, h, $, $$, speak, speakBtn, okS, tagS, notesEl, st, A } = X;
  const W = A.W || window.WORDS || [], V = window.VERBS || [];

  /* ---------- حالة محفوظة ---------- */
  const KINDS = ['art', 'noun', 'prep', 'verb'];
  const KLAB = { art: 'الأداة', noun: 'الكلمة', prep: 'حرف الجر', verb: 'تصريف الفعل' };
  if (!Array.isArray(st.fkinds)) st.fkinds = ['art', 'noun'];
  st.fkinds = st.fkinds.filter(k => KINDS.includes(k)); if (!st.fkinds.length) st.fkinds = ['art', 'noun'];
  st.fsecs = Math.max(0, Math.min(300, Number.isFinite(+st.fsecs) ? +st.fsecs : 40));
  const isNew = () => st.ttype === 'fill' || st.ttype === 'order';

  /* ---------- مساعدات ---------- */
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const clean = x => (x || '').replace(/\[\[|\]\]/g, '').trim();
  const norm = x => x.trim().toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
  const WORD_RE = /[A-Za-zÄÖÜäöüß]+/g;
  const wordsOf = text => { const a = []; let m; WORD_RE.lastIndex = 0; while ((m = WORD_RE.exec(text))) a.push({ t: m[0], i: m.index, e: m.index + m[0].length }); return a; };

  /* أجناس الاسم من words.js (كل الإدخالات التي لها نفس الشكل) */
  const NOUN = new Map();
  W.forEach(w => {
    if (!w.arts && !w.cat) return;
    const e = NOUN.get(w.de) || { g: new Set(), ar: w.ar };
    if (w.cat) e.g.add(w.cat);
    (w.arts || []).forEach(a => { if (a === 'der') e.g.add('m'); else if (a === 'das') e.g.add('n'); else if (a === 'die') e.g.add(w.cat === 'p' ? 'p' : 'f'); });
    NOUN.set(w.de, e);
  });
  const DEF = { m: ['der', 'den', 'dem', 'des'], f: ['die', 'der'], n: ['das', 'dem', 'des'], p: ['die', 'den', 'der'] };
  const IND = { m: ['ein', 'einen', 'einem', 'eines'], f: ['eine', 'einer'], n: ['ein', 'einem', 'eines'], p: [] };
  const DEF_ALL = ['der', 'die', 'das', 'den', 'dem', 'des'], IND_ALL = ['ein', 'eine', 'einen', 'einem', 'einer', 'eines'];
  const PREPS = ['an', 'auf', 'aus', 'bei', 'für', 'gegen', 'in', 'mit', 'nach', 'über', 'um', 'von', 'vor', 'zu'];
  const VBY = new Map(); V.forEach(v => { if (v.ex) VBY.set(v.ex, v); });

  /* ---------- استخراج مواضع الحذف الممكنة لكل جملة (يُحفظ في الذاكرة) ---------- */
  const cache = new Map();
  function cands(s) {
    if (cache.has(s.id)) return cache.get(s.id);
    const out = [], ws = wordsOf(s.de);
    /* 1) أداة قبل اسم معروف */
    ws.forEach((w, k) => {
      const low = w.t.toLowerCase(), nx = ws[k + 1];
      const isDef = DEF_ALL.includes(low), isInd = IND_ALL.includes(low);
      if (!(isDef || isInd) || !nx) return;
      if (s.de.slice(w.e, nx.i) !== ' ') return;                     /* الاسم مباشرة بعد الأداة */
      const before = s.de.slice(0, w.i).trimEnd(); if (before.endsWith(',')) return; /* تجنّب الضمير الموصول */
      const ent = NOUN.get(nx.t); if (!ent) return;                  /* لا نحذف إلا قبل اسم موجود في words.js */
      const okForm = [...ent.g].some(g => (isDef ? DEF[g] : IND[g]).includes(low));
      if (!okForm) return;
      out.push({ kind: 'art', start: w.i, end: w.e, answer: w.t, accept: [low], opts: isDef ? DEF_ALL : IND_ALL, hint: '' });
    });
    /* 2) اسم من words.js بشكله المسجّل */
    ws.forEach(w => {
      const ent = NOUN.get(w.t); if (!ent || w.t.length < 3 || !ent.ar) return;
      out.push({ kind: 'noun', start: w.i, end: w.e, answer: w.t, accept: [norm(w.t)], typed: true, hint: 'المعنى: ' + ent.ar });
    });
    /* 3) و4) حرف الجر وتصريف الفعل من جملة الفعل نفسها */
    const v = VBY.get(s.de);
    if (v) {
      if ((v.pt === 1 || v.pt === 2) && (v.preps || []).length) {
        const set0 = v.preps.map(p => p[0]);
        /* «zu» قبل المصدر (zu erziehen) أداة مصدر وليست حرف جر الفعل: لا تُحذف */
        const DET = ['dem', 'der', 'einem', 'einer', 'meinem', 'meiner', 'seinem', 'seiner', 'ihrem', 'ihrer', 'unserem', 'unserer'];
        const w = ws.find((x, k) => set0.includes(x.t) && !(x.t === 'zu' && ws[k + 1] && /^[a-zäöüß]/.test(ws[k + 1].t) && !DET.includes(ws[k + 1].t)));
        const set = v.pslots && w ? [w.t] : set0; /* حروف لخانات مختلفة (bei/für): لا يُقبل الآخر */
        if (w) out.push({ kind: 'prep', start: w.i, end: w.e, answer: w.t, accept: set, opts: PREPS.includes(w.t) ? PREPS : [...new Set([...PREPS, w.t])].sort(), hint: `الفعل: ${v.de} — ${v.ar}` });
      }
      const pp = clean(v.perf).split(/\s+/).pop(), pr = clean(v.praet).split(/\s+/)[0];
      const wp = pp && ws.find(x => x.t === pp), wr = pr && ws.find(x => x.t === pr);
      if (wp) out.push({ kind: 'verb', start: wp.i, end: wp.e, answer: wp.t, accept: [norm(wp.t)], typed: true, hint: `اكتب الفعل «${v.de}» (${v.ar}) بصيغة Partizip II (Perfekt)` });
      else if (wr) out.push({ kind: 'verb', start: wr.i, end: wr.e, answer: wr.t, accept: [norm(wr.t)], typed: true, hint: `اكتب الفعل «${v.de}» (${v.ar}) بصيغة Präteritum` });
    }
    cache.set(s.id, out); return out;
  }
  const tokensOf = s => s.de.split(/\s+/).filter(Boolean);
  /* ترتيبات بديلة مضمونة (قاعدة V2): ظرف في أول الجملة <-> الفاعل (ضمير) في أولها، بشرط أن يكون الظرف من القائمة والفعل بينهما.
     مثال: «Heute gehe ich nach Hause.» <-> «Ich gehe heute nach Hause.» لا أولّد غير هذا النمط. */
  const ADV = new Set(['heute', 'morgen', 'gestern', 'jetzt', 'später', 'dann', 'danach', 'bald', 'oft', 'manchmal', 'immer', 'meistens', 'leider', 'vielleicht', 'endlich', 'hier', 'dort', 'zuerst']);
  const PRO = { ich: 'Ich', du: 'Du', er: 'Er', wir: 'Wir', ihr: 'Ihr', es: 'Es', sie: 'Sie' };
  const WEAK = new Set(['mir', 'dir', 'ihm', 'ihr', 'uns', 'euch', 'ihnen', 'mich', 'dich', 'ihn', 'sich', 'es', 'sie']);
  const cap = x => x.charAt(0).toUpperCase() + x.slice(1);
  function autoAlts(s) {
    const t = tokensOf(s); if (t.length < 4) return [];
    const l = t.map(x => x.toLowerCase()), bare = x => /^[a-zäöüß]+$/.test(x), out = [];
    if (t[1] && /[,;:.!?]$/.test(t[1])) return out;
    if (l[3] && WEAK.has(l[3].replace(/[.,;:!?]$/, ''))) return out; /* ضمير مفعول بعد الظرف: ترتيب غير مضمون */
    /* ظرف + فعل + ضمير (صغير الحروف كما في الأصل) -> ضمير + فعل + ظرف */
    if (ADV.has(l[0]) && bare(l[0]) && t[2] === l[2] && PRO[l[2]] && bare(l[2])) out.push([PRO[l[2]], t[1], l[0], ...t.slice(3)]);
    /* ضمير + فعل + ظرف -> ظرف + فعل + ضمير (نتجاهل Sie لاحتمال الاحترام) */
    if (PRO[l[0]] && l[0] !== 'sie' && ADV.has(l[2]) && bare(l[2]) && t[2] === l[2]) out.push([cap(l[2]), t[1], l[0], ...t.slice(3)]);
    return out;
  }
  if (!st.oalts || typeof st.oalts !== 'object' || Array.isArray(st.oalts)) st.oalts = {};
  const altsOf = s => autoAlts(s).concat((st.oalts[s.id] || []).filter(Array.isArray));
  const orderable = s => { const n = tokensOf(s).length; return n >= 3 && n <= 16; };

  /* ---------- واجهة الإعدادات ---------- */
  const opts = h('div', 'fopts'); opts.id = 'fOpts'; opts.hidden = true;
  opts.innerHTML = `
    <div class="field" id="fKindsField"><span>ما الذي يُحذف من الجملة؟ (اختر واحدًا أو أكثر)</span><div class="chips" role="group" id="fKinds"></div></div>
    <label class="field"><span>الوقت لكل عنصر بالثواني (0 = بدون وقت)</span><input id="fSecs" type="number" min="0" max="300" step="1"></label>
    <p class="small" id="fNote"></p>`;
  const startRow = $('#tStart').closest('.row'); startRow.before(opts);

  const run0 = $('#tRun'), runBox = h('div'); runBox.id = 'fRun'; runBox.hidden = true;
  runBox.innerHTML = `
    <div id="fTimer" class="timer"><span id="fTime"></span><span id="fInfo"></span></div>
    <div class="meta"><span id="fPos"></span><div class="bar"><i id="fBar"></i></div></div>
    <div id="fCard" class="fcard"></div>
    <div class="controls"><button id="fNext" type="button" class="btn" hidden>التالي</button><button id="fStop" type="button" class="btn ghost danger">إنهاء الاختبار</button></div>`;
  const endBox = h('div', 'empty'); endBox.id = 'fEnd'; endBox.hidden = true;
  run0.after(runBox, endBox);

  const poolOf = () => S.filter(okS);
  function counts() {
    const pool = poolOf(), c = { art: 0, noun: 0, prep: 0, verb: 0, any: 0, order: 0 };
    pool.forEach(s => {
      const cs = cands(s), has = {}; cs.forEach(x => { has[x.kind] = 1; });
      KINDS.forEach(k => { if (has[k]) c[k]++; });
      if (st.fkinds.some(k => has[k])) c.any++;
      if (orderable(s)) c.order++;
    });
    return c;
  }
  function onConfig() {
    const on = isNew();
    opts.hidden = !on;
    $('#tSrcGroup').closest('.field').hidden = on;
    $('#tSecs').closest('label').hidden = on;
    if (!on) return;
    $('#tSentTypes').hidden = false;
    const c = counts(), fill = st.ttype === 'fill';
    $('#fKindsField').hidden = !fill;
    $('#fSecs').value = st.fsecs;
    const kb = $('#fKinds'); kb.replaceChildren();
    KINDS.forEach(k => {
      const lab = { art: 'الأداة (der / die / das / ein…)', noun: 'كلمة من المفردات (أكتبها)', prep: 'حرف الجر مع الفعل', verb: 'تصريف الفعل (Präteritum / Perfekt)' }[k];
      const b = h('button', 'chip vc', `${lab} · ${c[k]}`); b.type = 'button'; b.dataset.k = k;
      b.setAttribute('aria-pressed', st.fkinds.includes(k)); kb.append(b);
    });
    const n = fill ? c.any : c.order;
    $('#tAvail').textContent = n ? `المتاح حسب الفلاتر: ${n} جملة` : 'لا توجد جمل مناسبة حسب الفلاتر الحالية (جرّب مستوى/درسًا آخر أو نوع حذف آخر).';
    $('#tStart').disabled = !n;
    $('#fNote').textContent = fill
      ? 'تظهر الترجمة العربية للجملة دائمًا. في الكتابة يُقبل ae/oe/ue/ss بدل ä/ö/ü/ß. الخطأ أو انتهاء الوقت ينقل الجملة إلى «لم أحفظها»، والإجابة الصحيحة لا تغيّر حالتها.'
      : 'تظهر الترجمة العربية، ورتّب الكلمات بالضغط عليها. يُقبل ترتيب الجملة الأصلي، وكذلك الترتيب البديل المضمون (ظرف ← فعل ← فاعل، مثل Heute gehe ich ↔ Ich gehe heute). وإن كان ترتيبك صحيحًا ولم يُقبل يمكنك حفظه بزر. الخطأ أو انتهاء الوقت ينقل الجملة إلى «لم أحفظها».';
  }
  $('#fKinds').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const k = b.dataset.k, i = st.fkinds.indexOf(k);
    if (i >= 0) { if (st.fkinds.length === 1) return; st.fkinds.splice(i, 1); } else st.fkinds.push(k);
    A.save(); onConfig();
  });
  $('#fSecs').addEventListener('change', e => { st.fsecs = Math.max(0, Math.min(300, +e.target.value || 0)); A.save(); onConfig(); });

  /* ---------- تشغيل الاختبار ---------- */
  let fr = null, tick = null;
  function stop() { clearInterval(tick); fr = null; runBox.hidden = true; endBox.hidden = true; }
  function start() {
    const pool = poolOf(); let list;
    if (st.ttype === 'fill') {
      list = pool.map(s => { const cs = cands(s).filter(c => st.fkinds.includes(c.kind)); return cs.length ? { s, c: pick(cs) } : null; }).filter(Boolean);
    } else list = pool.filter(orderable).map(s => ({ s }));
    list = A.shuffle(list).slice(0, st.tcount);
    begin(list);
  }
  function begin(list) {
    if (!list.length) return;
    clearInterval(tick);
    fr = { list, i: 0, ok: 0, bad: 0, miss: [], done: false, left: st.fsecs, mode: st.ttype };
    $('#tCfg').hidden = true; $('#tRun').hidden = true; endBox.hidden = true; runBox.hidden = false;
    item();
  }
  function head() {
    $('#fTime').textContent = st.fsecs ? `⏱ ${Math.max(fr.left, 0)} ث` : 'بدون وقت';
    $('#fInfo').textContent = `✓ ${fr.ok} · ✗ ${fr.bad}`;
    $('#fTimer').classList.toggle('low', !!st.fsecs && fr.left <= 5 && !fr.done);
    $('#fPos').textContent = `${fr.i + 1} / ${fr.list.length}`;
    $('#fBar').style.width = `${(fr.i / fr.list.length) * 100}%`;
  }
  function item() {
    clearInterval(tick);
    fr.done = false; fr.left = st.fsecs; $('#fNext').hidden = true;
    head();
    if (fr.mode === 'fill') renderFill(fr.list[fr.i]); else renderOrder(fr.list[fr.i]);
    if (st.fsecs) tick = setInterval(() => { fr.left--; if (fr.left <= 0) { fr.left = 0; head(); timeout(); } else head(); }, 1000);
  }
  function finish(it, ok) {
    clearInterval(tick); fr.done = true;
    it.prev = A.prog[it.s.id];
    if (ok) fr.ok++; else { fr.bad++; fr.miss.push(it); A.prog[it.s.id] = 'hard'; A.save(); }
    head(); $('#fNext').hidden = false; $('#fNext').focus();
  }
  function timeout() { if (!fr || fr.done) return; if (fr.mode === 'fill') answerFill('', true); else checkOrder(true); }
  function next() {
    if (!fr || !fr.done) return;
    fr.i++; if (fr.i >= fr.list.length) return end('done');
    item();
  }
  function end(reason) {
    clearInterval(tick); if (!fr) return;
    runBox.hidden = true; endBox.replaceChildren();
    endBox.append(h('h3', '', reason === 'stop' ? 'أنهيت الاختبار' : 'انتهى الاختبار'),
      h('p', '', `صحيحة: ${fr.ok} · خاطئة أو انتهى الوقت: ${fr.bad}. تقدّمك محفوظ.`));
    if (fr.miss.length) {
      const box = h('div', 'ex'); box.append(h('p', 'verdict no', 'انتقلت لقائمة «لم أحفظها»:'));
      fr.miss.slice(0, 15).forEach(it => { const l = h('p', 'de', it.s.de); l.lang = 'de'; l.dir = 'ltr'; const a = h('p', 'ar', it.s.ar); box.append(l, a); });
      endBox.append(box);
    }
    const row = h('div', 'row'); row.style.justifyContent = 'center';
    const mk = (l, f) => { const b = h('button', 'btn', l); b.type = 'button'; b.addEventListener('click', f); row.append(b); };
    mk('اختبار جديد', () => X.tConfig());
    if (fr.miss.length) { const miss = fr.miss.slice(); mk('أعد المتعثرة فقط', () => begin(A.shuffle(miss))); }
    endBox.append(row); endBox.hidden = false;
  }
  $('#fNext').addEventListener('click', next);
  $('#fStop').addEventListener('click', () => end('stop'));

  /* ---------- املأ الفراغ ---------- */
  let curBlank = null;
  function renderFill(it) {
    const { s, c } = it, card = $('#fCard'); card.replaceChildren();
    card.append(h('span', 'tag', `${tagS(s)} · املأ: ${KLAB[c.kind]}`), h('p', 'sent-ar', s.ar));
    const p = h('p', 'sent-de fsent'); p.lang = 'de'; p.dir = 'ltr';
    let el;
    if (c.typed) {
      el = h('input', 'blank-in'); el.type = 'text'; el.autocomplete = 'off'; el.autocapitalize = 'off'; el.spellcheck = false; el.lang = 'de';
      el.size = Math.max(c.answer.length + 2, 7); el.setAttribute('aria-label', 'اكتب الإجابة');
      el.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (!fr.done) answerFill(el.value, false); else next(); } });
    } else { el = h('span', 'blank-ph', '＿＿＿'); }
    p.append(s.de.slice(0, c.start), el, s.de.slice(c.end)); card.append(p);
    curBlank = el;
    if (c.hint) card.append(h('p', 'small', c.hint));
    const area = h('div', 'factions'); area.id = 'fActions'; card.append(area);
    if (c.typed) {
      const keys = h('div', 'fkeys');
      ['ä', 'ö', 'ü', 'ß'].forEach(ch => { const b = h('button', 'btn ghost', ch); b.type = 'button'; b.addEventListener('click', () => { if (fr.done) return; const a = el.selectionStart ?? el.value.length; el.value = el.value.slice(0, a) + ch + el.value.slice(el.selectionEnd ?? a); el.focus(); el.setSelectionRange(a + 1, a + 1); }); keys.append(b); });
      const ok = h('button', 'btn', 'تحقق'); ok.type = 'button'; ok.addEventListener('click', () => { if (!fr.done) answerFill(el.value, false); });
      area.append(keys, ok); el.focus();
    } else {
      const g = h('div', 'quiz-btns opts');
      c.opts.forEach(o => { const b = h('button', 'art-btn', o); b.type = 'button'; b.dataset.v = o; b.addEventListener('click', () => { if (!fr.done) answerFill(o, false); }); g.append(b); });
      area.append(g);
    }
  }
  function answerFill(val, timedOut) {
    const it = fr.list[fr.i], { s, c } = it;
    const v = c.typed ? norm(val) : val.toLowerCase();
    const ok = !timedOut && v !== '' && c.accept.includes(v);
    const card = $('#fCard');
    const res = h('span', 'blank-res ' + (ok ? 'ok' : 'no'), c.answer);
    if (!ok && val.trim() && !timedOut) { const w = h('s', 'blank-wrong', val.trim()); curBlank.replaceWith(w, ' ', res); } else curBlank.replaceWith(res);
    $$('#fActions button, #fActions input').forEach(b => { b.disabled = true; });
    if (!c.typed) $$('#fActions .art-btn').forEach(b => { if (b.dataset.v.toLowerCase() === c.answer.toLowerCase()) b.classList.add('right'); else if (b.dataset.v === val) b.classList.add('wrong'); });
    const verdict = timedOut ? 'انتهى الوقت: احتُسبت «لم أحفظها»' : ok ? 'صحيح ✓' : 'خطأ — الإجابة الصحيحة: ' + c.answer;
    card.append(h('p', 'verdict ' + (ok ? 'ok' : 'no'), verdict));
    if (ok && norm(c.answer) !== v && c.kind === 'prep') card.append(h('p', 'small', `الجملة الأصلية استعملت «${c.answer}»؛ الفعل يقبل أيضًا حرف الجر الذي اخترته مع اختلاف المعنى.`));
    card.append(notesEl(s), speakBtn(s.de));
    finish(it, ok);
  }

  /* ---------- رتّب الجملة ---------- */
  let ord = null;
  function renderOrder(it) {
    const s = it.s, card = $('#fCard'); card.replaceChildren();
    const toks = tokensOf(s);
    let sh = toks.map((t, i) => ({ t, i })), tries = 0;
    do { sh = A.shuffle(sh.slice()); tries++; } while (tries < 12 && sh.every((x, k) => x.i === k));
    ord = { pool: sh, placed: [], toks, it, done: false };
    card.append(h('span', 'tag', `${tagS(s)} · رتّب الجملة`), h('p', 'sent-ar', s.ar), h('p', 'small', 'اضغط الكلمات بالترتيب الصحيح (اضغط كلمة موضوعة لإعادتها).'));
    const line = h('div', 'ansline'); line.id = 'oLine'; line.dir = 'ltr'; line.lang = 'de';
    const pool = h('div', 'tokpool'); pool.id = 'oPool'; pool.dir = 'ltr'; pool.lang = 'de';
    const acts = h('div', 'factions'); acts.id = 'fActions';
    const chk = h('button', 'btn', 'تحقق'); chk.type = 'button'; chk.id = 'oCheck'; chk.addEventListener('click', () => checkOrder(false));
    const clr = h('button', 'btn ghost', 'امسح'); clr.type = 'button'; clr.id = 'oClear'; clr.addEventListener('click', () => { if (ord.done) return; ord.pool = ord.pool.concat(ord.placed); ord.placed = []; drawOrder(); });
    acts.append(chk, clr); card.append(line, pool, acts);
    drawOrder();
  }
  function drawOrder() {
    const line = $('#oLine'), pool = $('#oPool'); line.replaceChildren(); pool.replaceChildren();
    const mk = (x, from) => { const b = h('button', 'tok', x.t); b.type = 'button'; b.addEventListener('click', () => { if (ord.done) return; const a = ord[from], i = a.indexOf(x); a.splice(i, 1); (from === 'pool' ? ord.placed : ord.pool).push(x); drawOrder(); }); return b; };
    ord.placed.forEach(x => line.append(mk(x, 'placed'))); ord.pool.forEach(x => pool.append(mk(x, 'pool')));
    if (!ord.placed.length) line.append(h('span', 'ph', 'جملتك تظهر هنا'));
    $('#oCheck').disabled = ord.pool.length > 0;
  }
  function checkOrder(timedOut) {
    if (!ord || ord.done || !fr || fr.done) return;
    if (!timedOut && ord.pool.length) return;
    ord.done = true;
    const it = ord.it, s = it.s, card = $('#fCard');
    const low = ord.placed.map(x => x.t.toLowerCase());
    const eq = a => a.length === low.length && a.every((x, k) => String(x).toLowerCase() === low[k]);
    const isOrig = eq(ord.toks), isAlt = !isOrig && altsOf(s).some(eq), good = isOrig || isAlt;
    const line = $('#oLine'); line.replaceChildren();
    if (!ord.placed.length) line.append(h('span', 'ph', 'لم تُرتّب شيئًا'));
    ord.placed.forEach((x, k) => line.append(h('span', 'tok ' + (good || (ord.toks[k] && x.t.toLowerCase() === ord.toks[k].toLowerCase()) ? 'okt' : 'bad'), x.t)));
    $('#oPool').replaceChildren(...ord.pool.map(x => h('span', 'tok dis', x.t)));
    $$('#fActions button').forEach(b => { b.disabled = true; });
    const verdict = timedOut && !good ? 'انتهى الوقت: احتُسبت «لم أحفظها»' : isAlt ? 'صحيح ✓ (ترتيب بديل صحيح)' : good ? 'صحيح ✓' : 'ليس هذا هو الترتيب المعتمد';
    card.append(h('p', 'verdict ' + (good ? 'ok' : 'no'), verdict));
    if (!good || isAlt) {
      const c = h('p', 'sent-de', s.de); c.lang = 'de'; c.dir = 'ltr';
      card.append(h('p', 'small', 'الترتيب الأصلي في بنك الجمل:'), c);
    }
    if (!good && !timedOut && ord.placed.length === ord.toks.length) {
      const box = h('div', 'factions'), msg = h('p', 'small', 'قد يكون ترتيبك صحيحًا أيضًا في الألمانية. احفظه كترتيب بديل فقط إذا كنت متأكدًا (أو اسأل مدرّسك).');
      const bt = h('button', 'btn ghost', 'ترتيبي صحيح أيضًا — احفظه'); bt.type = 'button';
      bt.addEventListener('click', () => {
        const arr = ord.placed.map(x => x.t); (st.oalts[s.id] = st.oalts[s.id] || []).push(arr);
        if (it.prev === undefined) delete A.prog[s.id]; else A.prog[s.id] = it.prev;
        fr.bad--; fr.ok++; fr.miss = fr.miss.filter(m => m !== it); A.save(); head();
        bt.disabled = true; msg.textContent = 'تم الحفظ: سيُقبل هذا الترتيب من الآن، وأُعيدت حالة الجملة كما كانت.';
        $('#fCard .verdict').textContent = 'صحيح ✓ (ترتيب بديل حفظتَه)'; $('#fCard .verdict').className = 'verdict ok';
      });
      box.append(msg, bt); card.append(box);
    }
    card.append(notesEl(s), speakBtn(s.de));
    finish(it, good);
  }

  /* ---------- ربط ---------- */
  document.addEventListener('keydown', e => {
    if (st.view !== 'test' || !fr || /SELECT|INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'Enter' || e.key === ' ') {
      if (fr.done) { e.preventDefault(); next(); }
      else if (fr.mode === 'order' && !$('#oCheck').disabled) { e.preventDefault(); checkOrder(false); }
    }
  });
  window.FILL = { start, stop, onConfig, count: () => (st.ttype === 'fill' ? counts().any : counts().order) };
  if (st.view === 'test') X.tConfig();
})();
