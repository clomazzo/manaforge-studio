'use strict';
/* ---------------- sincronizzazione tramite file ---------------- */
const SYNC={h:null,on:false,t:0,busy:false,last:0,err:'',dirty:true,mod:0,fonts:null,base:{ids:{},lists:{}},conflicts:[]};
S.tomb={};S.reposAt=0;
const fsOK='showSaveFilePicker' in window;
const TOMB_DAYS=365;
function syncTouch(s,id,deleted){if(s==='kv'&&!/^(preset:|set:|repos$|font:)/.test(id))return;if(!['cards','lists','kv'].includes(s))return;
  if(s==='kv'&&id.startsWith('font:'))SYNC.fonts=null;
  if(deleted&&(s!=='kv'||/^(preset:|set:)/.test(id))){S.tomb[id]=Date.now();store.raw('kv',{id:'tomb',v:S.tomb}).catch(()=>{});}
  SYNC.dirty=true;if(SYNC.on){clearTimeout(SYNC.t);SYNC.t=setTimeout(syncNow,1500);}}
/* unione: vince la versione più recente; se l'elemento è cambiato su entrambi i dispositivi dall'ultima
   sincronizzazione (stato ricordato in SYNC.base), resolve() può fondere le due versioni invece di scartarne una */
function mergeArr(local,remote,tomb,resolve){const m=new Map(local.map(i=>[i.id,i])),changed=[];
  for(const r of remote||[]){if(!r||!r.id||(tomb[r.id]||0)>=(r.updated||0))continue;const l=m.get(r.id);
    if(!l){m.set(r.id,r);changed.push(r);continue;}
    const lu=l.updated||0,ru=r.updated||0,b=SYNC.base.ids[r.id]||0;if(lu===ru)continue;
    if(resolve&&lu>b&&ru>b){const x=resolve(l,r);if(x){x.updated=Math.max(Date.now(),lu,ru)+1;m.set(r.id,x);changed.push(x);continue;}}
    if(ru>lu){m.set(r.id,r);changed.push(r);}}
  const removed=[];for(const [id,ts] of Object.entries(tomb))if(m.has(id)&&(m.get(id).updated||0)<=ts){m.delete(id);removed.push(id);}
  return {arr:[...m.values()],changed,removed};}
function syncStatus(msg){const st=$('#syncStatus');if(!st)return;
  st.textContent=msg||(!fsOK?'Disponibile su Chrome ed Edge da computer; altrove usa il backup.':SYNC.on?T('Collegata a «{}»',SYNC.h.name)+(SYNC.last?T(' · ultima sincronizzazione alle {}',new Date(SYNC.last).toLocaleTimeString(LANG==='en'?'en-GB':'it-IT',{hour:'2-digit',minute:'2-digit'})):''):SYNC.h?'In pausa: serve il tuo permesso per riprendere.':'Non attiva.');
  $('#syncLink').hidden=!fsOK||!!SYNC.h;$('#syncResume').hidden=!SYNC.h||SYNC.on;$('#syncNow').hidden=!SYNC.on;$('#syncOff').hidden=!SYNC.h;}
/* carta modificata su due dispositivi: resta la più recente, l'altra va tra le versioni precedenti */
function resolveCard(l,r){const [w,lo]=(r.updated||0)>(l.updated||0)?[r,l]:[l,r];const hist=Array.isArray(w.history)?w.history:[];
  if(canon(w.data)===canon(lo.data)||hist.some(v=>v.at===lo.updated))return null;
  SYNC.conflicts.push(w.name);return {...w,history:[{at:lo.updated||0,data:clone(lo.data),thumb:lo.thumb||''},...hist].slice(0,15)};}
/* lista modificata su due dispositivi: le carte aggiunte da una parte o dall'altra si uniscono,
   quelle tolte da una parte (presenti all'ultima sincronizzazione) restano tolte */
