// No secret or course URL is embedded in this public loader.
(async () => {
  'use strict';
  const app = new URL('app.js', document.currentScript.src);
  const slot = 'spi-study:invitation:v1';
  // Opening the invitation in an existing demo tab can be a hash-only navigation.
  addEventListener('hashchange', () => {
    if (location.hash.startsWith('#key=')) location.reload();
  });
  const invitation = location.hash.startsWith('#key=');
  let token = invitation ? location.hash.slice(5) : '';
  if (invitation) history.replaceState(null, '', location.pathname + location.search);
  function stored(kind) {
    try { return window[kind].getItem(slot); } catch { return null; }
  }
  function store(kind, value) {
    try {
      if (value) window[kind].setItem(slot, value);
      else window[kind].removeItem(slot);
      return true;
    } catch { return false; }
  }
  function loadApp() {
    const script = document.createElement('script');
    script.src = app.href;
    script.onerror = () => { document.querySelector('article').textContent = '読み込めませんでした。再読み込みしてください。'; };
    document.head.append(script);
  }
  if (!invitation && location.protocol !== 'file:' && !window.course) {
    token = stored('sessionStorage') || stored('localStorage');
  }
  if (!token && !invitation) return loadApp();

  const article = document.querySelector('article');
  article.textContent = '教材を開いています…';
  let key;
  async function read(name) {
    const url = new URL('sealed/' + name, app);
    const response = await fetch(url, {cache: name === 'course.bin' ? 'no-cache' : 'default', credentials:'omit'});
    if (!response.ok) throw Error('File unavailable');
    const bytes = new Uint8Array(await response.arrayBuffer());
    const params = {name:'AES-GCM', iv:bytes.subarray(0,12), additionalData:new TextEncoder().encode(name)};
    return crypto.subtle.decrypt(params, key, bytes.subarray(12));
  }
  function forget() {
    store('localStorage', null);
    store('sessionStorage', null);
    location.replace(location.pathname);
  }
  function button(label, action) {
    return Object.assign(document.createElement('button'), {textContent:label, onclick:action});
  }
  try {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw Error('Invalid invitation');
    const raw = Uint8Array.from(atob(token.replaceAll('-','+').replaceAll('_','/')+'='), c=>c.charCodeAt(0));
    key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
    const course = JSON.parse(new TextDecoder().decode(await read('course.bin')));
    const assets = course._assets;
    delete course._assets;
    const pending = new WeakMap();
    window.bookImage = (img, ref) => {
      const request = {};
      pending.set(img, request);
      img.removeAttribute('src');
      img.setAttribute('aria-busy', 'true');
      (async () => {
        const [name, type] = assets[ref];
        if (!/^[0-9a-f]{40}\.bin$/.test(name)) throw Error('Bad image reference');
        const data = await read(name);
        if (pending.get(img) !== request) return;
        const src = URL.createObjectURL(new Blob([data], {type}));
        const release = () => {
          URL.revokeObjectURL(src);
          img.removeEventListener('load', release);
          img.removeEventListener('error', release);
        };
        img.addEventListener('load', release);
        img.addEventListener('error', release);
        img.src = src;
      })().catch(() => {
        if (pending.get(img) === request) img.alt = '画像を開けませんでした。通信を確認して開き直してください。';
      }).finally(() => {
        if (pending.get(img) === request) img.removeAttribute('aria-busy');
      });
      return img;
    };
    window.course = course;
  } catch {
    article.textContent = '教材を開けませんでした。通信環境と専用リンクを確認し、QRコードを読み直してください。';
    article.append(document.createElement('br'), button('鍵を削除して例題へ', forget));
    return;
  }
  store('sessionStorage', token);
  const controls = document.createElement('div');
  controls.style.cssText = 'display:grid;gap:8px;margin-top:6px';
  if (stored('localStorage') !== token) {
    const save = button('この端末に鍵を保存', () => {
      if (!confirm('自分専用の端末でのみ保存してください。このブラウザでは次回から自動で教材を開きます。')) return;
      if (store('localStorage', token)) save.remove();
      else alert('鍵を保存できませんでした。次回も専用リンクをお使いください。');
    });
    controls.append(save);
  }
  controls.append(button('鍵を削除して例題へ', () => {
    if (confirm('この端末の鍵を削除します。履歴とメモは残ります。次回は専用リンクが必要です。')) forget();
  }));
  const settings = document.createElement('details');
  settings.className = 'key-settings';
  const label = document.createElement('summary');
  label.textContent = 'この端末の鍵を管理';
  settings.append(label, controls);
  document.querySelector('aside').append(settings);
  loadApp();
})();
