(function () {
  try {
    var root = document.documentElement;
    root.classList.remove('dark');
    root.style.colorScheme = 'light';
    localStorage.setItem('nevera-theme', 'light');

    var storedLang =
      localStorage.getItem('i18nextLng') ||
      localStorage.getItem('nevera-language') ||
      localStorage.getItem('nevera_language') ||
      localStorage.getItem('language');
    var browserLang = (navigator.language || 'en').toLowerCase();
    var resolvedLang = storedLang
      ? storedLang.toLowerCase()
      : browserLang.indexOf('ar') === 0
        ? 'ar'
        : 'en';
    var isRtl = resolvedLang.indexOf('ar') === 0;

    root.lang = isRtl ? 'ar' : 'en';
    root.dir = isRtl ? 'rtl' : 'ltr';
  } catch (_err) {
    // Ignore storage access errors in restricted environments.
  }
})();
