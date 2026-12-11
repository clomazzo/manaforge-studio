'use strict';
/* ---------------- liste e collezione ---------------- */
const curList=()=>S.lists.find(l=>l.id===S.cur)||S.lists[0];
async function saveList(l){l.updated=Date.now();await store.put('lists',l);}
async function ensureList(){if(!S.lists.length){const l={id:S.lists.some(x=>x.id==='default')?uid():'default',name:T('Da stampare'),entries:[],created:Date.now()};S.lists.push(l);await saveList(l);}if(!S.lists.some(l=>l.id===S.cur))S.cur=S.lists[0].id;}
function fillListSelects(root=document){$$('.listSel',root).forEach(s=>{s.dataset.noi18n='';s.innerHTML=S.lists.map(l=>`<option value="${esc(l.id)}">${esc(l.name)} (${l.entries.reduce((a,e)=>a+toQty(e.qty),0)})</option>`).join('');s.value=S.cur;});}
document.addEventListener('change',e=>{if(e.target.classList.contains('listSel')){S.cur=e.target.value;store.put('kv',{id:'cur',v:S.cur}).catch(()=>{});refreshLists();}});
const entryKey=entry=>entry.kind==='sf'?'sf:'+entry.sfId:entry.kind==='img'?'img:'+entry.imgId:entry.kind==='repo'?'repo:'+entry.repoId+':'+entry.cardId:'c:'+entry.cardId;
function putEntry(l,entry,qty){const key=entryKey(entry);qty=toQty(qty);const ex=l.entries.find(e=>e.key===key);if(ex){ex.qty=toQty(ex.qty+qty);if(entry.name)ex.name=entry.name;}else l.entries.push({...entry,key,uid:uid(),qty});}
/* molte carte insieme (es. un set intero): un solo salvataggio della lista */
async function addManyToList(lid,entries){const l=S.lists.find(x=>x.id===lid)||curList();for(const e of entries)putEntry(l,e,1);await saveList(l);return l;}
async function addToList(lid,entry,qty=1,quiet){const l=S.lists.find(x=>x.id===lid)||curList();
  putEntry(l,entry,qty);
  await saveList(l);if(!quiet){refreshLists();toast(`${entry.name} → «${l.name}»`,'ok');}}
