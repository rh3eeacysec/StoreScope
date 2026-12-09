/* Sets light/dark before the page paints, so there is no flash. Choice is remembered on this device. */
(function () {
  var t = null;
  try { t = localStorage.getItem('storescope.theme'); } catch (e) { /* storage unavailable */ }
  if (t !== 'dark' && t !== 'light') t = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', t);
})();
