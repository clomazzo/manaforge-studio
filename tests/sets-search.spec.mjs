// Ricerca di set, drop e Superdrop Secret Lair, «Aggiungi tutti i risultati» e dati salvati con le versioni precedenti.
import {test, expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {mockNetwork, trackErrors, ALL} from './mock.mjs';

test.beforeEach(async ({page}) => { await mockNetwork(page); });

async function go(page, hash) { await page.goto('/index.html#' + hash); await page.waitForSelector('html[data-ready="1"]'); }
const GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const H = {'Access-Control-Allow-Origin': '*'};

const DROPS = {v: 1, drops: [
  {n: 'Garfield: As Intended', d: '2026-06-16', s: 'Cats Are the Best', ids: ['a001', 'a002']},
  {n: 'Purr Majesty', d: '2026-06-16', s: 'Cats Are the Best', ids: ['a004']},
  {n: 'Bitterblossom Dreams', d: '2019-12-02', ids: ['a003']},
  {n: '<img src=x onerror="window.__pwned=1">', d: 'ieri', ids: ['a001', 'id non valido!']}]};
const kind = (page, v) => page.evaluate(v => { const s = document.querySelector('#sfKind'); s.value = v; s.dispatchEvent(new Event('change', {bubbles: true})); }, v);
async function setsPage(page) {
  await page.route('**/data/sld-drops.json', r => r.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify(DROPS)}));
  await go(page, 'scryfall');
}

test('set e drop: il nome di un Superdrop scritto nella ricerca trova le sue carte', async ({page}) => {
  const errs = trackErrors(page);
  await setsPage(page);
  await page.fill('#sfQ', 'cats are the best');
  await kind(page, 'sets');
  const rows = page.locator('#sfGrid .setrow');
  await expect(rows.first()).toContainText('Cats Are the Best');
  await expect(rows.first()).toContainText('Superdrop Secret Lair · 2 drop');
  await expect(rows.first()).toContainText('3 carte');
  // anche i singoli drop del Superdrop
  await expect(rows).toHaveCount(3);
  await rows.first().click();
  await expect(page.locator('#sfGrid .tile')).toHaveCount(3);
  await expect(page.locator('#sfInfo')).toContainText('«Cats Are the Best»: 3 carte.');
  await expect(page.locator('#sfAddAll')).toBeVisible();
  await page.click('#sfAddAll'); await page.click('.mdl [data-o]');
  await expect.poll(() => page.evaluate(() => curList().entries.length)).toBe(3);
  expect(await page.evaluate(() => window.__pwned || 0)).toBe(0);
  expect(errs).toEqual([]);
});

test('set e drop: nome di un drop, di un set o sigla; parole in qualsiasi ordine', async ({page}) => {
  await setsPage(page);
  await kind(page, 'sets');
  // ricerca vuota: i più recenti
  await expect(page.locator('#sfGrid .setrow').first()).toContainText(/Cats Are the Best|Garfield|Purr/);
  const search = async q => { await page.fill('#sfQ', q); await page.press('#sfQ', 'Enter'); };
  await search('majesty purr');
  // il drop e il Superdrop che lo contiene
  await expect(page.locator('#sfGrid .setrow')).toHaveCount(2);
  await expect(page.locator('#sfGrid .setrow', {hasText: 'Purr Majesty'})).toContainText('Drop Secret Lair · Cats Are the Best');
  await search('secret lair');
  await expect(page.locator('#sfGrid .setrow', {hasText: 'Secret Lair Drop'})).toHaveCount(1);
  await search('zzzz');
  await expect(page.locator('#sfInfo')).toContainText('Nessun set o drop trovato.');
  // un set di Scryfall: si passa alla ricerca delle sue carte
  await search('tst');
  await page.locator('#sfGrid .setrow', {hasText: 'Test Set'}).click();
  await expect(page.locator('#sfQ')).toHaveValue('set:tst');
  await expect(page.locator('#sfKind')).toHaveValue('cards');
  await expect(page.locator('#sfUnique')).toHaveValue('prints');
  await expect(page.locator('#sfGrid .tile')).toHaveCount(ALL.length);
});

test('set e drop: se Scryfall non risponde i drop si trovano lo stesso', async ({page}) => {
  await page.route('https://api.scryfall.com/sets', r => r.abort('internetdisconnected'));
  await setsPage(page);
  await page.fill('#sfQ', 'garfield');
  await kind(page, 'sets');
  await expect(page.locator('#sfGrid .setrow', {hasText: 'Garfield: As Intended'})).toHaveCount(1);
  await expect(page.locator('#sfInfo')).toContainText('Scryfall non raggiungibile');
});

test('dati dei drop: il Superdrop «Cats Are the Best» è nell\'elenco generato', async () => {
  const f = JSON.parse(readFileSync(new URL('../data/sld-drops.json', import.meta.url), 'utf8'));
  const cats = f.drops.filter(d => d.s === 'Cats Are the Best');
  expect(cats.map(d => d.n)).toEqual(expect.arrayContaining(['Garfield: As Intended', 'Purr Majesty', 'Cats of Chaos']));
  expect(cats.flatMap(d => d.ids).length).toBeGreaterThanOrEqual(40);
  expect(f.drops.every(d => d.n && d.ids.every(id => /^[0-9a-f-]{36}$/.test(id)))).toBe(true);
  expect(new Set(f.drops.map(d => d.n.toLowerCase().replace(/[^a-z0-9]/g, ''))).size).toBe(f.drops.length);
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
