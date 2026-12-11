# ManaForge Studio

Web app per creare carte di Magic: The Gathering personalizzate, cercare carte su Scryfall e nei repository della community, organizzare le liste e stampare i proxy.

**Apri l'app:** https://clomazzo.github.io/manaforge-studio/

Funziona nel browser, si installa come app (Chrome, Edge, Safari su iPhone/iPad) e resta utilizzabile anche offline. Interfaccia in italiano o in inglese (pulsante EN/IT in alto).

*Web app to design custom Magic: The Gathering cards, search Scryfall and community repositories, organise lists and print proxies. The interface is available in English too (EN button at the top).*

## Funzioni

**Editor di carte**
- Impaginazioni: normale, arte estesa/borderless, illustrazione estesa (showcase), planeswalker, saga, avventura, pedina, classe, livellatrice, divisa, flip, battaglia e «nulla» (solo immagine); indicatore bifronte MDFC.
- Stili moderno, classico e minimal; tutti i colori di cornice, ibride, multicolore, artefatto, veicolo, incolore, terra; leggendaria, nyx, neve, devoid, foil.
- Simboli di mana nel testo, testo che si adatta da solo, colori e font personalizzabili, font caricabili.
- Illustrazione da file, URL, Ctrl+V o ricerca su Scryfall; spostamento e zoom direttamente sull'anteprima.
- Preset di cornice: PNG a più livelli con condizioni (leggendaria, F/C, colore) e posizioni dei riquadri regolabili, separate per carte normali, planeswalker e saghe.
- Retro collegato per le carte bifronte personali, annulla/ripristina (Ctrl+Z / Ctrl+Y), cronologia delle ultime 15 versioni salvate, esportazione PNG a 300 dpi.
- Su iPad e telefono: anteprima sempre visibile, pizzico per lo zoom dell'illustrazione, controlli più grandi.

**Carte e liste**
- Database Scryfall con sintassi completa, pedine, emblemi, lingua preferita delle stampe, popup grande per scegliere la stampa, import di decklist, ricerca di set, drop e Superdrop Secret Lair per nome (voce «Set e drop Secret Lair») e «Aggiungi tutti i risultati» a una lista.
- Pedine collegate aggiunte automaticamente.
- Community: import di repository di carte custom (JSON compatibile con Scryfall/Deckmeister) e pubblicazione delle proprie carte come `repo.json` + immagini.
- Proxy da immagine (link, file o Ctrl+V), con collegamenti a MTG.Design, MTG:Nexus, PlaneSculptors e TappedOut.
- Sostituzione della sola illustrazione di una carta di Scryfall: l'area viene trovata in automatico e si può correggere a mano; il resto della carta resta l'originale.
- Proxy da foto o scansione raddrizzate e ritagliate in automatico.
- Liste con riepilogo per tipo, ordinamento, copia ed esportazione della decklist.
- Analisi del mazzo: curva di mana, colori, legalità nei formati principali, controlli Commander (100 carte, singleton, identità di colore) e valore stimato degli originali in euro.
- Esportazione per Tabletop Simulator (fogli 10×7 e oggetto salvato) e Cockatrice (mazzo `.cod` + set personalizzato).
- Condivisione di una lista con un link o un codice QR, senza account.

**Set e buste**
- Set personalizzati con le proprie carte: ordinamento, numerazione automatica (001/250…) e buste casuali con comuni, non comuni, rare e mitiche per fare un draft con gli amici.

**Stampa**
- Fogli A4, Letter, A3 e Legal a 63×88 mm, segni di taglio, fondo nero, scala per correggere la stampante.
- Fronte/retro con pagine dei retri specchiate (lato lungo o corto), retro comune e correzione in millimetri.
- Stampa diretta o PDF; pagina di calibrazione per misurare e correggere scala e allineamento del retro.
- Progettazione del retro delle carte (colori, motivo, titolo, logo).
- Esportazione per tipografie (MakePlayingCards 822×1122 px, oppure 3 mm di abbondanza a 300/600 dpi), un file per carta con la quantità nel nome.

**Dati**
- Tutto resta nel browser del dispositivo; backup in JSON.
- Sincronizzazione tra dispositivi tramite un file in una cartella sincronizzata (Chrome ed Edge da computer).

## Sviluppo

L'app è HTML, CSS e JavaScript senza passaggi di build. Per provarla in locale:

```bash
npm install
npm run serve        # http://127.0.0.1:4173/
npm test             # test end-to-end con Playwright e rete simulata
```

I test girano anche su GitHub Actions a ogni push. Struttura:

- `index.html`, `css/app.css` — pagina e stili
- `js/` — moduli caricati in ordine (`00-i18n` lingua, `01-util` … `13-sets`); condividono lo stesso ambito globale
- `sw.js`, `manifest.webmanifest`, `icons/` — installazione e funzionamento offline
- `vendor/` — jsPDF 4.2.1 e qrcode-generator 1.4.4, caricati con controllo di integrità (SRI)
- `tests/` — test Playwright, server statico e dati finti di Scryfall
- `data/sld-drops.json` — drop e Superdrop Secret Lair con gli id Scryfall delle loro carte (Scryfall li mette tutti nel set SLD senza nome). Si rigenera da MTGJSON con `npm run drops`, poi si fa il commit del file. I nomi dei Superdrop che MTGJSON non riporta si aggiungono a mano in `data/superdrops-extra.json` (chiave: data d'uscita dei drop)

## Licenza

Il codice è distribuito con licenza [MIT](LICENSE).

Include [jsPDF](https://github.com/parallax/jsPDF) 4.2.1 (licenza MIT, vedi `vendor/jspdf-LICENSE.txt`) e [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 1.4.4 (licenza MIT).

La licenza copre solo il codice dell'app: non si estende ai dati e alle immagini di Scryfall né ai marchi e alle grafiche di Wizards of the Coast.

## Note

- Le cornici incluse sono disegnate dall'app, non sono le grafiche ufficiali.
- Dati delle carte e immagini da [Scryfall](https://scryfall.com). Magic: The Gathering è un marchio di Wizards of the Coast; questo progetto non è affiliato né approvato da Wizards of the Coast.
- I proxy sono per uso personale e non sono in vendita.