/* proxy da immagine (link o file) */
let impSrc='';
/* raddrizza e ritaglia una foto o una scansione di carta: sfondo uniforme intorno, carta più o meno dritta */
async function autoFix(src){const im=await loadImg(src);const W=im.naturalWidth,H=im.naturalHeight,k=Math.min(1,420/Math.max(W,H));
  const an=document.createElement('canvas');an.width=Math.round(W*k);an.height=Math.round(H*k);const ax=an.getContext('2d',{willReadFrequently:true});ax.drawImage(im,0,0,an.width,an.height);
  const px=ax.getImageData(0,0,an.width,an.height).data,aw=an.width,ah=an.height,at=(x,y)=>(y*aw+x)*4;
  const cs=[[2,2],[aw-3,2],[2,ah-3],[aw-3,ah-3]].map(([x,y])=>[px[at(x,y)],px[at(x,y)+1],px[at(x,y)+2]]);const bg=[0,1,2].map(i=>cs.map(c=>c[i]).sort((a,b)=>a-b)[1]);
  const diff=(x,y)=>{const i=at(x,y);return Math.abs(px[i]-bg[0])+Math.abs(px[i+1]-bg[1])+Math.abs(px[i+2]-bg[2])>60;};
  const pts=[];for(let y=Math.round(ah*.25);y<ah*.75;y+=2){for(let x=0;x<aw*.5;x++)if(diff(x,y)){pts.push([y,x]);break;}}
  let ang=0;if(pts.length>10){const n=pts.length,sy=pts.reduce((a,p)=>a+p[0],0),sx=pts.reduce((a,p)=>a+p[1],0),syy=pts.reduce((a,p)=>a+p[0]*p[0],0),sxy=pts.reduce((a,p)=>a+p[0]*p[1],0);const slope=(n*sxy-sy*sx)/(n*syy-sy*sy);ang=Math.atan(slope);}
  if(Math.abs(ang)<.004||Math.abs(ang)>.15)ang=0;
  const rc=document.createElement('canvas');rc.width=W;rc.height=H;const rx=rc.getContext('2d',{willReadFrequently:true});rx.fillStyle=`rgb(${bg})`;rx.fillRect(0,0,W,H);rx.translate(W/2,H/2);rx.rotate(ang);rx.drawImage(im,-W/2,-H/2);
  ax.clearRect(0,0,aw,ah);ax.drawImage(rc,0,0,aw,ah);const p2=ax.getImageData(0,0,aw,ah).data;const d2=(x,y)=>{const i=at(x,y);return Math.abs(p2[i]-bg[0])+Math.abs(p2[i+1]-bg[1])+Math.abs(p2[i+2]-bg[2])>60;};
  const rowHit=y=>{let n=0;for(let x=0;x<aw;x++)if(d2(x,y))n++;return n>aw*.03;},colHit=x=>{let n=0;for(let y=0;y<ah;y++)if(d2(x,y))n++;return n>ah*.03;};
  let y0=0,y1=ah-1,x0=0,x1=aw-1;while(y0<y1&&!rowHit(y0))y0++;while(y1>y0&&!rowHit(y1))y1--;while(x0<x1&&!colHit(x0))x0++;while(x1>x0&&!colHit(x1))x1--;
  let cx=x0/k,cy=y0/k,cw=(x1-x0+1)/k,ch=(y1-y0+1)/k;if(cw<W*.3||ch<H*.3)throw new Error('carta non riconosciuta');
  const R=63/88;if(cw/ch>R){const nw=ch*R;cx+=(cw-nw)/2;cw=nw;}else{const nh=cw/R;cy+=(ch-nh)/2;ch=nh;}
  const trimmed=cw<W*.97||ch<H*.97;if(!trimmed&&!ang)return {src,note:'Nessun bordo da togliere.'};
  const out=document.createElement('canvas');out.width=Math.max(745,Math.round(cw));out.height=Math.round(out.width/R);out.getContext('2d').drawImage(rc,cx,cy,cw,ch,0,0,out.width,out.height);
  return {src:out.toDataURL('image/jpeg',.95),note:`Ritagliata${ang?` e raddrizzata di ${Math.abs(ang*180/Math.PI).toFixed(1)}°`:''}.`};}
