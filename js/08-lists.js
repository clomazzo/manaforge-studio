'use strict';
/* ---------------- liste e collezione ---------------- */
const curList=()=>S.lists.find(l=>l.id===S.cur)||S.lists[0];
async function saveList(l){l.updated=Date.now();await store.put('lists',l);}
async function ensureList(){if(!S.lists.length){const l={id:uid(),name:'Da stampare',entries:[],created:Date.now()};S.lists.push(l);await saveList(l);}if(!S.lists.some(l=>l.id===S.cur))S.cur=S.lists[0].id;}
function fillListSelects(root=document){$$('.listSel',root).forEach(s=>{s.innerHTML=S.lists.map(l=>`<option value="${l.id}">${esc(l.name)} (${l.entries.reduce((a,e)=>a+e.qty,0)})</option>`).join('');s.value=S.cur;});}
document.addEventListener('change',e=>{if(e.target.classList.contains('listSel')){S.cur=e.target.value;store.put('kv',{id:'cur',v:S.cur}).catch(()=>{});refreshLists();}});
async function addToList(lid,entry,qty=1,quiet){const l=S.lists.find(x=>x.id===lid)||curList();const key=entry.kind==='sf'?'sf:'+entry.sfId:entry.kind==='img'?'img:'+entry.imgId:entry.kind==='repo'?'repo:'+entry.repoId+':'+entry.cardId:'c:'+entry.cardId;
  const ex=l.entries.find(e=>e.key===key);if(ex){ex.qty+=qty;if(entry.name)ex.name=entry.name;}else l.entries.push({...entry,key,uid:uid(),qty});
  await saveList(l);if(!quiet){refreshLists();toast(`${entry.name} → «${l.name}»`,'ok');}}
