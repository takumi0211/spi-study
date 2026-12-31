// No secret or course URL is embedded in this public loader.
(async () => {
  'use strict';
  const app = new URL('app.js?v=5', document.currentScript.src);
  const slot = 'spi-study:invitation:v1';
  // Opening the invitation in an existing tab can be a hash-only navigation.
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
  function entry(message=''){
    document.body.classList.add('locked');
    const form=document.createElement('form');
    form.className='entrance';
    form.innerHTML='<h1>SPI</h1><p>初回は専用リンクを開くか、下に貼り付けてください。次回からは同じブラウザで自動で開きます。</p><input type="password" aria-label="専用リンクまたは鍵" autocomplete="off" placeholder="専用リンクまたは鍵"><button>教材を開く</button><small role="alert"></small>';
    if (navigator.standalone || matchMedia('(display-mode: standalone)').matches || new URLSearchParams(location.search).has('home')) {
      form.querySelector('h1').textContent='SPI 演習ノート';
      form.querySelector('p').textContent='このアイコンで初めて開くときは、専用リンクを一度貼り付けてください。次回から教科書版が自動で開きます。';
    }
    form.querySelector('small').textContent=message;
    form.onsubmit=e=>{
      e.preventDefault();
      const raw=form.querySelector('input').value.trim().split('#key=').at(-1);
      if(!/^[A-Za-z0-9_-]{43}$/.test(raw)){
        form.querySelector('small').textContent='専用リンクを最後までコピーしてください。';
        return;
      }
      history.replaceState(null, '', '#key='+raw);
      location.reload();
    };
    document.body.append(form);
  }
  if (!token && !invitation) return entry();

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
    return entry('教材を開けませんでした。通信環境と専用リンクを確認してください。');
  }
  // Only remember an invitation after the textbook has opened successfully.
  store('sessionStorage', token);
  const remembered = stored('localStorage') === token || store('localStorage', token);
  if (!remembered) {
    const notice = document.createElement('p');
    notice.textContent = 'このブラウザには保存できません。次回も専用リンクから開いてください。';
    document.querySelector('main').prepend(notice);
  }
  loadApp();
})();
