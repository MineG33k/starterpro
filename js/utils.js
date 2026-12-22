/* ================================================================
   STATE & UTILS
================================================================ */
let currentView=null, currentCompId=null, navStack=[], profile=null;

function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2)}

function todayISO(){
  const d=new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function fmtDate(iso){
  if(!iso)return'';
  const [y,m,d]=iso.split('-');
  return `${d}/${m}/${y}`;
}
function fmtT(iso){
  if(!iso)return'—';
  const d=new Date(iso);
  if(isNaN(d))return iso;
  return d.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
}
function nowHHMM(){
  const n=new Date();
  return `${String(n.getHours()).padStart(2,'0')}:${String(n.getMinutes()).padStart(2,'0')}`;
}
function esc(s){if(!s)return'';return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
function setC(h){const c=document.getElementById('content');c.innerHTML=h;c.scrollTop=0}
async function coursesOf(compId){const all=await dbAll('courses');return all.filter(c=>c.compId===compId)}

/* ---- Label de course (type + numéro si plusieurs) ---- */
function courseLabel(c){
  const base = [c.distance, c.categorie, c.sexe].filter(Boolean).join(' ');
  if(!c.typeEpreuve && !c.serie) return base;
  const suffix = c.typeEpreuve ? (c.serie ? `${c.typeEpreuve} ${c.serie}` : c.typeEpreuve) : String(c.serie);
  return `${base} — ${suffix}`;
}

/* ---- DNS/DNF couloirs string pour rapport ---- */
function coulStr(inc){ return (inc && inc.couloirs && inc.couloirs.length) ? inc.couloirs.sort((a,b)=>a-b).join(',') : '—' }

