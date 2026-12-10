'use strict';
const QR_SRI='sha384-8FWZA6BGMXhsfO+BLtrJK0We6gg5o1JyO8xQm6peWDEUs17ACA5ziE/NIAkl9z2k';
/* ---------------- mazzo: analisi, esportazioni e condivisione ---------------- */
const FORMATS=[['commander','Commander'],['standard','Standard'],['pioneer','Pioneer'],['modern','Modern'],['legacy','Legacy'],['vintage','Vintage'],['pauper','Pauper']];
const isBasic=e=>/\bbasic\b|\bbase\b/i.test(entryInfo(e).tl)&&/land|terra/i.test(entryInfo(e).tl);
const anyNumber=e=>/any number of cards named|un qualsiasi numero di carte chiamate/i.test(e.ot||'');
async function refreshSfData(l){const ids=[...new Set(l.entries.filter(e=>e.kind==='sf').map(e=>e.sfId))];let n=0;
  for(let i=0;i<ids.length;i+=75){const r=await sfGet('/cards/collection',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identifiers:ids.slice(i,i+75).map(id=>({id}))})});
    for(const c of r.data){const fresh=sfEntry(c);for(const e of l.entries)if(e.kind==='sf'&&e.sfId===c.id){const {faces,name,...rest}=fresh;Object.assign(e,rest);n++;}}
    if(i+75<ids.length)await sleep(550);}
  await saveList(l);return n;}
