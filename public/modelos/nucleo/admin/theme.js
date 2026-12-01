'use strict';

(() => {
  const root = document.documentElement;
  const storageKey = 'core-admin-theme';
  const metaTheme = document.querySelector('meta[name="theme-color"]');

  function applyTheme(theme, persist = false) {
    const next = theme === 'light' ? 'light' : 'dark';
    root.dataset.theme = next;
    root.style.colorScheme = next;

    document.querySelectorAll('[data-theme-toggle]').forEach(button => {
      const compact = button.dataset.compact === 'true';
      const icon = button.querySelector('.theme-toggle__icon');
      const label = button.querySelector('.theme-toggle__label');
      const nextLabel = next === 'dark' ? 'Tema claro' : 'Tema escuro';
      if (icon) icon.textContent = next === 'dark' ? '☼' : '☾';
      if (label) label.textContent = compact ? (next === 'dark' ? 'Claro' : 'Escuro') : nextLabel;
      button.setAttribute('aria-label', next === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro');
      button.setAttribute('aria-pressed', String(next === 'light'));
      button.setAttribute('title', nextLabel);
    });

    if (metaTheme) metaTheme.content = next === 'light' ? '#f4f6f8' : '#0b0c0d';
    if (persist) {
      try { localStorage.setItem(storageKey, next); }
      catch (_) { /* A alternância continua funcionando mesmo sem persistência local. */ }
    }
  }

  let initial = root.dataset.theme;
  if (initial !== 'light' && initial !== 'dark') {
    try { initial = localStorage.getItem(storageKey); }
    catch (_) { initial = 'dark'; }
  }
  applyTheme(initial || 'dark');

  document.addEventListener('click', event => {
    const button = event.target.closest('[data-theme-toggle]');
    if (!button) return;
    applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark', true);
  });
})();
