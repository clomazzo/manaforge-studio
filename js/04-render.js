'use strict';
/* ---------------- rendering ---------------- */
const CW=750,CH=1050;
const PAL={
  W:{base:'#e6dcb8',light:'#fbf6e4',dark:'#a2915e',pin:'#f3ebc8'},
  U:{base:'#1e66a3',light:'#d6e7f4',dark:'#0e3c64',pin:'#4a92cf'},
  B:{base:'#3a3330',light:'#d6cec7',dark:'#141110',pin:'#6b625d'},
  R:{base:'#c0432a',light:'#f6d9cb',dark:'#7c2312',pin:'#e2704f'},
  G:{base:'#2b7442',light:'#d8eacf',dark:'#154827',pin:'#4ea566'},
  M:{base:'#cda547',light:'#f7ebc1',dark:'#8a6a1c',pin:'#ead07c'},
  A:{base:'#8e9ba4',light:'#e7ebee',dark:'#55626b',pin:'#b9c4cb'},
  V:{base:'#7c5c42',light:'#ecdfd1',dark:'#493221',pin:'#a3826a'},
  C:{base:'#bab3a7',light:'#f1ede6',dark:'#797267',pin:'#d6d0c5'},
  L:{base:'#93765a',light:'#eee2d2',dark:'#5c452f',pin:'#bb9b78'}};
const BORDERS={black:'#0b0b0b',white:'#f3f1ec',silver:'#adb2b7',gold:'#c6a046',none:null};
const RAR={common:['#151515','#3a3a3a','#151515'],uncommon:['#56676f','#e2ebf0','#56676f'],rare:['#7a5a12','#f4de8c','#7a5a12'],mythic:['#a5300b','#fbab34','#a5300b'],special:['#4a2266','#c99ae4','#4a2266']};
const SYMC={W:'#f8f5d6',U:'#aacdea',B:'#cbc2bd',R:'#eea083',G:'#9dd1aa',C:'#d6d0ca'};
const F=(fam,w,s,it)=>`${it?'italic ':''}${w} ${Math.round(s*10)/10}px "${fam}", "Crimson Pro", Georgia, serif`;
function hexRgb(h){const n=parseInt((h||'#000000').slice(1),16);return [(n>>16)&255,(n>>8)&255,n&255];}
function lum(h){const [r,g,b]=hexRgb(h);return (0.299*r+0.587*g+0.114*b)/255;}
function shade(h,a){let [r,g,b]=hexRgb(h);const t=a<0?0:255,p=Math.abs(a);r=Math.round((t-r)*p+r);g=Math.round((t-g)*p+g);b=Math.round((t-b)*p+b);return '#'+((1<<24)|(r<<16)|(g<<8)|b).toString(16).slice(1);}
function rrp(x,X,Y,w,h,r){r=Math.max(0,Math.min(r,h/2,w/2));x.beginPath();x.moveTo(X+r,Y);x.arcTo(X+w,Y,X+w,Y+h,r);x.arcTo(X+w,Y+h,X,Y+h,r);x.arcTo(X,Y+h,X,Y,r);x.arcTo(X,Y,X+w,Y,r);x.closePath();}

function palettes(c){
  const t=(c.type||'').toLowerCase(),cols=(c.colors||[]).filter(k=>PAL[k]);let keys;
  if(c.frame==='H')keys=cols.length>=2?cols.slice(0,2):cols.length===1?[cols[0],'M']:['W','U'];
  else if(c.frame&&c.frame!=='auto')keys=[c.frame];
  else if(!cols.length)keys=[/terra|land/.test(t)?'L':/veicolo|vehicle/.test(t)?'V':/artefatto|artifact/.test(t)?'A':'C'];
  else if(cols.length===1)keys=[cols[0]];else keys=['M'];
  let pals=keys.map(k=>({...PAL[k]}));
  const acc=(keys.length===1&&keys[0]==='M'&&cols.length===2)?cols.map(k=>PAL[k].pin):null;
  const o=c.ov||{};
  if(o.frame)pals=pals.map(p=>({...p,base:o.frame,dark:shade(o.frame,-.45),pin:shade(o.frame,.3)}));
  if(o.pin)pals=pals.map(p=>({...p,pin:o.pin}));
  if(o.bar)pals=pals.map(p=>({...p,light:o.bar}));
  pals.forEach(p=>p.box=o.box||shade(p.light,.35));
  return {pals,acc,keys};
}
function paint(x,pals,key,X,w,acc){
  const cols=acc||pals.map(p=>p[key]);if(cols.length===1)return cols[0];
  const g=x.createLinearGradient(X,0,X+w,0);g.addColorStop(0,cols[0]);g.addColorStop(.42,cols[0]);g.addColorStop(.58,cols[1]);g.addColorStop(1,cols[1]);return g;
}
let TEX=null,STARS=null;
function seeded(s){return ()=>(s=(s*16807)%2147483647)/2147483647;}
function texture(){if(TEX)return TEX;const c=document.createElement('canvas');c.width=CW;c.height=CH;const x=c.getContext('2d');const r=seeded(11);
  for(let i=0;i<11000;i++){const a=r()*.09;x.fillStyle=r()<.5?`rgba(0,0,0,${a})`:`rgba(255,255,255,${a})`;const s=r()*3+.6;x.fillRect(r()*CW,r()*CH,s,s);}
  for(let i=0;i<320;i++){x.strokeStyle=`rgba(0,0,0,${r()*.06})`;x.lineWidth=r()*2+.4;x.beginPath();const X=r()*CW,Y=r()*CH;x.moveTo(X,Y);x.bezierCurveTo(X+r()*80-40,Y+r()*30,X+r()*140-70,Y+r()*50,X+r()*180-90,Y+r()*70);x.stroke();}
  return TEX=c;}
function stars(){if(STARS)return STARS;const c=document.createElement('canvas');c.width=CW;c.height=CH;const x=c.getContext('2d');const r=seeded(29);
  for(let i=0;i<380;i++){const X=r()*CW,Y=r()*CH,s=r()*2.2+.4;x.fillStyle=`rgba(255,255,255,${.35+r()*.6})`;x.beginPath();x.arc(X,Y,s,0,7);x.fill();if(s>2.2){x.strokeStyle='rgba(255,255,255,.5)';x.lineWidth=.8;x.beginPath();x.moveTo(X-7,Y);x.lineTo(X+7,Y);x.moveTo(X,Y-7);x.lineTo(X,Y+7);x.stroke();}}
  return STARS=c;}

/* ---- materiali procedurali della cornice: ogni colore ha la sua superficie ---- */
function hash2(i,j,s){let h=(Math.imul(i,374761393)+Math.imul(j,668265263)+Math.imul(s,1442695041))|0;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;}
function vn(x,y,s){const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);const a=hash2(xi,yi,s),b=hash2(xi+1,yi,s),c=hash2(xi,yi+1,s),d=hash2(xi+1,yi+1,s);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;}
function fbm(x,y,s,o=5){let t=0,a=.5,f=1,n=0;for(let i=0;i<o;i++){t+=vn(x*f,y*f,s+i*17)*a;n+=a;a*=.5;f*=2.03;}return t/n;}
const ridge=(x,y,s,o=4)=>1-Math.abs(2*fbm(x,y,s,o)-1);
const TRIM={W:'#cfae5e',U:'#a9bccf',B:'#8c8494',R:'#c88a52',G:'#b3a86c',M:'#dcb64e',A:'#b8c2cb',V:'#a88257',C:'#bdb6aa',L:'#b5925f'};
/* per ogni colore: f(x,y) → [posizione nella scala scuro→chiaro, intensità del dettaglio] */
const MATF={
  W:(x,y)=>{const n=fbm(x/95,y/95,3),v=Math.pow(1-Math.abs(Math.sin(x/70+y/150+n*7)),22);return [.62+.34*n,v*.55];},
  U:(x,y)=>{const w=fbm(x/200,y/200,61,3)*60,n=fbm((x+w)/130,(y-w)/80,5),c=Math.pow(ridge((x+w)/70,(y+w)/48,9),6);return [.28+.6*n,c*.32];},
  B:(x,y)=>{const n=fbm(x/85,y/85,7),c=Math.pow(ridge(x/60,y/60,13),12);return [.18+.5*n,c*.9];},
  R:(x,y)=>{const n=fbm(x/90,y/90,11),c=Math.pow(ridge(x/48,y/48,21),9);return [.25+.55*n,c];},
  G:(x,y)=>{const w=fbm(x/160,y/160,63,3)*90,n=fbm((x+w)/95,(y+w)/95,15),v=Math.pow(ridge((x-w)/42,(y+w)/80,31),9);return [.2+.62*n,v*.38];},
  M:(x,y)=>{const n=fbm(x/130,y/130,19);return [.35+.35*n+.25*Math.pow(.5+.5*Math.sin(n*13+y/90),3),0];},
  A:(x,y)=>{const n=fbm(x/160,y/160,23),s=fbm(x/420,y/2.2,41,3);return [.3+.3*n+.4*s,0];},
  V:(x,y)=>{const n=fbm(x/60,y/260,27,4);const r=.5+.5*Math.sin(x/9+n*26);return [.25+.45*n+.25*r,Math.pow(1-r,8)*.5];},
  L:(x,y)=>{const n=fbm(x/90,y/90,29),st=.5+.5*Math.sin(y/26+n*5);return [.25+.45*n+.25*st,Math.pow(ridge(x/70,y/70,33),14)*.5];},
  C:(x,y)=>{const n=fbm(x/90,y/90,35),sp=hash2(x|0,y|0,7)>.985?1:0;return [.3+.55*n,sp*.6];}};
