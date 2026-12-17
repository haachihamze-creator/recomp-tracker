// Renders the public Privacy Policy & Terms page and jumps to #privacy or #terms.
(function () {
  const m = document.getElementById('legal');
  m.innerHTML = R.legalHtml();
  const cards = m.querySelectorAll('.card');
  if (cards[0]) cards[0].id = 'privacy';
  if (cards[1]) cards[1].id = 'terms';
  const t = location.hash ? document.getElementById(location.hash.slice(1)) : null;
  if (t) t.scrollIntoView();
})();
