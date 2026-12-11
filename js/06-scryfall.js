'use strict';
/* ---------------- Scryfall ---------------- */
const SF='https://api.scryfall.com';
const LANGS=[['','Lingua: qualsiasi'],['it','Italiano'],['en','Inglese'],['fr','Francese'],['de','Tedesco'],['es','Spagnolo'],['pt','Portoghese'],['ja','Giapponese']].map(([k,v])=>[k,T(v)]),LANGN=Object.fromEntries(LANGS.map(([k,v])=>[k,LANG==='en'?v:v.toLowerCase()]));
async function savePrefs(){await store.put('kv',{id:'prefs',v:S.prefs}).catch(()=>{});}
async function localPrint(c,L){if(!L||c.lang===L||!c.oracle_id)return c;try{const r=await sfGet(`/cards/search?q=${encodeURIComponent(`oracleid:${c.oracle_id} lang:${L}`)}&unique=prints&order=released&dir=desc&include_multilingual=true`);return r.data?.[0]||c;}catch(e){return c;}}let sfChain=Promise.resolve();
function sfGet(url,opt={}){const run=async()=>{const r=await fetch(url.startsWith('http')?url:SF+url,{...opt,headers:{Accept:'application/json',...(opt.headers||{})}});const j=await r.json().catch(()=>null);
  if(!r.ok){const e=new Error(j?.details||('HTTP '+r.status));e.status=r.status;throw e;}return j;};
  const p=sfChain.then(run);sfChain=p.catch(()=>{}).then(()=>sleep(110));return p;}
const isFile=location.protocol==='file:';
const sfErr=e=>e.status===404?'Nessuna carta trovata.':e instanceof TypeError?(isFile?'Scryfall blocca le richieste da una pagina aperta come file: avvia ManaForge Studio con avvia-forgia (vedi riquadro sopra).':'Scryfall non raggiungibile: controlla la connessione.'):e.message;
function sfFaces(c){if(c.image_uris)return [{name:c.printed_name||c.name,png:c.image_uris.png,normal:c.image_uris.normal,art:c.image_uris.art_crop}];
  return (c.card_faces||[]).filter(f=>f.image_uris).map(f=>({name:f.printed_name||f.name,png:f.image_uris.png,normal:f.image_uris.normal,art:f.image_uris.art_crop}));}
const sfEntry=c=>({kind:'sf',sfId:c.id,name:c.printed_name||c.name,set:c.set,num:c.collector_number,lang:c.lang,tl:c.type_line||c.card_faces?.[0]?.type_line||'',cmc:c.cmc??0,ci:c.color_identity||c.colors||[],en:c.name,leg:c.legalities||null,eur:c.prices?.eur??null,usd:c.prices?.usd??null,ot:c.oracle_text||(c.card_faces||[]).map(f=>f.oracle_text||'').join('\n'),
  tokens:(c.all_parts||[]).filter(p=>p.component==='token'&&p.id!==c.id).map(p=>({id:p.id,name:p.name,uri:p.uri})),faces:sfFaces(c).map(({name,png,normal})=>({name,png,normal}))});
