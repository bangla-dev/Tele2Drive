'use strict';
const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { Engine } = require('./src/engine');
const { validarChave } = require('./src/telegram');
const { norm, parentOf, baseOf, keyOf } = require('./src/index-store');
const { categoria, nomeSeguro } = require('./src/sync');
const { PART_SIZE } = require('./src/webdav');
const { winfspInstalled } = require('./src/mount');
const atualizacao = require('./src/atualizacao');
const pkg = require('./package.json');

const APP_NAME = 'TeleToDrive';
const PACKAGE_NAME = 'com.teletodrive.app';
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const VERSAO = pkg.version || '1.0.0';
const SESSION_COOKIE = 'ttd_sid';
const WS_ID_RE = /^[0-9a-f]{48}$/;
const SECRET_KEYS = ['apiHash', 'session', 'chaveCifra'];

const dataRoot = process.env.TELETODRIVE_DATA_DIR
  ? path.resolve(process.env.TELETODRIVE_DATA_DIR)
  : process.env.TELE2DRIVE_DATA_DIR
    ? path.resolve(process.env.TELE2DRIVE_DATA_DIR)
    : path.join(__dirname, '.teletodrive-data');
const workspacesRoot = path.join(dataRoot, 'workspaces');
fs.mkdirSync(workspacesRoot, { recursive: true });

const rclonePath = path.join(__dirname, 'vendor', 'rclone.exe');

// Safe MIME map for previews and streaming
const MIME_MAP = {
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.log': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.srt': 'text/plain; charset=utf-8',
  '.ass': 'text/plain; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.bmp': 'image/bmp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.mkv': 'video/x-matroska',
  '.avi': 'video/x-msvideo',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.ogg': 'audio/ogg',
  '.oga': 'audio/ogg',
  '.opus': 'audio/opus',
  '.wav': 'audio/wav',
  '.flac': 'audio/flac',
  '.pdf': 'application/pdf',
  '.zip': 'application/zip',
  '.rar': 'application/vnd.rar',
  '.7z': 'application/x-7z-compressed',
  '.tar': 'application/x-tar',
  '.gz': 'application/gzip',
  '.apk': 'application/vnd.android.package-archive',
};

// Formats that must NEVER render inline to prevent stored XSS
const INLINE_SAFE_EXT = new Set([
  '.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.avif', '.ico',
  '.mp4', '.m4v', '.webm', '.mov', '.mp3', '.m4a', '.aac', '.ogg', '.oga', '.opus', '.wav', '.flac',
  '.pdf', '.txt', '.md', '.csv', '.log', '.json', '.srt', '.ass',
]);

