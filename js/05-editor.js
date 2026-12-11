'use strict';
/* ---------------- stato app ---------------- */
let C=DEF();
const S={prefs:{lang:''},cards:[],lists:[],cur:null,sf:[],sfNext:null,print:{paper:'A4',land:false,scale:100,gap:0,margin:5,marks:true,black:false,backs:true,duplex:false,flip:'long',backMode:'none',bx:0,by:0},backImg:'',fonts:[]};
const cv=$('#cv'),ctx=cv.getContext('2d');
let rq=0;function requestRender(){if(rq)return;rq=requestAnimationFrame(()=>{rq=0;try{renderCard(ctx,C,true);if(posEdit)drawPosOverlay(ctx);}catch(e){console.error(e);}});}
let draftT=0;function saveDraft(){clearTimeout(draftT);draftT=setTimeout(()=>store.put('kv',{id:'draft',card:C}).catch(()=>{}),700);}
/* ---------------- editor: form ---------------- */
const BASEFONTS=['Cinzel','Marcellus SC','Spectral SC','Alegreya Sans SC','Crimson Pro','EB Garamond','Inter'];
function fillFonts(){const all=[...BASEFONTS,...S.fonts];$$('.fontSel').forEach(s=>{s.dataset.noi18n='';s.innerHTML=all.map(f=>`<option>${esc(f)}</option>`).join('');s.value=getPath(C,s.dataset.k);});}
const getPath=(o,p)=>p.split('.').reduce((a,k)=>a==null?a:a[k],o);
function setPath(o,p,v){const k=p.split('.');let t=o;for(let i=0;i<k.length-1;i++)t=t[k[i]];t[k[k.length-1]]=v;}
const fmtO=(k,v)=>/artZoom$/.test(k)?(+v).toFixed(2)+'×':k==='boxAlpha'||k==='wmAlpha'?Math.round(v*100)+'%':k==='artZoom'||k==='nameScale'?(+v).toFixed(2)+'×':k==='textMax'?v+'px':(+v).toFixed(2);
function syncOut(){$$('output[data-o]').forEach(o=>{o.textContent=fmtO(o.dataset.o,getPath(C,o.dataset.o));});}
function fillForm(){
  $$('#edForm [data-k]').forEach(el=>{const v=getPath(C,el.dataset.k);if(el.type==='checkbox')el.checked=!!v;else el.value=v??'';});
  $$('#chips input').forEach(i=>i.checked=C.colors.includes(i.value));
  fillBackSel();renderDyn();renderOv();syncOut();updateLay();updateState();fillPresets();}
