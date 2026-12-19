// Web & Mobile API bridge for TeleToDrive (com.teletodrive.app)
(function () {
  if (window.api) return;

  const stateListeners = [];
  const errorListeners = [];
  let evtSource = null;
  let retryTimer = null;

  function ensureEvents() {
    if (evtSource) return;
    try {
      evtSource = new EventSource('/api/events', { withCredentials: true });
    } catch {
      evtSource = new EventSource('/api/events');
    }
    evtSource.addEventListener('estado', (ev) => {
      try {
        const data = JSON.parse(ev.data);
        for (const fn of stateListeners) fn(data);
      } catch {}
    });
    evtSource.addEventListener('erro', (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        for (const fn of errorListeners) fn(msg);
      } catch {}
    });
    evtSource.onerror = () => {
      if (evtSource) {
        evtSource.close();
        evtSource = null;
      }
      clearTimeout(retryTimer);
      retryTimer = setTimeout(() => {
        if (stateListeners.length || errorListeners.length) ensureEvents();
      }, 4000);
    };
  }

  const headersBase = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'TeleToDrive',
  };

  const call = (method) => async (...args) => {
    try {
      const res = await fetch('/api/rpc/' + encodeURIComponent(method), {
        method: 'POST',
        credentials: 'same-origin',
        headers: headersBase,
        body: JSON.stringify({ args }),
      });
      return await res.json();
    } catch (e) {
      return { ok: false, error: e && e.message ? e.message : 'Network error. Please check your connection.' };
    }
  };

  async function reqJson(url, opts = {}) {
    try {
      const res = await fetch(url, {
        credentials: 'same-origin',
        ...opts,
        headers: {
          'X-Requested-With': 'TeleToDrive',
          ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
          ...(opts.headers || {}),
        },
      });
      return await res.json();
    } catch (e) {
      return { ok: false, error: e && e.message ? e.message : 'Network error.' };
    }
  }

  // Upload raw file stream with real XHR upload progress events
  function uploadFile(dirPath, file, onProgress, overwrite = false) {
    return new Promise((resolve) => {
      const xhr = new XMLHttpRequest();
      const qs = new URLSearchParams({
        path: dirPath || '/',
        name: file.name || 'upload.bin',
        overwrite: overwrite ? '1' : '0',
      });
      xhr.open('POST', '/api/files/upload?' + qs.toString(), true);
      xhr.withCredentials = true;
      xhr.setRequestHeader('X-Requested-With', 'TeleToDrive');
      xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
      if (xhr.upload && typeof onProgress === 'function') {
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) onProgress(ev.loaded, ev.total);
        };
      }
      xhr.onload = () => {
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch {
          resolve({ ok: false, error: `Upload failed (${xhr.status})` });
        }
      };
      xhr.onerror = () => resolve({ ok: false, error: 'Upload failed due to a network error.' });
      xhr.onabort = () => resolve({ ok: false, error: 'Upload cancelled.' });
      xhr.send(file);
    });
  }

  window.api = {
    estado: call('estado'),
    enviarCodigo: call('enviarCodigo'),
    entrar: call('entrar'),
    senha: call('senha'),
    qrIniciar: call('qrIniciar'),
    qrCancelar: call('qrCancelar'),
    pararReconexao: call('pararReconexao'),
    limparPrevias: call('limparPrevias'),
    aoErro: (fn) => { errorListeners.push(fn); ensureEvents(); },
    montar: call('montar'),
    desmontar: call('desmontar'),
    instalarWinfsp: call('instalarWinfsp'),
    abrirUnidade: call('abrirUnidade'),
    letras: call('letras'),
    backup: call('backup'),
    conversas: call('conversas'),
    salvarSync: call('salvarSync'),
    sincronizar: call('sincronizar'),
    buscarMudancas: call('buscarMudancas'),
    reativarPasta: call('reativarPasta'),
    esquecerPasta: call('esquecerPasta'),
    sair: call('sair'),
    abrirDados: call('abrirDados'),
    opcoes: call('opcoes'),
    salvarOpcoes: call('salvarOpcoes'),
    escolherPastaCache: call('escolherPastaCache'),
    validarChaveApi: call('validarChaveApi'),
    salvarChaveApi: call('salvarChaveApi'),
    limparChaveApi: call('limparChaveApi'),
    cifraLigar: call('cifraLigar'),
    cifraDesligar: call('cifraDesligar'),
    cifraDesbloquear: call('cifraDesbloquear'),
    cifraTrocar: call('cifraTrocar'),
    verificarAtualizacao: call('verificarAtualizacao'),
    ignorarAtualizacao: call('ignorarAtualizacao'),
    abrirAtualizacao: call('abrirAtualizacao'),
    aoMudarEstado: (fn) => { stateListeners.push(fn); ensureEvents(); },
    // Mobile & Web Cloud File Explorer API
    files: {
      list: (dirPath, sort = 'name', dir = 'asc', type = 'all') =>
        reqJson(`/api/files/list?path=${encodeURIComponent(dirPath)}&sort=${encodeURIComponent(sort)}&dir=${encodeURIComponent(dir)}&type=${encodeURIComponent(type)}`),
      search: (q, type = 'all') =>
        reqJson(`/api/files/search?q=${encodeURIComponent(q)}&type=${encodeURIComponent(type)}`),
      mkdir: (parent, name) =>
        reqJson('/api/files/mkdir', { method: 'POST', body: JSON.stringify({ parent, name }) }),
      rename: (from, newName, to, overwrite = false) =>
        reqJson('/api/files/rename', { method: 'POST', body: JSON.stringify({ from, newName, to, overwrite }) }),
      copy: (from, destDir) =>
        reqJson('/api/files/copy', { method: 'POST', body: JSON.stringify({ from, destDir }) }),
      remove: (paths) =>
        reqJson('/api/files/delete', { method: 'POST', body: JSON.stringify({ paths }) }),
      upload: uploadFile,
      contentUrl: (filePath, download = false) =>
        `/api/files/content?path=${encodeURIComponent(filePath)}${download ? '&download=1' : ''}`,
    },
  };
})();
