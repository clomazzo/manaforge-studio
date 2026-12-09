import {test, expect} from '@playwright/test';
import {mockNetwork, trackErrors} from './mock.mjs';
import {fileURLToPath} from 'node:url';
const FX = n => fileURLToPath(new URL(`./fixtures/${n}`, import.meta.url));

test.beforeEach(async ({page}) => { await mockNetwork(page); });

async function go(page, hash) { await page.goto('/index.html#' + hash); await page.waitForSelector('html[data-ready="1"]'); }
async function openDetails(page) { await page.evaluate(() => document.querySelectorAll('#edForm details').forEach(d => d.open = true)); }
async function setField(page, sel, value) { await page.evaluate(([s, v]) => { const el = document.querySelector(s); el.value = v; el.dispatchEvent(new Event('input', {bubbles: true})); }, [sel, value]); }
const canvasInk = page => page.evaluate(() => { const c = document.getElementById('cv'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 400) if (d[i] + d[i + 1] + d[i + 2] > 60) n++; return n; });

test('editor: ogni impaginazione e stile si disegna senza errori', async ({page}) => {
  const errs = trackErrors(page);
  await go(page, 'editor');
  const layouts = await page.$$eval('[data-k=layout] option', o => o.map(x => x.value));
  expect(layouts.length).toBeGreaterThanOrEqual(7);
  for (const st of ['modern', 'classic', 'minimal']) for (const l of layouts) {
    await setField(page, '[data-k=style]', st); await setField(page, '[data-k=layout]', l);
    await page.waitForTimeout(60);
    expect(await canvasInk(page), `${l}/${st}`).toBeGreaterThan(50);
  }
  expect(errs).toEqual([]);
});

test('editor: salva la carta, esporta il PNG e la mette in lista', async ({page}) => {
  const errs = trackErrors(page);
  await go(page, 'editor');
  await page.setInputFiles('#artFile', FX('art.jpg'));
  await page.click('#eSave');
  await expect(page.locator('#edState')).toHaveText(/Salvata/);
  const dl = page.waitForEvent('download'); await page.click('#ePng'); expect((await dl).suggestedFilename()).toMatch(/\.png$/);
  await page.click('#eAdd');
  await page.click('nav a[data-v=collezione]');
  await expect(page.locator('#lEntries .ent')).toHaveCount(1);
  await expect(page.locator('#myGrid .tile')).toHaveCount(1);
  expect(errs).toEqual([]);
});

test('scryfall: ricerca, pedine, popup delle stampe e aggiunta', async ({page}) => {
  const errs = trackErrors(page);
  await go(page, 'scryfall');
  await page.fill('#sfQ', 'bolt'); await page.click('#sfForm button.pri');
  await expect(page.locator('#sfGrid .tile')).toHaveCount(4);
  await page.locator('#sfGrid .tile').first().hover(); await page.click('#sfGrid [data-add="0"]');
  await page.selectOption('#sfKind', 'tokens'); await page.fill('#sfQ', ''); await page.click('#sfForm button.pri');
  await expect(page.locator('#sfGrid .tile')).toHaveCount(1);
  await page.selectOption('#sfKind', 'cards'); await page.fill('#sfQ', 'bolt'); await page.click('#sfForm button.pri');
  await page.locator('#sfGrid .tile').first().click();
  await page.click('.mdl [data-p]');
  await expect(page.locator('.mdl.xwide .pcard')).toHaveCount(2);
  await page.locator('.mdl.xwide .pcard').nth(1).locator('button.pimg').click();
  await expect(page.locator('.mdl')).toHaveCount(1);
  expect(errs).toEqual([]);
});

test('scryfall: import di una decklist', async ({page}) => {
  await go(page, 'scryfall');
  await page.click('#deckBtn');
  await page.fill('.mdl textarea', '4 Lightning Bolt\n1 Jace, Test Mage (TST) 002\n2 Nonexistent Card\nSideboard\n1 Delver of Secrets');
  await page.click('.mdl button.pri');
  await expect(page.locator('.mdl [data-r]')).toContainText('Aggiunte 6 carte');
  await expect(page.locator('.mdl [data-r]')).toContainText('Nonexistent Card');
});

