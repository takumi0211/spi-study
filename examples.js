// Bookmarks with a cached demo shell still request this legacy script.
(() => {
  const target = new URL('./?home=5', document.currentScript.src);
  if (location.search === target.search) return;
  if (/^#(?:key=|p\d+q)/.test(location.hash)) target.hash = location.hash;
  location.replace(target.href);
})();
