# Budget: app di budgeting personale per iPhone

Web app installabile (PWA): si installa da Safari sulla schermata Home, si apre a schermo intero come un'app vera e funziona anche offline.
**I dati restano solo sul tuo iPhone**: nessun account e nessun server. Su GitHub c'è solo il codice dell'app.

## Funzioni
- Entrate, uscite e trasferimenti tra conti
- Conti e metodi di pagamento (Contanti, Bancomat, Conto corrente/Bonifico, PayPal, Satispay e altri a piacere), ciascuno con il suo saldo
- Al primo avvio chiede quanto hai adesso su ogni conto; i saldi si possono riallineare quando vuoi (Altro → Conti → Aggiorna saldi attuali)
- Categorie modificabili (icona e colore)
- Budget mensile per categoria e budget totale, con avvisi all'80% e al 100%
- Report: ciambella per categoria, andamento a 6/12 mesi, confronto con il mese precedente
- Movimenti ricorrenti (settimanali, mensili, annuali) aggiunti in automatico
- Backup completo (JSON) e ripristino, export CSV per Excel/Numbers

---

## 1. Pubblicare l'app su GitHub Pages (una volta sola, ~10 minuti, dal PC)

1. Crea un account gratuito su **https://github.com** (se non ce l'hai).
2. In alto a destra: **+** → **New repository**.
   - Repository name: `budget`
   - Visibilità: **Public** (necessario per GitHub Pages gratuito; contiene solo il codice, nessun dato personale)
   - Clicca **Create repository**.
3. Nella pagina del repository vuoto clicca il link **"uploading an existing file"**.
4. Apri la cartella `App_Budget_iOS` in Esplora risorse, seleziona **tutto il contenuto** (cartelle `css`, `icons`, `js` e i file `index.html`, `manifest.webmanifest`, `sw.js`, `.nojekyll`, `README.md`) e **trascinalo** nella pagina di GitHub.
   > Trascina il *contenuto* della cartella, non la cartella stessa: `index.html` deve trovarsi nella radice del repository.
5. Clicca **Commit changes**.
6. Vai su **Settings** → **Pages** (menu a sinistra):
   - Source: **Deploy from a branch**
   - Branch: **main** e cartella **/ (root)** → **Save**
7. Dopo 1-2 minuti l'app è online su:
   **`https://TUO-NOME-UTENTE.github.io/budget/`**

## 2. Installarla sull'iPhone

1. Apri **Safari** (deve essere Safari) e vai all'indirizzo qui sopra.
2. Tocca **Condividi** (il quadrato con la freccia in su) → **Aggiungi alla schermata Home** → **Aggiungi**.
3. Da ora apri l'app **dall'icona sulla Home** (non da Safari): i dati installati così sono protetti dalla pulizia automatica di Safari.

## 3. Backup e cambio telefono

- **Altro → Backup e ripristino → Esporta backup completo** → **Salva su File** → iCloud Drive.
  L'app ti ricorda di farlo se l'ultimo backup ha più di 30 giorni.
- **Nuovo iPhone**: installa l'app come al punto 2, poi **Altro → Backup e ripristino → Importa backup…**, scegli il file `budget-backup-AAAA-MM-GG.json` e tocca **Sostituisci tutti i dati**.

⚠️ Se elimini l'icona dell'app dalla Home, iOS cancella anche i suoi dati. Fai prima un backup.

## 4. Aggiornare l'app

Quando il codice viene modificato:
1. Nel file `sw.js` si incrementa `VERSION` (es. `v1.0.1`). Senza questo passaggio gli iPhone continuano a usare la versione in cache.
2. Su GitHub: **Add file → Upload files** e trascini i file modificati (sovrascrivono i vecchi) → **Commit changes**.
3. Sull'iPhone l'app si aggiorna da sola alla riapertura successiva (a volte serve chiuderla e riaprirla due volte).

## Struttura del progetto
```
index.html             shell dell'app e tab bar
manifest.webmanifest   nome, icone, modalità a schermo intero
sw.js                  service worker (offline e aggiornamenti)
css/app.css            stile iOS, tema chiaro/scuro automatico
js/app.js              avvio e navigazione
js/db.js               IndexedDB (archivio locale)
js/store.js            stato in memoria, salvataggi, import
js/models.js           formattazione, date, calcoli di saldi e budget
js/recurring.js        movimenti ricorrenti
js/backup.js           export/import JSON, export CSV
js/charts.js           grafici SVG
js/seed.js             categorie e conti iniziali
js/ui/*.js             schermate
```
Non servono build, Node o dipendenze: sono file statici.
