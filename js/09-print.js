'use strict';
/* ---------------- stampa ---------------- */
const PAPERS={A4:[210,297],Letter:[215.9,279.4],A3:[297,420],Legal:[215.9,355.6]};
function pageGeom(){const P=S.print;let [pw,ph]=PAPERS[P.paper]||PAPERS.A4;if(P.land)[pw,ph]=[ph,pw];const k=clamp(+P.scale||100,25,400)/100,cw=63*k,ch=88*k,g=clamp(+P.gap||0,0,50),m=clamp(+P.margin||0,0,Math.min(pw,ph)/3);
  const cols=Math.max(1,Math.floor((pw-2*m+g)/(cw+g))),rows=Math.max(1,Math.floor((ph-2*m+g)/(ch+g)));const gw=cols*cw+(cols-1)*g,gh=rows*ch+(rows-1)*g;
  return {pw,ph,cw,ch,g,cols,rows,per:cols*rows,gw,gh,ox:(pw-gw)/2,oy:(ph-gh)/2,fits:cw<=pw&&ch<=ph};}
/* slot di stampa: fronte e, in fronte/retro, il retro che gli va dietro */
function printSlots(){const l=curList(),P=S.print;const slots=[];let missing=0;if(!l)return {slots,missing};
  const common=P.duplex&&P.backMode==='common'&&S.backImg?S.backImg:null;
  for(const e of l.entries){let set=[];
    if(e.kind==='custom'){const r=S.cards.find(c=>c.id===e.cardId);if(!r){missing++;continue;}const bk=r.data?.backId?S.cards.find(c=>c.id===r.data.backId)?.render:null;
      set=P.duplex?[{f:r.render,b:bk||common}]:[{f:r.render,b:null},...(bk&&P.backs?[{f:bk,b:null}]:[])];}
    else{const fs=(e.faces||[]).map(x=>x.png||x.normal).filter(Boolean);if(!fs.length)continue;
      set=P.duplex?[{f:fs[0],b:fs[1]||common}]:(P.backs?fs:fs.slice(0,1)).map(f=>({f,b:null}));}
    for(let q=0;q<e.qty;q++)slots.push(...set);}
  return {slots,missing};}
function buildPages(){const {slots,missing}=printSlots(),G=pageGeom(),P=S.print,pages=[];
  const pos=i=>({x:G.ox+(i%G.cols)*(G.cw+G.g),y:G.oy+Math.floor(i/G.cols)*(G.ch+G.g)});
  for(let p=0;p*G.per<slots.length;p++){const chunk=slots.slice(p*G.per,(p+1)*G.per),no=p+1;
    pages.push({kind:'front',no,items:chunk.map((s,i)=>({src:s.f,...pos(i),rot:0}))});
    if(P.duplex){const items=[];chunk.forEach((s,i)=>{if(!s.b)return;const {x,y}=pos(i);let bx=x,by=y,rot=0;if(P.flip==='short'){by=G.ph-y-G.ch;rot=180;}else bx=G.pw-x-G.cw;
        items.push({src:s.b,x:bx+(+P.bx||0),y:by+(+P.by||0),rot});});pages.push({kind:'back',no,items});}}
  return {pages,G,count:slots.length,missing};}