async function impSet(src,note){if($('#impFix').checked){try{const r=await autoFix(src);impShow(r.src,r.note+' '+note);return;}catch(e){note+=' Ritaglio automatico non riuscito: la uso così com\'è.';}}impShow(src,note);}
function impShow(src,note){impSrc=src;$('#impPrev').innerHTML=src?`<img src="${esc(src)}" alt="Anteprima"><p class="mute small" style="max-width:340px;margin:0">${esc(note||'')}</p>`:note?`<p class="small" style="color:var(--bad);max-width:340px;margin:0" data-imperr>${esc(note)}</p>`:'';}
async function impFromFile(f){if(!f||!/^image\//.test(f.type))return toast('Il file non è un\'immagine','bad');impSet(await readFile(f),'Si stampa anche in PDF.');if(!$('#impName').value)$('#impName').value=f.name.replace(/\.[^.]+$/,'');}
$('#impFile').onchange=e=>{impFromFile(e.target.files[0]);e.target.value='';};
let impT=0;$('#impUrl').addEventListener('input',e=>{clearTimeout(impT);const u=e.target.value.trim();
  if(!IMGURL.test(u)){impShow('',/^[a-z][a-z0-9+.-]*:/i.test(u)&&!/^https?:?\/{0,2}$/i.test(u)?T('Serve un indirizzo che inizi con https://'):'');return;}
  impT=setTimeout(async()=>{const cur=()=>$('#impUrl').value.trim()===u;try{const r=await imageFromUrl(u);if(!cur())return;
    if(r.linked)impShow(u,'Il sito non permette di copiare l\'immagine: la uso dal link. «Stampa» funziona; per il PDF scaricala e caricala come file.');else await impSet(r.src,'Si stampa anche in PDF.');}
    catch(err){if(cur())impShow('',err.message);}},350);});
$('#impForm').onsubmit=async e=>{e.preventDefault();if(!impSrc)return toast('Incolla l\'indirizzo di un\'immagine o carica un file','bad');
  const name=$('#impName').value.trim()||T('Proxy importata'),qty=Math.max(1,parseInt($('#impQty').value)||1);
  const id=uid();await addToList($('#colList').value,{kind:'img',imgId:id,name,faces:[{name,png:impSrc,normal:impSrc}]},qty);
  $('#impUrl').value='';$('#impName').value='';$('#impQty').value=1;impShow('');};
function entryThumb(e){if(e.kind==='custom'){const r=S.cards.find(c=>c.id===e.cardId);return r?.thumb||r?.render||'';}return e.faces?.[0]?.normal||'';}
const CATS=[['creature',/creature|creatura/i,'Creature'],['planeswalker',/planeswalker/i,'Planeswalker'],['battle',/battle|battaglia/i,'Battaglie'],['instant',/instant|istantaneo/i,'Istantanei'],['sorcery',/sorcery|stregoneria/i,'Stregonerie'],['artifact',/artifact|artefatto/i,'Artefatti'],['enchantment',/enchantment|incantesimo/i,'Incantesimi'],['land',/\bland\b|\bterra\b/i,'Terre']];
function entryInfo(e){if(e.kind==='custom'){const d=S.cards.find(c=>c.id===e.cardId)?.data||{};return {tl:d.type||'',cmc:cmcOf(d.cost),ci:d.colors||[]};}return {tl:e.tl||'',cmc:+e.cmc||0,ci:e.ci||[]};}
function catOf(e){const tl=entryInfo(e).tl;if(/token|pedina/i.test(tl))return 'token';for(const [k,re] of CATS)if(re.test(tl))return k;return tl?'other':'unknown';}
const CATN={...Object.fromEntries(CATS.map(c=>[c[0],c[2]])),token:'Pedine',other:'Altro',unknown:'Senza tipo'};
function colKey(e){const ci=entryInfo(e).ci.filter(k=>'WUBRG'.includes(k));return ci.length===0?6:ci.length>1?5:'WUBRG'.indexOf(ci[0]);}
function deckText(l){return l.entries.map(e=>`${e.qty} ${e.kind==='sf'&&e.en?e.en:e.name}${e.kind==='sf'&&e.set?` (${String(e.set).toUpperCase()}) ${e.num||''}`.trimEnd():''}`).join('\n')+'\n';}
function refreshLists(){fillListSelects();const l=curList();if(!l)return;const n=l.entries.reduce((a,e)=>a+e.qty,0);
  const cnt={};for(const e of l.entries){const k=catOf(e);cnt[k]=(cnt[k]||0)+e.qty;}
  const order=[...CATS.map(c=>c[0]),'token','other','unknown'];
  $('#lSum').textContent=n?T('{} carte, {} diverse',n,l.entries.length)+' · '+order.filter(k=>cnt[k]).map(k=>`${T(CATN[k])} ${cnt[k]}`).join(' · '):'';
  $('#lTools').hidden=!l.entries.length;$('#lTok').textContent=`Aggiungi pedine collegate${(()=>{const have=new Set(l.entries.map(e=>e.key));const s=new Set();for(const e of l.entries)for(const t of e.tokens||[])if(!have.has('sf:'+t.id))s.add(t.id);return s.size?` (${s.size})`:'';})()}`;
  $('#lEntries').innerHTML=l.entries.length?l.entries.map((e,i)=>{const miss=e.kind==='custom'&&!S.cards.some(c=>c.id===e.cardId);
    return `<div class="ent" data-u="${esc(e.uid)}"><img src="${esc(safeUrl(entryThumb(e)))}" alt=""><div><div class="nm" data-noi18n>${esc(e.name)}</div><div class="meta">${e.kind==='sf'?`Scryfall · ${esc(String(e.set||'').toUpperCase())} ${esc(e.num||'')} ${esc(e.lang||'')}${(e.faces||[]).length>1?' · bifronte':''}`:e.kind==='img'?'Immagine importata':e.kind==='repo'?`Community · ${esc(e.set||'')}`:miss?'<span style="color:var(--bad)">Carta personale eliminata</span>':'Carta personale'}</div></div>
    <div class="q"><button type="button" class="ib" data-d="-1" aria-label="Meno">−</button><b>${toQty(e.qty)}</b><button type="button" class="ib" data-d="1" aria-label="Più">+</button><button type="button" class="ib" data-m="-1" ${i?'':'disabled'} aria-label="Su">↑</button><button type="button" class="ib" data-m="1" ${i<l.entries.length-1?'':'disabled'} aria-label="Giù">↓</button><button type="button" class="ib" data-x aria-label="Rimuovi">×</button></div></div>`;}).join('')
    :'<div class="empty">La lista è vuota. Aggiungi carte dal database Scryfall o dalle tue carte.</div>';
  if(view==='stampa')renderPrint();if(typeof renderDeck==='function')renderDeck();}
$('#lEntries').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const l=curList(),i=l.entries.findIndex(x=>x.uid===b.closest('.ent').dataset.u);if(i<0)return;
  if(b.dataset.d){const q=(+l.entries[i].qty||1)+ +b.dataset.d;if(q<1)l.entries.splice(i,1);else l.entries[i].qty=Math.min(MAXQ,q);}
  else if(b.dataset.m){const j=i+ +b.dataset.m;[l.entries[i],l.entries[j]]=[l.entries[j],l.entries[i]];}
  else if(b.hasAttribute('data-x'))l.entries.splice(i,1);
  await saveList(l);refreshLists();});
