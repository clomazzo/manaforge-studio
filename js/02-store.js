'use strict';
/* ---------------- archivio (IndexedDB) ---------------- */
const store={db:null,mem:{cards:new Map(),lists:new Map(),kv:new Map()},
  async open(){try{this.db=await new Promise((res,rej)=>{const r=indexedDB.open('forgia-mtg',1);r.onupgradeneeded=()=>{const d=r.result;for(const s of ['cards','lists','kv'])if(!d.objectStoreNames.contains(s))d.createObjectStore(s,{keyPath:'id'});};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});}catch(e){this.db=null;toast('Archivio del browser non disponibile: i dati restano solo finché la pagina è aperta. Usa il backup.','bad');}},
  req(s,mode,fn){return new Promise((res,rej)=>{const r=fn(this.db.transaction(s,mode).objectStore(s));r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});},
  async all(s){if(!this.db)return [...this.mem[s].values()];return this.req(s,'readonly',o=>o.getAll());},
  async get(s,id){if(!this.db)return this.mem[s].get(id);return this.req(s,'readonly',o=>o.get(id));},
  async raw(s,v){if(!this.db){this.mem[s].set(v.id,v);return;}await this.req(s,'readwrite',o=>o.put(v));},
  async rawDel(s,id){if(!this.db){this.mem[s].delete(id);return;}await this.req(s,'readwrite',o=>o.delete(id));},
  async put(s,v){try{await this.raw(s,v);}catch(e){toast('Salvataggio non riuscito: '+e.message,'bad');try{e._shown=true;}catch(_){}throw e;}if(typeof syncTouch==='function')syncTouch(s,v.id,false);},
  async del(s,id){await this.rawDel(s,id);if(typeof syncTouch==='function')syncTouch(s,id,true);}
};
