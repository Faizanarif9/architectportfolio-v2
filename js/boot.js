/* Runs before first paint: decides which motion features this visit gets. */
(function () {
  var d = document.documentElement;
  var rm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  d.classList.add('js');
  // opened straight from disk: browsers refuse font files there, so use the
  // stylesheet with the fonts embedded (written by build.js)
  if (location.protocol === 'file:') {
    var me = document.currentScript, l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = (me ? me.src.replace(/js\/boot\.js.*$/, '') : '') + 'css/fonts-file.css';
    document.head.appendChild(l);
  }
  if (rm) return;
  d.classList.add('motion');
  try {
    if (d.hasAttribute('data-home') && !sessionStorage.getItem('rk-pre')) d.classList.add('pre');
    else if (sessionStorage.getItem('rk-tr')) d.classList.add('tr-in');
  } catch (e) {}
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) d.classList.add('has-cursor');
})();
