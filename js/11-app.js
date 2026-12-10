'use strict';
/* ---------------- app installabile, aggiornamenti, informazioni ---------------- */
let installEvt=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvt=e;$('#installBtn').hidden=false;});
addEventListener('appinstalled',()=>{$('#installBtn').hidden=true;toast('App installata','ok');});
$('#installBtn').onclick=async()=>{if(!installEvt)return;installEvt.prompt();await installEvt.userChoice.catch(()=>{});installEvt=null;$('#installBtn').hidden=true;};
if('serviceWorker' in navigator&&(location.protocol==='https:'||/^(localhost|127\.0\.0\.1)$/.test(location.hostname))){
  const had=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').catch(()=>{});
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had)toast('È disponibile una nuova versione di ManaForge Studio.','ok',{label:'Ricarica',fn:()=>location.reload()});});}
$('#langBtn').textContent=LANG==='en'?'IT':'EN';$('#langBtn').title=LANG==='en'?'Passa all\'italiano':'Switch to English';$('#langBtn').onclick=()=>setLang(LANG==='en'?'it':'en');
$('#infoBtn').onclick=async()=>{let st='';try{const e=await navigator.storage?.estimate?.();const p=await navigator.storage?.persisted?.();if(e)st=T('Spazio usato: {} MB',(e.usage/1048576).toFixed(1))+(p?T(' · archivio protetto dalla pulizia automatica del browser'):'');}catch(e){}
  modal(`<h3>ManaForge Studio 1.1</h3>
    <p>Crea carte Magic personalizzate, cerca nel database di Scryfall e nei repository della community, organizza le liste e stampa i proxy.</p>
    <h3 style="font-size:15px;margin-top:14px">Scorciatoie</h3>
    <p class="small" style="margin:0">Ctrl+S salva la carta · Ctrl+Z / Ctrl+Y annulla e ripristina · Ctrl+V incolla un'immagine come illustrazione (nell'editor) o come proxy (nelle liste) · rotella del mouse sull'illustrazione per lo zoom.</p>
    <h3 style="font-size:15px;margin-top:14px">Installazione</h3>
    <p class="small" style="margin:0">Su Chrome ed Edge usa «Installa l'app» in alto. Su iPhone e iPad: in Safari tocca Condividi, poi «Aggiungi alla schermata Home». L'app funziona anche offline; le immagini già viste restano in memoria.</p>
    <h3 style="font-size:15px;margin-top:14px">Dati</h3>
    <p class="small" style="margin:0">Tutto resta nel browser di questo dispositivo. ${esc(st)}</p>
    <p class="mute small" style="margin-top:14px">Codice con licenza MIT · <a href="https://github.com/clomazzo/manaforge-studio" target="_blank" rel="noopener" style="color:var(--acc2)">github.com/clomazzo/manaforge-studio</a><br>Dati e immagini delle carte da Scryfall. Magic: The Gathering è un marchio di Wizards of the Coast; questa app non è affiliata né approvata da Wizards of the Coast. I proxy sono per uso personale.</p>`);};
/* ---------------- navigazione e avvio ---------------- */
let view='editor';
function go(v){location.hash=v;}
function route(){if(location.hash.startsWith('#share=')){const code=location.hash.slice(7);history.replaceState(null,'',location.pathname+location.search+'#collezione');setTimeout(()=>openShared(code),0);}
  const VIEWS=['editor','scryfall','community','collezione','set','stampa'];let h=location.hash.slice(1);try{h=decodeURIComponent(h);}catch(e){}let v=h.toLowerCase().split(/[?#&/]/)[0]||'editor';if(!VIEWS.includes(v))v='editor';view=v;
  if(location.hash&&location.hash!=='#'+v&&!location.hash.startsWith('#share='))history.replaceState(null,'',location.pathname+location.search+'#'+v);
  $$('.view').forEach(s=>s.classList.toggle('on',s.id==='v-'+view));$$('nav a').forEach(a=>a.classList.toggle('on',a.dataset.v===view));
  if(view==='stampa')renderPrint();if(view==='community')renderRepos();if(view==='set')renderSets();if(view==='collezione'){refreshMy();refreshLists();}if(view==='editor')requestRender();}
addEventListener('hashchange',route);
(async()=>{
  $('#fileWarn').hidden=!isFile;
  route();fillFonts();fillForm();requestRender();
  await store.open();
  try{for(const k of (await store.all('kv'))){if(k.id==='draft'&&k.card)C=mergeCard(k.card);if(k.id==='print')Object.assign(S.print,k.v);if(k.id==='prefs')Object.assign(S.prefs,k.v);if(k.id==='backimg'){S.backImg=k.v||'';S.backDesign=k.design||null;}if(k.id==='cur')S.cur=k.v;
    if(k.id.startsWith('preset:'))PRESETS.set(k.id,k);
    if(k.id.startsWith('set:')){const st=cleanSet(k);if(st)S.sets.push(st);}
    if(k.id==='repos'&&Array.isArray(k.list)){S.repos=k.list;S.reposAt=k.at||0;}if(k.id==='tomb')S.tomb=k.v||{};if(k.id==='synch')SYNC.h=k.h;if(k.id==='syncbase'&&isObj(k.v)&&isObj(k.v.ids))SYNC.base={ids:k.v.ids,lists:isObj(k.v.lists)?k.v.lists:{}};
    if(k.id.startsWith('font:')){try{const ff=new FontFace(k.name,k.buf);await ff.load();document.fonts.add(ff);S.fonts.push(k.name);}catch(e){}}}}catch(e){}
  S.cards=await store.all('cards').catch(()=>[]);S.lists=await store.all('lists').catch(()=>[]);S.lists.sort((a,b)=>(a.created||0)-(b.created||0));
  await ensureList();
  if(C.id){const r=S.cards.find(c=>c.id===C.id);dirty=!r||JSON.stringify(r.data)!==JSON.stringify(C);}
  fillFonts();fillForm();histReset();refreshMy();refreshLists();route();$('#sfLang').value=S.prefs.lang||'';
  document.fonts.ready.then(requestRender);document.fonts.addEventListener?.('loadingdone',requestRender);
  syncStart();
  (async()=>{for(const r of S.cards)if(!r.thumb&&r.render){r.thumb=await makeThumb(r.render);await store.raw('cards',r).catch(()=>{});}refreshMy();refreshLists();})();
  try{if(S.cards.length&&navigator.storage?.persist&&!(await navigator.storage.persisted()))navigator.storage.persist();}catch(e){}
  document.documentElement.dataset.ready='1';
  [...new Set(['Cinzel','Crimson Pro',C.nameFont,C.textFont])].forEach(f=>{document.fonts.load(F(f,700,40));document.fonts.load(F(f,400,30,true));document.fonts.load(F(f,400,30));});
})();