const MATX={W:'#b39a5a',U:'#bfe2fb',B:'#7b6c8a',R:'#ffb04a',G:'#d9e8a0',M:'#fff3c0',A:'#ffffff',V:'#3a2414',L:'#4a3520',C:'#ffffff'};
const MATS=new Map();
function material(key,base){
  const id=key+'|'+(base||'');if(MATS.has(id))return MATS.get(id);
  const p=PAL[key]||PAL.C,b=base||p.base,lo=hexRgb(base?shade(b,-.55):p.dark),mid=hexRgb(b),hi=hexRgb(shade(b,key==='B'?.18:.32)),ex=hexRgb(base?shade(b,.5):MATX[key]||'#fff'),f=MATF[base?'C':key]||MATF.C;
  const s=2,w=CW/s,h=CH/s,sm=document.createElement('canvas');sm.width=w;sm.height=h;const sx=sm.getContext('2d'),im=sx.createImageData(w,h),d=im.data;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){let [t,e]=f(i*s,j*s);t=Math.max(0,Math.min(1,t));const A=t<.5?lo:mid,B=t<.5?mid:hi,k=t<.5?t*2:(t-.5)*2,o=(j*w+i)*4;
    for(let q=0;q<3;q++){const v=A[q]+(B[q]-A[q])*k;d[o+q]=v+(ex[q]-v)*Math.min(1,e);}d[o+3]=255;}
  sx.putImageData(im,0,0);const c=document.createElement('canvas');c.width=CW;c.height=CH;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(sm,0,0,CW,CH);
  x.globalAlpha=.35;x.globalCompositeOperation='overlay';x.drawImage(texture(),0,0);MATS.set(id,c);return c;}
/* la superficie della cornice: un materiale, o due sfumati per le ibride */
function frameMat(P,c){const o=c.ov||{},ks=P.keys,id=ks.join('')+'|'+(o.frame||'');if(MATS.has(id))return MATS.get(id);
  if(ks.length<2){const m=material(ks[0],o.frame);MATS.set(id,m);return m;}
  const c2=document.createElement('canvas');c2.width=CW;c2.height=CH;const x=c2.getContext('2d');x.drawImage(material(ks[0],o.frame),0,0);
  const t=document.createElement('canvas');t.width=CW;t.height=CH;const y=t.getContext('2d');y.drawImage(material(ks[1],o.frame),0,0);y.globalCompositeOperation='destination-in';
  const g=y.createLinearGradient(0,0,CW,0);g.addColorStop(.4,'rgba(0,0,0,0)');g.addColorStop(.6,'#000');y.fillStyle=g;y.fillRect(0,0,CW,CH);x.drawImage(t,0,0);MATS.set(id,c2);return c2;}
function trimCol(P,c){const o=c.ov||{};if(o.pin)return o.pin;if(o.frame)return shade(o.frame,.45);return P.keys.length>1?'#cdb26a':TRIM[P.keys[0]]||'#bbb';}
/* metallo lucido: riflesso in alto, ombra a metà, rimbalzo in basso */
function metal(x,y0,y1,col){const g=x.createLinearGradient(0,y0,0,y1);g.addColorStop(0,shade(col,.65));g.addColorStop(.3,shade(col,.12));g.addColorStop(.52,shade(col,-.38));g.addColorStop(.75,shade(col,.02));g.addColorStop(1,shade(col,.4));return g;}
function plate(x,X,Y,w,h,ch){ch=Math.min(ch,h/2,w/2);x.beginPath();x.moveTo(X+ch,Y);x.lineTo(X+w-ch,Y);x.lineTo(X+w,Y+ch);x.lineTo(X+w,Y+h-ch);x.lineTo(X+w-ch,Y+h);x.lineTo(X+ch,Y+h);x.lineTo(X,Y+h-ch);x.lineTo(X,Y+ch);x.closePath();}
/* ombra interna lungo i bordi di un rettangolo (dà profondità) */
function innerShadow(x,b,s,a){x.save();x.beginPath();x.rect(b.x,b.y,b.w,b.h);x.clip();
  const e=(x0,y0,x1,y1,X,Y,W,H)=>{const g=x.createLinearGradient(x0,y0,x1,y1);g.addColorStop(0,`rgba(0,0,0,${a})`);g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(X,Y,W,H);};
  e(0,b.y,0,b.y+s*1.3,b.x,b.y,b.w,s*1.3);e(0,b.y+b.h,0,b.y+b.h-s,b.x,b.y+b.h-s,b.w,s);e(b.x,0,b.x+s,0,b.x,b.y,s,b.h);e(b.x+b.w,0,b.x+b.w-s,0,b.x+b.w-s,b.y,s,b.h);x.restore();}
/* cornice metallica attorno a un riquadro */
function trimRect(x,b,col,wd,shape){const o=wd+2.5;
  shape(b.x-o,b.y-o,b.w+2*o,b.h+2*o,o);x.fillStyle='rgba(0,0,0,.85)';x.fill();
  shape(b.x-wd,b.y-wd,b.w+2*wd,b.h+2*wd,wd);x.fillStyle=metal(x,b.y-wd,b.y+b.h+wd,col);x.fill();
  shape(b.x-1.2,b.y-1.2,b.w+2.4,b.h+2.4,1.2);x.fillStyle='rgba(0,0,0,.7)';x.fill();}
function drawArtFrame(x,c,b,P){x.save();
  if(c.style==='classic'){x.lineWidth=4;x.strokeStyle='rgba(0,0,0,.6)';x.beginPath();x.moveTo(b.x-4,b.y+b.h+4);x.lineTo(b.x-4,b.y-4);x.lineTo(b.x+b.w+4,b.y-4);x.stroke();
    x.strokeStyle='rgba(255,255,255,.35)';x.beginPath();x.moveTo(b.x+b.w+4,b.y-4);x.lineTo(b.x+b.w+4,b.y+b.h+4);x.lineTo(b.x-4,b.y+b.h+4);x.stroke();
    x.lineWidth=2;x.strokeStyle='rgba(0,0,0,.85)';x.strokeRect(b.x-1,b.y-1,b.w+2,b.h+2);innerShadow(x,b,14,.4);x.restore();return;}
  if(c.style==='minimal'){x.restore();return;}
  const col=trimCol(P,c),w=5,o=w+2.5;x.beginPath();x.rect(b.x-o,b.y-o,b.w+2*o,b.h+2*o);x.rect(b.x+b.w,b.y,-b.w,b.h);x.fillStyle='rgba(0,0,0,.85)';x.fill('evenodd');
  x.beginPath();x.rect(b.x-w,b.y-w,b.w+2*w,b.h+2*w);x.rect(b.x+b.w,b.y,-b.w,b.h);x.fillStyle=metal(x,b.y-w,b.y+b.h+w,col);x.fill('evenodd');
  x.lineWidth=1.6;x.strokeStyle='rgba(0,0,0,.8)';x.strokeRect(b.x-.8,b.y-.8,b.w+1.6,b.h+1.6);innerShadow(x,b,16,.45);x.restore();}
const PAPER={};
function paper(){if(PAPER.c)return PAPER.c;const s=2,w=CW/s,h=CH/s,sm=document.createElement('canvas');sm.width=w;sm.height=h;const sx=sm.getContext('2d'),im=sx.createImageData(w,h),d=im.data;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){const v=200+55*fbm(i/40,j/40,51,4)+(hash2(i,j,3)-.5)*14,o=(j*w+i)*4;d[o]=d[o+1]=d[o+2]=v;d[o+3]=255;}
  sx.putImageData(im,0,0);const c=document.createElement('canvas');c.width=CW;c.height=CH;c.getContext('2d').drawImage(sm,0,0,CW,CH);return PAPER.c=c;}
/* immagini e svg con cache */
const IMGS=new Map();
const IMGS_MAX=120;
function getImg(src){if(!src)return null;let e=IMGS.get(src);
  if(e){IMGS.delete(src);IMGS.set(src,e);}/* usata di recente: in fondo alla coda */
  else{if(IMGS.size>=IMGS_MAX)for(const [k,v] of IMGS){if(IMGS.size<IMGS_MAX)break;if(v.ok||v.err)IMGS.delete(k);}e={ok:false};IMGS.set(src,e);const im=new Image();if(/^https?:/.test(src))im.crossOrigin='anonymous';
    im.onload=()=>{e.img=im;e.ok=true;requestRender();};
    im.onerror=()=>{if(im.crossOrigin){const i2=new Image();i2.onload=()=>{e.img=i2;e.ok=true;e.tainted=true;requestRender();toast('Immagine caricata senza permesso CORS: si vede in anteprima ma blocca salvataggio ed esportazione. Scaricala e caricala come file.','bad');};i2.onerror=()=>{e.err=true;toast('Impossibile caricare l\'immagine','bad');};i2.src=src;}else e.err=true;};
    im.src=src;}
  return e.ok?e.img:null;}
const SVGS=new Map();
function getSvg(url){let e=SVGS.get(url);
  if(!e){e={ok:false};SVGS.set(url,e);
    fetch(url).then(r=>{if(!r.ok)throw new Error(r.status);return r.text();}).then(t=>{
      const vb=t.match(/viewBox\s*=\s*"([^"]+)"/);let w=300,h=300;
      if(vb){const p=vb[1].trim().split(/[\s,]+/).map(Number);if(p[2]>0&&p[3]>0){const k=400/Math.max(p[2],p[3]);w=p[2]*k;h=p[3]*k;}}
      t=t.replace(/<svg\b([^>]*)>/,(m,a)=>`<svg${a.replace(/\s(width|height)\s*=\s*"[^"]*"/g,'')} width="${w}" height="${h}">`);
      const im=new Image();im.onload=()=>{e.img=im;e.ok=true;requestRender();};im.onerror=()=>{e.err=true;requestRender();};
      im.src=URL.createObjectURL(new Blob([t],{type:'image/svg+xml'}));
    }).catch(()=>{e.err=true;requestRender();});}
  return e;}

