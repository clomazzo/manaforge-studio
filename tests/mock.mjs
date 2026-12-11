// Rete finta: Scryfall, immagini e font non vengono mai contattati davvero durante i test.
import {readFileSync} from 'node:fs';
const fx = n => readFileSync(new URL(`./fixtures/${n}`, import.meta.url));
const H = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*'};
const img = id => ({png: `https://cards.scryfall.io/png/${id}.png`, normal: `https://cards.scryfall.io/normal/${id}.png`, large: `https://cards.scryfall.io/large/${id}.png`, art_crop: `https://cards.scryfall.io/art/${id}.jpg`});
const base = (id, name, extra = {}) => ({object: 'card', id, oracle_id: 'o-' + id, name, lang: 'en', set: 'tst', set_name: 'Test Set', collector_number: id.slice(-3), rarity: 'rare', artist: 'Jane Doe', released_at: '2020-01-01', layout: 'normal', border_color: 'black', colors: ['R'], color_identity: ['R'], cmc: 1, legalities: {commander: 'legal', standard: 'not_legal', pioneer: 'legal', modern: 'legal', legacy: 'legal', vintage: 'legal', pauper: 'legal'}, prices: {eur: '1.50', usd: '2.00'}, image_uris: img(id), scryfall_uri: 'https://scryfall.com/card/tst/' + id, prints_search_uri: `https://api.scryfall.com/cards/search?order=released&q=oracleid%3Ao-${id}&unique=prints`, mana_cost: '{R}', type_line: 'Instant', oracle_text: `${name} deals 3 damage to any target.`, ...extra});
export const TOKEN = base('t001', 'Goblin', {layout: 'token', set: 'ttst', type_line: 'Token Creature — Goblin', oracle_text: '', power: '1', toughness: '1', mana_cost: ''});
export const BOLT = base('a001', 'Lightning Bolt');
export const BOLT_IT = base('a011', 'Lightning Bolt', {lang: 'it', printed_name: 'Fulmine', collector_number: '011', released_at: '2021-01-01'});
export const KRENKO = base('a004', 'Goblin Maker', {type_line: 'Legendary Creature — Goblin', cmc: 3, mana_cost: '{2}{R}', power: '2', toughness: '2', oracle_text: '{T}: Create a 1/1 red Goblin creature token.', all_parts: [{object: 'related_card', id: 'a004', component: 'combo_piece', name: 'Goblin Maker', uri: 'https://api.scryfall.com/cards/a004'}, {object: 'related_card', id: 't001', component: 'token', name: 'Goblin', uri: 'https://api.scryfall.com/cards/t001'}]});
export const JACE = base('a002', 'Jace, Test Mage', {mana_cost: '{2}{U}{U}', cmc: 4, colors: ['U'], color_identity: ['U'], type_line: 'Legendary Planeswalker — Jace', oracle_text: '+1: Draw a card.\n−3: Return target creature to its owner\'s hand.\n−8: You win.', loyalty: '4'});
export const DFC = (() => { const c = base('a003', 'Delver of Secrets // Insectile Aberration', {layout: 'transform', colors: ['U'], color_identity: ['U'], type_line: 'Creature — Human Wizard // Creature — Human Insect'}); delete c.image_uris; delete c.mana_cost; delete c.oracle_text;
  c.card_faces = [{name: 'Delver of Secrets', mana_cost: '{U}', type_line: 'Creature — Human Wizard', oracle_text: 'At the beginning of your upkeep, look at the top card.', power: '1', toughness: '1', colors: ['U'], image_uris: img('f1')}, {name: 'Insectile Aberration', mana_cost: '', type_line: 'Creature — Human Insect', oracle_text: 'Flying', power: '3', toughness: '2', image_uris: img('f2')}]; return c; })();
export const ALL = [BOLT, JACE, DFC, KRENKO];
const setIcon = c => `https://svgs.scryfall.io/sets/${c}.svg`;
export const SETS = [
  {object: 'set', code: 'tst', name: 'Test Set', set_type: 'expansion', released_at: '2020-01-01', card_count: 4, digital: false, icon_svg_uri: setIcon('tst')},
  {object: 'set', code: 'sld', name: 'Secret Lair Drop', set_type: 'box', released_at: '2019-12-02', card_count: 1500, digital: false, icon_svg_uri: setIcon('sld')},
  {object: 'set', code: 'cmm', name: 'Commander Masters', set_type: 'masters', released_at: '2023-08-04', card_count: 400, digital: false, icon_svg_uri: setIcon('cmm')},
  {object: 'set', code: 'ydig', name: 'Alchemy Digitale', set_type: 'alchemy', released_at: '2024-01-01', card_count: 30, digital: true, icon_svg_uri: setIcon('ydig')},
  {object: 'set', code: 'emp', name: 'Set vuoto', set_type: 'promo', released_at: '2024-02-01', card_count: 0, digital: false}];