test('stampa: fogli, PDF e pagina di stampa', async ({page}) => {
  const errs = trackErrors(page);
  await go(page, 'scryfall');
  await page.click('#deckBtn'); await page.fill('.mdl textarea', '9 Lightning Bolt\n1 Delver of Secrets'); await page.click('.mdl button.pri');
  await expect(page.locator('.mdl [data-r]')).toContainText('Aggiunte 10');
  await page.click('.mdl .x');
  await page.click('nav a[data-v=stampa]');
  await expect(page.locator('#prSum')).toContainText('11 carte');
  const dl = page.waitForEvent('download'); await page.click('#prPdf'); expect((await dl).suggestedFilename()).toMatch(/\.pdf$/);
  await page.evaluate(() => { window.print = () => { window.__printed = 1; }; });
  await page.click('#prGo');
  await expect.poll(() => page.evaluate(() => window.__printed)).toBe(1);
  expect(await page.locator('#printRoot .sheet').count()).toBe(2);
  expect(errs).toEqual([]);
});

test('community: repository, ricerca, editor e pacchetto', async ({page}) => {
  const errs = trackErrors(page);
  await go(page, 'editor'); await page.click('#eSave');
  await page.click('nav a[data-v=community]');
  await page.fill('#rpUrl', 'https://repo.example/community/repo.json'); await page.click('#rpForm button');
  await expect(page.locator('#cmGrid .tile')).toHaveCount(2);
  await page.fill('#cmQ', 'dragon'); await expect(page.locator('#cmGrid .tile')).toHaveCount(1);
  await page.fill('#cmQ', ''); await expect(page.locator('#cmGrid .tile')).toHaveCount(2);
  await page.locator('#cmGrid .tile').first().click(); await page.click('.mdl [data-e]');
  await expect(page.locator('[data-k=layout]')).toHaveValue('none');
  await expect(page.locator('[data-k=cost]')).toHaveValue('{R}{R/W}{W}');
  await page.click('nav a[data-v=community]');
  await page.fill('#exBase', 'https://example.github.io/x/community');
  const dl = page.waitForEvent('download'); await page.click('#exGo'); expect((await dl).suggestedFilename()).toMatch(/\.zip$/);
  expect(errs).toEqual([]);
});

test('preset: livelli condizionati e posizioni', async ({page}) => {
  const errs = trackErrors(page);
  await go(page, 'editor'); await openDetails(page);
  await page.click('#psNew');
  await page.setInputFiles('#psAdd', [FX('frame-red.png'), FX('frame-blue.png'), FX('crown_legend.png')]);
  await expect(page.locator('.lay')).toHaveCount(3);
  expect(await page.$$eval('[data-lwhen]', s => s.map(x => x.value))).toEqual(['frame:R', 'frame:U', 'legendary']);
  await page.check('#posEdit');
  const box = await page.locator('#cv').boundingBox(), k = box.width / 750;
  await page.mouse.move(box.x + 300 * k, box.y + 85 * k); await page.mouse.down(); await page.mouse.move(box.x + 300 * k, box.y + 120 * k, {steps: 4}); await page.mouse.up();
  expect(Number(await page.inputValue('[data-pos="title.y"]'))).toBeGreaterThan(70);
  expect(errs).toEqual([]);
});

test('collezione: proxy da immagine', async ({page}) => {
  await go(page, 'collezione');
  await page.fill('#impUrl', 'https://cors.example/card.png');
  await expect(page.locator('#impPrev img')).toHaveCount(1);
  await page.fill('#impName', 'Carta importata'); await page.click('#impForm button.pri');
  await expect(page.locator('#lEntries .ent')).toContainText('Carta importata');
});

test('editor: annulla e ripristina', async ({page}) => {
  await go(page, 'editor');
  await setField(page, '[data-k=name]', 'Primo nome'); await page.waitForTimeout(500);
  await setField(page, '[data-k=name]', 'Secondo nome'); await page.waitForTimeout(500);
  await page.click('#eUndo'); await expect(page.locator('[data-k=name]')).toHaveValue('Primo nome');
  await page.click('#eUndo'); await expect(page.locator('[data-k=name]')).toHaveValue('Drago della Forgia');
  await page.click('#eRedo'); await expect(page.locator('[data-k=name]')).toHaveValue('Primo nome');
  await page.locator('#cv').click({position: {x: 5, y: 5}});
  await page.keyboard.press('Control+y'); await expect(page.locator('[data-k=name]')).toHaveValue('Secondo nome');
});

