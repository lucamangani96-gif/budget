// Utility per l'interfaccia: escaping, toast, sheet modali, action sheet.

export function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export const CHEVRON = '<svg class="chev" viewBox="0 0 10 16"><path d="M2 2l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export const BACK = '<svg viewBox="0 0 12 20"><path d="M10 2 2 10l8 8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** Icona tonda/quadrata con emoji su sfondo colorato. */
export function iconHtml(item, cls = '') {
  const color = item?.color || '#8E8E93';
  return `<span class="icon ${cls}" style="background:${esc(color)}26">${esc(item?.icon || '❔')}</span>`;
}

let toastTimer;
export function toast(msg, ms = 2400) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

export function haptic() {
  if (navigator.vibrate) navigator.vibrate(10);
}

// ----- Sheet modali impilabili -----
let depth = 0;

function lockScroll(on) {
  document.body.style.overflow = on ? 'hidden' : '';
}

/**
 * Apre un pannello dal basso.
 * opts: { title, html, saveLabel?, cancelLabel?, onSave?(sheetEl) → false per restare aperto,
 *         onMount?(sheetEl, close), onCancel?(), compact? }
 */
export function openSheet(opts) {
  const { title = '', html = '', saveLabel = null, cancelLabel = 'Annulla', onSave, onMount, compact = false } = opts;
  depth++;
  const z = 100 + depth * 2;
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  backdrop.style.zIndex = z;
  const sheet = document.createElement('section');
  sheet.className = 'sheet' + (compact ? ' compact' : '');
  sheet.style.zIndex = z + 1;
  sheet.setAttribute('role', 'dialog');
  sheet.innerHTML = `
    <header class="sheet-head">
      <button class="cancel">${esc(cancelLabel)}</button>
      <h2>${esc(title)}</h2>
      <button class="save"${saveLabel ? '' : ' style="visibility:hidden"'}>${esc(saveLabel || '')}</button>
    </header>
    <div class="sheet-body">${html}</div>`;
  document.body.append(backdrop, sheet);
  lockScroll(true);

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    sheet.classList.remove('open');
    backdrop.classList.remove('open');
    depth--;
    if (depth === 0) lockScroll(false);
    setTimeout(() => { sheet.remove(); backdrop.remove(); }, 320);
  };

  const cancel = () => { if (closed) return; close(); if (opts.onCancel) opts.onCancel(); };
  sheet.querySelector('.cancel').onclick = cancel;
  backdrop.onclick = cancel;
  const saveBtn = sheet.querySelector('.save');
  saveBtn.onclick = async () => {
    if (!onSave) return close();
    saveBtn.disabled = true;
    try {
      const res = await onSave(sheet, close);
      if (res !== false) close();
    } catch (e) {
      console.error(e);
      toast('Errore: ' + (e.message || e));
    } finally {
      saveBtn.disabled = false;
    }
  };

  requestAnimationFrame(() => requestAnimationFrame(() => {
    backdrop.classList.add('open');
    sheet.classList.add('open');
  }));
  if (onMount) onMount(sheet, close);
  return { el: sheet, close };
}

/** Action sheet iOS. actions: [{label, value, destructive?}] → Promise<value|null> */
export function actionSheet({ title = '', message = '', actions = [] }) {
  return new Promise((resolve) => {
    depth++;
    const z = 100 + depth * 2;
    const backdrop = document.createElement('div');
    backdrop.className = 'sheet-backdrop';
    backdrop.style.zIndex = z;
    const sheet = document.createElement('section');
    sheet.className = 'sheet action-sheet';
    sheet.style.zIndex = z + 1;
    const head = title || message
      ? `<div class="msg">${title ? `<b>${esc(title)}</b>` : ''}${esc(message)}</div>` : '';
    sheet.innerHTML = `
      <div class="group">${head}${actions.map((a, i) =>
        `<button data-i="${i}" class="${a.destructive ? 'destructive' : ''}">${esc(a.label)}</button>`).join('')}</div>
      <div class="group"><button class="cancel">Annulla</button></div>`;
    document.body.append(backdrop, sheet);
    lockScroll(true);
    const done = (val) => {
      sheet.classList.remove('open');
      backdrop.classList.remove('open');
      depth--;
      if (depth === 0) lockScroll(false);
      setTimeout(() => { sheet.remove(); backdrop.remove(); }, 320);
      resolve(val);
    };
    backdrop.onclick = () => done(null);
    sheet.querySelector('.cancel').onclick = () => done(null);
    sheet.querySelectorAll('[data-i]').forEach((b) => {
      b.onclick = () => done(actions[Number(b.dataset.i)].value);
    });
    requestAnimationFrame(() => requestAnimationFrame(() => {
      backdrop.classList.add('open');
      sheet.classList.add('open');
    }));
  });
}

export const confirmAction = async (title, message, label = 'Elimina') =>
  (await actionSheet({ title, message, actions: [{ label, value: true, destructive: true }] })) === true;

/** Collega un selettore a "chip" (data-value) e restituisce una funzione per leggere il valore. */
export function bindChoice(container, selector, onChange) {
  container.querySelectorAll(selector).forEach((b) => {
    b.addEventListener('click', () => {
      container.querySelectorAll(selector).forEach((x) => x.classList.toggle('active', x === b));
      onChange && onChange(b.dataset.value);
    });
  });
}
