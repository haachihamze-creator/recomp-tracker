// Runs before the page paints: apply saved theme and language direction (avoids a flash).
(function () {
  try {
    var id = sessionStorage.getItem('recomp.session') || localStorage.getItem('recomp.session');
    var s = id ? JSON.parse(localStorage.getItem('recomp.u.' + id) || '{}') : {};
    var t = s.settings && s.settings.theme;
    if (t === 'dark' || t === 'light') document.documentElement.setAttribute('data-theme', t);
    var L = localStorage.getItem('recomp.lang');
    if (L) { document.documentElement.lang = L; if (L === 'ar') document.documentElement.dir = 'rtl'; }
  } catch (e) {}
  // Offline support + phone notifications (HTTPS only).
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
})();
