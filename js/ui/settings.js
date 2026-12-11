// Schermata "Altro": conti, categorie, ricorrenti, backup e info.
import { state, save, remove, deleteCategory, setSetting, importData, wipeAll, getCategory, getAccount } from '../store.js';
import { money, parseAmount, centsToInput, accountBalance, shortDate, today } from '../models.js';
import { FREQUENCIES, runRecurring } from '../recurring.js';
import { backupBlob, csvBlob, shareOrDownload, readBackupFile } from '../backup.js';
import { COLORS, EMOJIS } from '../seed.js';
import { esc, iconHtml, openSheet, actionSheet, confirmAction, toast, CHEVRON, BACK } from './dom.js';
import { refresh } from './nav.js';
import { openBalancesSheet } from './balances.js';

export const APP_VERSION = '1.1.1';
let page = 'root';

export function reset() { page = 'root'; }
export function openSettingsPage(p) { page = p; window.scrollTo(0, 0); refresh(); }

const header = (title) => `
  <button class="nav-back" id="back">${BACK} Altro</button>
  <div class="large-title"><h1>${esc(title)}</h1></div>`;

export function render(view) {
  const pages = { root: renderRoot, accounts: renderAccounts, categories: renderCategories, recurring: renderRecurring, backup: renderBackup };
  (pages[page] || renderRoot)(view);
  view.querySelector('#back')?.addEventListener('click', () => openSettingsPage('root'));
}

// ----- Root -----
function renderRoot(view) {
  const last = state.settings.lastBackupAt;
  const activeRec = state.recurring.filter((r) => r.active).length;
  view.innerHTML = `
    <div class="large-title"><h1>Altro</h1></div>
    <div class="section-title">Gestione</div>
    <div class="list">
      <button class="row" data-p="accounts"><span class="icon" style="background:#5856D626">🏦</span>
        <div class="grow"><div class="title">Conti e metodi di pagamento</div></div>
        <span class="value">${state.accounts.filter((a) => !a.archived).length}</span>${CHEVRON}</button>
      <button class="row" data-p="categories"><span class="icon" style="background:#FF950026">🏷️</span>
        <div class="grow"><div class="title">Categorie</div></div>
        <span class="value">${state.categories.filter((c) => !c.archived).length}</span>${CHEVRON}</button>
      <button class="row" data-p="recurring"><span class="icon" style="background:#34C75926">🔁</span>
        <div class="grow"><div class="title">Movimenti ricorrenti</div></div>
        <span class="value">${activeRec}</span>${CHEVRON}</button>
    </div>

    <div class="section-title">Dati</div>
    <div class="list">
      <button class="row" data-p="backup"><span class="icon" style="background:#007AFF26">💾</span>
        <div class="grow"><div class="title">Backup e ripristino</div>
          <div class="sub">${last ? 'Ultimo backup: ' + esc(new Date(last).toLocaleDateString('it-IT')) : 'Nessun backup eseguito'}</div></div>${CHEVRON}</button>
    </div>
    <div class="section-footer">I dati sono salvati solo su questo iPhone. Esporta un backup per trasferirli su un nuovo telefono.</div>

    <div class="section-title">Info</div>
    <div class="list">
      <div class="row no-icon"><div class="grow">Versione</div><span class="value">${APP_VERSION}</span></div>
      <div class="row no-icon"><div class="grow">Movimenti registrati</div><span class="value">${state.transactions.length}</span></div>
      <div class="row no-icon"><div class="grow">Archiviazione protetta</div><span class="value" id="persist">…</span></div>
    </div>
    <div class="section-footer" id="installHint"></div>

    <button class="btn danger mt2" id="wipe">Cancella tutti i dati</button>
  `;
  view.querySelectorAll('[data-p]').forEach((b) => b.addEventListener('click', () => openSettingsPage(b.dataset.p)));

  const persistEl = view.querySelector('#persist');
  if (navigator.storage?.persisted) {
    navigator.storage.persisted().then((p) => { persistEl.textContent = p ? 'Sì ✓' : 'No'; }).catch(() => { persistEl.textContent = '—'; });
  } else persistEl.textContent = '—';
  const standalone = window.navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (!standalone) {
    view.querySelector('#installHint').innerHTML =
      '⚠️ Stai usando l\'app da Safari. Per installarla e proteggere i dati: tocca <b>Condividi</b> → <b>Aggiungi alla schermata Home</b>.';
  }

  view.querySelector('#wipe').addEventListener('click', async () => {
    if (!(await confirmAction('Cancellare tutti i dati?', 'Movimenti, conti, categorie, budget e ricorrenti verranno eliminati da questo telefono.', 'Continua'))) return;
    if (!(await confirmAction('Sei sicuro?', 'L\'operazione non si può annullare. Hai fatto un backup?', 'Cancella definitivamente'))) return;
    await wipeAll();
    toast('Dati cancellati');
    refresh();
  });
}

