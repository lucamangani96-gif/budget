// Schermata Home: saldi, riepilogo del mese, budget e ultimi movimenti.
import { state } from '../store.js';
import { money, signedMoney, totalBalance, accountBalance, monthTotals, currentMonth, monthLabel, budgetStatus } from '../models.js';
import { esc, iconHtml, CHEVRON } from './dom.js';
import { txRow, bindTxList, presetFilter } from './transactions.js';
import { go } from './nav.js';
import { openSettingsPage } from './settings.js';

const BACKUP_REMINDER_DAYS = 30;

export function budgetRow(s, clickable = true) {
  const pct = Math.round(s.pct * 100);
  const remaining = s.limit - s.spent;
  return `
    <${clickable ? 'button' : 'div'} class="row budget-row" data-cat="${s.category.id}">
      <div class="top">${iconHtml(s.category, 'round')}
        <div class="grow"><div class="title">${esc(s.category.name)}</div></div>
        <div class="amount">${money(s.spent)} <span class="muted small">/ ${money(s.limit)}</span></div>
      </div>
      <div class="progress ${s.level}"><div style="width:${Math.min(100, pct)}%"></div></div>
      <div class="meta"><span>${pct}%</span>
        <span class="${remaining < 0 ? 'neg' : ''}">${remaining >= 0 ? `Restano ${money(remaining)}` : `Superato di ${money(-remaining)}`}</span></div>
    </${clickable ? 'button' : 'div'}>`;
}

export function render(view) {
  const ym = currentMonth();
  const tot = monthTotals(ym);
  const accounts = state.accounts.filter((a) => !a.archived);
  const budgets = budgetStatus(ym).slice(0, 3);
  const recent = state.transactions.slice(0, 6);

  const last = state.settings.lastBackupAt;
  const daysSince = last ? Math.floor((Date.now() - last) / 864e5) : null;
  const needBackup = state.transactions.length > 0 && (daysSince === null || daysSince >= BACKUP_REMINDER_DAYS);

  const net = tot.net;
  view.innerHTML = `
    <div class="large-title"><h1>Budget</h1></div>

    <div class="card hero">
      <div class="label">Saldo totale</div>
      <div class="big ${totalBalance() < 0 ? 'neg' : ''}">${money(totalBalance())}</div>
      <div class="split">
        <div class="label">Diviso per metodo di pagamento</div>
        ${accounts.map((a) => {
          const bal = accountBalance(a.id);
          return `<button class="split-row" data-acc="${a.id}">${iconHtml(a)}
            <span class="name">${esc(a.name)}</span>
            <span class="amount ${bal < 0 ? 'neg' : ''}">${money(bal)}</span></button>`;
        }).join('') || '<div class="muted small">Nessun conto attivo</div>'}
      </div>
      <div class="stats">
        <div class="stat"><div class="label">Entrate</div><div class="val pos">${money(tot.income)}</div></div>
        <div class="stat"><div class="label">Uscite</div><div class="val">${money(tot.expense)}</div></div>
        <div class="stat"><div class="label">Risparmio</div><div class="val ${net < 0 ? 'neg' : ''}">${signedMoney(net)}</div></div>
      </div>
      <div class="section-footer" style="margin:10px 0 0;text-transform:capitalize">${esc(monthLabel(ym))}</div>
    </div>

    ${needBackup ? `
      <button class="banner" id="backupBanner">
        <span style="font-size:26px">💾</span>
        <span><b>${daysSince === null ? 'Non hai ancora fatto un backup' : `Ultimo backup ${daysSince} giorni fa`}</b>
        Esporta i dati per non perderli se cambi telefono.</span>
      </button>` : ''}

    ${budgets.length ? `
      <div class="section-title">Budget del mese <button data-go="budget">Tutti</button></div>
      <div class="list">${budgets.map((s) => budgetRow(s)).join('')}</div>` : `
      <div class="section-title">Budget del mese</div>
      <button class="list row action" data-go="budget"><span class="icon" style="background:var(--fill)">🎯</span>
        <div class="grow">Imposta i tuoi budget mensili</div>${CHEVRON}</button>`}

    <div class="section-title">Ultimi movimenti ${recent.length ? '<button data-go="transactions">Vedi tutti</button>' : ''}</div>
    ${recent.length
      ? `<div class="list" id="recent">${recent.map(txRow).join('')}</div>`
      : `<div class="card empty"><div class="e">👋</div>Benvenuto! Tocca <b>+</b> per registrare la tua prima spesa o entrata.</div>`}
  `;

  view.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => go(b.dataset.go)));
  view.querySelectorAll('[data-cat]').forEach((b) => b.addEventListener('click', () => go('budget')));
  view.querySelectorAll('[data-acc]').forEach((b) => b.addEventListener('click', () => {
    presetFilter({ acc: b.dataset.acc, allMonths: true });
    go('transactions');
  }));
  view.querySelector('#backupBanner')?.addEventListener('click', () => {
    go('settings');
    openSettingsPage('backup');
  });
  const recentEl = view.querySelector('#recent');
  if (recentEl) bindTxList(recentEl);
}