function fillBackSel(){const s=$('#backSel');s.dataset.noi18n='';s.innerHTML='<option value="">'+esc(T('Nessuno'))+'</option>'+S.cards.filter(c=>c.id!==C.id).map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');s.value=S.cards.some(c=>c.id===C.backId)?C.backId:'';}
function updateLay(){$$('#edForm [data-lay]').forEach(el=>{el.hidden=!el.dataset.lay.split(' ').includes(C.layout);});}
function changed(k){requestRender();saveDraft();if(k==='layout'){updateLay();const pr=activePreset(C);if(pr)renderPos(pr);}syncOut();markDirty();histLater();}
/* annulla / ripristina: istantanee leggere (le stringhe, anche le immagini, non vengono duplicate) */
const HIST={st:[],i:-1,lock:false,t:0};
function snap(o){if(Array.isArray(o))return o.map(snap);if(o&&typeof o==='object'){const r={};for(const k in o)r[k]=snap(o[k]);return r;}return o;}
function histPush(){HIST.t=0;if(HIST.lock)return;const cur=JSON.stringify({...C,art:C.art.length,overlay:0,watermark:0,setSymbol:0});if(HIST.last===cur&&HIST.st.length)return;HIST.last=cur;
  HIST.st=HIST.st.slice(0,HIST.i+1);HIST.st.push(snap(C));if(HIST.st.length>100)HIST.st.shift();HIST.i=HIST.st.length-1;updUndo();}
function histLater(){if(HIST.lock)return;clearTimeout(HIST.t);HIST.t=setTimeout(histPush,400);}
function histReset(){clearTimeout(HIST.t);HIST.t=0;HIST.st=[snap(C)];HIST.i=0;HIST.last=null;updUndo();}
function histGo(d){if(HIST.t){clearTimeout(HIST.t);histPush();}const j=HIST.i+d;if(j<0||j>=HIST.st.length)return;HIST.i=j;HIST.lock=true;const id=C.id;C=mergeCard(snap(HIST.st[j]));C.id=id;
  fillForm();requestRender();saveDraft();markDirty();HIST.lock=false;HIST.last=null;updUndo();}
function updUndo(){const u=$('#eUndo'),r=$('#eRedo');if(u){u.disabled=HIST.i<=0&&!HIST.t;r.disabled=HIST.i>=HIST.st.length-1;}}
let dirty=false;function markDirty(){dirty=true;updateState();}
function updateState(){$('#edState').textContent=C.id?(dirty?'Modifiche non salvate':'Salvata nella collezione'):'Non ancora salvata';}
$('#edForm').addEventListener('submit',e=>e.preventDefault());
$('#edForm').addEventListener('input',e=>{const el=e.target;
  if(el.dataset.ab!=null){C.abilities[+el.dataset.ab][el.dataset.f]=el.value;return changed();}
  if(el.dataset.ch!=null){C.chapters[+el.dataset.ch][el.dataset.f]=el.value;return changed();}
  if(el.dataset.cl!=null){C.levels[+el.dataset.cl][el.dataset.f]=el.value;return changed();}
  if(el.dataset.lv!=null){C.lvl[+el.dataset.lv][el.dataset.f]=el.value;return changed();}
  if(el.closest('#chips')){C.colors=$$('#chips input').filter(i=>i.checked).map(i=>i.value);return changed();}
  if(el.dataset.ov){C.ov[el.dataset.ov]=el.value;renderOv();return changed();}
  const k=el.dataset.k;if(!k)return;
  let v=el.type==='checkbox'?el.checked:el.type==='range'?parseFloat(el.value):el.type==='number'?(el.value===''?'':parseFloat(el.value)):el.value;
  setPath(C,k,v);if(k==='nameFont'||k==='textFont')document.fonts.load(F(v,700,40)).then(requestRender).catch(()=>{});changed(k);});
$('#chips').innerHTML=['W','U','B','R','G'].map(k=>`<label class="chip" title="${{W:'Bianco',U:'Blu',B:'Nero',R:'Rosso',G:'Verde'}[k]}"><input type="checkbox" value="${k}"><b style="background:${SYMC[k]}">${k}</b></label>`).join('');
const SYMS=['W','U','B','R','G','C','X','1','2','3','4','T','Q','E','S','W/U','U/B','B/R','R/G','G/W','W/P','2/W'];
$('#symPal').innerHTML=SYMS.map(s=>`<button type="button" data-ins="{${s}}">${s}</button>`).join('');
let lastField=null;$('#edForm').addEventListener('focusin',e=>{if(e.target.matches('textarea, input.in:not([type=number])'))lastField=e.target;});
$('#symPal').addEventListener('mousedown',e=>e.preventDefault());
$('#symPal').addEventListener('click',e=>{const b=e.target.closest('[data-ins]');if(!b)return;const f=lastField||$('[data-k=rules]');const s=f.selectionStart??f.value.length,en=f.selectionEnd??s;
  f.value=f.value.slice(0,s)+b.dataset.ins+f.value.slice(en);f.focus();f.selectionStart=f.selectionEnd=s+b.dataset.ins.length;f.dispatchEvent(new Event('input',{bubbles:true}));});
function renderDynX(){
  $('#clList').innerHTML=C.levels.map((a,i)=>`<div class="dyn" style="grid-template-columns:90px 50px 1fr 30px"><input class="in" data-cl="${i}" data-f="cost" value="${esc(a.cost)}" placeholder="{2}{W}" aria-label="Costo"><input class="in" data-cl="${i}" data-f="n" value="${esc(a.n)}" placeholder="2" aria-label="Livello"><textarea class="in" rows="2" data-cl="${i}" data-f="text" aria-label="Testo">${esc(a.text)}</textarea><button type="button" class="ib" data-cldel="${i}" title="Rimuovi">×</button></div>`).join('');
  $('#lvList').innerHTML=C.lvl.map((a,i)=>`<div class="dyn" style="grid-template-columns:70px 1fr 60px 30px"><input class="in" data-lv="${i}" data-f="range" value="${esc(a.range)}" placeholder="1-3" aria-label="Livelli"><textarea class="in" rows="2" data-lv="${i}" data-f="text" aria-label="Testo">${esc(a.text)}</textarea><input class="in" data-lv="${i}" data-f="pt" value="${esc(a.pt)}" placeholder="2/2" aria-label="F/C"><button type="button" class="ib" data-lvdel="${i}" title="Rimuovi">×</button></div>`).join('');}
function renderDyn(){renderDynX();
  $('#abList').innerHTML=C.abilities.map((a,i)=>`<div class="dyn"><input class="in" data-ab="${i}" data-f="cost" value="${esc(a.cost)}" placeholder="+1" aria-label="Costo"><textarea class="in" rows="2" data-ab="${i}" data-f="text" aria-label="Testo">${esc(a.text)}</textarea><button type="button" class="ib" data-abdel="${i}" title="Rimuovi">×</button></div>`).join('');
  $('#chList').innerHTML=C.chapters.map((a,i)=>`<div class="dyn"><input class="in" data-ch="${i}" data-f="n" value="${esc(a.n)}" placeholder="I" aria-label="Capitolo"><textarea class="in" rows="2" data-ch="${i}" data-f="text" aria-label="Testo">${esc(a.text)}</textarea><button type="button" class="ib" data-chdel="${i}" title="Rimuovi">×</button></div>`).join('');}
$('#clAdd').onclick=()=>{C.levels.push({cost:'{2}',n:String(C.levels.length+2),text:''});renderDyn();changed();};
$('#lvAdd').onclick=()=>{C.lvl.push({range:'',text:'',pt:''});renderDyn();changed();};
$('#splitArt').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;C.split.art=await readFile(f);C.split.artZoom=1;changed();};
$('#splitArtClear').onclick=()=>{C.split.art='';changed();};
$('#abAdd').onclick=()=>{C.abilities.push({cost:'+1',text:''});renderDyn();changed();};
$('#chAdd').onclick=()=>{const R=['I','II','III','IV','V','VI','VII'];C.chapters.push({n:R[C.chapters.length]||'',text:''});renderDyn();changed();};
$('#edForm').addEventListener('click',e=>{const a=e.target.closest('[data-abdel]'),c=e.target.closest('[data-chdel]');
  if(a){C.abilities.splice(+a.dataset.abdel,1);renderDyn();changed();}
  {const q=e.target.closest('[data-cldel]'),v=e.target.closest('[data-lvdel]');if(q){C.levels.splice(+q.dataset.cldel,1);renderDyn();changed();}if(v){C.lvl.splice(+v.dataset.lvdel,1);renderDyn();changed();}}if(c){C.chapters.splice(+c.dataset.chdel,1);renderDyn();changed();}
  const r=e.target.closest('[data-ovr]');if(r){C.ov[r.dataset.ovr]='';renderOv();changed();}});
