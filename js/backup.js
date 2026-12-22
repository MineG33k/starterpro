/* ================================================================
   SAUVEGARDE — export / import JSON
================================================================ */
const bufToB64=buf=>{const u=new Uint8Array(buf);let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)};
const b64ToBuf=b=>Uint8Array.from(atob(b),c=>c.charCodeAt(0)).buffer;

async function exportAll(){
  const files=await dbAll('pdfFiles');
  const pdfs=(await dbAll('pdfs')).map(p=>{const f=files.find(x=>x.id===p.id);return f&&{...p,data:bufToB64(f.data)}}).filter(Boolean);
  const pdfNotes=await dbAll('pdfNotes');
  const comps=await dbAll('competitions');const courses=await dbAll('courses');
  const blob=new Blob([JSON.stringify({profile,comps,courses,pdfs,pdfNotes},null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);const a=document.createElement('a');
  a.href=url;a.download=`starterpro_export_${new Date().toISOString().slice(0,10)}.json`;
  a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
}

// Import : fusionne le fichier avec les données locales (même id = remplacé, le reste est conservé).
async function importAll(input){
  const file=input.files&&input.files[0];
  input.value='';
  if(!file)return;
  let data;
  try{data=JSON.parse(await file.text())}catch(e){alert('Fichier illisible : ce n\'est pas un JSON valide.');return}
  const comps=Array.isArray(data.comps)?data.comps:null;
  const courses=Array.isArray(data.courses)?data.courses:null;
  const ok=o=>o&&typeof o==='object'&&typeof o.id==='string'&&/^[a-z0-9]+$/i.test(o.id);
  const pdfs=Array.isArray(data.pdfs)?data.pdfs:[], pdfNotes=Array.isArray(data.pdfNotes)?data.pdfNotes:[];
  if(!comps||!courses||![comps,courses,pdfs,pdfNotes].every(l=>l.every(ok))||!pdfs.every(p=>typeof p.data==='string')){
    alert('Fichier non reconnu : ce n\'est pas une sauvegarde StarterPro.');return;
  }
  const withProfile=ok(data.profile)&&data.profile.id==='profile'&&!(profile&&profile.nom);
  if(!confirm(`Importer ${comps.length} compétition(s) et ${courses.length} course(s)${pdfs.length?` et ${pdfs.length} PDF`:''} ?\n\nLes éléments déjà présents avec le même identifiant seront remplacés.`))return;
  for(const c of comps) await dbPut('competitions',c);
  for(const c of courses) await dbPut('courses',c);
  for(const {data:b64,...meta} of pdfs){await dbPut('pdfFiles',{id:meta.id,data:b64ToBuf(b64)});await dbPut('pdfs',meta)}
  for(const n of pdfNotes) await dbPut('pdfNotes',n);
  resetPdfPanel();
  if(withProfile){await dbPut('profile',data.profile);profile=data.profile}
  alert('Import terminé.');
  navTo('home');
}
