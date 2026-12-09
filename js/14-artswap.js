'use strict';
/* ---------------- sostituisci solo l'illustrazione di una carta di Scryfall ----------------
   L'area dell'illustrazione si trova cercando il ritaglio art_crop di Scryfall dentro l'immagine intera;
   poi si può correggere a mano. Il resto della carta resta quello originale. */
function grayOf(img,w,h){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0,w,h);
  const d=x.getImageData(0,0,w,h).data,g=new Float32Array(w*h);for(let i=0;i<g.length;i++)g[i]=d[i*4]*.299+d[i*4+1]*.587+d[i*4+2]*.114;return g;}
/* correlazione normalizzata su punti campione: 1 = identico */
function nccAt(G,W,T,pts,ox,oy){let s=0,ss=0,st=0;const n=pts.length;for(const [i,tv] of pts){const v=G[(oy+(i>>>16))*W+ox+(i&65535)];s+=v;ss+=v*v;st+=v*tv;}
  const m=s/n,vv=ss/n-m*m;return vv<1?-1:(st/n-m*pts.mean)/Math.sqrt(vv*pts.var);}
function samplePts(T,tw,th,n,seed){const r=seeded(seed),pts=[];let s=0,ss=0;for(let k=0;k<n;k++){const px=Math.floor(r()*tw),py=Math.floor(r()*th),v=T[py*tw+px];pts.push([(py<<16)|px,v]);s+=v;ss+=v*v;}
  pts.mean=s/n;pts.var=Math.max(1,ss/n-pts.mean*pts.mean);return pts;}
function findArt(card,art){
  const CWp=card.naturalWidth,CHp=card.naturalHeight,ar=art.naturalHeight/art.naturalWidth;
  /* passata grossolana su un'immagine piccola */
  const k=110/CWp,W=110,H=Math.round(CHp*k),G=grayOf(card,W,H);let best={s:-2};
  for(let tw=Math.round(W*.42);tw<=W-2;tw+=2)for(const af of [.92,.96,1,1.04,1.08]){const th=Math.round(tw*ar*af);if(th<8||th>=H)continue;
    const T=grayOf(art,tw,th),pts=samplePts(T,tw,th,160,tw*7+th);
    for(let oy=0;oy+th<=H;oy++)for(let ox=0;ox+tw<=W;ox++){const s=nccAt(G,W,T,pts,ox,oy);if(s>best.s)best={s,x:ox/k,y:oy/k,w:tw/k,h:th/k};}}
  if(best.s<.3)return null;
  /* rifinitura a piena risoluzione attorno al risultato */
  const F=grayOf(card,CWp,CHp);let fine={s:-2};
  for(const dw of [-.03,-.02,-.01,0,.01,.02,.03])for(const dh of [-.03,-.015,0,.015,.03]){const tw=Math.round(best.w*(1+dw)),th=Math.round(best.h*(1+dh));if(tw<20||th<20||tw>CWp||th>CHp)continue;
    const T=grayOf(art,tw,th),pts=samplePts(T,tw,th,700,tw+th*3),cx=Math.round(best.x+(best.w-tw)/2),cy=Math.round(best.y+(best.h-th)/2);
    for(let oy=cy-6;oy<=cy+6;oy++)for(let ox=cx-6;ox<=cx+6;ox++){if(ox<0||oy<0||ox+tw>CWp||oy+th>CHp)continue;const s=nccAt(F,CWp,T,pts,ox,oy);if(s>fine.s)fine={s,x:ox,y:oy,w:tw,h:th};}}
  return fine.s>.55?fine:null;}
/* area tipica quando il ritaglio non si trova (proporzioni dell'immagine png di Scryfall) */
function defaultArtRect(c,W,H){const old=['1993','1997'].includes(c.frame);const r=old?{x:.088,y:.092,w:.824,h:.476}:{x:.076,y:.113,w:.848,h:.444};return {x:Math.round(r.x*W),y:Math.round(r.y*H),w:Math.round(r.w*W),h:Math.round(r.h*H)};}