const OVL=[['frame','Cornice'],['pin','Profili e bordi interni'],['bar','Barre nome/tipo'],['box','Riquadro del testo'],['title','Testo nome/tipo'],['ink','Testo regole'],['info','Info in basso']];
function renderOv(){const P=palettes({...C,ov:{}});const def={frame:P.pals[0].base,pin:P.pals[0].pin,bar:P.pals[0].light,box:P.pals[0].box,title:'#111111',ink:'#111111',info:'#f1eee6'};
  $('#ovBox').innerHTML=OVL.map(([k,l])=>`<div class="ovr"><span>${l}</span><input type="color" data-ov="${k}" value="${esc(hexCol(C.ov[k])||hexCol(def[k])||'#000000')}" aria-label="${l}"><button type="button" class="btn sm ${hexCol(C.ov[k])?'':'on'}" data-ovr="${k}">${hexCol(C.ov[k])?'Reset':'Auto'}</button></div>`).join('');}

/* immagini dell'editor */
async function setArtFile(f){if(!f||!/^image\//.test(f.type))return toast('Il file non è un\'immagine','bad');C.art=await readFile(f);C.artZoom=1;C.artX=0;C.artY=0;fillForm();changed();}
async function setArtUrl(u,quiet){u=u.trim();if(!u)return;let r;try{r=await imageFromUrl(u);}catch(e){return toast(e.message,'bad');}
  C.art=r.src;if(r.linked&&!quiet)toast('Il sito non permette di copiare l\'immagine: la uso dal link (anteprima ok, esportazione forse bloccata).');
  C.artZoom=1;C.artX=0;C.artY=0;fillForm();changed();}
$('#artFile').onchange=e=>{setArtFile(e.target.files[0]);e.target.value='';};
$('#artUrlBtn').onclick=()=>setArtUrl($('#artUrl').value);
$('#artReset').onclick=()=>{C.artZoom=1;C.artX=0;C.artY=0;fillForm();changed();};
$('#artClear').onclick=()=>{C.art='';changed();};
$('#setFile').onchange=async e=>{const f=e.target.files[0];if(f){C.setSymbol=await readFile(f);changed();}e.target.value='';};
$('#setClear').onclick=()=>{C.setSymbol='';changed();};
$('#wmFile').onchange=async e=>{const f=e.target.files[0];if(f){C.watermark=await readFile(f);changed();}e.target.value='';};
$('#wmClear').onclick=()=>{C.watermark='';changed();};
$('#fontFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const name=f.name.replace(/\.[^.]+$/,'').replace(/[^\p{L}\p{N} _-]/gu,'').trim()||T('Font personale');
  try{const buf=await readFile(f,'buf');const ff=new FontFace(name,buf);await ff.load();document.fonts.add(ff);if(!S.fonts.includes(name))S.fonts.push(name);await store.put('kv',{id:'font:'+name,name,buf});fillFonts();toast(`Font «${name}» aggiunto`,'ok');}catch(err){toast('Font non valido','bad');}};
$('#artQBtn').onclick=async()=>{const q=$('#artQ').value.trim();if(!q)return;const box=$('#artPick');box.innerHTML='<p class="mute small">Cerco…</p>';
  try{const r=await sfGet(`/cards/search?unique=art&include_extras=true&q=${encodeURIComponent(q)}`);const items=r.data.flatMap(c=>sfFaces(c).map(f=>({...f,artist:c.artist}))).filter(f=>f.art).slice(0,60);
    box.innerHTML=items.map((f,i)=>`<img src="${esc(f.art)}" data-i="${i}" alt="${esc(f.name)}" title="${esc(f.name)} — ${esc(f.artist||'')}" loading="lazy">`).join('')||'<p class="mute small">Nessun risultato</p>';
    box.onclick=e=>{const im=e.target.closest('img');if(!im)return;const f=items[+im.dataset.i];if(f.artist)C.artist=f.artist;setArtUrl(f.art,true);};}
  catch(e){box.innerHTML=`<p class="mute small">${esc(sfErr(e))}</p>`;}};
$('#artQ').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('#artQBtn').click();}});