/* simboli */
const symNorm=s=>s.toUpperCase().replace(/\//g,'').replace('½','HALF').replace('∞','INFINITY');
const symList=s=>(String(s||'').match(/\{[^}]+\}/g)||[]).map(t=>t.slice(1,-1));
function genericSym(x,raw,cx,cy,d){
  const code=raw.toUpperCase(),r=d/2;x.save();x.beginPath();x.arc(cx,cy,r,0,Math.PI*2);
  const hy=code.match(/^([WUBRG2])\/([WUBRG])$/),ph=code.match(/^([WUBRGC])\/P$/);
  x.textAlign='center';x.textBaseline='middle';
  if(hy){x.save();x.clip();x.fillStyle=SYMC[hy[1]]||SYMC.C;x.fillRect(cx-r,cy-r,d,d);x.beginPath();x.moveTo(cx+r,cy-r);x.lineTo(cx+r,cy+r);x.lineTo(cx-r,cy+r);x.closePath();x.fillStyle=SYMC[hy[2]];x.fill();x.restore();
    x.fillStyle='#1b1b1b';x.font=`700 ${d*.4}px Inter, sans-serif`;x.fillText(hy[1],cx-r*.38,cy-r*.32);x.fillText(hy[2],cx+r*.38,cy+r*.36);}
  else{x.fillStyle=SYMC[ph?ph[1]:code]||SYMC.C;x.fill();
    const lab=ph?'Φ':code==='T'?'↷':code==='Q'?'↶':code==='S'?'❄':code==='HALF'||code==='½'?'½':code;
    x.fillStyle='#1b1b1b';x.font=`700 ${lab.length>1?d*.46:d*.6}px Inter, sans-serif`;x.fillText(lab,cx,cy+d*.03);}
  x.lineWidth=Math.max(1,d*.03);x.strokeStyle='rgba(0,0,0,.35)';x.beginPath();x.arc(cx,cy,r-x.lineWidth/2,0,Math.PI*2);x.stroke();
  x.restore();}
function drawSym(x,raw,cx,cy,d,style,shadow){
  if(shadow){x.save();x.fillStyle='rgba(0,0,0,.9)';x.beginPath();x.arc(cx-d*.06,cy+d*.07,d/2,0,Math.PI*2);x.fill();x.restore();}
  if(style==='scryfall'){const e=getSvg(`https://svgs.scryfall.io/card-symbols/${encodeURIComponent(symNorm(raw))}.svg`);if(e.ok){x.drawImage(e.img,cx-d/2,cy-d/2,d,d);return;}}
  genericSym(x,raw,cx,cy,d);}

/* testo ricco con simboli */
function tokenize(txt,name,remIt,baseIt=false){
  txt=String(txt||'').replace(/~/g,name||'');
  return txt.split('\n').map(line=>{const toks=[];let it=baseIt,paren=0,sp=false;const re=/\{[^}]+\}|\*|\s+|[^\s{*]+/g;let m;
    while((m=re.exec(line))){const v=m[0];
      if(/^\s+$/.test(v)){sp=true;continue;}
      if(v==='*'){it=!it;continue;}
      if(v[0]==='{'){toks.push({s:1,v:v.slice(1,-1),sp});sp=false;continue;}
      const inP=paren>0||v[0]==='(';for(const ch of v){if(ch==='(')paren++;else if(ch===')')paren=Math.max(0,paren-1);}
      toks.push({v,sp,it:it!==(!!remIt&&inP)});sp=false;}
    return toks;});}
function layPara(x,toks,S,fam,maxW){
  x.font=F(fam,400,S);const spW=x.measureText(' ').width;const lines=[];let cur=[],X=0;
  for(const t of toks){let w;if(t.s)w=S*.84;else{x.font=F(fam,400,S,t.it);w=x.measureText(t.v).width;}
    const lead=cur.length&&t.sp?spW:0;
    if(cur.length&&X+lead+w>maxW){lines.push({items:cur,w:X});cur=[{t,x:0,w}];X=w;}
    else{X+=lead;cur.push({t,x:X,w});X+=w;}}
  lines.push({items:cur,w:X});return lines;}
function layoutRich(x,rules,flavor,S,fam,w){
  const lh=S*1.12,pg=S*.38;let h=0;const lines=[],bars=[];let first=true;
  const addParas=ps=>{for(const p of ps){if(!p.length){h+=pg;continue;}if(!first)h+=pg;first=false;for(const l of layPara(x,p,S,fam,w)){lines.push({...l,y:h});h+=lh;}}};
  addParas(rules);
  if(flavor.length&&flavor.some(p=>p.length)){if(!first){h+=S*.35;bars.push(h);h+=S*.35;first=true;}addParas(flavor);}
  return {h,lines,bars,S};}
function fitRich(x,rules,flavor,maxS,fam,w,h,minS=12){let S=maxS,L;for(;S>=minS;S-=1){L=layoutRich(x,rules,flavor,S,fam,w);if(L.h<=h)break;}return L||layoutRich(x,rules,flavor,minS,fam,w);}
function drawRich(x,L,X,Y,w,fam,ink,align,symStyle){
  const S=L.S;x.fillStyle=ink;x.textBaseline='alphabetic';x.textAlign='left';
  for(const l of L.lines){const ox=align==='center'?X+(w-l.w)/2:X;const base=Y+l.y+S*.86;
    for(const it of l.items){if(it.t.s)drawSym(x,it.t.v,ox+it.x+S*.4,base-S*.31,S*.76,symStyle,false);else{x.font=F(fam,400,S,it.t.it);x.fillStyle=ink;x.fillText(it.t.v,ox+it.x,base);}}}
  x.save();x.strokeStyle=ink;x.globalAlpha=.4;x.lineWidth=1.6;for(const b of L.bars){x.beginPath();x.moveTo(X+w*.08,Y+b);x.lineTo(X+w*.92,Y+b);x.stroke();}x.restore();}
function fitLine(x,txt,fam,wt,S,maxW,it){x.font=F(fam,wt,S,it);while(S>10&&x.measureText(txt).width>maxW){S-=1;x.font=F(fam,wt,S,it);}return S;}

/* geometria */
function geo(c){
  const st=c.style,L=c.layout,bw=c.border==='none'?0:st==='classic'?34:st==='minimal'?24:30;let g;
  if(st==='classic')g={title:{x:70,y:56,w:610,h:52},art:{x:88,y:112,w:574,h:434},type:{x:70,y:554,w:610,h:48},text:{x:88,y:610,w:574,h:332},pt:{x:548,y:950,w:132,h:52}};
  else if(st==='minimal')g={title:{x:48,y:48,w:654,h:60},art:{x:48,y:116,w:654,h:468},type:{x:48,y:592,w:654,h:56},text:{x:48,y:656,w:654,h:304},pt:{x:556,y:932,w:146,h:62}};
  else g={title:{x:56,y:54,w:638,h:62},art:{x:64,y:124,w:622,h:458},type:{x:56,y:590,w:638,h:58},text:{x:66,y:656,w:618,h:302},pt:{x:552,y:930,w:146,h:64}};
  g.bw=bw;g.inner={x:bw,y:bw,w:CW-2*bw,h:CH-2*bw};
  if(L==='fullart'){g.art={...g.inner};}
  if(L==='none'){g.art={x:0,y:0,w:CW,h:CH};}
  if(L==='extended'){const top=g.title.y+g.title.h-4;g.art={x:g.inner.x,y:top,w:g.inner.w,h:g.type.y+10-top};}
  if(L==='planeswalker'){g.title={x:56,y:50,w:638,h:58};g.art={x:44,y:112,w:662,h:852};g.type={x:56,y:600,w:638,h:56};g.text={x:64,y:668,w:622,h:292};g.pt={x:592,y:944,w:112,h:76};}
  if(L==='saga'){g.art={x:386,y:124,w:300,h:770};g.text={x:64,y:124,w:316,h:770};g.type={x:56,y:904,w:638,h:56};}
  if(L==='token'){const has=String(c.rules||'').trim()||String(c.flavor||'').trim();g.title={x:110,y:52,w:530,h:60};g.art={...g.inner};g.type={x:56,y:has?748:872,w:638,h:58};g.text=has?{x:66,y:814,w:618,h:146}:null;}
  const pr=activePreset(c);
  const pp=posOf(pr,L);
  if(pp)for(const [k] of POSK){const v=pp[k];if(!v)continue;if(k==='art'&&L==='fullart')continue;if(k==='text'&&!g.text)continue;g[k]={...v};}
  if(L==='adventure'){g.adv={...g.text,w:Math.round(g.text.w/2)-4};g.text={...g.text,x:g.text.x+g.adv.w+8,w:g.text.w-g.adv.w-8};}
  const ab=c.artBox||{};if([ab.x,ab.y,ab.w,ab.h].every(v=>v!==''&&v!=null&&!isNaN(v))&&+ab.w>0&&+ab.h>0)g.art={x:+ab.x,y:+ab.y,w:+ab.w,h:+ab.h};
  return g;}
function artRectFor(c){if(c.layout==='split'||c.layout==='battle')return {x:-9,y:-9,w:0,h:0};if(c.layout==='flip')return flipGeo(c).art;const g=geo(c);if(c.layout==='none')return g.art;return c.devoid&&!['fullart','token'].includes(c.layout)&&!isReplace(c)?g.inner:g.art;}
const PRESETS=new Map();
const activePreset=c=>c&&c.presetId?PRESETS.get(c.presetId)||null:null;
const POSK=[['art','Illustrazione'],['title','Nome'],['cost','Costo'],['type','Tipo'],['set','Simbolo esp.'],['text','Testo'],['pt','F/C'],['info','Info in basso']];
const POSL=['normal','fullart','adventure','token','class','leveler','planeswalker','saga'];
const posGrp=L=>L==='planeswalker'?'planeswalker':L==='saga'?'saga':['normal','fullart','adventure','token','class','leveler','extended'].includes(L)?'normal':null;
function posOf(pr,L){const g=posGrp(L);if(!pr||!g)return null;return g==='normal'?pr.pos:(pr.posBy||{})[g]||null;}
function ensurePos(pr,L){const g=posGrp(L);if(!g)return null;if(g==='normal')return pr.pos||(pr.pos=basePos(C,'normal'));pr.posBy=pr.posBy||{};return pr.posBy[g]||(pr.posBy[g]=basePos(C,g));}
function isReplace(c){const pr=activePreset(c);return !!((pr&&pr.mode==='replace'&&posOf(pr,c.layout))||(c.overlay&&c.overlayMode==='replace'));}
function whenOk(w,c,keys){if(!w||w==='always')return true;if(w==='legendary')return !!c.legendary;if(w==='nonlegendary')return !c.legendary;
  const hasPT=!!String(c.pt||'').trim();if(w==='pt')return hasPT;if(w==='nopt')return !hasPT;if(w.startsWith('frame:'))return keys.includes(w.slice(6));return true;}
