// TeleToDrive (com.teletodrive.app) — Mobile-First PWA Renderer
// All dynamic UI uses safe DOM construction (createElement + textContent) with no untrusted innerHTML.

const $ = (id) => document.getElementById(id);
const api = window.api;

// ---------------- SVG Icon Helper (static trusted paths only) ----------------
const SVG_NS = 'http://www.w3.org/2000/svg';
const ICON_PATHS = {
  folder: ['M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z'],
  image: ['M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5Z', 'M8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z', 'm21 15-5-5L5 21'],
  video: ['M2 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6Z', 'm18 10 4-2v8l-4-2v-4Z'],
  music: ['M9 18V5l12-2v13', 'M6 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z', 'M18 13a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z'],
  doc: ['M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z', 'M14 2v6h6', 'M8 13h8', 'M8 17h5'],
  archive: ['M4 4h16v4H4z', 'M6 8v12h12V8', 'M10 12h4'],
  app: ['M12 2 2 7l10 5 10-5-10-5Z', 'm2 17 10 5 10-5', 'm2 12 10 5 10-5'],
  file: ['M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z', 'M14 2v6h6'],
  more: ['M12 12h.01', 'M12 5h.01', 'M12 19h.01'],
  lock: ['M7 11V7a5 5 0 0 1 10 0v4', 'M5 11h14v10H5z'],
  upload: ['M12 15V3', 'm7 8 5-5 5 5', 'M5 21h14'],
  download: ['M12 3v12', 'm7 10 5 5 5-5', 'M5 21h14'],
  folderPlus: ['M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z', 'M12 11v6', 'M9 14h6'],
  trash: ['M3 6h18', 'M8 6V4h8v2', 'M6 6l1 14h10l1-14'],
  edit: ['M12 20h9', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z'],
  move: ['M5 9l-3 3 3 3', 'M9 5l3-3 3 3', 'M19 9l3 3-3 3', 'M2 12h20'],
  copy: ['M8 8h12v12H8z', 'M4 16V4h12'],
  share: ['M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8', 'm16 6-4-4-4 4', 'M12 2v13'],
  eye: ['M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z'],
  eyeOff: ['M9.88 9.88a3 3 0 1 0 4.24 4.24', 'M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68', 'M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61', 'm2 2 20 20'],
  list: ['M8 6h13', 'M8 12h13', 'M8 18h13', 'M3 6h.01', 'M3 12h.01', 'M3 18h.01'],
  grid: ['M3 3h7v7H3z', 'M14 3h7v7h-7z', 'M14 14h7v7h-7z', 'M3 14h7v7H3z'],
  imagePlus: ['M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5Z', 'M8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z', 'm21 15-5-5L5 21'],
};

function makeIcon(name, size = 20, strokeWidth = 2) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', String(strokeWidth));
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of (ICON_PATHS[name] || ICON_PATHS.file)) {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', d);
    svg.appendChild(p);
  }
  return svg;
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = String(v);
    else if (k === 'dataset' && typeof v === 'object') {
      for (const [dk, dv] of Object.entries(v)) node.dataset[dk] = String(dv);
    } else if (k.startsWith('on') && typeof v === 'function') {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (v === true) {
      node.setAttribute(k, '');
    } else {
      node.setAttribute(k, String(v));
    }
  }
  for (const child of Array.isArray(children) ? children : [children]) {
    if (child === null || child === undefined || child === false) continue;
    node.appendChild(typeof child === 'string' || typeof child === 'number' ? document.createTextNode(String(child)) : child);
  }
  return node;
}

// ---------------- Formatting Helpers ----------------
function fmtBytes(n) {
  n = Number(n) || 0;
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return `${n.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

function fmtDate(ms) {
  if (!ms) return '';
  try {
    return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return '';
  }
}

function fmtRelative(ms) {
  if (!ms) return 'never';
  const diff = Math.round((Date.now() - ms) / 1000);
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return new Date(ms).toLocaleDateString();
}

function fmtDuration(ms) {
  const m = Math.round(ms / 60000);
  if (m < 1) return 'less than a minute';
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h}h ${r}m` : `${h}h`;
}

function fmtPhonePreview(raw) {
  const d = String(raw || '').replace(/\D/g, '');
  if (!d) return '';
  if (/^\s*\+/.test(raw)) return `Will send code to +${d}`;
  if (d.length >= 10 && d.length <= 15) return `Will send code to +${d} (add your country code if needed)`;
  return '';
}

function show(node, visible) {
  if (!node) return;
  node.classList.toggle('oculto', !visible);
}

function setInlineError(node, message) {
  if (!node) return;
  if (!message) {
    node.textContent = '';
    show(node, false);
  } else {
    node.textContent = String(message);
    show(node, true);
  }
}

function debounce(fn, ms = 250) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

// ---------------- App State ----------------
let estado = null;
let telaAtual = 'files';
let abaLogin = 'qr';
let editandoChave = false;
let qrPedido = false;
let opcoesCarregadas = false;

// Sync state
let convs = null;
let convsErr = null;
let convsCarregando = false;
let filtroConv = '';

// File Explorer state
let currentPath = '/';
let currentItems = [];
let filesLoaded = false;
let filesLoading = false;
let searchQuery = '';
let typeFilter = 'all';
let sortBy = 'name';
let sortDir = 'asc';
let viewMode = 'list';
try {
  const savedView = localStorage.getItem('ttd_view_mode');
  if (savedView === 'grid' || savedView === 'list') viewMode = savedView;
} catch {}
const selectedPaths = new Set();
const uploads = []; // { id, name, loaded, total, status: 'uploading'|'done'|'error', error? }
let uploadSeq = 1;
let previewItem = null;
let dragDepth = 0;

// PWA Install state
let deferredPrompt = null;

// ---------------- Toast ----------------
let toastTimer = null;
function toast(msg, isError = false) {
  const t = $('toast');
  if (!t) return;
  t.textContent = String(msg || '');
  t.classList.toggle('erro', !!isError);
  show(t, true);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => show(t, false), isError ? 5200 : 3000);
}

async function runAction(btn, fn, okMsg) {
  if (btn) btn.disabled = true;
  try {
    const r = await fn();
    if (r && r.ok === false) {
      toast(r.error || 'Action failed.', true);
      return null;
    }
    if (okMsg) toast(typeof okMsg === 'function' ? okMsg(r ? r.data : null) : okMsg);
    return r ? r.data : null;
  } catch (e) {
    toast((e && e.message) || 'Action failed.', true);
    return null;
  } finally {
    if (btn) btn.disabled = false;
  }
}

// ---------------- Bottom Sheet Modal Helpers (no alert/confirm) ----------------
let sheetCleanup = null;

function closeSheet() {
  show($('sheetBackdrop'), false);
  const body = $('sheetBody');
  const footer = $('sheetFooter');
  if (body) body.textContent = '';
  if (footer) { footer.textContent = ''; show(footer, false); }
  if (typeof sheetCleanup === 'function') {
    const fn = sheetCleanup;
    sheetCleanup = null;
    fn();
  }
}

function openSheet({ title, bodyNodes = [], footerNodes = [], onClose = null }) {
  closeSheet();
  $('sheetTitle').textContent = title || '';
  const body = $('sheetBody');
  const footer = $('sheetFooter');
  body.textContent = '';
  footer.textContent = '';
  for (const n of bodyNodes) if (n) body.appendChild(n);
  if (footerNodes.length) {
    for (const n of footerNodes) if (n) footer.appendChild(n);
    show(footer, true);
  } else {
    show(footer, false);
  }
  sheetCleanup = onClose;
  show($('sheetBackdrop'), true);
}

