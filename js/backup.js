/* ================================================================
   SAUVEGARDE — export / import JSON
================================================================ */
async function exportAll(){
  const comps=await dbAll('competitions');const courses=await dbAll('courses');
  const blob=new Blob([JSON.stringify({profile,comps,courses},null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);const a=document.createElement('a');
  a.href=url;a.download=`starterpro_export_${new Date().toISOString().slice(0,10)}.json`;
  a.click();URL.revokeObjectURL(url);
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
  const ok=o=>o&&typeof o==='object'&&typeof o.id==='string';
  if(!comps||!courses||!comps.every(ok)||!courses.every(ok)){
    alert('Fichier non reconnu : ce n\'est pas une sauvegarde StarterPro.');return;
  }
  const withProfile=ok(data.profile)&&data.profile.id==='profile'&&!(profile&&profile.nom);
  if(!confirm(`Importer ${comps.length} compétition(s) et ${courses.length} course(s) ?\n\nLes éléments déjà présents avec le même identifiant seront remplacés.`))return;
  for(const c of comps) await dbPut('competitions',c);
  for(const c of courses) await dbPut('courses',c);
  if(withProfile){await dbPut('profile',data.profile);profile=data.profile}
  alert('Import terminé.');
  navTo('home');
}