function drawLayers(x,c,keys){const pr=activePreset(c);if(!pr)return;for(const l of pr.layers){if((c.layerOn||{})[l.lid]===false||!whenOk(l.when,c,keys))continue;const im=getImg(l.src);if(im)x.drawImage(im,0,0,CW,CH);}}
function basePos(c,grp='normal'){const g=geo({...c,presetId:'',layout:grp,artBox:{}}),t=g.title,ty=g.type;
  return {art:{...g.art},title:{...t},cost:{x:t.x+t.w-214,y:Math.round(t.y+t.h*.2),w:200,h:Math.round(t.h*.6)},type:{...ty},set:{x:ty.x+ty.w-78,y:Math.round(ty.y+ty.h*.2),w:64,h:Math.round(ty.h*.6)},text:{...g.text},pt:{...g.pt},info:{x:g.bw+30,y:CH-g.bw-48,w:CW-2*g.bw-60,h:40}};}

/* pezzi della cornice */
function drawArt(x,c,b,preview){
  x.save();x.beginPath();x.rect(b.x,b.y,b.w,b.h);x.clip();
  const img=c.art?getImg(c.art):null;
  if(img){const s=Math.max(b.w/img.naturalWidth,b.h/img.naturalHeight)*(+c.artZoom||1),dw=img.naturalWidth*s,dh=img.naturalHeight*s;
    x.drawImage(img,b.x+(b.w-dw)/2+(+c.artX||0)*b.w,b.y+(b.h-dh)/2+(+c.artY||0)*b.h,dw,dh);}
  else{const g=x.createLinearGradient(b.x,b.y,b.x+b.w,b.y+b.h);g.addColorStop(0,'#4a4f57');g.addColorStop(1,'#1e2125');x.fillStyle=g;x.fillRect(b.x,b.y,b.w,b.h);
    if(preview){x.fillStyle='rgba(255,255,255,.6)';x.textAlign='center';x.font='600 26px Inter, sans-serif';x.fillText(T('Trascina qui un\'immagine'),b.x+b.w/2,b.y+Math.min(b.h/2,300));x.font='19px Inter, sans-serif';x.fillText(T('o caricala dal pannello Illustrazione'),b.x+b.w/2,b.y+Math.min(b.h/2,300)+32);}}
  x.restore();}
function drawBody(x,c,g,P,hole,alpha=1){
  const I=g.inner;x.save();x.beginPath();x.rect(I.x,I.y,I.w,I.h);if(hole)x.rect(hole.x+hole.w,hole.y,-hole.w,hole.h);x.clip('evenodd');x.globalAlpha=alpha;
  if(c.style==='minimal'){x.fillStyle=paint(x,P.pals,'base',I.x,I.w);x.fillRect(I.x,I.y,I.w,I.h);}
  else{x.drawImage(frameMat(P,c),I.x,I.y,I.w,I.h);
    const v=x.createLinearGradient(0,I.y,0,I.y+I.h);v.addColorStop(0,'rgba(255,255,255,.12)');v.addColorStop(.45,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.3)');x.fillStyle=v;x.fillRect(I.x,I.y,I.w,I.h);
    if(c.style==='classic'){x.globalAlpha=alpha*.6;x.drawImage(texture(),I.x,I.y,I.w,I.h);x.globalAlpha=alpha;}
    if(alpha===1)innerShadow(x,I,22,.55);}
  if(c.nyx){const r=x.createRadialGradient(I.x+I.w/2,I.y+I.h*.35,60,I.x+I.w/2,I.y+I.h*.4,Math.max(I.w,I.h)*.75);r.addColorStop(0,'rgba(255,255,255,.12)');r.addColorStop(1,'rgba(10,10,40,.55)');x.fillStyle=r;x.fillRect(I.x,I.y,I.w,I.h);x.drawImage(stars(),I.x,I.y,I.w,I.h);}
  if(c.snow){const r=seeded(5);x.fillStyle='rgba(255,255,255,.85)';for(let i=0;i<500;i++){x.globalAlpha=alpha*(.3+r()*.7);x.beginPath();x.arc(I.x+r()*I.w,I.y+r()*I.h,r()*2.4+.5,0,7);x.fill();}x.globalAlpha=alpha;
    const v=x.createLinearGradient(0,I.y,0,I.y+I.h);v.addColorStop(0,'rgba(255,255,255,.35)');v.addColorStop(.3,'rgba(255,255,255,0)');x.fillStyle=v;x.fillRect(I.x,I.y,I.w,I.h);}
  x.restore();}
function drawBar(x,c,b,P,alpha=1,round){
  const st=c.style;if(st==='classic')return;x.save();x.globalAlpha=alpha;const fill=paint(x,P.pals,'light',b.x,b.w);
  if(st==='minimal'){rrp(x,b.x,b.y,b.w,b.h,6);x.fillStyle=fill;x.fill();x.lineWidth=3;x.strokeStyle=paint(x,P.pals,'pin',b.x,b.w,P.acc);x.stroke();x.restore();return;}
  const ch=round?b.h/2:Math.min(16,b.h*.28),shape=(X,Y,w,h,o)=>round?rrp(x,X,Y,w,h,h/2):plate(x,X,Y,w,h,ch+o*.42);
  x.save();x.shadowColor='rgba(0,0,0,.55)';x.shadowBlur=12;x.shadowOffsetY=5;shape(b.x-7.5,b.y-7.5,b.w+15,b.h+15,7.5);x.fillStyle='#000';x.fill();x.restore();
  trimRect(x,b,trimCol(P,c),5,shape);
  shape(b.x,b.y,b.w,b.h,0);x.fillStyle=fill;x.fill();x.save();x.clip();
  x.globalAlpha=alpha*.12;x.globalCompositeOperation='multiply';x.drawImage(frameMat(P,c),0,0);x.globalCompositeOperation='source-over';x.globalAlpha=alpha;
  const gl=x.createLinearGradient(0,b.y,0,b.y+b.h);gl.addColorStop(0,'rgba(255,255,255,.55)');gl.addColorStop(.42,'rgba(255,255,255,.08)');gl.addColorStop(.6,'rgba(0,0,0,0)');gl.addColorStop(1,'rgba(0,0,0,.16)');x.fillStyle=gl;x.fillRect(b.x,b.y,b.w,b.h);
  if(P.acc){const a=x.createLinearGradient(b.x,0,b.x+b.w,0);a.addColorStop(0,P.acc[0]);a.addColorStop(.45,P.acc[0]);a.addColorStop(.55,P.acc[1]);a.addColorStop(1,P.acc[1]);x.globalAlpha=alpha*.22;x.fillStyle=a;x.fillRect(b.x,b.y,b.w,b.h);}
  x.restore();x.restore();}
function drawBox(x,c,b,P,alpha=1,palsOverride){
  const pals=palsOverride||P.pals;x.save();x.globalAlpha=alpha;const fill=paint(x,pals,'box',b.x,b.w);
  if(c.style==='minimal'){x.fillStyle=paint(x,pals,'pin',b.x,b.w,P.acc);x.fillRect(b.x-4,b.y-4,b.w+8,b.h+8);x.fillStyle=fill;x.fillRect(b.x,b.y,b.w,b.h);x.restore();return;}
  if(c.style==='classic'){rrp(x,b.x,b.y,b.w,b.h,10);x.fillStyle=fill;x.fill();x.save();x.clip();x.globalCompositeOperation='multiply';x.globalAlpha=alpha*.55;x.drawImage(paper(),0,0);x.restore();
    x.save();rrp(x,b.x,b.y,b.w,b.h,10);x.clip();rrp(x,b.x-2,b.y-2,b.w+4,b.h+4,12);x.lineWidth=12;x.strokeStyle='rgba(0,0,0,.28)';x.stroke();x.restore();
    rrp(x,b.x,b.y,b.w,b.h,10);x.lineWidth=2;x.strokeStyle='rgba(0,0,0,.6)';x.stroke();x.restore();return;}
  const sq=(X,Y,w,h)=>{x.beginPath();x.rect(X,Y,w,h);};
  if(alpha>=1)trimRect(x,b,trimCol(P,c),3.5,sq);else{x.fillStyle='rgba(0,0,0,.5)';x.fillRect(b.x-3,b.y-3,b.w+6,b.h+6);}
  x.fillStyle=fill;x.fillRect(b.x,b.y,b.w,b.h);
  x.save();x.beginPath();x.rect(b.x,b.y,b.w,b.h);x.clip();x.globalCompositeOperation='multiply';x.globalAlpha=alpha*.5;x.drawImage(paper(),0,0);x.restore();
  if(alpha>=1)innerShadow(x,b,12,.22);
  x.restore();}
/* devoid ed Eldrazi incolori: l'illustrazione copre tutta la carta e la cornice è vetro smerigliato,
   cioè la stessa illustrazione sfocata e schiarita (tinta col colore della carta), che sfuma verso la finestra */
function drawVeil(x,c,g,P){const I=g.inner,a=g.art,v=document.createElement('canvas');v.width=CW;v.height=CH;const y=v.getContext('2d');
  y.filter='blur(9px) saturate(.55)';drawArt(y,c,{x:I.x-20,y:I.y-20,w:I.w+40,h:I.h+40},false);y.filter='none';
  const cl=P.keys.filter(k=>'WUBRG'.includes(k)),tint=c.ov?.frame||(cl.length?null:'#eeebe6');
  y.globalCompositeOperation='source-atop';
  if(tint){y.fillStyle=tint;y.globalAlpha=.42;y.fillRect(0,0,CW,CH);}else{y.globalAlpha=.4;y.fillStyle=paint(y,P.pals,'light',I.x,I.w);y.fillRect(0,0,CW,CH);y.globalAlpha=.22;y.fillStyle=paint(y,P.pals,'base',I.x,I.w);y.fillRect(0,0,CW,CH);}
  y.globalAlpha=.18;y.globalCompositeOperation='overlay';y.drawImage(frameMat(P,c),0,0);y.globalAlpha=1;
  y.globalCompositeOperation='destination-out';y.fillStyle='#000';y.filter='blur(16px)';y.fillRect(a.x+10,a.y+8,a.w-20,a.h-16);y.filter='none';
  x.save();x.beginPath();x.rect(I.x,I.y,I.w,I.h);x.clip();x.drawImage(v,0,0);
  if(c.style!=='minimal'){x.lineWidth=2;x.strokeStyle='rgba(255,255,255,.55)';x.strokeRect(a.x-1,a.y-1,a.w+2,a.h+2);x.lineWidth=1;x.strokeStyle='rgba(0,0,0,.35)';x.strokeRect(a.x-3,a.y-3,a.w+6,a.h+6);}
  innerShadow(x,I,24,.45);x.restore();}