function sfTiles(list,start){return list.map((c,i)=>{const f=sfFaces(c)[0];return `<div class="tile" data-i="${start+i}" tabindex="0"><img loading="lazy" src="${esc(f?.normal||'')}" alt="${esc(c.name)}"><div class="tact"><button type="button" class="btn sm pri" data-add="${start+i}">+ Lista</button></div><span data-noi18n>${esc(c.printed_name||c.name)} · ${esc(String(c.set||'').toUpperCase())}</span></div>`;}).join('');}
async function sfSearch(more){
  const info=$('#sfInfo'),seq=more?sfSearch.seq:(sfSearch.seq=(sfSearch.seq||0)+1);if(more&&sfSearch.busy)return;sfSearch.busy=!!more;try{let r;
    if(more&&S.sfNext)r=await sfGet(S.sfNext);
    else if(more)return;
    else{let q=$('#sfQ').value.trim();const kind=$('#sfKind').value;if(kind==='sets')return sfSetSearch(q,seq);if(!q&&kind!=='tokens')return;info.textContent='Cerco…';$('#sfGrid').innerHTML='';S.sf=[];S.sfTotal=0;$('#sfAddAll').hidden=true;
      if(kind==='tokens'&&!/\b(t|type):token\b/i.test(q))q=(q?q+' ':'')+'t:token';
      const L=S.prefs.lang,url=qq=>`/cards/search?q=${encodeURIComponent(qq)}&unique=${$('#sfUnique').value}&order=${$('#sfOrder').value}&include_multilingual=${/lang:/.test(qq)}&include_extras=${kind!=='cards'}`;
      S.sfNote='';if(L&&!/\blang:/i.test(q)){try{r=await sfGet(url(q+' lang:'+L));}catch(e){if(e.status!==404)throw e;S.sfNote=`Nessuna stampa in ${LANGN[L]}: mostro tutte. `;}}
      if(!r)r=await sfGet(url(q));}
    if(seq!==sfSearch.seq)return;
    const start=S.sf.length;S.sf.push(...r.data);S.sfNext=r.has_more?r.next_page:null;S.sfTotal=r.total_cards||S.sf.length;$('#sfAddAll').hidden=!S.sf.length;
    $('#sfGrid').insertAdjacentHTML('beforeend',sfTiles(r.data,start));
    info.textContent=(S.sfNote||'')+T('{} risultati',r.total_cards)+(S.sf.length<r.total_cards?T(' · mostrati {}',S.sf.length):'')+T('. Clicca una carta per dettagli, stampe alternative e modifica.');
    $('#sfMore').hidden=!S.sfNext;}
  catch(e){if(seq===sfSearch.seq){info.textContent=sfErr(e);$('#sfMore').hidden=true;if(!more)$('#sfAddAll').hidden=true;}}
  finally{if(more)sfSearch.busy=false;}}
/* tutti i risultati della ricerca in una lista, caricando anche le pagine che mancano */
const SF_ALL_MAX=2000;
$('#sfAddAll').onclick=async()=>{const seq=sfSearch.seq,total=S.sfTotal||S.sf.length,l=S.lists.find(x=>x.id===$('#sfList').value)||curList();
  if(total>SF_ALL_MAX)return toast(T('Troppi risultati ({}): restringi la ricerca, al massimo {} carte alla volta.',total,SF_ALL_MAX),'bad');
  if(!(await confirmBox(T('Aggiungere {} carte a «{}»?',total,l.name),T('Aggiungi'))))return;
  const b=$('#sfAddAll');b.disabled=true;
  try{while(S.sfNext&&seq===sfSearch.seq){const n=S.sf.length;b.textContent=T('Carico… {}/{}',n,total);await sfSearch(true);if(S.sf.length===n)break;}
    if(seq!==sfSearch.seq)return toast('La ricerca è cambiata: aggiunta annullata','bad');
    await addManyToList(l.id,S.sf.map(sfEntry));refreshLists();
    if(S.sfNext)toast(T('Aggiunte {} carte su {}: Scryfall non ha risposto per le altre, riprova.',S.sf.length,total),'bad');
    else toast(T('{} carte aggiunte a «{}»',S.sf.length,l.name),'ok');}
  finally{b.disabled=false;b.textContent=T('Aggiungi tutti i risultati');}};
/* scelta di un set intero (espansioni, Secret Lair, Commander…) */
let SF_SETS=null;
async function sfSets(){if(SF_SETS)return SF_SETS;const r=await sfGet('/sets');
  return SF_SETS=(Array.isArray(r?.data)?r.data:[]).filter(s=>s&&typeof s.code==='string'&&!s.digital&&s.card_count>0).sort((a,b)=>String(b.released_at||'').localeCompare(String(a.released_at||'')));}
/* set e drop Secret Lair: Scryfall mette tutti i drop nel set SLD senza nome; i nomi (e i Superdrop) vengono
   da data/sld-drops.json, generato da MTGJSON con scripts/build-sld-drops.mjs */
