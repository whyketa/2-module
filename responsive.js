(() => {
  const header = document.querySelector('body > header');
  const toggle = header.querySelector('.menu-toggle');
  const nav = header.querySelector('nav');
  const mobile = matchMedia('(max-width:1100px), (max-width:1366px) and (pointer:coarse)');
  function setOpen(open, restoreFocus = false) {
    header.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    if (restoreFocus) toggle.focus();
  }
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', event => {
    if (event.target.closest('a, button')) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && header.classList.contains('menu-open')) setOpen(false, true);
  });
  document.addEventListener('pointerdown', event => {
    if (!header.contains(event.target)) setOpen(false);
  });
  header.addEventListener('focusout', () => {
    requestAnimationFrame(() => { if (!header.contains(document.activeElement)) setOpen(false); });
  });
  mobile.addEventListener('change', () => setOpen(false));

  const phrases = [...document.querySelectorAll('.audience-item')];
  function select(item) {
    const active = !item.classList.contains('is-active');
    phrases.forEach(phrase => {
      const selected = active && phrase === item;
      phrase.classList.toggle('is-active', selected);
      phrase.setAttribute('aria-pressed', String(selected));
    });
  }
  phrases.forEach(item => {
    item.setAttribute('role', 'button');
    item.setAttribute('aria-pressed', 'false');
    item.addEventListener('click', () => select(item));
    item.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); select(item); }
    });
  });
})();
