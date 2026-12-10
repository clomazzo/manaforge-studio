'use strict';
/* ---------------- utilità ---------------- */
addEventListener('error',e=>{try{toast('Errore: '+(e.message||e.error),'bad');}catch(_){}});
addEventListener('unhandledrejection',e=>{if(e.reason&&e.reason._shown)return;try{toast('Errore: '+((e.reason&&e.reason.message)||e.reason),'bad');}catch(_){}});
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const clone=o=>JSON.parse(JSON.stringify(o));
const fname=s=>(String(s||'').replace(/[^\p{L}\p{N} ._-]/gu,'').replace(/^[\s.]+|[\s.]+$/g,'')||'carta');
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
/* ---------------- dati da fonti esterne (backup, sincronizzazione, preset, link condivisi) ---------------- */
const MAXQ=999;
const safeUrl=u=>{u=String(u??'').trim();return /^(https?:\/\/|data:image\/|blob:)/i.test(u)?u:'';};
const webUrl=u=>{u=String(u??'').trim();return /^https?:\/\//i.test(u)?u:'';};
const toQty=v=>clamp(Math.floor(+v)||1,1,MAXQ);
const okId=v=>typeof v==='string'&&v.length>0&&v.length<=200;
const str=(v,max=5000)=>String(v??'').slice(0,max);
const num=(v,d=0)=>Number.isFinite(+v)?+v:d;
const hexCol=v=>/^#[0-9a-f]{6}$/i.test(String(v||''))?String(v):'';
const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
function cleanFaces(fs,name){return (Array.isArray(fs)?fs:[]).filter(isObj).map(f=>({name:str(f.name??name,300),png:safeUrl(f.png),normal:safeUrl(f.normal)})).map(f=>({...f,png:f.png||f.normal,normal:f.normal||f.png})).filter(f=>f.png);}
function cleanEntry(e,i=0){if(!isObj(e)||!['sf','img','repo','custom'].includes(e.kind))return null;
  const id=okId(e.uid)?e.uid:'e'+i,o={...e,name:str(e.name,300),qty:toQty(e.qty),uid:id,key:okId(e.key)?e.key:'x:'+id};
  if(e.kind!=='custom'){o.faces=cleanFaces(e.faces,o.name);if(!o.faces.length&&e.kind!=='sf')return null;}else if(!okId(e.cardId))return null;
  if(e.tokens!=null)o.tokens=(Array.isArray(e.tokens)?e.tokens:[]).filter(t=>isObj(t)&&okId(t.id)).map(t=>({id:t.id,name:str(t.name,300),uri:webUrl(t.uri)}));
  for(const k of ['set','num','lang','tl','en','ot','sfId','imgId','repoId','cardId'])if(o[k]!=null)o[k]=str(o[k]);
  if(o.ci!=null)o.ci=(Array.isArray(o.ci)?o.ci:[]).filter(k=>'WUBRGC'.includes(k)&&k.length===1);if(o.cmc!=null)o.cmc=num(o.cmc);
  return o;}
function cleanList(l){if(!isObj(l)||!okId(l.id))return null;return {...l,name:str(l.name,300)||'Lista',entries:(Array.isArray(l.entries)?l.entries:[]).map((e,i)=>cleanEntry(e,i)).filter(Boolean),created:num(l.created),updated:num(l.updated),commander:okId(l.commander)?l.commander:''};}
const dataImg=v=>/^data:image\//i.test(String(v||''))?String(v):'';
function cleanCard(c){if(!isObj(c)||!okId(c.id)||!isObj(c.data)||!dataImg(c.render))return null;
  return {...c,name:str(c.name,300),render:dataImg(c.render),thumb:dataImg(c.thumb),updated:num(c.updated),data:{...c.data,id:c.id},
    history:(Array.isArray(c.history)?c.history:[]).filter(v=>isObj(v)&&isObj(v.data)).slice(0,15).map(v=>({at:num(v.at),data:v.data,thumb:dataImg(v.thumb)}))};}
const POSKEYS=['art','title','cost','type','set','text','pt','info'];
function cleanPos(p){if(!isObj(p))return null;const o={};for(const k of POSKEYS)if(isObj(p[k]))o[k]={x:num(p[k].x),y:num(p[k].y),w:num(p[k].w,100),h:num(p[k].h,40)};return o;}
function cleanPreset(p){if(!isObj(p)||!okId(p.id)||!p.id.startsWith('preset:'))return null;
  const o={...p,name:str(p.name,200)||'Preset',mode:p.mode==='over'?'over':'replace',updated:num(p.updated),created:num(p.created),
    layers:(Array.isArray(p.layers)?p.layers:[]).filter(isObj).map((l,i)=>({lid:okId(l.lid)&&/^[\w-]+$/.test(l.lid)?l.lid:'l'+i,name:str(l.name,200),src:safeUrl(l.src),when:/^(always|legendary|nonlegendary|pt|nopt|frame:[WUBRGMAVCL])$/.test(l.when)?l.when:'always'})).filter(l=>l.src),
    pos:cleanPos(p.pos)};
  if(isObj(p.posBy)){o.posBy={};for(const g of ['planeswalker','saga'])if(isObj(p.posBy[g]))o.posBy[g]=cleanPos(p.posBy[g]);}else delete o.posBy;
  if(isObj(p.fonts)){const ov={};for(const k of ['title','ink','info']){const h=hexCol(p.fonts.ov?.[k]);if(h)ov[k]=h;}o.fonts={nameFont:str(p.fonts.nameFont,100),textFont:str(p.fonts.textFont,100),ov};}else delete o.fonts;
  return o;}
function cleanSet(s){if(!isObj(s)||!okId(s.id)||!s.id.startsWith('set:'))return null;const b=isObj(s.booster)?s.booster:{};
  return {...s,_t:undefined,name:str(s.name,200)||'Set',code:str(s.code,5),cards:(Array.isArray(s.cards)?s.cards:[]).filter(okId),updated:num(s.updated),created:num(s.created),
    booster:{c:clamp(Math.floor(num(b.c,10)),0,20),u:clamp(Math.floor(num(b.u,3)),0,10),r:clamp(Math.floor(num(b.r,1)),0,5),m:clamp(Math.floor(num(b.m,8)),1,20)}};}
function cleanRepo(r){if(!isObj(r)||!okId(r.id)||!webUrl(r.url))return null;
  return {...r,name:str(r.name,300),url:webUrl(r.url),fetched:num(r.fetched),cards:(Array.isArray(r.cards)?r.cards:[]).filter(c=>isObj(c)&&c.name!=null).map(c=>({...c,id:str(c.id,200),name:str(c.name,300),type:str(c.type),text:str(c.text),cost:str(c.cost),pt:str(c.pt,50),loyalty:str(c.loyalty,50),flavor:str(c.flavor),colors:(Array.isArray(c.colors)?c.colors:[]).filter(k=>'WUBRG'.includes(k)&&k.length===1),
    faces:(Array.isArray(c.faces)?c.faces:[]).filter(isObj).map(f=>({name:str(f.name,300),img:safeUrl(f.img)})).filter(f=>f.img)})).filter(c=>c.faces.length)};}
const cleanAll=(arr,fn)=>(Array.isArray(arr)?arr:[]).map(x=>fn(x)).filter(Boolean);
/* JSON con le chiavi ordinate, per confrontare due contenuti a prescindere dall'ordine */
function canon(v){if(Array.isArray(v))return '['+v.map(x=>x===undefined||typeof x==='function'?'null':canon(x)).join(',')+']';
  if(isObj(v))return '{'+Object.keys(v).sort().filter(k=>v[k]!==undefined&&typeof v[k]!=='function').map(k=>JSON.stringify(k)+':'+canon(v[k])).join(',')+'}';return JSON.stringify(v)??'null';}
const b64=buf=>{const b=new Uint8Array(buf);let s='';for(let i=0;i<b.length;i+=0x8000)s+=String.fromCharCode(...b.subarray(i,i+0x8000));return btoa(s);};
const unb64=s=>Uint8Array.from(atob(String(s||'')),c=>c.charCodeAt(0)).buffer;
function toast(m,k='',act){const t=document.createElement('div');t.className='toast '+k;t.textContent=m;if(act){const b=document.createElement('button');b.type='button';b.className='btn sm';b.style.marginLeft='10px';b.textContent=act.label;b.onclick=()=>{t.remove();act.fn();};t.append(b);}$('#toasts').append(t);setTimeout(()=>t.remove(),act?15000:k==='bad'?7000:3500);return t;}
function download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},3000);}
function readFile(f,as='data'){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);as==='buf'?r.readAsArrayBuffer(f):as==='text'?r.readAsText(f):r.readAsDataURL(f);});}
const errK=(m,kind)=>Object.assign(new Error(m),{kind});
async function urlToData(url){let r;try{r=await fetch(url);}catch(e){throw errK('rete o CORS','cors');}if(!r.ok)throw errK('HTTP '+r.status,'http');const b=await r.blob();if(!/^image\//.test(b.type))throw errK('non è un\'immagine','type');return readFile(b);}
function probeImg(u,ms=15000){return new Promise(res=>{const i=new Image(),t=setTimeout(()=>res(false),ms);i.onload=()=>{clearTimeout(t);res(i.naturalWidth>0);};i.onerror=()=>{clearTimeout(t);res(false);};i.src=u;});}
const IMGURL=/^(https?:\/\/|data:image\/)/i;
/* immagine da un indirizzo: copiata se il sito lo permette, altrimenti usata dal link, ma solo se si carica davvero */
async function imageFromUrl(u){u=String(u||'').trim();if(!IMGURL.test(u))throw new Error(T('Serve un indirizzo che inizi con https://'));
  try{return {src:await urlToData(u),linked:false};}catch(e){
    if(e.kind==='http')throw new Error(T('Il sito risponde {}: a questo indirizzo non c\'è un\'immagine.',e.message.replace('HTTP ','')));
    if(e.kind==='type')throw new Error(T('L\'indirizzo non porta a un\'immagine (forse è la pagina che la contiene: copia l\'indirizzo dell\'immagine).'));
    if(await probeImg(u))return {src:u,linked:true};throw new Error(T('Immagine non raggiungibile: controlla l\'indirizzo.'));}}
function loadScript(src,integrity){return new Promise((res,rej)=>{const abs=new URL(src,location.href).href;if([...document.scripts].some(s=>s.src===abs))return res();const s=document.createElement('script');s.src=src;if(integrity&&location.protocol!=='file:')s.integrity=integrity;s.onload=res;s.onerror=()=>rej(new Error('impossibile caricare '+src));document.head.append(s);});}
function modal(html,{wide=false,onClose}={}){
  const o=document.createElement('div');o.className='ov';
  o.innerHTML=`<div class="mdl ${wide==='x'?'xwide':wide?'wide':''}" role="dialog" aria-modal="true"><button type="button" class="x" aria-label="Chiudi">×</button>${html}</div>`;
  document.body.append(o);
  let closed=false;const close=()=>{if(closed)return;closed=true;o.remove();document.removeEventListener('keydown',key);onClose&&onClose();};
  const key=e=>{if(e.key==='Escape')close();};
  o.addEventListener('mousedown',e=>{if(e.target===o)close();});
  $('.x',o).onclick=close;document.addEventListener('keydown',key);
  return {el:o.firstElementChild,close};
}
function ask(title,def=''){return new Promise(res=>{let done=false;const m=modal(`<h3>${esc(title)}</h3><form><input class="in" value="${esc(def)}"><div class="row end"><button type="button" class="btn ghost" data-c>Annulla</button><button class="btn pri">OK</button></div></form>`,{onClose:()=>{if(!done)res(null)}});
  const f=$('form',m.el),i=$('input',f);i.focus();i.select();
  f.onsubmit=e=>{e.preventDefault();done=true;const v=i.value.trim();m.close();res(v||null)};$('[data-c]',f).onclick=()=>m.close();});}
function confirmBox(title,ok='Elimina'){return new Promise(res=>{let done=false;const m=modal(`<h3>${esc(title)}</h3><div class="row end"><button type="button" class="btn ghost" data-c>Annulla</button><button type="button" class="btn pri" data-o>${esc(ok)}</button></div>`,{onClose:()=>{if(!done)res(false)}});
  $('[data-c]',m.el).onclick=()=>m.close();$('[data-o]',m.el).onclick=()=>{done=true;m.close();res(true)};$('[data-o]',m.el).focus();});}