test('scryfall: lingua preferita, pedine collegate e strumenti della lista', async ({page}) => {
  const errs = trackErrors(page);
  await go(page, 'scryfall');
  await page.selectOption('#sfLang', 'it');
  await page.fill('#sfQ', 'bolt'); await page.click('#sfForm button.pri');
  await expect(page.locator('#sfGrid .tile')).toHaveCount(1);
  await expect(page.locator('#sfGrid .tile span')).toContainText('Fulmine');
  await page.click('#deckBtn');
  await page.fill('.mdl textarea', '4 Lightning Bolt\n1 Goblin Maker\n1 Jace, Test Mage');
  await page.check('.mdl [data-tk]');
  await page.click('.mdl button.pri');
  await expect(page.locator('.mdl [data-r]')).toContainText('Aggiunte 6 carte e 1 pedine');
  await page.click('.mdl .x');
  await page.click('nav a[data-v=collezione]');
  await expect(page.locator('#lSum')).toContainText('Creature 1');
  await expect(page.locator('#lSum')).toContainText('Pedine 1');
  await expect(page.locator('#lEntries .ent').first()).toContainText('Fulmine');
  await page.selectOption('#lSort', 'name');
  await expect(page.locator('#lEntries .ent .nm').first()).toHaveText('Fulmine');
  const dl = page.waitForEvent('download'); await page.click('#lTxt');
  const txt = await (await dl).path().then(p => import('node:fs').then(fs => fs.readFileSync(p, 'utf8')));
  expect(txt).toContain('4 Lightning Bolt (TST) 011');
  expect(errs).toEqual([]);
});

test('stampa: fronte/retro specchiato, retro comune e bifronti', async ({page}) => {
  const errs = trackErrors(page);
  await go(page, 'scryfall');
  await page.click('#deckBtn'); await page.fill('.mdl textarea', '2 Lightning Bolt\n1 Delver of Secrets'); await page.click('.mdl button.pri');
  await expect(page.locator('.mdl [data-r]')).toContainText('Aggiunte 3'); await page.click('.mdl .x');
  await page.click('nav a[data-v=stampa]');
  await expect(page.locator('#prSum')).toContainText('4 carte');            // bifronte = 2 carte separate
  await page.check('[data-p=duplex]');
  await expect(page.locator('#prSum')).toContainText('3 carte');            // il retro va dietro
  await page.setInputFiles('#backFile', FX('art.jpg'));
  await expect(page.locator('#backPrev img')).toHaveCount(1);
  await expect(page.locator('#prPrev .sheet')).toHaveCount(2);              // fronte + retro
  const pos = await page.evaluate(() => [...document.querySelectorAll('#prPrev .sheet')].map(s => [...s.querySelectorAll('img')].map(i => parseFloat(i.style.left).toFixed(1))));
  expect(pos[1][0]).toBe(pos[0][2]);                                       // prima carta: retro specchiato in terza colonna
  const dl = page.waitForEvent('download'); await page.click('#prPdf'); expect((await dl).suggestedFilename()).toMatch(/\.pdf$/);
  await page.evaluate(() => document.querySelectorAll('#prForm details').forEach(d => d.open = true));
  const dz = page.waitForEvent('download'); await page.click('#typoGo');
  const zip = await (await dz).path();
  const {execFileSync} = await import('node:child_process');
  const names = execFileSync('python3', ['-c', 'import sys,zipfile,struct;z=zipfile.ZipFile(sys.argv[1]);print("\\n".join(n+" "+(str(struct.unpack(">II",z.read(n)[16:24])) if n.endswith(".png") else "") for n in z.namelist()))', zip]).toString();
  expect(names).toContain('(822, 1122)');
  expect(names).toContain(' - retro');
  expect(names).toContain('retro comune');
  expect(errs).toEqual([]);
});