// ----- Editor condiviso (conti e categorie) -----
function pickerHtml(item) {
  return `
    <div class="preview-icon"><span class="icon round" id="prev" style="background:${esc(item.color)}26">${esc(item.icon)}</span></div>
    <div class="section-title">Icona</div>
    <div class="list"><div class="emoji-row" id="emojis">
      ${EMOJIS.map((e) => `<button data-e="${e}" class="${e === item.icon ? 'active' : ''}">${e}</button>`).join('')}
    </div>
    <div class="field-row"><label>Altra emoji</label><input id="customEmoji" maxlength="16" placeholder="Tocca e scegli 😀"></div></div>
    <div class="section-title">Colore</div>
    <div class="list"><div class="color-row" id="colors">
      ${COLORS.map((c) => `<button data-c="${c}" style="background:${c}" class="${c === item.color ? 'active' : ''}" aria-label="Colore"></button>`).join('')}
    </div></div>`;
}

function bindPicker(el, item) {
  const prev = el.querySelector('#prev');
  const upd = () => { prev.textContent = item.icon; prev.style.background = item.color + '26'; };
  el.querySelector('#emojis').addEventListener('click', (e) => {
    const b = e.target.closest('[data-e]');
    if (!b) return;
    item.icon = b.dataset.e;
    el.querySelectorAll('#emojis button').forEach((x) => x.classList.toggle('active', x === b));
    upd();
  });
  el.querySelector('#customEmoji').addEventListener('input', (e) => {
    // Solo il primo carattere/emoji (anche composte, es. 👨‍👩‍👧), così l'icona resta nel suo spazio.
    const raw = e.target.value.trim();
    const v = typeof Intl !== 'undefined' && Intl.Segmenter
      ? ([...new Intl.Segmenter('it', { granularity: 'grapheme' }).segment(raw)][0]?.segment || '')
      : [...raw].slice(0, 2).join('');
    if (v) { item.icon = v; el.querySelectorAll('#emojis button').forEach((x) => x.classList.remove('active')); upd(); }
  });
  el.querySelector('#colors').addEventListener('click', (e) => {
    const b = e.target.closest('[data-c]');
    if (!b) return;
    item.color = b.dataset.c;
    el.querySelectorAll('#colors button').forEach((x) => x.classList.toggle('active', x === b));
    upd();
  });
}