$('#lSort').onchange=async e=>{const l=curList(),how=e.target.value;e.target.value='';if(!how)return;const order=[...CATS.map(c=>c[0]),'token','other','unknown'];
  const key={name:x=>[nrm(x.name)],type:x=>[order.indexOf(catOf(x)),entryInfo(x).cmc,nrm(x.name)],color:x=>[colKey(x),entryInfo(x).cmc,nrm(x.name)],cmc:x=>[entryInfo(x).cmc,nrm(x.name)],kind:x=>[['sf','repo','img','custom'].indexOf(x.kind),nrm(x.name)]}[how];
  l.entries.sort((a,b)=>{const A=key(a),B=key(b);for(let i=0;i<A.length;i++){if(A[i]<B[i])return -1;if(A[i]>B[i])return 1;}return 0;});await saveList(l);refreshLists();};
$('#lTok').onclick=()=>addRelatedTokens(curList().id);
$('#lCopy').onclick=async()=>{try{await navigator.clipboard.writeText(deckText(curList()));toast('Decklist copiata','ok');}catch(e){download(new Blob([deckText(curList())],{type:'text/plain'}),fname(curList().name)+'.txt');}};
$('#lTxt').onclick=()=>download(new Blob([deckText(curList())],{type:'text/plain;charset=utf-8'}),fname(curList().name)+'.txt');
$('#lNew').onclick=async()=>{const n=await ask('Nome della nuova lista',T('Nuova lista'));if(!n)return;const l={id:uid(),name:n,entries:[],created:Date.now()};S.lists.push(l);S.cur=l.id;await saveList(l);refreshLists();};
$('#lRen').onclick=async()=>{const l=curList();const n=await ask('Rinomina la lista',l.name);if(!n)return;l.name=n;await saveList(l);refreshLists();};
$('#lDel').onclick=async()=>{const l=curList();if(!(await confirmBox(`Eliminare la lista «${l.name}»?`)))return;S.lists=S.lists.filter(x=>x!==l);await store.del('lists',l.id);await ensureList();refreshLists();};
$('#lClear').onclick=async()=>{const l=curList();if(!l.entries.length||!(await confirmBox(`Svuotare «${l.name}»?`,'Svuota')))return;l.entries=[];await saveList(l);refreshLists();};
function refreshMy(){fillBackSel();const q=nrm($('#myQ').value);const list=S.cards.filter(c=>!q||nrm(c.name).includes(q)).sort((a,b)=>b.updated-a.updated);
  $('#myGrid').innerHTML=list.length?list.slice(0,S.myShow||60).map(c=>`<div class="tile" data-id="${esc(c.id)}"><img src="${esc(safeUrl(c.thumb||c.render))}" alt="${esc(c.name)}" data-noi18n loading="lazy" decoding="async"><div class="tact"><button type="button" class="btn sm pri" data-act="add">+ Lista</button></div><span data-noi18n>${esc(c.name)}</span>
    <div class="row"><button type="button" class="btn sm" data-act="edit">Modifica</button><button type="button" class="btn sm ghost" data-act="dup">Duplica</button>${(c.history||[]).length?`<button type="button" class="btn sm ghost" data-act="ver" title="Versioni precedenti">↺ ${c.history.length}</button>`:''}<button type="button" class="btn sm ghost bad" data-act="del" aria-label="Elimina">×</button></div></div>`).join('')
    +(list.length>(S.myShow||60)?`<div style="grid-column:1/-1;text-align:center"><button type="button" class="btn sm" data-more>Mostra altre ${list.length-(S.myShow||60)}</button></div>`:'')
    :`<div class="empty" style="grid-column:1/-1">${S.cards.length?'Nessuna carta con questo nome.':'Nessuna carta salvata. Creane una nell\'Editor e premi «Salva».'}</div>`;}