function drawCrown(x,c,g,P){
  if(c.style==='minimal'){x.save();x.fillStyle=trimCol(P,c);x.fillRect(g.title.x,g.title.y-14,g.title.w,6);x.restore();return;}
  const t=g.title,col=trimCol(P,c),mid=t.x+t.w/2,bot=t.y+t.h*.5;
  const path=(i)=>{const x0=t.x-16+i,x1=t.x+t.w+16-i,top=Math.max(2,t.y-58)+i,band=t.y-24+i*.6;x.beginPath();x.moveTo(x0,bot);x.lineTo(x0,band+14);x.lineTo(x0+14,band);x.lineTo(mid-200+i,band);
    x.bezierCurveTo(mid-125,band,mid-85,top,mid,top);x.bezierCurveTo(mid+85,top,mid+125,band,mid+200-i,band);x.lineTo(x1-14,band);x.lineTo(x1,band+14);x.lineTo(x1,bot);x.closePath();};
  const top=Math.max(2,t.y-58);
  x.save();x.shadowColor='rgba(0,0,0,.65)';x.shadowBlur=12;x.shadowOffsetY=4;path(0);x.fillStyle='#000';x.fill();x.restore();
  x.save();path(0);x.clip();x.drawImage(frameMat(P,c),0,0);x.globalAlpha=.35;x.fillStyle=metal(x,top,t.y,col);x.fillRect(0,top,CW,t.y-top+t.h);x.globalAlpha=1;
  const sh=x.createLinearGradient(0,top,0,bot);sh.addColorStop(0,'rgba(255,255,255,.25)');sh.addColorStop(1,'rgba(0,0,0,.4)');x.fillStyle=sh;x.fillRect(0,top,CW,bot-top);x.restore();
  x.save();x.lineJoin='round';path(0);x.lineWidth=8;x.strokeStyle='rgba(0,0,0,.85)';x.stroke();x.lineWidth=5;x.strokeStyle=metal(x,top,t.y,col);x.stroke();
  path(9);x.lineWidth=3.5;x.strokeStyle='rgba(0,0,0,.7)';x.stroke();x.lineWidth=2;x.strokeStyle=metal(x,top+9,t.y,col);x.stroke();
  /* gemma sfaccettata al centro */
  const gy=top+18,r=19;x.beginPath();x.moveTo(mid,gy-r);x.lineTo(mid+r,gy);x.lineTo(mid,gy+r);x.lineTo(mid-r,gy);x.closePath();x.fillStyle='rgba(0,0,0,.85)';x.lineWidth=8;x.strokeStyle='rgba(0,0,0,.85)';x.stroke();
  const gc=P.keys.length===1&&PAL[P.keys[0]]?PAL[P.keys[0]].pin:col;
  for(const [a,b2,c2,d,sv] of [[0,-1,1,0,.6],[1,0,0,1,-.15],[0,1,-1,0,-.45],[-1,0,0,-1,.3]]){x.beginPath();x.moveTo(mid,gy);x.lineTo(mid+a*r,gy+b2*r);x.lineTo(mid+c2*r,gy+d*r);x.closePath();x.fillStyle=shade(gc,sv);x.fill();}
  x.beginPath();x.moveTo(mid,gy-r);x.lineTo(mid+r,gy);x.lineTo(mid,gy+r);x.lineTo(mid-r,gy);x.closePath();x.lineWidth=2.5;x.strokeStyle=metal(x,gy-r,gy+r,col);x.stroke();
  for(const sd of [-1,1]){const cx=mid+sd*120,cy=t.y-31;x.beginPath();x.arc(cx,cy,6,0,7);x.fillStyle=metal(x,cy-6,cy+6,col);x.fill();x.lineWidth=1.5;x.strokeStyle='rgba(0,0,0,.75)';x.stroke();}
  x.restore();}
function tintImg(img,w,h,rar,tint){
  const key=img.src+'|'+Math.round(w)+'|'+rar+'|'+tint;tintImg.c=tintImg.c||new Map();if(tintImg.c.has(key))return tintImg.c.get(key);
  const pad=4,cv=document.createElement('canvas');cv.width=Math.ceil(w+pad*2);cv.height=Math.ceil(h+pad*2);const x=cv.getContext('2d');
  const mk=col=>{const t=document.createElement('canvas');t.width=cv.width;t.height=cv.height;const y=t.getContext('2d');y.drawImage(img,pad,pad,w,h);y.globalCompositeOperation='source-in';y.fillStyle=col(y);y.fillRect(0,0,t.width,t.height);return t;};
  if(!tint){x.drawImage(img,pad,pad,w,h);}
  else{const R=RAR[rar]||RAR.common;const out=mk(()=>rar==='common'?'#e9e4d8':'#000');for(let a=0;a<8;a++)x.drawImage(out,Math.cos(a*Math.PI/4)*2.6,Math.sin(a*Math.PI/4)*2.6);
    x.drawImage(mk(y=>{const g=y.createLinearGradient(pad,0,pad+w,0);g.addColorStop(0,R[0]);g.addColorStop(.5,R[1]);g.addColorStop(1,R[2]);return g;}),0,0);}
  tintImg.c.set(key,cv);return cv;}
function drawSetSym(x,c,b,sb){
  const h=sb?sb.h:b.h*.6,cy=sb?sb.y+sb.h/2:b.y+b.h/2,right=sb?sb.x+sb.w:b.x+b.w-14,maxW=sb?sb.w:h*1.9;let img=null;
  if(c.setSymbol)img=getImg(c.setSymbol);else if(c.setCode){const e=getSvg(`https://svgs.scryfall.io/sets/${encodeURIComponent(c.setCode.trim().toLowerCase())}.svg`);if(e.ok)img=e.img;}
  if(img){const ar=(img.naturalWidth/img.naturalHeight)||1;let w=h*ar,hh=h;if(w>maxW){w=maxW;hh=w/ar;}const t=tintImg(img,w,hh,c.rarity,c.setTint);x.drawImage(t,right-w-4,cy-hh/2-4);return right-w-8;}
  const R=RAR[c.rarity]||RAR.common,s=h*.5;x.save();x.beginPath();x.moveTo(right-s,cy-s);x.lineTo(right,cy);x.lineTo(right-s,cy+s);x.lineTo(right-2*s,cy);x.closePath();
  const g=x.createLinearGradient(right-2*s,0,right,0);g.addColorStop(0,R[0]);g.addColorStop(.5,R[1]);g.addColorStop(1,R[2]);x.fillStyle=g;x.fill();x.lineWidth=2.5;x.strokeStyle=c.rarity==='common'?'#ddd':'#000';x.stroke();x.restore();return right-2*s-8;}
function drawPT(x,c,b,P,ink,noBox){
  if(!b||!String(c.pt||'').trim())return;
  if(noBox){x.save();x.fillStyle=ink;x.textAlign='center';const S=fitLine(x,c.pt,c.nameFont,700,b.h*.62,b.w-16);x.font=F(c.nameFont,700,S);x.fillText(c.pt,b.x+b.w/2,b.y+b.h/2+S*.36);x.restore();return;}
  if(c.style==='classic'){x.save();x.font=F(c.nameFont,700,b.h*.78);x.textAlign='right';x.fillStyle=ink;x.shadowColor='rgba(0,0,0,.5)';x.shadowBlur=ink==='#fff'?4:0;x.fillText(c.pt,b.x+b.w-6,b.y+b.h*.78);x.restore();return;}
  drawBar(x,c,b,P,1);x.save();x.fillStyle=c.ov.title||'#111';x.textAlign='center';const S=fitLine(x,c.pt,c.nameFont,700,b.h*.62,b.w-20);x.font=F(c.nameFont,700,S);x.fillText(c.pt,b.x+b.w/2,b.y+b.h/2+S*.36);x.restore();}
function shield(x,cx,cy,w,h,sign){
  x.beginPath();
  if(sign>0){x.moveTo(cx,cy-h/2-10);x.lineTo(cx+w/2,cy-h/2+6);x.lineTo(cx+w/2,cy+h/2);x.lineTo(cx-w/2,cy+h/2);x.lineTo(cx-w/2,cy-h/2+6);}
  else if(sign<0){x.moveTo(cx-w/2,cy-h/2);x.lineTo(cx+w/2,cy-h/2);x.lineTo(cx+w/2,cy+h/2-6);x.lineTo(cx,cy+h/2+10);x.lineTo(cx-w/2,cy+h/2-6);}
  else{x.moveTo(cx-w/2,cy-h/2);x.lineTo(cx+w/2,cy-h/2);x.quadraticCurveTo(cx+w/2+8,cy,cx+w/2,cy+h/2);x.lineTo(cx-w/2,cy+h/2);x.quadraticCurveTo(cx-w/2-8,cy,cx-w/2,cy-h/2);}
  x.closePath();}
function loyIcon(x,c,cost,cx,cy){
  const s=String(cost).trim().replace(/^-/,'−'),sign=/^\+/.test(s)?1:/^−/.test(s)?-1:0;
  x.save();shield(x,cx,cy,70,50,sign);x.lineJoin='round';x.lineWidth=7;x.strokeStyle='rgba(0,0,0,.8)';x.stroke();const dg=x.createLinearGradient(0,cy-30,0,cy+30);dg.addColorStop(0,'#3a3734');dg.addColorStop(1,'#0c0b0a');x.fillStyle=dg;x.fill();x.lineWidth=3.5;x.strokeStyle=metal(x,cy-30,cy+30,'#cbbd94');x.stroke();
  x.fillStyle='#fff';x.textAlign='center';const S=fitLine(x,s,c.nameFont,700,30,62);x.font=F(c.nameFont,700,S);x.fillText(s,cx,cy+S*.36);x.restore();}