function confirmSheet({ title, message, confirmText = 'Confirm', cancelText = 'Cancel', danger = false }) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (v) => { if (settled) return; settled = true; closeSheet(); resolve(v); };
    openSheet({
      title,
      bodyNodes: [el('p', { class: 'muted', text: message })],
      footerNodes: [
        el('button', { type: 'button', class: 'btn-secondary', text: cancelText, onclick: () => done(false) }),
        el('button', { type: 'button', class: danger ? 'btn-danger' : 'btn-primary', text: confirmText, onclick: () => done(true) }),
      ],
      onClose: () => { if (!settled) { settled = true; resolve(false); } },
    });
  });
}

function promptSheet({ title, label, placeholder = '', value = '', confirmText = 'Save' }) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (v) => { if (settled) return; settled = true; closeSheet(); resolve(v); };
    const input = el('input', { type: 'text', placeholder, value, autocomplete: 'off' });
    const submit = () => done(input.value.trim());
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
    openSheet({
      title,
      bodyNodes: [el('label', { class: 'field' }, [el('span', { text: label }), input])],
      footerNodes: [
        el('button', { type: 'button', class: 'btn-secondary', text: 'Cancel', onclick: () => done(null) }),
        el('button', { type: 'button', class: 'btn-primary', text: confirmText, onclick: submit }),
      ],
      onClose: () => { if (!settled) { settled = true; resolve(null); } },
    });
    setTimeout(() => { input.focus(); input.select(); }, 80);
  });
}

function sheetActionRow(iconName, label, onClick, isDanger = false) {
  return el('button', {
    type: 'button',
    class: `sheet-action${isDanger ? ' danger' : ''}`,
    onclick: () => { closeSheet(); onClick(); },
  }, [makeIcon(iconName, 19), el('span', { text: label })]);
}

// ---------------- PWA Install & Offline Handling ----------------
function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function isIos() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent || '');
}

function updateInstallUI() {
  const installed = isStandalone();
  const topBtn = $('btInstallTop');
  const setBtn = $('btInstallSettings');
  const setText = $('installStatusText');
  if (installed) {
    show(topBtn, false);
    if (setBtn) show(setBtn, false);
    if (setText) setText.textContent = 'TeleToDrive is installed on this device.';
    return;
  }
  const canPrompt = !!deferredPrompt || isIos();
  show(topBtn, canPrompt);
  if (setBtn) {
    show(setBtn, true);
    setBtn.textContent = deferredPrompt ? 'Install app' : isIos() ? 'How to install' : 'Install app';
  }
  if (setText) {
    setText.textContent = isIos()
      ? 'Tap Share in Safari, then choose "Add to Home Screen" for full-screen mobile access.'
      : 'Add TeleToDrive to your home screen for a fast, full-screen mobile experience.';
  }
}

async function triggerInstall() {
  if (deferredPrompt) {
    deferredPrompt.prompt();
    try {
      const choice = await deferredPrompt.userChoice;
      if (choice && choice.outcome === 'accepted') toast('TeleToDrive installed!');
    } catch {}
    deferredPrompt = null;
    updateInstallUI();
    return;
  }
  if (isIos()) {
    openSheet({
      title: 'Install on iPhone / iPad',
      bodyNodes: [
        el('ol', { class: 'guide-steps' }, [
          el('li', {}, ['Open TeleToDrive in ', el('b', { text: 'Safari' }), '.']),
          el('li', {}, ['Tap the ', el('b', { text: 'Share' }), ' button at the bottom of the screen.']),
          el('li', {}, ['Scroll down and tap ', el('b', { text: 'Add to Home Screen' }), '.']),
          el('li', {}, ['Tap ', el('b', { text: 'Add' }), ' to launch TeleToDrive like a native app.']),
        ]),
      ],
      footerNodes: [el('button', { type: 'button', class: 'btn-primary', text: 'Got it', onclick: closeSheet })],
    });
    return;
  }
  toast('Use your browser menu → "Install app" or "Add to Home Screen".');
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
  }
}

function updateOnlineBanner() {
  show($('offlineBanner'), !navigator.onLine);
}