$('#myQ').addEventListener('input',refreshMy);
$('#myGrid').addEventListener('click',async e=>{if(e.target.closest('[data-more]')){S.myShow=(S.myShow||60)+120;refreshMy();return;}const b=e.target.closest('[data-act]');if(!b)return;const rec=S.cards.find(c=>c.id===b.closest('.tile').dataset.id);if(!rec)return;const a=b.dataset.act;
  if(a==='add')addToList($('#colList').value,{kind:'custom',cardId:rec.id,name:rec.name});
  if(a==='edit'){if(dirty&&C.id!==rec.id&&!(await confirmBox('Scartare le modifiche nell\'editor?','Apri')))return;C=mergeCard(clone(rec.data));C.id=rec.id;dirty=false;fillForm();histReset();requestRender();saveDraft();go('editor');}
  if(a==='ver'){const m=modal(`<h3>${esc(T('Versioni di «{}»',rec.name))}</h3><p class="small mute">Le ultime ${rec.history.length} versioni salvate. «Apri» la carica nell'editor: salvandola diventa la versione attuale (e quella attuale finisce qui).</p>
      <div class="grid sm">${rec.history.map((v,i)=>`<div class="tile"><img src="${esc(safeUrl(v.thumb))}" alt=""><span>${new Date(+v.at||0).toLocaleString(LANG==='en'?'en-GB':'it-IT',{dateStyle:'short',timeStyle:'short'})}</span><button type="button" class="btn sm" data-v="${i}">Apri</button></div>`).join('')}</div>`,{wide:true});
    m.el.addEventListener('click',async ev=>{const bb=ev.target.closest('[data-v]');if(!bb)return;if(dirty&&!(await confirmBox('Scartare le modifiche nell\'editor?','Apri')))return;const d=clone(rec.history[+bb.dataset.v].data);for(const k of ['art','watermark','setSymbol','overlay'])if(d[k]==='@same')d[k]=rec.data[k];
      C=mergeCard(d);C.id=rec.id;dirty=true;fillForm();histReset();requestRender();saveDraft();m.close();go('editor');toast('Versione aperta: premi «Salva» per renderla quella attuale.');});}
  if(a==='dup'){const n={...clone(rec),id:uid(),name:rec.name+' (copia)',updated:Date.now()};n.data.id=n.id;n.data.name=n.name;await store.put('cards',n);S.cards.unshift(n);refreshMy();}
  if(a==='del'){if(!(await confirmBox(`Eliminare «${rec.name}» dalla collezione?`)))return;await store.del('cards',rec.id);S.cards=S.cards.filter(c=>c!==rec);for(const st of S.sets)if(st.cards.includes(rec.id)){st.cards=st.cards.filter(id=>id!==rec.id);await saveSet(st);}
    for(const c of S.cards)if(c.data?.backId===rec.id){c.data.backId='';c.updated=Date.now();await store.put('cards',c);}if(C.backId===rec.id){C.backId='';saveDraft();}if(C.id===rec.id){C.id=null;updateState();}refreshMy();refreshLists();}});
