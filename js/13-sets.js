'use strict';
/* ---------------- set personalizzati e buste casuali ---------------- */
S.sets=[];S.curSet=null;
const RORD={common:0,uncommon:1,rare:2,mythic:3,special:2,bonus:2};
const RLAB={common:'Comune',uncommon:'Non comune',rare:'Rara',mythic:'Mitica',special:'Speciale'};
const SET_T=new Map();
const curSet=()=>S.sets.find(s=>s.id===S.curSet)||S.sets[0]||null;
async function saveSet(st){st.updated=Date.now();await store.put('kv',st);}
const setCards=st=>st.cards.map(id=>S.cards.find(c=>c.id===id)).filter(Boolean);
/* immagini pronte prima di ridisegnare una carta salvata */
function waitImg(src){return new Promise(res=>{if(!src)return res();getImg(src);let n=0;const t=setInterval(()=>{const e=IMGS.get(src);if(!e||e.ok||e.err||++n>100){clearInterval(t);res();}},50);});}
function waitSvgs(d){const urls=[];for(const s of [...symList(d.cost),...symList(d.rules),...symList(d.adv?.cost),...(d.abilities||[]).flatMap(a=>symList(a.text))])urls.push(`https://svgs.scryfall.io/card-symbols/${encodeURIComponent(symNorm(s))}.svg`);
  if(d.setCode)urls.push(`https://svgs.scryfall.io/sets/${encodeURIComponent(d.setCode.trim().toLowerCase())}.svg`);
  return Promise.all([...new Set(urls)].map(u=>new Promise(res=>{getSvg(u);let n=0;const t=setInterval(()=>{const e=SVGS.get(u);if(!e||e.ok||e.err||++n>100){clearInterval(t);res();}},50);})));}
async function rerender(rec){const d=mergeCard(rec.data);const pr=activePreset(d);
  await Promise.all([d.art,d.setSymbol,d.watermark,d.overlay,d.split?.art,...(pr?pr.layers.map(l=>l.src):[])].filter(Boolean).map(waitImg));if(d.symStyle==='scryfall')await waitSvgs(d);
  rec.render=renderToCanvas(d).toDataURL('image/jpeg',.93);rec.thumb=await makeThumb(rec.render);rec.updated=Date.now();await store.put('cards',rec);}
function renderSets(){const sel=$('#stSel'),st=curSet();sel.dataset.noi18n='';
  sel.innerHTML=S.sets.length?S.sets.map(s=>`<option value="${esc(s.id)}">${esc(s.name)} (${setCards(s).length})</option>`).join(''):'<option value="">Nessun set</option>';sel.value=st?.id||'';$('#stDel').disabled=!st;
  if(!st){$('#stBody').innerHTML='<div class="empty">Crea un set per raggruppare le tue carte, numerarle e aprire buste casuali.</div>';$('#stSide').innerHTML='';return;}
  const cards=setCards(st),cnt={};cards.forEach(c=>{const r=c.data.rarity||'common';cnt[r]=(cnt[r]||0)+1;});
  $('#stBody').innerHTML=`<div class="two" style="margin-bottom:12px"><label class="f"><span>Nome</span><input class="in" data-sf="name" value="${esc(st.name)}"></label><label class="f"><span>Sigla (3-4 lettere)</span><input class="in" data-sf="code" value="${esc(st.code)}" maxlength="5"></label></div>
    <p class="mute small">${T('{} carte',cards.length)} · ${Object.entries(cnt).sort((a,b)=>RORD[a[0]]-RORD[b[0]]).map(([r,n])=>`${T(RLAB[r]||r)} ${n}`).join(' · ')||T('nessuna carta')}</p>
    <div class="grid sm">${cards.map((c,i)=>`<div class="tile" data-id="${esc(c.id)}"><img src="${esc(c.thumb||c.render)}" alt="" loading="lazy"><span data-noi18n>${String(i+1).padStart(3,'0')} · ${esc(c.name)} · ${esc(T(RLAB[c.data.rarity]||''))}</span>
      <div class="row" style="gap:4px"><button type="button" class="ib" data-mv="-1" ${i?'':'disabled'} aria-label="Prima">↑</button><button type="button" class="ib" data-mv="1" ${i<cards.length-1?'':'disabled'} aria-label="Dopo">↓</button><button type="button" class="ib" data-rm aria-label="Togli dal set">×</button></div></div>`).join('')||'<div class="empty" style="grid-column:1/-1">Aggiungi carte dall\'elenco a destra.</div>'}</div>
    <div class="row" style="margin-top:12px"><button type="button" class="btn sm" id="stSort">Ordina per colore e rarità</button><button type="button" class="btn sm" id="stNum">Numera le carte</button><button type="button" class="btn sm ghost" id="stList">Metti tutto il set in una lista</button></div>`;
  const out=S.cards.filter(c=>!st.cards.includes(c.id));const b=st.booster;
  $('#stSide').innerHTML=`<h2>Aggiungi carte</h2><div class="ctl" style="gap:2px;max-height:280px;overflow:auto">${out.map(c=>`<label class="chk small" data-noi18n><input type="checkbox" value="${esc(c.id)}">${esc(c.name)} <span class="mute">· ${esc(T(RLAB[c.data.rarity]||''))}</span></label>`).join('')||'<p class="mute small">Tutte le tue carte sono già nel set.</p>'}</div>
    ${out.length?'<div class="row"><button type="button" class="btn sm ghost" id="stAll">Tutte / nessuna</button><button type="button" class="btn sm" id="stAdd" style="flex:1">Aggiungi le selezionate</button></div>':''}
    <h2 style="margin-top:8px">Buste casuali</h2>
    <div class="three"><label class="f"><span>Comuni</span><input class="in" type="number" min="0" max="20" data-bf="c" value="${Math.floor(+b.c)||0}"></label><label class="f"><span>Non comuni</span><input class="in" type="number" min="0" max="10" data-bf="u" value="${Math.floor(+b.u)||0}"></label><label class="f"><span>Rare</span><input class="in" type="number" min="0" max="5" data-bf="r" value="${Math.floor(+b.r)||0}"></label></div>
    <label class="f"><span>Una rara su … è mitica</span><input class="in" type="number" min="1" max="20" data-bf="m" value="${Math.floor(+b.m)||1}"></label>
    <div class="row"><label class="f" style="flex:1"><span>Quante buste</span><input class="in" type="number" min="1" max="36" id="stN" value="6"></label><button type="button" class="btn pri" id="stOpen" style="align-self:end">Apri le buste</button></div>
    <p class="mute small" style="margin:0">Senza carte di una rarità, quello slot usa la rarità inferiore. Le buste aperte diventano una lista pronta da stampare, una busta dopo l'altra.</p>
    <h2 style="margin-top:8px">Pubblica</h2><p class="mute small" style="margin:0">Il set si pubblica come repository dalla sezione Community: scegli lì le sue carte.</p>`;}
