export const CURRENT_BUILD = '20261129-prod10';
export const ENVIRONMENT = 'production';

export function isNewVersion(version) {
  return version?.environment === ENVIRONMENT && typeof version.build === 'string' && version.build !== CURRENT_BUILD;
}

function fields(form) {
  return JSON.stringify([...form.querySelectorAll('input, textarea, select')].map(input =>
    input.type === 'file' ? [...input.files].map(file => [file.size, file.type, file.lastModified]) :
      input.type === 'checkbox' ? input.checked : input.value));
}

// A successful save or a native reset establishes a new baseline. Failed saves
// leave the draft protected, including asynchronous attachment writes.
export function protectDrafts(document) {
  const forms = [...document.querySelectorAll('#due-form, #custom-form, #material-form')];
  const touched = new Set();
  const baseline = new Map(forms.map(form => [form, fields(form)]));
  for (const form of forms) {
    form.addEventListener('input', () => touched.add(form));
    form.addEventListener('change', () => touched.add(form));
    const saved = () => { baseline.set(form, fields(form)); touched.delete(form); };
    form.addEventListener('pregnancy:form-saved', saved);
    form.addEventListener('reset', () => setTimeout(saved, 0));
  }
  return () => forms.some(form => (touched.has(form) && fields(form) !== baseline.get(form)) || form.querySelector('button[type="submit"]:disabled'));
}

function installed(worker) {
  if (!worker || worker.state === 'installed' || worker.state === 'activated') return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => finish(new Error('Update timed out')), 20000);
    const changed = () => {
      if (worker.state === 'installed' || worker.state === 'activated') finish();
      if (worker.state === 'redundant') finish(new Error('Update unavailable'));
    };
    function finish(error) {
      clearTimeout(timeout); worker.removeEventListener('statechange', changed);
      if (error) reject(error); else resolve();
    }
    worker.addEventListener('statechange', changed);
    changed();
  });
}

function workerVersion(worker) {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel();
    const timeout = setTimeout(() => { channel.port1.close(); reject(new Error('Worker version unavailable')); }, 5000);
    channel.port1.onmessage = event => { clearTimeout(timeout); channel.port1.close(); resolve(event.data); };
    worker.postMessage({ type:'GET_VERSION' }, [channel.port2]);
  });
}

export async function initUpdates() {
  const checkButton = document.querySelector('#check-update');
  const applyButton = document.querySelector('#apply-update');
  const banner = document.querySelector('#update-banner');
  const status = document.querySelector('#update-status');
  document.querySelector('#app-version').textContent = `${ENVIRONMENT === 'beta' ? 'Beta ' : ''}版本 ${CURRENT_BUILD}`;
  const hasDraft = protectDrafts(document);
  const scope = new URL('./', location.href).href;
  const workerURL = new URL('sw.js', scope).href;
  const ownsController = () => navigator.serviceWorker?.controller?.scriptURL === workerURL;
  let registration;
  let latest;
  let checking;
  let applying = false;
  let reloadRequested = false;
  let activationTimeout;
  let lastCheck = 0;
  const show = () => { banner.hidden = false; };
  const check = (manual = false) => {
    if (checking) return checking;
    lastCheck = Date.now();
    if (manual) status.textContent = '正在检查更新…';
    checkButton.disabled = true;
    checking = (async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      try {
        const versionURL = new URL('version.json', scope);
        versionURL.searchParams.set('t', String(Date.now()));
        const response = await fetch(versionURL, { cache:'no-store', signal:controller.signal });
        if (!response.ok) throw new Error('Version unavailable');
        const version = await response.json();
        if (version.environment !== ENVIRONMENT || typeof version.build !== 'string') throw new Error('Environment mismatch');
        latest = version;
        await registration?.update();
        if (isNewVersion(version) || (registration?.waiting && ownsController())) {
          show(); status.textContent = '新版已发现，可以在保存内容后更新。';
        } else if (manual) status.textContent = '当前已是最新版本。';
      } catch {
        if (manual) status.textContent = '暂时无法检查更新，请联网后再试。本机记录会保留。';
      } finally { clearTimeout(timeout); checkButton.disabled = false; checking = undefined; }
    })();
    return checking;
  };
  checkButton.addEventListener('click', () => check(true));
  applyButton.addEventListener('click', async () => {
    if (hasDraft()) { status.textContent = '先保存正在填写的内容，再点击“立即更新”，这样就不会丢失草稿。'; return; }
    if (applying) return;
    applying = true; applyButton.disabled = true;
    status.textContent = '正在准备新版，请稍等…';
    try {
      await check();
      if (!registration) throw new Error('Service worker unavailable');
      await registration.update();
      await installed(registration.installing);
      // Recheck after network/installation waits: the user may have started typing.
      if (hasDraft()) throw new Error('Draft in progress');
      if (registration.waiting) {
        const candidate = await workerVersion(registration.waiting);
        if (candidate.environment !== ENVIRONMENT || (latest && candidate.build !== latest.build)) throw new Error('Deployment still propagating');
        if (hasDraft()) throw new Error('Draft in progress');
        reloadRequested = true;
        activationTimeout = setTimeout(() => {
          reloadRequested = false; applying = false; applyButton.disabled = false;
          status.textContent = '更新暂未完成，请稍后再试。本机记录会保留。';
        }, 15000);
        registration.waiting.postMessage({ type:'SKIP_WAITING' });
      } else {
        // Another tab may already have activated the new worker. Verify it first.
        const active = await workerVersion(registration.active);
        if (active.environment !== ENVIRONMENT || (latest && active.build !== latest.build)) throw new Error('New worker not ready');
        if (hasDraft()) throw new Error('Draft in progress');
        location.reload();
      }
    } catch {
      reloadRequested = false; applying = false; applyButton.disabled = false;
      status.textContent = hasDraft() ? '请先保存正在填写的内容，再更新。' : '新版暂未准备好，请联网后稍后再试。本机记录会保留。';
    }
  });

  if ('serviceWorker' in navigator) {
    let hadController = ownsController();
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (navigator.serviceWorker.controller?.scriptURL !== new URL('sw.js', scope).href) return;
      if (reloadRequested) {
        clearTimeout(activationTimeout); reloadRequested = false;
        if (!hasDraft()) { location.reload(); return; }
        applying = false; applyButton.disabled = false;
        status.textContent = '新版已就绪，请先保存正在填写的内容，再更新。';
      } else if (hadController) {
        status.textContent = '新版已就绪，下次打开会尽量使用新版；也可保存内容后立即更新。';
        show();
      }
      hadController = true;
    });
    try {
      registration = await navigator.serviceWorker.register('./sw.js', { scope:'./', updateViaCache:'none' });
      if (registration.scope !== scope) throw new Error('Unexpected scope');
      const watch = () => {
        const worker = registration.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed' && registration.waiting && ownsController()) show();
        });
      };
      registration.addEventListener('updatefound', watch); watch();
      if (registration.waiting && ownsController()) show();
    } catch { status.textContent = '离线更新暂不可用，可联网后重新打开；本机记录会保留。'; }
  } else { status.textContent = '此浏览器不支持离线更新，请联网后重新打开。'; }
  await check();
  const resume = () => { if (document.visibilityState === 'visible' && Date.now() - lastCheck > 30000) check(); };
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('pageshow', resume);
  window.addEventListener('online', () => check());
  setInterval(() => { if (document.visibilityState === 'visible') check(); }, 5 * 60 * 1000);
}