/* preset di cornice */
let posEdit=false,pdrag=null;
const WHEN=[['always','Sempre'],['legendary','Solo leggendarie'],['nonlegendary','Solo non leggendarie'],['pt','Solo con F/C'],['nopt','Solo senza F/C'],
  ['frame:W','Cornice bianca'],['frame:U','Cornice blu'],['frame:B','Cornice nera'],['frame:R','Cornice rossa'],['frame:G','Cornice verde'],['frame:M','Cornice multicolore'],['frame:A','Cornice artefatto'],['frame:V','Cornice veicolo'],['frame:C','Cornice incolore'],['frame:L','Cornice terra']];
const psTimers={};function savePreset(pr){pr.updated=Date.now();clearTimeout(psTimers[pr.id]);psTimers[pr.id]=setTimeout(()=>store.put('kv',pr).catch(()=>{}),400);}
function guessWhen(n){n=n.toLowerCase();if(/legend|crown|corona/.test(n))return 'legendary';if(/(^|[^a-z])pt([^a-z]|$)|power|forza/.test(n))return 'pt';
  const m=n.match(/(^|[^a-z])(w|u|b|r|g|m|a|c|l|v|white|blue|black|red|green|gold|multi|artifact|colorless|land|vehicle)([^a-z]|$)/);
  if(m){const k={white:'W',blue:'U',black:'B',red:'R',green:'G',gold:'M',multi:'M',artifact:'A',colorless:'C',land:'L',vehicle:'V'}[m[2]]||m[2].toUpperCase();return 'frame:'+k;}return 'always';}
function fillPresets(){const s=$('#psSel');s.dataset.noi18n='';const pr=activePreset(C);
  s.innerHTML='<option value="">'+esc(T('Nessuno — cornice disegnata'))+'</option>'+[...PRESETS.values()].sort((a,b)=>a.name.localeCompare(b.name)).map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
  s.value=pr?pr.id:'';$('#psBody').hidden=!pr;['psRen','psDup','psDel'].forEach(id=>$('#'+id).disabled=!pr);
  if(!pr&&posEdit){posEdit=false;$('#posEdit').checked=false;}
  if(pr){$('#psMode').value=pr.mode;renderLayers(pr);renderPos(pr);}
  $('#legacyOv').innerHTML=C.overlay?'<p class="mute small">Questa carta usa una cornice singola caricata con la versione precedente.</p><div class="row"><button type="button" class="btn sm" data-legconv>Trasforma in preset</button><button type="button" class="btn sm ghost bad" data-legdel>Rimuovi</button></div>':'';}
