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
// compId : compétition affichée par l'écran (pilote le panneau PDF)
function setC(h,compId){const c=document.getElementById('content');c.innerHTML=h;c.scrollTop=0;setPdfContext(compId)}
async function coursesOf(compId){const all=await dbAll('courses');return all.filter(c=>c.compId===compId)}

/* ---- Label de course (type + numéro si plusieurs) ---- */
function courseLabel(c){
  const base = [c.distance, c.categorie, c.sexe].filter(Boolean).join(' ');
  if(!c.typeEpreuve && !c.serie) return base;
  const suffix = c.typeEpreuve ? (c.serie ? `${c.typeEpreuve} ${c.serie}` : c.typeEpreuve) : String(c.serie);
  return `${base} — ${suffix}`;
}

/* ---- Couloirs + dossards d'un incident, pour le récap et le PDF ---- */
function incTargets(inc,sep='\n'){
  const c=[...(inc?.couloirs||[])].sort((a,b)=>a-b), d=inc?.dossards||[];
  return [c.length?'Coul. '+c.join(', '):'', d.length?'Doss. '+d.join(', '):''].filter(Boolean).join(sep);
}

/* ---- Points zéro (les anciennes données n'avaient qu'un champ « zero ») ---- */
function getZeros(comp){
  if(Array.isArray(comp?.zeros)) return comp.zeros;
  return comp?.zero ? [{time:comp.zero,starter:''}] : [];
}
function zeroLabel(z){ return z.starter ? `${z.time} (${z.starter})` : z.time }

