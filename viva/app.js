(function () {
'use strict';
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
var view = 'learn';

/* keep "15 cm" or "0.20 m" in left-to-right order inside Arabic text */
function fix(s) { return s.split(/(<bdi.*?<\/bdi>|<[^>]+>)/).map(function (p, i) { return i % 2 ? p : p.replace(/[×≈]?\d[\d.,]*(?:\s?[A-Za-z°%][\w\/·²°%]*)?/g, '<bdi>$&</bdi>'); }).join(''); }
VIVA.figs.forEach(function (f) { f.t = fix(f.title); (f.qs || []).forEach(function (q) { q[0] = fix(q[0]); q[1] = fix(q[1]); }); (f.spots || []).forEach(function (q) { q[3] = fix(q[3]); }); });
VIVA.qa.forEach(function (q) { for (var i = 1; i < q.length; i++) q[i] = fix(q[i]); });

/* ---------- navigation ---------- */
function show() {
  $$('.tabs button').forEach(function (b) { b.setAttribute('aria-current', b.dataset.v === view); });
  $$('.view').forEach(function (v) { v.hidden = v.dataset.view !== view; });
  try { history.replaceState(null, '', '#' + view); } catch (e) {}
  stop(); drawTube();
}
$$('.tabs button').forEach(function (b) { b.onclick = function () { view = b.dataset.v; show(); scrollTo(0, 0); }; });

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
var flow = 't', cur = { z: .3, r: 0 }, T = null, raf = 0;
function at(z, r) { // local X and whether the feed has arrived
  if (flow === 't') return { X: Xcfd(z), on: T == null || T >= TAU * z };
  var u = 2 * (1 - r * r), t = u > 1e-4 ? TAU * z / u : 1e6;
  return { X: z === 0 ? 0 : Xb(t), on: T == null || T >= t };
}
var cv = $('#tube'), cx = cv.getContext('2d'), off = document.createElement('canvas'); off.width = 225; off.height = 49;
var X0 = 14, W = 872, Y0 = 40, H = 180;
function drawTube() {
  if (view !== 'try') return;
  var o = off.getContext('2d'), im = o.createImageData(225, 49), n = 0;
  for (var j = 0; j < 49; j++) for (var i = 0; i < 225; i++) {
    var a = at(i / 224, Math.abs(j - 24) / 24), c = a.on ? col(rate(a.X) / 1.75) : [38, 48, 70];
    im.data[n++] = c[0]; im.data[n++] = c[1]; im.data[n++] = c[2]; im.data[n++] = 255;
  }
  o.putImageData(im, 0, 0);
  cx.clearRect(0, 0, 900, 260); cx.imageSmoothingEnabled = true; cx.drawImage(off, X0, Y0, W, H);
  cx.strokeStyle = '#b9b2c6'; cx.lineWidth = 6; cx.beginPath(); cx.moveTo(X0, Y0 - 3); cx.lineTo(X0 + W, Y0 - 3); cx.moveTo(X0, Y0 + H + 3); cx.lineTo(X0 + W, Y0 + H + 3); cx.stroke();
  cx.fillStyle = '#e9e4f0'; cx.font = '500 26px Inter,sans-serif'; cx.textAlign = 'left'; cx.fillText('Inlet', X0, 24); cx.textAlign = 'right'; cx.fillText('Outlet', X0 + W, 24);
  if (T != null) { cx.textAlign = 'center'; cx.fillText('t = ' + Math.round(T) + ' s', 450, 24); }
  var px = X0 + cur.z * W, py = Y0 + H / 2 + cur.r * H / 2 * .96;
  cx.strokeStyle = '#fff'; cx.lineWidth = 2; cx.setLineDash([7, 6]); cx.beginPath(); cx.moveTo(px, Y0); cx.lineTo(px, Y0 + H); cx.stroke(); cx.setLineDash([]);
  cx.fillStyle = '#15111d'; cx.lineWidth = 5; cx.beginPath(); cx.arc(px, py, 11, 0, 7); cx.fill(); cx.stroke();
  read();
}
function read() {
  var ar = Math.abs(cur.r), a = at(cur.z, ar);
  $('#xo').textContent = (cur.z * L).toFixed(2) + ' m';
  $('#rX').textContent = a.on ? a.X.toFixed(3) : '0';
  $('#rC').textContent = a.on ? (CA0 * (1 - a.X)).toFixed(3) : '0';
  $('#rR').textContent = a.on ? rate(a.X).toFixed(2) : '0';
  var s;
  if (!a.on) s = 'هنا بعده ماي. المواد ما وصلت لهاي النقطة.';
  else if (cur.z < .03) s = 'المدخل: المواد بأعلى تركيز، فالسرعة أعلى شي.';
  else if (flow === 'l' && ar > .8) s = 'يم الجدار: السائل بطيء، تفاعل هواية، وبقت مواد قليلة.';
  else if (flow === 'l' && ar < .35) s = 'المركز: السائل سريع، ما أخذ وقته، وبعده بيه مواد هواية.';
  else if (cur.z > .95) s = 'المخرج: أغلب المواد خلصت، فالسرعة حوالي 15% من المدخل.';
  else if (flow === 't') s = 'صعد أو نزّل إصبعك: اللون ما يتغير تقريباً، لأن الخلط قوي على المقطع.';
  else s = 'صعد أو نزّل إصبعك: القيم تتغير بقوة بين المركز والجدار.';
  $('#tubeSay').textContent = s;
}
function pick(e) { var b = cv.getBoundingClientRect(); cur.z = Math.max(0, Math.min(1, ((e.clientX - b.left) / b.width * 900 - X0) / W)); cur.r = Math.max(-1, Math.min(1, ((e.clientY - b.top) / b.height * 260 - Y0 - H / 2) / (H / 2))); $('#xs').value = cur.z * 100; drawTube(); }
cv.addEventListener('pointerdown', function (e) { pick(e); try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
cv.addEventListener('pointermove', function (e) { if (e.buttons || e.pointerType === 'touch') pick(e); });
$('#xs').oninput = function () { cur.z = this.value / 100; drawTube(); };
$$('#flow button').forEach(function (b) { b.onclick = function () { flow = b.dataset.f; $$('#flow button').forEach(function (c) { c.setAttribute('aria-pressed', c === b); }); drawTube(); }; });
function stop() { cancelAnimationFrame(raf); T = null; $('#play').textContent = 'شغّل المفاعل من البداية'; }
$('#play').onclick = function () {
  if (T != null) { stop(); drawTube(); return; }
  var t0 = null; T = 0; this.textContent = 'وقّف';
  (function step(ts) { if (t0 == null && ts) t0 = ts; T = ts ? (ts - t0) / 1000 * 28 : 0; if (T > 230) { stop(); drawTube(); return; } drawTube(); raf = requestAnimationFrame(step); })();
};
function vol() {
  var X = $('#ts').value / 100, p = 1.5 * Math.log((TH - X) / (TH * (1 - X))) / (CA0 * (TH - 1) * K), c = 1.5 * X / (K * CA0 * (1 - X) * (TH - X));
  $('#to').textContent = Math.round(X * 100) + '%'; $('#vP').textContent = p.toFixed(1) + ' L'; $('#vC').textContent = c.toFixed(1) + ' L';
  $('#bP').style.width = p / c * 100 + '%'; $('#bC').style.width = '100%';
  $('#volSay').innerHTML = 'الـ CSTR يحتاج حجم أكبر بـ <bdi>×' + (c / p).toFixed(1) + '</bdi>. كل ما نريد تحول أعلى، الفرق يكبر، لأن الـ CSTR كله يشتغل بتركيز المخرج.';
}
$('#ts').oninput = vol;

/* ---------- figures ---------- */
function figs() {
  $('#figs').innerHTML = VIVA.figs.map(function (f, i) {
    var qs = f.spots ? f.spots.map(function (s) { return [s[2], s[3]]; }) : f.qs;
    return '<article class="fig"><h2>' + f.t + '</h2><small dir="ltr">' + f.fig + '</small><div class="pic' + (f.img === 'mesh' ? ' tall' : '') + '" dir="ltr"><img src="img/' + f.img + '.webp" alt="' + f.title + '">' +
      (f.spots || []).map(function (s, j) { return '<button class="spot" style="left:' + s[0] + '%;top:' + s[1] + '%" data-d="f' + i + '_' + j + '" aria-label="' + s[2] + '"><span>' + (j + 1) + '</span></button>'; }).join('') + '</div>' +
      (f.spots ? '<p class="hint">المس أي رقم على الصورة.</p>' : '') +
      '<div>' + qs.map(function (q, j) { return '<details id="f' + i + '_' + j + '"><summary><span>' + (f.spots ? '<span class="n">' + (j + 1) + '</span>' : '') + q[0] + '</span></summary><p>' + q[1] + '</p></details>'; }).join('') + '</div></article>';
  }).join('');
  $$('.spot').forEach(function (b) {
    var d = document.getElementById(b.dataset.d);
    d.addEventListener('toggle', function () { b.setAttribute('aria-expanded', d.open); });
    b.onclick = function () { var o = !d.open; $$('details', d.parentNode).forEach(function (x) { x.open = false; }); d.open = o; if (o) d.scrollIntoView({ block: 'nearest' }); };
  });
}

/* ---------- viva ---------- */
var deck = [], known = 0, total = 0, cat = -1;
function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function ans(q) { return '<p>' + q[2] + '</p>' + (q[3] ? '<p class="more">' + q[3] + '</p>' : ''); }
function btn(t, alt, f) { var b = document.createElement('button'); b.className = 'btn' + (alt ? ' alt' : ''); b.textContent = t; b.onclick = f; $('#acts').appendChild(b); return b; }
function start() { deck = shuffle(VIVA.qa.slice()); total = deck.length; known = 0; card(); }
function card() {
  $('#acts').innerHTML = ''; $('#cA').hidden = true;
  $('#cScore').innerHTML = 'عرفت <bdi>' + known + ' / ' + total + '</bdi>';
  if (!deck.length) { $('#cCat').textContent = ''; $('#cQ').textContent = 'خلّصتها كلها. جاهز للمناقشة.'; btn('عيد من البداية', false, start); return; }
  var q = deck[0]; $('#cCat').textContent = VIVA.cats[q[0]]; $('#cQ').innerHTML = q[1];
  btn('شوف الجواب', false, function () {
    $('#cA').innerHTML = ans(q); $('#cA').hidden = false; $('#acts').innerHTML = '';
    btn('عرفتها', false, function () { deck.shift(); known++; card(); });
    btn('رجّعها إلي', true, function () { deck.splice(Math.min(4, deck.length), 0, deck.shift()); card(); });
  });
}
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
function initAsk() { cat = -1; $('#find').value = ''; start(); chips(); list(); }
$('#find').oninput = list;

var h = location.hash.split(/[#\/]/).pop(); if (['learn', 'try', 'figs', 'ask'].indexOf(h) >= 0) view = h;
figs(); initAsk(); vol(); show();
})();