/* proxy da immagine (link o file) */
let impSrc='';
function impShow(src,note){impSrc=src;$('#impPrev').innerHTML=src?`<img src="${esc(src)}" alt="Anteprima"><p class="mute small" style="max-width:340px;margin:0">${esc(note||'')}</p>`:'';}
async function impFromFile(f){if(!f||!/^image\//.test(f.type))return toast('Il file non è un\'immagine','bad');impShow(await readFile(f),'Immagine caricata dal tuo computer: si stampa anche in PDF.');if(!$('#impName').value)$('#impName').value=f.name.replace(/\.[^.]+$/,'');}
$('#impFile').onchange=e=>{impFromFile(e.target.files[0]);e.target.value='';};
let impT=0;$('#impUrl').addEventListener('input',e=>{clearTimeout(impT);const u=e.target.value.trim();if(!/^https?:\/\//i.test(u)){impShow('');return;}
  impT=setTimeout(async()=>{try{impShow(await urlToData(u),'Immagine copiata: si stampa anche in PDF.');}
    catch(err){impShow(u,'Il sito non permette di copiare l\'immagine: la uso dal link. «Stampa» funziona; per il PDF scaricala e caricala come file.');}},350);});
$('#impForm').onsubmit=async e=>{e.preventDefault();if(!impSrc)return toast('Incolla l\'indirizzo di un\'immagine o carica un file','bad');
  const name=$('#impName').value.trim()||'Proxy importata',qty=Math.max(1,parseInt($('#impQty').value)||1);
  const id=uid();await addToList($('#colList').value,{kind:'img',imgId:id,name,faces:[{name,png:impSrc,normal:impSrc}]},qty);
  $('#impUrl').value='';$('#impName').value='';$('#impQty').value=1;impShow('');};
function entryThumb(e){if(e.kind==='custom')return S.cards.find(c=>c.id===e.cardId)?.render||'';return e.faces?.[0]?.normal||'';}
const CATS=[['creature',/creature|creatura/i,'Creature'],['planeswalker',/planeswalker/i,'Planeswalker'],['battle',/battle|battaglia/i,'Battaglie'],['instant',/instant|istantaneo/i,'Istantanei'],['sorcery',/sorcery|stregoneria/i,'Stregonerie'],['artifact',/artifact|artefatto/i,'Artefatti'],['enchantment',/enchantment|incantesimo/i,'Incantesimi'],['land',/\bland\b|\bterra\b/i,'Terre']];
function entryInfo(e){if(e.kind==='custom'){const d=S.cards.find(c=>c.id===e.cardId)?.data||{};return {tl:d.type||'',cmc:cmcOf(d.cost),ci:d.colors||[]};}return {tl:e.tl||'',cmc:+e.cmc||0,ci:e.ci||[]};}
function catOf(e){const tl=entryInfo(e).tl;if(/token|pedina/i.test(tl))return 'token';for(const [k,re] of CATS)if(re.test(tl))return k;return tl?'other':'unknown';}
const CATN={...Object.fromEntries(CATS.map(c=>[c[0],c[2]])),token:'Pedine',other:'Altro',unknown:'Senza tipo'};
function colKey(e){const ci=entryInfo(e).ci.filter(k=>'WUBRG'.includes(k));return ci.length===0?6:ci.length>1?5:'WUBRG'.indexOf(ci[0]);}
function deckText(l){return l.entries.map(e=>`${e.qty} ${e.kind==='sf'&&e.en?e.en:e.name}${e.kind==='sf'&&e.set?` (${String(e.set).toUpperCase()}) ${e.num||''}`.trimEnd():''}`).join('\n')+'\n';}
function refreshLists(){fillListSelects();const l=curList();if(!l)return;const n=l.entries.reduce((a,e)=>a+e.qty,0);
  const cnt={};for(const e of l.entries){const k=catOf(e);cnt[k]=(cnt[k]||0)+e.qty;}
  const order=[...CATS.map(c=>c[0]),'token','other','unknown'];
  $('#lSum').textContent=n?`${n} carte, ${l.entries.length} diverse · `+order.filter(k=>cnt[k]).map(k=>`${CATN[k]} ${cnt[k]}`).join(' · '):'';
  $('#lTools').hidden=!l.entries.length;$('#lTok').textContent=`Aggiungi pedine collegate${(()=>{const have=new Set(l.entries.map(e=>e.key));const s=new Set();for(const e of l.entries)for(const t of e.tokens||[])if(!have.has('sf:'+t.id))s.add(t.id);return s.size?` (${s.size})`:'';})()}`;
  $('#lEntries').innerHTML=l.entries.length?l.entries.map((e,i)=>{const miss=e.kind==='custom'&&!S.cards.some(c=>c.id===e.cardId);
    return `<div class="ent" data-u="${e.uid}"><img src="${esc(entryThumb(e))}" alt=""><div><div class="nm">${esc(e.name)}</div><div class="meta">${e.kind==='sf'?`Scryfall · ${esc(String(e.set||'').toUpperCase())} ${esc(e.num||'')} ${esc(e.lang||'')}${(e.faces||[]).length>1?' · bifronte':''}`:e.kind==='img'?'Immagine importata':e.kind==='repo'?`Community · ${esc(e.set||'')}`:miss?'<span style="color:var(--bad)">Carta personale eliminata</span>':'Carta personale'}</div></div>
    <div class="q"><button type="button" class="ib" data-d="-1" aria-label="Meno">−</button><b>${e.qty}</b><button type="button" class="ib" data-d="1" aria-label="Più">+</button><button type="button" class="ib" data-m="-1" ${i?'':'disabled'} aria-label="Su">↑</button><button type="button" class="ib" data-m="1" ${i<l.entries.length-1?'':'disabled'} aria-label="Giù">↓</button><button type="button" class="ib" data-x aria-label="Rimuovi">×</button></div></div>`;}).join('')
    :'<div class="empty">La lista è vuota. Aggiungi carte dal database Scryfall o dalle tue carte.</div>';
  if(view==='stampa')renderPrint();if(typeof renderDeck==='function')renderDeck();}
$('#lEntries').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const l=curList(),i=l.entries.findIndex(x=>x.uid===b.closest('.ent').dataset.u);if(i<0)return;
  if(b.dataset.d){l.entries[i].qty+= +b.dataset.d;if(l.entries[i].qty<1)l.entries.splice(i,1);}
  else if(b.dataset.m){const j=i+ +b.dataset.m;[l.entries[i],l.entries[j]]=[l.entries[j],l.entries[i]];}
  else if(b.hasAttribute('data-x'))l.entries.splice(i,1);
  await saveList(l);refreshLists();});
$('#lSort').onchange=async e=>{const l=curList(),how=e.target.value;e.target.value='';if(!how)return;const order=[...CATS.map(c=>c[0]),'token','other','unknown'];
  const key={name:x=>[nrm(x.name)],type:x=>[order.indexOf(catOf(x)),entryInfo(x).cmc,nrm(x.name)],color:x=>[colKey(x),entryInfo(x).cmc,nrm(x.name)],cmc:x=>[entryInfo(x).cmc,nrm(x.name)],kind:x=>[['sf','repo','img','custom'].indexOf(x.kind),nrm(x.name)]}[how];
  l.entries.sort((a,b)=>{const A=key(a),B=key(b);for(let i=0;i<A.length;i++){if(A[i]<B[i])return -1;if(A[i]>B[i])return 1;}return 0;});await saveList(l);refreshLists();};
$('#lTok').onclick=()=>addRelatedTokens(curList().id);
$('#lCopy').onclick=async()=>{try{await navigator.clipboard.writeText(deckText(curList()));toast('Decklist copiata','ok');}catch(e){download(new Blob([deckText(curList())],{type:'text/plain'}),fname(curList().name)+'.txt');}};
$('#lTxt').onclick=()=>download(new Blob([deckText(curList())],{type:'text/plain;charset=utf-8'}),fname(curList().name)+'.txt');
$('#lNew').onclick=async()=>{const n=await ask('Nome della nuova lista','Nuova lista');if(!n)return;const l={id:uid(),name:n,entries:[],created:Date.now()};S.lists.push(l);S.cur=l.id;await saveList(l);refreshLists();};
$('#lRen').onclick=async()=>{const l=curList();const n=await ask('Rinomina la lista',l.name);if(!n)return;l.name=n;await saveList(l);refreshLists();};
$('#lDel').onclick=async()=>{const l=curList();if(!(await confirmBox(`Eliminare la lista «${l.name}»?`)))return;S.lists=S.lists.filter(x=>x!==l);await store.del('lists',l.id);await ensureList();refreshLists();};
$('#lClear').onclick=async()=>{const l=curList();if(!l.entries.length||!(await confirmBox(`Svuotare «${l.name}»?`,'Svuota')))return;l.entries=[];await saveList(l);refreshLists();};
function refreshMy(){fillBackSel();const q=nrm($('#myQ').value);const list=S.cards.filter(c=>!q||nrm(c.name).includes(q)).sort((a,b)=>b.updated-a.updated);
  $('#myGrid').innerHTML=list.length?list.map(c=>`<div class="tile" data-id="${c.id}"><img src="${esc(c.render)}" alt="${esc(c.name)}"><div class="tact"><button type="button" class="btn sm pri" data-act="add">+ Lista</button></div><span>${esc(c.name)}</span>
    <div class="row"><button type="button" class="btn sm" data-act="edit">Modifica</button><button type="button" class="btn sm ghost" data-act="dup">Duplica</button><button type="button" class="btn sm ghost bad" data-act="del" aria-label="Elimina">×</button></div></div>`).join('')
    :`<div class="empty" style="grid-column:1/-1">${S.cards.length?'Nessuna carta con questo nome.':'Nessuna carta salvata. Creane una nell\'Editor e premi «Salva».'}</div>`;}
$('#myQ').addEventListener('input',refreshMy);
$('#myGrid').addEventListener('click',async e=>{const b=e.target.closest('[data-act]');if(!b)return;const rec=S.cards.find(c=>c.id===b.closest('.tile').dataset.id);if(!rec)return;const a=b.dataset.act;
  if(a==='add')addToList($('#colList').value,{kind:'custom',cardId:rec.id,name:rec.name});
  if(a==='edit'){if(dirty&&C.id!==rec.id&&!(await confirmBox('Scartare le modifiche nell\'editor?','Apri')))return;C=mergeCard(clone(rec.data));C.id=rec.id;dirty=false;fillForm();histReset();requestRender();saveDraft();go('editor');}
  if(a==='dup'){const n={...clone(rec),id:uid(),name:rec.name+' (copia)',updated:Date.now()};n.data.id=n.id;n.data.name=n.name;await store.put('cards',n);S.cards.unshift(n);refreshMy();}
  if(a==='del'){if(!(await confirmBox(`Eliminare «${rec.name}» dalla collezione?`)))return;await store.del('cards',rec.id);S.cards=S.cards.filter(c=>c!==rec);if(C.id===rec.id){C.id=null;updateState();}refreshMy();refreshLists();}});
$('#bkExp').onclick=()=>download(new Blob([JSON.stringify({app:'forgia',v:1,date:new Date().toString(),cards:S.cards,lists:S.lists,presets:[...PRESETS.values()],repos:S.repos})],{type:'application/json'}),'manaforge-studio-backup.json');
$('#bkImp').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const j=JSON.parse(await readFile(f,'text'));if(j.app!=='forgia')throw 0;
  for(const c of j.cards||[]){await store.put('cards',c);const i=S.cards.findIndex(x=>x.id===c.id);if(i>=0)S.cards[i]=c;else S.cards.push(c);}
  for(const l of j.lists||[]){await store.put('lists',l);const i=S.lists.findIndex(x=>x.id===l.id);if(i>=0)S.lists[i]=l;else S.lists.push(l);}
  for(const p of j.presets||[]){await store.put('kv',p);PRESETS.set(p.id,p);}
  if(Array.isArray(j.repos)){for(const r of j.repos)if(!S.repos.some(x=>x.url===r.url))S.repos.push(r);await saveRepos();}
  fillPresets();refreshMy();refreshLists();requestRender();toast(`Importate ${(j.cards||[]).length} carte, ${(j.lists||[]).length} liste e ${(j.presets||[]).length} preset`,'ok');}catch(err){toast('File di backup non valido','bad');}};