function renderLayers(pr){$('#psLayers').innerHTML=pr.layers.length?pr.layers.map((l,i)=>`<div class="lay"><input type="checkbox" data-lon="${esc(l.lid)}" ${(C.layerOn||{})[l.lid]===false?'':'checked'} aria-label="Visibile in questa carta"><img src="${esc(l.src)}" alt=""><input class="in" data-lname="${esc(l.lid)}" value="${esc(l.name)}" aria-label="Nome livello">
    <div class="lw"><select class="in" data-lwhen="${esc(l.lid)}" aria-label="Quando mostrarlo">${WHEN.map(([v,t])=>`<option value="${v}" ${(l.when||'always')===v?'selected':''}>${t}</option>`).join('')}</select><button type="button" class="ib" data-lmv="${i}" data-d="-1" ${i?'':'disabled'} aria-label="Più in basso">↑</button><button type="button" class="ib" data-lmv="${i}" data-d="1" ${i<pr.layers.length-1?'':'disabled'} aria-label="Più in alto">↓</button><button type="button" class="ib" data-ldel="${i}" aria-label="Elimina livello">×</button></div></div>`).join('')
    :'<p class="mute small">Nessun livello: aggiungi i PNG della cornice.</p>';}
function renderPos(pr){const pp=posOf(pr,C.layout),grp=posGrp(C.layout);
  if(!pp){$('#psPos').innerHTML=grp?`<p class="mute small" style="grid-column:1/-1;margin:0">Per «${grp==='planeswalker'?'Planeswalker':'Saga'}» il preset usa ancora lo schema interno.</p><button type="button" class="btn sm" data-mkpos style="grid-column:1/-1">Usa posizioni personalizzate per questa impaginazione</button>`:'<p class="mute small" style="grid-column:1/-1;margin:0">Questa impaginazione non usa le posizioni dei preset.</p>';return;}
  $('#psPos').innerHTML='<b></b><b>X</b><b>Y</b><b>Largh.</b><b>Alt.</b>'+POSK.map(([k,l])=>{const b=pp[k]||{};return `<b>${l}</b>`+['x','y','w','h'].map(f=>`<input class="in" type="number" step="1" data-pos="${k}.${f}" value="${esc(b[f]??'')}" aria-label="${l} ${f}">`).join('');}).join('');}
function newPreset(name){const pr={id:'preset:'+uid(),name,mode:'replace',layers:[],pos:basePos(C),created:Date.now()};PRESETS.set(pr.id,pr);savePreset(pr);C.presetId=pr.id;fillPresets();changed();return pr;}
$('#psSel').addEventListener('change',e=>{e.stopPropagation();C.presetId=e.target.value;const pr=activePreset(C);
  if(pr&&pr.fonts){C.nameFont=pr.fonts.nameFont||C.nameFont;C.textFont=pr.fonts.textFont||C.textFont;for(const [k,v] of Object.entries(pr.fonts.ov||{}))if(['title','ink','info'].includes(k)&&hexCol(v))C.ov[k]=v;fillForm();}else fillPresets();changed();});
