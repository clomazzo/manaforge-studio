'use strict';
/* ---------------- utilità ---------------- */
addEventListener('error',e=>{try{toast('Errore: '+(e.message||e.error),'bad');}catch(_){}});
addEventListener('unhandledrejection',e=>{try{toast('Errore: '+((e.reason&&e.reason.message)||e.reason),'bad');}catch(_){}});
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const clone=o=>JSON.parse(JSON.stringify(o));
const fname=s=>(String(s||'').replace(/[^\p{L}\p{N} ._-]/gu,'').trim()||'carta');
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
function toast(m,k='',act){const t=document.createElement('div');t.className='toast '+k;t.textContent=m;if(act){const b=document.createElement('button');b.type='button';b.className='btn sm';b.style.marginLeft='10px';b.textContent=act.label;b.onclick=()=>{t.remove();act.fn();};t.append(b);}$('#toasts').append(t);setTimeout(()=>t.remove(),act?15000:k==='bad'?7000:3500);return t;}
function download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},3000);}
function readFile(f,as='data'){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);as==='buf'?r.readAsArrayBuffer(f):as==='text'?r.readAsText(f):r.readAsDataURL(f);});}
async function urlToData(url){const r=await fetch(url);if(!r.ok)throw new Error('HTTP '+r.status);const b=await r.blob();if(!/^image\//.test(b.type))throw new Error('non è un\'immagine');return readFile(b);}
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