// ----- Conti -----
/** onSaved(account) opzionale: se presente, viene chiamato al posto del refresh. */
export function openAccountEditor(acc, onSaved) {
  const isNew = !acc;
  const item = acc ? { ...acc } : { name: '', icon: '💳', color: '#007AFF', initialBalance: 0, archived: false, order: state.accounts.length };
  const used = !isNew && state.transactions.some((t) => t.accountId === item.id || t.toAccountId === item.id);
  openSheet({
    title: isNew ? 'Nuovo conto' : 'Modifica conto',
    saveLabel: 'Salva',
    html: `
      <div class="list mt">
        <div class="field-row"><label>Nome</label><input id="name" class="left" placeholder="Es. Carta di credito" value="${esc(item.name)}" maxlength="40"></div>
        <div class="field-row"><label>${isNew ? 'Saldo attuale €' : 'Saldo iniziale €'}</label>
          <input id="ib" inputmode="decimal" placeholder="0,00" value="${item.initialBalance ? centsToInput(item.initialBalance) : ''}">
          <button class="sign-btn" id="ibSign" aria-label="Cambia segno">±</button></div>
      </div>
      <div class="section-footer">${isNew
        ? 'Quanto hai adesso su questo conto.'
        : 'Il saldo che avevi prima di iniziare a usare l\'app. Per indicare quanto hai adesso usa <b>Aggiorna saldi attuali</b> nella pagina Conti.'}
        Usa <b>±</b> per un valore negativo.</div>
      ${pickerHtml(item)}
      ${isNew ? '' : `
        <div class="list mt2">
          <div class="field-row"><label>Archiviato</label><span style="flex:1"></span>
            <label class="switch"><input type="checkbox" id="arch" ${item.archived ? 'checked' : ''}><span></span></label></div>
        </div>
        <div class="section-footer">Un conto archiviato non compare più nelle scelte, ma i suoi movimenti restano.</div>
        ${used ? '' : '<button class="btn danger mt2" id="del">Elimina conto</button>'}`}`,
    onMount: (el, close) => {
      bindPicker(el, item);
      el.querySelector('#ibSign').addEventListener('click', () => {
        const i = el.querySelector('#ib');
        const v = i.value.trim();
        i.value = v.startsWith('-') ? v.slice(1) : '-' + v;
      });
      el.querySelector('#del')?.addEventListener('click', async () => {
        if (!(await confirmAction(`Eliminare "${item.name}"?`, ''))) return;
        await remove('accounts', item.id);
        close(); toast('Conto eliminato'); refresh();
      });
    },
    onSave: async (el) => {
      const name = el.querySelector('#name').value.trim();
      if (!name) { toast('Inserisci un nome'); return false; }
      const ibStr = el.querySelector('#ib').value.trim();
      const ib = ibStr && ibStr !== '-' ? parseAmount(ibStr) : 0;
      if (Number.isNaN(ib)) { toast('Saldo non valido'); return false; }
      const arch = el.querySelector('#arch');
      const saved = await save('accounts', { ...item, name, initialBalance: ib, archived: arch ? arch.checked : false });
      toast('Conto salvato');
      if (onSaved) onSaved(saved); else refresh();
    },
  });
}

function renderAccounts(view) {
  const active = state.accounts.filter((a) => !a.archived);
  const archived = state.accounts.filter((a) => a.archived);
  const row = (a) => `<button class="row" data-id="${a.id}">${iconHtml(a)}
    <div class="grow"><div class="title">${esc(a.name)}</div><div class="sub">Saldo iniziale ${money(a.initialBalance)}</div></div>
    <span class="value">${money(accountBalance(a.id))}</span>${CHEVRON}</button>`;
  view.innerHTML = `${header('Conti')}
    <button class="btn mt" id="setBal">Aggiorna saldi attuali</button>
    <div class="section-footer">Indica quanto hai adesso su ogni conto: l'app corregge i saldi tenendo conto dei movimenti.</div>
    <div class="section-title">I tuoi conti</div>
    <div class="list">${active.map(row).join('')}
      <button class="row action" id="add"><span class="icon" style="background:var(--fill)">＋</span><div class="grow">Aggiungi conto</div></button></div>
    ${archived.length ? `<div class="section-title">Archiviati</div><div class="list">${archived.map(row).join('')}</div>` : ''}`;
  view.querySelectorAll('[data-id]').forEach((b) => b.addEventListener('click', () =>
    openAccountEditor(state.accounts.find((a) => a.id === b.dataset.id))));
  view.querySelector('#add').addEventListener('click', () => openAccountEditor(null));
  view.querySelector('#setBal').addEventListener('click', () => openBalancesSheet());
}

