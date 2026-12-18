(function () {
  try {
    var stored = window.localStorage.getItem("kubeshop.theme");
    if (stored === "light" || stored === "dark") {
      document.documentElement.dataset.theme = stored;
    }
  } catch (error) {
    // Storage can be unavailable; the OS preference still applies.
  }
})();
