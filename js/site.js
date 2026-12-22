// Theme, mobile menu and the highlighted section link. Shared by every page.
(() => {
  const root = document.documentElement;
  const theme = document.getElementById('theme');
  const label = () => { theme.textContent = root.dataset.theme === 'dark' ? 'Light' : 'Dark'; };
  label();
  theme.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.theme); } catch {}
    label();
    dispatchEvent(new Event('themechange'));
  });

  const menu = document.getElementById('menu');
  const links = document.getElementById('links');
  const toggle = open => {
    links.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', open);
  };
  menu.addEventListener('click', () => toggle(!links.classList.contains('open')));
  links.addEventListener('click', () => toggle(false));
  addEventListener('keydown', e => { if (e.key === 'Escape') toggle(false); });

  const sections = [...document.querySelectorAll('section[id]')];
  if (sections.length) {
    const mark = () => {
      let now = '';
      for (const s of sections) if (s.getBoundingClientRect().top < innerHeight * 0.35) now = s.id;
      for (const a of links.children) a.classList.toggle('on', a.hash === '#' + now);
    };
    addEventListener('scroll', mark, { passive: true });
    mark();
  }
})();