// ---------------- Navigation ----------------
function irPara(tela) {
  telaAtual = tela;
  document.querySelectorAll('.desk-link, .tab-btn').forEach((b) => {
    b.classList.toggle('ativo', b.dataset.tela === tela);
  });
  show($('telaFiles'), tela === 'files');
  show($('telaSync'), tela === 'sync');
  show($('telaActivity'), tela === 'activity');
  show($('telaSettings'), tela === 'settings');
  if (tela === 'files' && estado && isLoggedIn(estado.status) && !filesLoaded) {
    loadFiles(currentPath);
  }
  if (tela === 'sync' && convs === null && !convsCarregando && estado && isLoggedIn(estado.status)) {
    carregarConversas();
  }
  if (tela === 'settings' && !opcoesCarregadas) {
    carregarOpcoes();
  }
  updateInstallUI();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function isLoggedIn(status) {
  return status === 'conectado' || status === 'montado';
}

// ---------------- Main State Renderer ----------------
function render(s) {
  estado = s;
  const logged = isLoggedIn(s.status);
  const reconnecting = s.status === 'reconectando';
  const needApi = !s.hasApi || editandoChave;

  // Header & nav visibility
  show($('deskNav'), logged);
  show($('bottomNav'), logged);
  show($('btUserTop'), logged && !!s.user);
  if (logged && s.user) {
    const label = s.user.username ? `@${s.user.username}` : (s.user.name || 'Account');
    $('btUserTop').textContent = label;
  }

  // Auth vs App views
  show($('telaLogin'), !logged);
  if (!logged) {
    show($('telaFiles'), false);
    show($('telaSync'), false);
    show($('telaActivity'), false);
    show($('telaSettings'), false);

    show($('passoChave'), needApi);
    show($('btCancelarChave'), s.hasApi && editandoChave);
    show($('passoReconectando'), !needApi && reconnecting);
    show($('cardSignIn'), !needApi && !reconnecting);

    if (needApi) {
      if (s.apiKey && s.apiKey.source === 'user' && !$('apiIdLogin').value) {
        $('apiIdLogin').value = s.apiKey.apiId || '';
      }
      qrPedido = false;
    } else if (reconnecting) {
      $('dicaReconectando').textContent = s.semRede
        ? 'No connection to Telegram right now. Retrying automatically…'
        : 'Restoring your saved Telegram session. No need to sign in again.';
      qrPedido = false;
    } else {
      renderSignInSteps(s);
    }
    updateInstallUI();
    return;
  }

  // Logged in: make sure API key edit flag is cleared
  editandoChave = false;
  qrPedido = false;

  // Update active screen visibility without resetting scroll position
  document.querySelectorAll('.desk-link, .tab-btn').forEach((b) => {
    b.classList.toggle('ativo', b.dataset.tela === telaAtual);
  });
  show($('telaFiles'), telaAtual === 'files');
  show($('telaSync'), telaAtual === 'sync');
  show($('telaActivity'), telaAtual === 'activity');
  show($('telaSettings'), telaAtual === 'settings');

  // Files encryption lock notice
  show($('encryptionLockNotice'), !!(s.cifra && s.cifra.precisaSenha));

  // Stats & Activity
  $('nArq').textContent = String((s.stats && s.stats.files) || 0);
  $('nPastas').textContent = String((s.stats && s.stats.dirs) || 0);
  $('nUso').textContent = fmtBytes((s.stats && s.stats.bytes) || 0);
  $('nomeCanal').textContent = (s.channel && s.channel.title) || 'TeleToDrive';
  $('versaoApp').textContent = s.versao || '1.0.0';

  renderActivity(s.activity || []);
  $('log').textContent = (s.log || []).slice(-60).join('\n');

  // Sync status
  renderSync(s.sync || {});

  // Settings
  renderSettings(s);

  // Trigger initial file load once logged in
  if (!filesLoaded && !filesLoading && telaAtual === 'files') {
    loadFiles(currentPath);
  }
}

function renderSignInSteps(s) {
  const isCode = s.status === 'aguardando-codigo';
  const isPass = s.status === 'aguardando-senha';
  const showTabs = !isCode && !isPass;

  show($('abas'), showTabs);
  document.querySelectorAll('.seg-btn').forEach((b) => {
    const active = b.dataset.aba === abaLogin;
    b.classList.toggle('ativo', active);
    b.setAttribute('aria-selected', active ? 'true' : 'false');
  });

  show($('passoQr'), showTabs && abaLogin === 'qr');
  show($('passoTel'), showTabs && abaLogin === 'tel');
  show($('passoCod'), isCode);
  show($('passoSenha'), isPass);

  if (isCode) {
    $('dicaCod').textContent = s.phone
      ? `Enter the verification code sent to ${s.phone} inside your Telegram app.`
      : 'Enter the verification code sent to your Telegram app.';
  }

  if (showTabs && abaLogin === 'qr') {
    const img = $('qrImg');
    const loading = $('qrCarregando');
    if (s.qr && s.qr.dataUrl) {
      img.src = s.qr.dataUrl;
      show(img, true);
      show(loading, false);
    } else {
      img.removeAttribute('src');
      show(img, false);
      show(loading, true);
      if (!qrPedido) {
        qrPedido = true;
        api.qrIniciar().then((r) => {
          if (r && r.ok === false) {
            qrPedido = false;
            toast(r.error || 'Could not start QR login.', true);
          }
        });
      }
    }
  } else {
    $('qrImg').removeAttribute('src');
  }
}

function renderActivity(items) {
  const box = $('atividade');
  box.textContent = '';
  if (!items.length) {
    box.appendChild(el('p', { class: 'empty-msg', text: 'No active transfers right now.' }));
    return;
  }
  for (const a of items) {
    const pct = a.total > 0 ? Math.min(100, Math.round((a.done / a.total) * 100)) : 0;
    const isUp = a.type === 'enviando';
    const progressText = a.total > 0 ? `${fmtBytes(a.done)} / ${fmtBytes(a.total)} (${pct}%)` : fmtBytes(a.done || 0);
    box.appendChild(el('div', { class: 'transfer-row' }, [
      el('div', { class: 'transfer-row-top' }, [
        el('b', { text: a.name || 'File' }),
        el('span', { class: 'transfer-type', text: isUp ? 'Uploading' : 'Downloading' }),
      ]),
      el('div', { class: 'progress-track' }, [
        a.total > 0
          ? el('div', { class: 'progress-fill', style: `width:${pct}%` })
          : el('div', { class: 'progress-indeterminate' }),
      ]),
      el('span', { class: 'hint mono', text: progressText }),
    ]));
  }
}

// ---------------- File Explorer ----------------
function iconForItem(item) {
  if (item.type === 'dir') return { icon: 'folder', cls: 'folder' };
  const c = (item.category || '').toLowerCase();
  if (c === 'photos') return { icon: 'image', cls: 'image' };
  if (c === 'videos') return { icon: 'video', cls: 'video' };
  if (c === 'music') return { icon: 'music', cls: 'music' };
  if (c === 'documents') return { icon: 'doc', cls: 'docs' };
  if (c === 'archives') return { icon: 'archive', cls: 'archive' };
  if (c === 'programs') return { icon: 'app', cls: 'docs' };
  return { icon: 'file', cls: '' };
}

function isImagePreview(item) {
  return item && item.type === 'file' && !item.encrypted &&
    ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.avif'].includes(item.ext || '');
}

function isVideoPreview(item) {
  return item && item.type === 'file' &&
    ['.mp4', '.m4v', '.webm', '.mov'].includes(item.ext || '');
}

function isAudioPreview(item) {
  return item && item.type === 'file' &&
    ['.mp3', '.m4a', '.aac', '.ogg', '.oga', '.opus', '.wav', '.flac'].includes(item.ext || '');
}

function isTextPreview(item) {
  return item && item.type === 'file' &&
    ['.txt', '.md', '.csv', '.log', '.json', '.srt', '.ass'].includes(item.ext || '');
}

function updateViewModeUI() {
  const list = $('fileList');
  const icon = $('viewModeIcon');
  list.classList.toggle('grid-view', viewMode === 'grid');
  if (icon) {
    icon.textContent = '';
    const paths = viewMode === 'grid' ? ICON_PATHS.list : ICON_PATHS.grid;
    for (const d of paths) {
      const p = document.createElementNS(SVG_NS, 'path');
      p.setAttribute('d', d);
      icon.appendChild(p);
    }
  }
}

function renderBreadcrumbs() {
  const bc = $('breadcrumbs');
  bc.textContent = '';
  const parts = currentPath === '/' ? [] : currentPath.split('/').filter(Boolean);
  const crumbs = [{ name: 'TeleToDrive', path: '/' }];
  let acc = '';
  for (const part of parts) {
    acc += '/' + part;
    crumbs.push({ name: part, path: acc });
  }
  crumbs.forEach((c, i) => {
    if (i > 0) bc.appendChild(el('span', { class: 'crumb-sep', text: '/' }));
    const isLast = i === crumbs.length - 1 && !searchQuery;
    bc.appendChild(el('button', {
      type: 'button',
      class: `crumb${isLast ? ' current' : ''}`,
      text: c.name,
      onclick: () => {
        searchQuery = '';
        $('fileSearch').value = '';
        selectedPaths.clear();
        updateSelectionBar();
        loadFiles(c.path);
      },
    }));
  });
  if (searchQuery) {
    bc.appendChild(el('span', { class: 'crumb-sep', text: '·' }));
    bc.appendChild(el('span', { class: 'crumb current', text: `Search: "${searchQuery}"` }));
  }
}

function updateSelectionBar() {
  const bar = $('selectionBar');
  const count = selectedPaths.size;
  show(bar, count > 0);
  $('selectionCount').textContent = `${count} selected`;
}

async function loadFiles(dirPath = currentPath) {
  if (!estado || !isLoggedIn(estado.status)) return;
  filesLoading = true;
  if (dirPath !== currentPath) {
    currentPath = dirPath;
    selectedPaths.clear();
    updateSelectionBar();
  }
  renderBreadcrumbs();
  const list = $('fileList');
  if (!filesLoaded) {
    list.textContent = '';
    list.appendChild(el('div', { class: 'empty-state' }, [
      el('div', { class: 'spinner' }),
      el('p', { text: 'Loading your Telegram drive…' }),
    ]));
  }

  let r;
  if (searchQuery) {
    r = await api.files.search(searchQuery, typeFilter);
  } else {
    r = await api.files.list(currentPath, sortBy, sortDir, typeFilter);
  }
  filesLoading = false;
  filesLoaded = true;

  if (!r || !r.ok) {
    list.textContent = '';
    list.appendChild(el('div', { class: 'empty-state' }, [
      el('h3', { text: 'Could not load files' }),
      el('p', { text: (r && r.error) || 'Please check your connection and try again.' }),
      el('button', { type: 'button', class: 'btn-secondary btn-sm', text: 'Retry', onclick: () => loadFiles(currentPath) }),
    ]));
    return;
  }

  currentItems = (r.data && r.data.items) || [];
  if (r.data && r.data.path) currentPath = r.data.path;
  renderBreadcrumbs();
  renderFileItems();
}

function renderFileItems() {
  const list = $('fileList');
  updateViewModeUI();
  list.textContent = '';

  if (!currentItems.length) {
    list.appendChild(el('div', { class: 'empty-state' }, [
      makeIcon(searchQuery ? 'file' : 'folder', 36, 1.6),
      el('h3', { text: searchQuery ? 'No matching files' : 'This folder is empty' }),
      el('p', {
        text: searchQuery
          ? 'Try another search term or switch the file filter back to All.'
          : 'Upload photos, videos, or documents straight into your private Telegram storage.',
      }),
      !searchQuery
        ? el('div', { class: 'btn-row' }, [
            el('button', { type: 'button', class: 'btn-primary btn-sm', text: 'Upload files', onclick: () => $('inputUploadAny').click() }),
            el('button', { type: 'button', class: 'btn-secondary btn-sm', text: 'New folder', onclick: createFolderFlow }),
          ])
        : null,
    ]));
    return;
  }

  for (const item of currentItems) {
    const info = iconForItem(item);
    const thumb = el('div', { class: `file-thumb ${info.cls}` });
    if (isImagePreview(item)) {
      const img = el('img', {
        src: api.files.contentUrl(item.path, false),
        alt: item.name,
        loading: 'lazy',
      });
      img.addEventListener('error', () => {
        thumb.textContent = '';
        thumb.appendChild(makeIcon(info.icon, 20));
      });
      thumb.appendChild(img);
    } else {
      thumb.appendChild(makeIcon(info.icon, 22));
    }

    const metaParts = [];
    if (item.type === 'dir') {
      metaParts.push(`${item.childCount || 0} item${item.childCount === 1 ? '' : 's'}`);
      if (item.isChannelFolder) metaParts.push('Channel');
    } else {
      metaParts.push(fmtBytes(item.size));
      if (item.encrypted) metaParts.push('Encrypted');
      else if (item.mtime) metaParts.push(fmtDate(item.mtime));
    }
    if (searchQuery && item.parent) metaParts.push(item.parent);

    const check = el('input', {
      type: 'checkbox',
      class: 'file-check',
      'aria-label': `Select ${item.name}`,
      checked: selectedPaths.has(item.path),
      onclick: (e) => {
        e.stopPropagation();
        if (check.checked) selectedPaths.add(item.path);
        else selectedPaths.delete(item.path);
        row.classList.toggle('selected', check.checked);
        updateSelectionBar();
      },
    });

    const moreBtn = el('button', {
      type: 'button',
      class: 'file-more',
      'aria-label': `More actions for ${item.name}`,
      onclick: (e) => {
        e.stopPropagation();
        openItemActions(item);
      },
    }, [makeIcon('more', 18, 2.6)]);

    const row = el('div', {
      class: `file-row${selectedPaths.has(item.path) ? ' selected' : ''}`,
      onclick: () => {
        if (selectedPaths.size > 0) {
          const next = !selectedPaths.has(item.path);
          if (next) selectedPaths.add(item.path);
          else selectedPaths.delete(item.path);
          check.checked = next;
          row.classList.toggle('selected', next);
          updateSelectionBar();
          return;
        }
        if (item.type === 'dir') {
          searchQuery = '';
          $('fileSearch').value = '';
          loadFiles(item.path);
        } else {
          openPreview(item);
        }
      },
    }, [
      check,
      thumb,
      el('div', { class: 'file-info' }, [
        el('div', { class: 'file-name', text: item.name }),
        el('div', { class: 'file-meta', text: metaParts.join(' · ') }),
      ]),
      moreBtn,
    ]);

    list.appendChild(row);
  }
}

// ---------------- Upload Queue ----------------
function renderUploadQueue() {
  const q = $('uploadQueue');
  const active = uploads.filter((u) => u.status === 'uploading' || u.status === 'error');
  show(q, active.length > 0);
  q.textContent = '';
  for (const u of active) {
    const pct = u.total > 0 ? Math.min(100, Math.round((u.loaded / u.total) * 100)) : 0;
    q.appendChild(el('div', { class: 'upload-item' }, [
      el('div', { class: 'upload-item-row' }, [
        el('b', { text: u.name }),
        el('span', { class: 'hint mono', text: u.status === 'error' ? 'Failed' : `${pct}%` }),
      ]),
      el('div', { class: 'progress-track' }, [
        el('div', { class: 'progress-fill', style: `width:${u.status === 'error' ? 100 : pct}%` }),
      ]),
      u.status === 'error'
        ? el('div', { class: 'upload-item-row' }, [
            el('span', { class: 'hint', text: u.error || 'Upload failed.' }),
            el('button', {
              type: 'button',
              class: 'text-link',
              text: 'Dismiss',
              onclick: () => {
                const idx = uploads.indexOf(u);
                if (idx >= 0) uploads.splice(idx, 1);
                renderUploadQueue();
              },
            }),
          ])
        : el('div', { class: 'upload-item-row' }, [
            el('span', { class: 'hint mono', text: `${fmtBytes(u.loaded)} / ${fmtBytes(u.total)}` }),
            el('button', {
              type: 'button',
              class: 'text-link',
              text: 'Cancel',
              onclick: () => {
                if (u.controller && typeof u.controller.cancel === 'function') u.controller.cancel();
              },
            }),
          ]),
    ]));
  }
}

async function uploadFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;
  const targetDir = currentPath;
  for (const file of files) {
    const controller = { cancel: null };
    const entry = {
      id: uploadSeq++,
      name: file.name || 'file',
      loaded: 0,
      total: file.size || 0,
      status: 'uploading',
      error: null,
      controller,
    };
    uploads.unshift(entry);
    renderUploadQueue();
    const r = await api.files.upload(targetDir, file, (loaded, total) => {
      entry.loaded = loaded;
      entry.total = total || entry.total;
      renderUploadQueue();
    }, false, controller);
    if (r && r.ok) {
      entry.status = 'done';
      toast(`Uploaded ${entry.name}`);
      renderUploadQueue();
      loadFiles(currentPath);
    } else if (r && r.cancelled) {
      const idx = uploads.indexOf(entry);
      if (idx >= 0) uploads.splice(idx, 1);
      toast(`Cancelled ${entry.name}`);
      renderUploadQueue();
    } else {
      entry.status = 'error';
      entry.error = (r && r.error) || 'Upload failed.';
      toast(entry.error, true);
      renderUploadQueue();
    }
  }
}

