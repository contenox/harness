// These functions run in the main frame's isolated world. The tab's scripts
// cannot read the reference table, and navigation discards it with the document.
export async function readPage(snapshotId) {
  if (document.readyState === 'loading') {
    await new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
  }
  const page = { url: location.href, title: document.title };
  if (!snapshotId) return page;
  page.text = (document.body?.innerText || '').slice(0, 16000);
  const refs = new Map();
  globalThis.contenoxControls = refs;
  const controls = [];
  let remainingOptions = 200;
  const label = text => (text || '').replace(/\s+/g, ' ').trim().slice(0, 200);
  const selector = 'a[href],button,input:not([type=hidden]),textarea,select,[contenteditable=true],[contenteditable=""],[role=button],[role=link],[role=checkbox],[role=radio],[role=combobox],[role=option],[role=textbox],[role=switch],[role=tab],[role=menuitem]';
  for (const el of document.querySelectorAll(selector)) {
    if (!el.getClientRects().length || !el.checkVisibility({ visibilityProperty: true }) ||
        el.closest('[inert], [aria-hidden=true]')) continue;
    if (controls.length === 200) { page.controlsTruncated = true; break; }
    const ref = snapshotId + '-' + (controls.length + 1);
    refs.set(ref, el);
    const labelledBy = (el.getAttribute('aria-labelledby') || '').split(/\s+/)
      .map(id => document.getElementById(id)?.textContent).filter(Boolean).join(' ');
    const labels = Array.from(el.labels || [], node => node.innerText).join(' ');
    const type = el.localName === 'input' ? el.type : undefined;
    const caption = el.localName === 'button' || el.localName === 'a' || el.hasAttribute('role') ? el.innerText : '';
    const name = label(labelledBy || el.ariaLabel || labels || caption ||
      (['button', 'submit', 'reset'].includes(type) ? el.value || type : '') || el.placeholder || el.title || el.name);
    const control = { ref, role: el.getAttribute('role') || (el.isContentEditable ? 'textbox' : el.localName), type, name };
    if (el.matches(':disabled, [aria-disabled=true]')) control.disabled = true;
    if (el.readOnly || el.ariaReadOnly === 'true') control.readOnly = true;
    if (el.required || el.ariaRequired === 'true') control.required = true;
    if (el.localName === 'textarea' || (type && !['checkbox', 'radio', 'button', 'submit', 'reset'].includes(type))) {
      control.filled = Boolean(el.value);
    }
    if (['checkbox', 'radio'].includes(type)) control.checked = el.checked;
    else if (el.ariaChecked !== null) control.checked = el.ariaChecked;
    if (el.localName === 'select') {
      control.options = [];
      for (const o of el.options) {
        if (remainingOptions === 0 || control.options.length === 80) break;
        // A truncated value could select a different option. Long values can be picked with the keyboard.
        control.options.push({ label: label(o.label), value: o.value.length <= 200 ? o.value : undefined,
          selected: o.selected, disabled: o.matches(':disabled') });
        remainingOptions--;
      }
      if (el.options.length > control.options.length) control.optionsTruncated = true;
    }
    controls.push(control);
  }
  if (controls.length) page.controls = controls;
  return page;
}

export function actOnControl(action, ref, value) {
  const el = globalThis.contenoxControls?.get(ref);
  if (!el?.isConnected) throw new Error('Control reference expired. Take a new snapshot.');
  if (el.closest('[inert], [aria-disabled=true], [aria-hidden=true]') || el.matches(':disabled')) {
    throw new Error('Control is unavailable.');
  }
  el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
  const rect = el.getBoundingClientRect();
  const x = (Math.max(0, rect.left) + Math.min(innerWidth, rect.right)) / 2;
  const y = (Math.max(0, rect.top) + Math.min(innerHeight, rect.bottom)) / 2;
  if (!el.contains(document.elementFromPoint(x, y))) throw new Error('Control is hidden or covered.');
  if (action === 'click') {
    // The guest can be parked outside the window while the user is in chat.
    // Activate the verified element in its document without focusing the host window.
    el.focus({ preventScroll: true });
    el.click();
    return;
  }
  if (el.readOnly || el.ariaReadOnly === 'true') throw new Error('Control is read-only.');
  if (action === 'select_option') {
    if (el.localName !== 'select' || el.multiple) throw new Error('Choose a single-select control.');
    const option = Array.from(el.options).find(o => o.value === value);
    if (!option || option.matches(':disabled')) throw new Error('Option is missing or disabled.');
    if (option.selected) return;
    el.value = value;
  } else {
    const textInput = ['text', 'search', 'email', 'tel', 'url', 'password', 'number', 'date', 'time', 'month', 'week', 'datetime-local'];
    if (el.localName === 'textarea' || (el.localName === 'input' && textInput.includes(el.type))) {
      const before = el.value;
      el.value = value;
      if (el.value !== value) {
        el.value = before;
        throw new Error('The field does not accept that value.');
      }
    } else if (el.isContentEditable) {
      el.focus();
      const selection = getSelection();
      selection.selectAllChildren(el);
      if (!document.execCommand(value ? 'insertText' : 'delete', false, value)) throw new Error('Could not edit this field.');
      return;
    } else {
      throw new Error('Choose an editable text or date field.');
    }
  }
  el.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}
