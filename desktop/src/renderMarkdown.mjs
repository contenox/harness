import { BrowserWindow } from 'electron';
import { randomUUID } from 'node:crypto';

const dialects = new Set(['github', 'gitlab', 'devto', 'docusaurus', 'commonmark']);

// A short-lived, sandboxed renderer keeps model-authored drafts separate from
// the open document, editor cookies, workspaces, and the shared browser tab.
export async function renderMarkdown(uiUrl, { markdown, dialect, page = 1 }) {
  if (!dialects.has(dialect) || typeof markdown !== 'string' || !markdown.trim() || markdown.length > 20000 ||
      !Number.isSafeInteger(page) || page < 1) {
    throw new Error('Supply a supported dialect, 1–20000 Markdown characters and a positive page number.');
  }
  const url = new URL('/preview.html', uiUrl);
  const win = new BrowserWindow({
    show: false, useContentSize: true, width: 820, height: 1000,
    webPreferences: {
      sandbox: true, nodeIntegration: false, contextIsolation: true,
      backgroundThrottling: false, partition: 'markdown-' + randomUUID(),
    },
  });
  const wc = win.webContents;
  const close = () => { if (!win.isDestroyed()) win.destroy(); };
  const timer = setTimeout(close, 18000);
  try {
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
    wc.session.setPermissionRequestHandler((_wc, _permission, done) => done(false));
    wc.session.webRequest.onBeforeRequest((request, done) => {
      const target = new URL(request.url);
      const local = target.origin === url.origin && !target.pathname.startsWith('/api/');
      done({ cancel: !local || request.method !== 'GET' });
    });
    await win.loadURL(url.href);
    if (wc.getURL() !== url.href) throw new Error('Document preview unavailable.');
    const input = JSON.stringify([markdown, dialect, page]);
    const report = await wc.executeJavaScript('window.renderDraft(...' + input + ')');
    const capture = await wc.capturePage();
    if (capture.isEmpty()) throw new Error('Draft did not render.');
    return { report, jpeg: capture.toJPEG(88).toString('base64') };
  } finally {
    clearTimeout(timer);
    close();
  }
}
