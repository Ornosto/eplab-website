// Light/dark toggle. Defaults to the visitor's system setting; a click switches
// and the choice is remembered on that browser. Loaded in <head> to avoid a flash.
(function () {
  var root = document.documentElement;
  var ORDER = ['light', 'dark'];
  var saved = null;
  try { saved = localStorage.getItem('theme'); } catch (e) {}
  if (ORDER.indexOf(saved) !== -1) root.setAttribute('data-theme', saved);

  var icons = {
    light: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>',
    dark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>'
  };
  function current() {
    return root.getAttribute('data-theme') ||
      (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  }
  var ES = (root.lang || '').slice(0, 2) === 'es';
  var NAMES = ES ? { light: 'Cambiar a versión clara', dark: 'Cambiar a versión oscura' } : { light: 'Switch to light version', dark: 'Switch to dark version' };
  function next() { return ORDER[(ORDER.indexOf(current()) + 1) % ORDER.length]; }

  document.addEventListener('DOMContentLoaded', function () {
    var menu = document.querySelector('.menu');
    if (!menu) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'theme-toggle';
    function update() {
      var n = next();
      btn.innerHTML = icons[n];
      btn.setAttribute('aria-label', NAMES[n]);
      btn.title = NAMES[n];
    }
    btn.addEventListener('click', function () {
      var n = next();
      root.setAttribute('data-theme', n);
      try { localStorage.setItem('theme', n); } catch (e) {}
      update();
      document.dispatchEvent(new CustomEvent('themechange'));
    });
    update();
    menu.appendChild(btn);
  });
})();