function renderDeck(){const box=$('#deckBody');if(!box||!$('#deckBox').open)return;const l=curList();if(!l||!l.entries.length){box.innerHTML='<p class="mute small">La lista è vuota.</p>';return;}
  const spells=l.entries.filter(e=>!['land','token'].includes(catOf(e)));const cur=Array(8).fill(0);for(const e of spells)cur[Math.min(7,Math.floor(entryInfo(e).cmc||0))]+=e.qty;const mx=Math.max(1,...cur);
  const nonTok=l.entries.filter(e=>catOf(e)!=='token'),tot=nonTok.reduce((a,e)=>a+e.qty,0);
  const avg=spells.reduce((a,e)=>a+(entryInfo(e).cmc||0)*e.qty,0)/Math.max(1,spells.reduce((a,e)=>a+e.qty,0));
  const cc={W:0,U:0,B:0,R:0,G:0,C:0};for(const e of nonTok){const ci=entryInfo(e).ci.filter(k=>'WUBRG'.includes(k));if(!ci.length)cc.C+=e.qty;ci.forEach(k=>cc[k]+=e.qty);}
  const noData=nonTok.filter(e=>e.kind!=='sf'||!e.leg);
  const legRows=FORMATS.map(([f,n])=>{const bad=nonTok.filter(e=>e.kind==='sf'&&e.leg&&!['legal','restricted'].includes(e.leg[f]));const restr=nonTok.filter(e=>e.kind==='sf'&&e.leg?.[f]==='restricted'&&e.qty>1);
    const st=bad.length||restr.length?`<span class="badc">✗ ${[...bad.map(e=>e.name),...restr.map(e=>e.name+' (max 1)')].slice(0,6).map(esc).join(', ')}${bad.length+restr.length>6?'…':''}</span>`:`<span class="okc">✓ legale</span>`;
    return `<tr><td>${n}</td><td>${st}${noData.length?` <span class="mute small">· ${noData.length} senza dati</span>`:''}</td></tr>`;}).join('');
  const cands=nonTok.filter(e=>/legendary|leggendari/i.test(entryInfo(e).tl)&&/creature|creatura|planeswalker/i.test(entryInfo(e).tl));
  const cmd=l.entries.find(e=>e.uid===l.commander);let cmdHtml='';
  if(cmd){const ci=new Set(entryInfo(cmd).ci),issues=[];if(tot!==100)issues.push(`il mazzo ha ${tot} carte invece di 100`);
    const dup=nonTok.filter(e=>e.qty>1&&!isBasic(e)&&!anyNumber(e));if(dup.length)issues.push('copie multiple: '+dup.map(e=>`${e.qty}× ${e.name}`).slice(0,6).join(', '));
    const off=nonTok.filter(e=>entryInfo(e).ci.some(k=>!ci.has(k)));if(off.length)issues.push('fuori dall\'identità di colore: '+off.map(e=>e.name).slice(0,6).join(', '));
    if(cmd.leg&&cmd.leg.commander!=='legal')issues.push(`${cmd.name} non è legale in Commander`);
    cmdHtml=issues.length?`<ul class="small badc" style="margin:6px 0 0;padding-left:18px">${issues.map(i=>`<li>${esc(i)}</li>`).join('')}</ul>`:'<p class="small okc" style="margin:6px 0 0">✓ Il mazzo rispetta le regole Commander.</p>';}
  const priced=nonTok.filter(e=>e.kind==='sf'&&(e.eur!=null||e.usd!=null)),eur=priced.reduce((a,e)=>a+(+e.eur||0)*e.qty,0),usd=priced.filter(e=>e.eur==null&&e.usd!=null).reduce((a,e)=>a+(+e.usd)*e.qty,0);
  const miss=nonTok.filter(e=>e.kind==='sf'&&e.eur==null&&e.usd==null).length;
  box.innerHTML=`<div class="small mute">Curva di mana (senza terre) · costo medio ${avg.toFixed(2)}</div>
    <div class="curve">${cur.map(v=>`<div style="height:${v/mx*100}%"><span>${v||''}</span></div>`).join('')}</div><div class="curvel">${['0','1','2','3','4','5','6','7+'].map(t=>`<span>${t}</span>`).join('')}</div>
    <p class="small" style="margin:10px 0 0">Colori: ${Object.entries(cc).filter(([,v])=>v).map(([k,v])=>`${{W:'bianco',U:'blu',B:'nero',R:'rosso',G:'verde',C:'incolore'}[k]} ${v}`).join(' · ')}</p>
    <table class="dk">${legRows}</table>
    <div class="row" style="margin-top:10px"><label class="small mute">Comandante</label><select class="in sm" id="cmdSel" style="width:auto" data-noi18n><option value="">Nessuno</option>${cands.map(e=>`<option value="${esc(e.uid)}" ${e.uid===l.commander?'selected':''}>${esc(e.name)}</option>`).join('')}</select></div>${cmdHtml}
    <p class="small" style="margin:10px 0 0">Valore stimato degli originali: <b>${eur?'€ '+eur.toFixed(2).replace('.',','):'—'}</b>${usd?` + $ ${usd.toFixed(2)}`:''}${miss?` <span class="mute">· ${miss} carte senza prezzo</span>`:''} <span class="mute">(prezzi Scryfall)</span></p>
    <div class="row" style="margin-top:8px"><button type="button" class="btn sm" id="deckRefresh">Aggiorna dati e prezzi da Scryfall</button></div>`;
  $('#cmdSel').onchange=async e=>{l.commander=e.target.value;await saveList(l);renderDeck();};
  $('#deckRefresh').onclick=async e=>{e.target.disabled=true;e.target.textContent='Aggiorno…';try{const n=await refreshSfData(l);toast(`Aggiornate ${n} carte`,'ok');}catch(err){toast(sfErr(err),'bad');}refreshLists();};}
$('#deckBox').addEventListener('toggle',renderDeck);

/* ---- immagini delle carte di una lista ---- */
function entryImages(e){if(e.kind==='custom'){const r=S.cards.find(c=>c.id===e.cardId);return r?[r.render]:[];}return (e.faces||[]).map(f=>f.png||f.normal).filter(Boolean);}
const dataBytes=d=>Uint8Array.from(atob(d.split(',')[1]),ch=>ch.charCodeAt(0));
async function imgJpegBytes(src,w,h){const im=await loadImg(src);const c=document.createElement('canvas');c.width=w||im.naturalWidth;c.height=h||im.naturalHeight;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);return dataBytes(c.toDataURL('image/jpeg',.9));}
function defaultBack(){if(S.backImg)return S.backImg;const c=document.createElement('canvas');c.width=CW;c.height=CH;drawBack(c.getContext('2d'),{...BACKDEF,...(S.backDesign||{})});return c.toDataURL('image/jpeg',.9);}