let SLD_DROPS=null;
const SLD_ID=/^[0-9a-z-]{1,40}$/i,SLD_DATE=/^\d{4}-\d{2}-\d{2}$/;
async function sldDrops(){if(SLD_DROPS)return SLD_DROPS;const r=await fetch('data/sld-drops.json');if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();
  return SLD_DROPS=(Array.isArray(j?.drops)?j.drops:[]).map(d=>isObj(d)&&{n:str(d.n,200),d:SLD_DATE.test(d.d)?d.d:'',s:str(d.s,200),ids:(Array.isArray(d.ids)?d.ids:[]).filter(x=>typeof x==='string'&&SLD_ID.test(x)).slice(0,500)}).filter(d=>d&&d.n&&d.ids.length);}
const words=s=>nrm(s).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
async function sfSetSearch(q,seq){
  const info=$('#sfInfo');info.textContent=T('Cerco tra set e drop…');$('#sfMore').hidden=true;$('#sfAddAll').hidden=true;
  let sets=[],drops=[],err='';
  const [a,b]=await Promise.allSettled([sfSets(),sldDrops()]);if(seq!==sfSearch.seq)return;
  if(a.status==='fulfilled')sets=a.value;else err=sfErr(a.reason);
  if(b.status==='fulfilled')drops=b.value;else err=(err?err+' ':'')+T('Elenco dei drop Secret Lair non disponibile:')+' '+(b.reason?.message||b.reason);
  const sldIcon=webUrl(sets.find(x=>x.code==='sld')?.icon_svg_uri)||'';
  const sup=new Map();for(const d of drops)if(d.s){const k=d.s+'|'+d.d;if(!sup.has(k))sup.set(k,{t:'super',name:d.s,date:d.d,drops:[],ids:[]});const x=sup.get(k);x.drops.push(d.n);x.ids.push(...d.ids);}
  const all=[...sets.map(x=>({t:'set',name:x.name,code:x.code,date:String(x.released_at||''),count:x.card_count,icon:webUrl(x.icon_svg_uri)||'',kind:x.set_type})),
    ...[...sup.values()].map(x=>({...x,count:x.ids.length,icon:sldIcon})),...drops.map(d=>({t:'drop',name:d.n,sup:d.s,date:d.d,ids:d.ids,count:d.ids.length,icon:sldIcon}))];
  const w=words(q).split(' ').filter(Boolean),code=q.trim().toLowerCase();
  const hit=e=>{if(e.t==='set'&&e.code.toLowerCase()===code)return 3;const h=' '+words(e.name+' '+(e.t==='set'?e.code:'')+' '+(e.sup||'')+' '+(e.drops||[]).join(' '))+' ';
    if(!w.every(x=>h.includes(x)))return 0;return words(e.name)===w.join(' ')?2:1;};
  const L=(w.length?all.map(e=>[hit(e),e]).filter(x=>x[0]).sort((x,y)=>y[0]-x[0]||y[1].date.localeCompare(x[1].date)).map(x=>x[1]):all.sort((x,y)=>y.date.localeCompare(x.date))).slice(0,200);
  S.sfPick=L;S.sf=[];S.sfNext=null;S.sfTotal=0;
  const label={set:'Set',super:'Superdrop Secret Lair',drop:'Drop Secret Lair'};
  $('#sfGrid').innerHTML=L.length?`<div class="setlist" style="grid-column:1/-1">${L.map((e,i)=>`<button type="button" class="setrow" data-pick="${i}">${e.icon?`<img src="${esc(e.icon)}" alt="" loading="lazy">`:'<i></i>'}<b data-noi18n>${esc(e.name)}</b><span class="mute small">${esc(T(label[e.t]))}${e.t==='set'?' <span data-noi18n>'+esc(e.code.toUpperCase())+'</span>':''}${e.t==='drop'&&e.sup?' · <span data-noi18n>'+esc(e.sup)+'</span>':''}${e.t==='super'?' · '+esc(T('{} drop',e.drops.length)):''} · ${esc(e.date.slice(0,4)||'?')} · ${esc(T('{} carte',e.count))}</span></button>`).join('')}</div>`:'';
  info.textContent=(err?err+' ':'')+(L.length?T('{} set e drop trovati: scegline uno per vederne le carte.',L.length):T('Nessun set o drop trovato.'));}
