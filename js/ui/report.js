// Schermata Report: grafici per categoria e andamento mensile.
import { money, signedMoney, currentMonth, shiftMonth, monthLabel, monthTotals, byCategory } from '../models.js';
import { esc, iconHtml } from './dom.js';
import { donut, bars } from '../charts.js';
import { presetFilter } from './transactions.js';
import { go } from './nav.js';

const ui = { month: currentMonth(), type: 'expense', range: 6 };
export function reset() { ui.month = currentMonth(); }

function delta(cur, prev, goodWhenUp) {
  if (!prev) return '<div class="delta muted">—</div>';
  const d = (cur - prev) / prev;
  const up = d >= 0;
  const good = goodWhenUp ? up : !up;
  return `<div class="delta ${Math.abs(d) < 0.005 ? 'muted' : good ? 'pos' : 'neg'}">${up ? '▲' : '▼'} ${Math.abs(Math.round(d * 100))}% vs mese prec.</div>`;
}

export function render(view) {
  const cur = monthTotals(ui.month);
  const prev = monthTotals(shiftMonth(ui.month, -1));
  const cats = byCategory(ui.month, ui.type);
  const total = cats.reduce((s, x) => s + x.total, 0);

  const months = [];
  for (let i = ui.range - 1; i >= 0; i--) {
    const ym = shiftMonth(ui.month, -i);
    const t = monthTotals(ym);
    months.push({ label: monthLabel(ym, true).replace('.', ''), income: t.income, expense: t.expense, current: i === 0 });
  }
  const avgExp = Math.round(months.reduce((s, m) => s + m.expense, 0) / months.length);
  const avgInc = Math.round(months.reduce((s, m) => s + m.income, 0) / months.length);
  const savingsRate = cur.income > 0 ? Math.round((cur.net / cur.income) * 100) : null;

  view.innerHTML = `
    <div class="large-title"><h1>Report</h1></div>
    <div class="month-picker">
      <button data-m="-1" aria-label="Mese precedente">‹</button>
      <span class="m">${esc(monthLabel(ui.month))}</span>
      <button data-m="1" aria-label="Mese successivo">›</button>
    </div>

    <div class="card">
      <div class="stats" style="margin-top:0">
        <div class="stat"><div class="label">Entrate</div><div class="val pos">${money(cur.income)}</div>${delta(cur.income, prev.income, true)}</div>
        <div class="stat"><div class="label">Uscite</div><div class="val">${money(cur.expense)}</div>${delta(cur.expense, prev.expense, false)}</div>
        <div class="stat"><div class="label">Risparmio</div><div class="val ${cur.net < 0 ? 'neg' : ''}">${signedMoney(cur.net)}</div>
          <div class="delta muted">${savingsRate === null ? '—' : `${savingsRate}% delle entrate`}</div></div>
      </div>
    </div>

    <div class="section-title">Per categoria</div>
    <div class="card">
      <div class="segmented" id="typeSeg">
        <button data-v="expense" class="${ui.type === 'expense' ? 'active' : ''}">Uscite</button>
        <button data-v="income" class="${ui.type === 'income' ? 'active' : ''}">Entrate</button>
      </div>
      ${total > 0 ? `
        <div class="chart-wrap mt">${donut(cats.map((c) => ({ value: c.total, color: c.category.color })),
          { label: ui.type === 'expense' ? 'Uscite' : 'Entrate', value: money(total) })}</div>` : `
        <div class="empty">📊<br>Nessun${ui.type === 'expense' ? 'a uscita' : 'a entrata'} in questo mese.</div>`}
    </div>
    ${total > 0 ? `<div class="list mt" id="catList">
      ${cats.map((c) => `<button class="row" data-cat="${c.category.id}">${iconHtml(c.category)}
        <div class="grow"><div class="title">${esc(c.category.name)}</div>
          <div class="progress" style="margin-top:5px"><div style="width:${(c.total / cats[0].total) * 100}%;background:${esc(c.category.color)}"></div></div></div>
        <div style="text-align:right"><div class="amount">${money(c.total)}</div>
          <div class="small muted">${((c.total / total) * 100).toLocaleString('it-IT', { maximumFractionDigits: 1 })}%</div></div>
      </button>`).join('')}
    </div>` : ''}

    <div class="section-title">Andamento</div>
    <div class="card">
      <div class="segmented" id="rangeSeg">
        <button data-v="6" class="${ui.range === 6 ? 'active' : ''}">6 mesi</button>
        <button data-v="12" class="${ui.range === 12 ? 'active' : ''}">12 mesi</button>
      </div>
      <div class="chart-wrap mt">${bars(months)}</div>
      <div class="small muted center">
        <span class="legend-dot" style="display:inline-block;background:var(--green)"></span> Entrate &nbsp;
        <span class="legend-dot" style="display:inline-block;background:var(--red)"></span> Uscite
      </div>
    </div>
    <div class="list mt">
      <div class="row no-icon"><div class="grow">Media entrate / mese</div><span class="value">${money(avgInc)}</span></div>
      <div class="row no-icon"><div class="grow">Media uscite / mese</div><span class="value">${money(avgExp)}</span></div>
      <div class="row no-icon"><div class="grow">Risparmio medio / mese</div><span class="value">${signedMoney(avgInc - avgExp)}</span></div>
    </div>
  `;

  view.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => {
    ui.month = shiftMonth(ui.month, Number(b.dataset.m)); render(view);
  }));
  view.querySelectorAll('#typeSeg button').forEach((b) => b.addEventListener('click', () => { ui.type = b.dataset.v; render(view); }));
  view.querySelectorAll('#rangeSeg button').forEach((b) => b.addEventListener('click', () => { ui.range = Number(b.dataset.v); render(view); }));
  view.querySelectorAll('#catList [data-cat]').forEach((b) => b.addEventListener('click', () => {
    presetFilter({ cat: b.dataset.cat, month: ui.month, type: ui.type });
    go('transactions');
  }));
}