$('#psNew').onclick=()=>{let i=PRESETS.size+1;const names=new Set([...PRESETS.values()].map(p=>p.name));while(names.has('Preset '+i))i++;newPreset('Preset '+i);$('#psAdd').closest('label').scrollIntoView({block:'nearest'});toast(`Creato «Preset ${i}». Ora aggiungi i PNG; con «Rinomina» cambi il nome.`,'ok');};
$('#psRen').onclick=async()=>{const pr=activePreset(C);const n=await ask('Rinomina il preset',pr.name);if(!n)return;pr.name=n;savePreset(pr);fillPresets();};
$('#psDup').onclick=()=>{const pr=activePreset(C);const n={...clone(pr),id:'preset:'+uid(),name:pr.name+' (copia)',created:Date.now()};PRESETS.set(n.id,n);savePreset(n);C.presetId=n.id;fillPresets();changed();};
$('#psDel').onclick=async()=>{const pr=activePreset(C);if(!(await confirmBox(`Eliminare il preset «${pr.name}»? Le carte che lo usano torneranno alla cornice disegnata.`)))return;PRESETS.delete(pr.id);await store.del('kv',pr.id);C.presetId='';fillPresets();changed();};
$('#psMode').addEventListener('change',e=>{e.stopPropagation();const pr=activePreset(C);pr.mode=e.target.value;savePreset(pr);requestRender();});
$('#psAdd').onchange=async e=>{const fs=[...e.target.files];e.target.value='';const pr=activePreset(C);if(!pr||!fs.length)return;
  for(const f of fs){if(!/^image\//.test(f.type))continue;const src=await readFile(f);const name=f.name.replace(/\.[^.]+$/,'');pr.layers.push({lid:uid(),name,src,when:guessWhen(name)});}
  savePreset(pr);renderLayers(pr);requestRender();toast(`${fs.length} livelli aggiunti. Controlla in «Quando mostrarlo» le condizioni che ho dedotto dal nome dei file.`,'ok');};
$('#psBox').addEventListener('input',e=>{const el=e.target,pr=activePreset(C);
  if(el.dataset.lon){C.layerOn={...(C.layerOn||{}),[el.dataset.lon]:el.checked};changed();}
  else if(pr&&el.dataset.lname){const l=pr.layers.find(l=>l.lid===el.dataset.lname);if(l){l.name=el.value;savePreset(pr);}}
  else if(pr&&el.dataset.lwhen){const l=pr.layers.find(l=>l.lid===el.dataset.lwhen);if(l){l.when=el.value;savePreset(pr);requestRender();}}
  else if(pr&&el.dataset.pos){const pp=posOf(pr,C.layout);if(!pp)return;const [k,f]=el.dataset.pos.split('.');if(el.value==='')return;pp[k]=pp[k]||{x:0,y:0,w:100,h:40};pp[k][f]=Math.round(+el.value);savePreset(pr);requestRender();}});
$('#psBox').addEventListener('click',async e=>{const pr=activePreset(C);const b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-lmv')){const i=+b.dataset.lmv,j=i+ +b.dataset.d;[pr.layers[i],pr.layers[j]]=[pr.layers[j],pr.layers[i]];savePreset(pr);renderLayers(pr);requestRender();}
  if(b.hasAttribute('data-mkpos')){ensurePos(pr,C.layout);savePreset(pr);renderPos(pr);requestRender();}
  if(b.hasAttribute('data-ldel')){pr.layers.splice(+b.dataset.ldel,1);savePreset(pr);renderLayers(pr);requestRender();}
  if(b.hasAttribute('data-legdel')){C.overlay='';fillPresets();changed();}
  if(b.hasAttribute('data-legconv')){const n=newPreset(T('Cornice importata'));n.mode=C.overlayMode==='replace'?'replace':'over';n.layers.push({lid:uid(),name:'Cornice',src:C.overlay,when:'always'});C.overlay='';savePreset(n);fillPresets();changed();}});
$('#posEdit').addEventListener('change',e=>{e.stopPropagation();posEdit=e.target.checked;if(posEdit&&!activePreset(C))newPreset(T('Le mie posizioni'));
  if(posEdit&&!posGrp(C.layout))toast('Questa impaginazione non usa le posizioni dei preset.');else if(posEdit){ensurePos(activePreset(C),C.layout);savePreset(activePreset(C));renderPos(activePreset(C));}cv.style.cursor=posEdit?'crosshair':'';requestRender();});
$('#psPosReset').onclick=()=>{const pr=activePreset(C),grp=posGrp(C.layout);if(!grp)return;if(grp==='normal')pr.pos=basePos(C,'normal');else{pr.posBy=pr.posBy||{};pr.posBy[grp]=basePos(C,grp);}savePreset(pr);renderPos(pr);requestRender();};
$('#psFonts').onclick=()=>{const pr=activePreset(C);pr.fonts={nameFont:C.nameFont,textFont:C.textFont,ov:{title:C.ov.title,ink:C.ov.ink,info:C.ov.info}};savePreset(pr);toast('Font e colori del testo memorizzati: verranno applicati quando scegli questo preset.','ok');};
$('#psExp').onclick=()=>{const pr=activePreset(C);download(new Blob([JSON.stringify({app:'forgia-preset',v:1,preset:pr})],{type:'application/json'}),fname(pr.name)+'.manaforge-preset.json');};
$('#psImp').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const j=JSON.parse(await readFile(f,'text'));if(j.app!=='forgia-preset'||!isObj(j.preset)||!Array.isArray(j.preset.layers))throw 0;const pr=cleanPreset({...j.preset,id:okId(j.preset.id)&&String(j.preset.id).startsWith('preset:')?j.preset.id:'preset:'+uid()});if(!pr)throw 0;
  if(PRESETS.has(pr.id))pr.id='preset:'+uid();pr.pos=pr.pos||basePos(C);PRESETS.set(pr.id,pr);savePreset(pr);C.presetId=pr.id;fillPresets();changed();toast(`Preset «${pr.name}» importato`,'ok');}catch(err){toast('File di preset non valido','bad');}};
function posHit(p){const pp=posOf(activePreset(C),C.layout);if(!pp)return null;for(const [k] of [...POSK].reverse()){const b=pp[k];if(!b)continue;
  if(Math.abs(p.x-(b.x+b.w))<=22&&Math.abs(p.y-(b.y+b.h))<=22)return {k,rs:true};if(inside(p,b))return {k,rs:false};}return null;}