/* ---- Tabletop Simulator ---- */
$('#lTTS').onclick=async()=>{const l=curList();const btn=$('#lTTS');btn.disabled=true;const t=toast('Preparo i fogli per Tabletop Simulator…');
  try{const cards=[];for(const e of l.entries){const im=entryImages(e)[0];if(im)for(let q=0;q<e.qty;q++)cards.push({src:im,name:e.kind==='sf'&&e.en?e.en:e.name,e});}
    if(!cards.length)throw new Error('nessuna carta con immagine');
    const CWc=409,CHc=571,COLS=10,ROWS=7,PER=69,files=[],cache=new Map(),fails=new Set();
    for(let s=0;s*PER<cards.length;s++){const part=cards.slice(s*PER,(s+1)*PER);const cv=document.createElement('canvas');cv.width=CWc*COLS;cv.height=CHc*ROWS;const x=cv.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,cv.width,cv.height);
      for(const [i,cd] of part.entries()){t.textContent=`Preparo i fogli… ${s*PER+i+1}/${cards.length}`;let im=cache.get(cd.src);if(im===undefined){im=await loadImg(cd.src).catch(()=>null);cache.set(cd.src,im);}const px=(i%COLS)*CWc,py=Math.floor(i/COLS)*CHc;
        if(im)x.drawImage(im,px,py,CWc,CHc);else{fails.add(cd.name);x.fillStyle='#333';x.fillRect(px+4,py+4,CWc-8,CHc-8);x.fillStyle='#fff';x.textAlign='center';x.font='bold 26px Inter, sans-serif';x.fillText(cd.name.slice(0,28),px+CWc/2,py+CHc/2);}}
      files.push({name:`foglio-${s+1}-${part.length}-carte.jpg`,data:dataBytes(cv.toDataURL('image/jpeg',.88))});}
    const back=defaultBack();files.push({name:'retro.jpg',data:await imgJpegBytes(back,CWc*2,CHc*2)});
    const web=l.entries.every(e=>e.kind!=='custom'&&entryImages(e).every(u=>/^https?:/.test(u)));let json='';
    if(web&&/^https?:/.test(location.href)){const backURL=new URL('icons/card-back.jpg',location.href).href,tr={posX:0,posY:1,posZ:0,rotX:0,rotY:180,rotZ:180,scaleX:1,scaleY:1,scaleZ:1};
      const deck={Name:'DeckCustom',Transform:tr,Nickname:l.name,DeckIDs:[],CustomDeck:{},ContainedObjects:[]};let k=1;
      for(const e of l.entries){if(catOf(e)==='token')continue;const url=entryImages(e)[0];const cdk={FaceURL:url,BackURL:backURL,NumWidth:1,NumHeight:1,BackIsHidden:true,UniqueBack:false,Type:0};deck.CustomDeck[k]=cdk;
        for(let q=0;q<e.qty;q++){deck.DeckIDs.push(k*100);deck.ContainedObjects.push({Name:'Card',Nickname:e.kind==='sf'&&e.en?e.en:e.name,CardID:k*100,Transform:tr,CustomDeck:{[k]:cdk}});}k++;}
      json=JSON.stringify({SaveName:'',GameMode:'',Gravity:.5,PlayArea:.5,Date:'',Table:'',Sky:'',Note:'',Rules:'',XmlUI:'',LuaScript:'',LuaScriptState:'',ObjectStates:[deck],TabStates:{},VersionNumber:''},null,1);
      files.push({name:fname(l.name)+'.json',data:new TextEncoder().encode(json)});}
    files.push({name:'LEGGIMI.txt',data:new TextEncoder().encode(T(`Mazzo «${l.name}» per Tabletop Simulator (${cards.length} carte).\r\n\r\n`)+
      (json?T(`MODO RAPIDO: copia ${fname(l.name)}.json nella cartella degli oggetti salvati di Tabletop Simulator\r\n(Documenti/My Games/Tabletop Simulator/Saves/Saved Objects) e caricalo da Oggetti > Oggetti salvati.\r\nLe immagini vengono scaricate da Scryfall al caricamento.\r\n\r\n`):'')+
      T(`CON I FOGLI: in Tabletop Simulator scegli Oggetti > Componenti > Personalizzati > Mazzo.\r\nFaccia: un file foglio-*.jpg · Retro: retro.jpg · Larghezza 10 · Altezza 7 · Numero: il numero nel nome del file · Retro nascosto: sì.\r\nRipeti per ogni foglio.\r\n`))});
    download(makeZip(files),fname(l.name)+' - Tabletop Simulator.zip');toast(fails.size?T('Pacchetto pronto, ma {} immagini non erano scaricabili: al loro posto c\'è il nome della carta ({})',fails.size,[...fails].slice(0,5).join(', ')):T('Pacchetto per Tabletop Simulator pronto'),fails.size?'bad':'ok');}
  catch(e){toast('Esportazione non riuscita: '+(e.message||e),'bad');}t.remove();btn.disabled=false;};

