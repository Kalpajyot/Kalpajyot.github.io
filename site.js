const themeToggle = document.querySelector('.theme-toggle');
const savedTheme = localStorage.getItem('theme');
const initialTheme = savedTheme === 'dark' ? 'dark' : 'light';
document.documentElement.dataset.theme = initialTheme;
document.documentElement.classList.toggle('theme-light', initialTheme === 'light');
const updateThemeButton = () => {
  const light = document.documentElement.dataset.theme === 'light';
  themeToggle.textContent = light ? 'Dark mode' : 'Light mode';
  themeToggle.setAttribute('aria-label', light ? 'Switch to dark mode' : 'Switch to light mode');
};
updateThemeButton();
themeToggle.addEventListener('click', () => {
  const light = document.documentElement.dataset.theme !== 'light';
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  document.documentElement.classList.toggle('theme-light', light);
  localStorage.setItem('theme', light ? 'light' : 'dark');
  updateThemeButton();
});
const toggle = document.querySelector('.menu-toggle');
const links = document.querySelector('.nav-links');
const currentPage = window.location.pathname.split('/').pop() || 'index.html';
const currentLink = currentPage === 'research.html' && window.location.hash === '#resources'
  ? 'research.html#resources'
  : currentPage === 'research.html'
    ? 'research.html'
    : currentPage;
if (currentPage === 'index.html') document.querySelector('.brand').setAttribute('aria-current', 'page');
links.querySelectorAll('a').forEach((link) => {
  if (link.getAttribute('href') === currentLink) link.setAttribute('aria-current', 'page');
});
toggle.addEventListener('click', () => { const open = links.classList.toggle('open'); toggle.setAttribute('aria-expanded', open); });
links.querySelectorAll('a').forEach(link => link.addEventListener('click', () => links.classList.remove('open')));
