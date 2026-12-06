// Pannello "Saldi attuali": usato al primo avvio e da Altro → Conti.
// Indichi quanto hai ADESSO su ogni conto; l'app ricalcola il saldo iniziale
// in modo che il saldo attuale (iniziale ± movimenti) corrisponda.
import { state, save, setSetting } from '../store.js';
import { parseAmount, centsToInput, accountBalance, money } from '../models.js';
import { openSheet, esc, iconHtml, toast } from './dom.js';
import { openAccountEditor } from './settings.js';
import { refresh } from './nav.js';

export function openBalancesSheet({ onboarding = false } = {}) {
  const values = {}; // id → testo digitato (mantenuto quando si aggiunge un conto)
  let el;

  const finish = () => { if (onboarding) setSetting('onboarded', true); };

  const rowsHtml = () => state.accounts.filter((a) => !a.archived).map((a) => {
    const v = values[a.id] ?? (accountBalance(a.id) ? centsToInput(accountBalance(a.id)) : '');
    return `<div class="field-row">${iconHtml(a)}<label class="grow-label">${esc(a.name)}</label>
      <button class="sign-btn" data-sign="${a.id}" aria-label="Cambia segno">±</button>
      <input data-acc="${a.id}" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${esc(v)}" style="flex:0 0 92px;width:92px">
      <span class="hint">€</span></div>`;
  }).join('');

  const renderRows = () => {
    el.querySelectorAll('[data-acc]').forEach((i) => { values[i.dataset.acc] = i.value; });
    el.querySelector('#balRows').innerHTML = rowsHtml();
    updateTotal();
  };

  const updateTotal = () => {
    let tot = 0;
    el.querySelectorAll('[data-acc]').forEach((i) => { const c = parseAmount(i.value); if (c) tot += c; });
    el.querySelector('#balTotal').textContent = money(tot);
  };

  openSheet({
    title: onboarding ? 'Benvenuto' : 'Saldi attuali',
    saveLabel: onboarding ? 'Inizia' : 'Salva',
    cancelLabel: onboarding ? 'Salta' : 'Annulla',
    html: `
      ${onboarding ? `
        <div class="center" style="font-size:44px;margin-top:8px">👋</div>
        <h2 class="center" style="margin:6px 0 4px;font-size:22px">Quanto hai adesso?</h2>
        <p class="center muted small" style="margin:0 8px 8px">Inserisci il saldo attuale di ogni conto e metodo di pagamento.
        Lascia vuoto quelli a zero: potrai cambiarli quando vuoi in <b>Altro → Conti</b>.</p>` : `
        <p class="muted small" style="margin:8px 4px">Inserisci quanto hai <b>adesso</b> su ogni conto: l'app corregge il saldo
        tenendo conto dei movimenti già registrati.</p>`}
      <div class="list" id="balRows"></div>
      <button class="btn secondary mt" id="addAcc">＋ Aggiungi un altro conto (es. carta di credito)</button>
      <div class="list mt2"><div class="field-row"><label><b>Totale</b></label><span style="flex:1"></span><b id="balTotal"></b></div></div>
      <div class="section-footer">Usa <b>±</b> per un saldo negativo (es. carta di credito da saldare o conto in rosso).</div>`,
    onMount: (sheetEl) => {
      el = sheetEl;
      el.querySelector('#balRows').innerHTML = rowsHtml();
      updateTotal();
      el.querySelector('#balRows').addEventListener('input', updateTotal);
      el.querySelector('#balRows').addEventListener('click', (e) => {
        const b = e.target.closest('[data-sign]');
        if (!b) return;
        const input = el.querySelector(`[data-acc="${b.dataset.sign}"]`);
        const v = input.value.trim();
        input.value = v.startsWith('-') ? v.slice(1) : '-' + (v || '');
        updateTotal();
      });
      el.querySelector('#addAcc').addEventListener('click', () => openAccountEditor(null, () => renderRows()));
    },
    onCancel: finish,
    onSave: async () => {
      const updates = [];
      for (const input of el.querySelectorAll('[data-acc]')) {
        const txt = input.value.trim();
        const wanted = txt === '' || txt === '-' ? 0 : parseAmount(txt);
        const acc = state.accounts.find((a) => a.id === input.dataset.acc);
        if (Number.isNaN(wanted)) { toast(`Importo non valido per "${acc.name}"`); input.focus(); return false; }
        const diff = wanted - accountBalance(acc.id);
        if (diff !== 0) updates.push({ ...acc, initialBalance: (acc.initialBalance || 0) + diff });
      }
      for (const a of updates) await save('accounts', a);
      finish();
      toast(onboarding ? 'Tutto pronto! 🎉' : 'Saldi aggiornati ✓');
      refresh();
    },
  });
}