function safeContentDisposition(filename, forceAttachment) {
  const clean = String(filename || 'file').replace(/[\r\n"\\]/g, '_');
  const encoded = encodeURIComponent(clean).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
  const mode = forceAttachment ? 'attachment' : 'inline';
  return `${mode}; filename="${clean.replace(/[^\x20-\x7e]/g, '_')}"; filename*=UTF-8''${encoded}`;
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of String(header).split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    try { out[k] = decodeURIComponent(v); } catch { out[k] = v; }
  }
  return out;
}

function isHttpsRequest(req) {
  if (req.secure) return true;
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  return proto === 'https';
}

function setSessionCookie(req, res, sid) {
  const parts = [
    `${SESSION_COOKIE}=${sid}`,
    'Path=/',
    'HttpOnly',
    'Max-Age=31536000',
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function extractWorkspaceId(req) {
  const auth = String(req.headers.authorization || '');
  if (auth.startsWith('Bearer ')) {
    const tok = auth.slice(7).trim();
    if (WS_ID_RE.test(tok)) return { id: tok, fromCookie: false };
  }
  const cookies = parseCookies(req.headers.cookie);
  const c = cookies[SESSION_COOKIE];
  if (c && WS_ID_RE.test(c)) return { id: c, fromCookie: true };
  return null;
}

function isSameOrigin(req) {
  if (req.headers['x-requested-with'] === APP_NAME) return true;
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const fwdHost = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim().toLowerCase();
    const host = String(req.headers.host || '').toLowerCase();
    return originHost === fwdHost || originHost === host;
  } catch {
    return false;
  }
}

function resolveWorkspaceDir(wsId) {
  if (!WS_ID_RE.test(wsId)) throw new Error('Invalid workspace ID');
  const dir = path.resolve(workspacesRoot, wsId);
  if (!dir.startsWith(workspacesRoot + path.sep)) throw new Error('Invalid workspace path');
  return dir;
}

// ---------- Per-user isolated workspace store ----------
const workspaces = new Map();

function createWorkspace(wsId) {
  const dataDir = resolveWorkspaceDir(wsId);
  fs.mkdirSync(dataDir, { recursive: true });
  const configFile = path.join(dataDir, 'config.json');
  const arqRegistro = path.join(dataDir, 'registro.log');
  const naoLidos = {};
  const sseClients = new Set();

  function registrar(line) {
    try {
      const st = fs.statSync(arqRegistro);
      if (st.size > 512 * 1024) fs.renameSync(arqRegistro, arqRegistro + '.1');
    } catch {}
    try { fs.appendFileSync(arqRegistro, line + '\n'); } catch {}
  }

  function chaveLocal() {
    const p = path.join(dataDir, 'chave-local.bin');
    try {
      const k = fs.readFileSync(p);
      if (k.length === 32) return k;
    } catch {}
    const k = crypto.randomBytes(32);
    fs.writeFileSync(p, k, { mode: 0o600 });
    return k;
  }

  function cifrarSegredo(v) {
    const iv = crypto.randomBytes(12);
    const c = crypto.createCipheriv('aes-256-gcm', chaveLocal(), iv);
    const d = Buffer.concat([c.update(v, 'utf8'), c.final()]);
    return 'l1:' + Buffer.concat([iv, c.getAuthTag(), d]).toString('base64');
  }

  function decifrarSegredo(enc) {
    if (enc.startsWith('l1:')) {
      const b = Buffer.from(enc.slice(3), 'base64');
      const d = crypto.createDecipheriv('aes-256-gcm', chaveLocal(), b.subarray(0, 12));
      d.setAuthTag(b.subarray(12, 28));
      return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
    }
    throw new Error('Cannot decrypt secret created on another host.');
  }

  function lerArquivoConfig() {
    for (const f of [configFile, configFile + '.bak']) {
      try {
        const j = JSON.parse(fs.readFileSync(f, 'utf8'));
        if (f !== configFile) registrar('config.json unreadable: using backup copy');
        return j;
      } catch (e) {
        if (e.code !== 'ENOENT') registrar(`${path.basename(f)} unreadable: ${e.message}`);
      }
    }
    return {};
  }

  function loadConfig() {
    const raw = lerArquivoConfig();
    const cfg = { ...raw };
    for (const k of SECRET_KEYS) {
      if (raw[k + 'Enc']) {
        try { cfg[k] = decifrarSegredo(raw[k + 'Enc']); }
        catch (e) { cfg[k] = ''; naoLidos[k] = raw[k + 'Enc']; registrar(`${k}: decrypt failed`); }
        delete cfg[k + 'Enc'];
      }
    }
    return cfg;
  }

  function saveConfig(cfg) {
    const out = { ...cfg };
    for (const k of SECRET_KEYS) {
      if (out[k]) { out[k + 'Enc'] = cifrarSegredo(out[k]); delete naoLidos[k]; }
      else if (naoLidos[k]) out[k + 'Enc'] = naoLidos[k];
      delete out[k];
    }
    const txt = JSON.stringify(out, null, 2);
    const tmp = configFile + '.tmp';
    fs.writeFileSync(tmp, txt, { mode: 0o600 });
    fs.renameSync(tmp, configFile);
    try { fs.writeFileSync(configFile + '.bak', txt, { mode: 0o600 }); } catch {}
  }

  let config = loadConfig();

  function sendEvent(event, data) {
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of sseClients) {
      try { res.write(payload); } catch {}
    }
  }

  const engine = new Engine({
    dataDir,
    rclonePath,
    config,
    saveConfig: (c) => { config = c; saveConfig(c); },
    log: (line) => { registrar(line); },
    onState: (s) => {
      sendEvent('estado', {
        ...s,
        appName: APP_NAME,
        packageName: PACKAGE_NAME,
        variante: 'public',
        versao: VERSAO,
      });
    },
  });

  async function doMount(letter) {
    if (engine.mounter.letter) return engine.state();
    try { return await engine.mount(letter); }
    catch (e) { engine.log('Error mounting:', e.message); throw e; }
  }

  engine.onLoggedIn = () => {
    if (config.autoMount !== false) doMount().catch(() => {});
  };

  function getStatePayload() {
    return {
      ...engine.state(),
      appName: APP_NAME,
      packageName: PACKAGE_NAME,
      variante: 'public',
      versao: VERSAO,
    };
  }

  const entry = {
    id: wsId,
    dataDir,
    engine,
    sseClients,
    sendEvent,
    getConfig: () => config,
    saveConfig,
    getStatePayload,
    doMount,
    uploads: new Map(),
    lastAccess: Date.now(),
    resumed: false,
  };

  workspaces.set(wsId, entry);

  // Resume saved Telegram login automatically for returning users
  if (config.session && engine._api()) {
    entry.resumed = true;
    engine.resume().catch((e) => engine.log('Did not reconnect:', e.message));
  } else {
    entry.resumed = true;
  }

  return entry;
}

function getOrCreateWorkspace(req, res, allowCreate = true) {
  const existing = extractWorkspaceId(req);
  if (existing) {
    const found = workspaces.get(existing.id);
    if (found) {
      found.lastAccess = Date.now();
      return { ws: found, fromCookie: existing.fromCookie };
    }
    const dir = resolveWorkspaceDir(existing.id);
    if (fs.existsSync(dir) || allowCreate) {
      const ws = createWorkspace(existing.id);
      return { ws, fromCookie: existing.fromCookie };
    }
  }
  if (!allowCreate) return null;
  const newId = crypto.randomBytes(24).toString('hex');
  setSessionCookie(req, res, newId);
  const ws = createWorkspace(newId);
  return { ws, fromCookie: true };
}

function traduz(e) {
  const m = (e && (e.errorMessage || e.message)) || String(e);
  const map = {
    PHONE_NUMBER_INVALID: 'Invalid phone number. Include the country code, e.g. +880 1700 000000',
    PHONE_CODE_INVALID: 'Wrong verification code.',
    PHONE_CODE_EXPIRED: 'The code expired. Request a new code.',
    PASSWORD_HASH_INVALID: 'Wrong two-step verification password.',
    API_ID_INVALID: 'This Telegram app key is invalid. Double-check api_id and api_hash at my.telegram.org.',
    FLOOD_WAIT: 'Too many attempts. Please wait a few minutes and try again.',
    PHONE_NUMBER_BANNED: 'This phone number is banned by Telegram.',
  };
  for (const k of Object.keys(map)) if (m.includes(k)) return map[k];
  return m;
}

function formatNode(engine, node) {
  const isDir = node.type === 'dir';
  const name = node.path === '/' ? APP_NAME : baseOf(node.path);
  const pastaMap = engine.index.meta.pastas || {};
  const isTop = node.path !== '/' && parentOf(node.path) === '/';
  const pastaEntry = isDir && isTop ? pastaMap[keyOf(node.path)] : null;
  const childCount = isDir ? (engine.index.children.get(keyOf(node.path))?.size || 0) : 0;
  const encrypted = !isDir && (node.parts || []).some((p) => p && p.cx);
  const ext = isDir ? '' : path.posix.extname(name).toLowerCase();
  const cat = isDir ? 'Folder' : categoria(name, MIME_MAP[ext] || '');
  return {
    name,
    path: node.path,
    parent: parentOf(node.path),
    type: node.type,
    size: node.size || 0,
    mtime: node.mtime || Date.now(),
    ctime: node.ctime || node.mtime || Date.now(),
    ext,
    category: cat,
    encrypted,
    childCount,
    isChannelFolder: !!(pastaEntry && !pastaEntry.off),
    channelTitle: pastaEntry ? pastaEntry.title : null,
    isSyncRoot: keyOf(node.path) === '/telegram',
    previewable: !isDir && INLINE_SAFE_EXT.has(ext) && (!encrypted || !!(engine.tg && engine.tg.chave)),
  };
}

function createRpcHandlers(ws) {
  const { engine, sendEvent, doMount } = ws;
  return {
    estado: async () => ws.getStatePayload(),
    enviarCodigo: (phone) => engine.sendCode(phone),
    entrar: (code) => engine.signIn(code),
    senha: (pw) => engine.checkPassword(pw),
    qrIniciar: () => {
      engine.startQr().catch((e) => {
        if (!e || !e.cancelled) sendEvent('erro', traduz(e));
      });
      return true;
    },
    qrCancelar: () => engine.cancelQr(),
    pararReconexao: () => engine.pararReconexao(),
    limparPrevias: () => engine.limparPrevias(),
    montar: (letter) => doMount(letter),
    desmontar: () => engine.unmount(),
    instalarWinfsp: async () => {
      if (winfspInstalled()) return true;
      throw new Error('Mobile & web mode works directly without WinFsp.');
    },
    abrirUnidade: () => true,
    letras: () => engine.refreshLetters(),
    backup: () => engine.backupNow(),
    conversas: () => engine.listarConversas(),
    salvarSync: (o) => engine.salvarSync(o),
    sincronizar: () => { engine.sincronizar().catch((e) => sendEvent('erro', traduz(e))); return true; },
    buscarMudancas: () => engine.buscarMudancas(),
    reativarPasta: (k) => engine.reativarPasta(k),
    esquecerPasta: (k) => engine.esquecerPasta(k),
    sair: async () => { await engine.logout(); return true; },
    abrirDados: () => true,
    validarChaveApi: (id, hash) => validarChave(id, hash),
    salvarChaveApi: (id, hash) => engine.setApiKey(id, hash),
    limparChaveApi: () => engine.clearApiKey(),
    opcoes: () => {
      const cfg = ws.getConfig();
      return {
        autoMount: cfg.autoMount !== false,
        autoStart: false,
        cacheSizeGB: cfg.cacheSizeGB || 10,
        miniaturas: cfg.miniaturas !== false,
        modoEnvio: cfg.modoEnvio === 'cache' ? 'cache' : 'direto',
        cachePreviasMB: engine._limitePrevias(),
        pastaCache: engine._pastaCache(),
        pastaCachePadrao: !cfg.pastaCache,
        portable: false,
      };
    },
    salvarOpcoes: async (o) => {
      const cfg = ws.getConfig();
      if (o && typeof o === 'object') {
        if ('autoMount' in o) cfg.autoMount = !!o.autoMount;
        if ('cacheSizeGB' in o) engine.setCacheSize(o.cacheSizeGB);
        if ('miniaturas' in o) engine.setMiniaturas(o.miniaturas);
        ws.saveConfig(cfg);
        engine.setOpcoesCache({
          modoEnvio: o.modoEnvio,
          cachePreviasMB: o.cachePreviasMB,
        });
      }
      return true;
    },
    escolherPastaCache: async () => null,
    cifraLigar: (senha) => engine.ligarCifra(senha),
    cifraDesligar: () => engine.desligarCifra(),
    cifraDesbloquear: (senha) => engine.desbloquearCifra(senha),
    cifraTrocar: (atual, nova) => engine.trocarSenhaCifra(atual, nova),
    verificarAtualizacao: async () => ({ disponivel: false, atual: VERSAO }),
    ignorarAtualizacao: async () => true,
    abrirAtualizacao: async () => null,
  };
}

function ensureLoggedIn(ws) {
  if (!ws.engine || !ws.engine.tg || (ws.engine.status !== 'conectado' && ws.engine.status !== 'montado')) {
    const err = new Error('Please sign in to Telegram first.');
    err.status = 401;
    throw err;
  }
}

const app = express();
app.set('trust proxy', 1);

// Baseline security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Ensure JSON parsing only for non-upload routes (uploads & chunks stream raw binary)
app.use((req, res, next) => {
  if (req.path === '/api/files/upload' || req.path === '/api/files/upload/chunk') return next();
  express.json({ limit: '2mb' })(req, res, next);
});

// Proper MIME & headers for PWA files
app.get('/manifest.webmanifest', (req, res) => {
  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(__dirname, 'renderer', 'manifest.webmanifest'));
});