/* carte di un drop o Superdrop: le stampe esatte, dagli id Scryfall */
async function sfShowIds(e){const seq=sfSearch.seq=(sfSearch.seq||0)+1,info=$('#sfInfo');info.textContent=T('Carico le carte di «{}»…',e.name);$('#sfGrid').innerHTML='';S.sf=[];S.sfNext=null;
  const found=[];try{for(let i=0;i<e.ids.length;i+=75){const r=await sfGet('/cards/collection',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identifiers:e.ids.slice(i,i+75).map(id=>({id}))})});if(seq!==sfSearch.seq)return;found.push(...(r.data||[]));}}
  catch(err){if(seq===sfSearch.seq)info.textContent=sfErr(err);return;}
  const num=c=>parseInt(String(c.collector_number).replace(/\D/g,''))||0;found.sort((a,b)=>num(a)-num(b));
  S.sf=found;S.sfTotal=found.length;$('#sfGrid').innerHTML=sfTiles(found,0);$('#sfAddAll').hidden=!found.length;$('#sfMore').hidden=true;
  info.textContent=T('«{}»: {} carte.',e.name,found.length)+(found.length<e.ids.length?' '+T('{} non trovate su Scryfall.',e.ids.length-found.length):'')+' '+T('Clicca una carta per dettagli, stampe alternative e modifica.');}
function sfPick(e){if(e.t==='set'){$('#sfQ').value='set:'+e.code;$('#sfUnique').value='prints';$('#sfOrder').value='set';$('#sfKind').value=['token','memorabilia'].includes(e.kind)?'all':'cards';sfSearch(false);}
  else sfShowIds(e);}
$('#sfLang').innerHTML=LANGS.map(([k,v])=>`<option value="${k}">${v}</option>`).join('');
$('#sfLang').onchange=e=>{S.prefs.lang=e.target.value;savePrefs();if($('#sfQ').value.trim())sfSearch(false);};
$('#sfForm').onsubmit=e=>{e.preventDefault();sfSearch(false);};
$('#sfMore').onclick=()=>sfSearch(true);
let acT=0;$('#sfQ').addEventListener('input',e=>{clearTimeout(acT);const q=e.target.value.trim();if(q.length<2||/[:=<>]/.test(q)||$('#sfKind').value==='sets')return;
  acT=setTimeout(async()=>{try{const r=await sfGet(`/cards/autocomplete?q=${encodeURIComponent(q)}&include_extras=${$('#sfKind').value!=='cards'}`);$('#sfAc').innerHTML=r.data.map(n=>`<option value="${esc(n)}">`).join('');}catch(e){}},280);});
$('#sfKind').addEventListener('change',e=>{if(e.target.value==='sets'){$('#sfAc').innerHTML='';sfSearch(false);}});
$('#sfGrid').addEventListener('click',e=>{const p=e.target.closest('[data-pick]');if(p){const x=S.sfPick?.[+p.dataset.pick];if(x)sfPick(x);return;}const a=e.target.closest('[data-add]');if(a){e.stopPropagation();addToList($('#sfList').value,sfEntry(S.sf[+a.dataset.add]));return;}
  const t=e.target.closest('.tile');if(t)openSF(S.sf[+t.dataset.i]);});
