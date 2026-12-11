// Ricerca per set interi (Secret Lair compresa), «Aggiungi tutti i risultati» e dati salvati con le versioni precedenti.
import {test, expect} from '@playwright/test';
import {mockNetwork, trackErrors, ALL} from './mock.mjs';

test.beforeEach(async ({page}) => { await mockNetwork(page); });

async function go(page, hash) { await page.goto('/index.html#' + hash); await page.waitForSelector('html[data-ready="1"]'); }
const GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const H = {'Access-Control-Allow-Origin': '*'};

test('set: si sceglie un set dall\'elenco, Secret Lair compresa', async ({page}) => {
  const errs = trackErrors(page);
  await go(page, 'scryfall');
  await page.click('#sfSetBtn');
  const rows = page.locator('.mdl .setrow');
  // set digitali e set senza carte esclusi; dal più recente
  await expect(rows).toHaveCount(3);
  await expect(rows.first()).toContainText('Commander Masters');
  await page.click('.mdl [data-gk=sl]');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Secret Lair Drop');
  await expect(rows.first()).toContainText('SLD');
  await page.click('.mdl [data-gk=""]');
  await page.fill('.mdl [data-q]', 'tst');
  await expect(rows).toHaveCount(1);
  await page.fill('.mdl [data-q]', 'zzzz');
  await expect(page.locator('.mdl')).toContainText('Nessun set trovato.');
  await page.fill('.mdl [data-q]', 'test');
  await rows.first().click();
  await expect(page.locator('.mdl')).toHaveCount(0);
  await expect(page.locator('#sfQ')).toHaveValue('set:tst');
  await expect(page.locator('#sfUnique')).toHaveValue('prints');
  await expect(page.locator('#sfOrder')).toHaveValue('set');
  await expect(page.locator('#sfGrid .tile')).toHaveCount(ALL.length);
  await expect(page.locator('#sfAddAll')).toBeVisible();
  expect(errs).toEqual([]);
});

test('set: se Scryfall non risponde l\'elenco dei set lo dice', async ({page}) => {
  await go(page, 'scryfall');
  await page.route('https://api.scryfall.com/sets', r => r.abort('internetdisconnected'));
  await page.click('#sfSetBtn');
  await expect(page.locator('.mdl [data-list]')).toContainText('Scryfall non raggiungibile');
});

test('aggiungi tutti: carica le pagine che mancano e salva tutto in una volta', async ({page}) => {
  await page.route('https://api.scryfall.com/cards/search**', r => {
    const u = new URL(r.request().url());
    const page2 = u.searchParams.get('page') === '2';
    const body = page2 ? {object: 'list', total_cards: 4, has_more: false, data: ALL.slice(2)}
      : {object: 'list', total_cards: 4, has_more: true, next_page: 'https://api.scryfall.com/cards/search?q=set%3Atst&page=2', data: ALL.slice(0, 2)};
    return r.fulfill({status: 200, headers: H, contentType: 'application/json', body: JSON.stringify(body)});
  });
  await go(page, 'scryfall');
  await page.fill('#sfQ', 'set:tst'); await page.press('#sfQ', 'Enter');
  await expect(page.locator('#sfGrid .tile')).toHaveCount(2);
  await page.evaluate(() => { window.__saves = 0; const s = saveList; saveList = async l => { window.__saves++; return s(l); }; });
  await page.click('#sfAddAll');
  await expect(page.locator('.mdl h3')).toContainText('Aggiungere 4 carte a «Da stampare»?');
  await page.click('.mdl [data-o]');
  await expect(page.locator('.toast', {hasText: '4 carte aggiunte a «Da stampare»'})).toBeVisible();
  await expect(page.locator('#sfGrid .tile')).toHaveCount(4);
  expect(await page.evaluate(() => curList().entries.map(e => e.name))).toEqual(ALL.map(c => c.name));
  expect(await page.evaluate(() => window.__saves)).toBe(1);
  // una seconda volta aumenta le quantità senza doppioni
  await page.click('#sfAddAll'); await page.click('.mdl [data-o]');
  await expect.poll(() => page.evaluate(() => curList().entries.map(e => e.qty))).toEqual([2, 2, 2, 2]);
  await expect(page.locator('#sfAddAll')).toHaveText('Aggiungi tutti i risultati');
});

