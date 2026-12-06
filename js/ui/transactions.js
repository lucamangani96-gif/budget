// Schermata "Movimenti" + componenti riga riutilizzati dalla Home.
import { state, getCategory, getAccount, remove } from '../store.js';
import { money, currentMonth, shiftMonth, monthLabel, dayLabel } from '../models.js';
import { esc, iconHtml, toast, confirmAction } from './dom.js';
import { openTxForm } from './txform.js';
import { refresh } from './nav.js';

const TRANSFER_ICON = { icon: '⇄', color: '#8E8E93' };

export function txRow(t) {
  const cat = getCategory(t.categoryId);
  const acc = getAccount(t.accountId);
  let icon, title, sub;
  if (t.type === 'transfer') {
    icon = TRANSFER_ICON;
    title = t.note || 'Trasferimento';
    sub = `${acc?.name || '?'} → ${getAccount(t.toAccountId)?.name || '?'}`;
  } else {
    icon = cat;
    title = t.note || cat?.name || 'Senza categoria';
    sub = (t.note ? `${cat?.name || ''} · ` : '') + (acc?.name || '');
  }
  if (t.recurringId) sub += ' · 🔁';
  const sign = t.type === 'expense' ? '−' : t.type === 'income' ? '+' : '';
  return `
    <div class="swipe">
      <button class="swipe-del" data-del="${t.id}">Elimina</button>
      <button class="row tappable" data-tx="${t.id}">
        ${iconHtml(icon, 'round')}
        <div class="grow"><div class="title">${esc(title)}</div><div class="sub">${esc(sub)}</div></div>
        <div class="amount ${t.type}">${sign}${money(t.amount)}</div>
      </button>
    </div>`;
}

/** Gestisce tap (modifica), swipe a sinistra ed eliminazione in una lista di movimenti. */
export function bindTxList(container) {
  let openRow = null;
  const hideDel = (r) => setTimeout(() => { if (r !== openRow && !r.style.transform) r.parentElement.classList.remove('swiping'); }, 250);
  const closeOpen = () => {
    if (!openRow) return;
    const r = openRow;
    r.style.transform = '';
    openRow = null;
    hideDel(r);
  };

  container.addEventListener('click', async (e) => {
    const del = e.target.closest('[data-del]');
    if (del) {
      if (!(await confirmAction('Eliminare questo movimento?', '', 'Elimina movimento'))) { closeOpen(); return; }
      await remove('transactions', del.dataset.del);
      toast('Movimento eliminato');
      refresh();
      return;
    }
    const row = e.target.closest('[data-tx]');
    if (!row) return;
    if (openRow) { closeOpen(); return; }
    const tx = state.transactions.find((t) => t.id === row.dataset.tx);
    if (tx) openTxForm(tx);
  });

  let sx = 0, sy = 0, dx = 0, row = null, horizontal = null;
  container.addEventListener('touchstart', (e) => {
    const r = e.target.closest('.swipe .row');
    if (!r) return;
    if (openRow && openRow !== r) closeOpen();
    row = r; sx = e.touches[0].clientX; sy = e.touches[0].clientY; dx = 0; horizontal = null;
  }, { passive: true });
  container.addEventListener('touchmove', (e) => {
    if (!row) return;
    const x = e.touches[0].clientX - sx;
    const y = e.touches[0].clientY - sy;
    if (horizontal === null && (Math.abs(x) > 8 || Math.abs(y) > 8)) horizontal = Math.abs(x) > Math.abs(y);
    if (!horizontal) return;
    const base = row === openRow ? -88 : 0;
    dx = Math.min(0, Math.max(-110, base + x));
    row.classList.add('dragging');
    row.parentElement.classList.add('swiping');
    row.style.transform = `translateX(${dx}px)`;
  }, { passive: true });
  container.addEventListener('touchend', () => {
    if (!row) return;
    row.classList.remove('dragging');
    if (horizontal) {
      if (dx < -44) { row.style.transform = 'translateX(-88px)'; openRow = row; }
      else { row.style.transform = ''; if (openRow === row) openRow = null; hideDel(row); }
    }
    row = null;
  });
}

export function groupedList(txs) {
  if (!txs.length) return '';
  const groups = new Map();
  for (const t of txs) {
    if (!groups.has(t.date)) groups.set(t.date, []);
    groups.get(t.date).push(t);
  }
  let h = '';
  for (const [date, list] of groups) {
    const net = list.reduce((s, t) => s + (t.type === 'income' ? t.amount : t.type === 'expense' ? -t.amount : 0), 0);
    h += `<div class="day-header"><span>${esc(dayLabel(date))}</span><span>${net ? (net > 0 ? '+' : '−') + money(Math.abs(net)) : ''}</span></div>
      <div class="list">${list.map(txRow).join('')}</div>`;
  }
  return h;
}