app.get('/sw.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Service-Worker-Allowed', '/');
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(__dirname, 'renderer', 'sw.js'));
});

app.use('/assets', express.static(path.join(__dirname, 'assets'), { maxAge: '1h' }));
app.use('/renderer', express.static(path.join(__dirname, 'renderer')));
app.use(express.static(path.join(__dirname, 'renderer')));

// CSRF guard for mutating cookie-authenticated requests
function csrfCheck(req, res, fromCookie) {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && fromCookie && !isSameOrigin(req)) {
    res.status(403).json({ ok: false, error: 'Cross-origin request rejected.' });
    return false;
  }
  return true;
}

// Server-Sent Events for real-time state, transfers, and error pushes
app.get('/api/events', (req, res) => {
  const { ws } = getOrCreateWorkspace(req, res, true);
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  ws.sseClients.add(res);
  try {
    res.write(`event: estado\ndata: ${JSON.stringify(ws.getStatePayload())}\n\n`);
  } catch {}
  const ping = setInterval(() => {
    try { res.write(': ping\n\n'); } catch {}
  }, 25000);
  req.on('close', () => {
    clearInterval(ping);
    ws.sseClients.delete(res);
  });
});

// RPC endpoint matching window.api
app.post('/api/rpc/:method', async (req, res) => {
  const { ws, fromCookie } = getOrCreateWorkspace(req, res, true);
  if (!csrfCheck(req, res, fromCookie)) return;
  const { method } = req.params;
  const handlers = createRpcHandlers(ws);
  if (!Object.prototype.hasOwnProperty.call(handlers, method)) {
    return res.status(404).json({ ok: false, error: `Unknown method: ${method}` });
  }
  const args = Array.isArray(req.body && req.body.args) ? req.body.args : [];
  try {
    const data = await handlers[method](...args);
    res.json({ ok: true, data });
  } catch (e) {
    const m = traduz(e);
    ws.engine.log('Error:', m);
    res.status(e.status || 200).json({ ok: false, error: m });
  }
});