// ---------------- File & Folder Actions ----------------
async function createFolderFlow() {
  const name = await promptSheet({
    title: 'New folder',
    label: 'Folder name',
    placeholder: 'e.g. Photos 2026',
    confirmText: 'Create',
  });
  if (!name) return;
  const r = await api.files.mkdir(currentPath, name);
  if (r && r.ok) {
    toast(`Created "${name}"`);
    loadFiles(currentPath);
  } else {
    toast((r && r.error) || 'Could not create folder.', true);
  }
}

async function renameItemFlow(item) {
  const newName = await promptSheet({
    title: 'Rename',
    label: item.type === 'dir' ? 'New folder name' : 'New file name',
    value: item.name,
    confirmText: 'Rename',
  });
  if (!newName || newName === item.name) return;
  const r = await api.files.rename(item.path, newName);
  if (r && r.ok) {
    toast('Renamed.');
    loadFiles(currentPath);
  } else {
    toast((r && r.error) || 'Could not rename.', true);
  }
}

async function deleteItemsFlow(items) {
  if (!items.length) return;
  const hasChannel = items.some((it) => it.isChannelFolder);
  const title = items.length === 1 ? `Delete "${items[0].name}"?` : `Delete ${items.length} items?`;
  const message = hasChannel
    ? 'Channel folders are removed from this drive view while keeping the private Telegram channel intact. Files inside regular folders will be deleted.'
    : 'This removes the selected item(s) from your TeleToDrive index and deletes unreferenced uploaded messages.';
  const ok = await confirmSheet({ title, message, confirmText: 'Delete', danger: true });
  if (!ok) return;
  const r = await api.files.remove(items.map((i) => i.path));
  if (r && r.ok) {
    selectedPaths.clear();
    updateSelectionBar();
    toast(`Deleted ${r.data.deleted} item(s).`);
    loadFiles(currentPath);
  } else {
    toast((r && r.error) || 'Delete failed.', true);
  }
}

