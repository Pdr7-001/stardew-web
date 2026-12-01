function open(){return new Promise((ok,fail)=>{const r=indexedDB.open('vale-web',1);r.onupgradeneeded=()=>r.result.createObjectStore('saves');r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)})}
async function tx(mode,fn){const db=await open();return new Promise((ok,fail)=>{const t=db.transaction('saves',mode),r=fn(t.objectStore('saves'));t.oncomplete=()=>{db.close();ok(r.result??null)};t.onabort=t.onerror=()=>{db.close();fail(t.error||Error('Falha no armazenamento'))}})}
export const load=(key)=>tx('readonly',s=>s.get(key));
export const save=(key,data)=>tx('readwrite',s=>s.put({...data,version:1},key));