function drawN(pool,n,used){const out=[];const avail=pool.filter(c=>!used.has(c.id));for(let i=0;i<n;i++){const src=avail.length?avail:pool;if(!src.length)break;const k=Math.floor(Math.random()*src.length);const c=src[k];out.push(c);used.add(c.id);if(src===avail)avail.splice(k,1);}return out;}
function openBooster(st){const cards=setCards(st),by=r=>cards.filter(c=>(c.data.rarity==='special'||c.data.rarity==='bonus'?'rare':c.data.rarity||'common')===r);
  const C0=by('common'),U=by('uncommon'),R0=by('rare'),M=by('mythic'),b=st.booster,used=new Set(),pack=[];
  const pick=(pools,n)=>{const p=pools.find(x=>x.length)||[];return drawN(p,n,used);};
  for(let i=0;i<b.r;i++){const myth=M.length&&(!R0.length||Math.random()<1/Math.max(1,b.m));pack.push(...pick(myth?[M,R0,U,C0]:[R0,M,U,C0],1));}
  pack.push(...pick([U,C0,R0],+b.u||0));pack.push(...pick([C0,U],+b.c||0));return pack;}
$('#stSel').onchange=e=>{S.curSet=e.target.value;renderSets();};
$('#stNew').onclick=async()=>{const n=await ask('Nome del set',T('Il mio set'));if(!n)return;const st={id:'set:'+uid(),name:n,code:n.replace(/[^A-Za-z]/g,'').slice(0,3).toUpperCase()||'MFS',cards:[],booster:{c:10,u:3,r:1,m:8},created:Date.now()};S.sets.push(st);S.curSet=st.id;await saveSet(st);renderSets();};
$('#stDel').onclick=async()=>{const st=curSet();if(!st||!(await confirmBox(`Eliminare il set «${st.name}»? Le carte restano nella collezione.`)))return;S.sets=S.sets.filter(x=>x!==st);await store.del('kv',st.id);S.curSet=null;renderSets();};
$('#v-set').addEventListener('input',e=>{const st=curSet();if(!st)return;const f=e.target.dataset.sf,bf=e.target.dataset.bf;
  if(f){st[f]=f==='code'?e.target.value.toUpperCase():e.target.value;clearTimeout(SET_T.get(st.id));SET_T.set(st.id,setTimeout(()=>{SET_T.delete(st.id);saveSet(st);const o=$('#stSel').selectedOptions[0];if(o)o.textContent=`${st.name} (${setCards(st).length})`;},400));}
  if(bf){st.booster[bf]=Math.max(0,parseInt(e.target.value)||0);saveSet(st);}});