// ---------- Mobile Cloud File Explorer REST API ----------

app.get('/api/files/list', (req, res) => {
  try {
    const { ws } = getOrCreateWorkspace(req, res, true);
    ensureLoggedIn(ws);
    const dirPath = norm(req.query.path || '/');
    const node = ws.engine.index.get(dirPath);
    if (!node) return res.status(404).json({ ok: false, error: 'Folder not found.' });
    if (node.type !== 'dir') return res.status(400).json({ ok: false, error: 'Path is not a folder.' });
    const sortBy = String(req.query.sort || 'name');
    const sortDir = String(req.query.dir || 'asc') === 'desc' ? -1 : 1;
    const typeFilter = String(req.query.type || 'all');

    let items = ws.engine.index.list(dirPath).map((n) => formatNode(ws.engine, n));
    if (typeFilter && typeFilter !== 'all') {
      items = items.filter((it) => it.type === 'dir' || it.category.toLowerCase() === typeFilter.toLowerCase());
    }
    items.sort((a, b) => {
      if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
      if (sortBy === 'size') return (a.size - b.size) * sortDir;
      if (sortBy === 'date') return (a.mtime - b.mtime) * sortDir;
      return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }) * sortDir;
    });

    // Warm preview cache in background just like desktop drive listing
    const rawFiles = ws.engine.index.list(dirPath).filter((n) => n.type === 'file');
    if (rawFiles.length && ws.engine.tg) {
      try { ws.engine.tg.preaquecer(rawFiles); } catch {}
    }

    res.json({
      ok: true,
      data: {
        path: dirPath,
        parent: dirPath === '/' ? null : parentOf(dirPath),
        items,
        stats: ws.engine.index.stats(),
      },
    });
  } catch (e) {
    res.status(e.status || 500).json({ ok: false, error: traduz(e) });
  }
});

app.get('/api/files/search', (req, res) => {
  try {
    const { ws } = getOrCreateWorkspace(req, res, true);
    ensureLoggedIn(ws);
    const q = String(req.query.q || '').trim().toLowerCase();
    const typeFilter = String(req.query.type || 'all').toLowerCase();
    const results = [];
    for (const n of ws.engine.index.nodes.values()) {
      if (n.path === '/') continue;
      if (q && !n.path.toLowerCase().includes(q)) continue;
      const item = formatNode(ws.engine, n);
      if (typeFilter !== 'all' && item.type !== 'dir' && item.category.toLowerCase() !== typeFilter) continue;
      results.push(item);
      if (results.length >= 200) break;
    }
    results.sort((a, b) => {
      if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
      return b.mtime - a.mtime;
    });
    res.json({ ok: true, data: { query: q, items: results } });
  } catch (e) {
    res.status(e.status || 500).json({ ok: false, error: traduz(e) });
  }
});

app.post('/api/files/mkdir', (req, res) => {
  try {
    const { ws, fromCookie } = getOrCreateWorkspace(req, res, true);
    if (!csrfCheck(req, res, fromCookie)) return;
    ensureLoggedIn(ws);
    const parent = norm(req.body && req.body.parent ? req.body.parent : '/');
    const rawName = String((req.body && req.body.name) || '').trim();
    if (!rawName) return res.status(400).json({ ok: false, error: 'Enter a folder name.' });
    const safeName = nomeSeguro(rawName, 'New Folder');
    const target = norm(parent === '/' ? '/' + safeName : `${parent}/${safeName}`);
    if (ws.engine.index.get(target)) {
      return res.status(409).json({ ok: false, error: 'A file or folder with that name already exists.' });
    }
    const node = ws.engine.index.mkdir(target);
    ws.engine.pastas.aoCriarPasta(target);
    ws.engine.log(`Folder created: ${target}`);
    res.json({ ok: true, data: formatNode(ws.engine, node) });
  } catch (e) {
    res.status(e.status || 400).json({ ok: false, error: traduz(e) });
  }
});

app.post('/api/files/rename', async (req, res) => {
  try {
    const { ws, fromCookie } = getOrCreateWorkspace(req, res, true);
    if (!csrfCheck(req, res, fromCookie)) return;
    ensureLoggedIn(ws);
    const from = norm(req.body && req.body.from);
    const toRaw = req.body && req.body.to;
    const newNameRaw = req.body && req.body.newName;
    if (!from || from === '/' || (!toRaw && !newNameRaw)) {
      return res.status(400).json({ ok: false, error: 'Invalid source or destination.' });
    }
    let to;
    if (newNameRaw) {
      const safe = nomeSeguro(String(newNameRaw).trim(), 'item');
      const p = parentOf(from);
      to = norm(p === '/' ? '/' + safe : `${p}/${safe}`);
    } else {
      to = norm(toRaw);
    }
    if (to === '/') return res.status(400).json({ ok: false, error: 'Invalid destination path.' });
    const removed = ws.engine.index.move(from, to, !!req.body.overwrite);
    if (removed && removed.length) await ws.engine.apagarOrfas(removed).catch(() => {});
    ws.engine.pastas.aoMover(from, to, false);
    const updated = ws.engine.index.get(to);
    ws.engine.log(`Moved: ${from} → ${to}`);
    res.json({ ok: true, data: updated ? formatNode(ws.engine, updated) : null });
  } catch (e) {
    res.status(e.status || 400).json({ ok: false, error: traduz(e) });
  }
});