test('editor: retro personale collegato', async ({page}) => {
  await go(page, 'editor');
  await setField(page, '[data-k=name]', 'Retro magico'); await page.click('#eSave');
  await page.click('#eNew');
  await setField(page, '[data-k=name]', 'Fronte magico'); await page.click('#eSave');
  await page.evaluate(() => document.querySelectorAll('#edForm details').forEach(d => d.open = true));
  const backId = await page.$eval('#backSel', s => [...s.options].find(o => o.text === 'Retro magico').value);
  await page.selectOption('#backSel', backId); await page.click('#eSave'); await page.click('#eAdd');
  await page.click('nav a[data-v=stampa]');
  await expect(page.locator('#prSum')).toContainText('2 carte');
  await page.check('[data-p=duplex]');
  await expect(page.locator('#prSum')).toContainText('1 carte');
  await expect(page.locator('#prPrev .sheet')).toHaveCount(2);
});

test('preset: posizioni separate per Planeswalker', async ({page}) => {
  const errs = trackErrors(page);
  await go(page, 'editor'); await openDetails(page);
  await page.click('#psNew');
  await setField(page, '[data-k=layout]', 'planeswalker');
  await expect(page.locator('#psPos [data-mkpos]')).toHaveCount(1);
  await page.click('#psPos [data-mkpos]');
  await expect(page.locator('#psPos [data-pos="text.y"]')).toHaveValue('668');
  await setField(page, '[data-pos="text.y"]', '700');
  await setField(page, '[data-k=layout]', 'normal');
  await expect(page.locator('#psPos [data-pos="text.y"]')).toHaveValue('656');
  expect(errs).toEqual([]);
});

test('sincronizzazione: due dispositivi tramite lo stesso file', async ({browser}) => {
  const fake = text => `(() => { window.__file = ${JSON.stringify(text)}; return {name: 'sync.json', getFile: async () => new Blob([window.__file]), createWritable: async () => ({write: async t => { window.__file = t; }, close: async () => {}}), queryPermission: async () => 'granted'}; })()`;
  const dev = async () => { const ctx = await browser.newContext({serviceWorkers: 'block'}); const p = await ctx.newPage(); await mockNetwork(p); await p.goto('/index.html#editor'); await p.waitForSelector('html[data-ready="1"]'); return {ctx, p}; };
  const A = await dev(), B = await dev();
  await setField(A.p, '[data-k=name]', 'Carta condivisa'); await A.p.click('#eSave');
  await expect(A.p.locator('#edState')).toHaveText(/Salvata/);
  await A.p.evaluate(src => window.ManaForge.syncWith(eval(src)), fake(''));
  let file = await A.p.evaluate(() => window.__file);
  expect(JSON.parse(file).cards.map(c => c.name)).toContain('Carta condivisa');
  await B.p.evaluate(src => window.ManaForge.syncWith(eval(src)), fake(file));
  await B.p.click('nav a[data-v=collezione]');
  await expect(B.p.locator('#myGrid .tile')).toContainText('Carta condivisa');
  await B.p.locator('#myGrid [data-act=del]').click(); await B.p.click('.mdl [data-o]');
  await expect.poll(() => B.p.evaluate(() => JSON.parse(window.__file).cards.length), {timeout: 6000}).toBe(0);
  file = await B.p.evaluate(() => window.__file);
  await A.p.evaluate(src => window.ManaForge.syncWith(eval(src)), fake(file));
  await A.p.click('nav a[data-v=collezione]');
  await expect(A.p.locator('#myGrid .tile')).toHaveCount(0);
  await A.ctx.close(); await B.ctx.close();
});

test.describe('app installabile', () => {
  test.use({serviceWorkers: 'allow'});
  test('manifest, service worker e avvio offline', async ({page, context}) => {
    const man = await (await page.request.get('/manifest.webmanifest')).json();
    expect(man.name).toBe('ManaForge Studio');
    await page.goto('/index.html'); await page.waitForSelector('html[data-ready="1"]');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); await page.waitForSelector('html[data-ready="1"]');
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await context.setOffline(true);
    await page.reload(); await page.waitForSelector('html[data-ready="1"]');
    await expect(page.locator('.logo')).toContainText('ManaForge Studio');
    await context.setOffline(false);
  });
});