// ----- Categorie -----
/** Usato anche dal modulo movimenti (pulsante "Nuova"). onSaved(cat) opzionale. */
export function openCategoryEditor(cat, type = 'expense', onSaved) {
  const isNew = !cat;
  const item = cat ? { ...cat } : { name: '', icon: '📦', color: '#8E8E93', type, archived: false, order: state.categories.length };
  const usedTx = isNew ? 0 : state.transactions.filter((t) => t.categoryId === item.id).length;
  const usedRec = isNew ? 0 : state.recurring.filter((r) => r.template?.categoryId === item.id).length;
  openSheet({
    title: isNew ? 'Nuova categoria' : 'Modifica categoria',
    saveLabel: 'Salva',
    html: `
      ${isNew ? `<div class="segmented mt" id="typeSeg">
        <button data-v="expense" class="${item.type === 'expense' ? 'active' : ''}">Uscita</button>
        <button data-v="income" class="${item.type === 'income' ? 'active' : ''}">Entrata</button></div>` : ''}
      <div class="list mt">
        <div class="field-row"><label>Nome</label><input id="name" class="left" placeholder="Es. Palestra" value="${esc(item.name)}" maxlength="30"></div>
      </div>
      ${pickerHtml(item)}
      ${isNew ? '' : `
        <div class="list mt2">
          <div class="field-row"><label>Archiviata</label><span style="flex:1"></span>
            <label class="switch"><input type="checkbox" id="arch" ${item.archived ? 'checked' : ''}><span></span></label></div>
        </div>
        <div class="section-footer">Una categoria archiviata non compare più nelle scelte, ma resta nei movimenti passati e nei report.</div>
        <button class="btn danger mt2" id="del">Elimina categoria</button>
        ${usedTx || usedRec ? `<div class="section-footer">Usata in ${usedTx} moviment${usedTx === 1 ? 'o' : 'i'}${usedRec ? ` e ${usedRec} ricorrenz${usedRec === 1 ? 'a' : 'e'}` : ''}: eliminandola potrai spostarli in un'altra categoria.</div>` : ''}`}`,
    onMount: (el, close) => {
      bindPicker(el, item);
      el.querySelectorAll('#typeSeg button').forEach((b) => b.addEventListener('click', () => {
        item.type = b.dataset.v;
        el.querySelectorAll('#typeSeg button').forEach((x) => x.classList.toggle('active', x === b));
      }));
      el.querySelector('#del')?.addEventListener('click', async () => {
        if (!usedTx && !usedRec) {
          if (!(await confirmAction(`Eliminare "${item.name}"?`, ''))) return;
          await deleteCategory(item.id);
          close(); toast('Categoria eliminata'); refresh();
          return;
        }
        const others = state.categories.filter((c) => c.type === item.type && c.id !== item.id && !c.archived);
        if (!others.length) {
          toast('Crea prima un\'altra categoria dove spostare i movimenti', 3500);
          return;
        }
        pickTargetCategory(item, others, usedTx, usedRec, async (target) => {
          await deleteCategory(item.id, target.id);
          close();
          toast(`Categoria eliminata · spostato tutto in "${target.name}"`, 3000);
          refresh();
        });
      });
    },
    onSave: async (el) => {
      const name = el.querySelector('#name').value.trim();
      if (!name) { toast('Inserisci un nome'); return false; }
      const arch = el.querySelector('#arch');
      const saved = await save('categories', { ...item, name, archived: arch ? arch.checked : false });
      toast('Categoria salvata');
      if (onSaved) onSaved(saved); else refresh();
    },
  });
}

/** Chiede in quale categoria spostare i movimenti prima di eliminarne una. */
function pickTargetCategory(item, others, usedTx, usedRec, onPick) {
  const what = [usedTx ? `${usedTx} moviment${usedTx === 1 ? 'o' : 'i'}` : '', usedRec ? `${usedRec} ricorrenz${usedRec === 1 ? 'a' : 'e'}` : '']
    .filter(Boolean).join(' e ');
  const one = usedTx + usedRec === 1;
  const fem = !usedTx; // solo ricorrenze → femminile
  const moved = one ? (fem ? 'spostata' : 'spostato') : (fem ? 'spostate' : 'spostati');
  openSheet({
    title: 'Sposta in…',
    html: `
      <div class="section-footer" style="margin-top:8px">"${esc(item.name)}" è usata in ${what}. Scegli la categoria in cui spostar${one ? (fem ? 'la' : 'lo') : (fem ? 'le' : 'li')}: poi "${esc(item.name)}" verrà eliminata.</div>
      <div class="list mt">${others.map((c) => `<button class="row" data-id="${c.id}">${iconHtml(c)}
        <div class="grow"><div class="title">${esc(c.name)}</div></div>${CHEVRON}</button>`).join('')}</div>`,
    onMount: (el, close) => {
      el.querySelectorAll('[data-id]').forEach((b) => b.addEventListener('click', async () => {
        const target = others.find((c) => c.id === b.dataset.id);
        if (!(await confirmAction(`Eliminare "${item.name}"?`, `${what[0].toUpperCase() + what.slice(1)} ${one ? 'verrà' : 'verranno'} ${moved} in "${target.name}".`, 'Elimina e sposta'))) return;
        close();
        try { await onPick(target); } catch (e) { console.error(e); toast('Errore: ' + (e.message || e)); }
      }));
    },
  });
}