function posMove(e){const p=toCv(e);if(!pdrag){const h=posHit(p);cv.style.cursor=h?(h.rs?'nwse-resize':'move'):'crosshair';return;}
  const b=posOf(activePreset(C),C.layout)[pdrag.k],dx=Math.round(p.x-pdrag.p.x),dy=Math.round(p.y-pdrag.p.y);
  if(pdrag.rs){b.w=Math.max(10,pdrag.b0.w+dx);b.h=Math.max(8,pdrag.b0.h+dy);}else{b.x=pdrag.b0.x+dx;b.y=pdrag.b0.y+dy;}requestRender();}
function drawPosOverlay(x){const pp=posOf(activePreset(C),C.layout);if(!pp)return;x.save();x.font='700 16px Inter, sans-serif';x.textBaseline='alphabetic';x.textAlign='left';
  POSK.forEach(([k,l],i)=>{const b=pp[k];if(!b)return;const col=`hsl(${(i*47+10)%360},95%,58%)`;x.strokeStyle='rgba(0,0,0,.6)';x.lineWidth=5;x.strokeRect(b.x,b.y,b.w,b.h);
    x.strokeStyle=col;x.lineWidth=2.5;x.setLineDash([10,6]);x.strokeRect(b.x,b.y,b.w,b.h);x.setLineDash([]);x.fillStyle=col;x.fillRect(b.x+b.w-14,b.y+b.h-14,14,14);
    l=T(l);const tw=x.measureText(l).width,ly=b.y>=22?b.y-22:b.y;x.fillRect(b.x,ly,tw+10,22);x.fillStyle='#000';x.fillText(l,b.x+5,ly+16);});x.restore();}

/* drag/zoom dell'arte sull'anteprima */
let drag=null;const toCv=e=>{const r=cv.getBoundingClientRect();return {x:(e.clientX-r.left)*CW/r.width,y:(e.clientY-r.top)*CH/r.height};};
const inside=(p,b)=>p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+b.h;
const PTR=new Map();let pinch=null;
const pdist=()=>{const [a,b]=[...PTR.values()];return Math.hypot(a.x-b.x,a.y-b.y);};
cv.addEventListener('pointerdown',e=>{PTR.set(e.pointerId,{x:e.clientX,y:e.clientY});if(PTR.size===2&&C.art&&!posEdit){drag=null;pinch={d:pdist(),z:+C.artZoom||1};return;}},true);
cv.addEventListener('pointermove',e=>{if(!PTR.has(e.pointerId))return;PTR.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pinch&&PTR.size===2){e.stopImmediatePropagation();C.artZoom=clamp(pinch.z*pdist()/pinch.d,.2,4);requestRender();}},true);
const pend=e=>{PTR.delete(e.pointerId);if(pinch&&PTR.size<2){pinch=null;fillForm();changed();}};cv.addEventListener('pointerup',pend,true);cv.addEventListener('pointercancel',pend,true);
cv.addEventListener('pointerdown',e=>{if(pinch)return;if(posEdit){const h=posHit(toCv(e));if(h){pdrag={...h,p:toCv(e),b0:{...posOf(activePreset(C),C.layout)[h.k]}};cv.setPointerCapture(e.pointerId);}return;}if(!C.art)return;const p=toCv(e),b=artRectFor(C);if(!inside(p,b))return;drag={p,ax:+C.artX,ay:+C.artY,b};cv.setPointerCapture(e.pointerId);cv.style.cursor='grabbing';});
cv.addEventListener('pointermove',e=>{if(posEdit){posMove(e);return;}if(!drag)return;const p=toCv(e);C.artX=clamp(drag.ax+(p.x-drag.p.x)/drag.b.w,-1,1);C.artY=clamp(drag.ay+(p.y-drag.p.y)/drag.b.h,-1,1);requestRender();});
cv.addEventListener('pointerup',()=>{if(pdrag){pdrag=null;const pr=activePreset(C);if(pr){savePreset(pr);renderPos(pr);}return;}if(!drag)return;drag=null;cv.style.cursor='';fillForm();changed();});
cv.addEventListener('wheel',e=>{if(posEdit||!C.art||!inside(toCv(e),artRectFor(C)))return;e.preventDefault();C.artZoom=clamp((+C.artZoom||1)*(e.deltaY<0?1.06:1/1.06),.2,4);requestRender();clearTimeout(cv._w);cv._w=setTimeout(()=>{fillForm();changed();},250);},{passive:false});
const wrap=$('#cvWrap');
['dragenter','dragover'].forEach(t=>wrap.addEventListener(t,e=>{e.preventDefault();wrap.classList.add('drag');}));
['dragleave','drop'].forEach(t=>wrap.addEventListener(t,()=>wrap.classList.remove('drag')));
wrap.addEventListener('drop',e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f)return setArtFile(f);const u=e.dataTransfer.getData('text/uri-list')||e.dataTransfer.getData('text/plain');if(u&&/^https?:/.test(u))setArtUrl(u);});
document.addEventListener('paste',e=>{if(view==='collezione'&&!e.target.closest('input,textarea')){const it=[...(e.clipboardData?.items||[])].find(i=>i.type.startsWith('image/'));if(it){e.preventDefault();$('#impBox').open=true;impFromFile(it.getAsFile());}return;}if(view!=='editor')return;const it=[...(e.clipboardData?.items||[])].find(i=>i.type.startsWith('image/'));if(it){e.preventDefault();setArtFile(it.getAsFile());}});

