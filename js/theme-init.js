/* Aplica tema e idioma salvos antes da primeira pintura, para evitar o "flash" de tema errado. */
(() => {
  try {
    let theme = localStorage.getItem("eva-theme");
    if (theme !== "light" && theme !== "dark") {
      theme = window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
    }
    document.documentElement.dataset.theme = theme;
  } catch {
    document.documentElement.dataset.theme = "dark";
  }
})();