/* ---- Cockatrice ---- */
const xesc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function cockMana(cost){return symList(cost).map(s=>/^(\d+|[WUBRGCXYZ])$/i.test(s)?s.toUpperCase():'{'+s+'}').join('');}
function cockMain(tl){const m=[['Creature',/creature|creatura/i],['Planeswalker',/planeswalker/i],['Battle',/battle|battaglia/i],['Instant',/instant|istantaneo/i],['Sorcery',/sorcery|stregoneria/i],['Artifact',/artifact|artefatto/i],['Enchantment',/enchantment|incantesimo/i],['Land',/\bland\b|\bterra\b/i]].find(([,r])=>r.test(tl));return m?m[0]:'Custom';}
const cockRow=tl=>/\bland\b|\bterra\b/i.test(tl)?0:/creature|creatura/i.test(tl)?2:/instant|istantaneo|sorcery|stregoneria/i.test(tl)?3:1;
$('#lCock').onclick=async()=>{const l=curList();const btn=$('#lCock');btn.disabled=true;const t=toast('Preparo i file per Cockatrice…');
  try{const files=[],xml=[],seen=new Set();let i=0;
    for(const e of l.entries){if(e.kind==='sf')continue;const d=e.kind==='custom'?(S.cards.find(c=>c.id===e.cardId)?.data||{}):{};const name=(e.kind==='custom'?d.name:e.name)||e.name;if(seen.has(name))continue;seen.add(name);i++;
      const tl=e.kind==='custom'?d.type||'':e.tl||'',ci=(e.kind==='custom'?d.colors:e.ci)||[],cost=e.kind==='custom'?d.cost||'':'';
      const text=e.kind==='custom'?(d.layout==='planeswalker'?(d.abilities||[]).map(a=>(a.cost?a.cost+': ':'')+a.text).join('\n'):String(d.rules||'')).replace(/~/g,name):'';
      xml.push(`  <card>\n   <name>${xesc(name)}</name>\n   <text>${xesc(text)}</text>\n   <prop>\n    <layout>normal</layout>\n    <side>front</side>\n    <type>${xesc(tl)}</type>\n    <maintype>${cockMain(tl)}</maintype>\n    <manacost>${xesc(cockMana(cost))}</manacost>\n    <cmc>${cmcOf(cost)}</cmc>\n    <colors>${ci.join('')}</colors>\n    <coloridentity>${ci.join('')}</coloridentity>${e.kind==='custom'&&d.pt&&d.layout!=='planeswalker'?`\n    <pt>${xesc(d.pt)}</pt>`:''}${e.kind==='custom'&&d.layout==='planeswalker'&&d.loyalty?`\n    <loyalty>${xesc(d.loyalty)}</loyalty>`:''}\n   </prop>\n   <set rarity="${e.kind==='custom'?d.rarity||'common':'common'}" num="${i}">MFS</set>\n   <tablerow>${cockRow(tl)}</tablerow>\n  </card>`);
      const img=entryImages(e)[0];if(img){t.textContent=`Preparo i file per Cockatrice… ${i}`;try{files.push({name:`pics/CUSTOM/${name.replace(/[\\/:*?"<>|]/g,'')}.jpg`,data:await imgJpegBytes(img)});}catch(err){}}}
    if(xml.length)files.push({name:'customsets/ManaForge.xml',data:new TextEncoder().encode(`<?xml version="1.0" encoding="UTF-8"?>\n<cockatrice_carddatabase version="4">\n <sets>\n  <set>\n   <name>MFS</name>\n   <longname>ManaForge Studio</longname>\n   <settype>Custom</settype>\n   <releasedate>${new Date().toISOString().slice(0,10)}</releasedate>\n  </set>\n </sets>\n <cards>\n${xml.join('\n')}\n </cards>\n</cockatrice_carddatabase>\n`)});
    const main=l.entries.filter(e=>catOf(e)!=='token').map(e=>`  <card number="${e.qty}" name="${xesc(e.kind==='sf'&&e.en?e.en.split(' // ')[0]:(e.kind==='custom'?(S.cards.find(c=>c.id===e.cardId)?.data?.name||e.name):e.name))}"/>`).join('\n');
    files.push({name:fname(l.name)+'.cod',data:new TextEncoder().encode(`<?xml version="1.0" encoding="UTF-8"?>\n<cockatrice_deck version="1">\n <deckname>${xesc(l.name)}</deckname>\n <comments>${T('Esportato da ManaForge Studio')}</comments>\n <zone name="main">\n${main}\n </zone>\n</cockatrice_deck>\n`)});
    files.push({name:'LEGGIMI.txt',data:new TextEncoder().encode(T(`Mazzo «${l.name}» per Cockatrice.\r\n\r\n1. Apri il mazzo: in Cockatrice usa Mazzo > Carica mazzo e scegli ${fname(l.name)}.cod.\r\n`)+(xml.length?T(`2. Carte personalizzate (${xml.length}): in Cockatrice scegli Database delle carte > Aggiungi set/carte personalizzati e seleziona customsets/ManaForge.xml.\r\n3. Copia la cartella pics/CUSTOM nella cartella dati di Cockatrice (Impostazioni > Generale > Percorsi > Immagini) e riavvia.\r\n`):'')+`Le carte di Scryfall sono già nel database di Cockatrice.\r\n`)});
    download(makeZip(files),fname(l.name)+' - Cockatrice.zip');toast('Pacchetto per Cockatrice pronto','ok');}
  catch(e){toast('Esportazione non riuscita: '+(e.message||e),'bad');}t.remove();btn.disabled=false;};

