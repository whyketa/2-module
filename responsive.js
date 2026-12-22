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
  const section = document.querySelector('.hero');
  const stage = section.querySelector('.hero-stage');
  const principle = stage.querySelector('.principle-stage');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const clamp = value => Math.max(0, Math.min(1, value));
  const smooth = (a, b, value) => { const t = clamp((value - a) / (b - a)); return t * t * (3 - 2 * t); };
  let frame = 0;
  function paint() {
    frame = 0;
    if (!mobile.matches) return;
    const rect = section.getBoundingClientRect();
    const travel = Math.max(1, section.offsetHeight - stage.offsetHeight);
    const progress = clamp(-rect.top / travel);
    const fade = 1 - smooth(.05, .38, progress);
    stage.style.setProperty('--hero-fade', String(fade));
    stage.style.setProperty('--hero-rise', '0px');
    stage.style.setProperty('--principle-left', String(smooth(.28, .52, progress)));
    stage.style.setProperty('--principle-title', String(smooth(.35, .59, progress)));
    stage.style.setProperty('--principle-right', String(smooth(.43, .67, progress)));
    principle.style.visibility = progress > .25 ? 'visible' : 'hidden';
  }
  function queue() { if (mobile.matches && !frame) frame = requestAnimationFrame(paint); }
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue, { passive: true });
  mobile.addEventListener('change', queue);
  reduced.addEventListener('change', queue);
  queue();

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
