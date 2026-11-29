// Experimental Psycholinguistics Lab — v2 interactions.
// Every "gaze" on this site is simulated: nothing is recorded or sent anywhere.
(function () {
  'use strict';
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(pointer: fine)').matches;
  var SVG = 'http://www.w3.org/2000/svg';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var css = function (v) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim(); };
  var rand = function (a, b) { return a + Math.random() * (b - a); };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  function el(name, attrs, parent) {
    var e = document.createElementNS(SVG, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  var ES = (document.documentElement.lang || '').slice(0, 2) === 'es';
  var T = function (en, es) { return ES ? es : en; };
  var secs = function (ms) { var s = (ms / 1000).toFixed(2); return ES ? s.replace('.', ',') : s; };
  // Gaze effects (mouse trail + title scanpath) are off unless the visitor switched them on.
  function gazeOn() { try { return localStorage.getItem('gaze') === 'on'; } catch (e) { return false; } }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  // ---------- footer year ----------
  $$('[data-year-now]').forEach(function (n) { n.textContent = new Date().getFullYear(); });

  // ---------- publications loader (shared) ----------
  var pubsCache = null;
  function loadPubs() {
    if (pubsCache) return pubsCache;
    pubsCache = fetch('publications.html').then(function (r) { return r.text(); }).then(function (html) {
      var doc = new DOMParser().parseFromString(html, 'text/html');
      var groups = [];
      $$('h3.year', doc).forEach(function (h) {
        var ol = h.nextElementSibling;
        while (ol && ol.tagName !== 'OL') ol = ol.nextElementSibling;
        groups.push({ year: h.textContent.trim(), items: ol ? Array.prototype.slice.call(ol.children) : [] });
      });
      return groups;
    });
    return pubsCache;
  }

  // =====================================================
  // 1. Gaze trail: the mouse leaves simulated fixations
  // =====================================================
  (function gazeTrail() {
    var btn = $('#gaze-toggle');
    // Off by default on every device; only an explicit "on" (remembered per browser) activates it.
    var on = gazeOn();

    var canvas = null, ctx = null, dpr = 1, raf = 0;
    var fixes = [];           // finished fixations {x,y,d,end}
    var cur = null;           // current fixation {x,y,start}
    var last = { x: -1, y: -1, t: 0 };
    var FADE = 2600;

    function setup() {
      canvas = document.createElement('canvas'); canvas.id = 'gaze-canvas'; canvas.setAttribute('aria-hidden', 'true');
      document.body.appendChild(canvas); ctx = canvas.getContext('2d'); resize();
      window.addEventListener('resize', resize);
    }
    function resize() { if (!canvas) return; dpr = window.devicePixelRatio || 1; canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    function label() { if (btn) { btn.textContent = T('Gaze trail · ', 'Rastro de mirada · ') + (on ? T('on', 'sí') : T('off', 'no')); btn.setAttribute('aria-pressed', on); } }

    function move(e) {
      if (!on) return;
      var now = performance.now();
      var dx = e.clientX - last.x, dy = e.clientY - last.y;
      if (Math.hypot(dx, dy) > 28) {               // saccade: close current fixation
        if (cur && now - cur.start > 90) fixes.push({ x: cur.x, y: cur.y, d: now - cur.start, end: now });
        cur = null; last = { x: e.clientX, y: e.clientY, t: now };
      }
      kick();
    }
    function tick() {
      raf = 0;
      var now = performance.now();
      if (!cur && last.t && now - last.t > 110) cur = { x: last.x, y: last.y, start: last.t };
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      var fix = css('--fix'), sacc = css('--sacc');
      fixes = fixes.filter(function (f) { return now - f.end < FADE; });
      var pts = fixes.slice();
      if (cur) pts.push({ x: cur.x, y: cur.y, d: now - cur.start, end: now, live: true });
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i], a = p.live ? 1 : Math.max(0, 1 - (now - p.end) / FADE);
        if (i > 0) {
          var q = pts[i - 1];
          ctx.globalAlpha = a * .7; ctx.strokeStyle = sacc; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(p.x, p.y); ctx.stroke();
        }
        var r = Math.min(34, 5 + p.d / 28);
        ctx.globalAlpha = a * .22; ctx.fillStyle = fix; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.283); ctx.fill();
        ctx.globalAlpha = a * .9; ctx.strokeStyle = fix; ctx.lineWidth = 1.5; ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (pts.length || (last.t && now - last.t < 400)) kick();
    }
    function kick() { if (!raf && canvas) raf = requestAnimationFrame(tick); }

    if (btn) {
      label();
      btn.addEventListener('click', function () {
        on = !on; try { localStorage.setItem('gaze', on ? 'on' : 'off'); } catch (e) {}
        if (on && !canvas) setup();
        if (!on && ctx) { fixes = []; cur = null; ctx.clearRect(0, 0, innerWidth, innerHeight); }
        label();
        document.dispatchEvent(new CustomEvent('gazechange', { detail: { on: on } }));
      });
    }
    if (on) setup();
    if (finePointer) {
      document.addEventListener('mousemove', move, { passive: true });
      document.addEventListener('mouseleave', function () { cur = null; last.t = 0; });
    }
  })();

  // =====================================================
  // 2. Hero: calibration, then simulated reading scanpath
  // =====================================================
  (function hero() {
    var stage = $('#stage'), svg = $('#scanpath'), out = $('#readout');
    if (!stage || !svg) return;
    var run = 0;
    function say(html) { if (out) out.innerHTML = html; }
    function box(n) {
      var s = stage.getBoundingClientRect(), r = n.getBoundingClientRect();
      return { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height };
    }
    function plan() {
      var words = $$('.w', stage), fx = [];
      words.forEach(function (w, wi) {
        var b = box(w), n = Math.max(1, Math.min(4, Math.round(b.w / (b.h * 1.25))));
        for (var i = 0; i < n; i++) {
          fx.push({ x: b.x + b.w * (i + rand(.25, .6)) / n, y: b.y + b.h * rand(.42, .66), d: Math.round(rand(160, 340)), w: wi });
        }
        if (wi > 0 && Math.random() < .5) {            // a regression to the previous word
          var p = box(words[wi - 1]);
          fx.push({ x: p.x + p.w * rand(.5, .85), y: p.y + p.h * rand(.45, .6), d: Math.round(rand(200, 380)), w: wi - 1, reg: true });
        }
      });
      return fx;
    }
    async function calibrate(id) {
      var s = stage.getBoundingClientRect();
      var g = el('g', {}, svg), pts = [];
      [.06, .5, .94].forEach(function (yy) { [.04, .5, .96].forEach(function (xx) { pts.push([s.width * xx, s.height * yy]); }); });
      shuffle(pts);
      for (var i = 0; i < pts.length; i++) {
        if (id !== run) return false;
        say('<b>●</b> ' + T('calibrating · point ', 'calibrando · punto ') + (i + 1) + ' / 9');
        el('circle', { cx: pts[i][0], cy: pts[i][1], r: 10, class: 'cal' }, g);
        el('circle', { cx: pts[i][0], cy: pts[i][1], r: 3, class: 'cal-dot' }, g);
        await sleep(170);
      }
      say('<b>✓</b> ' + T('calibration ok · validation error 0.38°', 'calibración ok · error de validación 0,38°'));
      await sleep(650);
      g.style.opacity = 0; await sleep(500); g.remove();
      return true;
    }
    function draw(fx, upto, g) {
      for (var i = 0; i <= upto && i < fx.length; i++) {
        if (fx[i].drawn) continue;
        var f = fx[i]; f.drawn = true;
        if (i > 0) el('line', { x1: fx[i - 1].x, y1: fx[i - 1].y, x2: f.x, y2: f.y, class: 'sc' }, g);
        var r = 7 + f.d / 22;
        el('circle', { cx: f.x, cy: f.y, r: r, class: 'fx' }, g);
        var t = el('text', { x: f.x, y: f.y, class: 'fx-n' }, g); t.textContent = i + 1;
      }
    }
    async function play(id, first) {
      while (svg.firstChild) svg.firstChild.remove();
      if (first && !reduced) { if (!(await calibrate(id))) return; }
      var fx = plan(), g = el('g', {}, svg), total = 0, regs = 0;
      if (reduced) {
        draw(fx, fx.length - 1, g);
        fx.forEach(function (f) { total += f.d; if (f.reg) regs++; });
        say(T('fixations', 'fijaciones') + ' <b>' + fx.length + '</b> · ' + T('regressions ', 'regresiones ') + regs + ' · ' + T('total reading time ', 'tiempo total de lectura ') + secs(total) + ' s<br><span>' + T('simulated scanpath', 'trayectoria ocular simulada') + '</span>');
        return;
      }
      for (var i = 0; i < fx.length; i++) {
        if (id !== run) return;
        draw(fx, i, g); total += fx[i].d; if (fx[i].reg) regs++;
        say(T('fixation', 'fijación') + ' <b>' + String(i + 1).padStart(2, '0') + '</b> · ' + fx[i].d + ' ms' + (fx[i].reg ? ' · <b>' + T('regression', 'regresión') + '</b>' : '') +
            '<br>' + T('total reading time ', 'tiempo total de lectura ') + secs(total) + ' s · ' + T('regressions ', 'regresiones ') + regs);
        await sleep(fx[i].d * 1.6);
      }
      await sleep(2600);
      if (id !== run) return;
      g.style.opacity = 0; await sleep(700);
      if (id !== run) return;
      g.remove();
      say(T('inter-trial interval · next reading in 5 s', 'intervalo entre ensayos · próxima lectura en 5 s'));
      await sleep(5000);                    // pause before the next simulated reading
      if (id === run) play(id, false);
    }
    // The title scanpath follows the "Gaze trail" switch: off = no simulated reading.
    var enabled = gazeOn;
    function start(first) {
      run++;
      if (!enabled()) {
        while (svg.firstChild) svg.firstChild.remove();
        say(T('eye tracker paused', 'eye tracker en pausa'));
        return;
      }
      play(run, first);
    }
    document.addEventListener('gazechange', function () { start(false); });
    var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { start(false); }, 250); });
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(function () { start(true); });
  })();

  // =====================================================
  // 3. Visual-world navigation: the eyes move at the verb
  // =====================================================
  (function vwp() {
    var grid = $('#vwp'), dot = $('#gaze-dot'), utt = $('#utterance');
    if (!grid || !dot || !utt) return;
    var trials = ES ? [
      { q: 'research', words: ['Ahora', 'explora', 'la', 'investigación.'] },
      { q: 'people', words: ['Ahora', 'conoce', 'al', 'equipo.'] },
      { q: 'publications', words: ['Ahora', 'lee', 'las', 'publicaciones.'] },
      { q: 'join', words: ['Ahora', 'únete', 'al', 'laboratorio.'] }
    ] : [
      { q: 'research', words: ['Now', 'explore', 'the', 'research.'] },
      { q: 'people', words: ['Now', 'meet', 'the', 'people.'] },
      { q: 'publications', words: ['Now', 'read', 'the', 'publications.'] },
      { q: 'join', words: ['Now', 'join', 'the', 'lab.'] }
    ];
    var paused = false, i = 0;
    grid.addEventListener('mouseenter', function () { paused = true; });
    grid.addEventListener('mouseleave', function () { paused = false; });
    function centre(q) {
      var g = grid.getBoundingClientRect(), r = q.getBoundingClientRect();
      return { x: r.left - g.left + r.width / 2, y: r.top - g.top + r.height / 2 };
    }
    function moveDot(x, y) { dot.style.left = x + 'px'; dot.style.top = y + 'px'; }
    function home() { moveDot(grid.clientWidth / 2, grid.clientHeight / 2); }
    async function trial(t) {
      $$('.q', grid).forEach(function (q) { q.classList.remove('looked'); });
      home();
      utt.innerHTML = t.words.map(function (w, k) { return '<span class="u-word' + (k === 1 ? ' verb' : '') + (k === 3 ? ' noun' : '') + '">' + w + '</span>'; }).join('');
      var spans = $$('.u-word', utt), target = $('.q[data-q="' + t.q + '"]', grid);
      await sleep(500);
      for (var k = 0; k < spans.length; k++) {
        spans[k].classList.add('on');
        if (k === 1) {                     // verb onset → anticipatory saccade
          await sleep(260);
          var c = centre(target); moveDot(c.x + rand(-18, 18), c.y + rand(-14, 14));
          target.classList.add('looked');
        }
        await sleep(k === 1 ? 260 : 380);
      }
      await sleep(1900);
    }
    async function loop() {
      if (reduced) { utt.innerHTML = trials[0].words.map(function (w) { return '<span class="u-word on">' + w + '</span>'; }).join(''); return; }
      while (true) {
        if (!paused && !document.hidden) { await trial(trials[i % trials.length]); i++; }
        else await sleep(300);
      }
    }
    home(); loop();
    window.addEventListener('resize', home);
  })();

  // =====================================================
  // 4. Recent publications presented as trials
  // =====================================================
  (function trials() {
    var box = $('#trial'), item = $('#trial-item'), count = $('#trial-count'), bar = $('#trial-bar');
    if (!box || !item) return;
    var SHOW = 9000, ISI = 650, list = [], idx = 0, timer = 0, startT = 0, left = SHOW, paused = false, rafId = 0;
    function render() {
      count.textContent = T('trial ', 'ensayo ') + String(idx + 1).padStart(2, '0') + ' / ' + String(list.length).padStart(2, '0');
      box.classList.add('isi');
      setTimeout(function () { item.innerHTML = list[idx]; box.classList.remove('isi'); startT = performance.now(); left = SHOW; animate(); }, reduced ? 0 : ISI);
    }
    function animate() {
      cancelAnimationFrame(rafId);
      (function step() {
        if (paused) { rafId = requestAnimationFrame(step); startT = performance.now() - (SHOW - left); return; }
        var p = Math.min(1, (performance.now() - startT) / SHOW); left = SHOW * (1 - p);
        bar.style.width = (p * 100) + '%';
        if (p >= 1) { go(1); return; }
        rafId = requestAnimationFrame(step);
      })();
    }
    function go(d) { if (!list.length) return; idx = (idx + d + list.length) % list.length; render(); }
    box.addEventListener('mouseenter', function () { paused = true; });
    box.addEventListener('mouseleave', function () { paused = false; });
    $('#trial-prev') && $('#trial-prev').addEventListener('click', function () { go(-1); });
    $('#trial-next') && $('#trial-next').addEventListener('click', function () { go(1); });
    loadPubs().then(function (groups) {
      var years = groups.filter(function (g) { return /^\d{4}$/.test(g.year); });
      if (!years.length) return;
      var latest = years.reduce(function (a, b) { return +b.year > +a.year ? b : a; });
      list = shuffle(latest.items.map(function (li) { return li.innerHTML; }));
      if (!list.length) return;
      $('#trial-year') && ($('#trial-year').textContent = latest.year);
      idx = 0; render();
    }).catch(function () {});
  })();

  // =====================================================
  // 5. People: dwell-time counters on areas of interest
  // =====================================================
  $$('.aoi[data-dwell]').forEach(function (a) {
    var total = 0, t0 = 0, raf = 0, out = $('.dwell b', a);
    function step() { out.textContent = Math.round(total + performance.now() - t0).toLocaleString(T('en', 'es-CL')); raf = requestAnimationFrame(step); }
    function enter() { t0 = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(step); }
    function leave() { if (!t0) return; total += performance.now() - t0; t0 = 0; cancelAnimationFrame(raf); out.textContent = Math.round(total).toLocaleString(T('en', 'es-CL')); }
    a.addEventListener('mouseenter', enter); a.addEventListener('mouseleave', leave);
    a.addEventListener('focus', enter); a.addEventListener('blur', leave);
  });

  // =====================================================
  // 6. Publications page: filter by lab member + search
  // =====================================================
  (function pubFilter() {
    var tools = $('#pub-tools');
    if (!tools) return;
    var input = $('#pub-search'), chips = $$('.chip', tools), countEl = $('#pub-count'), none = $('#no-match');
    var who = '';
    function norm(s) { return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
    function apply() {
      var q = norm(input.value.trim()), shown = 0;
      $$('.year-group').forEach(function (g) {
        var vis = 0;
        $$('li', g).forEach(function (li) {
          var t = norm(li.textContent);
          var ok = (!who || $$('b', li).some(function (b) { return norm(b.textContent).indexOf(who) === 0; })) && (!q || t.indexOf(q) !== -1);
          li.classList.toggle('hidden', !ok); if (ok) vis++;
        });
        g.classList.toggle('hidden', vis === 0); shown += vis;
      });
      countEl.textContent = shown + (shown === 1 ? T(' paper', ' publicación') : T(' papers', ' publicaciones'));
      none.hidden = shown !== 0;
    }
    chips.forEach(function (c) {
      c.addEventListener('click', function () {
        chips.forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
        c.setAttribute('aria-pressed', 'true'); who = norm(c.dataset.who || ''); apply();
      });
    });
    input.addEventListener('input', apply);
    apply();
  })();

  // =====================================================
  // 7. Profile: 8 random selected publications by Guerra, E.
  // =====================================================
  (function selected() {
    var list = $('#selected-list');
    if (!list) return;
    loadPubs().then(function (groups) {
      var items = [];
      groups.forEach(function (g) { if (/^\d{4}$/.test(g.year)) items = items.concat(g.items); });
      var mine = shuffle(items.filter(function (li) { return /Guerra,\s*E\./.test(li.textContent); }));
      var year = function (li) { var m = li.textContent.match(/\((\d{4})[a-z]?\)/); return m ? +m[1] : 9999; };
      list.innerHTML = mine.slice(0, 8).sort(function (a, b) { return year(b) - year(a); })
        .map(function (li) { return '<li>' + li.innerHTML + '</li>'; }).join('');
    }).catch(function () { var s = $('#selected'); if (s) s.remove(); });
  })();
})();