app.post('/api/files/copy', async (req, res) => {
  try {
    const { ws, fromCookie } = getOrCreateWorkspace(req, res, true);
    if (!csrfCheck(req, res, fromCookie)) return;
    ensureLoggedIn(ws);
    const from = norm(req.body && req.body.from);
    const destDir = norm(req.body && req.body.destDir);
    if (!from || from === '/') return res.status(400).json({ ok: false, error: 'Invalid source.' });
    const name = baseOf(from);
    let to = norm(destDir === '/' ? '/' + name : `${destDir}/${name}`);
    if (ws.engine.index.get(to)) {
      const ext = path.posix.extname(name);
      const base = name.slice(0, name.length - ext.length);
      for (let i = 2; ws.engine.index.get(to); i++) {
        to = norm(destDir === '/' ? `/${base} (${i})${ext}` : `${destDir}/${base} (${i})${ext}`);
      }
    }
    const removed = ws.engine.index.copy(from, to, false);
    if (removed && removed.length) await ws.engine.apagarOrfas(removed).catch(() => {});
    ws.engine.pastas.aoMover(from, to, true);
    const node = ws.engine.index.get(to);
    ws.engine.log(`Copied: ${from} → ${to}`);
    res.json({ ok: true, data: node ? formatNode(ws.engine, node) : null });
  } catch (e) {
    res.status(e.status || 400).json({ ok: false, error: traduz(e) });
  }
});

app.post('/api/files/delete', async (req, res) => {
  try {
    const { ws, fromCookie } = getOrCreateWorkspace(req, res, true);
    if (!csrfCheck(req, res, fromCookie)) return;
    ensureLoggedIn(ws);
    const paths = Array.isArray(req.body && req.body.paths)
      ? req.body.paths
      : req.body && req.body.path
        ? [req.body.path]
        : [];
    if (!paths.length) return res.status(400).json({ ok: false, error: 'No items selected.' });
    let count = 0;
    for (const raw of paths) {
      const p = norm(raw);
      if (p === '/' || !ws.engine.index.get(p)) continue;
      const manter = ws.engine.pastas.antesDeApagar(p);
      const removed = ws.engine.index.remove(p);
      if (!manter && removed && removed.length) {
        ws.engine.apagarOrfas(removed).catch(() => {});
      }
      count++;
    }
    ws.engine.log(`Deleted ${count} item(s).`);
    res.json({ ok: true, data: { deleted: count } });
  } catch (e) {
    res.status(e.status || 400).json({ ok: false, error: traduz(e) });
  }
});

// Streaming direct upload to Telegram (supports files > 1.9 GB via chunk splitting & optional AES-256-CTR encryption)
app.post('/api/files/upload', async (req, res) => {
  const { ws, fromCookie } = getOrCreateWorkspace(req, res, true);
  if (!csrfCheck(req, res, fromCookie)) return;
  try {
    ensureLoggedIn(ws);
  } catch (e) {
    return res.status(e.status || 401).json({ ok: false, error: traduz(e) });
  }
  const engine = ws.engine;
  if (!engine.server) {
    return res.status(503).json({ ok: false, error: 'Drive server is starting. Please try again in a moment.' });
  }

  const dirPath = norm(req.query.path || '/');
  const rawName = String(req.query.name || '').trim();
  if (!rawName) return res.status(400).json({ ok: false, error: 'Missing file name.' });
  const safeName = nomeSeguro(rawName, 'upload.bin');

  let parent = engine.index.get(dirPath);
  if (!parent || parent.type !== 'dir') {
    try { engine.index.mkdirp(dirPath); parent = engine.index.get(dirPath); } catch { parent = null; }
  }
  if (!parent || parent.type !== 'dir') {
    return res.status(409).json({ ok: false, error: 'Destination folder does not exist.' });
  }

  let targetPath = norm(dirPath === '/' ? '/' + safeName : `${dirPath}/${safeName}`);
  const overwrite = String(req.query.overwrite || '0') === '1';
  if (!overwrite && engine.index.get(targetPath)) {
    const ext = path.posix.extname(safeName);
    const base = safeName.slice(0, safeName.length - ext.length);
    for (let i = 2; engine.index.get(targetPath); i++) {
      targetPath = norm(dirPath === '/' ? `/${base} (${i})${ext}` : `${dirPath}/${base} (${i})${ext}`);
    }
  }

  const finalName = baseOf(targetPath);
  const cl = req.headers['content-length'];
  const total = cl !== undefined && /^\d+$/.test(cl) ? Number(cl) : null;
  if (total === 0) {
    return res.status(400).json({ ok: false, error: 'Empty files cannot be uploaded to Telegram.' });
  }
  const nPartes = total !== null ? Math.max(1, Math.ceil(total / PART_SIZE)) : null;
  const cfg = ws.getConfig();
  const chave = (cfg.cifrar && engine.tg && engine.tg.chave) || null;
  const parts = [];
  const t = engine.server._track('enviando', finalName, total || 0);
  let ref = null;
  let envio = null;
  let noEnvio = 0;
  let enviadoAntes = 0;

  try {
    ref = await engine.pastas.canalPara(targetPath);
    const abrir = () => {
      const i = parts.length;
      const tam = total !== null ? Math.min(PART_SIZE, total - i * PART_SIZE) : null;
      const multi = nPartes === null ? null : nPartes > 1;
      const nomeTg = chave
        ? `${crypto.randomBytes(8).toString('hex')}.tdc`
        : (multi || (multi === null && i > 0) ? `${finalName}.parte${String(i + 1).padStart(3, '0')}` : finalName);
      envio = engine.tg.novoEnvio({
        nome: nomeTg,
        tamanho: tam,
        ref,
        cifrar: chave,
        onProgress: (n) => {
          t.done = enviadoAntes + n;
          if (Date.now() - (t.aviso || 0) > 400) {
            t.aviso = Date.now();
            engine._emit();
          }
        },
      });
      noEnvio = 0;
    };
    const fechar = async () => {
      const i = parts.length;
      const caption = chave
        ? '🔒 TeleToDrive (encrypted file)'
        : `📁 ${targetPath}${nPartes > 1 || (nPartes === null && i > 0) ? ` (part ${i + 1}${nPartes ? '/' + nPartes : ''})` : ''}`;
      const r = await envio.concluir(caption);
      enviadoAntes += r.size;
      const x = ref ? { msgId: r.msgId, size: r.size, chat: ref, dono: true } : { msgId: r.msgId, size: r.size };
      if (r.cx) x.cx = r.cx;
      parts.push(x);
      envio = null;
    };

    let aborted = false;
    req.on('aborted', () => { aborted = true; });
    for await (let chunk of req) {
      while (chunk.length) {
        if (!envio) abrir();
        const take = Math.min(chunk.length, PART_SIZE - noEnvio);
        await envio.escrever(chunk.subarray(0, take));
        noEnvio += take;
        chunk = chunk.subarray(take);
        if (noEnvio >= PART_SIZE) await fechar();
      }
    }
    if (aborted || req.aborted) throw new Error('Upload cancelled.');
    if (envio && noEnvio > 0) await fechar();
    const size = parts.reduce((a, x) => a + x.size, 0);
    if (size === 0) throw new Error('Empty files cannot be uploaded to Telegram.');
    if (total !== null && size !== total) throw new Error(`Incomplete upload (${size} of ${total} bytes).`);

    engine.server._untrack(t);
    const old = engine.index.putFile(targetPath, { size, parts });
    const seg = Math.max((Date.now() - t.started) / 1000, 0.1);
    engine.log(`Uploaded: ${targetPath} (${(size / 1048576).toFixed(2)} MB in ${seg.toFixed(1)}s${chave ? ', encrypted' : ''})`);
    if (old && old.length) engine.server._deleteOrphans(old, engine.server.carenciaApagar).catch(() => {});
    const saved = engine.index.get(targetPath);
    res.json({ ok: true, data: saved ? formatNode(engine, saved) : { path: targetPath, size } });
  } catch (e) {
    if (envio) envio.cancelar();
    if (parts.length) engine.tg.deleteMessages(parts.map((x) => x.msgId), ref).catch(() => {});
    engine.server._untrack(t);
    engine.log('Upload failed:', targetPath, e.message);
    if (!res.headersSent) res.status(500).json({ ok: false, error: traduz(e) });
  }
});