// ----- Schermata -----
const ui = { month: currentMonth(), allMonths: false, q: '', type: 'all', cat: '', acc: '' };

export function reset() {
  Object.assign(ui, { month: currentMonth(), allMonths: false, q: '', type: 'all', cat: '', acc: '' });
}

/** Apre la lista già filtrata (es. dal Report o dal Budget). */
export function presetFilter(f) {
  reset();
  Object.assign(ui, f);
}

function filtered() {
  const q = ui.q.trim().toLowerCase();
  return state.transactions.filter((t) => {
    if (!ui.allMonths && !t.date.startsWith(ui.month)) return false;
    if (ui.type !== 'all' && t.type !== ui.type) return false;
    if (ui.cat && t.categoryId !== ui.cat) return false;
    if (ui.acc && t.accountId !== ui.acc && t.toAccountId !== ui.acc) return false;
    if (q) {
      const hay = [t.note, getCategory(t.categoryId)?.name, getAccount(t.accountId)?.name,
        getAccount(t.toAccountId)?.name, (t.amount / 100).toFixed(2).replace('.', ',')].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function render(view) {
  const typeChips = [['all', 'Tutti'], ['expense', 'Uscite'], ['income', 'Entrate'], ['transfer', 'Trasferimenti']];
  const cats = state.categories.filter((c) => !c.archived || c.id === ui.cat);
  const accs = state.accounts.filter((a) => !a.archived || a.id === ui.acc);
  view.innerHTML = `
    <div class="large-title"><h1>Movimenti</h1></div>
    <div class="month-picker ${ui.allMonths ? 'hidden' : ''}">
      <button data-m="-1" aria-label="Mese precedente">‹</button>
      <span class="m">${esc(monthLabel(ui.month))}</span>
      <button data-m="1" aria-label="Mese successivo">›</button>
    </div>
    <label class="search">
      <svg viewBox="0 0 16 16"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m11 11 3.5 3.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
      <input id="q" type="search" placeholder="Cerca note, categorie, importi" value="${esc(ui.q)}">
    </label>
    <div class="chips">
      <button class="chip ${ui.allMonths ? 'active' : ''}" id="allM">Tutti i mesi</button>
      ${typeChips.map(([v, l]) => `<button class="chip ${ui.type === v ? 'active' : ''}" data-type="${v}">${l}</button>`).join('')}
    </div>
    <div class="chips">
      <span class="chip ${ui.cat ? 'active' : ''}">
        <select id="fCat"><option value="">Categoria ▾</option>
          ${cats.map((c) => `<option value="${c.id}" ${c.id === ui.cat ? 'selected' : ''}>${esc(c.icon)} ${esc(c.name)}</option>`).join('')}
        </select></span>
      <span class="chip ${ui.acc ? 'active' : ''}">
        <select id="fAcc"><option value="">Conto ▾</option>
          ${accs.map((a) => `<option value="${a.id}" ${a.id === ui.acc ? 'selected' : ''}>${esc(a.icon)} ${esc(a.name)}</option>`).join('')}
        </select></span>
    </div>
    <div id="results"></div>`;

  const results = view.querySelector('#results');
  const renderResults = () => {
    const txs = filtered();
    let inc = 0, exp = 0;
    for (const t of txs) { if (t.type === 'income') inc += t.amount; else if (t.type === 'expense') exp += t.amount; }
    results.innerHTML = txs.length
      ? `<div class="section-footer" style="margin:4px 4px 0">${txs.length} moviment${txs.length === 1 ? 'o' : 'i'} ·
           <span class="pos">+${money(inc)}</span> · <span>−${money(exp)}</span></div>${groupedList(txs)}`
      : `<div class="empty"><div class="e">🧾</div>Nessun movimento${ui.q || ui.cat || ui.acc || ui.type !== 'all' ? ' con questi filtri' : ' in questo mese'}.<br>Tocca <b>+</b> per aggiungerne uno.</div>`;
  };
  renderResults();
  bindTxList(results);

  view.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => {
    ui.month = shiftMonth(ui.month, Number(b.dataset.m)); render(view);
  }));
  view.querySelector('#allM').addEventListener('click', () => { ui.allMonths = !ui.allMonths; render(view); });
  view.querySelectorAll('[data-type]').forEach((b) => b.addEventListener('click', () => { ui.type = b.dataset.type; render(view); }));
  view.querySelector('#fCat').addEventListener('change', (e) => { ui.cat = e.target.value; render(view); });
  view.querySelector('#fAcc').addEventListener('change', (e) => { ui.acc = e.target.value; render(view); });
  view.querySelector('#q').addEventListener('input', (e) => { ui.q = e.target.value; renderResults(); });
}