/* layout speciali */
function rowsFit(x,c,items,w,boxH,padMin,maxS){
  const fam=c.textFont;let S=Math.max(11,maxS||+c.textMax||38),Ls;
  for(;S>=11;S--){Ls=items.map(t=>layoutRich(x,t,[],S,fam,w));const sum=Ls.reduce((a,L)=>a+L.h+S*padMin,0);if(sum<=boxH)break;}
  const need=Ls.map(L=>L.h+L.S*padMin),extra=Math.max(0,(boxH-need.reduce((a,b)=>a+b,0))/Ls.length);
  return Ls.map((L,i)=>({L,h:need[i]+extra}));}
function drawAbilities(x,c,b,P,ink){
  const ab=(c.abilities||[]).filter(a=>String(a.text||'').trim()||String(a.cost||'').trim());if(!ab.length)return;
  const tx=b.x+78,tw=b.w-78-16;const rows=rowsFit(x,c,ab.map(a=>tokenize(a.text,c.name,c.remIt)),tw,b.h,.9);let y=b.y;
  rows.forEach((r,i)=>{x.save();x.globalAlpha=+c.boxAlpha;x.fillStyle=i%2?shade(P.pals[0].box,-.08):P.pals[0].box;x.fillRect(b.x,y,b.w,r.h);x.restore();
    if(i){x.save();x.strokeStyle='rgba(0,0,0,.25)';x.lineWidth=1.5;x.beginPath();x.moveTo(b.x,y);x.lineTo(b.x+b.w,y);x.stroke();x.restore();}
    const a=ab[i],hasC=String(a.cost||'').trim();const X=hasC?tx:b.x+22,W=hasC?tw:b.w-40;
    drawRich(x,r.L,X,y+(r.h-r.L.h)/2,W,c.textFont,ink,c.textAlign,c.symStyle);
    if(hasC)loyIcon(x,c,a.cost,b.x+18,y+r.h/2);y+=r.h;});}
function drawSaga(x,c,b,P,ink){
  const fam=c.textFont;drawBox(x,c,b,P,1);
  const rem=tokenize(c.sagaRem,c.name,false,true);const rl=fitRich(x,rem,[],Math.min(+c.textMax,26),fam,b.w-28,150,11);
  drawRich(x,rl,b.x+14,b.y+12,b.w-28,fam,ink,'left',c.symStyle);
  let y=b.y+rl.h+26;x.save();x.strokeStyle='rgba(0,0,0,.35)';x.lineWidth=2;x.beginPath();x.moveTo(b.x+10,y-6);x.lineTo(b.x+b.w-10,y-6);x.stroke();x.restore();
  const ch=(c.chapters||[]).filter(k=>String(k.text||'').trim()||String(k.n||'').trim());if(!ch.length)return;
  const fl=(c.flavor||'').trim()?tokenize(c.flavor,c.name,c.remIt,true):[];
  const areaH=b.y+b.h-y-(fl.length?0:0);const rows=rowsFit(x,c,ch.map(k=>tokenize(k.text,c.name,c.remIt)),b.w-82,areaH,1,Math.min(+c.textMax||38,32));
  rows.forEach((r,i)=>{const nums=String(ch[i].n||'').split(/\s*,\s*/).filter(Boolean);
    drawRich(x,r.L,b.x+70,y+(r.h-r.L.h)/2,b.w-82,fam,ink,c.textAlign,c.symStyle);
    const hh=46,tot=nums.length*(hh+6)-6;nums.forEach((n,j)=>{const cy=y+r.h/2-tot/2+j*(hh+6)+hh/2,cx=b.x+30;x.save();x.beginPath();
      for(let k=0;k<6;k++){const a=Math.PI/3*k;x.lineTo(cx+Math.cos(a)*28,cy+Math.sin(a)*24);}x.closePath();x.fillStyle='#1b1b1b';x.fill();x.lineWidth=2.5;x.strokeStyle='#d8d0bd';x.stroke();
      x.fillStyle='#fff';x.textAlign='center';const S=fitLine(x,n,'Cinzel',700,24,44);x.font=F('Cinzel',700,S);x.fillText(n,cx,cy+S*.36);x.restore();});
    if(i<rows.length-1){x.save();x.strokeStyle='rgba(0,0,0,.25)';x.lineWidth=1.5;x.beginPath();x.moveTo(b.x+64,y+r.h);x.lineTo(b.x+b.w-10,y+r.h);x.stroke();x.restore();}
    y+=r.h;});}
function drawAdventure(x,c,b,P,ink,tInk,maxS){
  const advCols=[...new Set(symList(c.adv.cost).join('').toUpperCase().replace(/[^WUBRG]/g,''))].filter(k=>PAL[k]);
  const ap=(advCols.length===1?[PAL[advCols[0]]]:advCols.length>1?[PAL.M]:P.pals).map(p=>({...p,box:shade(p.light,.2)}));
  drawBox(x,c,b,P,1,ap);
  const tb={x:b.x+8,y:b.y+8,w:b.w-16,h:38};x.save();x.fillStyle=paint(x,ap,'base',tb.x,tb.w);rrp(x,tb.x,tb.y,tb.w,tb.h,8);x.fill();x.restore();
  const cs=symList(c.adv.cost),d=24,cw=cs.length*(d+3);cs.forEach((s,i)=>drawSym(x,s,tb.x+tb.w-8-cw+i*(d+3)+d/2,tb.y+tb.h/2,d,c.symStyle,true));
  x.fillStyle='#fff';const S=fitLine(x,c.adv.name,c.nameFont,700,22,tb.w-cw-20);x.font=F(c.nameFont,700,S);x.textAlign='left';x.fillText(c.adv.name,tb.x+10,tb.y+tb.h/2+S*.36);
  const ty={x:tb.x,y:tb.y+tb.h+5,w:tb.w,h:30};x.save();x.globalAlpha=.6;x.fillStyle=paint(x,ap,'base',ty.x,ty.w);x.fillRect(ty.x,ty.y,ty.w,ty.h);x.restore();
  x.fillStyle='#fff';const S2=fitLine(x,c.adv.type,c.nameFont,700,19,ty.w-16);x.font=F(c.nameFont,700,S2);x.fillText(c.adv.type,ty.x+8,ty.y+ty.h/2+S2*.36);
  const by=ty.y+ty.h+8,bh=b.y+b.h-by-8;const L=fitRich(x,tokenize(c.adv.rules,c.adv.name,c.remIt),[],Math.min(+c.textMax||38,maxS||99),c.textFont,b.w-28,bh,10);
  drawRich(x,L,b.x+14,by+(bh-L.h)/2,b.w-28,c.textFont,ink,c.textAlign,c.symStyle);}

/* nome, costo, tipo e simbolo d'espansione */
function drawHeads(x,c,g,L,tInk){
  const t=g.title,costs=symList(c.cost),cb=g.cost,d=cb?cb.h:Math.round(t.h*.6),gap=d*.1,cw=costs.length?costs.length*(d+gap):0,cR=cb?cb.x+cb.w:t.x+t.w-14,cY=cb?cb.y+cb.h/2:t.y+t.h/2;
  costs.forEach((s,i)=>drawSym(x,s,cR-cw+i*(d+gap)+d/2+gap/2,cY,d,c.symStyle,true));
  {let maxW=t.w-30;if(cw&&cY>t.y&&cY<t.y+t.h&&cR-cw<t.x+t.w)maxW=Math.min(maxW,cR-cw-t.x-26);let S=fitLine(x,c.name,c.nameFont,700,t.h*.6*(+c.nameScale||1),maxW);x.font=F(c.nameFont,700,S);x.fillStyle=tInk;
    x.save();if(tInk==='#fff'){x.shadowColor='rgba(0,0,0,.8)';x.shadowBlur=3;x.shadowOffsetY=1.5;}
    if(L==='token'&&!costs.length){x.textAlign='center';x.fillText(c.name,t.x+t.w/2,t.y+t.h/2+S*.36);}else{x.textAlign='left';x.fillText(c.name,t.x+(c.mdfc?34:16),t.y+t.h/2+S*.36);}x.restore();}
  {const b=g.type,sl=drawSetSym(x,c,b,g.set),sy=g.set?g.set.y+g.set.h/2:b.y+b.h/2;let mw=b.w-30;if(sy>b.y&&sy<b.y+b.h&&sl<b.x+b.w)mw=Math.min(mw,sl-b.x-22);const S=fitLine(x,c.type,c.nameFont,700,b.h*.52*(+c.nameScale||1),mw);x.font=F(c.nameFont,700,S);x.fillStyle=tInk;x.textAlign='left';
    x.save();if(tInk==='#fff'){x.shadowColor='rgba(0,0,0,.8)';x.shadowBlur=3;x.shadowOffsetY=1.5;}x.fillText(c.type,b.x+16,b.y+b.h/2+S*.36);x.restore();}
}
/* classe: livello 1 + livelli con costo */
function drawClass(x,c,b,P,ink){const lv=(c.levels||[]).filter(l=>String(l.text||'').trim()||String(l.cost||'').trim());const HB=36;
  const items=[tokenize(c.rules,c.name,c.remIt),...lv.map(l=>tokenize(l.text,c.name,c.remIt))];
  const rows=rowsFit(x,c,items,b.w-36,b.h-lv.length*HB,.7);let y=b.y;
  rows.forEach((r,i)=>{if(i){const l=lv[i-1];x.save();x.fillStyle=paint(x,P.pals,'pin',b.x,b.w,P.acc);x.globalAlpha=.85;x.fillRect(b.x,y,b.w,HB);x.globalAlpha=1;x.fillStyle='rgba(0,0,0,.35)';x.fillRect(b.x,y+HB-2,b.w,2);
      const cs=symList(l.cost),d=24;let cx=b.x+14;cs.forEach(sy=>{drawSym(x,sy,cx+d/2,y+HB/2,d,c.symStyle,true);cx+=d+3;});
      x.fillStyle='#111';x.font=F(c.nameFont,700,20);x.textAlign='left';if(cs.length)x.fillText(':',cx,y+HB/2+7);
      x.textAlign='right';x.font=F(c.nameFont,700,19);x.fillText(`LIVELLO ${l.n||i+1}`,b.x+b.w-14,y+HB/2+7);x.restore();y+=HB;}
    drawRich(x,r.L,b.x+18,y+(r.h-r.L.h)/2,b.w-36,c.textFont,ink,c.textAlign,c.symStyle);y+=r.h;});}