// ---------- Chunked Mobile Upload API (4 MB chunks, proxy-safe & retry-friendly) ----------
const UPLOAD_CHUNK_MAX = 8 * 1024 * 1024;
const UPLOAD_TTL_MS = 30 * 60 * 1000;

async function abortUploadSession(ws, session) {
  if (!session || session.closed) return;
  session.closed = true;
  ws.uploads.delete(session.id);
  try { if (session.envio) session.envio.cancelar(); } catch {}
  if (session.parts.length) {
    try { await ws.engine.tg.deleteMessages(session.parts.map((x) => x.msgId), session.ref); } catch {}
  }
  try { if (session.t && ws.engine.server) ws.engine.server._untrack(session.t); } catch {}
}

setInterval(() => {
  const now = Date.now();
  for (const ws of workspaces.values()) {
    for (const s of [...ws.uploads.values()]) {
      if (now - s.updatedAt > UPLOAD_TTL_MS) {
        ws.engine.log(`Cleaning up stale upload: ${s.targetPath}`);
        abortUploadSession(ws, s).catch(() => {});
      }
    }
  }
}, 5 * 60 * 1000).unref();

app.post('/api/files/upload/init', async (req, res) => {
  try {
    const { ws, fromCookie } = getOrCreateWorkspace(req, res, true);
    if (!csrfCheck(req, res, fromCookie)) return;
    ensureLoggedIn(ws);
    const engine = ws.engine;
    if (!engine.server) {
      return res.status(503).json({ ok: false, error: 'Drive server is starting. Please try again in a moment.' });
    }
    const dirPath = norm((req.body && req.body.path) || '/');
    const rawName = String((req.body && req.body.name) || '').trim();
    const total = Number(req.body && req.body.size);
    const overwrite = !!(req.body && req.body.overwrite);
    if (!rawName) return res.status(400).json({ ok: false, error: 'Missing file name.' });
    if (!Number.isSafeInteger(total) || total <= 0) {
      return res.status(400).json({ ok: false, error: 'File must have a valid non-zero size.' });
    }
    const safeName = nomeSeguro(rawName, 'upload.bin');
    let parent = engine.index.get(dirPath);
    if (!parent || parent.type !== 'dir') {
      try { engine.index.mkdirp(dirPath); parent = engine.index.get(dirPath); } catch { parent = null; }
    }
    if (!parent || parent.type !== 'dir') {
      return res.status(409).json({ ok: false, error: 'Destination folder does not exist.' });
    }
    let targetPath = norm(dirPath === '/' ? '/' + safeName : `${dirPath}/${safeName}`);
    if (!overwrite && engine.index.get(targetPath)) {
      const ext = path.posix.extname(safeName);
      const base = safeName.slice(0, safeName.length - ext.length);
      for (let i = 2; engine.index.get(targetPath); i++) {
        targetPath = norm(dirPath === '/' ? `/${base} (${i})${ext}` : `${dirPath}/${base} (${i})${ext}`);
      }
    }
    const finalName = baseOf(targetPath);
    const ref = await engine.pastas.canalPara(targetPath);
    const cfg = ws.getConfig();
    const chave = (cfg.cifrar && engine.tg && engine.tg.chave) || null;
    const id = crypto.randomBytes(16).toString('hex');
    const session = {
      id,
      targetPath,
      finalName,
      total,
      nPartes: Math.max(1, Math.ceil(total / PART_SIZE)),
      ref,
      chave,
      parts: [],
      envio: null,
      noEnvio: 0,
      enviadoAntes: 0,
      received: 0,
      busy: false,
      closed: false,
      updatedAt: Date.now(),
      t: engine.server._track('enviando', finalName, total),
    };
    ws.uploads.set(id, session);
    res.json({
      ok: true,
      data: {
        uploadId: id,
        chunkSize: 4 * 1024 * 1024,
        targetPath,
        finalName,
      },
    });
  } catch (e) {
    res.status(e.status || 500).json({ ok: false, error: traduz(e) });
  }
});