export const REPO = {repo_name: 'Test Customs', data: [
  {name: 'Maneki-Neko', type: 'custom', id: '1', image_uris: {large: 'img/1.png'}, mana_cost: '{R}{RW}{W}', cmc: 3, type_line: 'Creature — Cat Spirit', oracle_text: 'Haste', power: '1', toughness: '1', colors: ['R', 'W']},
  {name: 'Sinkou // Flaming Smite', type: 'custom', id: '2', image_uris: {large: 'https://repo.example/community/img/2.png'}, card_faces: [{name: 'Sinkou', mana_cost: '{2}{R}', type_line: 'Creature — Dragon', oracle_text: 'Flying', power: '3', toughness: '3'}, {name: 'Flaming Smite', mana_cost: '{R}', type_line: 'Instant — Adventure', oracle_text: 'Deal 2.'}]},
  {name: 'No image', id: '3'}]};
const json = (route, body, status = 200) => route.fulfill({status, headers: H, contentType: 'application/json', body: JSON.stringify(body)});
export async function mockNetwork(page, log = []) {
  await page.route(u => u.protocol === 'https:', async route => {
    const req = route.request(), u = new URL(req.url()); log.push(req.url());
    if (req.method() === 'OPTIONS') return route.fulfill({status: 204, headers: H});
    if (u.host === 'api.scryfall.com') {
      const q = u.searchParams.get('q') || '';
      if (u.pathname === '/cards/search') {
        if (/oracleid:o-a001/.test(q) && /lang:it/.test(q)) return json(route, {object: 'list', total_cards: 1, has_more: false, data: [BOLT_IT]});
        if (/oracleid/.test(q) && /lang:/.test(q)) return json(route, {object: 'error', details: 'No cards found'}, 404);
        if (/oracleid:o-a001/.test(q)) return json(route, {object: 'list', total_cards: 2, has_more: false, data: [BOLT, BOLT_IT]});
        if (/t:token/.test(q)) return json(route, {object: 'list', total_cards: 1, has_more: false, data: [TOKEN]});
        if (/lang:it/.test(q)) return json(route, {object: 'list', total_cards: 1, has_more: false, data: [BOLT_IT]});
        if (/zzz/.test(q)) return json(route, {object: 'error', details: 'No cards found'}, 404);
        return json(route, {object: 'list', total_cards: ALL.length, has_more: false, data: ALL});
      }
      if (u.pathname === '/cards/autocomplete') return json(route, {data: ['Lightning Bolt']});
      if (u.pathname === '/cards/collection') {
        const ids = JSON.parse(req.postData()).identifiers, data = [], nf = [];
        for (const i of ids) { const m = [...ALL, TOKEN, BOLT_IT].find(c => (i.id && c.id === i.id) || c.name.split(' // ')[0].toLowerCase() === String(i.name || '').toLowerCase() || (i.set === 'tst' && i.collector_number === c.collector_number)); m ? data.push(m) : nf.push(i); }
        return json(route, {object: 'list', data, not_found: nf});
      }
      if (u.pathname === '/cards/collection' && false) {}
      if (u.pathname === '/sets') return json(route, {object: 'list', data: SETS});
      const one = [...ALL, TOKEN, BOLT_IT].find(c => u.pathname === '/cards/' + c.id);
      if (one) return json(route, one);
      return json(route, {object: 'error', details: 'not found'}, 404);
    }
    if (u.host === 'cards.scryfall.io' || u.host === 'repo.example') {
      if (u.pathname.endsWith('repo.json')) return json(route, REPO);
      return route.fulfill({status: 200, headers: H, contentType: /\.jpg$/.test(u.pathname) ? 'image/jpeg' : 'image/png', body: fx(/\.jpg$/.test(u.pathname) ? 'art.jpg' : 'card.png')});
    }
    if (u.host === 'svgs.scryfall.io') return route.fulfill({status: 200, headers: H, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><circle cx="300" cy="300" r="300" fill="#c96"/></svg>'});
    if (u.host === 'cors.example') return route.fulfill({status: 200, headers: H, contentType: 'image/png', body: fx('card.png')});
    return route.abort();
  });
}
export function trackErrors(page) { const errs = []; page.on('pageerror', e => errs.push(String(e))); return errs; }
