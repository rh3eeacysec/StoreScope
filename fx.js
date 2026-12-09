/* Little touches: a soft cursor glow and the helper robot whose eyes follow your pointer.
   Both switch off for people who prefer reduced motion, and the cursor effect is skipped on touch screens. */
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
  var px = window.innerWidth / 2, py = window.innerHeight / 2, last = Date.now();

  /* robot eyes */
  function look(x, y) {
    var pupils = document.querySelectorAll('#chatFab .pupil');
    Array.prototype.forEach.call(pupils, function (p) {
      var eye = p.parentNode, r = eye.getBoundingClientRect();
      if (!r.width) return;
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2, dx = x - cx, dy = y - cy, d = Math.sqrt(dx * dx + dy * dy) || 1;
      var k = Math.min(1, d / 120) * 3.6;
      p.style.transform = 'translate(' + ((dx / d) * k).toFixed(2) + 'px,' + ((dy / d) * k).toFixed(2) + 'px)';
    });
  }
  function blink() {
    var eyes = document.querySelectorAll('#chatFab .eye');
    Array.prototype.forEach.call(eyes, function (e) { e.classList.add('blink'); });
    setTimeout(function () { Array.prototype.forEach.call(eyes, function (e) { e.classList.remove('blink'); }); }, 160);
    setTimeout(blink, 2600 + Math.random() * 3200);
  }
  function wander() {
    if (Date.now() - last > 3500) look(px + (Math.random() - 0.5) * 500, py + (Math.random() - 0.5) * 300);
    setTimeout(wander, 1800);
  }
  document.addEventListener('pointermove', function (e) { px = e.clientX; py = e.clientY; last = Date.now(); if (!reduce) look(px, py); }, { passive: true });
  if (!reduce) { setTimeout(blink, 2500); setTimeout(wander, 3000); }

  /* speech bubble: shows for a few seconds when the robot appears, and again on hover or focus */
  function bubbleOn(ms) {
    var b = document.getElementById('mascotBubble'); if (!b) return;
    b.classList.add('show'); clearTimeout(bubbleOn.t); bubbleOn.t = setTimeout(function () { b.classList.remove('show'); }, ms);
  }
  document.addEventListener('DOMContentLoaded', function () {
    var fab = document.getElementById('chatFab'); if (!fab) return;
    fab.addEventListener('mouseenter', function () { bubbleOn(5000); });
    fab.addEventListener('focus', function () { bubbleOn(5000); });
    fab.addEventListener('click', function () { var b = document.getElementById('mascotBubble'); if (b) b.classList.remove('show'); });
    new MutationObserver(function () { if (!fab.hidden) bubbleOn(9000); }).observe(fab, { attributes: true, attributeFilter: ['hidden'] });
  });

  /* cursor glow */
  if (reduce || !fine) return;
  var dot = document.createElement('div'), ring = document.createElement('div');
  dot.className = 'cur-dot'; ring.className = 'cur-ring'; dot.setAttribute('aria-hidden', 'true'); ring.setAttribute('aria-hidden', 'true');
  document.addEventListener('DOMContentLoaded', function () { document.body.appendChild(ring); document.body.appendChild(dot); });
  var rx = px, ry = py, shown = false;
  document.addEventListener('pointermove', function (e) {
    dot.style.transform = 'translate(' + e.clientX + 'px,' + e.clientY + 'px)';
    if (!shown) { shown = true; dot.style.opacity = ring.style.opacity = '1'; rx = e.clientX; ry = e.clientY; }
    var t = e.target && e.target.closest ? e.target.closest('a,button,[role=button],input,select,textarea,summary,label') : null;
    ring.classList.toggle('grow', !!t);
  }, { passive: true });
  document.addEventListener('pointerleave', function () { dot.style.opacity = ring.style.opacity = '0'; shown = false; });
  document.documentElement.addEventListener('mouseleave', function () { dot.style.opacity = ring.style.opacity = '0'; shown = false; });
  (function loop() { rx += (px - rx) * 0.16; ry += (py - ry) * 0.16; ring.style.transform = 'translate(' + rx.toFixed(1) + 'px,' + ry.toFixed(1) + 'px)'; requestAnimationFrame(loop); })();
  var COLORS = ['#F2A93B', '#E8782A', '#17806A', '#D9486A'];
  document.addEventListener('pointerdown', function (e) {
    for (var i = 0; i < 7; i++) {
      var s = document.createElement('i'); s.className = 'spark-burst'; s.setAttribute('aria-hidden', 'true');
      s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.style.background = COLORS[i % COLORS.length];
      document.body.appendChild(s);
      var a = (Math.PI * 2 * i) / 7 + Math.random() * 0.5, d = 26 + Math.random() * 18;
      var anim = s.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: 'translate(calc(-50% + ' + Math.cos(a) * d + 'px),calc(-50% + ' + Math.sin(a) * d + 'px)) scale(.2)', opacity: 0 }], { duration: 520, easing: 'ease-out' });
      anim.onfinish = (function (el) { return function () { el.remove(); }; })(s);
    }
  });
})();