test('stampa: calibrazione e retro progettato', async ({page}) => {
  const errs = trackErrors(page);
  await go(page, 'stampa');
  await page.check('[data-p=duplex]');
  await page.evaluate(() => document.querySelectorAll('#prForm details').forEach(d => d.open = true));
  await page.evaluate(() => { window.print = () => { window.__printed = (window.__printed || 0) + 1; }; });
  await page.click('#calPrint');
  expect(await page.locator('#printRoot .sheet').count()).toBe(2);
  await page.fill('#calLen', '98'); await page.fill('#calDx', '1.5'); await page.fill('#calDy', '-0.5');
  await page.click('#calApply');
  await expect(page.locator('[data-p=scale]')).toHaveValue('102');
  await expect(page.locator('[data-p=bx]')).toHaveValue('1.5');
  await expect(page.locator('[data-p=by]')).toHaveValue('0.5');
  await page.click('#backMake');
  await page.fill('.mdl [data-o=title]', 'Il mio retro');
  await page.click('.mdl [data-use]');
  await expect(page.locator('#backPrev img')).toHaveCount(1);
  await expect(page.locator('[data-p=backMode]')).toHaveValue('common');
  expect(errs).toEqual([]);
});

async function importDeck(page, text) {
  await go(page, 'scryfall'); await page.click('#deckBtn'); await page.fill('.mdl textarea', text); await page.click('.mdl button.pri');
  await expect(page.locator('.mdl [data-r]')).toContainText('Aggiunte'); await page.click('.mdl .x');
}
async function zipNames(dl) { const {execFileSync} = await import('node:child_process'); return execFileSync('python3', ['-c', 'import sys,zipfile;print("\\n".join(zipfile.ZipFile(sys.argv[1]).namelist()))', await dl.path()]).toString(); }

test('mazzo: analisi, comandante, legalità e prezzi', async ({page}) => {
  const errs = trackErrors(page);
  await importDeck(page, '4 Lightning Bolt\n1 Goblin Maker');
  await page.click('nav a[data-v=collezione]');
  await page.locator('#deckBox summary').click();
  await expect(page.locator('#deckBody .curve div')).toHaveCount(8);
  await expect(page.locator('#deckBody')).toContainText('Standard');
  await expect(page.locator('#deckBody')).toContainText('€ 7,50');
  await page.selectOption('#cmdSel', {label: 'Goblin Maker'});
  await expect(page.locator('#deckBody')).toContainText('5 carte invece di 100');
  await expect(page.locator('#deckBody')).toContainText('4× Lightning Bolt');
  await page.click('#deckRefresh');
  await expect(page.locator('.toast', {hasText: 'Aggiornate'})).toHaveCount(1);
  expect(errs).toEqual([]);
});

test('mazzo: Tabletop Simulator, Cockatrice e condivisione via link', async ({page, browser}) => {
  const errs = trackErrors(page);
  await go(page, 'editor'); await page.click('#eSave'); await page.click('#eAdd');
  await importDeck(page, '2 Lightning Bolt\n1 Delver of Secrets');
  await page.click('nav a[data-v=collezione]');
  let dl = page.waitForEvent('download'); await page.click('#lTTS');
  const tts = await zipNames(await dl);
  expect(tts).toContain('foglio-1-4-carte.jpg'); expect(tts).toContain('retro.jpg');
  dl = page.waitForEvent('download'); await page.click('#lCock');
  const cock = await zipNames(await dl);
  expect(cock).toContain('customsets/ManaForge.xml'); expect(cock).toContain('pics/CUSTOM/Drago della Forgia.jpg'); expect(cock).toMatch(/\.cod/);
  await page.click('#lShare');
  const url = await page.inputValue('.mdl input');
  expect(url).toContain('#share=');
  await expect(page.locator('.mdl .qrbox svg')).toHaveCount(1);
  await expect(page.locator('.mdl')).toContainText('1 carte personali non sono incluse');
  const ctx = await browser.newContext({serviceWorkers: 'block'}); const p2 = await ctx.newPage(); await mockNetwork(p2);
  await p2.goto(url.replace(/^https?:\/\/[^/]+/, 'http://127.0.0.1:4173')); await p2.waitForSelector('html[data-ready="1"]');
  await p2.click('.mdl [data-i]');
  await expect(p2.locator('#lEntries .ent')).toHaveCount(2);
  await expect(p2.locator('#lSum')).toContainText('3 carte');
  await ctx.close();
  expect(errs).toEqual([]);
});

