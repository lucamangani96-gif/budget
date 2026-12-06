// Piccolo "bus" di navigazione per evitare import circolari tra schermate e app.js.
const handlers = { refresh: () => {}, go: () => {} };

export const setNavHandlers = (h) => Object.assign(handlers, h);
/** Ridisegna la schermata corrente (dopo un salvataggio, ecc.). */
export const refresh = () => handlers.refresh();
/** Cambia tab. */
export const go = (tab, opts) => handlers.go(tab, opts);
