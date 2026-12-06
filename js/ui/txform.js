// Pannello per aggiungere / modificare un movimento.
import { state, save, remove, getCategory } from '../store.js';
import { parseAmount, centsToInput, today, money, monthKey, spentInCategory, levelOf, shortDate } from '../models.js';
import { FREQUENCIES, runRecurring, nextOccurrence } from '../recurring.js';
import { openSheet, esc, iconHtml, toast, confirmAction, haptic } from './dom.js';
import { openCategoryEditor } from './settings.js';
import { refresh } from './nav.js';

const TYPES = [
  ['expense', 'Uscita'],
  ['income', 'Entrata'],
  ['transfer', 'Trasferimento'],
];

const activeAccounts = (keepId) => state.accounts.filter((a) => !a.archived || a.id === keepId);

function defaultAccountId() {
  const last = localStorage.getItem('lastAccountId');
  const list = activeAccounts();
  return (list.find((a) => a.id === last) || list[0] || {}).id || null;
}

/** tx: movimento da modificare (o null per uno nuovo). defaults: {type, categoryId} */
export function openTxForm(tx = null, defaults = {}) {
  const editing = !!tx;
  const f = {
    type: tx?.type || defaults.type || 'expense',
    amount: tx ? centsToInput(tx.amount) : '',
    categoryId: tx?.categoryId || defaults.categoryId || null,
    accountId: tx?.accountId || defaultAccountId(),
    toAccountId: tx?.toAccountId || null,
    date: tx?.date || today(),
    note: tx?.note || '',
    repeat: false,
    frequency: 'monthly',
  };
  const canRepeat = !editing || !tx.recurringId;

  const html = `
    <div class="segmented" id="typeSeg">
      ${TYPES.map(([v, l]) => `<button data-value="${v}" class="${f.type === v ? 'active' : ''}">${l}</button>`).join('')}
    </div>
    <div class="amount-input">
      <span class="cur">€</span>
      <input id="amt" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${esc(f.amount)}">
    </div>
    <div id="dyn"></div>`;

  let el; // elemento del pannello, assegnato in onMount
  const sheet = openSheet({
    title: editing ? 'Modifica movimento' : 'Nuovo movimento',
    html,
    saveLabel: 'Salva',
    onSave: () => submit(),
    onMount: (sheetEl) => {
      el = sheetEl;
      el.querySelector('#amt').addEventListener('input', (e) => { f.amount = e.target.value; });
      el.querySelectorAll('#typeSeg button').forEach((b) => b.addEventListener('click', () => {
        f.type = b.dataset.value;
        el.querySelectorAll('#typeSeg button').forEach((x) => x.classList.toggle('active', x === b));
        const c = getCategory(f.categoryId);
        if (!c || c.type !== f.type) f.categoryId = null;
        renderDyn();
      }));
      renderDyn();
      if (!editing) setTimeout(() => el.querySelector('#amt').focus(), 350);
    },
  });

  function categoryGrid() {
    const cats = state.categories.filter((c) => c.type === f.type && (!c.archived || c.id === f.categoryId));
    return `
      <div class="section-title">Categoria</div>
      <div class="grid" id="catGrid">
        ${cats.map((c) => `
          <button data-id="${c.id}" class="${c.id === f.categoryId ? 'active' : ''}">
            ${iconHtml(c)}<span>${esc(c.name)}</span>
          </button>`).join('')}
        <button data-new="1"><span class="icon" style="background:var(--fill);color:var(--blue)">＋</span><span>Nuova</span></button>
      </div>`;
  }

  function accountChips(id, selected, exclude) {
    return `<div class="acc-chips" id="${id}">
      ${activeAccounts(selected).filter((a) => a.id !== exclude).map((a) => `
        <button data-id="${a.id}" class="${a.id === selected ? 'active' : ''}">${esc(a.icon)} ${esc(a.name)}</button>`).join('')}
    </div>`;
  }

  function renderDyn() {
    const isT = f.type === 'transfer';
    let h = isT ? '' : categoryGrid();
    h += `<div class="section-title">${isT ? 'Da conto' : 'Conto / metodo di pagamento'}</div>${accountChips('accFrom', f.accountId)}`;
    if (isT) h += `<div class="section-title">A conto</div>${accountChips('accTo', f.toAccountId, f.accountId)}`;
    h += `
      <div class="list mt2">
        <div class="field-row"><label>Data</label><input type="date" id="date" value="${esc(f.date)}"></div>
        <div class="field-row"><label>Nota</label><input id="note" class="left" placeholder="Facoltativa" value="${esc(f.note)}" maxlength="140"></div>
      </div>`;
    if (canRepeat) {
      h += `
      <div class="list mt2">
        <div class="field-row"><label for="rep">Ripeti</label><span style="flex:1"></span>
          <label class="switch"><input type="checkbox" id="rep" ${f.repeat ? 'checked' : ''}><span></span></label></div>
        <div class="field-row ${f.repeat ? '' : 'hidden'}" id="freqRow"><label>Frequenza</label>
          <select id="freq">${Object.entries(FREQUENCIES).map(([v, l]) =>
            `<option value="${v}" ${v === f.frequency ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      </div>
      <div class="section-footer">${editing
        ? 'Da questo movimento parte una ricorrenza: i prossimi verranno aggiunti in automatico.'
        : 'Il movimento verrà aggiunto in automatico alle prossime scadenze.'}</div>`;
    } else {
      h += `<div class="section-footer">🔁 Questo movimento fa parte di una ricorrenza. Puoi modificarla o fermarla in Altro → Ricorrenti.</div>`;
    }
    if (editing) h += `<button class="btn danger mt2" id="delTx">Elimina movimento</button>`;

    const dyn = el.querySelector('#dyn');
    dyn.innerHTML = h;

    dyn.querySelector('#catGrid')?.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.new) {
        openCategoryEditor(null, f.type, (cat) => { f.categoryId = cat.id; renderDyn(); });
        return;
      }
      f.categoryId = b.dataset.id;
      haptic();
      dyn.querySelectorAll('#catGrid button').forEach((x) => x.classList.toggle('active', x === b));
    });
    dyn.querySelector('#accFrom').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      f.accountId = b.dataset.id;
      if (f.toAccountId === f.accountId) f.toAccountId = null;
      renderDyn();
    });
    dyn.querySelector('#accTo')?.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      f.toAccountId = b.dataset.id;
      dyn.querySelectorAll('#accTo button').forEach((x) => x.classList.toggle('active', x === b));
    });
    dyn.querySelector('#date').addEventListener('change', (e) => { f.date = e.target.value || today(); });
    dyn.querySelector('#note').addEventListener('input', (e) => { f.note = e.target.value; });
    dyn.querySelector('#rep')?.addEventListener('change', (e) => {
      f.repeat = e.target.checked;
      dyn.querySelector('#freqRow').classList.toggle('hidden', !f.repeat);
    });
    dyn.querySelector('#freq')?.addEventListener('change', (e) => { f.frequency = e.target.value; });
    dyn.querySelector('#delTx')?.addEventListener('click', async () => {
      if (!(await confirmAction('Eliminare questo movimento?', '', 'Elimina movimento'))) return;
      await remove('transactions', tx.id);
      sheet.close();
      toast('Movimento eliminato');
      refresh();
    });
  }

  async function submit() {
    const amount = parseAmount(f.amount);
    if (!(amount > 0)) { toast('Inserisci un importo valido'); el.querySelector('#amt').focus(); return false; }
    if (amount > 1e11) { toast('Importo troppo grande'); return false; }
    const isT = f.type === 'transfer';
    if (!isT && !f.categoryId) { toast('Scegli una categoria'); return false; }
    if (!f.accountId) { toast('Scegli un conto'); return false; }
    if (isT && (!f.toAccountId || f.toAccountId === f.accountId)) { toast('Scegli il conto di destinazione'); return false; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date)) { toast('Data non valida'); return false; }

    const data = {
      type: f.type,
      amount,
      categoryId: isT ? null : f.categoryId,
      accountId: f.accountId,
      toAccountId: isT ? f.toAccountId : null,
      date: f.date,
      note: f.note.trim(),
    };
    localStorage.setItem('lastAccountId', f.accountId);
    let msg = editing ? 'Movimento aggiornato' : 'Movimento salvato';

    if (editing) {
      const updated = { ...tx, ...data };
      if (f.repeat && !tx.recurringId) {
        const rec = await save('recurring', {
          template: data, frequency: f.frequency, startDate: f.date,
          nextDate: nextOccurrence(f.date, f.frequency, f.date), endDate: null, active: true,
        });
        updated.recurringId = rec.id;
        await runRecurring();
      }
      await save('transactions', updated);
    } else if (f.repeat) {
      await save('recurring', {
        template: data, frequency: f.frequency, startDate: f.date,
        nextDate: f.date, endDate: null, active: true,
      });
      const n = await runRecurring();
      msg = n > 0 ? 'Movimento ricorrente salvato' : `Ricorrenza programmata dal ${shortDate(f.date)}`;
    } else {
      await save('transactions', data);
    }

    // Avviso budget
    if (data.type === 'expense') {
      const b = state.budgets.find((x) => x.categoryId === data.categoryId);
      if (b && b.monthlyLimit > 0) {
        const spent = spentInCategory(monthKey(data.date), data.categoryId);
        const lvl = levelOf(spent / b.monthlyLimit);
        const name = getCategory(data.categoryId)?.name || '';
        if (lvl === 'over') msg = `⚠️ Budget "${name}" superato: ${money(spent)} su ${money(b.monthlyLimit)}`;
        else if (lvl === 'warn') msg = `🟠 "${name}": usato ${Math.round((spent / b.monthlyLimit) * 100)}% del budget`;
      }
    }
    toast(msg, msg.startsWith('⚠️') || msg.startsWith('🟠') ? 4000 : 2000);
    refresh();
    return true;
  }
}