async function openArtSwap(c,face=0){
  const faces=sfFaces(c);if(!faces.length)return toast('Questa carta non ha immagini su Scryfall','bad');
  const st={face:Math.min(face,faces.length-1),card:null,rect:null,art:null,z:1,ox:.5,oy:.5,shadow:true,orig:false,area:false};
  const m=modal(`<h3>${esc(T('Sostituisci l\'illustrazione · {}',c.printed_name||c.name))}</h3>
    <div class="swap"><div class="swapcv"><canvas width="745" height="1040" data-cv aria-label="${esc(T('Anteprima'))}"></canvas><p class="mute small" data-st>${esc(T('Carico la carta…'))}</p></div>
    <div class="ctl" style="gap:10px;min-width:0">
      ${faces.length>1?`<label class="f"><span>${esc(T('Faccia'))}</span><select class="in" data-face>${faces.map((f,i)=>`<option value="${i}">${esc(f.name)}</option>`).join('')}</select></label>`:''}
      <div class="f"><span>${esc(T('Nuova illustrazione'))}</span><div class="row"><label class="btn sm">${esc(T('Scegli file'))}<input type="file" accept="image/*" data-file hidden></label><span class="mute small">${esc(T('oppure incollala con Ctrl+V'))}</span></div>
        <div class="row"><input class="in" type="url" placeholder="https://… ${esc(T('indirizzo dell\'immagine'))}" data-url style="flex:1"><button type="button" class="btn sm" data-urlgo>${esc(T('Usa'))}</button></div></div>
      <label class="f"><span>${esc(T('Zoom'))}</span><input type="range" min="1" max="4" step=".01" value="1" data-zoom></label>
      <p class="mute small" style="margin:0">${esc(T('Trascina sull\'anteprima per spostare l\'illustrazione, rotellina per lo zoom.'))}</p>
      <label class="chk small"><input type="checkbox" data-sh checked>${esc(T('Leggera ombra sui bordi (si fonde meglio con la cornice)'))}</label>
      <details><summary>${esc(T('Area da sostituire'))}</summary><div class="ctl" style="gap:8px;margin-top:8px">
        <label class="chk small"><input type="checkbox" data-area>${esc(T('Modifica l\'area trascinando sull\'anteprima'))}</label>
        <div class="row">${['x','y','w','h'].map(k=>`<label class="f" style="flex:1;min-width:60px"><span>${{x:'X',y:'Y',w:T('Larghezza'),h:T('Altezza')}[k]}</span><input class="in" type="number" data-r="${k}"></label>`).join('')}</div>
        <div class="row"><button type="button" class="btn sm" data-grow="-2">−2 px</button><button type="button" class="btn sm" data-grow="2">+2 px</button><button type="button" class="btn sm ghost" data-redo>${esc(T('Rileva di nuovo'))}</button></div>
        <p class="mute small" style="margin:0">${esc(T('Sulle carte senza bordo o full-art l\'illustrazione passa sotto il testo: restringi l\'area alla parte sopra la riga del tipo.'))}</p></div></details>
      ${isVeilFrame(c)?`<p class="note small" style="margin:0">${esc(T('Questa carta ha la cornice trasparente: la vecchia illustrazione si vede anche sotto la cornice e il testo, e dall\'immagine non si può separare. Per un risultato pulito usa «Rifalla nell\'editor»: ricostruisco la carta con i suoi testi e una cornice trasparente, con la tua illustrazione sotto.'))}</p>`:''}
      <button type="button" class="btn sm ghost" data-orig>${esc(T('Tieni premuto per vedere l\'originale'))}</button>
      <div class="row" style="margin-top:auto"><select class="in sm listSel" style="width:auto"></select><input type="number" class="in sm" value="1" min="1" max="99" data-q aria-label="${esc(T('Quantità'))}" style="width:64px"></div>
      <div class="row"><button type="button" class="btn pri" data-add disabled>${esc(T('Aggiungi alla lista'))}</button><button type="button" class="btn ghost" data-ed disabled title="${esc(T('Ricostruisce la carta nell\'editor di ManaForge, con i suoi testi e la nuova illustrazione'))}">${esc(T('Rifalla nell\'editor'))}</button><button type="button" class="btn ghost" data-dl disabled>${esc(T('Scarica immagine'))}</button></div>
    </div></div>`,{wide:'x',onClose:()=>document.removeEventListener('paste',onPaste)});
  fillListSelects(m.el);
  const cv=$('[data-cv]',m.el),x=cv.getContext('2d'),stEl=$('[data-st]',m.el);
  const draw=()=>{if(!st.card)return;x.clearRect(0,0,cv.width,cv.height);x.drawImage(st.card,0,0,cv.width,cv.height);const r=st.rect;
    if(r&&st.art&&!st.orig){x.save();x.beginPath();x.rect(r.x,r.y,r.w,r.h);x.clip();x.fillStyle='#000';x.fillRect(r.x,r.y,r.w,r.h);
      const a=st.art,s=Math.max(r.w/a.naturalWidth,r.h/a.naturalHeight)*st.z,dw=a.naturalWidth*s,dh=a.naturalHeight*s;
      x.drawImage(a,r.x+(r.w-dw)*st.ox,r.y+(r.h-dh)*st.oy,dw,dh);if(st.shadow)innerShadow(x,r,Math.max(6,r.w*.012),.35);x.restore();}
    if(r&&(st.area||!st.art)&&!st.orig){x.save();x.setLineDash([10,6]);x.lineWidth=3;x.strokeStyle='#ffd23f';x.strokeRect(r.x+1.5,r.y+1.5,r.w-3,r.h-3);
      if(st.area){x.setLineDash([]);x.fillStyle='#ffd23f';for(const [hx,hy] of [[0,0],[1,0],[0,1],[1,1]])x.fillRect(r.x+hx*r.w-9,r.y+hy*r.h-9,18,18);}x.restore();}};
  const syncInputs=()=>{for(const k of ['x','y','w','h'])$(`[data-r=${k}]`,m.el).value=Math.round(st.rect?.[k]??0);};
  const ready=()=>{const ok=!!(st.card&&st.rect&&st.art);$('[data-add]',m.el).disabled=!ok;$('[data-dl]',m.el).disabled=!ok;$('[data-ed]',m.el).disabled=!st.art;};
  async function loadFace(){st.card=null;stEl.textContent=T('Carico la carta…');ready();const f=faces[st.face];
    try{st.card=await loadImg(f.png);}catch(e){stEl.textContent=T('Non riesco a scaricare l\'immagine della carta da Scryfall.');return;}
    cv.width=st.card.naturalWidth;cv.height=st.card.naturalHeight;draw();await detect();}
  async function detect(){stEl.textContent=T('Cerco l\'area dell\'illustrazione…');await sleep(30);const f=faces[st.face];let r=null,score=0;
    if(f.art){try{const a=await loadImg(f.art);const t=findArt(st.card,a);if(t){score=t.s;r={x:t.x-2,y:t.y-2,w:t.w+4,h:t.h+4};}}catch(e){}}
    if(r)stEl.textContent=T('Area trovata automaticamente (affidabilità {}%). Se serve, correggila in «Area da sostituire».',Math.round(score*100));
    else{r=defaultArtRect(c,st.card.naturalWidth,st.card.naturalHeight);stEl.textContent=T('Non ho trovato l\'area con certezza: ne ho messa una tipica, controllala in «Area da sostituire».');m.el.querySelector('details').open=true;}
    st.rect=r;syncInputs();ready();draw();}
  async function setArt(src){try{st.art=await loadImg(src);st.src=src;st.z=1;st.ox=st.oy=.5;$('[data-zoom]',m.el).value=1;ready();draw();}catch(e){toast(T('Non riesco a caricare l\'immagine'),'bad');}}
  function onPaste(e){const it=[...(e.clipboardData?.items||[])].find(i=>i.type.startsWith('image/'));if(!it)return;e.preventDefault();readFile(it.getAsFile()).then(setArt);}
  document.addEventListener('paste',onPaste);
  $('[data-file]',m.el).onchange=async e=>{const f=e.target.files[0];if(f)setArt(await readFile(f));e.target.value='';};
  $('[data-urlgo]',m.el).onclick=()=>{const u=$('[data-url]',m.el).value.trim();if(/^https?:\/\//.test(u))setArt(u);else toast(T('Serve un indirizzo che inizi con https://'),'bad');};
  $('[data-zoom]',m.el).oninput=e=>{st.z=+e.target.value;draw();};
  $('[data-sh]',m.el).onchange=e=>{st.shadow=e.target.checked;draw();};
  $('[data-area]',m.el).onchange=e=>{st.area=e.target.checked;draw();};
  if(faces.length>1)$('[data-face]',m.el).onchange=e=>{st.face=+e.target.value;loadFace();};
  m.el.addEventListener('input',e=>{const k=e.target.dataset.r;if(!k||!st.rect)return;const v=parseFloat(e.target.value);if(!isNaN(v)){st.rect[k]=Math.max(k==='w'||k==='h'?10:0,v);draw();}});
  m.el.addEventListener('click',e=>{const g=e.target.closest('[data-grow]');if(g&&st.rect){const d=+g.dataset.grow;st.rect={x:st.rect.x-d,y:st.rect.y-d,w:st.rect.w+2*d,h:st.rect.h+2*d};syncInputs();draw();}
    if(e.target.closest('[data-redo]')&&st.card)detect();});
  const ob=$('[data-orig]',m.el);ob.onpointerdown=()=>{st.orig=true;draw();};ob.onpointerup=ob.onpointerleave=()=>{st.orig=false;draw();};
  /* trascinamento: sposta l'illustrazione, oppure l'area e i suoi angoli */
  const pos=e=>{const b=cv.getBoundingClientRect();return {x:(e.clientX-b.left)*cv.width/b.width,y:(e.clientY-b.top)*cv.height/b.height};};
  let drag=null;
  cv.onpointerdown=e=>{if(!st.rect)return;const p=pos(e),r=st.rect;cv.setPointerCapture(e.pointerId);
    if(st.area){const hit=(hx,hy)=>Math.abs(p.x-(r.x+hx*r.w))<24&&Math.abs(p.y-(r.y+hy*r.h))<24;let mode='move';for(const [hx,hy] of [[0,0],[1,0],[0,1],[1,1]])if(hit(hx,hy))mode=[hx,hy];drag={p,r:{...r},mode};}
    else if(st.art)drag={p,ox:st.ox,oy:st.oy,mode:'art'};};
  cv.onpointermove=e=>{if(!drag)return;const p=pos(e),dx=p.x-drag.p.x,dy=p.y-drag.p.y,r=drag.r;
    if(drag.mode==='art'){const a=st.art,R=st.rect,s=Math.max(R.w/a.naturalWidth,R.h/a.naturalHeight)*st.z,ex=a.naturalWidth*s-R.w,ey=a.naturalHeight*s-R.h;
      st.ox=ex>0?clamp(drag.ox-dx/ex,0,1):.5;st.oy=ey>0?clamp(drag.oy-dy/ey,0,1):.5;}
    else if(drag.mode==='move')st.rect={...r,x:r.x+dx,y:r.y+dy};
    else{const [hx,hy]=drag.mode,n={...r};if(hx){n.w=Math.max(20,r.w+dx);}else{n.x=r.x+Math.min(dx,r.w-20);n.w=r.w-(n.x-r.x);}
      if(hy){n.h=Math.max(20,r.h+dy);}else{n.y=r.y+Math.min(dy,r.h-20);n.h=r.h-(n.y-r.y);}st.rect=n;}
    if(drag.mode!=='art')syncInputs();draw();};
  cv.onpointerup=cv.onpointercancel=()=>{drag=null;};
  cv.addEventListener('wheel',e=>{if(!st.art||st.area)return;e.preventDefault();st.z=clamp(st.z*(e.deltaY<0?1.06:1/1.06),1,4);$('[data-zoom]',m.el).value=st.z;draw();},{passive:false});
  const result=()=>{const keep=st.area;st.area=false;draw();const u=cv.toDataURL('image/jpeg',.95);st.area=keep;draw();return u;};
  const nm=()=>T('{} (illustrazione sostituita)',faces[st.face].name);
  $('[data-dl]',m.el).onclick=()=>{try{const keep=st.area;st.area=false;draw();cv.toBlob(b=>{download(b,fname(nm())+'.jpg');st.area=keep;draw();},'image/jpeg',.95);}catch(e){toast(T('Esportazione bloccata da un\'immagine presa da un link (CORS). Caricala come file.'),'bad');}};
  $('[data-add]',m.el).onclick=async()=>{let u;try{u=result();}catch(e){return toast(T('Esportazione bloccata da un\'immagine presa da un link (CORS). Caricala come file.'),'bad');}
    const fs=faces.map((f,i)=>i===st.face?{name:f.name,png:u,normal:u}:{name:f.name,png:f.png,normal:f.normal});
    await addToList($('.listSel',m.el).value,{kind:'img',imgId:uid(),name:nm(),faces:fs},Math.max(1,parseInt($('[data-q]',m.el).value)||1));};
  $('[data-ed]',m.el).onclick=async()=>{if(dirty&&!(await confirmBox(T('Scartare le modifiche nell\'editor?'))))return;
    let art=st.src;if(/^https?:/.test(art)){try{art=await urlToData(art);}catch(e){}}
    const src=c.card_faces&&st.face>0&&c.card_faces[st.face]?{...c,...c.card_faces[st.face],card_faces:null,image_uris:null}:c;
    m.close();toast(T('Importo nell\'editor…'));C=await sfToCard({...src,image_uris:null,card_faces:src.card_faces?src.card_faces.map(f=>({...f,image_uris:null})):src.card_faces});C.art=art;C.artZoom=1;C.artX=0;C.artY=0;
    dirty=true;fillForm();histReset();requestRender();saveDraft();go('editor');};
  loadFace();}