async function pickFolderSheet(title, confirmText, onPick) {
  let browsePath = '/';
  const listBox = el('div', { class: 'list-box' });
  const pathLabel = el('p', { class: 'hint mono', text: browsePath });

  async function renderPicker() {
    pathLabel.textContent = browsePath;
    listBox.textContent = '';
    listBox.appendChild(el('p', { class: 'empty-msg', text: 'Loading folders…' }));
    const r = await api.files.list(browsePath, 'name', 'asc', 'all');
    listBox.textContent = '';
    if (browsePath !== '/') {
      const up = browsePath.split('/').slice(0, -1).join('/') || '/';
      listBox.appendChild(el('button', {
        type: 'button',
        class: 'sheet-action',
        onclick: () => { browsePath = up; renderPicker(); },
      }, [makeIcon('folder', 18), el('span', { text: '.. (Parent folder)' })]));
    }
    const dirs = ((r && r.ok && r.data && r.data.items) || []).filter((it) => it.type === 'dir');
    if (!dirs.length) {
      listBox.appendChild(el('p', { class: 'empty-msg', text: 'No subfolders here.' }));
    }
    for (const d of dirs) {
      listBox.appendChild(el('button', {
        type: 'button',
        class: 'sheet-action',
        onclick: () => { browsePath = d.path; renderPicker(); },
      }, [makeIcon('folder', 18), el('span', { text: d.name })]));
    }
  }

  openSheet({
    title,
    bodyNodes: [pathLabel, listBox],
    footerNodes: [
      el('button', { type: 'button', class: 'btn-secondary', text: 'Cancel', onclick: closeSheet }),
      el('button', { type: 'button', class: 'btn-primary', text: confirmText, onclick: () => { closeSheet(); onPick(browsePath); } }),
    ],
  });
  renderPicker();
}

function moveOrCopyFlow(item, isCopy) {
  pickFolderSheet(isCopy ? `Copy "${item.name}" to…` : `Move "${item.name}" to…`, isCopy ? 'Copy here' : 'Move here', async (destDir) => {
    if (isCopy) {
      const r = await api.files.copy(item.path, destDir);
      if (r && r.ok) { toast(`Copied to ${destDir}`); loadFiles(currentPath); }
      else toast((r && r.error) || 'Copy failed.', true);
    } else {
      const dest = destDir === '/' ? `/${item.name}` : `${destDir}/${item.name}`;
      if (dest === item.path) return;
      const r = await api.files.rename(item.path, null, dest, false);
      if (r && r.ok) { toast(`Moved to ${destDir}`); loadFiles(currentPath); }
      else toast((r && r.error) || 'Move failed.', true);
    }
  });
}

async function shareItem(item) {
  const url = new URL(api.files.contentUrl(item.path, false), window.location.origin).toString();
  if (window.TeleToDriveNative && typeof window.TeleToDriveNative.shareText === 'function') {
    window.TeleToDriveNative.shareText(item.name, `${item.name} on TeleToDrive`, url);
    return;
  }
  if (!navigator.share) {
    toast('Share is not supported on this browser. Use Download instead.');
    return;
  }
  try {
    await navigator.share({ title: item.name, text: `${item.name} on TeleToDrive`, url });
  } catch (e) {
    if (e && e.name !== 'AbortError') toast('Could not share file.', true);
  }
}

function openItemActions(item) {
  const actions = [];
  if (item.type === 'dir') {
    actions.push(sheetActionRow('folder', 'Open folder', () => loadFiles(item.path)));
  } else {
    actions.push(sheetActionRow('eye', 'Preview', () => openPreview(item)));
    actions.push(el('a', {
      class: 'sheet-action',
      href: api.files.contentUrl(item.path, true),
      download: item.name,
      onclick: () => closeSheet(),
    }, [makeIcon('download', 19), el('span', { text: 'Download' })]));
    if (navigator.share) {
      actions.push(sheetActionRow('share', 'Share', () => shareItem(item)));
    }
  }
  actions.push(sheetActionRow('edit', 'Rename', () => renameItemFlow(item)));
  actions.push(sheetActionRow('move', 'Move to…', () => moveOrCopyFlow(item, false)));
  actions.push(sheetActionRow('copy', 'Copy to…', () => moveOrCopyFlow(item, true)));
  actions.push(sheetActionRow('trash', 'Delete', () => deleteItemsFlow([item]), true));

  openSheet({ title: item.name, bodyNodes: actions });
}

function openFabSheet() {
  openSheet({
    title: 'Add to TeleToDrive',
    bodyNodes: [
      sheetActionRow('upload', 'Upload files', () => $('inputUploadAny').click()),
      sheetActionRow('imagePlus', 'Upload photos & videos', () => $('inputUploadMedia').click()),
      sheetActionRow('folderPlus', 'New folder', createFolderFlow),
    ],
  });
}

// ---------------- Fullscreen Media Preview ----------------
function closePreview() {
  const stage = $('previewStage');
  stage.textContent = '';
  previewItem = null;
  show($('previewBackdrop'), false);
}

async function openPreview(item) {
  previewItem = item;
  $('previewTitle').textContent = item.name;
  $('previewSub').textContent = `${fmtBytes(item.size)}${item.encrypted ? ' · Encrypted' : ''}`;
  $('previewDownload').href = api.files.contentUrl(item.path, true);
  $('previewDownload').setAttribute('download', item.name);
  show($('previewShare'), !!navigator.share);

  const stage = $('previewStage');
  stage.textContent = '';
  show($('previewBackdrop'), true);

  if (item.encrypted && !(estado && estado.cifra && estado.cifra.desbloqueada)) {
    stage.appendChild(el('div', { class: 'empty-state' }, [
      makeIcon('lock', 40, 1.6),
      el('h3', { text: 'Encrypted file' }),
      el('p', { text: 'Unlock your encryption password in Settings to preview or download this file.' }),
      el('button', {
        type: 'button',
        class: 'btn-primary btn-sm',
        text: 'Go to Settings',
        onclick: () => { closePreview(); irPara('settings'); },
      }),
    ]));
    return;
  }

  const url = api.files.contentUrl(item.path, false);

  if (isImagePreview(item)) {
    stage.appendChild(el('img', { src: url, alt: item.name }));
    return;
  }
  if (isVideoPreview(item)) {
    stage.appendChild(el('video', { src: url, controls: true, playsinline: true, preload: 'metadata' }));
    return;
  }
  if (isAudioPreview(item)) {
    stage.appendChild(el('audio', { src: url, controls: true, preload: 'metadata' }));
    return;
  }
  if (item.ext === '.pdf') {
    stage.appendChild(el('iframe', { src: url, title: item.name }));
    return;
  }
  if (isTextPreview(item) && item.size <= 512 * 1024) {
    const pre = el('pre', { class: 'preview-text', text: 'Loading preview…' });
    stage.appendChild(pre);
    try {
      const res = await fetch(url, { credentials: 'same-origin' });
      const text = await res.text();
      pre.textContent = text.length > 262144 ? text.slice(0, 262144) + '\n\n… (truncated — download for full file)' : text;
    } catch {
      pre.textContent = 'Could not load text preview. Use Download instead.';
    }
    return;
  }

  stage.appendChild(el('div', { class: 'empty-state' }, [
    makeIcon(iconForItem(item).icon, 42, 1.5),
    el('h3', { text: item.name }),
    el('p', { text: `${fmtBytes(item.size)} · Preview isn't available for this file type.` }),
    el('a', { class: 'btn-primary btn-sm', href: api.files.contentUrl(item.path, true), download: item.name, text: 'Download file' }),
  ]));
}

// ---------------- Sync View ----------------
function renderSync(sy) {
  const txt = sy.rodando
    ? (sy.progresso && sy.progresso.chat
        ? `Syncing ${sy.progresso.chat} (${sy.progresso.feitos || 0}/${sy.progresso.total || 0}) — ${sy.progresso.novos || 0} new file(s)`
        : 'Syncing…')
    : (sy.ultimo
        ? `Last synced ${fmtRelative(sy.ultimo)}. ${sy.marcadas || 0} chat(s) selected.`
        : (sy.marcadas ? `${sy.marcadas} chat(s) selected. Tap "Sync now" to import files.` : 'Select chats below and tap "Sync now".'));
  $('syncStatus').textContent = txt;
  show($('syncBarra'), !!sy.rodando);
  $('btSincronizar').disabled = !!sy.rodando;

  if (document.activeElement !== $('syncIntervalo') && document.activeElement !== $('syncHorario')) {
    $('optSyncAuto').checked = !!sy.auto;
    $('syncModo').value = sy.modo || 'intervalo';
    $('syncIntervalo').value = String(sy.intervaloMin || 15);
    $('syncHorario').value = sy.horario || '03:00';
    atualizarAgendaUI();
  }

  $('syncProxima').textContent = !sy.auto
    ? 'Automatic sync is off.'
    : !sy.marcadas
      ? 'Select at least one chat below to enable automatic sync.'
      : sy.proxima
        ? `Next automatic sync in ${fmtDuration(Math.max(0, sy.proxima - Date.now()))}.`
        : 'Waiting for first sync.';

  renderPastas(sy.pastas || []);
}

