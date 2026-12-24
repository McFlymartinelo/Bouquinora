// Chargé avant les styles : la page s'affiche tout de suite dans le bon thème, en clair ou en sombre.
(() => {
  const root = document.documentElement;
  const read = (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  const theme = read('bouquinora-theme');
  const mode = read('bouquinora-mode');
  if (theme) root.dataset.theme = theme;
  root.toggleAttribute('data-nuit', mode === 'sombre' || (mode !== 'clair' && matchMedia('(prefers-color-scheme: dark)').matches));
  root.toggleAttribute('data-calme', read('bouquinora-decors') === 'calmes');
})();
