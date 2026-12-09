# ManaForge Studio

Web app per creare carte di Magic: The Gathering personalizzate, cercare carte su Scryfall e nei repository della community, organizzare le liste e stampare i proxy.

**Apri l'app:** https://clomazzo.github.io/manaforge-studio/

Funziona nel browser, si installa come app (Chrome, Edge, Safari su iPhone/iPad) e resta utilizzabile anche offline.

## Funzioni

**Editor di carte**
- Impaginazioni: normale, arte estesa/borderless, planeswalker, saga, avventura, pedina, classe, livellatrice, divisa, battaglia e «nulla» (solo immagine).
- Stili moderno, classico e minimal; tutti i colori di cornice, ibride, multicolore, artefatto, veicolo, incolore, terra; leggendaria, nyx, neve, devoid, foil.
- Simboli di mana nel testo, testo che si adatta da solo, colori e font personalizzabili, font caricabili.
- Illustrazione da file, URL, Ctrl+V o ricerca su Scryfall; spostamento e zoom direttamente sull'anteprima.
- Preset di cornice: PNG a più livelli con condizioni (leggendaria, F/C, colore) e posizioni dei riquadri regolabili, separate per carte normali, planeswalker e saghe.
- Retro collegato per le carte bifronte personali, annulla/ripristina (Ctrl+Z / Ctrl+Y), esportazione PNG a 300 dpi.

**Carte e liste**
- Database Scryfall con sintassi completa, pedine, emblemi, lingua preferita delle stampe, popup grande per scegliere la stampa, import di decklist.
- Pedine collegate aggiunte automaticamente.
- Community: import di repository di carte custom (JSON compatibile con Scryfall/Deckmeister) e pubblicazione delle proprie carte come `repo.json` + immagini.
- Proxy da immagine (link, file o Ctrl+V), con collegamenti a MTG.Design, MTG:Nexus, PlaneSculptors e TappedOut.
- Liste con riepilogo per tipo, ordinamento, copia ed esportazione della decklist.

**Stampa**
- Fogli A4, Letter, A3 e Legal a 63×88 mm, segni di taglio, fondo nero, scala per correggere la stampante.
- Fronte/retro con pagine dei retri specchiate (lato lungo o corto), retro comune e correzione in millimetri.
- Stampa diretta o PDF.
- Esportazione per tipografie (MakePlayingCards 822×1122 px, oppure 3 mm di abbondanza a 300/600 dpi), un file per carta con la quantità nel nome.

**Dati**
- Tutto resta nel browser del dispositivo; backup in JSON.
- Sincronizzazione tra dispositivi tramite un file in una cartella sincronizzata (Chrome ed Edge da computer).

## Sviluppo

L'app è un unico `index.html` senza passaggi di build. Per provarla in locale:

```bash
npm install
npm run serve        # http://127.0.0.1:4173/
npm test             # test end-to-end con Playwright e rete simulata
```

I test girano anche su GitHub Actions a ogni push. Struttura:

- `index.html` — l'app
- `sw.js`, `manifest.webmanifest`, `icons/` — installazione e funzionamento offline
- `vendor/` — jsPDF 4.2.1, caricato con controllo di integrità (SRI)
- `tests/` — test Playwright, server statico e dati finti di Scryfall

## Licenza

Il codice è distribuito con licenza [MIT](LICENSE).

Include [jsPDF](https://github.com/parallax/jsPDF) 4.2.1 (licenza MIT, vedi `vendor/jspdf-LICENSE.txt`).

La licenza copre solo il codice dell'app: non si estende ai dati e alle immagini di Scryfall né ai marchi e alle grafiche di Wizards of the Coast.

## Note

- Le cornici incluse sono disegnate dall'app, non sono le grafiche ufficiali.
- Dati delle carte e immagini da [Scryfall](https://scryfall.com). Magic: The Gathering è un marchio di Wizards of the Coast; questo progetto non è affiliato né approvato da Wizards of the Coast.
- I proxy sono per uso personale e non sono in vendita.