test('editor: versioni salvate, pizzico per lo zoom', async ({page}) => {
  const errs = trackErrors(page);
  await go(page, 'editor');
  await page.setInputFiles('#artFile', FX('art.jpg'));
  await setField(page, '[data-k=name]', 'Versione uno'); await page.click('#eSave');
  await setField(page, '[data-k=name]', 'Versione due'); await page.click('#eSave');
  const z0 = Number(await page.inputValue('[data-k=artZoom]'));
  await page.evaluate(() => { const cv = document.getElementById('cv'), r = cv.getBoundingClientRect(), ev = (t, id, x, y) => cv.dispatchEvent(new PointerEvent(t, {pointerId: id, clientX: r.left + x, clientY: r.top + y, bubbles: true}));
    ev('pointerdown', 1, 150, 150); ev('pointerdown', 2, 200, 200); ev('pointermove', 2, 260, 260); ev('pointerup', 2, 260, 260); ev('pointerup', 1, 150, 150); });
  expect(Number(await page.inputValue('[data-k=artZoom]'))).toBeGreaterThan(z0 * 1.5);
  await page.click('nav a[data-v=collezione]');
  await page.click('#myGrid [data-act=ver]');
  await page.click('.mdl [data-v="0"]');
  await page.waitForTimeout(200); if (await page.locator('.mdl [data-o]').count()) await page.click('.mdl [data-o]');
  await expect(page.locator('[data-k=name]')).toHaveValue('Versione uno');
  expect(errs).toEqual([]);
});

test('collezione: foto storta raddrizzata e ritagliata', async ({page}) => {
  await go(page, 'collezione');
  await page.setInputFiles('#impFile', FX('photo.jpg'));
  await expect(page.locator('#impPrev p')).toContainText('raddrizzata');
  const ratio = await page.$eval('#impPrev img', i => i.naturalWidth / i.naturalHeight);
  expect(Math.abs(ratio - 63 / 88)).toBeLessThan(0.01);
});

test('set: carte, numerazione e buste casuali', async ({page}) => {
  const errs = trackErrors(page);
  await go(page, 'editor');
  const mk = async (name, rar, first) => {
    await setField(page, '[data-k=name]', name); await setField(page, '[data-k=rarity]', rar);
    await page.click(first ? '#eSave' : '#eCopy'); await expect(page.locator('#edState')).toHaveText(/Salvata/);
  };
  await mk('Comune A', 'common', true); await mk('Comune B', 'common'); await mk('Comune C', 'common');
  await mk('Non comune A', 'uncommon'); await mk('Rara A', 'rare'); await mk('Mitica A', 'mythic');
  await page.click('nav a[data-v=set]');
  await page.click('#stNew'); await page.fill('.mdl input', 'Prova'); await page.click('.mdl .btn.pri');
  await page.click('#stAll');
  await page.click('#stAdd');
  await expect(page.locator('#stBody .tile')).toHaveCount(6);
  await page.click('#stNum'); await page.click('.mdl [data-o]');
  await expect(page.locator('.toast', {hasText: 'Carte numerate'})).toBeVisible({timeout: 20000});
  const cols = await page.evaluate(() => S.cards.map(c => c.data.collector).sort());
  expect(cols).toEqual(['001/006', '002/006', '003/006', '004/006', '005/006', '006/006']);
  await setField(page, '[data-bf=c]', '2'); await setField(page, '[data-bf=u]', '1'); await setField(page, '[data-bf=r]', '1');
  await page.fill('#stN', '3'); await page.click('#stOpen');
  await expect(page.locator('.mdl .tile')).toHaveCount(12);
  await page.click('.mdl [data-keep]');
  const l = await page.evaluate(() => { const l = S.lists.find(x => x.name.startsWith('Buste Prova')); return l.entries.map(e => S.cards.find(c => c.id === e.cardId).data.rarity); });
  expect(l.length).toBe(12);
  for (let b = 0; b < 3; b++) { const p = l.slice(b * 4, b * 4 + 4); expect(['rare', 'mythic']).toContain(p[0]); expect(p[1]).toBe('uncommon'); expect(p.slice(2)).toEqual(['common', 'common']); }
  expect(errs).toEqual([]);
});

