// Regressioni dei casi trovati simulando l'uso dell'app: sincronizzazione su più dispositivi, indirizzi,
// link condivisi, decklist, stampa, set, testi in inglese.
import {test, expect} from '@playwright/test';
import {mockNetwork, trackErrors} from './mock.mjs';

const GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const CORS = {'Access-Control-Allow-Origin': '*'};

test.beforeEach(async ({page}) => { await mockNetwork(page); });

async function go(page, hash) { await page.goto('/index.html#' + hash); await page.waitForSelector('html[data-ready="1"]'); }
async function setField(page, sel, value) { await page.evaluate(([s, v]) => { const el = document.querySelector(s); el.value = v; el.dispatchEvent(new Event('input', {bubbles: true})); }, [sel, value]); }
const toast = (page, text) => expect(page.locator('.toast', {hasText: text})).toBeVisible();

/* ---------- sincronizzazione: due dispositivi che condividono lo stesso file (tenuto nel processo dei test) ---------- */
async function devices(browser, n) {
  const file = {t: '', m: 1};
  const out = [];
  for (let i = 0; i < n; i++) {
    const ctx = await browser.newContext({serviceWorkers: 'block'}); const p = await ctx.newPage(); await mockNetwork(p);
    await p.exposeBinding('__rd', () => file); await p.exposeBinding('__wr', (_, t) => { file.t = t; file.m++; });
    await p.goto('/index.html#editor'); await p.waitForSelector('html[data-ready="1"]');
    await p.evaluate(() => window.ManaForge.syncWith({name: 'sync.json',
      getFile: async () => { const {t, m} = await window.__rd(); return new File([t], 'sync.json', {lastModified: m}); },
      createWritable: async () => ({write: async t => window.__wr(t), close: async () => {}}), queryPermission: async () => 'granted'}));
    out.push({ctx, p});
  }
  return {file, devs: out, sync: d => d.p.evaluate(() => syncNow())};
}
async function editCard(p, name) {
  await p.evaluate(() => { location.hash = 'editor'; const r = S.cards[0]; C = mergeCard(clone(r.data)); C.id = r.id; dirty = false; fillForm(); });
  await setField(p, '[data-k=name]', name); await p.click('#eSave'); await expect(p.locator('#edState')).toHaveText(/Salvata/);
}

test('sincronizzazione: la stessa carta modificata su due dispositivi non perde la versione più vecchia', async ({browser}) => {
  const {devs: [A, B], sync} = await devices(browser, 2);
  await setField(A.p, '[data-k=name]', 'Carta'); await A.p.click('#eSave'); await expect(A.p.locator('#edState')).toHaveText(/Salvata/);
  await sync(A); await sync(B);
  expect(await B.p.evaluate(() => S.cards.map(c => c.name))).toEqual(['Carta']);
  // entrambi modificano senza sincronizzare in mezzo
  await editCard(A.p, 'Carta da A'); await A.p.waitForTimeout(20); await editCard(B.p, 'Carta da B');
  await sync(A); await sync(B); await sync(A);
  for (const d of [A, B]) {
    const c = await d.p.evaluate(() => ({name: S.cards[0].name, hist: S.cards[0].history.map(v => v.data.name)}));
    expect(c.name).toBe('Carta da B');
    expect(c.hist).toContain('Carta da A');
  }
  await toast(B.p, 'Modificate su due dispositivi: Carta da B');
  // altre sincronizzazioni non aggiungono di nuovo la stessa versione alla cronologia
  await sync(B); await sync(A); await A.p.evaluate(async () => { SYNC.dirty = true; await syncNow(); });
  expect(await A.p.evaluate(() => S.cards[0].history.filter(v => v.data.name === 'Carta da A').length)).toBe(1);
  await A.ctx.close(); await B.ctx.close();
});

