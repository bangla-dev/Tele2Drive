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

  // Direct single-request XHR upload (used for files <= 4 MB)
  function uploadDirect(dirPath, file, onProgress, overwrite = false, controller = null) {
    return new Promise((resolve) => {
      const xhr = new XMLHttpRequest();
      if (controller) controller.cancel = () => xhr.abort();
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
        try { resolve(JSON.parse(xhr.responseText)); }
        catch { resolve({ ok: false, error: `Upload failed (${xhr.status})` }); }
      };
      xhr.onerror = () => resolve({ ok: false, error: 'Upload failed due to a network error.' });
      xhr.onabort = () => resolve({ ok: false, error: 'Upload cancelled.', cancelled: true });
      xhr.send(file);
    });
  }

  // Proxy-safe chunked upload for large mobile files (> 4 MB) with automatic retries
  async function uploadFile(dirPath, file, onProgress, overwrite = false, controller = null) {
    const CHUNK_THRESHOLD = 4 * 1024 * 1024;
    if (!file || (file.size || 0) <= CHUNK_THRESHOLD) {
      return uploadDirect(dirPath, file, onProgress, overwrite, controller);
    }

    let cancelled = false;
    let activeXhr = null;
    let uploadId = null;

    if (controller) {
      controller.cancel = () => {
        cancelled = true;
        if (activeXhr) { try { activeXhr.abort(); } catch {} }
        if (uploadId) {
          fetch(`/api/files/upload/${encodeURIComponent(uploadId)}`, {
            method: 'DELETE',
            credentials: 'same-origin',
            headers: { 'X-Requested-With': 'TeleToDrive' },
          }).catch(() => {});
        }
      };
    }

    const init = await reqJson('/api/files/upload/init', {
      method: 'POST',
      body: JSON.stringify({
        path: dirPath || '/',
        name: file.name || 'upload.bin',
        size: file.size,
        overwrite: !!overwrite,
      }),
    });
    if (!init || !init.ok || !init.data || !init.data.uploadId) {
      return init || { ok: false, error: 'Could not start upload.' };
    }
    uploadId = init.data.uploadId;
    const chunkSize = init.data.chunkSize || CHUNK_THRESHOLD;
    let offset = 0;

    const sendChunk = (start, end) => new Promise((resolve) => {
      const xhr = new XMLHttpRequest();
      activeXhr = xhr;
      xhr.open('PUT', `/api/files/upload/chunk?id=${encodeURIComponent(uploadId)}&offset=${start}`, true);
      xhr.withCredentials = true;
      xhr.setRequestHeader('X-Requested-With', 'TeleToDrive');
      xhr.setRequestHeader('Content-Type', 'application/octet-stream');
      if (xhr.upload && typeof onProgress === 'function') {
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) onProgress(Math.min(file.size, start + ev.loaded), file.size);
        };
      }
      xhr.onload = () => {
        activeXhr = null;
        try { resolve({ status: xhr.status, json: JSON.parse(xhr.responseText) }); }
        catch { resolve({ status: xhr.status, json: { ok: false, error: `Chunk failed (${xhr.status})` } }); }
      };
      xhr.onerror = () => { activeXhr = null; resolve({ status: 0, json: { ok: false, error: 'Network error during upload.' } }); };
      xhr.onabort = () => { activeXhr = null; resolve({ status: -1, json: { ok: false, error: 'Upload cancelled.', cancelled: true } }); };
      xhr.send(file.slice(start, end));
    });

    while (offset < file.size) {
      if (cancelled) return { ok: false, error: 'Upload cancelled.', cancelled: true };
      const end = Math.min(file.size, offset + chunkSize);
      let ok = false;
      let lastErr = 'Upload failed.';
      for (let attempt = 0; attempt < 3; attempt++) {
        if (cancelled) return { ok: false, error: 'Upload cancelled.', cancelled: true };
        const res = await sendChunk(offset, end);
        if (res.json && res.json.cancelled) return res.json;
        if (res.json && res.json.ok) {
          offset = res.json.data ? res.json.data.received : end;
          if (typeof onProgress === 'function') onProgress(offset, file.size);
          ok = true;
          break;
        }
        if (res.status === 409 && res.json && Number.isSafeInteger(res.json.expectedOffset)) {
          offset = res.json.expectedOffset;
          ok = true;
          break;
        }
        lastErr = (res.json && res.json.error) || lastErr;
        await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
      }
      if (!ok) {
        fetch(`/api/files/upload/${encodeURIComponent(uploadId)}`, {
          method: 'DELETE',
          credentials: 'same-origin',
          headers: { 'X-Requested-With': 'TeleToDrive' },
        }).catch(() => {});
        return { ok: false, error: lastErr };
      }
    }

    if (cancelled) return { ok: false, error: 'Upload cancelled.', cancelled: true };
    return reqJson('/api/files/upload/complete', {
      method: 'POST',
      body: JSON.stringify({ id: uploadId }),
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
