'use strict';
/* ---------------- community: repository ---------------- */
S.repos=[];
const fixSyms=t=>String(t||'').replace(/\{([WUBRG])([WUBRG])\}/g,'{$1/$2}').replace(/\{([WUBRGC])P\}/g,'{$1/P}').replace(/\{2([WUBRG])\}/g,'{2/$1}');
function repoImg(o,base){const u=o&&o.image_uris;if(!u)return '';const v=u.png||u.large||u.normal||u.border_crop||u.small||'';if(typeof v!=='string'||!v)return '';if(/^data:image\//i.test(v))return v;try{return webUrl(new URL(v,base).href);}catch(e){return '';}}
function normRepo(json,url){
  const arr=Array.isArray(json)?json:Array.isArray(json?.data)?json.data:Array.isArray(json?.cards)?json.cards:null;
  if(!arr)throw new Error('il file non contiene un elenco di carte');
  const name=(!Array.isArray(json)&&(json.repo_name||json.name))||new URL(url).pathname.split('/').pop()||url;
  const cards=arr.filter(c=>c&&typeof c==='object'&&c.name).map((c,i)=>{const top=repoImg(c,url);
    let faces=(c.card_faces||[]).map(f=>({name:f.name||c.name,img:repoImg(f,url)})).filter(f=>f.img);
    if(!faces.length)faces=top?[{name:c.name,img:top}]:[];
    const f0=c.card_faces?.[0]||c;
    return {id:String(c.id??i),name:String(c.name),type:String(c.type_line||f0.type_line||''),text:String(c.oracle_text||(c.card_faces||[]).map(f=>f.oracle_text||'').join('\n//\n')),
      cost:fixSyms(c.mana_cost||f0.mana_cost||''),pt:(c.power??f0.power)!=null?`${c.power??f0.power}/${c.toughness??f0.toughness}`:'',loyalty:c.loyalty??f0.loyalty??'',
      flavor:String(c.flavor_text||f0.flavor_text||''),colors:(c.colors||f0.colors||[]).filter(k=>'WUBRG'.includes(k)),faces};}).filter(c=>c.faces.length);
  return {name:String(name),cards,total:arr.length};}
async function saveRepos(){S.reposAt=Date.now();await store.put('kv',{id:'repos',list:S.repos,at:S.reposAt}).catch(()=>{});}
async function loadRepo(url,existing){
  let r;try{r=await fetch(url,{cache:'no-cache'});}catch(e){throw new Error('il server non permette di leggerlo dal browser (CORS) o non è raggiungibile');}
  if(!r.ok)throw new Error('il server risponde '+r.status);
  let j;try{j=await r.json();}catch(e){throw new Error('il file non è un JSON valido');}
  const n=normRepo(j,r.url||url);if(!n.cards.length)throw new Error(T('nel file non ci sono carte con immagine ({} voci lette)',n.total));const rp=existing||{id:uid(),url};Object.assign(rp,{name:n.name,cards:n.cards,fetched:Date.now()});return rp;}
const normUrl=u=>{try{return new URL(String(u).trim()).href;}catch(e){return String(u).trim();}};
async function addRepo(url){url=String(url||'').trim();if(!/^https?:\/\//i.test(url))return toast('Serve un indirizzo che inizi con https://','bad');
  try{url=new URL(url).href;}catch(e){return toast('Indirizzo non valido','bad');}
  if(location.protocol==='https:'&&/^http:/i.test(url))return toast('Da questa pagina (https) il browser blocca i repository in http: serve un indirizzo https://','bad');
  if(S.repos.some(r=>normUrl(r.url)===url))return toast('Questo repository è già nella lista');
  const t=toast('Carico il repository…');try{const rp=await loadRepo(url);S.repos.push(rp);await saveRepos();t.remove();toast(`«${rp.name}»: ${rp.cards.length} carte`,'ok');renderRepos();cmSearch();}
  catch(e){t.remove();toast('Repository non caricato: '+e.message,'bad');}}
function renderRepos(){
  $('#rpList').innerHTML=S.repos.length?S.repos.map(r=>`<div class="repo" data-r="${esc(r.id)}"><div><b data-noi18n>${esc(r.name)}</b> <span class="mute small">· ${esc(T('{} carte',(r.cards||[]).length))}</span><div class="u" title="${esc(r.url)}" data-noi18n>${esc(r.url)}</div></div>
    <div class="row" style="gap:4px;flex-wrap:nowrap"><button type="button" class="ib" data-rup title="Aggiorna">↻</button><button type="button" class="ib" data-rdel title="Rimuovi">×</button></div></div>`).join(''):'<p class="mute small">Nessun repository aggiunto.</p>';
  const sel=$('#cmRepo'),cur=sel.value;sel.dataset.noi18n='';sel.innerHTML='<option value="">'+esc(T('Tutti i repository'))+'</option>'+S.repos.map(r=>`<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('');sel.value=S.repos.some(r=>r.id===cur)?cur:'';
  if(!$('#exBase').value){const gh=/\.github\.io$/.test(location.hostname);$('#exBase').value=gh?location.origin+location.pathname.replace(/[^/]*$/,'')+'community/':'';}
  const sel2=new Set($$('#exCards input:checked').map(i=>i.value));
  $('#exCards').innerHTML=S.cards.length?S.cards.map(c=>`<label class="chk small" data-noi18n><input type="checkbox" value="${esc(c.id)}" ${sel2.size&&!sel2.has(c.id)?'':'checked'}>${esc(c.name)}</label>`).join(''):'<p class="mute small">Nessuna carta salvata da pubblicare.</p>';
  if(!$('#cmGrid').children.length)cmSearch();}
let CM=[];
function cmSearch(){const q=nrm($('#cmQ').value),rid=$('#cmRepo').value;const terms=q.split(/\s+/).filter(Boolean);
  CM=[];for(const r of S.repos){if(rid&&r.id!==rid)continue;for(const c of r.cards){const hay=nrm(`${c.name} ${c.type} ${c.text}`);if(terms.every(t=>hay.includes(t)))CM.push({r,c});}}
  const shown=CM.slice(0,300);
  $('#cmInfo').textContent=S.repos.length?T('{} carte',CM.length)+(CM.length>shown.length?T(', mostrate le prime {}',shown.length):'')+T('. Clicca una carta per i dettagli.'):'Aggiungi un repository a destra per cercare tra le sue carte.';
  $('#cmGrid').innerHTML=shown.map(({r,c},i)=>`<div class="tile" data-i="${i}" tabindex="0"><img loading="lazy" src="${esc(c.faces[0].img)}" alt="${esc(c.name)}"><div class="tact"><button type="button" class="btn sm pri" data-add="${i}">+ Lista</button></div><span data-noi18n>${esc(c.name)} · ${esc(r.name)}</span></div>`).join('');}
const repoEntry=(r,c)=>({kind:'repo',repoId:r.id,cardId:c.id,name:c.name,set:r.name,tl:c.type,cmc:cmcOf(c.cost),ci:c.colors,faces:c.faces.map(f=>({name:f.name,png:f.img,normal:f.img}))});
async function repoToCard(r,c){const d=DEF();Object.assign(d,{name:c.name,cost:c.cost,type:c.type,rules:c.text,flavor:c.flavor,pt:c.pt,loyalty:String(c.loyalty||''),colors:c.colors,layout:'none',artist:'',collector:'',setCode:'',legendary:/legendary|leggendari/i.test(c.type)});
  try{d.art=await urlToData(c.faces[0].img);}catch(e){d.art=c.faces[0].img;}return d;}
function openRepoCard(r,c){
  const m=modal(`<div class="det"><div class="detimg">${c.faces.map(f=>`<img src="${esc(f.img)}" alt="${esc(f.name)}">`).join('')}</div><div class="detinfo">
    <h3 data-noi18n>${esc(c.name)}</h3><p class="mute small" style="margin:0">${esc(T('Dal repository «{}»',r.name))}</p>
    <p class="pre" data-noi18n>${esc([c.cost,c.type,c.text,c.pt,c.flavor].filter(Boolean).join('\n'))}</p>
    <div class="row"><select class="in sm listSel" style="width:auto"></select><input type="number" class="in sm" value="1" min="1" max="99" data-q aria-label="Quantità"><button type="button" class="btn pri sm" data-a>Aggiungi alla lista</button></div>
    <div class="row"><button type="button" class="btn sm" data-e>Apri nell'editor</button><a class="btn sm ghost" href="${esc(c.faces[0].img)}" target="_blank" rel="noopener">Immagine ↗</a></div>
    <p class="mute small" style="margin:0">Nell'editor si apre con l'impaginazione «Nulla»: l'immagine così com'è. I testi sono già compilati, se vuoi ridisegnarla con una cornice.</p></div></div>`,{wide:true});
  fillListSelects(m.el);
  $('[data-a]',m.el).onclick=()=>addToList($('.listSel',m.el).value,repoEntry(r,c),Math.max(1,parseInt($('[data-q]',m.el).value)||1));
  $('[data-e]',m.el).onclick=async()=>{if(dirty&&!(await confirmBox('Scartare le modifiche nell\'editor?','Apri')))return;m.close();C=await repoToCard(r,c);dirty=true;fillForm();histReset();requestRender();saveDraft();go('editor');};}
$('#cmForm').onsubmit=e=>{e.preventDefault();cmSearch();};
$('#cmQ').addEventListener('input',()=>{clearTimeout(cmSearch.t);cmSearch.t=setTimeout(cmSearch,200);});
$('#cmRepo').onchange=cmSearch;
$('#cmGrid').addEventListener('click',e=>{const a=e.target.closest('[data-add]');if(a){e.stopPropagation();const x=CM[+a.dataset.add];addToList(curList().id,repoEntry(x.r,x.c));return;}
  const t=e.target.closest('.tile');if(t){const x=CM[+t.dataset.i];openRepoCard(x.r,x.c);}});
$('#cmGrid').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.classList.contains('tile')){const x=CM[+e.target.dataset.i];openRepoCard(x.r,x.c);}});
$('#rpForm').onsubmit=e=>{e.preventDefault();addRepo($('#rpUrl').value).then(()=>{$('#rpUrl').value='';});};
$('#v-community').addEventListener('click',async e=>{const ex=e.target.closest('[data-ex]');if(ex){addRepo(ex.dataset.ex);return;}
  const row=e.target.closest('.repo');if(!row)return;const r=S.repos.find(x=>x.id===row.dataset.r);if(!r)return;
  if(e.target.closest('[data-rdel]')){if(!(await confirmBox(`Rimuovere «${r.name}»? Le carte già nelle liste restano.`,'Rimuovi')))return;S.repos=S.repos.filter(x=>x!==r);await saveRepos();renderRepos();cmSearch();}
  if(e.target.closest('[data-rup]')){const t=toast('Aggiorno…');try{await loadRepo(r.url,r);await saveRepos();t.remove();toast(`«${r.name}» aggiornato: ${r.cards.length} carte`,'ok');renderRepos();cmSearch();}catch(err){t.remove();toast('Aggiornamento non riuscito: '+err.message,'bad');}}});
/* esportazione: zip senza compressione (le immagini sono già compresse) */
function crc32(b){const T=crc32.t||(crc32.t=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})());let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=T[(c^b[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0;}
function makeZip(files){const enc=new TextEncoder(),parts=[],cen=[];let off=0;
  for(const f of files){const nm=enc.encode(f.name),d=f.data,crc=crc32(d);
    const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(12,0x21,true);h.setUint32(14,crc,true);h.setUint32(18,d.length,true);h.setUint32(22,d.length,true);h.setUint16(26,nm.length,true);
    parts.push(new Uint8Array(h.buffer),nm,d);
    const c=new DataView(new ArrayBuffer(46));c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(14,0x21,true);c.setUint32(16,crc,true);c.setUint32(20,d.length,true);c.setUint32(24,d.length,true);c.setUint16(28,nm.length,true);c.setUint32(42,off,true);
    cen.push(new Uint8Array(c.buffer),nm);off+=30+nm.length+d.length;}
  const cs=cen.reduce((a,b)=>a+b.length,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cs,true);e.setUint32(16,off,true);
  return new Blob([...parts,...cen,new Uint8Array(e.buffer)],{type:'application/zip'});}
const cmcOf=cost=>symList(cost).reduce((a,s)=>a+(/^\d+$/.test(s)?+s:/^[XYZ]$/i.test(s)?0:s==='½'?.5:/^2\//.test(s)?2:1),0);
$('#exAll').onclick=()=>{const bx=$$('#exCards input');const all=bx.every(i=>i.checked);bx.forEach(i=>i.checked=!all);};
$('#exGo').onclick=()=>{const ids=new Set($$('#exCards input:checked').map(i=>i.value));const cards=S.cards.filter(c=>ids.has(c.id));if(!cards.length)return toast('Seleziona almeno una carta','bad');
  let base=$('#exBase').value.trim();if(base&&!base.endsWith('/'))base+='/';const enc=new TextEncoder();const files=[];
  const data=cards.map(r=>{const d=r.data||{};const file=`images/${r.id}.jpg`;files.push({name:file,data:Uint8Array.from(atob(r.render.split(',')[1]),ch=>ch.charCodeAt(0))});
    const o={id:r.id,name:r.name,type:'custom',mana_cost:d.cost||'',cmc:cmcOf(d.cost),type_line:d.type||'',oracle_text:String(d.rules||'').replace(/~/g,r.name),colors:d.colors||[],color_identity:d.colors||[],image_uris:{large:base+file,png:base+file}};
    if(d.flavor)o.flavor_text=d.flavor;const pt=String(d.pt||'').split('/');if(d.layout!=='planeswalker'&&pt.length===2&&pt[0].trim()){o.power=pt[0].trim();o.toughness=pt[1].trim();}
    if(d.layout==='planeswalker'){o.loyalty=String(d.loyalty||'');o.oracle_text=(d.abilities||[]).map(a=>(a.cost?a.cost+': ':'')+String(a.text||'').replace(/~/g,r.name)).join('\n');}
    if(d.artist)o.artist=d.artist;return o;});
  const name=$('#exName').value.trim()||T('Carte custom da ManaForge Studio');
  files.unshift({name:'repo.json',data:enc.encode(JSON.stringify({repo_name:name,generator:'ManaForge Studio',updated:new Date().toISOString(),data},null,1))});
  files.push({name:'LEGGIMI.txt',data:enc.encode(T(`Repository di carte custom generato da ManaForge Studio.\r\n\r\nCarica repo.json e la cartella images/ all'indirizzo:\r\n${base||'(indirizzo non indicato: i link alle immagini sono relativi)'}\r\n\r\nIndirizzo da importare: ${base?base+'repo.json':'<indirizzo della cartella>/repo.json'}\r\n`))});
  download(makeZip(files),fname(name)+'.zip');toast(`Pacchetto con ${cards.length} carte pronto. Indirizzo da condividere: ${base?base+'repo.json':'(cartella)/repo.json'}`,'ok');};

/* pedine collegate alle carte di una lista */
async function addRelatedTokens(lid,quiet){const l=S.lists.find(x=>x.id===lid)||curList();const have=new Set(l.entries.map(e=>e.key));const want=new Map();
  for(const e of l.entries)for(const t of e.tokens||[])if(!have.has('sf:'+t.id))want.set(t.id,t);
  if(!want.size){if(!quiet)toast('Nessuna pedina mancante: la lista ha già tutte quelle che servono.');return 0;}
  let n=0;const t0=quiet?null:toast(`Aggiungo ${want.size} pedine…`);
  for(const t of want.values()){try{const c=await sfGet('/cards/'+encodeURIComponent(t.id));await addToList(l.id,sfEntry(c),1,true);n++;}catch(e){}}
  t0&&t0.remove();refreshLists();if(!quiet)toast(`Aggiunte ${n} pedine: ${[...want.values()].map(t=>t.name).join(', ')}`,'ok');return n;}
