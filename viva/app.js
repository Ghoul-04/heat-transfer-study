(function () {
'use strict';
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
var view = 'learn';

/* keep "15 cm" or "0.20 m" in left-to-right order inside Arabic text */
function fix(s) { return s.split(/(<bdi.*?<\/bdi>|<[^>]+>)/).map(function (p, i) { return i % 2 ? p : p.replace(/[×≈]?\d[\d.,]*(?:\s?[A-Za-z°%][\w\/·²°%]*)?/g, '<bdi>$&</bdi>'); }).join(''); }
VIVA.figs.forEach(function (f) { f.t = fix(f.title); (f.qs || []).forEach(function (q) { q[0] = fix(q[0]); q[1] = fix(q[1]); }); (f.spots || []).forEach(function (q) { q[3] = fix(q[3]); }); });
VIVA.qa.forEach(function (q) { for (var i = 1; i < q.length; i++) q[i] = fix(q[i]); });

/* ---------- colour map (inferno) ---------- */
var ST = [[0,0,4],[40,11,83],[101,21,110],[159,42,99],[212,72,66],[245,125,21],[250,193,39],[252,255,164]];
function col(t) { t = Math.max(0, Math.min(1, t)) * 7; var i = Math.min(6, Math.floor(t)), f = t - i; return ST[i].map(function (a, j) { return Math.round(a + (ST[i + 1][j] - a) * f); }); }

/* ---------- reactor model ---------- */
var K = 0.0574, CA0 = 0.1, TH = 3, TAU = 113.178, L = 5.4;
function Xb(t) { var e = Math.exp(-CA0 * (TH - 1) * K * t); return TH * (1 - e) / (TH - e); }
function rate(X) { return 1000 * K * CA0 * CA0 * (1 - X) * (TH - X); }
var TX = [0, .308, .501, .632, .725, .7919]; // CFD, report Table 3
function Xcfd(z) { // interpolate the CFD/PFR ratio so the curve stays smooth
  if (z <= 0) return 0; var p = Math.min(4, Math.floor(z * 5)), f = z * 5 - p;
  var r = function (i) { return i ? TX[i] / Xb(TAU * i / 5) : 1; };
  return Xb(TAU * z) * (r(p) + (r(p + 1) - r(p)) * f);
}
/* ---------- stage: one live reactor shared by the story and the bench ---------- */
var tags = {}; // text for the inlet, outlet and middle labels
var R = window.Reactor ? Reactor($('#gl'), function (project, s, T, playing) {
  [['#tIn', [-2.7, 0, 0], 'i', -1], ['#tOut', [2.7, 0, 0], 'o', -1], ['#tMid', [0, 0, 0], 'm', 1]].forEach(function (a) {
    var e = $(a[0]), t = a[2] === 'm' && playing ? '<bdi>t = <b>' + Math.max(0, Math.round(T)) + ' s</b></bdi>' : tags[a[2]];
    if (!t) { e.style.opacity = 0; return; }
    if (e._t !== t) { e.innerHTML = t; e._t = t; }
    var up = [a[1][0], a[3] < 0 ? s.R : -s.R, a[3] < 0 ? 0 : s.R * .7], p = project(up), w = e.offsetWidth / 2 + 8, W = $('#stage').clientWidth;
    e.style.opacity = 1; e.style.transform = 'translate(' + (Math.max(w, Math.min(W - w, p[0])) - e.offsetWidth / 2) + 'px,' + (p[1] + (a[3] < 0 ? -e.offsetHeight - 8 : 10)) + 'px)';
  });
  if (view === 'try' && playing) probe();
  if (view === 'try' && !playing && wasPlaying) { $('#play').textContent = 'شغّل المفاعل من البداية'; probe(); }
  wasPlaying = playing;
}) : null, wasPlaying = false;
if (!R) { $('#gl').hidden = true; $('#fallback').hidden = false; $('#play').hidden = true; $('.sub').textContent = 'متصفحك ما يشغّل المجسم الحي، فهاي صورته من التقرير. الأزرار بعدها تشرحلك السبب.'; }

var BASE = { yaw: 40, pitch: 24, R: .5, lam: 0, mesh: 0, disc: 1, open: 1, zoom: 1, probe: 0 };
function pose(o) { var r = {}, k; for (k in BASE) r[k] = k in o ? o[k] : BASE[k]; R.set(r); }
var IN = 'المدخل', OUT = 'المخرج';
var STEPS = [
  [{ yaw: 46 }, { i: IN, o: OUT }],
  [{ disc: 0, yaw: 34, pitch: 28 }, { i: 'خلات الأثيل + NaOH' }, 1],
  [{ R: .1, yaw: 16, pitch: 16 }, { m: '<b>5.40 m</b>', i: 'القطر <b>0.20 m</b>' }],
  [{ mesh: 1, yaw: 52, pitch: 26, zoom: 1.45 }, {}],
  [{ yaw: 36 }, { i: '<b>1.72</b>', o: '<b>0.26</b>' }],
  [{ lam: 1, yaw: 30, pitch: 34 }, { i: 'الوسط سريع', o: 'التحول <b>0.72</b>' }]
];
var stepNow = -1;
function story() {
  if (view !== 'learn' || !R) return;
  var wide = innerWidth >= 900, st = $('#stage').getBoundingClientRect(), line = wide ? innerHeight * .55 : st.bottom + (innerHeight - st.bottom) * .55, n = 0;
  $$('.step').forEach(function (e, i) { if (e.getBoundingClientRect().top < line) n = i; });
  if (n === stepNow) return; stepNow = n;
  var s = STEPS[n]; tags = s[1]; R.sway(true); pose(s[0]); if (s[2]) R.play(true); else R.steady();
}
addEventListener('scroll', story, { passive: true }); addEventListener('resize', story);

/* ---------- bench: switches that explain the drawing ---------- */
var on = { open: 1, disc: 1, big: 1, tilt: 1, mesh: 0, lam: 0 };
var WHY = {
  open: ['هسه الجدار مو شفاف. شفت؟ التفاعل كله انخفى. لهذا رسمناه شفاف.', 'الجدار العلوي شفاف حتى نشوف السائل بالداخل. الأنبوب الحقيقي كامل مو مقصوص.'],
  disc: ['بدون المقاطع تشوف التغير على الطول بس، وما تعرف شنو يصير من المركز للجدار.', 'المقاطع عمودية على الجريان عند <bdi>25%</bdi> و<bdi>50%</bdi> و<bdi>75%</bdi> من الطول، حتى تبيّن التغير من المركز للجدار.'],
  big: ['هذا المقياس الحقيقي: الطول <bdi>27</bdi> مرة بگد القطر. رفيع، والتفاصيل ما تبيّن.', 'القطر مكبّر <bdi>×5</bdi> هنا، وبأغلب رسومات التقرير <bdi>×2.5</bdi>. بس للرسم، وما يغيّر أي رقم.'],
  tilt: ['من الجانب: المفاعل أفقي تماماً. الميلان كان زاوية كاميرا بس.', 'نميّل الكاميرا حتى تشوف الداخل والمقاطع سوية.'],
  mesh: ['بدون الشبكة تشوف النتيجة النهائية ناعمة.', 'كل مربع خلية تنحسب وحدها. هذا رسم مبسّط، والعدد الحقيقي <bdi>126,000</bdi>.'],
  lam: ['Turbulent: الدوامات تخلط، فاللون موحّد على المقطع. هذا سلوك الـ PFR.', 'Laminar: الوسط سريع وبعده فاتح، ويم الجدار أسود لأنه خلّص تفاعله.']
};
function bench() {
  R.sway(false); tags = { i: IN, o: OUT };
  pose({ yaw: on.tilt ? 40 : 0, pitch: on.tilt ? 26 : 7, R: on.big ? .5 : .1, lam: on.lam, mesh: on.mesh, disc: on.disc, open: on.open, probe: 1 }); probe();
}
$$('#toggles button').forEach(function (b) { b.onclick = function () { var k = b.dataset.g; on[k] = on[k] ? 0 : 1; b.setAttribute('aria-pressed', !!on[k]); $('#why').innerHTML = WHY[k][on[k]]; if (R) bench(); else { $('#fallback').src = 'img/' + (on.lam ? 'laminar' : 'rate') + '.webp'; probe(); } }; });
$('#why').innerHTML = 'ابدأ بـ <b>الجدار شفاف</b>: طفّيه وشوف شنو يصير.';
$('#play').onclick = function () { if (!R) return; if (R.playing()) { R.steady(); return; } R.play(false); this.textContent = 'وقّف'; };

/* ---------- probe ---------- */
function at(z, r) { // local X and whether the feed has arrived
  var T = R && R.playing() ? R.time() : 1e9;
  if (!on.lam) return { X: Xcfd(z), on: T >= TAU * z };
  var u = 2 * (1 - r * r), t = u > 1e-4 ? TAU * z / u : 1e6;
  return { X: z === 0 ? 0 : Xb(t), on: T >= t };
}
function probe() {
  var z = $('#xs').value / 100, r = $('#rs').value / 100, a = at(z, r), s;
  if (R && (R.goal.px !== z * 5.4 - 2.7 || R.goal.pr !== r * .97)) R.set({ px: z * 5.4 - 2.7, pr: r * .97 });
  $('#xo').textContent = (z * L).toFixed(2) + ' m';
  $('#ro').innerHTML = r < .03 ? 'المركز' : r > .97 ? 'الجدار' : '<bdi>r/R = ' + r.toFixed(2) + '</bdi>';
  $('#rX').textContent = a.on ? a.X.toFixed(3) : '0'; $('#rC').textContent = a.on ? (CA0 * (1 - a.X)).toFixed(3) : '0'; $('#rR').textContent = a.on ? rate(a.X).toFixed(2) : '0';
  if (!a.on) s = 'هنا بعده ماي. المواد ما وصلت لهاي النقطة.';
  else if (z < .03) s = 'المدخل: المواد بأعلى تركيز، فالسرعة أعلى شي.';
  else if (on.lam && r > .8) s = 'يم الجدار: السائل بطيء، تفاعل هواية، وبقت مواد قليلة.';
  else if (on.lam && r < .35) s = 'المركز: السائل سريع، ما أخذ وقته، وبعده بيه مواد هواية.';
  else if (on.lam) s = 'حرّك المؤشر الثاني: القيم تتغير بقوة بين المركز والجدار.';
  else if (z > .95) s = 'المخرج: أغلب المواد خلصت، فالسرعة حوالي <bdi>15%</bdi> من المدخل.';
  else s = 'هذا معدل المقطع كله. بالـ turbulent الفرق بين المركز والجدار قليل، فجرّب تشغّل Laminar وقارن.';
  if ($('#tubeSay')._s !== s) { $('#tubeSay').innerHTML = s; $('#tubeSay')._s = s; }
}
$('#xs').oninput = $('#rs').oninput = probe;

/* ---------- equations: touch a symbol ---------- */
var SYM = {
  rA: ['سرعة استهلاك خلات الأثيل', '1.72 → 0.26 mmol/L·s'], k: ['ثابت سرعة التفاعل، يعتمد على الحرارة بس', '0.0574 L/mol·s'], CA: ['تركيز خلات الأثيل بهاي النقطة', '0.100 → 0.021 mol/L'],
  CB: ['تركيز NaOH بهاي النقطة', '0.30 mol/L بالمدخل'], C0: ['تركيز خلات الأثيل بعد الخلط', '0.10 mol/L'], th: ['نسبة NaOH لخلات الأثيل بالمدخل', '0.30 / 0.10 = 3'],
  X: ['التحول: شگد تفاعل من خلات الأثيل', '0.80'], tau: ['وقت البقاء: شگد يبقى السائل داخل المفاعل', '113.2 s'], V: ['حجم المفاعل', '169.8 L'], v0: ['الجريان الكلي الداخل', '1.5 L/s']
};
$$('.eq button').forEach(function (b) { b.setAttribute('aria-label', SYM[b.dataset.s][0]); b.onclick = function () {
  $$('.eq button').forEach(function (c) { c.classList.toggle('hot', c.dataset.s === b.dataset.s); });
  b.closest('.law').appendChild($('#mean')); $('#mean').hidden = false;
  $('#mean').innerHTML = '<b class="eqs" dir="ltr">' + b.innerHTML + '</b> ' + SYM[b.dataset.s][0] + '. <bdi>' + fix(SYM[b.dataset.s][1]) + '</bdi>';
  $('#mean').scrollIntoView({ block: 'nearest' });
}; });

/* ---------- navigation ---------- */
function show() {
  document.body.dataset.view = view;
  $$('.dock button').forEach(function (b) { b.setAttribute('aria-current', b.dataset.v === view); });
  $$('.view').forEach(function (v) { v.hidden = v.dataset.view !== view; });
  var lab = view === 'learn' || view === 'try'; $('#lab').hidden = !lab;
  try { history.replaceState(null, '', '#' + view); } catch (e) {}
  if (R) { R.active(lab); if (lab) R.steady(); if (view === 'try') bench(); if (view === 'learn') { stepNow = -1; story(); } }
  if (view !== 'ask') endExam();
}
$$('.dock button').forEach(function (b) { b.onclick = function () { view = b.dataset.v; show(); scrollTo(0, 0); }; });

function vol() {
  var X = $('#ts').value / 100, p = 1.5 * Math.log((TH - X) / (TH * (1 - X))) / (CA0 * (TH - 1) * K), c = 1.5 * X / (K * CA0 * (1 - X) * (TH - X));
  $('#to').textContent = Math.round(X * 100) + '%'; $('#vP').textContent = p.toFixed(1) + ' L'; $('#vC').textContent = c.toFixed(1) + ' L';
  $('#bP').style.width = p / c * 100 + '%'; $('#bC').style.width = '100%';
  $('#volSay').innerHTML = 'الـ CSTR يحتاج حجم أكبر بـ <bdi>×' + (c / p).toFixed(1) + '</bdi>. كل ما نريد تحول أعلى، الفرق يكبر، لأن الـ CSTR كله يشتغل بتركيز المخرج.';
}
$('#ts').oninput = vol;

/* ---------- figures ---------- */
$('#zoom button').onclick = function () { $('#zoom').close(); };
$('#zoom').onclick = function (e) { if (e.target === this) this.close(); };
function figs() {
  $('#figs').innerHTML = VIVA.figs.map(function (f, i) {
    var qs = f.spots ? f.spots.map(function (s) { return [s[2], s[3]]; }) : f.qs;
    return '<article class="fig"><h2>' + f.t + '</h2><small dir="ltr">' + f.fig + '</small><div class="pic' + (f.img === 'mesh' ? ' tall' : '') + '" dir="ltr"><img src="img/' + f.img + '.webp" alt="' + f.title + '">' +
      (f.spots || []).map(function (s, j) { return '<button class="spot" style="left:' + s[0] + '%;top:' + s[1] + '%" data-d="f' + i + '_' + j + '" aria-label="' + s[2] + '"><span>' + (j + 1) + '</span></button>'; }).join('') + '</div>' +
      '<button class="grow" data-img="' + f.img + '">كبّر الصورة</button>' +
      '<div>' + qs.map(function (q, j) { return '<details id="f' + i + '_' + j + '"><summary><span>' + (f.spots ? '<span class="n">' + (j + 1) + '</span>' : '') + q[0] + '</span></summary><p>' + q[1] + '</p></details>'; }).join('') + '</div></article>';
  }).join('');
  $$('.grow').forEach(function (b) { b.onclick = function () { var d = $('#zoom'); $('img', d).src = 'img/' + b.dataset.img + '.webp'; d.showModal(); }; });
  $$('.spot').forEach(function (b) {
    var d = document.getElementById(b.dataset.d);
    d.addEventListener('toggle', function () { b.setAttribute('aria-expanded', d.open); });
    b.onclick = function () { var o = !d.open; $$('details', d.parentNode).forEach(function (x) { x.open = false; }); d.open = o; if (o) d.scrollIntoView({ block: 'nearest' }); };
  });
}

/* ---------- viva ---------- */
var QA = VIVA.qa, N = QA.length, done = {}, deck = [], cat = -1, exam = null, tick = 0;
try { done = JSON.parse(localStorage.getItem('viva-done') || '{}') || {}; } catch (e) { done = {}; }
function save() { try { localStorage.setItem('viva-done', JSON.stringify(done)); } catch (e) {} }
function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function ids() { return QA.map(function (q, i) { return i; }); }
function ans(q) { return '<p>' + q[2] + '</p>' + (q[3] ? '<p class="more">' + q[3] + '</p>' : ''); }
function btn(t, alt, f) { var b = document.createElement('button'); b.className = 'btn' + (alt ? ' alt' : ''); b.textContent = t; b.onclick = f; $('#acts').appendChild(b); return b; }
function deal() { deck = shuffle(ids().filter(function (i) { return !done[i]; })); }
function cells() {
  var n = 0;
  $('#cells').innerHTML = QA.map(function (q, i) { if (done[i]) n++; return '<button data-i="' + i + '"' + (done[i] ? ' style="background:rgb(' + col(.94 - .74 * i / (N - 1)) + ')"' : '') + (deck[0] === i && !exam ? ' aria-current="true"' : '') + ' aria-label="سؤال ' + (i + 1) + (done[i] ? '، عرفته' : '') + '"></button>'; }).join('');
  $$('#cells button').forEach(function (b) { b.onclick = function () { var i = +b.dataset.i; endExam(); deck = deck.filter(function (x) { return x !== i; }); deck.unshift(i); card(); }; });
  $('#cScore').innerHTML = exam ? 'سؤال <bdi>' + Math.min(exam.n + 1, 5) + '</bdi> من <bdi>5</bdi>' : n ? 'عرفت <bdi>' + n + '</bdi> من <bdi>' + N + '</bdi>. كل خلية سؤال.' : 'كل خلية سؤال. جاوب ولوّن الشبكة كلها.';
}
function card() {
  clearInterval(tick); $('#acts').innerHTML = ''; $('#cA').hidden = true; $('#timer').hidden = !exam; $('#card').style.transform = ''; ready = null;
  if (exam && exam.n >= 5) return result();
  cells();
  if (!deck.length) { $('#cCat').textContent = ''; $('#cQ').textContent = 'لوّنتها كلها. جاهز للمناقشة.'; btn('امسح وعيد', true, function () { done = {}; save(); deal(); card(); }); return; }
  var i = deck[0], q = QA[i]; $('#cCat').textContent = VIVA.cats[q[0]]; $('#cQ').innerHTML = q[1];
  var b = btn('شوف الجواب', false, open);
  if (exam) { var t0 = Date.now(); bar(1); tick = setInterval(function () { var f = 1 - (Date.now() - t0) / 30000; bar(Math.max(0, f)); if (f <= 0) open(); }, 200); }
  function open() {
    clearInterval(tick); $('#cA').innerHTML = ans(q); $('#cA').hidden = false; $('#acts').innerHTML = '';
    ready = function (ok) {
      ready = null; deck.shift(); if (ok) done[i] = 1; else { delete done[i]; if (!exam) deck.splice(Math.min(4, deck.length), 0, i); }
      save(); if (exam) { exam.n++; if (ok) exam.ok++; else exam.bad.push(i); } card();
    };
    btn('عرفتها', false, function () { ready(true); }); btn('رجّعها إلي', true, function () { ready(false); });
  }
}
function bar(f) { var e = $('#timer i'); e.style.transform = 'scaleX(' + f + ')'; e.style.background = 'rgb(' + col(.25 + .65 * f) + ')'; }
function result() {
  var x = exam; exam = null; deal(); cells(); $('#timer').hidden = true; $('#cCat').textContent = 'نتيجة المناقشة';
  $('#cQ').innerHTML = x.ok === 5 ? 'خمسة من خمسة. الدكتور ما يگدر عليك.' : 'عرفت <bdi>' + x.ok + '</bdi> من <bdi>5</bdi>.';
  if (x.bad.length) { $('#cA').innerHTML = '<p>راجع هاي قبل ما تروح:</p><ul>' + x.bad.map(function (i) { return '<li>' + QA[i][1] + '</li>'; }).join('') + '</ul>'; $('#cA').hidden = false; }
  btn('مناقشة ثانية', false, startExam); btn('كمّل الأسئلة', true, card);
}
function startExam() { exam = { n: 0, ok: 0, bad: [] }; deck = shuffle(ids()).slice(0, 5); card(); $('#card').scrollIntoView({ block: 'center' }); }
function endExam() { if (!exam) return; exam = null; deal(); card(); }
$('#exam').onclick = startExam;
/* swipe the answered card: right = knew it, left = bring it back */
var ready = null, sw = null;
(function (c) {
  c.addEventListener('pointerdown', function (e) { if (ready && !e.target.closest('button')) sw = e.clientX; });
  addEventListener('pointermove', function (e) { if (sw == null) return; var d = e.clientX - sw; c.style.transform = 'translateX(' + d + 'px) rotate(' + d / 40 + 'deg)'; });
  addEventListener('pointerup', function (e) { if (sw == null) return; var d = e.clientX - sw; sw = null; c.style.transform = ''; if (ready && Math.abs(d) > 90) ready(d > 0); });
  addEventListener('pointercancel', function () { if (sw != null) { sw = null; c.style.transform = ''; } });
})($('#card'));
function norm(s) { return s.replace(/<[^>]+>/g, '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي'); }
function list() {
  var w = norm($('#find').value).split(/\s+/).filter(Boolean);
  var r = VIVA.qa.filter(function (q) { if (cat >= 0 && q[0] !== cat) return false; var h = norm(q[1] + ' ' + q[2] + ' ' + (q[3] || '')); return w.every(function (x) { return h.indexOf(x) >= 0; }); });
  $('#list').innerHTML = r.length ? r.map(function (q) { return '<details><summary><span>' + q[1] + '</span></summary>' + ans(q) + '</details>'; }).join('') : '<p class="hint">ماكو سؤال بهذه الكلمة. جرّب كلمة أقصر.</p>';
}
function chips() {
  $('#chips').innerHTML = ['الكل'].concat(VIVA.cats).map(function (c, i) { return '<button aria-pressed="' + (i - 1 === cat) + '">' + c + '</button>'; }).join('');
  $$('#chips button').forEach(function (b, i) { b.onclick = function () { cat = i - 1; chips(); list(); }; });
}

var h = location.hash.split(/[#\/]/).pop(); if (['learn', 'try', 'figs', 'ask'].indexOf(h) >= 0) view = h;
figs(); deal(); card(); chips(); list(); $('#find').oninput = list; vol(); probe(); show();
window.__R = R;
})();