test('sincronizzazione: le carte aggiunte a una lista da due dispositivi si sommano, quelle tolte restano tolte', async ({browser}) => {
  const {devs: [A, B], sync} = await devices(browser, 2);
  const add = (d, n) => d.p.evaluate(async ([n, gif]) => { let l = S.lists.find(x => x.id === 'lst-shared');
    if (!l) { l = {id: 'lst-shared', name: 'Condivisa', entries: [], created: 1}; S.lists.push(l); }
    await addToList(l.id, {kind: 'img', imgId: n, name: n, faces: [{name: n, png: gif, normal: gif}]}, 1, true); }, [n, GIF]);
  const names = d => d.p.evaluate(() => S.lists.find(l => l.id === 'lst-shared').entries.map(e => e.name).sort().join(','));
  await add(A, 'base'); await add(A, 'vecchia'); await sync(A); await sync(B);
  await add(A, 'da A'); await A.p.waitForTimeout(20);
  await add(B, 'da B'); await B.p.evaluate(async () => { const l = S.lists.find(x => x.id === 'lst-shared'); l.entries = l.entries.filter(e => e.name !== 'vecchia'); await saveList(l); });
  await sync(A); await sync(B); await sync(A);
  expect(await names(A)).toBe('base,da A,da B');
  expect(await names(B)).toBe('base,da A,da B');
  await A.ctx.close(); await B.ctx.close();
});

test('sincronizzazione: tre dispositivi nuovi tengono una sola lista «Da stampare»', async ({browser}) => {
  const {devs, sync} = await devices(browser, 3);
  for (const d of devs) await sync(d);
  for (const d of devs) await sync(d);
  for (const d of devs) expect(await d.p.evaluate(() => S.lists.map(l => l.name))).toEqual(['Da stampare']);
  for (const d of devs) await d.ctx.close();
});

test('sincronizzazione: un file che contiene «null» non viene sovrascritto; permesso negato spiegato', async ({page}) => {
  await go(page, 'collezione');
  const st = await page.evaluate(async () => { window.__w = 0; await window.ManaForge.syncWith({name: 's.json', getFile: async () => new File(['null'], 's.json', {lastModified: 5}),
    createWritable: async () => ({write: async () => { window.__w++; }, close: async () => {}}), queryPermission: async () => 'granted'}); return document.querySelector('#syncStatus').textContent; });
  expect(st).toMatch(/Errore di sincronizzazione/);
  expect(await page.evaluate(() => window.__w)).toBe(0);
  // sincronizzazione in pausa e permesso rifiutato al «Riprendi»
  await page.evaluate(() => { SYNC.h = {name: 's.json', requestPermission: async () => 'denied'}; SYNC.on = false; syncStatus(); document.querySelector('#syncResume').click(); });
  await toast(page, 'Permesso non concesso: la sincronizzazione resta in pausa.');
});

/* ---------- indirizzi di immagini ---------- */
async function imageRoutes(page) {
  await page.route('https://html.example/**', r => r.fulfill({status: 200, headers: CORS, contentType: 'text/html', body: '<html>pagina</html>'}));
  await page.route('https://e404.example/**', r => r.fulfill({status: 404, headers: CORS, body: ''}));
}

test('editor: un indirizzo che non porta a un\'immagine viene rifiutato con il motivo giusto', async ({page}) => {
  await imageRoutes(page); await go(page, 'editor');
  await page.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true));
  const tryUrl = async (u, msg) => { await page.evaluate(() => { C.art = ''; document.querySelectorAll('.toast').forEach(t => t.remove()); });
    await page.fill('#artUrl', u); await page.click('#artUrlBtn'); await toast(page, msg); expect(await page.evaluate(() => C.art)).toBe(''); };
  await tryUrl('https://html.example/pagina', 'non porta a un\'immagine');
  await tryUrl('https://e404.example/x.png', 'Il sito risponde 404');
  await tryUrl('javascript:alert(1)', 'Serve un indirizzo che inizi con https://');
  // un'immagine vera viene accettata
  await page.fill('#artUrl', 'https://cors.example/a.png'); await page.click('#artUrlBtn');
  await expect.poll(() => page.evaluate(() => C.art.slice(0, 22))).toBe('data:image/png;base64,');
});