function renderCategories(view) {
  const section = (type, label) => {
    const list = state.categories.filter((c) => c.type === type && !c.archived);
    return `<div class="section-title">${label}</div>
      <div class="list">${list.map((c) => `<button class="row" data-id="${c.id}">${iconHtml(c)}
        <div class="grow"><div class="title">${esc(c.name)}</div></div>${CHEVRON}</button>`).join('')}
        <button class="row action" data-add="${type}"><span class="icon" style="background:var(--fill)">＋</span><div class="grow">Aggiungi categoria</div></button></div>`;
  };
  const archived = state.categories.filter((c) => c.archived);
  view.innerHTML = `${header('Categorie')}
    ${section('expense', 'Uscite')}
    ${section('income', 'Entrate')}
    ${archived.length ? `<div class="section-title">Archiviate</div><div class="list">${archived.map((c) => `<button class="row" data-id="${c.id}">${iconHtml(c)}
      <div class="grow"><div class="title">${esc(c.name)}</div><div class="sub">${c.type === 'expense' ? 'Uscita' : 'Entrata'}</div></div>${CHEVRON}</button>`).join('')}</div>` : ''}`;
  view.querySelectorAll('[data-id]').forEach((b) => b.addEventListener('click', () => openCategoryEditor(getCategory(b.dataset.id))));
  view.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', () => openCategoryEditor(null, b.dataset.add)));
}

// ----- Ricorrenti -----
function recTitle(r) {
  const t = r.template || {};
  if (t.type === 'transfer') return t.note || `Trasferimento → ${getAccount(t.toAccountId)?.name || '?'}`;
  return t.note || getCategory(t.categoryId)?.name || 'Ricorrente';
}