test('aggiungi tutti: troppi risultati vengono rifiutati, annullare non aggiunge nulla', async ({page}) => {
  await page.route('https://api.scryfall.com/cards/search**', r => r.fulfill({status: 200, headers: H, contentType: 'application/json',
    body: JSON.stringify({object: 'list', total_cards: 5000, has_more: true, next_page: 'https://api.scryfall.com/cards/search?page=2', data: ALL})}));
  await go(page, 'scryfall');
  await page.fill('#sfQ', 'set:sld'); await page.press('#sfQ', 'Enter');
  await page.click('#sfAddAll');
  await expect(page.locator('.toast', {hasText: 'Troppi risultati (5000)'})).toBeVisible();
  expect(await page.evaluate(() => curList().entries.length)).toBe(0);
});

test('aggiornamento: liste e carte salvate con la versione precedente restano intatte', async ({page}) => {
  const errs = trackErrors(page);
  const old = {
    lists: [{id: 'lx8k2abc', name: 'Il mio mazzo', created: 1700000000000, updated: 1700000000500, entries: [
      {kind: 'sf', sfId: 'a001', name: 'Lightning Bolt', set: 'tst', num: '001', lang: 'en', tl: 'Instant', cmc: 1, ci: ['R'], en: 'Lightning Bolt', faces: [{name: 'Lightning Bolt', png: 'https://cards.scryfall.io/png/a001.png', normal: 'https://cards.scryfall.io/normal/a001.png'}], key: 'sf:a001', uid: 'u1', qty: 4},
      {kind: 'img', imgId: 'i1', name: 'Proxy mia', faces: [{name: 'Proxy mia', png: GIF, normal: GIF}], key: 'img:i1', uid: 'u2', qty: 2}]},
      {id: 'lx8k2abd', name: 'Da stampare', created: 1700000000001, entries: []}],
    cards: [{id: 'c1', name: 'Mia carta', data: {name: 'Mia carta', layout: 'normal'}, render: GIF, thumb: GIF, updated: 1700000000100, history: []}]};
  // archivio come lo lascia la versione precedente, scritto prima di aprire l'app
  await page.goto('/manifest.webmanifest');
  await page.evaluate(o => new Promise((res, rej) => { const r = indexedDB.open('forgia-mtg', 1);
    r.onupgradeneeded = () => { for (const s of ['cards', 'lists', 'kv']) r.result.createObjectStore(s, {keyPath: 'id'}); };
    r.onsuccess = () => { const tx = r.result.transaction(['cards', 'lists', 'kv'], 'readwrite');
      o.lists.forEach(l => tx.objectStore('lists').put(l)); o.cards.forEach(c => tx.objectStore('cards').put(c)); tx.objectStore('kv').put({id: 'cur', v: 'lx8k2abc'});
      tx.oncomplete = () => { r.result.close(); res(); }; tx.onerror = () => rej(tx.error); }; r.onerror = () => rej(r.error); }), old);
  await go(page, 'collezione');
  expect(await page.evaluate(() => S.lists.map(l => [l.name, l.entries.length]))).toEqual([['Il mio mazzo', 2], ['Da stampare', 0]]);
  expect(await page.evaluate(() => curList().name)).toBe('Il mio mazzo');
  await expect(page.locator('#lSum')).toContainText('6 carte, 2 diverse');
  expect(await page.evaluate(() => S.cards.map(c => c.name))).toEqual(['Mia carta']);
  // l'archivio non viene riscritto né ripulito all'avvio
  await page.reload(); await page.waitForSelector('html[data-ready="1"]');
  const stored = await page.evaluate(async () => ({lists: (await store.all('lists')).sort((a, b) => a.created - b.created), cards: await store.all('cards')}));
  expect(stored).toEqual(old);
  expect(errs).toEqual([]);
});