test('proxy: l\'anteprima da indirizzo mostra l\'errore invece di accettare una pagina web', async ({page}) => {
  await imageRoutes(page); await go(page, 'collezione');
  await page.evaluate(() => document.querySelector('#impBox').open = true);
  await page.fill('#impUrl', 'https://html.example/pagina');
  await expect(page.locator('#impPrev [data-imperr]')).toContainText('non porta a un\'immagine');
  expect(await page.evaluate(() => impSrc)).toBe('');
  await page.fill('#impUrl', 'https://cors.example/ok.png');
  await expect(page.locator('#impPrev [data-imperr]')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => impSrc.slice(0, 11))).toBe('data:image/');
});

/* ---------- link e navigazione ---------- */
test('link: indirizzi con hash sbagliati portano a una vista valida', async ({page}) => {
  await go(page, 'COLLEZIONE');
  await expect(page).toHaveURL(/#collezione$/);
  expect(await page.evaluate(() => view)).toBe('collezione');
  await page.goto('/index.html#stampa?x=1'); await page.waitForSelector('html[data-ready="1"]');
  await expect(page).toHaveURL(/#stampa$/);
  await page.goto('/index.html#non-esiste'); await page.waitForSelector('html[data-ready="1"]');
  await expect(page).toHaveURL(/#editor$/);
  await page.goto('/index.html#%E0%A4%A'); await page.waitForSelector('html[data-ready="1"]');
  expect(await page.evaluate(() => view)).toBe('editor');
});

test('link condiviso: aprirlo una seconda volta avvisa che la lista c\'è già', async ({page}) => {
  const errs = trackErrors(page);
  await go(page, 'editor');
  const code = await page.evaluate(() => zipText(JSON.stringify({v: 1, n: 'Mazzo amico', e: [[0, 'a001', 4]]})));
  await page.goto('/index.html#share=' + code); await page.waitForSelector('.mdl [data-i]');
  await expect(page.locator('.mdl [data-again]')).toHaveCount(0);
  await page.click('.mdl [data-i]');
  await expect.poll(() => page.evaluate(() => curList().name)).toBe('Mazzo amico (condivisa)');
  await page.goto('/index.html#editor'); await page.waitForSelector('html[data-ready="1"]');
  await page.goto('/index.html#share=' + code); await page.waitForSelector('.mdl [data-i]');
  await expect(page.locator('.mdl [data-again]')).toContainText('Mazzo amico (condivisa)');
  expect(errs).toEqual([]);
});

test('community: repository duplicati (maiuscole) e senza carte vengono segnalati', async ({page}) => {
  await page.route('https://bad.example/**', r => r.fulfill({status: 200, headers: CORS, contentType: 'application/json', body: '{"data":[{"name":"senza immagine"}]}'}));
  await go(page, 'community');
  await page.fill('#rpUrl', 'https://repo.example/community/repo.json'); await page.click('#rpForm button');
  await toast(page, '«Test Customs»');
  await page.fill('#rpUrl', 'HTTPS://REPO.EXAMPLE/community/repo.json'); await page.click('#rpForm button');
  await toast(page, 'Questo repository è già nella lista');
  await page.fill('#rpUrl', 'https://bad.example/vuoto.json'); await page.click('#rpForm button');
  await toast(page, 'nel file non ci sono carte con immagine (1 voci lette)');
  expect(await page.evaluate(() => S.repos.length)).toBe(1);
  await page.fill('#rpUrl', 'https://[rotto/repo.json'); await page.click('#rpForm button');
  await toast(page, 'Indirizzo non valido');
});

/* ---------- decklist ---------- */
test('decklist: righe SB:, [SET], quantità 0, spazi doppi e virgolette', async ({page}) => {
  await go(page, 'collezione');
  const r = await page.evaluate(() => ['SB: 2 Lightning Bolt', '1 Lightning Bolt [TST]', '0 Lightning Bolt', '3  Lightning   Bolt  ', '1 “Lightning Bolt”', '2 Lightning Bolt (TST) 001']
    .map(l => parseDeck(l).map(x => [x.qty, x.name, x.id])));
  const bolt = {name: 'Lightning Bolt'};
  expect(r[0]).toEqual([[2, 'Lightning Bolt', bolt]]);
  expect(r[1]).toEqual([[1, 'Lightning Bolt', {name: 'Lightning Bolt', set: 'tst'}]]);
  expect(r[2]).toEqual([]);
  expect(r[3]).toEqual([[3, 'Lightning Bolt', bolt]]);
  expect(r[4]).toEqual([[1, 'Lightning Bolt', bolt]]);
  expect(r[5]).toEqual([[2, 'Lightning Bolt', {set: 'tst', collector_number: '001'}]]);
  expect(await page.evaluate(() => nrm('Lightning   Bolt'))).toBe('lightning bolt');
});

test('decklist: se Scryfall non risponde le righe non diventano «non trovate»', async ({page}) => {
  await go(page, 'scryfall');
  await page.route('https://api.scryfall.com/cards/collection', r => r.abort('internetdisconnected'));
  await page.click('#deckBtn'); await page.fill('.mdl textarea', '4 Lightning Bolt\n2 Goblin Maker'); await page.click('.mdl button.pri');
  const out = page.locator('.mdl [data-r]');
  await expect(out).toContainText('Scryfall non ha risposto');
  await expect(out).toContainText('4 Lightning Bolt');
  await expect(out).not.toContainText('Non trovate');
  await expect(page.locator('.toast.bad', {hasText: 'righe non controllate'})).toBeVisible();
});

/* ---------- editor, collezione, archivio ---------- */
test('editor: dimensione massima del testo molto piccola non blocca il disegno', async ({page}) => {
  const errs = trackErrors(page);
  await go(page, 'editor');
  const ok = await page.evaluate(() => { const c = mergeCard({layout: 'saga', name: 'Saga', textMax: 5, chapters: [{n: 'I', t: 'Uno'}, {n: 'II', t: 'Due'}]});
    try { renderToCanvas(c); return true; } catch (e) { return String(e); } });
  expect(ok).toBe(true);
  await setField(page, '[data-k=textMax]', '3').catch(() => {});
  await page.waitForTimeout(300);
  expect(errs).toEqual([]);
});

test('collezione: eliminare un retro personale lo scollega dalle carte che lo usavano', async ({page}) => {
  await go(page, 'editor');
  await setField(page, '[data-k=name]', 'Retro'); await page.click('#eSave'); await expect(page.locator('#edState')).toHaveText(/Salvata/);
  const backId = await page.evaluate(() => C.id);
  await page.evaluate(id => { C = mergeCard({name: 'Fronte', backId: id}); C.id = null; dirty = false; fillForm(); }, backId);
  await page.click('#eSave'); await expect(page.locator('#edState')).toHaveText(/Salvata/);
  await page.click('nav a[data-v=collezione]');
  await page.locator('#myGrid .tile', {hasText: 'Retro'}).locator('[data-act=del]').click(); await page.click('.mdl [data-o]');
  await expect.poll(() => page.evaluate(() => S.cards.map(c => [c.name, c.data.backId || '']))).toEqual([['Fronte', '']]);
  await expect.poll(() => page.evaluate(() => C.backId || '')).toBe('');
});

test('archivio pieno: un solo messaggio di errore e la carta resta da salvare', async ({page}) => {
  const errs = trackErrors(page);
  await go(page, 'editor');
  await page.evaluate(() => { const put = store.put; store.put = async () => { const e = new Error('QuotaExceededError'); e._shown = true; toast('Spazio esaurito', 'bad'); throw e; }; window.__restore = () => { store.put = put; }; });
  await setField(page, '[data-k=name]', 'Non entra'); await page.click('#eSave');
  await expect(page.locator('.toast.bad')).toHaveCount(1);
  expect(await page.evaluate(() => [C.id, S.cards.length])).toEqual([null, 0]);
  await page.evaluate(() => window.__restore());
  await page.click('#eSave'); await expect(page.locator('#edState')).toHaveText(/Salvata/);
  expect(await page.evaluate(() => S.cards.length)).toBe(1);
  expect(errs).toEqual([]);
});

test('nomi dei file: niente punti o spazi iniziali e finali', async ({page}) => {
  await go(page, 'editor');
  const r = await page.evaluate(() => [fname('...'), fname(' .nascosto. '), fname('Mazzo: 1/2')]);
  expect(r[0]).not.toMatch(/^\.|\.$/); expect(r[0].length).toBeGreaterThan(0);
  expect(r[1]).not.toMatch(/^[. ]|[. ]$/);
  expect(r[2]).not.toMatch(/[:/]/);
});

/* ---------- stampa e set ---------- */
test('stampa: una scala che fa uscire la carta dal foglio viene segnalata e blocca la stampa', async ({page}) => {
  await go(page, 'scryfall');
  await page.fill('#sfQ', 'bolt'); await page.press('#sfQ', 'Enter'); await page.waitForSelector('#sfGrid .tile');
  await page.locator('#sfGrid [data-add]').first().click();
  await page.click('nav a[data-v=stampa]');
  await page.evaluate(() => { S.print.scale = 400; renderPrint(); });
  await expect(page.locator('#prSum')).toContainText('ATTENZIONE: alla scala 400% la carta non entra nel foglio');
  await page.click('#prPdf');
  await toast(page, 'riduci la scala o scegli un foglio più grande');
  await page.evaluate(() => { S.print.scale = 100; renderPrint(); });
  await expect(page.locator('#prSum')).not.toContainText('ATTENZIONE');
});

test('set: una busta con 0 comuni, 0 non comuni e 0 rare non si apre', async ({page}) => {
  await go(page, 'editor');
  await page.click('#eSave'); await expect(page.locator('#edState')).toHaveText(/Salvata/);
  await page.click('nav a[data-v=set]');
  await page.click('#stNew'); await page.fill('.mdl input', 'Vuote'); await page.click('.mdl .btn.pri');
  await page.click('#stAll'); await page.click('#stAdd');
  for (const k of ['c', 'u', 'r']) await setField(page, `[data-bf=${k}]`, '0');
  await page.click('#stOpen');
  await toast(page, 'La busta è vuota');
  await expect(page.locator('.mdl')).toHaveCount(0);
});

/* ---------- inglese ---------- */
test('inglese: riepilogo della lista e nota del link condiviso tradotti', async ({page}) => {
  await page.addInitScript(() => localStorage.setItem('mfs-lang', 'en'));
  await go(page, 'scryfall');
  await page.fill('#sfQ', 'bolt'); await page.press('#sfQ', 'Enter'); await page.waitForSelector('#sfGrid .tile');
  await page.locator('#sfGrid [data-add]').first().click();
  await page.evaluate(async gif => { await addToList(curList().id, {kind: 'img', imgId: 'p1', name: 'Mia', faces: [{name: 'Mia', png: gif, normal: gif}]}, 1, true);
    await addToList(curList().id, {kind: 'my', id: 'x', name: 'Personale', faces: [{name: 'P', png: gif, normal: gif}]}, 1, true).catch(() => {}); }, GIF);
  await page.click('nav a[data-v=collezione]');
  await expect(page.locator('#lSum')).toContainText(/\d+ cards, \d+ unique/);
  await expect(page.locator('#lSum')).not.toContainText('diverse');
  expect(await page.evaluate(() => T('{} carte personali non sono incluse: le loro immagini sono solo su questo dispositivo. Pubblicale dalla sezione Community per condividerle.', 2)))
    .toBe('2 custom cards are not included: their images exist only on this device. Publish them from the Community section to share them.');
  expect(await page.evaluate(() => [T('Aggiunte {} carte', 3), T('La busta è vuota: indica almeno una carta tra comuni, non comuni e rare')]))
    .toEqual(['Added 3 cards', 'The booster is empty: set at least one card among commons, uncommons and rares']);
});