function sheetHTML(pg,G,mm){
  const X=v=>mm?v+'mm':(v/G.pw*100)+'%',Y=v=>mm?v+'mm':(v/G.ph*100)+'%';
  let h=`<div class="sheet" style="${mm?`width:${G.pw}mm;height:${G.ph}mm`:`aspect-ratio:${G.pw}/${G.ph}`}">`;
  if(S.print.black&&pg.items.length){const x0=Math.min(...pg.items.map(i=>i.x))-1,y0=Math.min(...pg.items.map(i=>i.y))-1,x1=Math.max(...pg.items.map(i=>i.x))+G.cw+1,y1=Math.max(...pg.items.map(i=>i.y))+G.ch+1;
    h+=`<div class="blk" style="left:${X(x0)};top:${Y(y0)};width:${X(x1-x0)};height:${Y(y1-y0)}"></div>`;}
  for(const it of pg.items)h+=`<img src="${esc(it.src)}" alt="" style="left:${X(it.x)};top:${Y(it.y)};width:${X(G.cw)};height:${Y(G.ch)}${it.rot?';transform:rotate(180deg)':''}">`;
  if(S.print.marks&&pg.kind==='front'){const xs=new Set(),ys=new Set();for(let c=0;c<G.cols;c++){const a=G.ox+c*(G.cw+G.g);xs.add(a.toFixed(3));xs.add((a+G.cw).toFixed(3));}for(let r=0;r<G.rows;r++){const a=G.oy+r*(G.ch+G.g);ys.add(a.toFixed(3));ys.add((a+G.ch).toFixed(3));}
    const L=Math.min(5,G.oy-1.5),Lx=Math.min(5,G.ox-1.5);
    if(L>.5)for(const x of xs)h+=`<i class="cm v" style="left:${X(+x)};top:${Y(G.oy-1.5-L)};height:${Y(L)}"></i><i class="cm v" style="left:${X(+x)};top:${Y(G.oy+G.gh+1.5)};height:${Y(L)}"></i>`;
    if(Lx>.5)for(const y of ys)h+=`<i class="cm h" style="top:${Y(+y)};left:${X(G.ox-1.5-Lx)};width:${X(Lx)}"></i><i class="cm h" style="top:${Y(+y)};left:${X(G.ox+G.gw+1.5)};width:${X(Lx)}"></i>`;}
  return h+'</div>';}
function renderPrint(){fillListSelects();const P=S.print;$$('#prForm [data-p]').forEach(el=>{const v=P[el.dataset.p];if(el.type==='checkbox')el.checked=!!v;else el.value=v??'';});
  $$('#prForm [data-dx]').forEach(el=>el.hidden=!P.duplex);$$('#prForm [data-ndx]').forEach(el=>el.hidden=!!P.duplex);
  $('#backPrev').innerHTML=S.backImg?`<img src="${esc(S.backImg)}" alt="Retro comune">`:'<span class="mute small">Nessuna immagine di retro</span>';
  const {pages,G,count,missing}=buildPages(),fronts=pages.filter(p=>p.kind==='front').length;
  $('#prSum').textContent=count?T('{} carte · {}×{} per foglio · {} {} {}',count,G.cols,G.rows,fronts,T(fronts===1?'foglio':'fogli'),P.paper)+(P.duplex?T(' fronte/retro'):'')+(missing?T(' · {} carte personali non più esistenti saltate',missing):'')+(G.fits?'':' · '+T('ATTENZIONE: alla scala {}% la carta non entra nel foglio',P.scale)):T('La lista selezionata è vuota.');
  $('#prPrev').innerHTML=pages.slice(0,40).map(pg=>`<div>${sheetHTML(pg,G,false)}<div class="pgn">${T('Foglio {} di {}',pg.no,fronts)}${P.duplex?T(pg.kind==='front'?' · fronte':' · retro'):''}</div></div>`).join('')+(pages.length>40?`<p class="mute small">Anteprima limitata alle prime 40 pagine.</p>`:'');}
