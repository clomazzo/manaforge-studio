// Regressioni della revisione di sicurezza e logica: dati esterni malevoli, conferme, sincronizzazione.
import {test, expect} from '@playwright/test';
import {mockNetwork, trackErrors} from './mock.mjs';

test.beforeEach(async ({page}) => { await mockNetwork(page); });

async function go(page, hash) { await page.goto('/index.html#' + hash); await page.waitForSelector('html[data-ready="1"]'); }
async function setField(page, sel, value) { await page.evaluate(([s, v]) => { const el = document.querySelector(s); el.value = v; el.dispatchEvent(new Event('input', {bubbles: true})); }, [sel, value]); }
const pwned = page => page.evaluate(() => window.__pwned || 0);
const evil = n => `"><img src=x onerror="window.__pwned=(window.__pwned||0)+${n}">`;
const GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const jsonFile = (name, obj) => ({name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(obj))});

test('sicurezza: un preset importato non può eseguire codice', async ({page}) => {
  const errs = trackErrors(page);
  await go(page, 'editor');
  await page.setInputFiles('#psImp', jsonFile('p.json', {app: 'forgia-preset', v: 1, preset: {id: 'preset:x', name: 'P' + evil(1), mode: 'over',
    layers: [{lid: 'a' + evil(2), name: 'L' + evil(3), src: GIF, when: 'always'}, {lid: 'b', name: 'js', src: 'javascript:alert(1)', when: 'always'}],
    pos: {art: {x: evil(4), y: 1, w: 2, h: 3}}, fonts: {nameFont: 'Cinzel', textFont: 'Crimson Pro', ov: {title: '#000' + evil(5)}}}}));
  await expect(page.locator('#psLayers .lay')).toHaveCount(1);
  await page.evaluate(() => { const s = document.querySelector('#psSel'); s.value = [...PRESETS.keys()][0]; s.dispatchEvent(new Event('change', {bubbles: true})); });
  await page.waitForTimeout(300);
  expect(await pwned(page)).toBe(0);
  expect(await page.evaluate(() => C.ov.title)).toBe('');
  expect(errs).toEqual([]);
});

test('sicurezza: un backup con dati malevoli viene ripulito', async ({page}) => {
  await go(page, 'collezione');
  const backup = {app: 'forgia', v: 1,
    cards: [{id: 'c1' + evil(1), name: 'Carta' + evil(2), data: {name: 'Carta', ov: {title: evil(3)}}, render: GIF, updated: 1}, {id: 'senza-render', name: 'X', data: {}}],
    lists: [{id: 'l1' + evil(4), name: 'Lista' + evil(5), created: 1, entries: [
      {kind: 'img', uid: 'u' + evil(6), key: 'img:1', name: 'Grande' + evil(7), qty: 1e9, faces: [{name: 'x', png: GIF, normal: GIF}]},
      {kind: 'img', uid: 'u2', key: 'img:2', name: 'Solo js', qty: 1, faces: [{png: 'javascript:alert(1)'}]}]}],
    sets: [{id: 'set:s' + evil(8), name: 'Set', cards: [], booster: {c: evil(9), u: 1, r: 1, m: 8}}],
    presets: [{id: 'prefs', v: {}}, {id: 'non-preset', name: 'x', layers: []}],
    print: {paper: evil(10)}};
  await page.setInputFiles('#bkImp', jsonFile('backup.json', backup));
  await expect(page.locator('.toast', {hasText: 'Importate 1 carte, 1 liste e 0 preset'})).toBeVisible();
  await page.evaluate(() => { S.cur = S.lists.find(l => l.name.startsWith('Lista')).id; refreshLists(); });
  await expect(page.locator('#lEntries .ent')).toHaveCount(1);
  await expect(page.locator('#lEntries .ent b')).toHaveText('999');
  await page.locator('#myGrid [data-act=edit]').click();
  await page.click('nav a[data-v=set]');
  await page.click('nav a[data-v=stampa]');
  await page.waitForTimeout(300);
  expect(await pwned(page)).toBe(0);
  expect(await page.evaluate(() => [PRESETS.has('prefs'), PRESETS.has('non-preset'), S.sets[0].booster.c])).toEqual([false, false, 10]);
});

test('sicurezza: link condiviso con quantità enormi, indirizzi non web e zip bomb', async ({page}) => {
  await go(page, 'collezione');
  const code = await page.evaluate(async e => zipText(JSON.stringify({v: 1, n: 'Lista' + e, e: [
    [1, 'Grande', 1e9, ['https://cards.scryfall.io/png/x.png'], ''], [1, 'Solo js', 1, ['javascript:alert(1)'], ''], 'spazzatura', [0, 'a001', 2]]})), evil(1));
  await page.evaluate(c => { location.hash = 'share=' + c; }, code);
  await page.click('.mdl [data-i]');
  await expect(page.locator('#lEntries .ent')).toHaveCount(2);
  await expect(page.locator('#lEntries .ent', {hasText: 'Grande'}).locator('b')).toHaveText('999');
  expect(await pwned(page)).toBe(0);
  const bomb = await page.evaluate(() => zipText(JSON.stringify({v: 1, n: 'x', e: [], pad: '0'.repeat(3e6)})));
  expect(bomb.length).toBeLessThan(20000);
  await page.evaluate(c => { location.hash = 'share=' + c; }, bomb);
  await expect(page.locator('.toast', {hasText: 'Link di condivisione non valido'})).toBeVisible();
});