function atualizarAgendaUI() {
  const daily = $('syncModo').value === 'horario';
  show($('lblIntervalo'), !daily);
  show($('lblHorario'), daily);
}

function renderPastas(pastas) {
  const box = $('listaPastas');
  box.textContent = '';
  if (!pastas.length) {
    box.appendChild(el('p', { class: 'empty-msg', text: 'No channel folders yet. Create a folder in Files or a private channel on Telegram.' }));
    return;
  }
  for (const p of pastas) {
    const btn = p.off
      ? el('button', {
          type: 'button',
          class: 'btn-primary btn-sm',
          text: 'Bring back',
          onclick: async (e) => {
            await runAction(e.currentTarget, () => api.reativarPasta(p.key), 'Folder restored.');
          },
        })
      : el('button', {
          type: 'button',
          class: 'btn-secondary btn-sm',
          text: 'Remove',
          onclick: async (e) => {
            const ok = await confirmSheet({
              title: `Remove "${p.path}" from list?`,
              message: 'The Telegram channel stays untouched. You can bring it back anytime.',
              confirmText: 'Remove',
            });
            if (!ok) return;
            await runAction(e.currentTarget, () => api.esquecerPasta(p.key), 'Removed from list.');
          },
        });
    box.appendChild(el('div', { class: 'chat-row' }, [
      makeIcon('folder', 20),
      el('div', { class: 'chat-row-info' }, [
        el('span', { class: 'chat-row-title', text: p.path || p.title }),
        el('span', { class: 'chat-row-meta', text: `Channel: ${p.title || '—'}${p.off ? ' · Hidden' : ''}` }),
      ]),
      btn,
    ]));
  }
}

async function carregarConversas() {
  convsCarregando = true;
  convsErr = null;
  renderConversas();
  const r = await api.conversas();
  convsCarregando = false;
  if (r && r.ok) convs = r.data || [];
  else convsErr = (r && r.error) || 'Could not load chats.';
  renderConversas();
}

function renderConversas() {
  const box = $('listaConv');
  box.textContent = '';
  if (convsCarregando) {
    box.appendChild(el('p', { class: 'empty-msg', text: 'Loading your Telegram chats…' }));
    return;
  }
  if (convsErr) {
    box.appendChild(el('p', { class: 'empty-msg', text: convsErr }));
    box.appendChild(el('button', { type: 'button', class: 'btn-secondary btn-sm', text: 'Retry', onclick: carregarConversas }));
    return;
  }
  if (!convs || !convs.length) {
    box.appendChild(el('p', { class: 'empty-msg', text: 'No chats found.' }));
    return;
  }
  const f = filtroConv.trim().toLowerCase();
  const filtered = f ? convs.filter((c) => String(c.title || '').toLowerCase().includes(f)) : convs;
  if (!filtered.length) {
    box.appendChild(el('p', { class: 'empty-msg', text: 'No chats match your filter.' }));
    return;
  }
  for (const c of filtered) {
    const cb = el('input', {
      type: 'checkbox',
      checked: !!c.on,
      onchange: () => { c.on = cb.checked; },
    });
    box.appendChild(el('label', { class: 'chat-row' }, [
      cb,
      el('div', { class: 'chat-row-info' }, [
        el('span', { class: 'chat-row-title', text: c.title || 'Chat' }),
        el('span', { class: 'chat-row-meta', text: c.kind || 'chat' }),
      ]),
    ]));
  }
}

// ---------------- Settings View ----------------
function renderSettings(s) {
  // Encryption vault
  const cf = s.cifra || {};
  $('cifraStatus').textContent = cf.ligado
    ? 'On — future uploads are encrypted with AES-256 before leaving for Telegram.'
    : cf.precisaSenha
      ? 'Locked — enter your encryption password to unlock existing encrypted files.'
      : cf.desbloqueada
        ? 'Unlocked — future uploads are unencrypted unless toggled on below.'
        : 'Off — files are uploaded as standard Telegram documents.';
  show($('cifraNova'), !cf.existe);
  show($('cifraDesbloq'), !!cf.precisaSenha);
  show($('cifraAtiva'), !!cf.desbloqueada);
  $('optCifrar').checked = !!cf.ligado;

  // API key info (never exposes hash)
  const ak = s.apiKey || {};
  $('chaveStatus').textContent = ak.source === 'user'
    ? `Using your own API key (api_id ${ak.apiId}).`
    : 'Enter your own api_id and api_hash from my.telegram.org.';
  show($('btLimparChave'), ak.source === 'user');

  // Cache info
  if (s.previas) {
    $('infoPrevias').textContent = `Cache using ${fmtBytes(s.previas.bytes || 0)} across ${s.previas.arquivos || 0} cached previews.`;
  }

  // User summary
  if (s.user) {
    const name = s.user.name || 'Telegram user';
    const handle = s.user.username ? ` (@${s.user.username})` : '';
    $('settingsUserSummary').textContent = `Signed in as ${name}${handle}.`;
  }
}

async function carregarOpcoes() {
  const r = await api.opcoes();
  if (!r || !r.ok || !r.data) return;
  opcoesCarregadas = true;
  $('optPrevias').value = String(r.data.cachePreviasMB ?? 1024);
}

// ---------------- API Key Save Helper ----------------
async function salvarChave({ id, hash, btn, errBox, onSuccess }) {
  const cleanId = String(id || '').trim();
  const cleanHash = String(hash || '').trim().toLowerCase();
  setInlineError(errBox, '');

  if (!/^\d{5,12}$/.test(cleanId)) {
    const msg = 'API ID must be 5 to 12 digits (from my.telegram.org).';
    setInlineError(errBox, msg);
    if (!errBox) toast(msg, true);
    return false;
  }
  if (!/^[0-9a-f]{32}$/.test(cleanHash)) {
    const msg = 'API Hash must be 32 hexadecimal characters (0-9, a-f).';
    setInlineError(errBox, msg);
    if (!errBox) toast(msg, true);
    return false;
  }

  const origText = btn ? btn.textContent : '';
  if (btn) { btn.disabled = true; btn.textContent = 'Checking with Telegram…'; }
  try {
    const v = await api.validarChaveApi(cleanId, cleanHash);
    if (!v || !v.ok) {
      const msg = (v && v.error) || 'Telegram rejected this API key.';
      setInlineError(errBox, msg);
      if (!errBox) toast(msg, true);
      return false;
    }
    const s = await api.salvarChaveApi(cleanId, cleanHash);
    if (!s || !s.ok) {
      const msg = (s && s.error) || 'Could not save API key.';
      setInlineError(errBox, msg);
      if (!errBox) toast(msg, true);
      return false;
    }
    toast('API key verified and saved.');
    if (onSuccess) onSuccess();
    return true;
  } catch (e) {
    const msg = (e && e.message) || 'Could not verify API key.';
    setInlineError(errBox, msg);
    if (!errBox) toast(msg, true);
    return false;
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = origText; }
  }
}