function openRecurringEditor(r) {
  const t = { ...r.template };
  const isT = t.type === 'transfer';
  const cats = state.categories.filter((c) => c.type === t.type && (!c.archived || c.id === t.categoryId));
  const accs = state.accounts.filter((a) => !a.archived || a.id === t.accountId || a.id === t.toAccountId);
  const opts = (list, sel) => list.map((x) => `<option value="${x.id}" ${x.id === sel ? 'selected' : ''}>${esc(x.icon)} ${esc(x.name)}</option>`).join('');
  openSheet({
    title: 'Ricorrenza',
    saveLabel: 'Salva',
    html: `
      <div class="amount-input"><span class="cur">€</span>
        <input id="amt" inputmode="decimal" value="${centsToInput(t.amount)}"></div>
      <div class="center muted small">${t.type === 'expense' ? 'Uscita' : t.type === 'income' ? 'Entrata' : 'Trasferimento'}</div>
      <div class="list mt2">
        ${isT ? '' : `<div class="field-row"><label>Categoria</label><select id="cat">${opts(cats, t.categoryId)}</select></div>`}
        <div class="field-row"><label>${isT ? 'Da conto' : 'Conto'}</label><select id="acc">${opts(accs, t.accountId)}</select></div>
        ${isT ? `<div class="field-row"><label>A conto</label><select id="toAcc">${opts(accs, t.toAccountId)}</select></div>` : ''}
        <div class="field-row"><label>Nota</label><input id="note" class="left" value="${esc(t.note || '')}" maxlength="140" placeholder="Facoltativa"></div>
      </div>
      <div class="list mt2">
        <div class="field-row"><label>Frequenza</label><select id="freq">${Object.entries(FREQUENCIES).map(([v, l]) =>
          `<option value="${v}" ${v === r.frequency ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="field-row"><label>Prossima data</label><input type="date" id="next" value="${esc(r.nextDate)}"></div>
        <div class="field-row"><label>Fine (facoltativa)</label><input type="date" id="end" value="${esc(r.endDate || '')}"></div>
        <div class="field-row"><label>Attiva</label><span style="flex:1"></span>
          <label class="switch"><input type="checkbox" id="active" ${r.active ? 'checked' : ''}><span></span></label></div>
      </div>
      <div class="section-footer">Le modifiche valgono per i prossimi movimenti; quelli già registrati non cambiano.</div>
      <button class="btn danger mt2" id="del">Elimina ricorrenza</button>`,
    onMount: (el, close) => {
      el.querySelector('#del').addEventListener('click', async () => {
        if (!(await confirmAction('Eliminare la ricorrenza?', 'I movimenti già registrati resteranno.', 'Elimina ricorrenza'))) return;
        await remove('recurring', r.id);
        close(); toast('Ricorrenza eliminata'); refresh();
      });
    },
    onSave: async (el) => {
      const amount = parseAmount(el.querySelector('#amt').value);
      if (!(amount > 0)) { toast('Importo non valido'); return false; }
      const next = el.querySelector('#next').value;
      if (!next) { toast('Inserisci la prossima data'); return false; }
      const end = el.querySelector('#end').value || null;
      const template = {
        ...t, amount,
        categoryId: isT ? null : el.querySelector('#cat').value,
        accountId: el.querySelector('#acc').value,
        toAccountId: isT ? el.querySelector('#toAcc').value : null,
        note: el.querySelector('#note').value.trim(),
      };
      if (isT && template.accountId === template.toAccountId) { toast('I due conti devono essere diversi'); return false; }
      const freq = el.querySelector('#freq').value;
      // Se cambia la frequenza, il giorno di riferimento diventa quello della prossima data.
      const startDate = freq !== r.frequency || next !== r.nextDate ? next : r.startDate;
      await save('recurring', { ...r, template, frequency: freq, nextDate: next, startDate, endDate: end, active: el.querySelector('#active').checked });
      const n = await runRecurring();
      toast(n ? `Salvata · ${n} movimenti aggiunti` : 'Ricorrenza salvata');
      refresh();
    },
  });
}

function renderRecurring(view) {
  const row = (r) => {
    const t = r.template || {};
    const icon = t.type === 'transfer' ? { icon: '⇄', color: '#8E8E93' } : getCategory(t.categoryId);
    const sign = t.type === 'expense' ? '−' : t.type === 'income' ? '+' : '';
    return `<button class="row" data-id="${r.id}">${iconHtml(icon, 'round')}
      <div class="grow"><div class="title">${esc(recTitle(r))}</div>
        <div class="sub">${esc(FREQUENCIES[r.frequency] || '')}${r.active ? ` · prossimo ${esc(shortDate(r.nextDate))}` : ''}${r.endDate ? ` · fino al ${esc(shortDate(r.endDate))}` : ''}</div></div>
      <span class="amount ${t.type}">${sign}${money(t.amount)}</span></button>`;
  };
  const active = state.recurring.filter((r) => r.active).sort((a, b) => (a.nextDate < b.nextDate ? -1 : 1));
  const paused = state.recurring.filter((r) => !r.active);
  let monthly = 0;
  for (const r of active) {
    const k = { weekly: 52 / 12, monthly: 1, yearly: 1 / 12 }[r.frequency] || 0;
    const t = r.template;
    if (t.type === 'expense') monthly -= t.amount * k; else if (t.type === 'income') monthly += t.amount * k;
  }
  view.innerHTML = `${header('Ricorrenti')}
    ${active.length || paused.length ? '' : `<div class="empty"><div class="e">🔁</div>Nessun movimento ricorrente.<br>Quando aggiungi un movimento, attiva <b>Ripeti</b> per farlo ripetere in automatico (affitto, stipendio, abbonamenti…).</div>`}
    ${active.length ? `<div class="list">${active.map(row).join('')}</div>
      <div class="section-footer">Impatto mensile stimato: <b class="${monthly < 0 ? 'neg' : 'pos'}">${monthly < 0 ? '−' : '+'}${money(Math.abs(Math.round(monthly)))}</b></div>` : ''}
    ${paused.length ? `<div class="section-title">In pausa</div><div class="list">${paused.map(row).join('')}</div>` : ''}`;
  view.querySelectorAll('[data-id]').forEach((b) => b.addEventListener('click', () =>
    openRecurringEditor(state.recurring.find((r) => r.id === b.dataset.id))));
}

// ----- Backup -----
function renderBackup(view) {
  const last = state.settings.lastBackupAt;
  view.innerHTML = `${header('Backup')}
    <div class="card">
      <b>💾 I tuoi dati restano su questo iPhone.</b>
      <p class="small muted" style="margin:6px 0 0">Esporta regolarmente un backup e salvalo su <b>File → iCloud Drive</b>, oppure invialo via AirDrop o email.
      Se cambi telefono, installa l'app sul nuovo iPhone e usa <b>Importa backup</b>.</p>
    </div>

    <div class="section-title">Esporta</div>
    <button class="btn" id="exp">Esporta backup completo</button>
    <div class="section-footer">${last ? `Ultimo backup: ${esc(new Date(last).toLocaleString('it-IT', { dateStyle: 'long', timeStyle: 'short' }))}` : 'Non hai ancora esportato nessun backup.'}</div>
    <button class="btn secondary mt" id="csv">Esporta movimenti in CSV (Excel/Numbers)</button>

    <div class="section-title">Ripristina</div>
    <button class="btn secondary" id="imp">Importa backup…</button>
    <input type="file" id="file" class="hidden">
    <div class="section-footer">Scegli un file <b>budget-backup-….json</b>. Prima di importare potrai scegliere se sostituire i dati attuali o unirli.</div>

    <div class="section-title">Cambio telefono</div>
    <div class="list">
      <div class="row no-icon"><div class="grow small">1. Sul vecchio iPhone: <b>Esporta backup completo</b> → Salva su File (iCloud Drive)</div></div>
      <div class="row no-icon"><div class="grow small">2. Sul nuovo iPhone: apri il link dell'app in Safari → Condividi → Aggiungi alla schermata Home</div></div>
      <div class="row no-icon"><div class="grow small">3. Apri l'app → Altro → Backup → <b>Importa backup</b> → scegli il file → Sostituisci</div></div>
    </div>`;

  // Export sincrono: Safari richiede che "Condividi" parta direttamente dal tocco.
  view.querySelector('#exp').addEventListener('click', async () => {
    const res = await shareOrDownload(backupBlob());
    if (res === 'cancelled') return;
    await setSetting('lastBackupAt', Date.now());
    toast(res === 'shared' ? 'Backup esportato ✓' : 'Backup scaricato ✓');
    refresh();
  });
  view.querySelector('#csv').addEventListener('click', async () => {
    const res = await shareOrDownload(csvBlob());
    if (res !== 'cancelled') toast('CSV esportato ✓');
  });

  const fileInput = view.querySelector('#file');
  view.querySelector('#imp').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    fileInput.value = '';
    if (!file) return;
    let parsed;
    try {
      parsed = await readBackupFile(file);
    } catch (e) {
      await actionSheet({ title: 'Impossibile importare', message: e.message, actions: [] });
      return;
    }
    const c = parsed.counts;
    const when = parsed.exportedAt ? new Date(parsed.exportedAt).toLocaleDateString('it-IT') : '?';
    const mode = await actionSheet({
      title: `Backup del ${when}`,
      message: `${c.transactions} movimenti · ${c.accounts} conti · ${c.categories} categorie · ${c.budgets} budget · ${c.recurring} ricorrenti`,
      actions: [
        { label: 'Sostituisci tutti i dati', value: 'replace', destructive: true },
        { label: 'Unisci ai dati attuali', value: 'merge' },
      ],
    });
    if (!mode) return;
    if (mode === 'replace' && state.transactions.length &&
      !(await confirmAction('Sostituire i dati?', `I ${state.transactions.length} movimenti attuali di questo telefono verranno sostituiti da quelli del backup.`, 'Sostituisci'))) return;
    try {
      await importData(parsed.data, mode);
      await runRecurring();
      toast('Backup importato ✓');
    } catch (e) {
      console.error(e);
      toast('Importazione non riuscita: ' + (e.message || e), 4000);
    }
    refresh();
  });
}
