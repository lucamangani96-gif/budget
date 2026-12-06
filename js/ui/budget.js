// Schermata Budget: limiti mensili per categoria.
import { state, save, remove, setSetting, getCategory } from '../store.js';
import { money, parseAmount, centsToInput, currentMonth, shiftMonth, monthLabel, budgetStatus, spentInCategory, monthTotals, levelOf } from '../models.js';
import { esc, iconHtml, openSheet, toast, CHEVRON } from './dom.js';
import { budgetRow } from './home.js';
import { refresh } from './nav.js';

let month = currentMonth();
export function reset() { month = currentMonth(); }

function avgLast3(categoryId) {
  let s = 0;
  for (let i = 1; i <= 3; i++) {
    const ym = shiftMonth(currentMonth(), -i);
    s += categoryId ? spentInCategory(ym, categoryId) : monthTotals(ym).expense;
  }
  return Math.round(s / 3);
}

/** categoryId = null → budget totale mensile. */
function openBudgetEditor(categoryId) {
  const cat = categoryId ? getCategory(categoryId) : { name: 'Budget totale', icon: '🎯', color: '#007AFF' };
  const existing = categoryId ? state.budgets.find((b) => b.categoryId === categoryId) : null;
  const current = categoryId ? existing?.monthlyLimit : state.settings.totalBudget;
  const avg = avgLast3(categoryId);
  const spentNow = categoryId ? spentInCategory(currentMonth(), categoryId) : monthTotals(currentMonth()).expense;

  const sheet = openSheet({
    title: cat.name,
    compact: true,
    saveLabel: 'Salva',
    html: `
      <div class="preview-icon">${iconHtml(cat, 'round')}</div>
      <div class="amount-input"><span class="cur">€</span>
        <input id="lim" inputmode="decimal" placeholder="0,00" value="${current ? centsToInput(current) : ''}"></div>
      <div class="center muted small">Limite mensile</div>
      <div class="list mt2">
        <div class="field-row"><label>Speso questo mese</label><span style="flex:1"></span><span class="hint">${money(spentNow)}</span></div>
        <div class="field-row"><label>Media ultimi 3 mesi</label><span style="flex:1"></span><span class="hint">${money(avg)}</span></div>
      </div>
      ${current ? '<button class="btn danger mt2" id="rm">Rimuovi budget</button>' : ''}
      <div class="section-footer">Riceverai un avviso quando raggiungi l'80% e quando superi il limite.</div>`,
    onSave: async (el) => {
      const v = parseAmount(el.querySelector('#lim').value);
      if (!(v > 0)) { toast('Inserisci un importo valido'); return false; }
      if (categoryId) await save('budgets', { ...(existing || {}), categoryId, monthlyLimit: v });
      else await setSetting('totalBudget', v);
      toast('Budget salvato');
      refresh();
    },
    onMount: (el, close) => {
      el.querySelector('#rm')?.addEventListener('click', async () => {
        if (categoryId) await remove('budgets', existing.id);
        else await setSetting('totalBudget', null);
        close();
        toast('Budget rimosso');
        refresh();
      });
    },
  });
  return sheet;
}

export function render(view) {
  const statuses = budgetStatus(month);
  const withBudget = new Set(statuses.map((s) => s.category.id));
  const others = state.categories.filter((c) => c.type === 'expense' && !c.archived && !withBudget.has(c.id));
  const totalExpense = monthTotals(month).expense;
  const totalBudget = state.settings.totalBudget || 0;
  const budgeted = statuses.reduce((s, x) => s + x.limit, 0);
  const spentBudgeted = statuses.reduce((s, x) => s + x.spent, 0);
  const totPct = totalBudget ? totalExpense / totalBudget : 0;
  const lvl = levelOf(totPct);

  view.innerHTML = `
    <div class="large-title"><h1>Budget</h1></div>
    <div class="month-picker">
      <button data-m="-1" aria-label="Mese precedente">‹</button>
      <span class="m">${esc(monthLabel(month))}</span>
      <button data-m="1" aria-label="Mese successivo">›</button>
    </div>

    <button class="card budget-row" id="total" style="width:100%;text-align:left">
      ${totalBudget ? `
        <div class="top"><span class="icon round" style="background:#007AFF26">🎯</span>
          <div class="grow"><div class="title">Budget totale</div></div>
          <div class="amount">${money(totalExpense)} <span class="muted small">/ ${money(totalBudget)}</span></div></div>
        <div class="progress ${lvl}"><div style="width:${Math.min(100, Math.round(totPct * 100))}%"></div></div>
        <div class="meta"><span>${Math.round(totPct * 100)}% delle uscite del mese</span>
          <span class="${totalBudget - totalExpense < 0 ? 'neg' : ''}">${totalBudget - totalExpense >= 0
            ? `Restano ${money(totalBudget - totalExpense)}` : `Superato di ${money(totalExpense - totalBudget)}`}</span></div>`
      : `<div class="top"><span class="icon round" style="background:#007AFF26">🎯</span>
          <div class="grow"><div class="title">Budget totale mensile</div><div class="sub">Facoltativo: un tetto per tutte le uscite</div></div>
          <span class="title-btn">Imposta</span></div>`}
    </button>

    ${statuses.length ? `
      <div class="section-title">Categorie con budget <span class="small">${money(spentBudgeted)} / ${money(budgeted)}</span></div>
      <div class="list" id="bList">${statuses.map((s) => budgetRow(s)).join('')}</div>` : `
      <div class="empty">🎯<br>Nessun budget per categoria.<br>Tocca una categoria qui sotto per impostare un limite mensile.</div>`}

    ${others.length ? `
      <div class="section-title">Senza budget</div>
      <div class="list" id="oList">
        ${others.map((c) => `<button class="row" data-cat="${c.id}">${iconHtml(c)}
          <div class="grow"><div class="title">${esc(c.name)}</div></div>
          <span class="value">${money(spentInCategory(month, c.id))}</span>${CHEVRON}</button>`).join('')}
      </div>
      <div class="section-footer">I limiti valgono per ogni mese. Tocca una categoria per impostarne uno.</div>` : ''}
  `;

  view.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => {
    month = shiftMonth(month, Number(b.dataset.m)); render(view);
  }));
  view.querySelector('#total').addEventListener('click', () => openBudgetEditor(null));
  view.querySelectorAll('#bList [data-cat], #oList [data-cat]').forEach((b) =>
    b.addEventListener('click', () => openBudgetEditor(b.dataset.cat)));
}
