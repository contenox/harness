// Runs in the desktop UI's isolated world. The MCP request never supplies a
// selector, an expression, a filename or coordinates. Only geometry and the
// active chat binding and visible block types leave the renderer.
function locatePreview() {
  const matches = [...document.querySelectorAll('[data-preview-session] article[data-markdown-preview]')]
    .filter(node => node.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
  if (matches.length !== 1) return null;
  const article = matches[0];
  const owner = article.closest('[data-preview-session]').dataset;
  const rect = article.getBoundingClientRect();
  if (rect.left < 0 || rect.top < 0 || rect.right > innerWidth || rect.bottom > innerHeight) return null;
  // Do not include an open dialog, menu or popover layered over the reader.
  if (document.querySelector('dialog[open], :popover-open, [role="dialog"]:not([hidden]), [role="menu"]:not([hidden])')) return null;
  for (let node = article; node.parentElement; node = node.parentElement) {
    for (const other of node.parentElement.children) {
      if (other === node || !other.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const r = other.getBoundingClientRect();
      if (r.width && r.height && r.right > rect.left + 1 && r.left < rect.right - 1 &&
          r.bottom > rect.top + 1 && r.top < rect.bottom - 1) return null;
    }
  }
  // The image is the authoritative view. Identify visible semantic blocks
  // as well, since neutral colors alone do not distinguish a tip from prose.
  const visible = selector => [...article.querySelectorAll(selector)].filter(node => {
    const box = node.getBoundingClientRect();
    return box.width && box.height && box.bottom > rect.top && box.top < rect.bottom &&
      box.right > rect.left && box.left < rect.right &&
      node.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  });
  const report = {
    scope: 'Visible portion of the local editor preview, including unsaved edits.',
    renderedCallouts: [...new Set(visible('[data-alert]').map(node => node.dataset.alert))],
    visibleTables: visible('table').length,
  };
  return {
    report,
    session: owner.previewSession, browser: owner.previewBrowser, path: owner.previewPath,
    busy: article.getAttribute('aria-busy') !== 'false',
    left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, scroll: article.scrollTop,
  };
}

const locate = '(' + locatePreview.toString() + ')()';

async function bounds(contents, isUi, id, session) {
  if (!contents || contents.isDestroyed() || !isUi(contents.getURL()) || !session) return;
  const area = await contents.executeJavaScriptInIsolatedWorld(1002, [{ code: locate }]);
  if (!area || area.browser !== id || area.session !== session || !area.path || area.busy) return;
  const zoom = contents.getZoomFactor();
  // Round inwards. Passing an empty rectangle to Electron captures the full window.
  const x = Math.ceil(area.left * zoom);
  const y = Math.ceil(area.top * zoom);
  const width = Math.floor(area.right * zoom) - x;
  const height = Math.floor(area.bottom * zoom) - y;
  if (![x, y, width, height].every(Number.isSafeInteger) || x < 0 || y < 0 || width < 2 || height < 2) return;
  return { path: area.path, scroll: area.scroll, report: area.report, rect: { x, y, width, height } };
}

export async function capturePreview(contents, isUi, id, session) {
  const before = await bounds(contents, isUi, id, session);
  if (!before) throw new Error('Open Split or Preview for a Markdown document in this chat and keep the preview visible.');
  const image = await contents.capturePage(before.rect);
  const after = await bounds(contents, isUi, id, session);
  if (image.isEmpty() || JSON.stringify(before) !== JSON.stringify(after)) {
    throw new Error('The preview moved or changed. Request a new screenshot.');
  }
  return { report: before.report, jpeg: image.toJPEG(90).toString('base64') };
}