$('#sfGrid').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.classList.contains('tile'))openSF(S.sf[+e.target.dataset.i]);});
function openSF(c){
  const faces=sfFaces(c),main=c.card_faces&&!c.oracle_text?c.card_faces:[c];
  const txt=main.map(f=>[f.printed_name||f.name,f.mana_cost,f.printed_type_line||f.type_line,f.printed_text||f.oracle_text,f.power!=null?f.power+'/'+f.toughness:f.loyalty?'Fedeltà '+f.loyalty:''].filter(Boolean).join('\n')).join('\n\n— — —\n\n');
  const m=modal(`<div class="det"><div class="detimg">${faces.map(f=>`<img src="${esc(f.normal)}" alt="${esc(f.name)}">`).join('')}</div><div class="detinfo">
    <h3 data-noi18n>${esc(c.printed_name||c.name)}</h3><p class="mute small" style="margin:0">${esc(c.set_name)} (${esc(c.set.toUpperCase())}) · n. ${esc(c.collector_number)} · ${esc(c.lang)} · ${esc(c.rarity)} · illustrata da ${esc(c.artist||'—')}</p>
    <p class="pre" data-noi18n>${esc(txt)}</p>
    ${(c.all_parts||[]).some(p=>p.component==='token'&&p.id!==c.id)?`<div class="row"><span class="mute small">Pedine che crea:</span>${c.all_parts.filter(p=>p.component==='token'&&p.id!==c.id).map(p=>`<button type="button" class="btn sm" data-tok="${esc(p.id)}">+ ${esc(p.name)}</button>`).join('')}</div>`:''}
    <div class="row"><select class="in sm listSel" style="width:auto"></select><input type="number" class="in sm" value="1" min="1" max="99" data-q aria-label="Quantità"><button type="button" class="btn pri sm" data-a>Aggiungi alla lista</button></div>
    <div class="row"><button type="button" class="btn sm" data-p>Scegli un'altra stampa</button><button type="button" class="btn sm" data-e>Apri nell'editor</button><button type="button" class="btn sm" data-sw>Sostituisci illustrazione</button><a class="btn sm ghost" href="${esc(c.scryfall_uri)}" target="_blank" rel="noopener">Scryfall ↗</a></div></div></div>`,{wide:true});
  fillListSelects(m.el);
  $('[data-a]',m.el).onclick=()=>{addToList($('.listSel',m.el).value,sfEntry(c),Math.max(1,parseInt($('[data-q]',m.el).value)||1));};
  m.el.addEventListener('click',async ev=>{const b=ev.target.closest('[data-tok]');if(!b)return;b.disabled=true;try{const t=await sfGet('/cards/'+encodeURIComponent(b.dataset.tok));await addToList($('.listSel',m.el).value,sfEntry(t));}catch(err){toast(sfErr(err),'bad');}b.disabled=false;});
  $('[data-e]',m.el).onclick=async()=>{if(dirty&&!(await confirmBox('Scartare le modifiche nell\'editor?','Apri')))return;toast('Importo nell\'editor…');m.close();C=await sfToCard(c);dirty=true;fillForm();histReset();requestRender();saveDraft();go('editor');};
  $('[data-p]',m.el).onclick=()=>openPrints(c,m);
  $('[data-sw]',m.el).onclick=()=>{m.close();openArtSwap(c);};}