app.put('/api/files/upload/chunk', async (req, res) => {
  const { ws, fromCookie } = getOrCreateWorkspace(req, res, true);
  if (!csrfCheck(req, res, fromCookie)) return;
  try {
    ensureLoggedIn(ws);
  } catch (e) {
    return res.status(e.status || 401).json({ ok: false, error: traduz(e) });
  }
  const id = String(req.query.id || '');
  const offset = Number(req.query.offset);
  if (!/^[0-9a-f]{32}$/.test(id)) {
    return res.status(400).json({ ok: false, error: 'Invalid upload ID.' });
  }
  const session = ws.uploads.get(id);
  if (!session || session.closed) {
    return res.status(404).json({ ok: false, error: 'Upload session not found or expired.' });
  }
  if (session.busy) {
    return res.status(409).json({ ok: false, error: 'Previous chunk still processing.', expectedOffset: session.received });
  }
  if (!Number.isSafeInteger(offset) || offset !== session.received) {
    return res.status(409).json({ ok: false, error: 'Chunk offset mismatch.', expectedOffset: session.received });
  }
  const cl = Number(req.headers['content-length'] || 0);
  if (cl > UPLOAD_CHUNK_MAX) {
    return res.status(413).json({ ok: false, error: 'Chunk exceeds maximum size limit.' });
  }

  const engine = ws.engine;
  session.busy = true;
  session.updatedAt = Date.now();

  const abrir = () => {
    const i = session.parts.length;
    const tam = Math.min(PART_SIZE, session.total - i * PART_SIZE);
    const multi = session.nPartes > 1;
    const nomeTg = session.chave
      ? `${crypto.randomBytes(8).toString('hex')}.tdc`
      : (multi ? `${session.finalName}.parte${String(i + 1).padStart(3, '0')}` : session.finalName);
    session.envio = engine.tg.novoEnvio({
      nome: nomeTg,
      tamanho: tam,
      ref: session.ref,
      cifrar: session.chave,
      onProgress: (n) => {
        session.t.done = session.enviadoAntes + n;
        if (Date.now() - (session.t.aviso || 0) > 400) {
          session.t.aviso = Date.now();
          engine._emit();
        }
      },
    });
    session.noEnvio = 0;
  };

  const fechar = async () => {
    const i = session.parts.length;
    const caption = session.chave
      ? '🔒 TeleToDrive (encrypted file)'
      : `📁 ${session.targetPath}${session.nPartes > 1 ? ` (part ${i + 1}/${session.nPartes})` : ''}`;
    const r = await session.envio.concluir(caption);
    session.enviadoAntes += r.size;
    const x = session.ref ? { msgId: r.msgId, size: r.size, chat: session.ref, dono: true } : { msgId: r.msgId, size: r.size };
    if (r.cx) x.cx = r.cx;
    session.parts.push(x);
    session.envio = null;
  };

  try {
    let chunkBytes = 0;
    for await (let buf of req) {
      chunkBytes += buf.length;
      if (chunkBytes > UPLOAD_CHUNK_MAX || session.received + buf.length > session.total) {
        throw new Error('Chunk exceeds expected file size.');
      }
      while (buf.length) {
        if (!session.envio) abrir();
        const take = Math.min(buf.length, PART_SIZE - session.noEnvio);
        await session.envio.escrever(buf.subarray(0, take));
        session.noEnvio += take;
        session.received += take;
        buf = buf.subarray(take);
        if (session.noEnvio >= PART_SIZE) await fechar();
      }
    }
    session.updatedAt = Date.now();
    session.t.done = Math.max(session.t.done || 0, session.received);
    engine._emit();
    res.json({ ok: true, data: { received: session.received, total: session.total } });
  } catch (e) {
    engine.log('Chunk upload error:', session.targetPath, e.message);
    if (!res.headersSent) res.status(500).json({ ok: false, error: traduz(e), expectedOffset: session.received });
  } finally {
    session.busy = false;
  }
});

app.post('/api/files/upload/complete', async (req, res) => {
  try {
    const { ws, fromCookie } = getOrCreateWorkspace(req, res, true);
    if (!csrfCheck(req, res, fromCookie)) return;
    ensureLoggedIn(ws);
    const id = String((req.body && req.body.id) || '');
    if (!/^[0-9a-f]{32}$/.test(id)) {
      return res.status(400).json({ ok: false, error: 'Invalid upload ID.' });
    }
    const session = ws.uploads.get(id);
    if (!session || session.closed) {
      return res.status(404).json({ ok: false, error: 'Upload session not found or expired.' });
    }
    if (session.busy) {
      return res.status(409).json({ ok: false, error: 'Upload is still writing data.' });
    }
    if (session.received !== session.total) {
      return res.status(400).json({
        ok: false,
        error: `Incomplete upload (${session.received} of ${session.total} bytes received).`,
      });
    }

    const engine = ws.engine;
    if (session.envio && session.noEnvio > 0) {
      const i = session.parts.length;
      const caption = session.chave
        ? '🔒 TeleToDrive (encrypted file)'
        : `📁 ${session.targetPath}${session.nPartes > 1 ? ` (part ${i + 1}/${session.nPartes})` : ''}`;
      const r = await session.envio.concluir(caption);
      session.enviadoAntes += r.size;
      const x = session.ref ? { msgId: r.msgId, size: r.size, chat: session.ref, dono: true } : { msgId: r.msgId, size: r.size };
      if (r.cx) x.cx = r.cx;
      session.parts.push(x);
      session.envio = null;
    }

    const size = session.parts.reduce((a, x) => a + x.size, 0);
    session.closed = true;
    ws.uploads.delete(id);
    engine.server._untrack(session.t);
    const old = engine.index.putFile(session.targetPath, { size, parts: session.parts });
    const seg = Math.max((Date.now() - session.t.started) / 1000, 0.1);
    engine.log(`Uploaded (chunked): ${session.targetPath} (${(size / 1048576).toFixed(2)} MB in ${seg.toFixed(1)}s${session.chave ? ', encrypted' : ''})`);
    if (old && old.length) engine.server._deleteOrphans(old, engine.server.carenciaApagar).catch(() => {});
    const saved = engine.index.get(session.targetPath);
    res.json({ ok: true, data: saved ? formatNode(engine, saved) : { path: session.targetPath, size } });
  } catch (e) {
    res.status(e.status || 500).json({ ok: false, error: traduz(e) });
  }
});