async function fontRecs(){return (await store.all('kv').catch(()=>[])).filter(k=>k.id.startsWith('font:')&&k.buf).map(k=>({name:k.name,data:b64(k.buf)}));}
async function addFonts(list){let n=0;for(const f of Array.isArray(list)?list:[]){const name=str(f?.name,100).replace(/[^\p{L}\p{N} _-]/gu,'').trim();if(!name||S.fonts.includes(name)||BASEFONTS.includes(name))continue;
  try{const buf=unb64(f.data);const ff=new FontFace(name,buf);await ff.load();document.fonts.add(ff);S.fonts.push(name);await store.put('kv',{id:'font:'+name,name,buf});n++;}catch(e){}}if(n){fillFonts();requestRender();}return n;}
$('#bkExp').onclick=async()=>download(new Blob([JSON.stringify({app:'forgia',v:2,date:new Date().toString(),cards:S.cards,lists:S.lists,presets:[...PRESETS.values()],sets:S.sets,repos:S.repos,
  fonts:await fontRecs(),back:{img:S.backImg||'',design:S.backDesign||null},print:S.print,prefs:S.prefs})],{type:'application/json'}),'manaforge-studio-backup.json');
$('#bkImp').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;let j;try{j=JSON.parse(await readFile(f,'text'));if(!isObj(j)||j.app!=='forgia')throw 0;}catch(err){return toast('File di backup non valido','bad');}
  try{const cards=cleanAll(j.cards,cleanCard),lists=cleanAll(j.lists,cleanList),presets=cleanAll(j.presets,cleanPreset),sets=cleanAll(j.sets,cleanSet);
  for(const c of cards){await store.put('cards',c);const i=S.cards.findIndex(x=>x.id===c.id);if(i>=0)S.cards[i]=c;else S.cards.push(c);}
  for(const l of lists){await store.put('lists',l);const i=S.lists.findIndex(x=>x.id===l.id);if(i>=0)S.lists[i]=l;else S.lists.push(l);}
  for(const p of presets){await store.put('kv',p);PRESETS.set(p.id,p);}
  for(const st of sets){await store.put('kv',st);const i=S.sets.findIndex(x=>x.id===st.id);if(i>=0)S.sets[i]=st;else S.sets.push(st);}
  const repos=cleanAll(j.repos,cleanRepo);if(repos.length){for(const r of repos)if(!S.repos.some(x=>x.url===r.url))S.repos.push(r);await saveRepos();}
  const nf=await addFonts(j.fonts);
  if(isObj(j.back)&&dataImg(j.back.img)&&!S.backImg){S.backImg=j.back.img;S.backDesign=isObj(j.back.design)?j.back.design:null;await store.put('kv',{id:'backimg',v:S.backImg,design:S.backDesign}).catch(()=>{});}
  if(isObj(j.prefs)&&typeof j.prefs.lang==='string'&&/^[a-z]{0,3}$/.test(j.prefs.lang)){S.prefs.lang=j.prefs.lang;await store.put('kv',{id:'prefs',v:S.prefs}).catch(()=>{});$('#sfLang').value=S.prefs.lang;}
  if(isObj(j.print)){const P=j.print;for(const k of Object.keys(S.print))if(['string','number','boolean'].includes(typeof P[k]))S.print[k]=typeof P[k]==='string'?P[k].slice(0,20):P[k];await store.put('kv',{id:'print',v:S.print}).catch(()=>{});}
  await ensureList();fillPresets();refreshMy();refreshLists();requestRender();if(view==='set')renderSets();if(view==='community')renderRepos();
  toast(T('Importate {} carte, {} liste e {} preset',cards.length,lists.length,presets.length)+(nf?T(' · {} font',nf):''),'ok');}catch(err){toast('Importazione del backup non riuscita: '+(err.message||err),'bad');}};