/* popup grande con tutte le stampe di una carta */
async function openPrints(c,parent){
  const m=modal(`<div class="ph" style="margin:0 34px 12px 0"><h3 style="margin:0;margin-right:auto">Stampe di ${esc(c.name)}</h3>
    <input class="in" data-f placeholder="Filtra per espansione o anno" style="width:220px" aria-label="Filtra"><select class="in" data-l aria-label="Lingua"><option value="">Tutte le lingue</option></select>
    <select class="in" data-o aria-label="Ordine"><option value="new">Più recenti</option><option value="old">Più vecchie</option><option value="set">Per espansione</option></select>
    <label class="row small mute" style="gap:6px">Grandezza <input type="range" min="160" max="460" value="280" data-z aria-label="Grandezza delle carte" style="width:130px;accent-color:var(--acc)"></label></div>
    <p class="mute small" data-n style="margin:0 0 10px">Carico le stampe…</p>
    <div class="pgrid" data-g></div><div class="row center" style="margin-top:12px"><button type="button" class="btn" data-more hidden>Carica altre stampe</button></div>`,{wide:'x'});
  fillListSelects(m.el);let all=[],next=null;const g=$('[data-g]',m.el);
  const year=p=>String(p.released_at||'').slice(0,4);
  const draw=()=>{const f=nrm($('[data-f]',m.el).value),L=$('[data-l]',m.el).value,o=$('[data-o]',m.el).value;
    let list=all.map((p,i)=>({p,i})).filter(({p})=>(!L||p.lang===L)&&(!f||nrm(`${p.set_name} ${p.set} ${year(p)}`).includes(f)));
    list.sort((a,b)=>o==='set'?a.p.set_name.localeCompare(b.p.set_name):o==='old'?String(a.p.released_at).localeCompare(String(b.p.released_at)):String(b.p.released_at).localeCompare(String(a.p.released_at)));
    $('[data-n]',m.el).textContent=T('{} stampe',list.length)+(list.length!==all.length?T(' su {} caricate',all.length):'')+(next?T(' (ce ne sono altre)'):'')+T(". Clicca un'immagine per sceglierla.");
    g.innerHTML=list.map(({p,i})=>{const f=sfFaces(p);return `<figure class="pcard${p.id===c.id?' cur':''}${f.length>1?' dfc':''}"><button type="button" class="pimg" data-pick="${i}" aria-label="Scegli ${esc(p.set_name)}">${f.map(x=>`<img loading="lazy" src="${esc(x.normal)}" alt="">`).join('')}</button>
      <figcaption><b data-noi18n>${esc(p.set_name)}</b><span>${esc([p.set.toUpperCase(),'n. '+p.collector_number,p.lang,year(p),p.finishes?.includes('foil')&&!p.finishes.includes('nonfoil')?'solo foil':'',p.full_art?'full art':'',p.border_color==='borderless'?'borderless':''].filter(Boolean).join(' · '))}</span>
      <span class="row" style="gap:6px;margin-top:4px"><button type="button" class="btn sm pri" data-pick="${i}">Scegli</button><button type="button" class="btn sm" data-qa="${i}">+ Lista</button>${p.id===c.id?'<span class="mute small">attuale</span>':''}</span></figcaption></figure>`;}).join('')||'<div class="empty" style="grid-column:1/-1">Nessuna stampa con questi filtri.</div>';};
  const langs=()=>{const sel=$('[data-l]',m.el),cur=sel.value;const ls=[...new Set(all.map(p=>p.lang))].sort();sel.innerHTML='<option value="">Tutte le lingue</option>'+ls.map(l=>`<option value="${esc(l)}">${esc(l.toUpperCase())}</option>`).join('');sel.value=ls.includes(cur)?cur:'';};
  const load=async url=>{try{let r=await sfGet(url);all=all.concat(r.data);let n=0;while(r.has_more&&n++<2){r=await sfGet(r.next_page);all=all.concat(r.data);}next=r.has_more?r.next_page:null;langs();draw();$('[data-more]',m.el).hidden=!next;}
    catch(err){$('[data-n]',m.el).textContent=sfErr(err);}};
  $('[data-f]',m.el).oninput=draw;$('[data-l]',m.el).onchange=draw;$('[data-o]',m.el).onchange=draw;
  const z=$('[data-z]',m.el);z.oninput=()=>g.style.setProperty('--pw',z.value+'px');
  $('[data-more]',m.el).onclick=e=>{e.target.disabled=true;load(next).then(()=>e.target.disabled=false);};
  g.onclick=e=>{const q=e.target.closest('[data-qa]');if(q){addToList(curList().id,sfEntry(all[+q.dataset.qa]));return;}
    const b=e.target.closest('[data-pick]');if(b){const p=all[+b.dataset.pick];m.close();parent&&parent.close();openSF(p);}};
  await load(c.prints_search_uri.replace('unique=prints','unique=prints&include_multilingual=true'));}