$('#prForm').addEventListener('submit',e=>e.preventDefault());
$('#prForm').addEventListener('input',e=>{const k=e.target.dataset.p;if(!k)return;S.print[k]=e.target.type==='checkbox'?e.target.checked:e.target.value;store.put('kv',{id:'print',v:S.print}).catch(()=>{});renderPrint();});
$('#backFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;S.backImg=await readFile(f);await store.put('kv',{id:'backimg',v:S.backImg}).catch(()=>{});if(S.print.backMode!=='common'){S.print.backMode='common';store.put('kv',{id:'print',v:S.print}).catch(()=>{});}renderPrint();};
$('#backClear').onclick=async()=>{S.backImg='';await store.del('kv','backimg').catch(()=>{});renderPrint();};
const tooBig=G=>!G.fits&&(toast(T('Alla scala {}% la carta non entra nel foglio: riduci la scala o scegli un foglio più grande.',S.print.scale),'bad'),true);
$('#prGo').onclick=async()=>{const {pages,G,count}=buildPages();if(!count)return toast('La lista è vuota','bad');if(tooBig(G))return;
  $('#printRoot').innerHTML=pages.map(pg=>sheetHTML(pg,G,true)).join('');$('#pageStyle').textContent=`@page{size:${G.pw}mm ${G.ph}mm;margin:0}`;
  const t=toast('Preparo le immagini per la stampa…');await Promise.all($$('#printRoot img').map(i=>i.decode().catch(()=>{})));t.remove();window.print();};
$('#prPdf').onclick=async()=>{const {pages,G,count}=buildPages();if(!count)return toast('La lista è vuota','bad');if(tooBig(G))return;const btn=$('#prPdf');btn.disabled=true;const t=toast('Genero il PDF…');
  try{await loadScript('vendor/jspdf.umd.min.js','sha384-qovJwSBbRDPP5cEjCp8S0UP66wrvnjaa60XMOGzTNanrThcrGfXfnZkvgY8N1KT3');const {jsPDF}=window.jspdf;const ori=G.pw>G.ph?'landscape':'portrait';
    const doc=new jsPDF({unit:'mm',format:[G.pw,G.ph],orientation:ori,compress:true});const cache=new Map();let done=0;const tot=pages.reduce((a,p)=>a+p.items.length,0);
    for(const [pi,pg] of pages.entries()){if(pi)doc.addPage([G.pw,G.ph],ori);
      if(S.print.black&&pg.items.length){const x0=Math.min(...pg.items.map(i=>i.x))-1,y0=Math.min(...pg.items.map(i=>i.y))-1,x1=Math.max(...pg.items.map(i=>i.x))+G.cw+1,y1=Math.max(...pg.items.map(i=>i.y))+G.ch+1;doc.setFillColor(0,0,0);doc.rect(x0,y0,x1-x0,y1-y0,'F');}
      for(const it of pg.items){t.textContent=`Genero il PDF… ${++done}/${tot}`;let d;try{d=await toJpeg(it.src,cache,it.rot);}catch(err){throw new Error(`un'immagine non è scaricabile dal suo sito (${pg.kind==='back'?'retro':'fronte'} del foglio ${pg.no})`);}
        doc.addImage(d,'JPEG',it.x,it.y,G.cw,G.ch,undefined,'FAST');}
      if(S.print.marks&&pg.kind==='front'){doc.setDrawColor(0);doc.setLineWidth(.2);const L=Math.min(5,G.oy-1.5),Lx=Math.min(5,G.ox-1.5);
        for(let c=0;c<G.cols;c++)for(const x of [G.ox+c*(G.cw+G.g),G.ox+c*(G.cw+G.g)+G.cw]){if(L>.5){doc.line(x,G.oy-1.5-L,x,G.oy-1.5);doc.line(x,G.oy+G.gh+1.5,x,G.oy+G.gh+1.5+L);}}
        for(let r=0;r<G.rows;r++)for(const y of [G.oy+r*(G.ch+G.g),G.oy+r*(G.ch+G.g)+G.ch]){if(Lx>.5){doc.line(G.ox-1.5-Lx,y,G.ox-1.5,y);doc.line(G.ox+G.gw+1.5,y,G.ox+G.gw+1.5+Lx,y);}}}}
    download(doc.output('blob'),fname(curList().name)+' - proxy.pdf');t.remove();toast('PDF pronto','ok');}
  catch(e){console.error(e);t.remove();toast('PDF non riuscito ('+(e.message||e)+'). Usa «Stampa» e scegli «Salva come PDF».','bad');}
  btn.disabled=false;};
async function loadImg(src){let u=src,tmp=null;if(/^https?:/.test(src)){const r=await fetch(src);if(!r.ok)throw new Error('immagine '+r.status);tmp=u=URL.createObjectURL(await r.blob());}
  const im=new Image();im.src=u;await im.decode();if(tmp)setTimeout(()=>URL.revokeObjectURL(tmp),5000);return im;}
/* esportazione per tipografie: un file per carta, con abbondanza (bleed) ricostruita dai bordi */
const TYPO={mpc:{W:822,H:1122,cw:744,ch:1039,n:'MakePlayingCards'},b3_300:{dpi:300,b:3},b3_600:{dpi:600,b:3},nb_300:{dpi:300,b:0}};
function typoSpec(k){const t=TYPO[k]||TYPO.mpc;if(t.W)return t;const mm=v=>Math.round(v/25.4*t.dpi),cw=mm(63),ch=mm(88),b=mm(t.b);return {W:cw+2*b,H:ch+2*b,cw,ch};}
async function bleedFile(src,sp,type){const im=await loadImg(src);const c=document.createElement('canvas');c.width=sp.W;c.height=sp.H;const x=c.getContext('2d');
  const probe=document.createElement('canvas');probe.width=probe.height=1;const px=probe.getContext('2d');px.drawImage(im,im.naturalWidth*.02,im.naturalHeight*.5,1,1,0,0,1,1);const [r,g,b]=px.getImageData(0,0,1,1).data;
  x.fillStyle=`rgb(${r},${g},${b})`;x.fillRect(0,0,sp.W,sp.H);const ox=Math.round((sp.W-sp.cw)/2),oy=Math.round((sp.H-sp.ch)/2);x.drawImage(im,ox,oy,sp.cw,sp.ch);
  if(ox>0){x.drawImage(c,ox+2,oy,1,sp.ch,0,oy,ox,sp.ch);x.drawImage(c,ox+sp.cw-3,oy,1,sp.ch,ox+sp.cw,oy,sp.W-ox-sp.cw,sp.ch);}
  if(oy>0){x.drawImage(c,0,oy+2,sp.W,1,0,0,sp.W,oy);x.drawImage(c,0,oy+sp.ch-3,sp.W,1,0,oy+sp.ch,sp.W,sp.H-oy-sp.ch);}
  const blob=await new Promise(res=>c.toBlob(res,type==='jpg'?'image/jpeg':'image/png',.95));return new Uint8Array(await blob.arrayBuffer());}
$('#typoGo').onclick=async()=>{const l=curList();if(!l?.entries.length)return toast('La lista è vuota','bad');const sp=typoSpec($('#typoFmt').value),type=$('#typoType').value,ext=type==='jpg'?'jpg':'png';
  const btn=$('#typoGo');btn.disabled=true;const t=toast('Preparo i file…');const files=[],rows=[];let i=0,fail=0;
  const jobs=[];l.entries.forEach(e=>{let fs=[];if(e.kind==='custom'){const r=S.cards.find(c=>c.id===e.cardId);if(!r)return;fs=[r.render];const bk=r.data?.backId&&S.cards.find(c=>c.id===r.data.backId)?.render;if(bk)fs.push(bk);}else fs=(e.faces||[]).map(f=>f.png||f.normal);
    fs.forEach((src,k)=>jobs.push({src,qty:e.qty,name:e.name+(k?' - retro':'')}));});
  for(const j of jobs){i++;t.textContent=`Preparo i file… ${i}/${jobs.length}`;const nm=`${String(i).padStart(3,'0')} ${String(j.qty).padStart(2,'0')}x ${fname(j.name)}.${ext}`;
    try{files.push({name:nm,data:await bleedFile(j.src,sp,type)});rows.push(`${nm}\t${j.qty}`);}catch(e){fail++;rows.push(`${nm}\t${T('NON SCARICABILE')}`);}}
  if(S.backImg){try{files.push({name:`000 retro comune.${ext}`,data:await bleedFile(S.backImg,sp,type)});}catch(e){}}
  files.push({name:'riepilogo.txt',data:new TextEncoder().encode(T(`Lista: ${l.name}\r\nFormato: ${sp.W}x${sp.H} px (carta ${sp.cw}x${sp.ch} px)\r\n\r\nFile\tQuantità\r\n${rows.join('\r\n')}\r\n`))});
  download(makeZip(files),fname(l.name)+' - tipografia.zip');t.remove();toast(fail?`Pacchetto pronto, ma ${fail} immagini non erano scaricabili (vedi riepilogo.txt)`:'Pacchetto per la tipografia pronto',fail?'bad':'ok');btn.disabled=false;};
async function toJpeg(src,cache,rot){const key=src+'|'+(rot||0);if(cache.has(key))return cache.get(key);const im=await loadImg(src);
  const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;const x=c.getContext('2d');
  x.fillStyle=S.print.black?'#000':'#fff';x.fillRect(0,0,c.width,c.height);if(rot){x.translate(c.width,c.height);x.rotate(Math.PI);}x.drawImage(im,0,0);const d=c.toDataURL('image/jpeg',.92);cache.set(key,d);return d;}
/* ---- foglio di calibrazione ---- */
function calSheets(){const P=S.print;let [pw,ph]=PAPERS[P.paper]||PAPERS.A4;if(P.land)[pw,ph]=[ph,pw];const cw=63,ch=88,cx=(pw-cw)/2,cy=(ph-ch)/2+12;
  const ticks=(x0,y0,len,vert)=>{let t='';for(let i=0;i<=len;i++){const L=i%10===0?5:i%5===0?3.5:2;t+=vert?`<line x1="${x0}" y1="${y0+i}" x2="${x0+L}" y2="${y0+i}"/>`:`<line x1="${x0+i}" y1="${y0}" x2="${x0+i}" y2="${y0+L}"/>`;
      if(i%10===0)t+=vert?`<text x="${x0+6.5}" y="${y0+i+1.2}">${i}</text>`:`<text x="${x0+i}" y="${y0+9}" text-anchor="middle">${i}</text>`;}return t;};
  const cross=(x,y)=>`<line x1="${x-6}" y1="${y}" x2="${x+6}" y2="${y}"/><line x1="${x}" y1="${y-6}" x2="${x}" y2="${y+6}"/>`;
  const svg=(body)=>`<div class="sheet" style="width:${pw}mm;height:${ph}mm"><svg xmlns="http://www.w3.org/2000/svg" width="${pw}mm" height="${ph}mm" viewBox="0 0 ${pw} ${ph}" style="position:absolute;inset:0"><g stroke="#000" stroke-width=".2" fill="none" font-family="Inter,Arial,sans-serif" font-size="3">${body}</g></svg></div>`;
  const hx=(pw-100)/2;
  const front=svg(`<g fill="#000" stroke="none"><text x="${pw/2}" y="14" text-anchor="middle" font-size="5" font-weight="700">ManaForge Studio · foglio di calibrazione (${esc(PAPERS[P.paper]?P.paper:'A4')})</text>
      <text x="${pw/2}" y="20" text-anchor="middle" font-size="3">Stampa al 100% («Dimensioni effettive»). Misura il righello: deve essere lungo 100 mm.</text></g>
    <g>${ticks(hx,26,100,false)}<line x1="${hx}" y1="26" x2="${hx+100}" y2="26" stroke-width=".35"/></g>
    <g fill="#000" stroke="#000" stroke-width=".15">${ticks(12,cy-30,150,true).replace(/<line/g,'<line fill="none"')}</g>
    <rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" stroke-width=".35"/>${[[cx,cy],[cx+cw,cy],[cx,cy+ch],[cx+cw,cy+ch]].map(([a,b])=>cross(a,b)).join('')}
    <g fill="#000" stroke="none"><text x="${cx+cw/2}" y="${cy+ch/2}" text-anchor="middle" font-size="4">FRONTE · 63 × 88 mm</text></g>`);
  if(!P.duplex)return [front];
  let bx=cx,by=cy;if(P.flip==='short')by=ph-cy-ch;else bx=pw-cx-cw;bx+=(+P.bx||0);by+=(+P.by||0);
  const back=svg(`<rect x="${bx}" y="${by}" width="${cw}" height="${ch}" stroke-width=".35" stroke-dasharray="2 1"/>${[[bx,by],[bx+cw,by],[bx,by+ch],[bx+cw,by+ch]].map(([a,b])=>cross(a,b)).join('')}
    <g fill="#000" stroke="none"><text x="${bx+cw/2}" y="${by+ch/2}" text-anchor="middle" font-size="4">RETRO</text></g>`);
  return [front,back];}
$('#calPrint').onclick=()=>{const P=S.print;let [pw,ph]=PAPERS[P.paper]||PAPERS.A4;if(P.land)[pw,ph]=[ph,pw];$('#printRoot').innerHTML=calSheets().join('');$('#pageStyle').textContent=`@page{size:${pw}mm ${ph}mm;margin:0}`;window.print();};
$('#calApply').onclick=()=>{const P=S.print,len=parseFloat($('#calLen').value),dx=parseFloat($('#calDx').value)||0,dy=parseFloat($('#calDy').value)||0;const msg=[];
  if(len>50&&len<150){P.scale=Math.round(100*100/len*10)/10;msg.push(T('scala {}%',P.scale));}
  if(P.duplex&&(dx||dy)){if(P.flip==='short'){P.bx=Math.round(((+P.bx||0)-dx)*10)/10;P.by=Math.round(((+P.by||0)+dy)*10)/10;}else{P.bx=Math.round(((+P.bx||0)+dx)*10)/10;P.by=Math.round(((+P.by||0)-dy)*10)/10;}msg.push(T('retro X {} mm, Y {} mm',P.bx,P.by));}
  if(!msg.length)return toast('Inserisci almeno la misura del righello','bad');
  store.put('kv',{id:'print',v:P}).catch(()=>{});$('#calLen').value=$('#calDx').value=$('#calDy').value='';renderPrint();toast('Correzione applicata: '+msg.join(' · '),'ok');};
/* ---- progettazione del retro ---- */
const BACKDEF={c1:'#1d2a44',c2:'#0b0f18',frame:'#d4a944',title:'ManaForge',sub:'proxy',pattern:'diamonds',logo:''};
function drawBack(x,o){const W=CW,H=CH;const g=x.createRadialGradient(W/2,H/2,60,W/2,H/2,H*.75);g.addColorStop(0,o.c1);g.addColorStop(1,o.c2);x.fillStyle=g;x.fillRect(0,0,W,H);
  x.save();x.strokeStyle=o.frame;x.fillStyle=o.frame;x.globalAlpha=.16;
  if(o.pattern==='diamonds')for(let y=0;y<H+60;y+=60)for(let xx=(y/60%2)*30;xx<W+60;xx+=60){x.beginPath();x.moveTo(xx,y-22);x.lineTo(xx+18,y);x.lineTo(xx,y+22);x.lineTo(xx-18,y);x.closePath();x.stroke();}
  if(o.pattern==='circles')for(let r=40;r<H;r+=38){x.beginPath();x.arc(W/2,H/2,r,0,Math.PI*2);x.lineWidth=2;x.stroke();}
  if(o.pattern==='stars'){const r=seeded(3);for(let i=0;i<260;i++){x.beginPath();x.arc(r()*W,r()*H,r()*2.2+.4,0,7);x.fill();}}
  x.restore();
  x.save();x.lineWidth=10;x.strokeStyle=o.frame;rrp(x,34,34,W-68,H-68,26);x.stroke();x.lineWidth=2.5;rrp(x,52,52,W-104,H-104,18);x.stroke();
  x.beginPath();x.ellipse(W/2,H/2,250,330,0,0,Math.PI*2);x.lineWidth=6;x.stroke();x.fillStyle='rgba(0,0,0,.25)';x.fill();
  const lg=o.logo&&getImg(o.logo);if(lg){const s=Math.min(360/lg.naturalWidth,360/lg.naturalHeight);x.drawImage(lg,W/2-lg.naturalWidth*s/2,H/2-lg.naturalHeight*s/2-40,lg.naturalWidth*s,lg.naturalHeight*s);}
  x.fillStyle=o.frame;x.textAlign='center';if(o.title){const S2=fitLine(x,o.title,'Cinzel',700,92,420);x.font=F('Cinzel',700,S2);x.fillText(o.title,W/2,lg?H/2+200:H/2+S2*.3);}
  if(o.sub){x.font=F('Cinzel',500,34);x.globalAlpha=.85;x.fillText(o.sub.toUpperCase(),W/2,lg?H/2+250:H/2+90);}
  x.restore();}
$('#backMake').onclick=()=>{const o={...BACKDEF,...(S.backDesign||{})};
  const m=modal(`<h3>Crea un retro</h3><div class="det"><canvas width="750" height="1050" style="width:100%;border-radius:4.5%/3.3%;background:#000" data-cv></canvas><div class="ctl" style="gap:10px">
    <div class="two"><label class="f"><span>Colore centro</span><input type="color" data-o="c1" value="${o.c1}"></label><label class="f"><span>Colore bordi</span><input type="color" data-o="c2" value="${o.c2}"></label></div>
    <label class="f"><span>Colore cornice e testo</span><input type="color" data-o="frame" value="${o.frame}"></label>
    <label class="f"><span>Titolo</span><input class="in" data-o="title" value="${esc(o.title)}"></label>
    <label class="f"><span>Sottotitolo</span><input class="in" data-o="sub" value="${esc(o.sub)}"></label>
    <label class="f"><span>Motivo</span><select class="in" data-o="pattern" style="width:100%"><option value="none">Nessuno</option><option value="diamonds">Rombi</option><option value="circles">Cerchi</option><option value="stars">Stelle</option></select></label>
    <div class="row"><label class="btn sm">Logo o immagine centrale<input type="file" accept="image/*" data-logo hidden></label><button type="button" class="btn sm ghost" data-nologo>Togli</button></div>
    <div class="row end"><button type="button" class="btn pri" data-use>Usa questo retro</button></div></div></div>`,{wide:true});
  const cvb=$('[data-cv]',m.el),draw=()=>drawBack(cvb.getContext('2d'),o);$('[data-o=pattern]',m.el).value=o.pattern;
  m.el.addEventListener('input',e=>{const k=e.target.dataset.o;if(k){o[k]=e.target.value;draw();}});
  $('[data-logo]',m.el).onchange=async e=>{const f=e.target.files[0];if(f){o.logo=await readFile(f);getImg(o.logo);setTimeout(draw,150);}};
  $('[data-nologo]',m.el).onclick=()=>{o.logo='';draw();};
  $('[data-use]',m.el).onclick=async()=>{S.backDesign=o;S.backImg=cvb.toDataURL('image/jpeg',.93);await store.put('kv',{id:'backimg',v:S.backImg,design:o}).catch(()=>{});
    S.print.backMode='common';store.put('kv',{id:'print',v:S.print}).catch(()=>{});m.close();renderPrint();toast('Retro pronto','ok');};
  draw();document.fonts.load(F('Cinzel',700,40)).then(draw);};