/* salvataggio */
function renderToCanvas(c){const o=document.createElement('canvas');o.width=CW;o.height=CH;renderCard(o.getContext('2d'),c,false);return o;}
async function saveCard(copy){
  let render;try{render=renderToCanvas(C).toDataURL('image/jpeg',.93);}catch(e){toast('Non posso salvare: un\'immagine presa da un link blocca l\'esportazione (CORS). Scaricala e caricala come file.','bad');return null;}
  const prev=!copy&&C.id?S.cards.find(c=>c.id===C.id):null;
  const oldId=C.id;if(copy||!C.id)C.id=uid();const rec={id:C.id,name:C.name,data:clone(C),render,thumb:await makeThumb(render),updated:Date.now()};
  if(prev){const BIG=['art','watermark','setSymbol','overlay'];const h=(prev.history||[]).map(v=>({...v,data:{...v.data}}));
    for(const v of h)for(const k of BIG)if(v.data[k]==='@same'&&prev.data[k]!==C[k])v.data[k]=prev.data[k];
    const pd=clone(prev.data);for(const k of BIG)if(pd[k]&&pd[k]===C[k])pd[k]='@same';
    h.unshift({at:prev.updated,data:pd,thumb:prev.thumb||''});rec.history=h.slice(0,15);}
  try{await store.put('cards',rec);}catch(e){C.id=oldId;return null;}const i=S.cards.findIndex(c=>c.id===rec.id);if(i>=0)S.cards[i]=rec;else S.cards.unshift(rec);
  dirty=false;updateState();saveDraft();refreshMy();refreshLists();toast(copy?'Copia salvata':'Carta salvata nella collezione','ok');return rec;}
async function makeThumb(src){try{const im=await loadImg(src);const c=document.createElement('canvas');c.width=250;c.height=350;c.getContext('2d').drawImage(im,0,0,250,350);return c.toDataURL('image/jpeg',.8);}catch(e){return '';}}
$('#eSave').onclick=()=>saveCard(false);
$('#backOpen').onclick=async()=>{const r=S.cards.find(c=>c.id===C.backId);if(!r)return toast('Scegli prima una carta per il retro');if(dirty&&!(await confirmBox('Scartare le modifiche non salvate?','Apri il retro')))return;C=mergeCard(clone(r.data));C.id=r.id;dirty=false;fillForm();histReset();requestRender();saveDraft();};
$('#eUndo').onclick=()=>histGo(-1);$('#eRedo').onclick=()=>histGo(1);
document.addEventListener('keydown',e=>{if(view!=='editor'||!(e.ctrlKey||e.metaKey))return;if(e.target.closest('input[type=text],input:not([type]),textarea'))return;const k=e.key.toLowerCase();
  if(k==='z'&&!e.shiftKey){e.preventDefault();histGo(-1);}else if(k==='y'||(k==='z'&&e.shiftKey)){e.preventDefault();histGo(1);}});
$('#eCopy').onclick=()=>saveCard(true);
$('#eNew').onclick=async()=>{if(dirty&&!(await confirmBox('Scartare le modifiche non salvate?','Nuova carta')))return;C=DEF();C.art='';dirty=false;fillForm();histReset();requestRender();saveDraft();};
$('#ePng').onclick=()=>{try{renderToCanvas(C).toBlob(b=>download(b,fname(C.name)+'.png'),'image/png');}catch(e){toast('Esportazione bloccata da un\'immagine presa da link (CORS). Caricala come file.','bad');}};
$('#eAdd').onclick=async()=>{const rec=C.id&&!dirty?S.cards.find(c=>c.id===C.id):await saveCard(false);if(!rec)return;addToList($('#eList').value,{kind:'custom',cardId:rec.id,name:rec.name});};
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'&&view==='editor'){e.preventDefault();saveCard(false);}});