function resolveList(l,r){const [w,lo]=(r.updated||0)>(l.updated||0)?[r,l]:[l,r];const base=new Set(SYNC.base.lists[w.id]||[]);
  const wk=new Set(w.entries.map(e=>e.key)),lk=new Set(lo.entries.map(e=>e.key));
  const add=lo.entries.filter(e=>!wk.has(e.key)&&!base.has(e.key)),drop=w.entries.filter(e=>base.has(e.key)&&!lk.has(e.key));
  if(!add.length&&!drop.length)return null;const dk=new Set(drop.map(e=>e.key));
  return {...w,entries:[...w.entries.filter(e=>!dk.has(e.key)),...add]};}
const DEFNAMES=['Da stampare','To print'];
async function syncFonts(){return SYNC.fonts||(SYNC.fonts=await fontRecs());}
async function syncNow(){if(!SYNC.h||!SYNC.on||SYNC.busy)return;SYNC.busy=true;
  try{const f=await SYNC.h.getFile();
    /* niente di nuovo né qui né nel file: non serve né leggerlo né riscriverlo */
    if(!SYNC.dirty&&SYNC.mod&&f.lastModified===SYNC.mod){SYNC.last=Date.now();syncStatus();return;}
    SYNC.dirty=false;let rem=null;
    if(f.size){try{rem=JSON.parse(await f.text());}catch(e){throw new Error('il file non contiene dati di ManaForge Studio');}if(!isObj(rem))throw new Error('il file non è un file di sincronizzazione di ManaForge Studio');}
    let touched=false;const cut=Date.now()-TOMB_DAYS*864e5;
    if(rem){if(!isObj(rem)||rem.kind!=='sync'||rem.app!=='manaforge')throw new Error('il file non è un file di sincronizzazione di ManaForge Studio');
      for(const [k,v] of Object.entries(isObj(rem.tomb)?rem.tomb:{}))if(okId(k)&&num(v)>cut)S.tomb[k]=Math.max(S.tomb[k]||0,num(v));
      SYNC.conflicts=[];const c=mergeArr(S.cards,cleanAll(rem.cards,cleanCard),S.tomb,resolveCard),l=mergeArr(S.lists,cleanAll(rem.lists,cleanList),S.tomb,resolveList),p=mergeArr([...PRESETS.values()],cleanAll(rem.presets,cleanPreset),S.tomb),st=mergeArr(S.sets,cleanAll(rem.sets,cleanSet),S.tomb);
      S.sets=st.arr;for(const x of st.changed)await store.raw('kv',x);for(const id of st.removed)await store.rawDel('kv',id);
      S.cards=c.arr;S.lists=l.arr;PRESETS.clear();p.arr.forEach(x=>PRESETS.set(x.id,x));
      for(const x of c.changed)await store.raw('cards',x);for(const x of l.changed)await store.raw('lists',x);for(const x of p.changed)await store.raw('kv',x);
      for(const id of c.removed)await store.rawDel('cards',id);for(const id of l.removed)await store.rawDel('lists',id);for(const id of p.removed)await store.rawDel('kv',id);
      const rr=isObj(rem.repos)?rem.repos:{};if(num(rr.at)>(S.reposAt||0)){S.repos=cleanAll(rr.list,cleanRepo);S.reposAt=num(rr.at);await store.raw('kv',{id:'repos',list:S.repos,at:S.reposAt});touched=true;}
      if(await addFonts(rem.fonts))touched=true;
      touched=touched||st.changed.length+st.removed.length+c.changed.length+l.changed.length+p.changed.length+c.removed.length+l.removed.length+p.removed.length>0;
      /* liste predefinite vuote create da ogni dispositivo prima di sincronizzarsi: ne resta una */
      const dups=S.lists.filter(x=>!x.entries.length&&DEFNAMES.includes(x.name)).sort((a,b)=>(a.id==='default'?-1:b.id==='default'?1:(a.created||0)-(b.created||0)));
      for(const x of dups.slice(1)){S.lists=S.lists.filter(y=>y!==x);await store.del('lists',x.id);if(S.cur===x.id)S.cur=dups[0].id;touched=true;}
      if(touched){await ensureList();refreshMy();refreshLists();fillPresets();if(view==='set')renderSets();if(view==='community')renderRepos();}}
    for(const k of Object.keys(S.tomb))if(!(S.tomb[k]>cut))delete S.tomb[k];
    await store.raw('kv',{id:'tomb',v:S.tomb});
    /* contenuto canonico (record ordinati per id, chiavi ordinate): due dispositivi con gli stessi dati producono lo stesso file e non se lo riscrivono a vicenda */
    const byId=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
    const data={app:'manaforge',kind:'sync',v:1,at:0,cards:cleanAll(S.cards,cleanCard).sort(byId),lists:cleanAll(S.lists,cleanList).sort(byId),presets:cleanAll([...PRESETS.values()],cleanPreset).sort(byId),sets:cleanAll(S.sets,cleanSet).sort(byId),repos:{at:S.reposAt||0,list:cleanAll(S.repos,cleanRepo)},tomb:S.tomb,fonts:await syncFonts()};
    if(!rem||canon({...rem,at:0})!==canon(data)){data.at=Date.now();const w=await SYNC.h.createWritable();await w.write(JSON.stringify(data));await w.close();SYNC.mod=(await SYNC.h.getFile()).lastModified;}
    else SYNC.mod=f.lastModified;
    /* stato condiviso con il file: serve a riconoscere le modifiche fatte su entrambi i lati alla prossima sincronizzazione */
    SYNC.base={ids:Object.fromEntries([...data.cards,...data.lists,...data.presets,...data.sets].map(x=>[x.id,x.updated||0])),lists:Object.fromEntries(data.lists.map(x=>[x.id,x.entries.map(e=>e.key)]))};
    await store.raw('kv',{id:'syncbase',v:SYNC.base}).catch(()=>{});
    SYNC.last=Date.now();syncStatus();if(touched)toast('Sincronizzazione: arrivate modifiche da un altro dispositivo','ok');
    if(SYNC.conflicts.length)toast(T('Modificate su due dispositivi: {}. La versione meno recente è tra le versioni precedenti della carta (↺).',[...new Set(SYNC.conflicts)].join(', ')),'',{label:T('Vedi'),fn:()=>go('collezione')});}
  catch(e){SYNC.dirty=true;syncStatus('Errore di sincronizzazione: '+e.message);}
  finally{SYNC.busy=false;}}