/* cornice trasparente: devoid e gli Eldrazi incolori di Battaglia per Zendikar / Giuramento dei Guardiani */
const isVeilFrame=card=>(card.frame_effects||[]).includes('devoid')||(card.keywords||[]).includes('Devoid')||(!(card.colors||card.card_faces?.[0]?.colors||[]).length&&/eldrazi/i.test(card.type_line||'')&&/^p?(bfz|ogw)$/.test(card.set||''));
async function sfToCard(card){
  const c=DEF(),f0=card.card_faces?.[0],main=card.card_faces?f0:card,txt=o=>o.printed_text||o.oracle_text||'';
  c.name=main.printed_name||main.name;c.cost=main.mana_cost||'';c.type=main.printed_type_line||main.type_line||'';const tx=txt(main);
  c.flavor=main.flavor_text||'';c.pt=main.power!=null?`${main.power}/${main.toughness}`:'';c.loyalty=main.loyalty||'';
  c.colors=(main.colors||card.colors||[]).filter(k=>'WUBRG'.includes(k));c.rarity=RAR[card.rarity]?card.rarity:'special';c.setCode=card.set||'';c.collector=card.collector_number||'';c.artist=card.artist||'';c.lang=(card.lang||'en').toUpperCase();
  c.legendary=/legendary|leggendari/i.test(c.type);c.rules=tx;c.art='';c.devoid=isVeilFrame(card);
  if(/planeswalker/i.test(c.type)){c.layout='planeswalker';c.abilities=tx.split('\n').filter(Boolean).map(l=>{const m=l.match(/^([+−-]?[\dX]+)\s*:\s*(.*)$/);return m?{cost:m[1].replace('-','−'),text:m[2]}:{cost:'',text:l};});}
  else if(card.layout==='saga'||/\bsaga\b/i.test(c.type)){c.layout='saga';const ls=tx.split('\n').filter(Boolean);if(ls[0]?.startsWith('('))c.sagaRem=ls.shift();c.chapters=ls.map(l=>{const m=l.match(/^([IVX]+(?:\s*,\s*[IVX]+)*)\s*[—–-]\s*(.*)$/);return m?{n:m[1],text:m[2]}:{n:'',text:l};});}
  else if(/token/.test(card.layout))c.layout='token';
  else if(card.layout==='adventure'&&card.card_faces?.[1]){const a=card.card_faces[1];c.layout='adventure';c.adv={name:a.printed_name||a.name,cost:a.mana_cost||'',type:a.printed_type_line||a.type_line||'',rules:txt(a)};}
  else if(card.full_art||card.border_color==='borderless')c.layout='fullart';
  if(card.border_color&&BORDERS[card.border_color]!==undefined)c.border=card.border_color;else if(card.border_color==='borderless')c.border='none';
  const iu=card.image_uris||f0?.image_uris;if(iu?.art_crop){try{c.art=await urlToData(iu.art_crop);}catch(e){c.art=iu.art_crop;}}
  return c;}
