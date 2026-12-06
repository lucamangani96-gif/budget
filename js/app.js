import { init, state } from './store.js';
import { openBalancesSheet } from './ui/balances.js';
import { runRecurring } from './recurring.js';
import { setNavHandlers } from './ui/nav.js';
import { toast } from './ui/dom.js';
import { openTxForm } from './ui/txform.js';
import * as home from './ui/home.js';
import * as transactions from './ui/transactions.js';
import * as budget from './ui/budget.js';
import * as report from './ui/report.js';
import * as settings from './ui/settings.js';

const views = { home, transactions, budget, report, settings };
const viewEl = document.getElementById('view');
const fab = document.getElementById('fab');
const tabbar = document.getElementById('tabbar');
let current = 'home';

function refresh() {
  try {
    views[current].render(viewEl);
  } catch (e) {
    console.error(e);
    viewEl.innerHTML = `<div class="empty"><div class="e">⚠️</div>Errore: ${String(e.message || e)}</div>`;
  }
}

function go(tab, opts = {}) {
  if (!views[tab]) return;
  if (tab === current && !opts.force && views[tab].reset) views[tab].reset(); // tap sul tab attivo: torna alla radice
  current = tab;
  tabbar.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  fab.classList.toggle('hidden', tab === 'settings');
  window.scrollTo(0, 0);
  refresh();
}

setNavHandlers({ refresh, go });

tabbar.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-tab]');
  if (b) go(b.dataset.tab);
});
fab.addEventListener('click', () => openTxForm());

async function checkRecurring() {
  try {
    const n = await runRecurring();
    if (n > 0) {
      toast(n === 1 ? '1 movimento ricorrente aggiunto' : `${n} movimenti ricorrenti aggiunti`);
      refresh();
    }
  } catch (e) {
    console.error(e);
  }
}

async function start() {
  try {
    await init();
  } catch (e) {
    viewEl.innerHTML = `<div class="empty"><div class="e">⚠️</div>Impossibile aprire il database.<br>${String(e.message || e)}</div>`;
    return;
  }
  // Chiede al sistema di non cancellare i dati in caso di poco spazio.
  if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persist().catch(() => {});
  }
  await checkRecurring();
  go('home', { force: true });

  // Primo avvio: chiede quanto c'è adesso su ogni conto.
  if (!state.settings.onboarded) setTimeout(() => openBalancesSheet({ onboarding: true }), 300);

  // Quando l'app torna in primo piano (anche dopo giorni), genera le ricorrenti scadute.
  let lastDay = new Date().toDateString();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    checkRecurring();
    const d = new Date().toDateString();
    if (d !== lastDay) { lastDay = d; refresh(); }
  });
}

// Service worker per funzionare offline e ricevere aggiornamenti.
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  // Nuova versione attiva: ricarica (solo se non c'è un pannello aperto, per non perdere dati).
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    const reload = () => {
      if (document.querySelector('.sheet')) return setTimeout(reload, 2000);
      reloading = true;
      sessionStorage.setItem('justUpdated', '1');
      location.reload();
    };
    reload();
  });
  if (sessionStorage.getItem('justUpdated')) {
    sessionStorage.removeItem('justUpdated');
    setTimeout(() => toast('App aggiornata ✓'), 600);
  }
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('SW non registrato', e));
  });
}

start();
