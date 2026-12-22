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

(() => {
  const mobile = matchMedia('(max-width:1100px), (max-width:1366px) and (pointer:coarse)');
  document.querySelectorAll('.guide-card').forEach(card => {
    card.setAttribute('role', 'button');
    card.setAttribute('aria-pressed', 'false');
    const title = card.querySelector('h3').textContent;
    function togglePhoto() {
      if (!mobile.matches) return;
      const open = card.classList.toggle('is-photo-open');
      card.setAttribute('aria-pressed', String(open));
      card.setAttribute('aria-label', title + (open ? '. Показать описание' : '. Показать фотографию'));
    }
    card.addEventListener('click', togglePhoto);
    card.addEventListener('keydown', event => {
      if (mobile.matches && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault(); togglePhoto();
      }
    });
  });
})();

(() => {
  const mobile = matchMedia('(max-width:1100px), (max-width:1366px) and (pointer:coarse)');
  const header = document.querySelector('body > header');
  const controls = [...header.querySelectorAll('.brand-link, .menu-toggle')];
  const theme = document.querySelector('meta[name=theme-color]');
  let frame = 0;
  function isDarkAt(x, y) {
    const beneath = document.elementsFromPoint(x, y).find(element => !header.contains(element));
    for (let element = beneath; element; element = element.parentElement) {
      const color = getComputedStyle(element).backgroundColor.match(/[\d.]+/g);
      if (!color || (color.length > 3 && Number(color[3]) < .65)) continue;
      const [r, g, b] = color.map(Number);
      return .2126 * r + .7152 * g + .0722 * b < 130;
    }
    return false;
  }
  function paint() {
    frame = 0;
    if (!mobile.matches) { controls.forEach(control => control.removeAttribute('data-tone')); return; }
    controls.forEach(control => {
      const rect = control.getBoundingClientRect();
      control.dataset.tone = isDarkAt(rect.left + rect.width / 2, rect.top + rect.height / 2) ? 'dark' : 'light';
    });
    theme.content = isDarkAt(innerWidth / 2, header.getBoundingClientRect().bottom / 2) ? '#232526' : '#edf4ff';
  }
  function queue() { if (!frame) frame = requestAnimationFrame(paint); }
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue, { passive: true });
  mobile.addEventListener('change', queue);
  queue();
})();