// ---------------- Event Bindings ----------------
function bindEvents() {
  // PWA & network
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    updateInstallUI();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    updateInstallUI();
    toast('TeleToDrive installed!');
  });
  window.addEventListener('online', updateOnlineBanner);
  window.addEventListener('offline', updateOnlineBanner);
  $('btInstallTop').addEventListener('click', triggerInstall);
  $('btInstallSettings').addEventListener('click', triggerInstall);

  // Navigation
  document.querySelectorAll('.desk-link, .tab-btn').forEach((b) => {
    b.addEventListener('click', () => irPara(b.dataset.tela));
  });
  $('brandHome').addEventListener('click', (e) => {
    e.preventDefault();
    if (estado && isLoggedIn(estado.status)) {
      searchQuery = '';
      $('fileSearch').value = '';
      irPara('files');
      loadFiles('/');
    }
  });
  $('btUserTop').addEventListener('click', () => irPara('settings'));

  // Auth: API key step
  $('btToggleHashLogin').addEventListener('click', () => {
    const inp = $('apiHashLogin');
    const isPass = inp.type === 'password';
    inp.type = isPass ? 'text' : 'password';
    const btn = $('btToggleHashLogin');
    btn.textContent = '';
    btn.appendChild(makeIcon(isPass ? 'eyeOff' : 'eye', 18));
  });
  $('btSalvarChaveLogin').addEventListener('click', () => {
    salvarChave({
      id: $('apiIdLogin').value,
      hash: $('apiHashLogin').value,
      btn: $('btSalvarChaveLogin'),
      errBox: $('erroChave'),
      onSuccess: () => {
        editandoChave = false;
        qrPedido = false;
        $('apiHashLogin').value = '';
        if (estado) render({ ...estado, hasApi: true, apiKey: { source: 'user', apiId: $('apiIdLogin').value.trim() } });
      },
    });
  });
  $('btCancelarChave').addEventListener('click', () => {
    editandoChave = false;
    qrPedido = false;
    setInlineError($('erroChave'), '');
    if (estado) render(estado);
  });
  $('btTrocarChave').addEventListener('click', () => {
    api.qrCancelar().catch(() => {});
    qrPedido = false;
    editandoChave = true;
    setInlineError($('erroChave'), '');
    if (estado) render(estado);
  });

  // Auth: Reconnecting
  $('btOutraConta').addEventListener('click', async () => {
    await api.pararReconexao();
    await api.sair();
    filesLoaded = false;
    convs = null;
    qrPedido = false;
  });

  // Auth: Tabs (QR vs Phone)
  document.querySelectorAll('.seg-btn').forEach((b) => {
    b.addEventListener('click', () => {
      const next = b.dataset.aba;
      if (next === abaLogin) return;
      abaLogin = next;
      if (next !== 'qr') {
        api.qrCancelar().catch(() => {});
        qrPedido = false;
      }
      if (estado) renderSignInSteps(estado);
    });
  });
  $('btRefreshQr').addEventListener('click', async () => {
    await api.qrCancelar().catch(() => {});
    qrPedido = false;
    $('qrImg').removeAttribute('src');
    show($('qrImg'), false);
    show($('qrCarregando'), true);
    if (estado) renderSignInSteps({ ...estado, qr: null });
  });

  // Auth: Phone flow
  $('tel').addEventListener('input', () => {
    $('telPrevia').textContent = fmtPhonePreview($('tel').value);
  });
  $('btCodigo').addEventListener('click', async () => {
    setInlineError($('erroTel'), '');
    const phone = $('tel').value.trim();
    if (!phone) { setInlineError($('erroTel'), 'Enter your Telegram phone number with country code.'); return; }
    $('btCodigo').disabled = true;
    const r = await api.enviarCodigo(phone);
    $('btCodigo').disabled = false;
    if (!r || !r.ok) setInlineError($('erroTel'), (r && r.error) || 'Could not send verification code.');
  });
  $('btEntrar').addEventListener('click', async () => {
    setInlineError($('erroCod'), '');
    const code = $('cod').value.trim();
    if (!code) { setInlineError($('erroCod'), 'Enter the verification code.'); return; }
    $('btEntrar').disabled = true;
    const r = await api.entrar(code);
    $('btEntrar').disabled = false;
    if (!r || !r.ok) setInlineError($('erroCod'), (r && r.error) || 'Wrong verification code.');
  });
  $('btVoltarTel').addEventListener('click', async () => {
    await api.sair();
    setInlineError($('erroCod'), '');
    $('cod').value = '';
  });
  $('btSenha').addEventListener('click', async () => {
    setInlineError($('erroSenha'), '');
    const pw = $('senha').value;
    if (!pw) { setInlineError($('erroSenha'), 'Enter your two-step verification password.'); return; }
    $('btSenha').disabled = true;
    const r = await api.senha(pw);
    $('btSenha').disabled = false;
    if (!r || !r.ok) setInlineError($('erroSenha'), (r && r.error) || 'Wrong password.');
  });

  // Files Explorer controls
  const doSearch = debounce(() => {
    searchQuery = $('fileSearch').value.trim();
    loadFiles(currentPath);
  }, 260);
  $('fileSearch').addEventListener('input', doSearch);

  $('fileSort').addEventListener('change', () => {
    const val = $('fileSort').value;
    sortBy = val;
    sortDir = val === 'name' ? 'asc' : 'desc';
    loadFiles(currentPath);
  });

  $('btViewMode').addEventListener('click', () => {
    viewMode = viewMode === 'list' ? 'grid' : 'list';
    try { localStorage.setItem('ttd_view_mode', viewMode); } catch {}
    renderFileItems();
  });

  document.querySelectorAll('.filter-btn').forEach((b) => {
    b.addEventListener('click', () => {
      typeFilter = b.dataset.type || 'all';
      document.querySelectorAll('.filter-btn').forEach((x) => x.classList.toggle('ativo', x === b));
      loadFiles(currentPath);
    });
  });

  $('btNewFolderDesk').addEventListener('click', createFolderFlow);
  $('btUploadDesk').addEventListener('click', () => $('inputUploadAny').click());
  $('btFab').addEventListener('click', openFabSheet);
  $('inputUploadAny').addEventListener('change', (e) => { uploadFiles(e.target.files); e.target.value = ''; });
  $('inputUploadMedia').addEventListener('change', (e) => { uploadFiles(e.target.files); e.target.value = ''; });

  $('btGoUnlock').addEventListener('click', () => irPara('settings'));

  $('btSelectCancel').addEventListener('click', () => {
    selectedPaths.clear();
    updateSelectionBar();
    renderFileItems();
  });
  $('btBulkDelete').addEventListener('click', () => {
    const targets = currentItems.filter((it) => selectedPaths.has(it.path));
    deleteItemsFlow(targets);
  });

  // Drag & drop upload
  const dz = $('dropZone');
  dz.addEventListener('dragenter', (e) => {
    e.preventDefault();
    dragDepth++;
    show($('dropOverlay'), true);
  });
  dz.addEventListener('dragover', (e) => e.preventDefault());
  dz.addEventListener('dragleave', () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (!dragDepth) show($('dropOverlay'), false);
  });
  dz.addEventListener('drop', (e) => {
    e.preventDefault();
    dragDepth = 0;
    show($('dropOverlay'), false);
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
      uploadFiles(e.dataTransfer.files);
    }
  });

  // Sync controls
  $('btSincronizar').addEventListener('click', (e) => runAction(e.currentTarget, () => api.sincronizar(), 'Sync started.'));
  $('btBuscar').addEventListener('click', (e) => runAction(e.currentTarget, () => api.buscarMudancas(), 'Checked for changes.'));
  $('syncModo').addEventListener('change', atualizarAgendaUI);
  $('btSalvarAgenda').addEventListener('click', (e) => runAction(e.currentTarget, () => api.salvarSync({
    auto: $('optSyncAuto').checked,
    modo: $('syncModo').value,
    intervaloMin: Number($('syncIntervalo').value) || 15,
    horario: $('syncHorario').value || '03:00',
  }), 'Schedule saved.'));
  $('filtroConv').addEventListener('input', () => { filtroConv = $('filtroConv').value; renderConversas(); });
  $('btMarcarMeus').addEventListener('click', () => {
    if (!convs) return;
    convs.forEach((c) => { c.on = c.kind === 'salvos' || c.kind === 'criado'; });
    renderConversas();
  });
  $('btDesmarcar').addEventListener('click', () => {
    if (!convs) return;
    convs.forEach((c) => { c.on = false; });
    renderConversas();
  });
  $('btSalvarConv').addEventListener('click', (e) => {
    if (!convs) return;
    runAction(e.currentTarget, () => api.salvarSync({ conversas: convs }), 'Chat selection saved.');
  });

  // Activity controls
  $('btBackupActivity').addEventListener('click', (e) => runAction(e.currentTarget, () => api.backup(), 'Index backed up to Telegram.'));

  // Settings controls
  $('btCifraLigar').addEventListener('click', (e) => {
    const s1 = $('cifraSenha1').value;
    const s2 = $('cifraSenha2').value;
    if (s1.length < 6) return toast('Use a password with at least 6 characters.', true);
    if (s1 !== s2) return toast('Passwords do not match.', true);
    runAction(e.currentTarget, () => api.cifraLigar(s1), 'Encryption turned on.').then(() => {
      $('cifraSenha1').value = '';
      $('cifraSenha2').value = '';
    });
  });
  $('btCifraDesbloq').addEventListener('click', (e) => {
    const pw = $('cifraSenhaDesbloq').value;
    if (!pw) return toast('Enter your encryption password.', true);
    runAction(e.currentTarget, () => api.cifraDesbloquear(pw), 'Encrypted files unlocked.').then(() => {
      $('cifraSenhaDesbloq').value = '';
      if (filesLoaded) loadFiles(currentPath);
    });
  });
  $('optCifrar').addEventListener('change', async () => {
    const want = $('optCifrar').checked;
    if (want) {
      const r = await api.cifraLigar('');
      if (!r || !r.ok) {
        $('optCifrar').checked = false;
        toast((r && r.error) || 'Could not enable encryption.', true);
      } else toast('Future uploads will be encrypted.');
    } else {
      await api.cifraDesligar();
      toast('Future uploads will not be encrypted.');
    }
  });
  $('btCifraTrocar').addEventListener('click', (e) => {
    const cur = $('cifraAtual').value;
    const n1 = $('cifraNova1').value;
    const n2 = $('cifraNova2').value;
    if (n1.length < 6) return toast('New password must be at least 6 characters.', true);
    if (n1 !== n2) return toast('New passwords do not match.', true);
    runAction(e.currentTarget, () => api.cifraTrocar(cur, n1), 'Encryption password updated.').then(() => {
      $('cifraAtual').value = '';
      $('cifraNova1').value = '';
      $('cifraNova2').value = '';
    });
  });

  $('btSalvarChave').addEventListener('click', async () => {
    const ok = await confirmSheet({
      title: 'Change Telegram API key?',
      message: 'Changing your API key signs you out so you can reconnect cleanly with the new key.',
      confirmText: 'Verify & Save',
    });
    if (!ok) return;
    await salvarChave({
      id: $('apiId').value,
      hash: $('apiHash').value,
      btn: $('btSalvarChave'),
      onSuccess: () => {
        $('apiHash').value = '';
        filesLoaded = false;
        convs = null;
        qrPedido = false;
      },
    });
  });
  $('btLimparChave').addEventListener('click', async (e) => {
    const ok = await confirmSheet({
      title: 'Reset API key?',
      message: 'This clears your saved API key and signs you out of this workspace.',
      confirmText: 'Reset key',
      danger: true,
    });
    if (!ok) return;
    await runAction(e.currentTarget, () => api.limparChaveApi(), 'API key cleared.');
    filesLoaded = false;
    convs = null;
    qrPedido = false;
  });

  $('btSalvarOpc').addEventListener('click', (e) => runAction(e.currentTarget, () => api.salvarOpcoes({
    cachePreviasMB: Number($('optPrevias').value) || 0,
  }), 'Preferences saved.'));
  $('btLimparPrevias').addEventListener('click', (e) => runAction(e.currentTarget, () => api.limparPrevias(), 'Preview cache cleared.'));
  $('btBackup').addEventListener('click', (e) => runAction(e.currentTarget, () => api.backup(), 'Index saved to Telegram.'));
  $('btSair').addEventListener('click', async (e) => {
    const ok = await confirmSheet({
      title: 'Sign out of TeleToDrive?',
      message: 'Your files remain safely stored in your Telegram channels. You can sign back in anytime.',
      confirmText: 'Sign out',
      danger: true,
    });
    if (!ok) return;
    await runAction(e.currentTarget, () => api.sair(), 'Signed out.');
    filesLoaded = false;
    currentPath = '/';
    currentItems = [];
    selectedPaths.clear();
    convs = null;
    qrPedido = false;
  });

  // Modals
  $('sheetClose').addEventListener('click', closeSheet);
  $('sheetBackdrop').addEventListener('click', (e) => {
    if (e.target === $('sheetBackdrop')) closeSheet();
  });
  $('previewClose').addEventListener('click', closePreview);
  $('previewShare').addEventListener('click', () => { if (previewItem) shareItem(previewItem); });
  $('previewMore').addEventListener('click', () => { if (previewItem) openItemActions(previewItem); });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!$('previewBackdrop').classList.contains('oculto')) closePreview();
      else if (!$('sheetBackdrop').classList.contains('oculto')) closeSheet();
    }
  });

  // Native Android Kotlin WebView bridge integration
  const nativeBridge = window.TeleToDriveNative;
  if (nativeBridge) {
    const serverBtn = $('btNativeServerSettings');
    if (serverBtn && typeof nativeBridge.openServerSettings === 'function') {
      show(serverBtn, true);
      serverBtn.addEventListener('click', () => nativeBridge.openServerSettings());
    }
    const devBtn = $('btDevPortfolio');
    if (devBtn && typeof nativeBridge.openExternal === 'function') {
      devBtn.addEventListener('click', (e) => {
        e.preventDefault();
        nativeBridge.openExternal('https://omor.is-a.dev');
      });
    }
    document.querySelectorAll('.dev-inline-link').forEach((link) => {
      if (typeof nativeBridge.openExternal === 'function') {
        link.addEventListener('click', (e) => {
          e.preventDefault();
          nativeBridge.openExternal('https://omor.is-a.dev');
        });
      }
    });
  }
}

