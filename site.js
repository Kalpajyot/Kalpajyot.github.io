const root = document.documentElement;
const themeToggle = document.querySelector('.theme-toggle');

if (themeToggle) {
  const updateThemeButton = () => {
    const isDark = root.dataset.theme === 'dark';
    themeToggle.textContent = isDark ? 'Light mode' : 'Dark mode';
    themeToggle.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
  };

  const syncTheme = () => {
    try {
      root.dataset.theme = localStorage.getItem('theme') === 'dark' ? 'dark' : 'light';
    } catch {
      // Keep the current theme when browser storage is unavailable.
    }
    updateThemeButton();
  };

  updateThemeButton();
  window.addEventListener('pageshow', syncTheme);
  window.addEventListener('storage', event => {
    if (event.key === 'theme' || event.key === null) syncTheme();
  });
  themeToggle.addEventListener('click', () => {
    const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = theme;
    try {
      localStorage.setItem('theme', theme);
    } catch {
      // Theme switching still works when browser storage is unavailable.
    }
    updateThemeButton();
  });
}

const menuToggle = document.querySelector('.menu-toggle');
const navLinks = document.querySelector('.nav-links');

if (menuToggle && navLinks) {
  const page = window.location.pathname.split('/').pop() || 'index.html';
  const links = navLinks.querySelectorAll('a');
  const brand = document.querySelector('.brand');
  const navigation = menuToggle.closest('nav');

  const updateCurrentLink = () => {
    const activePage = page === 'research.html' && window.location.hash === '#resources'
      ? 'research.html#resources'
      : page;

    for (const link of [brand, ...links]) {
      if (link.getAttribute('href') === activePage) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    }
  };

  const setMenuOpen = (open) => {
    navLinks.classList.toggle('open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
  };

  updateCurrentLink();
  window.addEventListener('hashchange', updateCurrentLink);
  menuToggle.addEventListener('click', () => setMenuOpen(!navLinks.classList.contains('open')));
  links.forEach(link => link.addEventListener('click', () => setMenuOpen(false)));

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && navLinks.classList.contains('open')) {
      setMenuOpen(false);
      menuToggle.focus();
    }
  });

  document.addEventListener('pointerdown', event => {
    if (navLinks.classList.contains('open') && !navigation.contains(event.target)) {
      setMenuOpen(false);
    }
  });

  window.matchMedia('(min-width: 901px)').addEventListener('change', event => {
    if (event.matches) setMenuOpen(false);
  });
}