$('#deckBtn').onclick=()=>{
  const m=modal(`<h3>Importa una lista di carte</h3><p class="mute small">Una carta per riga, nomi in inglese: «4 Lightning Bolt», «1 Sol Ring (C21) 263», «Counterspell». Formati MTGA/Moxfield ok.</p>
    <form><textarea class="in" rows="12" placeholder="4 Lightning Bolt&#10;1 Sol Ring (C21) 263&#10;1 Delver of Secrets"></textarea><div class="row"><span class="mute small">Nella lista</span><select class="in sm listSel" style="width:auto"></select>${S.prefs.lang&&S.prefs.lang!=='en'?`<label class="chk small"><input type="checkbox" data-lp checked>Usa le stampe in ${esc(LANGN[S.prefs.lang])} quando esistono</label>`:''}<label class="chk small"><input type="checkbox" data-tk>Aggiungi anche le pedine collegate</label><span class="grow"></span><button class="btn pri">Importa</button></div><p class="mute small" data-r></p></form>`,{wide:true});
  fillListSelects(m.el);const f=$('form',m.el);
  f.onsubmit=async e=>{e.preventDefault();const items=parseDeck($('textarea',f).value);const out=$('[data-r]',f);if(!items.length){out.textContent='Nessuna riga valida.';return;}
    const btn=$('button.pri',f);btn.disabled=true;const lid=$('.listSel',f).value;let ok=0,netErr='';const miss=[],unchecked=[];
    for(let i=0;i<items.length;i+=75){const part=items.slice(i,i+75);out.textContent=`Cerco ${Math.min(i+75,items.length)}/${items.length}…`;
      try{const r=await sfGet('/cards/collection',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identifiers:part.map(p=>p.id)})});
        const useL=$('[data-lp]',f)?.checked?S.prefs.lang:'';
        for(const p of part){let c=r.data.find(c=>matchCard(c,p));if(c){if(useL&&!(p.id.set&&p.id.collector_number)){out.textContent=`Cerco la stampa in ${LANGN[useL]}: ${c.name}…`;c=await localPrint(c,useL);}
          await addToList(lid,sfEntry(c),p.qty,true);ok+=p.qty;}else miss.push(p.line);}}
      catch(err){part.forEach(p=>unchecked.push(p.line));netErr=sfErr(err);out.textContent=netErr;}
      if(i+75<items.length)await sleep(550);}
    let tk=0;if($('[data-tk]',f).checked){out.textContent='Aggiungo le pedine collegate…';tk=await addRelatedTokens(lid,true);}
    refreshLists();btn.disabled=false;
    out.innerHTML=esc(T('Aggiunte {} carte',ok))+(tk?esc(T(' e {} pedine',tk)):'')+'.'+(miss.length?'<br>'+esc(T('Non trovate ({}):',miss.length))+' '+esc(miss.join(' · ')):'')
      +(unchecked.length?`<br><span style="color:var(--bad)">${esc(T('Scryfall non ha risposto ({}): {} righe non controllate, riprova più tardi:',netErr,unchecked.length))} ${esc(unchecked.join(' · '))}</span>`:'');
    toast(unchecked.length?T('Importate {} carte; {} righe non controllate perché Scryfall non ha risposto',ok,unchecked.length):T('Importate {} carte',ok),unchecked.length?'bad':'ok');};};
const nrm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[’']/g,"'").replace(/\s+/g,' ').trim();
function matchCard(c,p){if(p.id.set&&p.id.collector_number)return c.set===p.id.set&&String(c.collector_number)===String(p.id.collector_number);
  const n=nrm(p.name);const okN=nrm(c.name)===n||nrm(c.name.split(' // ')[0])===n||(c.card_faces||[]).some(f=>nrm(f.name)===n);return okN&&(!p.id.set||c.set===p.id.set);}
function parseDeck(t){const out=[];for(let line of t.split(/\r?\n/)){line=line.trim();if(!line||/^(\/\/|#)/.test(line)||/^(deck|sideboard|commander|companion|maybeboard|mazzo|about|name .*)\s*:?$/i.test(line))continue;
  line=line.replace(/^SB:\s*/i,'');/* riga di sideboard nei formati MTGO/Arena */
  let qty=1,rest=line;const m=line.match(/^(\d+)\s*x?\s+(.+)$/i);if(m){if(+m[1]===0)continue;qty=toQty(m[1]);rest=m[2];}
  rest=rest.replace(/\s+\*[A-Z]+\*\s*$/i,'').replace(/\s+#\S+$/,'').replace(/\s+/g,' ').trim().replace(/^["“”«]+|["“”»]+$/g,'').trim();
  const s=rest.match(/^(.*?)\s+[(\[]([A-Za-z0-9]{2,6})[)\]](?:\s+(\S+))?$/);let id,name=rest;
  if(s){name=s[1];id=s[3]?{set:s[2].toLowerCase(),collector_number:s[3]}:{name:s[1],set:s[2].toLowerCase()};}else id={name:rest.split(' // ')[0]};
  out.push({qty,id,name,line});}return out;}