/* livellatrice: fasce con F/C */
function drawLeveler(x,c,b,P,ink,tInk){const bands=[{range:'',text:c.rules,pt:c.pt},...(c.lvl||[])];const LW=78,PW=92;
  const rows=rowsFit(x,c,bands.map(z=>tokenize(z.text,c.name,c.remIt)),b.w-LW-PW-20,b.h,2.2);let y=b.y;
  rows.forEach((r,i)=>{const z=bands[i];x.save();if(i){x.fillStyle=`rgba(0,0,0,${.06*i})`;x.fillRect(b.x,y,b.w,r.h);x.strokeStyle='rgba(0,0,0,.35)';x.lineWidth=1.5;x.beginPath();x.moveTo(b.x,y);x.lineTo(b.x+b.w,y);x.stroke();
      x.fillStyle=paint(x,P.pals,'pin',b.x,b.w,P.acc);x.fillRect(b.x+6,y+8,LW-12,r.h-16);x.fillStyle='#111';x.textAlign='center';const two=r.h>=64;x.font=F(c.nameFont,700,two?15:13);x.fillText(two?'LIVELLO':'LIV.',b.x+LW/2,two?y+r.h/2-4:y+r.h/2-2);
      const S=fitLine(x,String(z.range||''),c.nameFont,700,two?26:16,LW-18);x.font=F(c.nameFont,700,S);x.fillText(String(z.range||''),b.x+LW/2,two?y+r.h/2+S*.9:y+r.h/2+S);}
    x.restore();const tx=i?b.x+LW:b.x+14,tw=b.w-PW-(i?LW:14)-10;drawRich(x,r.L,tx,y+(r.h-r.L.h)/2,tw,c.textFont,ink,c.textAlign,c.symStyle);
    if(String(z.pt||'').trim()){const pb={x:b.x+b.w-PW+6,y:y+r.h/2-26,w:PW-16,h:52};drawBar(x,c,pb,P,1);x.save();x.fillStyle=tInk;x.textAlign='center';const S=fitLine(x,z.pt,c.nameFont,700,32,pb.w-12);x.font=F(c.nameFont,700,S);x.fillText(z.pt,pb.x+pb.w/2,pb.y+pb.h/2+S*.36);x.restore();}
    y+=r.h;});}
/* divisa: due mezze carte ruotate */
function colorsOfCost(cost){return [...new Set(symList(cost).join('').toUpperCase().replace(/[^WUBRG]/g,''))];}
function renderSplit(x,c,preview){x.fillStyle=BORDERS[c.border]||'#0b0b0b';x.fillRect(0,0,CW,CH);
  const h1={...c,layout:'normal',legendary:false,backId:''},s=c.split||{};
  const h2=mergeCard({...c,layout:'normal',legendary:false,name:s.name,cost:s.cost,type:s.type,rules:s.rules,flavor:s.flavor||'',pt:'',art:s.art||'',artZoom:s.artZoom||1,artX:0,artY:0,colors:colorsOfCost(s.cost).length?colorsOfCost(s.cost):c.colors,frame:c.frame==='H'?'auto':c.frame});
  [[h1,CH*.75],[h2,CH*.25]].forEach(([hc,cy])=>{const o=document.createElement('canvas');o.width=CW;o.height=CH;renderCard(o.getContext('2d'),{...hc,rounded:false,foil:false},preview);
    x.save();x.translate(CW/2,cy);x.rotate(-Math.PI/2);const k=.7;x.drawImage(o,-CW*k/2,-CH*k/2,CW*k,CH*k);x.restore();});
  x.fillStyle='rgba(255,255,255,.25)';x.fillRect(20,CH/2-1,CW-40,2);}
/* battaglia: carta orizzontale ruotata */
function renderBattle(x,c,preview){const W=CH,H=CW,P=palettes(c),bw=c.border==='none'?0:30,st=c.style;
  const g={bw,inner:{x:bw,y:bw,w:W-2*bw,h:H-2*bw},title:{x:52,y:46,w:W-104,h:58},art:{x:60,y:112,w:W-120,h:376},type:{x:52,y:496,w:W-104,h:52},text:{x:64,y:558,w:W-238,h:150},def:{x:W-160,y:566,w:104,h:128}};
  x.fillStyle=BORDERS[c.border]||P.pals[0].base;x.fillRect(0,0,W,H);drawBody(x,c,g,P,null);drawArt(x,c,g.art,preview);
  x.save();x.lineWidth=3;x.strokeStyle='rgba(0,0,0,.85)';x.strokeRect(g.art.x-1.5,g.art.y-1.5,g.art.w+3,g.art.h+3);x.restore();
  if(c.legendary)drawCrown(x,c,g,P);drawBar(x,c,g.title,P,1);drawBar(x,c,g.type,P,1);drawBox(x,c,g.text,P,1);
  const tInk=c.ov.title||'#111',ink=c.ov.ink||'#111';drawHeads(x,c,g,'battle',tInk);
  const b=g.text,Lr=fitRich(x,tokenize(c.rules,c.name,c.remIt),String(c.flavor||'').trim()?tokenize(c.flavor,c.name,false,true):[],Math.min(+c.textMax||38,34),c.textFont,b.w-36,b.h-20,10);
  drawRich(x,Lr,b.x+18,b.y+10+(b.h-20-Lr.h)/2,b.w-36,c.textFont,ink,c.textAlign,c.symStyle);
  if(String(c.defense||'').trim()){const d=g.def,cx=d.x+d.w/2;x.save();x.beginPath();x.moveTo(d.x,d.y+16);x.quadraticCurveTo(cx,d.y-10,d.x+d.w,d.y+16);x.lineTo(d.x+d.w,d.y+d.h*.55);x.quadraticCurveTo(d.x+d.w,d.y+d.h*.85,cx,d.y+d.h);x.quadraticCurveTo(d.x,d.y+d.h*.85,d.x,d.y+d.h*.55);x.closePath();
    x.fillStyle='#151515';x.fill();x.lineWidth=4;x.strokeStyle='#d8d0bd';x.stroke();x.fillStyle='#fff';x.textAlign='center';const S=fitLine(x,String(c.defense),c.nameFont,700,48,d.w-20);x.font=F(c.nameFont,700,S);x.fillText(String(c.defense),cx,d.y+d.h*.52+S*.36);x.restore();}
  x.save();x.fillStyle='#f1eee6';x.shadowColor='rgba(0,0,0,.9)';x.shadowBlur=3;x.font='600 16px Inter, sans-serif';x.textAlign='left';
  x.fillText([`${c.collector||''}`,(c.setCode||'').toUpperCase(),c.lang,c.artist?'✎ '+c.artist:''].filter(Boolean).join('   '),bw+30,H-bw-8);
  x.textAlign='right';x.font='500 14px Inter, sans-serif';x.fillText([c.copyright,c.proxy?T('PROXY – NON IN VENDITA'):''].filter(Boolean).join('  ·  '),W-bw-190,H-bw-8);x.restore();}
function foilFx(x){x.save();x.globalCompositeOperation='soft-light';const fg=x.createLinearGradient(0,0,CW,CH);['#ff5f6d','#ffc371','#fffb7d','#6dffb3','#5fb8ff','#c77dff','#ff5f6d'].forEach((s,i,a)=>fg.addColorStop(i/(a.length-1),s));x.globalAlpha=.55;x.fillStyle=fg;x.fillRect(0,0,CW,CH);x.restore();}
/* carta flip (stile Kamigawa): metà superiore e metà capovolta */
function flipGeo(c){const bw=c.border==='none'?0:30;return {bw,inner:{x:bw,y:bw,w:CW-2*bw,h:CH-2*bw},title:{x:56,y:50,w:638,h:58},type:{x:56,y:116,w:638,h:46},text:{x:66,y:170,w:618,h:146},art:{x:64,y:326,w:622,h:398}};}
function flipHalf(x,c,g,P,tInk,ink){drawBar(x,c,g.title,P,1);drawBar(x,c,g.type,P,1);drawBox(x,c,g.text,P,1);drawHeads(x,c,g,'flip',tInk);
  const b=g.text,pt=String(c.pt||'').trim(),pw=pt?92:0;const Lr=fitRich(x,tokenize(c.rules,c.name,c.remIt),[],Math.min(+c.textMax||38,30),c.textFont,b.w-30-pw,b.h-16,10);
  drawRich(x,Lr,b.x+14,b.y+8+(b.h-16-Lr.h)/2,b.w-30-pw,c.textFont,ink,c.textAlign,c.symStyle);
  if(pt){const pb={x:b.x+b.w-pw+4,y:b.y+b.h/2-24,w:pw-14,h:48};drawBar(x,c,pb,P,1);x.save();x.fillStyle=tInk;x.textAlign='center';const S2=fitLine(x,pt,c.nameFont,700,30,pb.w-10);x.font=F(c.nameFont,700,S2);x.fillText(pt,pb.x+pb.w/2,pb.y+pb.h/2+S2*.36);x.restore();}}
function renderFlip(x,c,preview){const g=flipGeo(c),P=palettes(c),tInk=c.ov.title||'#111',ink=c.ov.ink||'#111';
  x.fillStyle=BORDERS[c.border]||P.pals[0].base;x.fillRect(0,0,CW,CH);drawBody(x,c,g,P,null);drawArt(x,c,g.art,preview);
  x.save();x.lineWidth=3;x.strokeStyle='rgba(0,0,0,.85)';x.strokeRect(g.art.x-1.5,g.art.y-1.5,g.art.w+3,g.art.h+3);x.restore();
  flipHalf(x,c,g,P,tInk,ink);const f=c.flip||{};
  x.save();x.translate(CW,CH);x.rotate(Math.PI);flipHalf(x,{...c,name:f.name||'',cost:'',type:f.type||'',rules:f.rules||'',pt:f.pt||''},g,P,tInk,ink);x.restore();}
