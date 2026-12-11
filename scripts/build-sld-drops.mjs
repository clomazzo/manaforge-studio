// Genera data/sld-drops.json: i drop Secret Lair (e i Superdrop) con gli id Scryfall delle loro carte.
// Scryfall mette tutte le Secret Lair nel set SLD senza il nome del drop; MTGJSON invece lo riporta.
// Uso: node scripts/build-sld-drops.mjs [percorso di SLD.json già scaricato]
import {readFileSync, writeFileSync} from 'node:fs';

const SRC = 'https://mtgjson.com/api/v5/SLD.json';
const root = new URL('..', import.meta.url);
const arg = process.argv[2];
const json = arg ? JSON.parse(readFileSync(arg, 'utf8')) : await (await fetch(SRC, {headers: {'User-Agent': 'ManaForgeStudio-build'}})).json();
const set = json.data;
const extra = JSON.parse(readFileSync(new URL('data/superdrops-extra.json', root), 'utf8'));

const products = new Map((set.sealedProduct || []).map(p => [p.uuid, p]));
const fromProduct = p => p && p.name.startsWith('Secret Lair Drop ') ? p.name.slice('Secret Lair Drop '.length) : null;
const key = s => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
const drops = new Map();
const drop = (name, official) => { const k = key(name); if (!drops.has(k)) drops.set(k, {n: name, k, d: '', cd: '', ids: new Set()}); const d = drops.get(k); if (official) d.n = name; return d; };

for (const c of set.cards) {
  const id = c.identifiers?.scryfallId; if (!id) continue;
  const prods = Object.values(c.sourceProducts || {}).flat().map(u => products.get(u)).filter(Boolean);
  const dates = prods.map(p => p.releaseDate).filter(Boolean).sort();
  // nome del drop: quello di MTGJSON; altrimenti il prodotto con il nome più corto (di solito la versione non foil)
  let names = c.subsets?.length ? c.subsets : [], official = names.length > 0;
  if (!names.length) { const n = prods.map(fromProduct).filter(Boolean).sort((a, b) => a.length - b.length)[0]; if (n) names = [n]; }
  for (const n of names) { const d = drop(n, official); d.ids.add(id); if (dates[0] && (!d.cd || dates[0] < d.cd)) d.cd = dates[0]; }
}
// data del drop: quella del suo prodotto («Secret Lair Drop <nome>[ Foil…]»); se manca, la più vecchia tra le sue carte
for (const p of set.sealedProduct || []) { const n = fromProduct(p); if (!n || !p.releaseDate) continue; const pk = key(n);
  for (const d of drops.values()) if ((pk === d.k || pk.startsWith(d.k)) && (!d.d || p.releaseDate < d.d)) d.d = p.releaseDate; }
for (const d of drops.values()) if (!d.d) d.d = d.cd;

// Superdrop: drop usciti lo stesso giorno; il nome viene dai bundle («Secret Lair Bundle X Superdrop …») o da superdrops-extra.json
const superName = new Map();
for (const p of set.sealedProduct || []) { const m = /^Secret Lair Bundle (.+?) Superdrop\b/.exec(p.name); if (m && p.releaseDate && !superName.has(p.releaseDate)) superName.set(p.releaseDate, m[1]); }
for (const [k, v] of Object.entries(extra)) if (/^\d{4}-\d{2}-\d{2}$/.test(k)) superName.set(k, v);

const out = [...drops.values()].map(d => ({n: d.n, d: d.d, ...(superName.has(d.d) ? {s: superName.get(d.d)} : {}), ids: [...d.ids]}))
  .sort((a, b) => b.d.localeCompare(a.d) || a.n.localeCompare(b.n));
const file = {v: 1, source: 'MTGJSON', drops: out};
writeFileSync(new URL('data/sld-drops.json', root), JSON.stringify(file) + '\n');
console.log(`${out.length} drop, ${out.reduce((a, d) => a + d.ids.length, 0)} carte, ${new Set(out.map(d => d.s).filter(Boolean)).size} superdrop`);