app.delete('/api/files/upload/:id', async (req, res) => {
  try {
    const { ws, fromCookie } = getOrCreateWorkspace(req, res, true);
    if (!csrfCheck(req, res, fromCookie)) return;
    ensureLoggedIn(ws);
    const id = String(req.params.id || '');
    const session = ws.uploads.get(id);
    if (session) await abortUploadSession(ws, session);
    res.json({ ok: true, data: { cancelled: true } });
  } catch (e) {
    res.status(e.status || 500).json({ ok: false, error: traduz(e) });
  }
});

// Streaming download & inline media preview with full HTTP Range seeking
app.get('/api/files/content', async (req, res) => {
  try {
    const { ws } = getOrCreateWorkspace(req, res, true);
    ensureLoggedIn(ws);
    const engine = ws.engine;
    const p = norm(req.query.path || '');
    const node = engine.index.get(p);
    if (!node || node.type !== 'file') {
      return res.status(404).send('File not found.');
    }
    if ((node.parts || []).some((x) => x.cx) && !(engine.tg && engine.tg.chave)) {
      return res.status(403).send('This file is encrypted. Enter your encryption password in Settings.');
    }

    const size = node.size || 0;
    const name = baseOf(node.path);
    const ext = path.posix.extname(name).toLowerCase();
    const forceDownload = req.query.download === '1' || !INLINE_SAFE_EXT.has(ext);
    const contentType = INLINE_SAFE_EXT.has(ext)
      ? (MIME_MAP[ext] || 'application/octet-stream')
      : 'application/octet-stream';

    let start = 0;
    let end = size - 1;
    let status = 200;
    const range = req.headers.range;
    if (range && size > 0) {
      const m = /bytes=(\d*)-(\d*)/.exec(range);
      if (m) {
        if (m[1] === '') start = Math.max(size - Number(m[2]), 0);
        else { start = Number(m[1]); if (m[2] !== '') end = Math.min(Number(m[2]), size - 1); }
        if (start >= size || start > end) {
          res.writeHead(416, { 'Content-Range': `bytes */${size}` });
          return res.end();
        }
        status = 206;
      }
    }

    const headers = {
      'Content-Type': contentType,
      'Content-Length': size === 0 ? 0 : end - start + 1,
      'Accept-Ranges': 'bytes',
      'Last-Modified': new Date(node.mtime).toUTCString(),
      'Content-Disposition': safeContentDisposition(name, forceDownload),
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, max-age=300',
    };
    if (status === 206) headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
    res.writeHead(status, headers);
    if (req.method === 'HEAD' || size === 0) return res.end();

    const t = engine.server ? engine.server._track('baixando', name, end - start + 1) : null;
    let aborted = false;
    res.on('close', () => { aborted = true; });
    try {
      let partStart = 0;
      for (const part of node.parts) {
        const partEnd = partStart + part.size - 1;
        if (partEnd >= start && partStart <= end) {
          const s = Math.max(start, partStart) - partStart;
          const e = Math.min(end, partEnd) - partStart;
          for await (const buf of engine.tg.readRange(part, s, e)) {
            if (aborted) break;
            if (t) {
              t.done += buf.length;
              if (Date.now() - (t.aviso || 0) > 600) { t.aviso = Date.now(); engine._emit(); }
            }
            if (!res.write(buf)) {
              await new Promise((r) => {
                const ok = () => { res.off('drain', ok); res.off('close', ok); r(); };
                res.on('drain', ok);
                res.on('close', ok);
              });
            }
          }
        }
        if (aborted) break;
        partStart += part.size;
      }
      res.end();
    } catch (e) {
      engine.log('Failed to stream', node.path, e.message);
      if (e && e.code === 'ENOENT' && !aborted && engine.index.get(node.path)) {
        try {
          const manter = engine.pastas.antesDeApagar(node.path);
          const removed = engine.index.remove(node.path);
          if (!manter && removed.length > 1 && engine.server) engine.server._deleteOrphans(removed).catch(() => {});
        } catch {}
      }
      if (!res.destroyed) res.destroy(e);
    } finally {
      if (t && engine.server) engine.server._untrack(t);
    }
  } catch (e) {
    if (!res.headersSent) res.status(e.status || 500).send(traduz(e));
  }
});

// Scoped WebDAV proxy for power users
app.use('/drive', (req, res) => {
  const found = getOrCreateWorkspace(req, res, false);
  if (!found || !found.ws.engine.server || !found.ws.engine.server.port) {
    return res.status(503).send('Drive is not active.');
  }
  const { ws } = found;
  const targetPath = req.url || '/';
  const headers = { ...req.headers, host: `127.0.0.1:${ws.engine.server.port}` };
  if (ws.engine.token) headers.authorization = `Bearer ${ws.engine.token}`;
  const proxyReq = http.request({
    hostname: '127.0.0.1',
    port: ws.engine.server.port,
    path: targetPath,
    method: req.method,
    headers,
  }, (proxyRes) => {
    res.writeHead(proxyRes.statusCode || 500, proxyRes.headers);
    proxyRes.pipe(res);
  });
  proxyReq.on('error', (err) => {
    if (!res.headersSent) res.status(502).send(err.message);
  });
  req.pipe(proxyReq);
});

const server = app.listen(PORT, HOST, () => {
  console.log(`${APP_NAME} (${PACKAGE_NAME}) v${VERSAO} listening on http://${HOST}:${PORT}`);
});

async function shutdown() {
  for (const ws of workspaces.values()) {
    try { await ws.engine.shutdown(); } catch {}
  }
  server.close(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
