/* ================================================================
   DB
================================================================ */
const DB='starterpro_v3'; let db;
// Version 2 : ajout des PDF (fiche, fichier et annotations séparés pour ne pas réécrire le fichier à chaque trait)
function openDB(){return new Promise((r,j)=>{
  const q=indexedDB.open(DB,2);
  q.onupgradeneeded=e=>{const d=e.target.result;['profile','competitions','courses','pdfs','pdfFiles','pdfNotes'].forEach(s=>{if(!d.objectStoreNames.contains(s))d.createObjectStore(s,{keyPath:'id'})})};
  q.onsuccess=e=>{db=e.target.result;db.onversionchange=()=>{db.close();location.reload()};r(db)};
  q.onblocked=()=>alert('Fermez les autres onglets StarterPro puis rechargez la page.');
  q.onerror=()=>j(q.error)})}
const dbGet=(s,k)=>new Promise((r,j)=>{const t=db.transaction(s,'readonly');const q=t.objectStore(s).get(k);q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)});
const dbPut=(s,o)=>new Promise((r,j)=>{const t=db.transaction(s,'readwrite');const q=t.objectStore(s).put(o);q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)});
const dbDel=(s,k)=>new Promise((r,j)=>{const t=db.transaction(s,'readwrite');const q=t.objectStore(s).delete(k);q.onsuccess=()=>r();q.onerror=()=>j(q.error)});
const dbAll=(s)=>new Promise((r,j)=>{const t=db.transaction(s,'readonly');const q=t.objectStore(s).getAll();q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)});

