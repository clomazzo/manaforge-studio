# ManaForge Studio

Web app per creare carte di Magic: The Gathering personalizzate e stampare proxy.

**Apri l'app:** https://clomazzo.github.io/manaforge-studio/

## Cosa fa

- **Editor di carte**: impaginazioni normale, arte estesa, planeswalker, saga, avventura, pedina e «nulla» (solo immagine); stili moderno, classico e minimal; tutti i colori di cornice, leggendaria, nyx, neve, devoid, foil; simboli di mana nel testo.
- **Preset di cornice**: carica i tuoi PNG a più livelli, con condizioni (leggendaria, F/C, colore) e posizioni dei riquadri regolabili trascinandole.
- **Database Scryfall**: ricerca con la sintassi completa, anche di pedine (token), emblemi e piani; stampe alternative, import di decklist, apertura di qualsiasi carta nell'editor.
- **Community**: importa repository di carte custom (JSON compatibile con Scryfall/Deckmeister), cerca tra le loro carte e pubblica le tue come `repo.json` + immagini.
- **Collezione e liste**: carte tue e di Scryfall insieme, con quantità, ordine e backup in JSON.
- **Stampa proxy**: fogli A4/Letter/A3/Legal a 63×88 mm, segni di taglio, fondo nero, retro delle bifronte, stampa diretta o PDF.

Tutto gira nel browser: carte, liste e preset restano salvati sul tuo dispositivo, niente viene inviato a server.

## Licenza

Il codice è distribuito con licenza [MIT](LICENSE).

Include [jsPDF](https://github.com/parallax/jsPDF) 4.2.1 (licenza MIT, vedi `vendor/jspdf-LICENSE.txt`), servito dal repository stesso e caricato con controllo di integrità (SRI).

La licenza copre solo il codice dell'app: non si estende ai dati e alle immagini di Scryfall né ai marchi e alle grafiche di Wizards of the Coast.

## Note

- Le cornici incluse sono disegnate dall'app, non sono le grafiche ufficiali.
- Dati delle carte e immagini da [Scryfall](https://scryfall.com). Magic: The Gathering è un marchio di Wizards of the Coast; questo progetto non è affiliato né approvato da Wizards of the Coast.
- I proxy sono per uso personale e non sono in vendita.