// Called by Android MainActivity.kt on back gesture/button
window.__ttdHandleBack = function () {
  if (!$('previewBackdrop').classList.contains('oculto')) {
    closePreview();
    return true;
  }
  if (!$('sheetBackdrop').classList.contains('oculto')) {
    closeSheet();
    return true;
  }
  if (estado && isLoggedIn(estado.status)) {
    if (telaAtual === 'files') {
      if (selectedPaths.size > 0) {
        selectedPaths.clear();
        updateSelectionBar();
        renderFileItems();
        return true;
      }
      if (searchQuery) {
        searchQuery = '';
        $('fileSearch').value = '';
        loadFiles(currentPath);
        return true;
      }
      if (currentPath !== '/') {
        const up = currentPath.split('/').slice(0, -1).join('/') || '/';
        loadFiles(up);
        return true;
      }
    } else {
      irPara('files');
      return true;
    }
  }
  return false;
};

// ---------------- Boot ----------------
async function init() {
  bindEvents();
  registerServiceWorker();
  updateOnlineBanner();
  updateInstallUI();

  api.aoMudarEstado((s) => render(s));
  api.aoErro((msg) => {
    qrPedido = false;
    toast(msg || 'An error occurred.', true);
  });

  const initial = await api.estado();
  if (initial && initial.ok && initial.data) {
    render(initial.data);
  } else {
    toast((initial && initial.error) || 'Could not reach TeleToDrive server.', true);
  }
}

init();

export { render, salvarChave };
