// Creator signature: the maker's name is "hand-written" in yellow, then fades into the app.
// Set the name in js/config.js (creatorName). Leave it empty to turn it off.
// It plays when the app opens, and once more right after someone signs in (if they opened the app signed out).
// Tap anywhere to skip.
(function (R) {
  var C = R.CONFIG || {};
  var name = String(C.creatorName || '').trim().slice(0, 40);
  R.creatorName = name;
  R.showSignature = function () {};
  R.signatureAfterSignIn = function () {};
  if (!name) return;

  var KEY = 'recomp.splash'; // '' = not shown this launch, 'out' = shown while signed out, 'in' = shown while signed in
  var get = function () { try { return sessionStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
  var set = function (v) { try { sessionStorage.setItem(KEY, v); } catch (e) { /* private mode */ } };
  // Signed in already? (a saved login, or coming back from Google with a login in the address)
  function signedInNow() {
    if (/access_token=|[?&]code=/.test(location.hash + location.search)) return true;
    try {
      for (var i = 0; i < localStorage.length; i++) if (/^sb-.+-auth-token$/.test(localStorage.key(i) || '')) return true;
    } catch (e) { /* ignore */ }
    return false;
  }

  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var current = null;

  R.showSignature = function () {
    if (current) return;
    var el = document.createElement('div');
    current = el;
    el.className = 'sig-splash';
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', 'Made by ' + name);
    el.setAttribute('data-noi18n', '');
    el.innerHTML =
      '<div class="sig-inner">' +
        '<div class="sig-by">made by</div>' +
        '<div class="sig-name"><span class="sig-text"></span><span class="sig-pen"></span></div>' +
        '<svg class="sig-swoosh" viewBox="0 0 300 30" aria-hidden="true"><path d="M6 21 C 70 4, 150 30, 294 9" /></svg>' +
      '</div>';
    el.querySelector('.sig-text').textContent = name;
    document.body.appendChild(el);

    var closed = false;
    function done() {
      if (closed) return;
      closed = true;
      el.classList.add('out');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); if (current === el) current = null; }, 500);
    }
    el.addEventListener('click', done);
    function start() {
      if (closed || el.classList.contains('go')) return;
      el.classList.add('go');
      setTimeout(done, reduce ? 1100 : 2400);
    }
    // Wait briefly for the signature font so the letters don't switch style mid-animation.
    var wait = new Promise(function (r) { setTimeout(r, 700); });
    if (document.fonts && document.fonts.load) {
      Promise.race([document.fonts.load('400 64px "Great Vibes"', name), wait]).then(start, start);
    } else start();
    setTimeout(done, 4000); // safety: never block the app
  };

  // Called by the cloud code once a sign-in finishes.
  R.signatureAfterSignIn = function () {
    if (get() === 'in') return;
    set('in');
    R.showSignature();
  };

  // App opened: play it once per launch.
  if (!get()) {
    set(signedInNow() ? 'in' : 'out');
    R.showSignature();
  }
})(window.R = window.R || {});