/* indicatore bifronte modale (MDFC) */
function drawMdfc(x,c,g){if(!c.mdfc||!g.title)return;const t=g.title;x.save();x.beginPath();x.arc(t.x+4,t.y+t.h/2,22,0,Math.PI*2);x.fillStyle='#151515';x.fill();x.lineWidth=2.5;x.strokeStyle='#d8d0bd';x.stroke();
  x.fillStyle='#fff';x.beginPath();x.moveTo(t.x+4,t.y+t.h/2-10);x.lineTo(t.x+14,t.y+t.h/2+8);x.lineTo(t.x-6,t.y+t.h/2+8);x.closePath();x.fill();
  if(g.text&&String(c.mdfcText||'').trim()){const b=g.text,w=Math.min(b.w*.6,260),y=b.y+b.h-30;x.fillStyle='rgba(20,20,20,.85)';rrp(x,b.x,y,w,30,6);x.fill();x.fillStyle='#fff';x.font=F(c.nameFont,700,17);x.textAlign='left';x.fillText('▲ '+c.mdfcText,b.x+10,y+21);}
  x.restore();}
/* rendering completo */
function renderCard(x,c,preview){
  x.save();x.clearRect(0,0,CW,CH);if(c.rounded){rrp(x,0,0,CW,CH,38);x.clip();}
  const g=geo(c),P=palettes(c),L=c.layout,st=c.style;
  if(L==='split'){renderSplit(x,c,preview);if(c.foil)foilFx(x);x.restore();return;}
  if(L==='flip'){renderFlip(x,c,preview);if(c.foil)foilFx(x);x.restore();return;}
  if(L==='battle'){const o=document.createElement('canvas');o.width=CH;o.height=CW;renderBattle(o.getContext('2d'),c,preview);x.fillStyle='#000';x.fillRect(0,0,CW,CH);x.translate(CW,0);x.rotate(Math.PI/2);x.drawImage(o,0,0);x.setTransform(1,0,0,1,0,0);if(c.rounded){rrp(x,0,0,CW,CH,38);x.clip();}if(c.foil)foilFx(x);x.restore();return;}
  if(L==='none'){x.fillStyle='#000';x.fillRect(0,0,CW,CH);drawArt(x,c,g.art,preview);drawLayers(x,c,P.keys);
    if(c.foil){x.save();x.globalCompositeOperation='soft-light';const fg=x.createLinearGradient(0,0,CW,CH);['#ff5f6d','#ffc371','#fffb7d','#6dffb3','#5fb8ff','#c77dff','#ff5f6d'].forEach((s,i,a)=>fg.addColorStop(i/(a.length-1),s));x.globalAlpha=.55;x.fillStyle=fg;x.fillRect(0,0,CW,CH);x.restore();}
    x.restore();return;}
  const bcol=BORDERS[c.border];x.fillStyle=bcol||P.pals[0].base;x.fillRect(0,0,CW,CH);
  const replace=isReplace(c),pr=activePreset(c),usePos=!!posOf(pr,L);
  const full=['fullart','token'].includes(L);
  const ink=c.ov.ink||'#111';
  let tInk=c.ov.title||'#111';
  if(st==='classic'&&!c.ov.title)tInk=lum(P.pals[0].base)>.6?'#111':'#fff';
  const barA=full?.9:c.devoid?.84:1,boxA=full||L==='planeswalker'?+c.boxAlpha:c.devoid?.55:1;
  if(replace){drawArt(x,c,g.art,preview);if(c.overlay){const o=getImg(c.overlay);if(o)x.drawImage(o,0,0,CW,CH);}if(usePos)drawLayers(x,c,P.keys);}
  else{
    if(full)drawArt(x,c,g.art,preview);
    else if(c.devoid){drawArt(x,c,g.inner,preview);drawVeil(x,c,g,P);}
    else{drawBody(x,c,g,P,null);drawArt(x,c,g.art,preview);}
    if(!full&&!c.devoid&&L!=='extended')drawArtFrame(x,c,g.art,P);
    if(c.legendary)drawCrown(x,c,g,P);
    drawBar(x,c,g.title,P,barA,L==='token');
    drawBar(x,c,g.type,P,barA);
    if(['normal','fullart','class','leveler','extended'].includes(L)||L==='token'&&g.text)drawBox(x,c,g.text,P,boxA);
    if(L==='adventure')drawBox(x,c,g.text,P,1);
    if(c.overlay){const o=getImg(c.overlay);if(o)x.drawImage(o,0,0,CW,CH);}
    if(usePos)drawLayers(x,c,P.keys);
  }
  /* filigrana */
  if(c.watermark&&g.text&&L!=='saga'){const w=getImg(c.watermark);if(w){const b=g.text,s=Math.min(b.w*.7/w.naturalWidth,b.h*.85/w.naturalHeight);x.save();x.globalAlpha=+c.wmAlpha;x.drawImage(w,b.x+(b.w-w.naturalWidth*s)/2,b.y+(b.h-w.naturalHeight*s)/2,w.naturalWidth*s,w.naturalHeight*s);x.restore();}}
  drawHeads(x,c,g,L,tInk);
  drawMdfc(x,c,g);
  /* testo */
  if(L==='planeswalker')drawAbilities(x,c,g.text,P,ink);
  else if(L==='saga')drawSaga(x,c,g.text,P,ink);
  else if(L==='class')drawClass(x,c,g.text,P,ink);
  else if(L==='leveler')drawLeveler(x,c,g.text,P,ink,tInk);
  else if(g.text){
    const b=g.text,ptH=String(c.pt||'').trim()&&st!=='classic'&&!usePos?20:0;
    const Lr=fitRich(x,tokenize(c.rules,c.name,c.remIt),String(c.flavor||'').trim()?tokenize(c.flavor,c.name,false,true):[],+c.textMax||38,c.textFont,b.w-36,b.h-24-ptH,10);
    if(L==='adventure')drawAdventure(x,c,g.adv,P,ink,tInk,Lr.S);
    drawRich(x,Lr,b.x+18,b.y+12+(b.h-24-ptH-Lr.h)/2,b.w-36,c.textFont,ink,c.textAlign,c.symStyle);}
  /* forza/costituzione o fedeltà */
  if(L==='planeswalker'){if(String(c.loyalty||'').trim()){const b=g.pt;x.save();const cx=b.x+b.w/2,cy=b.y+b.h/2;x.beginPath();x.moveTo(cx-b.w/2,cy-b.h/2+6);x.quadraticCurveTo(cx,cy-b.h/2-6,cx+b.w/2,cy-b.h/2+6);x.lineTo(cx+b.w/2,cy+b.h*.15);x.quadraticCurveTo(cx+b.w/2,cy+b.h/2,cx,cy+b.h/2+6);x.quadraticCurveTo(cx-b.w/2,cy+b.h/2,cx-b.w/2,cy+b.h*.15);x.closePath();
    x.lineJoin='round';x.lineWidth=9;x.strokeStyle='rgba(0,0,0,.85)';x.stroke();const dg=x.createLinearGradient(0,b.y,0,b.y+b.h);dg.addColorStop(0,'#3d3a36');dg.addColorStop(1,'#0b0a09');x.fillStyle=dg;x.fill();x.lineWidth=5;x.strokeStyle=metal(x,b.y,b.y+b.h,trimCol(P,c));x.stroke();x.fillStyle='#fff';x.textAlign='center';const S=fitLine(x,c.loyalty,c.nameFont,700,40,b.w-20);x.font=F(c.nameFont,700,S);x.fillText(c.loyalty,cx,cy+S*.38);x.restore();}}
  else if(L!=='leveler'&&L!=='class')drawPT(x,c,L==='saga'?{x:560,y:966,w:128,h:48}:g.pt,P,tInk,replace);
  /* informazioni in basso */
  {const dark=c.border==='white'||c.border==='silver'||(c.border==='none'&&lum(P.pals[0].base)>.6);const col=c.ov.info||(dark?'#111':'#f1eee6');
    const rl={common:'C',uncommon:'U',rare:'R',mythic:'M',special:'S'}[c.rarity]||'';
    x.save();x.fillStyle=col;if(!dark){x.shadowColor='rgba(0,0,0,.9)';x.shadowBlur=3;}x.textAlign='left';
    const ib=usePos&&g.info?g.info:null,y2=ib?ib.y+ib.h:st==='classic'?CH-14:CH-g.bw-8,y1=y2-22,ix=ib?ib.x:g.bw+30;
    if(st==='classic'&&!ib){x.textAlign='center';x.font='600 17px Inter, sans-serif';x.fillText(`${T('Illus.')} ${c.artist||''}`,CW/2,CH-g.bw-14);x.font='500 13px Inter, sans-serif';x.fillText([c.collector,c.copyright,c.proxy?T('PROXY – NON IN VENDITA'):''].filter(Boolean).join('  ·  '),CW/2,y2+4);}
    else{x.font='600 17px Inter, sans-serif';x.fillText(`${c.collector||''}  ${rl}`.trim(),ix,y1);
      x.fillText([[(c.setCode||'').toUpperCase(),c.lang].filter(Boolean).join(' • '),c.artist?'✎ '+c.artist:''].filter(Boolean).join('   '),ix,y2);
      x.textAlign='right';x.font='500 15px Inter, sans-serif';const right=ib?ib.x+ib.w:CW-g.bw-30-(L==='planeswalker'?120:0);
      x.fillText([c.copyright,c.proxy?T('PROXY – NON IN VENDITA'):''].filter(Boolean).join('  ·  '),right,y2);}
    x.restore();}
  /* foil */
  if(c.foil){x.save();x.globalCompositeOperation='soft-light';const fg=x.createLinearGradient(0,0,CW,CH);['#ff5f6d','#ffc371','#fffb7d','#6dffb3','#5fb8ff','#c77dff','#ff5f6d'].forEach((s,i,a)=>fg.addColorStop(i/(a.length-1),s));x.globalAlpha=.55;x.fillStyle=fg;x.fillRect(0,0,CW,CH);
    x.globalCompositeOperation='overlay';const sh=x.createLinearGradient(0,CH*.2,CW,CH*.6);sh.addColorStop(0,'rgba(255,255,255,0)');sh.addColorStop(.5,'rgba(255,255,255,.35)');sh.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=sh;x.fillRect(0,0,CW,CH);x.restore();}
  x.restore();}
