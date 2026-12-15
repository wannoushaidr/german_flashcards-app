/* sent.js - قسما "الجمل" و"الاختبارات". يستعمل نفس الفلاتر والتقدّم (prog) الموجودة في script.js عبر window.APP */
(() => {
  'use strict';
  const A = window.APP, S = window.SENTENCES || [];
  if (!A || !S.length) return;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const h = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const st = A.st;
  const D = { view: 'words', sdir: 'de2ar', ssrc: ['w', 'k'], ttype: 'tr_de', tsrc: 's', tcount: 20, tsecs: 10, voice: 'auto' };
  Object.keys(D).forEach(k => { if (st[k] === undefined) st[k] = D[k]; });
  if (!['words', 'sent', 'test'].includes(st.view)) st.view = 'words';
  if (!['de2ar', 'ar2de'].includes(st.sdir)) st.sdir = 'de2ar';
  if (!Array.isArray(st.ssrc) || !st.ssrc.length) st.ssrc = ['w', 'k'];
  if (!['tr_de', 'tr_ar', 'listen', 'fill', 'order'].includes(st.ttype)) st.ttype = 'tr_de';
  if (!['s', 'w', 'sw'].includes(st.tsrc)) st.tsrc = 's';
  if (!['auto', 'local', 'online'].includes(st.voice)) st.voice = 'auto';
  st.tcount = Math.max(1, Math.min(500, +st.tcount || 20)); st.tsecs = Math.max(3, Math.min(180, +st.tsecs || 10));
  const stat = id => A.prog[id] || 'new';
  const newType = () => st.ttype === 'fill' || st.ttype === 'order'; /* املأ الفراغ / رتّب الجملة (في fill.js) */
  const toggleIn = (a, v) => { const i = a.indexOf(v); if (i >= 0) a.splice(i, 1); else a.push(v); };
  const okS = s => st.levels.includes(s.level) && (!st.lessons.length || st.lessons.includes(s.level + '|' + s.lesson))
    && st.statuses.includes(stat(s.id)) && st.ssrc.includes(s.src);
  const tagS = s => `${s.level} · درس ${s.lesson}` + (s.src === 'k' ? ' · عبارة تواصل' : '');

  /* ---------- الصوت ---------- */
  const canSpeak = 'speechSynthesis' in window;
  function speak(text) {
    if (!canSpeak) return;
    const u = new SpeechSynthesisUtterance(text); u.lang = 'de-DE'; u.rate = 0.9;
    const de = speechSynthesis.getVoices().filter(x => /^de/i.test(x.lang));
    const loc = de.find(x => x.localService), net = de.find(x => !x.localService);
    const v = st.voice === 'local' ? (loc || de[0]) : st.voice === 'online' ? (net || de[0])
      : (navigator.onLine ? (net || loc || de[0]) : (loc || de[0])); /* تلقائي: إنترنت إن وُجد، وإلا المحلي */
    if (v) u.voice = v;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  }
  function speakBtn(text, big) {
    const b = h('button', 'audio-btn' + (big ? ' big' : ''), '🔊 اسمع'); b.type = 'button'; b.hidden = !canSpeak;
    b.addEventListener('click', e => { e.stopPropagation(); speak(text); });
    return b;
  }
  /* ---------- تلوين الأسماء حسب جنسها (أزرق der، أحمر die، أخضر das، أصفر جمع) ---------- */
  /* الأدوات تتغير في الجملة (den / dem / des ...) فنلوّن الاسم نفسه بحسب جنسه الأصلي. */
  let NIDX = null;
  function nounIndex() {
    if (NIDX) return NIDX;
    NIDX = new Map();
    const STOP = new Set(['falls']);   // كلمات وظيفية تتطابق مع صيغة اسم
    const put = (form, cat, w) => { const k = form.toLowerCase(); if (k && !STOP.has(k) && !NIDX.has(k)) NIDX.set(k, { cat, w }); };
    const clean = x => String(x || '').replace(/\(.*?\)/g, '').trim();
    const nouns = A.W.filter(w => w.kind !== 'v' && w.de);
    // المفرد أولًا (وله الأولوية) ثم الجمع
    nouns.forEach(w => {
      const alts = clean(w.de).split(/\s*\/\s*/).map(x => x.trim()).filter(x => x && !/\s/.test(x));
      const first = (alts[0] || '').toLowerCase();
      alts.forEach((l, k) => {
        let cat = w.cat;
        if (k > 0) {
          // الصيغ البديلة تُقبل فقط إذا كانت مركّبًا منتهيًا بالكلمة الأولى (أو العكس) أو صيغتها المؤنثة -in
          const lo = l.toLowerCase();
          if (lo === first + 'in') cat = 'f';
          else if (!lo.endsWith(first) && !first.endsWith(lo)) return;
        }
        if (w.cat === 'p') { put(l, 'p', w); return; }
        put(l, cat, w);
        ['s', 'es', 'n', 'en', 'ns'].forEach(x => put(l + x, cat, w));              // مضاف / مفعول / N-Deklination
        if (l.endsWith('e') && w.arts && w.arts.length > 1) ['r', 'm'].forEach(x => put(l + x, cat, w));   // اسم صفة (der/die Jugendliche ← Jugendlicher)
      });
    });
    nouns.forEach(w => {
      if (w.cat === 'p' || !w.plural || w.plural === '-') return;
      clean(w.plural).replace(/^(die|der|das)\s+/i, '').split(/\s*[\/;,]\s*/).forEach(f => {
        f = f.replace(/^(die|der|das)\s+/i, '').trim();
        if (!f || f === '-' || f.length < 3 || /\s/.test(f)) return;
        put(f, 'p', w);
        if (!/[ns]$/i.test(f)) put(f + 'n', 'p', w);                                   // جمع مجرور: den Kindern
      });
    });
    return NIDX;
  }
  const WORD_RE = /[A-Za-zÄÖÜäöüß]+/g;
  function appendColored(parent, text, color) {
    if (!color || !text) { if (text) parent.append(text); return; }
    const idx = nounIndex();
    let last = 0, m;
    WORD_RE.lastIndex = 0;
    while ((m = WORD_RE.exec(text))) {
      const tok = m[0], c0 = tok[0];
      if (c0 === c0.toLowerCase() || text[m.index + tok.length] === '-' || (m.index > 0 && text[m.index - 1] === '-')) continue;   // الأسماء تبدأ بحرف كبير
      const hit = idx.get(tok.toLowerCase());
      if (!hit) continue;
      parent.append(text.slice(last, m.index));
      const sp = h('span', 'nn nn-' + hit.cat, tok);
      sp.title = (hit.cat === 'p' ? 'جمع: ' : '') + (hit.w.arts ? hit.w.arts[0] + ' ' : '') + hit.w.de;
      parent.append(sp);
      last = m.index + tok.length;
    }
    if (last < text.length) parent.append(text.slice(last));
  }
  function hlEl(text, hl, cls, color) {
    const p = h('p', cls); p.lang = 'de'; p.dir = 'ltr';
    const pos = []; let from = 0;
    (hl || []).forEach(x => { const i = text.indexOf(x, from); if (i >= 0) { pos.push([i, x.length]); from = i + x.length; } });
    let last = 0;
    pos.sort((a, b) => a[0] - b[0]).forEach(([i, n]) => {
      if (i < last) return;
      appendColored(p, text.slice(last, i), color);
      const mk = h('mark', 'hl'); appendColored(mk, text.slice(i, i + n), color); p.append(mk);
      last = i + n;
    });
    appendColored(p, text.slice(last), color); return p;
  }
  function notesEl(s) {
    const box = h('div', 'snotes');
    (s.notes || []).forEach(([k, t]) => { if (t) box.append(h('p', k === 'p' ? 'vnote' : 'snote ' + (k === 'r' ? 'rule' : k === 't' ? 'tpl' : ''), t)); });
    if ((s.hl || []).length) box.append(h('p', 'snote rule', 'الجزء الملوّن في الجملة هو تطبيق قاعدة الدرس.'));
    return box;
  }

  /* ---------- بناء الواجهة ---------- */
  const wordStage = $('main.stage'); wordStage.id = 'wordStage';
  const sentStage = h('main', 'stage'); sentStage.id = 'sentStage'; sentStage.hidden = true;
  sentStage.innerHTML = `
    <div class="sbar">
      <div class="seg row2" role="group" id="sDirGroup">
        <button type="button" data-sdir="de2ar">ألماني ← عربي</button>
        <button type="button" data-sdir="ar2de">عربي ← ألماني</button>
      </div>
      <div class="chips" role="group" id="sSrcGroup">
        <button type="button" class="chip vc" data-src="w">جمل المفردات</button>
        <button type="button" class="chip vc" data-src="k">عبارات التواصل</button>
      </div>
      <label class="vsel">🔊 الصوت: <select class="voiceSel"><option value="auto">تلقائي (إنترنت إن وُجد، وإلا محلي)</option><option value="online">صوت الإنترنت</option><option value="local">الصوت المحلي</option></select></label>
    </div>
    <div class="meta"><span id="sPos"></span><div class="bar"><i id="sBar"></i></div></div>
    <div class="card-wrap">
      <div id="sCard" class="card" role="button" tabindex="0"><div class="face front" id="sFront"></div><div class="face back" id="sBack"></div></div>
      <div id="sEmpty" class="empty" hidden></div>
    </div>
    <div class="controls">
      <div class="mark-btns"><button id="sHard" type="button" class="mark hard">لم أحفظها <kbd>1</kbd></button><button id="sKnown" type="button" class="mark known">عرفتها <kbd>2</kbd></button></div>
      <div class="nav"><button id="sPrev" type="button" class="btn ghost">السابق</button><button id="sFlip" type="button" class="btn">اقلب البطاقة</button><button id="sNext" type="button" class="btn ghost">التالي</button></div>
    </div>`;
  const testStage = h('main', 'stage'); testStage.id = 'testStage'; testStage.hidden = true;
  testStage.innerHTML = `
    <div id="tCfg" class="tcfg">
      <h3>الاختبارات</h3>
      <div class="field"><span>نوع الاختبار</span><div class="seg" role="group" id="tTypeGroup">
        <button type="button" data-ttype="tr_de">ترجمة: ألماني ← عربي</button>
        <button type="button" data-ttype="tr_ar">ترجمة: عربي ← ألماني</button>
        <button type="button" data-ttype="listen">استماع: أسمع الجملة بدون نص ثم أقلب</button>
        <button type="button" data-ttype="fill">املأ الفراغ: أداة / كلمة / حرف جر / فعل</button>
        <button type="button" data-ttype="order">رتّب الجملة: رتّب الكلمات المبعثرة</button></div></div>
      <div class="field"><span>المصدر</span><div class="seg row3" role="group" id="tSrcGroup">
        <button type="button" data-tsrc="s">جمل</button><button type="button" data-tsrc="w">كلمات</button><button type="button" data-tsrc="sw">جمل وكلمات</button></div></div>
      <div class="field" id="tSentTypes"><span>أنواع الجمل</span><div class="chips" role="group" id="tSrcChips">
        <button type="button" class="chip vc" data-src="w">جمل المفردات</button>
        <button type="button" class="chip vc" data-src="k">عبارات التواصل</button></div></div>
      <div class="row2f">
        <label class="field"><span>عدد العناصر</span><input id="tCount" type="number" min="1" max="500" step="1"></label>
        <label class="field"><span>الوقت لكل عنصر (ثانية)</span><input id="tSecs" type="number" min="3" max="180" step="1"></label>
      </div>
      <label class="vsel">🔊 الصوت: <select class="voiceSel"><option value="auto">تلقائي (إنترنت إن وُجد، وإلا محلي)</option><option value="online">صوت الإنترنت</option><option value="local">الصوت المحلي</option></select></label>
      <p id="tAvail" class="small"></p>
      <div class="row"><button id="tStart" type="button" class="btn">ابدأ الاختبار</button></div>
      <p class="small">الفلاتر (المستوى والدروس والحالة) من القائمة تنطبق على الاختبار.</p>
    </div>
    <div id="tRun" hidden>
      <div id="tTimer" class="timer"><span id="tTime"></span><span id="tInfo"></span></div>
      <div class="meta"><span id="tPos"></span><div class="bar"><i id="tBar"></i></div></div>
      <div class="card-wrap"><div id="tCard" class="card"><div class="face front" id="tFront"></div><div class="face back" id="tBack"></div></div></div>
      <div class="controls">
        <button id="tFlip" type="button" class="btn">اقلب الآن (يوقف الوقت)</button>
        <div id="tMark" class="mark-btns" hidden><button id="tNo" type="button" class="mark hard">ما عرفتها <kbd>1</kbd></button><button id="tYes" type="button" class="mark known">عرفتها <kbd>2</kbd></button></div>
        <button id="tNext" type="button" class="btn" hidden>التالي</button>
        <button id="tStop" type="button" class="btn ghost danger">إنهاء الاختبار</button>
      </div>
    </div>
    <div id="tEnd" class="empty" hidden></div>`;
  $('.layout').append(sentStage, testStage);

  $$('.voiceSel').forEach(el => {
    el.value = st.voice;
    el.addEventListener('change', e => { st.voice = e.target.value; $$('.voiceSel').forEach(x => { x.value = st.voice; }); A.save(); });
  });

  /* ---------- قسم الجمل ---------- */
  let sq = [], si = 0, sflip = false;
  function sBuild() {
    sq = S.filter(okS); if (st.shuffle) sq = A.shuffle(sq);
    si = 0; sflip = false; sRender();
  }
  function sEmpty(title, text, btns) {
    const e = $('#sEmpty'); e.replaceChildren(h('h3', '', title), h('p', '', text));
    if (btns) { const r = h('div', 'row'); r.style.justifyContent = 'center'; btns.forEach(([l, f]) => { const b = h('button', 'btn', l); b.type = 'button'; b.addEventListener('click', f); r.append(b); }); e.append(r); }
    e.hidden = false; $('#sCard').hidden = true;
  }
  function sRender() {
    $$('#sDirGroup button').forEach(b => b.setAttribute('aria-pressed', b.dataset.sdir === st.sdir));
    $$('#sSrcGroup button').forEach(b => b.setAttribute('aria-pressed', st.ssrc.includes(b.dataset.src)));
    $('#sPos').textContent = sq.length ? `${Math.min(si + 1, sq.length)} / ${sq.length}` : '';
    $('#sBar').style.width = sq.length ? `${(Math.min(si, sq.length) / sq.length) * 100}%` : '0';
    if (!sq.length) return sEmpty('لا توجد جمل', 'غيّر الفلاتر من الإعدادات.');
    if (si >= sq.length) return sEmpty('انتهت الجولة', `${sq.length} جملة`, [['جولة جديدة', sBuild]]);
    $('#sEmpty').hidden = true; $('#sCard').hidden = false;
    const s = sq[si], f = $('#sFront'), b = $('#sBack');
    f.className = 'face front'; b.className = 'face back'; f.replaceChildren(); b.replaceChildren();
    f.append(h('span', 'tag', tagS(s)));
    if (stat(s.id) === 'hard') f.append(h('span', 'badge', 'صعبة'));
    if (stat(s.id) === 'known') f.append(h('span', 'badge k', 'عرفتها'));
    if (st.sdir === 'de2ar') { f.append(hlEl(s.de, [], 'sent-de'), speakBtn(s.de)); }
    else { f.append(h('p', 'sent-ar', s.ar)); }
    f.append(h('p', 'prompt', 'اضغط لرؤية الترجمة والملاحظات'));
    b.append(h('span', 'tag', tagS(s)), hlEl(s.de, s.hl, 'sent-de', true), notesEl(s), h('p', 'sent-ar', s.ar), speakBtn(s.de));
    $('#sCard').classList.toggle('flipped', sflip);
  }
  const sFlip = () => { if (!sq[si]) return; sflip = !sflip; sRender(); };
  const sGo = d => { si = Math.max(0, si + d); sflip = false; sRender(); };
  const sMark = m => { const s = sq[si]; if (!s) return; A.prog[s.id] = m; A.save(); sGo(1); };
  $('#sCard').addEventListener('click', sFlip); $('#sFlip').addEventListener('click', sFlip);
  $('#sNext').addEventListener('click', () => sGo(1)); $('#sPrev').addEventListener('click', () => sGo(-1));
  $('#sHard').addEventListener('click', () => sMark('hard')); $('#sKnown').addEventListener('click', () => sMark('known'));
  $('#sDirGroup').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.sdir = b.dataset.sdir; A.save(); sRender(); });
  function toggleSrc(e) {
    const b = e.target.closest('button'); if (!b) return;
    if (st.ssrc.includes(b.dataset.src) && st.ssrc.length === 1) return;
    toggleIn(st.ssrc, b.dataset.src); A.save(); A.rebuild();
  }
  $('#sSrcGroup').addEventListener('click', toggleSrc); $('#tSrcChips').addEventListener('click', toggleSrc);

  /* ---------- قسم الاختبارات ---------- */
  let run = null, tick = null;
  const items = () => {
    const a = [];
    if (st.tsrc !== 'w') S.filter(okS).forEach(s => a.push({ kind: 's', id: s.id, de: s.de, ar: s.ar, s }));
    if (st.tsrc !== 's') A.W.filter(A.match).forEach(w => a.push({ kind: 'w', id: w.id, de: A.deLabel(w), ar: w.ar, w, say: (w.arts ? w.arts[0] + ' ' : '') + w.de }));
    return a;
  };
  function tConfig() {
    clearInterval(tick); run = null; if (window.FILL) FILL.stop();
    $('#tCfg').hidden = false; $('#tRun').hidden = true; $('#tEnd').hidden = true;
    $$('#tTypeGroup button').forEach(b => b.setAttribute('aria-pressed', b.dataset.ttype === st.ttype));
    $$('#tSrcGroup button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tsrc === st.tsrc));
    $$('#tSrcChips button').forEach(b => b.setAttribute('aria-pressed', st.ssrc.includes(b.dataset.src)));
    $('#tSentTypes').hidden = st.tsrc === 'w' && !newType();
    $('#tCount').value = st.tcount; $('#tSecs').value = st.tsecs;
    const n = items().length;
    $('#tAvail').textContent = n ? `المتاح حسب الفلاتر: ${n} عنصر` + (st.ttype === 'listen' && !canSpeak ? ' · الاستماع غير مدعوم في هذا المتصفح' : '') : 'لا توجد عناصر حسب الفلاتر الحالية.';
    $('#tStart').disabled = !n;
    if (window.FILL) FILL.onConfig();
  }
  $('#tTypeGroup').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.ttype = b.dataset.ttype; A.save(); tConfig(); });
  $('#tSrcGroup').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.tsrc = b.dataset.tsrc; A.save(); A.rebuild(); });
  $('#tCount').addEventListener('change', e => { st.tcount = Math.max(1, Math.min(500, +e.target.value || 20)); A.save(); tConfig(); });
  $('#tSecs').addEventListener('change', e => { st.tsecs = Math.max(3, Math.min(180, +e.target.value || 10)); A.save(); tConfig(); });
  $('#tStart').addEventListener('click', () => { if (newType() && window.FILL) FILL.start(); else startRun(A.shuffle(items()).slice(0, st.tcount)); });

  function startRun(list) {
    if (!list.length) return;
    run = { list, i: 0, ok: 0, bad: 0, miss: [], left: st.tsecs, flipped: false, over: false };
    $('#tCfg').hidden = true; $('#tEnd').hidden = true; $('#tRun').hidden = false;
    startItem();
  }
  function frontOf(it) {
    const f = $('#tFront'); f.className = 'face front'; f.replaceChildren();
    f.append(h('span', 'tag', it.kind === 's' ? tagS(it.s) : 'كلمة'));
    if (st.ttype === 'listen') {
      f.append(speakBtn(it.say || it.de, true), h('p', 'prompt', 'استمع، وحاول أن تفهم المعنى، ثم اقلب للتحقق'));
    } else if (st.ttype === 'tr_de') {
      const p = hlEl(it.de, [], it.kind === 's' ? 'sent-de' : 'meaning'); p.style.fontFamily = 'var(--serif)'; f.append(p, speakBtn(it.say || it.de), h('p', 'prompt', 'ما معناها بالعربي؟'));
    } else {
      f.append(h('p', it.kind === 's' ? 'sent-ar' : 'meaning', it.ar), h('p', 'prompt', 'كيف تقولها بالألمانية؟'));
    }
  }
  function backOf(it, timeout) {
    const b = $('#tBack'); b.className = 'face back'; b.replaceChildren();
    b.append(h('span', 'tag', it.kind === 's' ? tagS(it.s) : 'كلمة'));
    if (timeout) b.append(h('p', 'verdict no', 'انتهى الوقت: احتُسبت «لم أحفظها»'));
    b.append(hlEl(it.de, it.kind === 's' ? it.s.hl : [], it.kind === 's' ? 'sent-de' : 'meaning', it.kind === 's'));
    if (it.kind === 's') b.append(notesEl(it.s), h('p', 'sent-ar', it.ar));
    else {
      b.append(h('p', 'tr', it.ar));
      if (it.w && it.w.ex) { const ex = h('div', 'ex'), d = h('p', 'de', it.w.ex); d.lang = 'de'; ex.append(d, h('p', 'ar', it.w.exAr)); b.append(ex); }
    }
    b.append(speakBtn(it.say || it.de));
  }
  function renderTimer() {
    $('#tTime').textContent = `⏱ ${Math.max(run.left, 0)} ث`;
    $('#tInfo').textContent = `✓ ${run.ok} · ✗ ${run.bad}`;
    $('#tTimer').classList.toggle('low', run.left <= 3 && !run.flipped);
    $('#tPos').textContent = `${run.i + 1} / ${run.list.length}`;
    $('#tBar').style.width = `${(run.i / run.list.length) * 100}%`;
  }
  function startItem() {
    clearInterval(tick);
    const it = run.list[run.i];
    run.left = st.tsecs; run.flipped = false;
    frontOf(it); backOf(it, false);
    $('#tCard').classList.remove('flipped');
    $('#tFlip').hidden = false; $('#tMark').hidden = true; $('#tNext').hidden = true;
    renderTimer();
    tick = setInterval(() => { run.left--; if (run.left <= 0) onTimeout(); else renderTimer(); }, 1000);
    if (st.ttype === 'listen') speak(it.say || it.de);
  }
  function showBack(timeout) {
    clearInterval(tick); run.flipped = true;
    backOf(run.list[run.i], timeout);
    $('#tCard').classList.add('flipped');
    $('#tFlip').hidden = true; renderTimer();
  }
  function flipNow() { if (!run || run.over || run.flipped) return; showBack(false); $('#tMark').hidden = false; }
  function onTimeout() {
    if (!run || run.flipped) return;
    const it = run.list[run.i];
    run.left = 0; showBack(true);
    A.prog[it.id] = 'hard'; A.save(); run.bad++; run.miss.push(it); renderTimer();
    $('#tNext').hidden = false;
  }
  function markNow(ok) {
    if (!run || run.over || !run.flipped || $('#tMark').hidden) return;
    const it = run.list[run.i];
    A.prog[it.id] = ok ? 'known' : 'hard'; A.save();
    if (ok) run.ok++; else { run.bad++; run.miss.push(it); }
    nextItem();
  }
  function nextItem() {
    run.i++;
    if (run.i >= run.list.length) return endRun('done');
    startItem();
  }
  function endRun(reason) {
    clearInterval(tick); if (!run) return;
    run.over = true;
    $('#tRun').hidden = true;
    const e = $('#tEnd'); e.replaceChildren();
    e.append(h('h3', '', reason === 'stop' ? 'أنهيت الاختبار' : 'انتهى الاختبار'),
      h('p', '', `عرفتها: ${run.ok} · لم أحفظها: ${run.bad}. تقدّمك محفوظ.`));
    if (run.miss.length) {
      const box = h('div', 'ex'); box.append(h('p', 'verdict no', 'انتقلت لقائمة «لم أحفظها»:'));
      run.miss.slice(0, 15).forEach(it => { const l = h('p', 'de', `${it.de}  =  ${it.ar}`); l.dir = 'auto'; box.append(l); });
      e.append(box);
    }
    const row = h('div', 'row'); row.style.justifyContent = 'center';
    const mk = (l, f) => { const b = h('button', 'btn', l); b.type = 'button'; b.addEventListener('click', f); row.append(b); };
    mk('اختبار جديد', tConfig);
    if (run.miss.length) { const miss = run.miss.slice(); mk('أعد المتعثرة فقط', () => startRun(A.shuffle(miss))); }
    e.append(row); e.hidden = false;
  }
  $('#tFlip').addEventListener('click', flipNow);
  $('#tCard').addEventListener('click', flipNow);
  $('#tYes').addEventListener('click', () => markNow(true)); $('#tNo').addEventListener('click', () => markNow(false));
  $('#tNext').addEventListener('click', () => { if (run && run.flipped) nextItem(); });
  $('#tStop').addEventListener('click', () => endRun('stop'));

  /* ---------- التبديل بين الأقسام ---------- */
  const SECS = ['dirSection', 'modeSection', 'kindSection', 'catSection', 'verbSection'];
  function applyView() {
    const v = st.view;
    wordStage.hidden = v !== 'words'; sentStage.hidden = v !== 'sent'; testStage.hidden = v !== 'test';
    $$('#viewTabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === v));
    if (v === 'sent') SECS.forEach(id => { $('#' + id).hidden = true; });
    else if (v === 'test') {
      const w = st.tsrc !== 's' && !newType();
      ['dirSection', 'modeSection'].forEach(id => { $('#' + id).hidden = true; });
      $('#kindSection').hidden = !w;
      if (!w) { $('#catSection').hidden = true; $('#verbSection').hidden = true; }
    } else { ['dirSection', 'modeSection', 'kindSection'].forEach(id => { $('#' + id).hidden = false; }); }
  }
  $('#viewTabs').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    st.view = b.dataset.view; if (run) { clearInterval(tick); run = null; }
    if (canSpeak) speechSynthesis.cancel();
    A.save(); A.rebuild();
  });
  A.onBuild = () => {
    applyView();
    if (st.view !== 'test' && window.FILL) FILL.stop();
    if (st.view === 'sent') sBuild(); else if (st.view === 'test') tConfig(); else { clearInterval(tick); run = null; }
  };
  document.addEventListener('keydown', e => {
    if (/SELECT|INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (st.view === 'sent') {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); sFlip(); }
      else if (e.key === '1') sMark('hard'); else if (e.key === '2') sMark('known');
      else if (e.key === 'ArrowLeft') sGo(1); else if (e.key === 'ArrowRight') sGo(-1);
    } else if (st.view === 'test' && run && !run.over) {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!run.flipped) flipNow(); else if (!$('#tNext').hidden) nextItem(); }
      else if (e.key === '1') markNow(false); else if (e.key === '2') markNow(true);
    }
  });
  window.SENTAPI = { S, h, $, $$, speak, speakBtn, okS, tagS, notesEl, st, A, tConfig, nounIndex };
  A.rebuild();
})();