test('editor: aprire una carta di Scryfall chiede conferma se ci sono modifiche', async ({page}) => {
  await go(page, 'editor');
  await setField(page, '[data-k=name]', 'Bozza non salvata');
  await page.click('nav a[data-v=scryfall]');
  await page.fill('#sfQ', 'bolt'); await page.press('#sfQ', 'Enter');
  await page.locator('#sfGrid .tile').first().click();
  await page.click('.mdl [data-e]');
  await expect(page.locator('.mdl h3', {hasText: 'Scartare le modifiche'})).toBeVisible();
  await page.click('.mdl [data-c]');
  await page.keyboard.press('Escape');
  await page.click('nav a[data-v=editor]');
  await expect(page.locator('[data-k=name]')).toHaveValue('Bozza non salvata');
});

test('sincronizzazione: il file si riscrive solo quando cambia qualcosa', async ({browser}) => {
  const fake = text => `(() => { window.__file = ${JSON.stringify(text)}; window.__mod = 1; window.__writes = 0;
    return {name: 'sync.json', getFile: async () => new File([window.__file], 'sync.json', {lastModified: window.__mod}),
      createWritable: async () => ({write: async t => { window.__file = t; window.__mod++; window.__writes++; }, close: async () => {}}), queryPermission: async () => 'granted'}; })()`;
  const dev = async () => { const ctx = await browser.newContext({serviceWorkers: 'block'}); const p = await ctx.newPage(); await mockNetwork(p); await p.goto('/index.html#editor'); await p.waitForSelector('html[data-ready="1"]'); return {ctx, p}; };
  const writes = d => d.p.evaluate(() => window.__writes);
  const A = await dev(), B = await dev();
  await setField(A.p, '[data-k=name]', 'Carta condivisa'); await A.p.click('#eSave');
  await expect(A.p.locator('#edState')).toHaveText(/Salvata/);
  await A.p.evaluate(src => window.ManaForge.syncWith(eval(src)), fake(''));
  expect(await writes(A)).toBe(1);
  // nessuna modifica: né la via veloce né il confronto completo riscrivono il file
  await A.p.evaluate(() => syncNow()); await A.p.evaluate(async () => { SYNC.dirty = true; await syncNow(); });
  expect(await writes(A)).toBe(1);
  // B riceve la carta e riscrive una volta; A riceve e non deve riscrivere a sua volta
  const file = await A.p.evaluate(() => window.__file);
  await B.p.evaluate(src => window.ManaForge.syncWith(eval(src)), fake(file));
  expect(await writes(B)).toBe(1);
  const fileB = await B.p.evaluate(() => window.__file);
  await A.p.evaluate(async f => { window.__file = f; window.__mod++; await syncNow(); }, fileB);
  expect(await writes(A)).toBe(1);
  // le due liste predefinite «Da stampare» hanno lo stesso id: ne resta una sola
  expect(await A.p.evaluate(() => S.lists.length)).toBe(1);
  await B.p.evaluate(async () => { SYNC.dirty = true; await syncNow(); });
  expect(await writes(B)).toBe(1);
  await A.ctx.close(); await B.ctx.close();
});

test('set: eliminare una carta la toglie anche dal set', async ({page}) => {
  await go(page, 'editor');
  await page.click('#eSave'); await expect(page.locator('#edState')).toHaveText(/Salvata/);
  await page.click('nav a[data-v=set]');
  await page.click('#stNew'); await page.fill('.mdl input', 'Prova'); await page.click('.mdl .btn.pri');
  await page.click('#stAll'); await page.click('#stAdd');
  await expect(page.locator('#stBody .tile')).toHaveCount(1);
  await page.click('nav a[data-v=collezione]');
  await page.locator('#myGrid [data-act=del]').click(); await page.click('.mdl [data-o]');
  await page.click('nav a[data-v=set]');
  await expect(page.locator('#stSel option').first()).toHaveText('Prova (0)');
  expect(await page.evaluate(() => S.sets[0].cards.length)).toBe(0);
});

test('inglese: i nomi scelti dall\'utente non vengono tradotti', async ({page}) => {
  await page.addInitScript(() => localStorage.setItem('mfs-lang', 'en'));
  await go(page, 'editor');
  await setField(page, '[data-k=name]', 'Dati');
  await page.click('#eSave'); await expect(page.locator('#edState')).toHaveText('Saved in the collection');
  await page.click('nav a[data-v=collezione]');
  await expect(page.locator('#myGrid .tile span').first()).toHaveText('Dati');
});