test('interfaccia in inglese e ritorno all\'italiano', async ({page}) => {
  const errs = trackErrors(page);
  const IT = /\b(della|delle|carte|carta|nessun\w*|aggiungi|scegli|stampa|salva|elimina|lista|mazzo)\b|[àèìòù]/i;
  await page.addInitScript(() => { if (!sessionStorage.getItem('done')) { localStorage.setItem('mfs-lang', 'en'); sessionStorage.setItem('done', '1'); } });
  await go(page, 'editor');
  await expect(page.locator('nav a[data-v=stampa]')).toHaveText('Print proxies');
  await expect(page.locator('[data-k=name]')).toHaveValue('Forge Dragon');
  await expect(page.locator('#eSave')).toHaveText('Save');
  await page.click('#eSave'); await expect(page.locator('#edState')).toHaveText('Saved in the collection');
  await page.click('nav a[data-v=scryfall]'); await page.click('#deckBtn');
  const mt = await page.locator('.mdl').innerText(); expect(mt).toContain('Import a card list'); expect(mt).not.toMatch(IT);
  await page.keyboard.press('Escape');
  await page.click('nav a[data-v=set]'); await page.click('#stNew');
  await expect(page.locator('.mdl h3')).toHaveText('Set name'); await expect(page.locator('.mdl input')).toHaveValue('My set');
  await page.click('.mdl .btn.pri'); await page.click('#stAll'); await page.click('#stAdd');
  await expect(page.locator('.toast').last()).toHaveText('1 cards added to the set');
  const body = await page.locator('main, body').first().innerText(); expect(body).not.toMatch(IT);
  await page.click('#langBtn'); await page.waitForSelector('html[data-ready="1"]');
  await expect(page.locator('nav a[data-v=stampa]')).toHaveText('Stampa proxy');
  expect(errs).toEqual([]);
});

test('scryfall: sostituisci solo l\'illustrazione', async ({page}) => {
  const errs = trackErrors(page);
  await go(page, 'scryfall');
  await page.fill('#sfQ', 'bolt'); await page.click('#sfForm button.pri');
  await page.locator('#sfGrid .tile').first().click();
  await page.click('.mdl [data-sw]');
  await expect(page.locator('.mdl [data-st]')).toContainText('Area trovata automaticamente', {timeout: 15000});
  const r = await page.$$eval('.mdl [data-r]', l => l.map(i => +i.value));
  // nella carta di prova l'illustrazione occupa x 60, y 120, 626×441 (più 2 px di margine per lato)
  for (const [v, want] of r.map((v, i) => [v, [58, 118, 630, 445][i]])) expect(Math.abs(v - want)).toBeLessThanOrEqual(6);
  await expect(page.locator('.mdl [data-add]')).toBeDisabled();
  await page.setInputFiles('.mdl [data-file]', FX('photo.jpg'));
  await expect(page.locator('.mdl [data-add]')).toBeEnabled();
  // il nuovo contenuto sta dentro l'area, la cornice resta quella originale
  const px = await page.$eval('.mdl [data-cv]', cv => { const x = cv.getContext('2d'); return [x.getImageData(370, 340, 1, 1).data.slice(0, 3), x.getImageData(20, 900, 1, 1).data.slice(0, 3)].map(a => [...a]); });
  await page.click('.mdl [data-add]');
  const e = await page.evaluate(() => { const l = curList(); const e = l.entries.at(-1); return {kind: e.kind, name: e.name, png: e.faces[0].png.slice(0, 23)}; });
  expect(e).toEqual({kind: 'img', name: 'Lightning Bolt (illustrazione sostituita)', png: 'data:image/jpeg;base64,'});
  expect(px[1]).not.toEqual(px[0]);
  // cornici trasparenti (devoid, Eldrazi incolori): si ricostruisce la carta nell'editor con la nuova illustrazione
  await page.click('.mdl [data-ed]');
  await expect(page.locator('#v-editor')).toBeVisible();
  await expect(page.locator('[data-k=name]')).toHaveValue('Lightning Bolt');
  expect(await page.evaluate(() => C.art.slice(0, 11))).toBe('data:image/');
  expect(await page.evaluate(() => [isVeilFrame({keywords: ['Devoid'], colors: ['B']}), isVeilFrame({colors: [], type_line: 'Legendary Creature — Eldrazi', set: 'bfz'}), isVeilFrame({colors: ['R'], type_line: 'Instant', set: 'bfz'})])).toEqual([true, true, false]);
  expect(errs).toEqual([]);
});
