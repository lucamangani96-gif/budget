// Backup: export/import JSON completo ed export CSV dei movimenti.
import { state, SCHEMA_VERSION, DATA_STORES, getAccount, getCategory } from './store.js';
import { today } from './models.js';

const APP_ID = 'budget-pwa';
const TYPE_LABEL = { expense: 'Uscita', income: 'Entrata', transfer: 'Trasferimento' };

/** Costruito in modo sincrono dallo stato in memoria: serve per non perdere
 *  il "gesto utente" richiesto da Safari per aprire il menu Condividi. */
export function buildBackup() {
  const data = {};
  for (const s of DATA_STORES) data[s] = state[s];
  data.settings = Object.entries(state.settings).map(([key, value]) => ({ key, value }));
  return {
    app: APP_ID,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    counts: Object.fromEntries(DATA_STORES.map((s) => [s, state[s].length])),
    data,
  };
}

export function backupBlob() {
  const json = JSON.stringify(buildBackup(), null, 1);
  return { blob: new Blob([json], { type: 'application/json' }), filename: `budget-backup-${today()}.json` };
}

function csvCell(v) {
  const s = String(v ?? '');
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function csvBlob() {
  const header = ['Data', 'Tipo', 'Importo', 'Categoria', 'Conto', 'Conto destinazione', 'Nota', 'Ricorrente'];
  const rows = [...state.transactions].reverse().map((t) => {
    const signed = t.type === 'expense' ? -t.amount : t.amount;
    return [
      t.date,
      TYPE_LABEL[t.type] || t.type,
      (signed / 100).toFixed(2).replace('.', ','),
      t.type === 'transfer' ? '' : getCategory(t.categoryId)?.name || '',
      getAccount(t.accountId)?.name || '',
      t.type === 'transfer' ? getAccount(t.toAccountId)?.name || '' : '',
      t.note || '',
      t.recurringId ? 'sì' : '',
    ];
  });
  // Separatore ";" e BOM UTF-8: si apre correttamente in Excel/Numbers italiani.
  const csv = '﻿' + [header, ...rows].map((r) => r.map(csvCell).join(';')).join('\r\n');
  return { blob: new Blob([csv], { type: 'text/csv' }), filename: `budget-movimenti-${today()}.csv` };
}

/** Apre il menu Condividi di iOS (Salva su File, AirDrop, Mail…) oppure scarica il file. */
export async function shareOrDownload({ blob, filename }) {
  const file = new File([blob], filename, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (e) {
      if (e && e.name === 'AbortError') return 'cancelled';
      // NotAllowedError o altro: si passa al download.
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return 'downloaded';
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Legge e valida un file di backup. Lancia un Error con un messaggio leggibile se non va bene. */
export async function readBackupFile(file) {
  let obj;
  try {
    obj = JSON.parse(await file.text());
  } catch {
    throw new Error('Il file scelto non è un backup valido (JSON non leggibile).');
  }
  if (!obj || obj.app !== APP_ID || typeof obj.data !== 'object' || !obj.data) {
    throw new Error('Questo file non è un backup di Budget.');
  }
  if (Number(obj.schemaVersion) > SCHEMA_VERSION) {
    throw new Error('Il backup è stato creato da una versione più recente dell\'app. Aggiorna l\'app e riprova.');
  }
  const d = obj.data;
  for (const s of DATA_STORES) {
    if (d[s] === undefined) d[s] = [];
    if (!Array.isArray(d[s])) throw new Error(`Backup danneggiato: sezione "${s}" non valida.`);
    for (const item of d[s]) {
      if (!item || typeof item.id !== 'string') throw new Error(`Backup danneggiato: elemento senza id in "${s}".`);
    }
  }
  for (const t of d.transactions) {
    if (!['expense', 'income', 'transfer'].includes(t.type) || !Number.isInteger(t.amount) || !DATE_RE.test(t.date)) {
      throw new Error('Backup danneggiato: un movimento ha dati non validi.');
    }
  }
  if (d.settings !== undefined && !Array.isArray(d.settings)) d.settings = [];
  const counts = Object.fromEntries(DATA_STORES.map((s) => [s, d[s].length]));
  return { data: d, counts, exportedAt: obj.exportedAt };
}