$('#v-set').addEventListener('click',async e=>{const st=curSet();if(!st)return;const t=e.target.closest('.tile');
  if(t&&e.target.closest('[data-mv]')){const i=st.cards.indexOf(t.dataset.id),j=i+ +e.target.closest('[data-mv]').dataset.mv;[st.cards[i],st.cards[j]]=[st.cards[j],st.cards[i]];await saveSet(st);renderSets();return;}
  if(t&&e.target.closest('[data-rm]')){st.cards=st.cards.filter(id=>id!==t.dataset.id);await saveSet(st);renderSets();return;}
  const id=e.target.id;
  if(id==='stAll'){const bs=$$('#stSide input[type=checkbox]'),on=bs.some(b=>!b.checked);bs.forEach(b=>b.checked=on);return;}
  if(id==='stAdd'){const ids=$$('#stSide input[type=checkbox]:checked').map(i=>i.value);if(!ids.length)return toast('Spunta almeno una carta','bad');st.cards.push(...ids);await saveSet(st);renderSets();toast(`${ids.length} carte aggiunte al set`,'ok');}
  if(id==='stSort'){const cards=setCards(st);const key=c=>{const ci=(c.data.colors||[]).filter(k=>'WUBRG'.includes(k));return [ci.length===0?(/land|terra/i.test(c.data.type)?7:6):ci.length>1?5:'WUBRG'.indexOf(ci[0]),RORD[c.data.rarity]??0,nrm(c.name)];};
    cards.sort((a,b)=>{const A=key(a),B=key(b);for(let i=0;i<3;i++){if(A[i]<B[i])return -1;if(A[i]>B[i])return 1;}return 0;});st.cards=cards.map(c=>c.id);await saveSet(st);renderSets();}
  if(id==='stNum'){const cards=setCards(st),n=cards.length;if(!n)return;if(!(await confirmBox(`Numerare ${n} carte (001/${String(n).padStart(3,'0')} …) ? Le carte verranno ridisegnate.`,'Numera')))return;
    const tt=toast('Numero le carte…');for(const [i,c] of cards.entries()){tt.textContent=`Numero le carte… ${i+1}/${n}`;c.data.collector=`${String(i+1).padStart(3,'0')}/${String(n).padStart(3,'0')}`;await rerender(c);if(C.id===c.id){C.collector=c.data.collector;fillForm();requestRender();saveDraft();}}
    tt.remove();refreshMy();renderSets();toast('Carte numerate','ok');}
  if(id==='stList'){const cards=setCards(st);if(!cards.length)return;const l={id:uid(),name:T('Set {}',st.name),entries:cards.map(c=>({kind:'custom',cardId:c.id,name:c.name,key:'c:'+c.id,uid:uid(),qty:1})),created:Date.now()};S.lists.push(l);S.cur=l.id;await saveList(l);refreshLists();toast(`Creata la lista «${l.name}»`,'ok');}
  if(id==='stOpen'){const n=Math.max(1,Math.min(36,parseInt($('#stN').value)||1));if(!setCards(st).length)return toast('Il set è vuoto','bad');if(!((+st.booster.c||0)+(+st.booster.u||0)+(+st.booster.r||0)))return toast('La busta è vuota: indica almeno una carta tra comuni, non comuni e rare','bad');
    const packs=Array.from({length:n},()=>openBooster(st));
    const m=modal(`<h3>${n} buste di «${esc(st.name)}»</h3>${packs.map((p,i)=>`<p class="small mute" style="margin:12px 0 6px">${T('Busta {} · {} carte',i+1,p.length)}</p><div class="grid sm">${p.map(c=>`<div class="tile"><img src="${esc(c.thumb||c.render)}" alt="" loading="lazy"><span data-noi18n>${esc(c.name)}</span></div>`).join('')}</div>`).join('')}
      <div class="row end" style="margin-top:14px"><button type="button" class="btn ghost" data-again>Riapri</button><button type="button" class="btn pri" data-keep>Crea la lista da stampare</button></div>`,{wide:'x'});
    $('[data-again]',m.el).onclick=()=>{m.close();$('#stOpen').click();};
    $('[data-keep]',m.el).onclick=async()=>{const l={id:uid(),name:T('Buste {} ({})',st.name,n),entries:[],created:Date.now()};packs.forEach((p,bi)=>p.forEach(c=>l.entries.push({kind:'custom',cardId:c.id,name:c.name,key:`c:${c.id}:b${bi}:${uid()}`,uid:uid(),qty:1})));
      S.lists.push(l);S.cur=l.id;await saveList(l);m.close();refreshLists();toast(`Creata la lista «${l.name}»: la trovi in Stampa proxy`,'ok');};}});
