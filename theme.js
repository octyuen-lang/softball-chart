/* Applies the saved light/dark choice before first paint (used by chart.html, which has no sidebar). */
(function(){try{var t=localStorage.getItem('se.theme');if(!t&&window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches)t='dark';document.documentElement.setAttribute('data-theme',t||'light')}catch(e){}})();