$('#syncLink').onclick=async()=>{try{const h=await window.showSaveFilePicker({suggestedName:'manaforge-sync.json',types:[{description:'Sincronizzazione ManaForge',accept:{'application/json':['.json']}}]});
  SYNC.h=h;SYNC.on=true;SYNC.dirty=true;SYNC.mod=0;SYNC.base={ids:{},lists:{}};await store.raw('kv',{id:'synch',h});syncStatus();await syncNow();toast('Sincronizzazione attiva','ok');}catch(e){if(e.name!=='AbortError')toast('Non riesco a collegare il file: '+e.message,'bad');}};
$('#syncResume').onclick=async()=>{try{if(await SYNC.h.requestPermission({mode:'readwrite'})==='granted'){SYNC.on=true;syncStatus();syncNow();}else toast('Permesso non concesso: la sincronizzazione resta in pausa.','bad');}catch(e){toast('Permesso non concesso: la sincronizzazione resta in pausa.','bad');}};
$('#syncNow').onclick=()=>syncNow();
$('#syncOff').onclick=async()=>{if(!(await confirmBox('Scollegare il file di sincronizzazione? I dati restano sia qui sia nel file.','Scollega')))return;SYNC.h=null;SYNC.on=false;await store.rawDel('kv','synch');syncStatus();};
window.ManaForge={version:'1.3.0',syncWith:async h=>{SYNC.h=h;SYNC.on=true;SYNC.dirty=true;SYNC.mod=0;SYNC.base={ids:{},lists:{}};await syncNow();return $('#syncStatus').textContent;}};
async function syncStart(){syncStatus();if(!SYNC.h)return;try{if(await SYNC.h.queryPermission({mode:'readwrite'})==='granted'){SYNC.on=true;syncStatus();syncNow();}}catch(e){}syncStatus();}
setInterval(()=>{if(SYNC.on&&document.visibilityState==='visible')syncNow();},60000);
addEventListener('focus',()=>{if(SYNC.on)syncNow();});