/* ---- condivisione con un link ---- */
const b64u=b=>btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64u=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((s.length+3)%4)),c=>c.charCodeAt(0));
async function zipText(txt){if(!window.CompressionStream)return 'j'+b64u(new TextEncoder().encode(txt));const buf=await new Response(new Blob([txt]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer();return 'z'+b64u(new Uint8Array(buf));}
const SHARE_MAX=2e6;
async function unzipText(code){const kind=code[0],b=unb64u(code.slice(1));if(kind==='j'){if(b.length>SHARE_MAX)throw new Error('too big');return new TextDecoder().decode(b);}if(kind!=='z')throw new Error('bad kind');
  const rd=new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),parts=[];let n=0;
  for(;;){const {done,value}=await rd.read();if(done)break;n+=value.length;if(n>SHARE_MAX){rd.cancel().catch(()=>{});throw new Error('too big');}parts.push(value);}return await new Blob(parts).text();}
/* una lista condivisa arriva da un link: niente di quello che contiene è affidabile */
function cleanShared(d){if(!isObj(d)||d.v!==1||!Array.isArray(d.e))throw new Error('bad');const e=[];
  for(const x of d.e.slice(0,2000)){if(!Array.isArray(x))continue;
    if(x[0]===0&&typeof x[1]==='string'&&/^[0-9a-f]{1,32}$/i.test(x[1]))e.push([0,x[1].toLowerCase(),toQty(x[2])]);
    else if(x[0]===1&&typeof x[1]==='string'&&Array.isArray(x[3])){const urls=x[3].slice(0,2).map(webUrl).filter(Boolean);if(urls.length)e.push([1,x[1].slice(0,300),toQty(x[2]),urls,str(x[4],300)]);}}
  return {v:1,n:str(d.n,200)||T('Lista condivisa'),e};}
async function packList(l){const e=[];let skipped=0;
  for(const x of l.entries){if(x.kind==='sf')e.push([0,x.sfId.replace(/-/g,''),x.qty]);
    else if(x.kind!=='custom'&&(x.faces||[]).length&&x.faces.every(f=>/^https?:/.test(f.png||f.normal||'')))e.push([1,x.name,x.qty,x.faces.map(f=>f.png||f.normal),x.set||'']);
    else skipped+=x.qty;}
  return {code:await zipText(JSON.stringify({v:1,n:l.name,e})),skipped};}
$('#lShare').onclick=async()=>{const l=curList();const {code,skipped}=await packList(l);const url=location.href.split('#')[0]+'#share='+code;
  const m=modal(`<h3>Condividi «${esc(l.name)}»</h3><p class="small">Chi apre questo link vede la lista e può importarla nella sua ManaForge Studio. Non serve nessun account: i dati sono dentro il link.</p>
    <div class="row"><input class="in grow" readonly value="${esc(url)}" aria-label="Link"><button type="button" class="btn sm pri" data-cp>Copia</button></div>
    ${skipped?`<p class="small mute">${esc(T('{} carte personali non sono incluse: le loro immagini sono solo su questo dispositivo. Pubblicale dalla sezione Community per condividerle.',skipped))}</p>`:''}
    <div class="qrbox row center" data-qr style="margin-top:12px"></div>`);
  $('[data-cp]',m.el).onclick=async()=>{try{await navigator.clipboard.writeText(url);toast('Link copiato','ok');}catch(e){$('input',m.el).select();}};
  try{await loadScript('vendor/qrcode.js',QR_SRI);if(url.length<2900){const q=qrcode(0,'L');q.addData(url);q.make();$('[data-qr]',m.el).innerHTML=q.createSvgTag(4,8)+'<p class="small mute" style="width:100%;text-align:center">Inquadralo con l\'iPad o il telefono per aprire la lista lì.</p>';}
    else $('[data-qr]',m.el).innerHTML='<p class="small mute">La lista è troppo lunga per un codice QR: usa il link.</p>';}catch(e){}};
async function openShared(code){let d;try{d=cleanShared(JSON.parse(await unzipText(code)));if(!d.e.length)throw 0;}catch(e){return toast('Link di condivisione non valido o incompleto','bad');}
  const n=d.e.reduce((a,x)=>a+x[2],0);if(document.querySelector('.ov [data-shared]'))return;const sig='s'+crc32(new TextEncoder().encode(code)).toString(36),prev=S.lists.find(l=>l.share===sig);
  const m=modal(`<h3 data-shared>Lista condivisa</h3><p>«${esc(d.n)}» · ${esc(T('{} carte',n))}</p>${prev?`<p class="small note" data-again>${esc(T('Hai già importato questa lista: «{}». Importandola di nuovo ne crei una copia.',prev.name))}</p>`:''}<p class="small mute">Le carte di Scryfall vengono scaricate al momento dell'importazione.</p><div class="row end"><button type="button" class="btn ghost" data-c>Annulla</button><button type="button" class="btn pri" data-i>Importa come nuova lista</button></div>`);
  $('[data-c]',m.el).onclick=()=>m.close();
  $('[data-i]',m.el).onclick=async e=>{e.target.disabled=true;e.target.textContent='Importo…';const l={id:uid(),name:d.n+T(' (condivisa)'),entries:[],created:Date.now(),share:sig};
    const ids=d.e.filter(x=>x[0]===0).map(x=>x[1].replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,'$1-$2-$3-$4-$5'));const found=new Map();
    try{for(let i=0;i<ids.length;i+=75){const r=await sfGet('/cards/collection',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identifiers:ids.slice(i,i+75).map(id=>({id}))})});r.data.forEach(c=>found.set(c.id,c));if(i+75<ids.length)await sleep(550);}}catch(err){toast(sfErr(err),'bad');}
    for(const x of d.e){if(x[0]===0){const c=found.get(x[1].replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,'$1-$2-$3-$4-$5'));if(c){const en=sfEntry(c);l.entries.push({...en,key:'sf:'+c.id,uid:uid(),qty:x[2]});}}
      else{const id=uid();l.entries.push({kind:'img',imgId:id,name:x[1],set:x[4],faces:x[3].map(u=>({name:x[1],png:u,normal:u})),key:'img:'+id,uid:uid(),qty:x[2]});}}
    S.lists.push(l);S.cur=l.id;await saveList(l);m.close();go('collezione');refreshLists();toast(`Importata «${l.name}»`,'ok');};}
