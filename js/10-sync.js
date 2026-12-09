'use strict';
/* ---------------- sincronizzazione tramite file ---------------- */
const SYNC={h:null,on:false,t:0,busy:false,last:0,err:''};
S.tomb={};S.reposAt=0;
const fsOK='showSaveFilePicker' in window;
function syncTouch(s,id,deleted){if(s==='kv'&&!/^(preset:|set:|repos$)/.test(id))return;if(!['cards','lists','kv'].includes(s))return;
  if(deleted&&(s!=='kv'||/^(preset:|set:)/.test(id))){S.tomb[id]=Date.now();store.raw('kv',{id:'tomb',v:S.tomb}).catch(()=>{});}
  if(SYNC.on){clearTimeout(SYNC.t);SYNC.t=setTimeout(syncNow,1500);}}
function mergeArr(local,remote,tomb){const m=new Map(local.map(i=>[i.id,i])),changed=[];
  for(const r of remote||[]){if(!r||!r.id||(tomb[r.id]||0)>=(r.updated||0))continue;const l=m.get(r.id);if(!l||(r.updated||0)>(l.updated||0)){m.set(r.id,r);changed.push(r);}}
  const removed=[];for(const [id,ts] of Object.entries(tomb))if(m.has(id)&&(m.get(id).updated||0)<=ts){m.delete(id);removed.push(id);}
  return {arr:[...m.values()],changed,removed};}
function syncStatus(msg){const st=$('#syncStatus');if(!st)return;
  st.textContent=msg||(!fsOK?'Disponibile su Chrome ed Edge da computer; altrove usa il backup.':SYNC.on?T('Collegata a «{}»',SYNC.h.name)+(SYNC.last?T(' · ultima sincronizzazione alle {}',new Date(SYNC.last).toLocaleTimeString(LANG==='en'?'en-GB':'it-IT',{hour:'2-digit',minute:'2-digit'})):''):SYNC.h?'In pausa: serve il tuo permesso per riprendere.':'Non attiva.');
  $('#syncLink').hidden=!fsOK||!!SYNC.h;$('#syncResume').hidden=!SYNC.h||SYNC.on;$('#syncNow').hidden=!SYNC.on;$('#syncOff').hidden=!SYNC.h;}
async function syncNow(){if(!SYNC.h||!SYNC.on||SYNC.busy)return;SYNC.busy=true;
  try{const f=await SYNC.h.getFile();let rem=null;if(f.size){try{rem=JSON.parse(await f.text());}catch(e){throw new Error('il file non contiene dati di ManaForge Studio');}}
    let touched=false;
    if(rem){if(rem.kind!=='sync'||rem.app!=='manaforge')throw new Error('il file non è un file di sincronizzazione di ManaForge Studio');
      for(const [k,v] of Object.entries(rem.tomb||{}))S.tomb[k]=Math.max(S.tomb[k]||0,v);
      const c=mergeArr(S.cards,rem.cards,S.tomb),l=mergeArr(S.lists,rem.lists,S.tomb),p=mergeArr([...PRESETS.values()],rem.presets,S.tomb),st=mergeArr(S.sets,rem.sets,S.tomb);S.sets=st.arr;for(const x of st.changed)await store.raw('kv',x);for(const id of st.removed)await store.rawDel('kv',id);
      S.cards=c.arr;S.lists=l.arr;PRESETS.clear();p.arr.forEach(x=>PRESETS.set(x.id,x));
      for(const x of c.changed)await store.raw('cards',x);for(const x of l.changed)await store.raw('lists',x);for(const x of p.changed)await store.raw('kv',x);
      for(const id of c.removed)await store.rawDel('cards',id);for(const id of l.removed)await store.rawDel('lists',id);for(const id of p.removed)await store.rawDel('kv',id);
      if(rem.repos&&(rem.repos.at||0)>(S.reposAt||0)){S.repos=rem.repos.list||[];S.reposAt=rem.repos.at;await store.raw('kv',{id:'repos',list:S.repos,at:S.reposAt});touched=true;}
      await store.raw('kv',{id:'tomb',v:S.tomb});
      touched=touched||st.changed.length+st.removed.length+c.changed.length+l.changed.length+p.changed.length+c.removed.length+l.removed.length+p.removed.length>0;
      if(touched){await ensureList();refreshMy();refreshLists();fillPresets();if(view==='set')renderSets();if(view==='community')renderRepos();}}
    const w=await SYNC.h.createWritable();await w.write(JSON.stringify({app:'manaforge',kind:'sync',v:1,at:Date.now(),cards:S.cards,lists:S.lists,presets:[...PRESETS.values()],sets:S.sets,repos:{at:S.reposAt||0,list:S.repos},tomb:S.tomb}));await w.close();
    SYNC.last=Date.now();syncStatus();if(touched)toast('Sincronizzazione: arrivate modifiche da un altro dispositivo','ok');}
  catch(e){syncStatus('Errore di sincronizzazione: '+e.message);}
  finally{SYNC.busy=false;}}
$('#syncLink').onclick=async()=>{try{const h=await window.showSaveFilePicker({suggestedName:'manaforge-sync.json',types:[{description:'Sincronizzazione ManaForge',accept:{'application/json':['.json']}}]});
  SYNC.h=h;SYNC.on=true;await store.raw('kv',{id:'synch',h});syncStatus();await syncNow();toast('Sincronizzazione attiva','ok');}catch(e){if(e.name!=='AbortError')toast('Non riesco a collegare il file: '+e.message,'bad');}};
$('#syncResume').onclick=async()=>{try{if(await SYNC.h.requestPermission({mode:'readwrite'})==='granted'){SYNC.on=true;syncStatus();syncNow();}}catch(e){toast('Permesso non concesso','bad');}};
$('#syncNow').onclick=()=>syncNow();
$('#syncOff').onclick=async()=>{if(!(await confirmBox('Scollegare il file di sincronizzazione? I dati restano sia qui sia nel file.','Scollega')))return;SYNC.h=null;SYNC.on=false;await store.rawDel('kv','synch');syncStatus();};
window.ManaForge={version:'1.1.0',syncWith:async h=>{SYNC.h=h;SYNC.on=true;await syncNow();return $('#syncStatus').textContent;}};
async function syncStart(){syncStatus();if(!SYNC.h)return;try{if(await SYNC.h.queryPermission({mode:'readwrite'})==='granted'){SYNC.on=true;syncStatus();syncNow();}}catch(e){}syncStatus();}
setInterval(()=>{if(SYNC.on&&document.visibilityState==='visible')syncNow();},60000);
addEventListener('focus',()=>{if(SYNC.on)syncNow();});
