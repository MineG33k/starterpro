/* ================================================================
   COURSE VIEW
================================================================ */
async function renderCourseView(id){
  const course=await dbGet('courses',id);
  if(!course){goBack();return}
  const comp=await dbGet('competitions',course.compId);
  document.getElementById('pageTitle').textContent=`${course.distance} ${course.categorie}`;
  showBack();

  window._dd=JSON.parse(JSON.stringify(course.dnsDnfIncidents||[]));
  window._di=JSON.parse(JSON.stringify(course.departIncidents||[]));

  // Ensure max 1 DNS and 1 DNF
  const hasDNS=window._dd.some(x=>x.type==='DNS');
  const hasDNF=window._dd.some(x=>x.type==='DNF');

  setC(`<div class="anim">
    ${course.locked?`<div class="lock-overlay" id="lock-overlay"><div class="lock-icon">🔒</div><div class="lock-msg">Fiche verrouillée<br>Départ enregistré</div><button class="btn btn-primary" style="width:auto;padding:0 28px" onclick="unlockCourse('${id}')">🔓 Déverrouiller</button></div>`:''}
    <div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:18px">
      <div style="flex:1">
        <div style="font-size:22px;font-weight:900">${esc(course.distance)} ${esc(course.categorie)}</div>
        ${course.sexe?`<div style="font-size:15px;font-weight:700;color:var(--text-mid);margin-top:2px">${esc(course.sexe)}</div>`:''}
        ${course.typeEpreuve?`<div style="font-size:15px;font-weight:700;color:var(--orange);margin-top:2px">${esc(courseLabel(course)).split('—').pop().trim()}</div>`:''}
        ${comp?`<div style="font-size:13px;color:var(--text-lt);margin-top:3px">${esc(comp.nom)}</div>`:''}
      </div>
      ${course.locked?`<button class="btn btn-ghost btn-sm" style="width:auto;padding:0 14px;flex-shrink:0;margin-left:10px" onclick="unlockCourse('${id}')">🔒 Déverrouiller</button>`:''}
    </div>

    <!-- STARTER lecture seule -->
    <div class="card">
      <div class="card-title">Starter</div>
      <div class="info-row">
        <span class="info-lbl">Principal</span>
        <span class="info-val">${esc(course.starterPrincipal)||'—'}</span>
      </div>
    </div>

    <!-- DÉPART -->
    <div class="card">
      <div class="card-title">⏱ Heure de départ</div>
      <div style="display:flex;gap:12px;align-items:center">
        <div id="time-display-hhmmss" style="flex:1;font-family:var(--mono);font-size:28px;font-weight:900;color:${course.departHeure?'var(--orange)':'var(--text-lt)'};letter-spacing:2px;padding:14px;background:${course.departHeure?'var(--orange-lt)':'var(--surface2)'};border-radius:var(--radius);border:2px solid ${course.departHeure?'var(--orange-bd)':'var(--border)'};text-align:center;min-height:60px;display:flex;align-items:center;justify-content:center">
          ${course.departHeure?fmtT(course.departHeure):'— : — : —'}
        </div>
        <input type="hidden" id="cf-h" value="${course.departHeure?new Date(course.departHeure).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit',second:'2-digit'}):''}">
        ${!course.locked?`<button class="btn btn-primary" style="width:auto;padding:0 20px;font-size:32px;flex-shrink:0" id="btn-take-time" onclick="takeTime()">🚀</button>`:''}
      </div>
      ${!course.departHeure&&!course.locked?`<div style="font-size:13px;color:var(--text-lt);margin-top:8px;text-align:center">Appuyez sur 🚀 pour enregistrer l'heure actuelle</div>`:''}
    </div>

    <!-- ATHLÈTES -->
    <div class="card">
      <div class="card-title">👥 Athlètes</div>
      <div class="form-group">
        <label class="form-label">Nombre d'engagés (Nb)</label>
        <input class="form-input" id="cf-nb" type="number" inputmode="numeric" pattern="[0-9]*" min="0" value="${course.nb||''}" placeholder="0"
          style="font-size:24px;font-weight:900;text-align:center">
      </div>
    </div>

    <!-- DNS / DNF -->
    <div class="card">
      <div class="card-title" style="display:flex;align-items:center;justify-content:space-between">
        <span>DNS / DNF</span>
        <button class="btn btn-ghost btn-sm" id="btn-add-dd" onclick="addDD()" ${hasDNS&&hasDNF?'style="display:none"':''}>+ Ajouter</button>
      </div>
      <div id="dd-list">${renderDD()}</div>
    </div>

    <!-- INCIDENTS DÉPART -->
    <div class="card">
      <div class="card-title" style="display:flex;align-items:center;justify-content:space-between">
        <span>Incidents de départ</span>
        <button class="btn btn-ghost btn-sm" onclick="addDI()">+ Ajouter</button>
      </div>
      <div id="di-list">${renderDI()}</div>
    </div>

    <!-- REMARQUES -->
    <div class="card">
      <div class="card-title">📝 Remarques</div>
      <textarea class="form-input" id="cf-rem" placeholder="Observations libres…">${esc(course.remarques||'')}</textarea>
    </div>

    ${course.locked?`<div style='background:var(--green-lt);border:1.5px solid var(--green);border-radius:var(--radius);padding:16px;text-align:center;font-weight:800;color:var(--green);font-size:16px'>✅ Fiche verrouillée</div>`: `<button class='btn btn-success' id='save-btn' onclick='saveView("${id}")'>✓ Enregistrer</button>`}
  </div>`);
}

/* ---- DNS/DNF — max 1 DNS + 1 DNF ---- */
function renderDD(){
  if(!window._dd||!window._dd.length) return '<div style="color:var(--text-lt);font-size:14px;padding:6px 0">Aucun DNS/DNF</div>';
  return window._dd.map((inc,i)=>{
    const cb=[1,2,3,4,5,6,7,8,9].map(n=>`<button class="couloir-btn ${(inc.couloirs||[]).includes(n)?'selected':''}" onclick="togDDC(${i},${n})">${n}</button>`).join('');
    return `<div class="incident-block" id="ddinc-${i}">
      <div class="inc-title">
        <span>Incident ${i+1}</span>
        <button class="btn btn-sm btn-outline-red" style="width:auto;padding:0 12px" onclick="remDD(${i})">×</button>
      </div>
      <div class="dns-dnf-btns">
        <button class="dd-btn ${inc.type==='DNS'?'selected':''}" onclick="setDDT(${i},'DNS')">DNS</button>
        <button class="dd-btn ${inc.type==='DNF'?'selected':''}" onclick="setDDT(${i},'DNF')">DNF</button>
      </div>
      <label class="form-label">Couloir(s) concerné(s)</label>
      <div class="couloirs-grid">${cb}</div>
    </div>`;
  }).join('');
}

function addDD(){
  const hasDNS=window._dd.some(x=>x.type==='DNS');
  const hasDNF=window._dd.some(x=>x.type==='DNF');
  if(hasDNS&&hasDNF){alert('Il ne peut y avoir qu\'un seul DNS et un seul DNF par course.');return}
  // Pre-select the missing type
  const preType=!hasDNS?'DNS':(!hasDNF?'DNF':null);
  window._dd.push({type:preType,couloirs:[]});
  refDD();
}
function remDD(i){window._dd.splice(i,1);refDD()}
function setDDT(i,t){
  // Check if this type already exists on another entry
  const other=window._dd.findIndex((x,idx)=>idx!==i&&x.type===t);
  if(other>=0){alert(`Un ${t} est déjà enregistré pour cette course.`);return}
  window._dd[i].type=t;refDD();
}
function togDDC(i,n){const c=window._dd[i];const j=c.couloirs.indexOf(n);if(j>=0)c.couloirs.splice(j,1);else c.couloirs.push(n);refDD()}
function refDD(){
  const el=document.getElementById('dd-list');if(el)el.innerHTML=renderDD();
  // Show/hide add button
  const btn=document.getElementById('btn-add-dd');
  if(btn){
    const hasDNS=window._dd.some(x=>x.type==='DNS');
    const hasDNF=window._dd.some(x=>x.type==='DNF');
    btn.style.display=(hasDNS&&hasDNF)?'none':'';
  }
}

/* ---- INCIDENTS DÉPART ---- */
const CARTONS=[
  {id:'vert',lbl:'Vert'},
  {id:'jaune',lbl:'Jaune'},
  {id:'rouge',lbl:'Rouge'},
  {id:'jaune-noir',lbl:'Jaune/Noir'},
  {id:'rouge-noir',lbl:'Rouge/Noir'}
];
function renderDI(){
  if(!window._di||!window._di.length) return '<div style="color:var(--text-lt);font-size:14px;padding:6px 0">Aucun incident</div>';
  return window._di.map((inc,i)=>{
    const cBtns=CARTONS.map(c=>`<button class="carton-btn ${inc.carton===c.id?'selected':''}" onclick="setC2(${i},'${c.id}')">${c.lbl}</button>`).join('');
    const kBtns=[1,2,3,4,5,6,7,8,9].map(n=>`<button class="couloir-btn ${(inc.couloirs||[]).includes(n)?'selected':''}" onclick="togDIC(${i},${n})">${n}</button>`).join('');
    return `<div class="incident-block" id="diinc-${i}">
      <div class="inc-title">
        <span>⚠ Incident ${i+1}</span>
        <button class="btn btn-sm btn-outline-red" style="width:auto;padding:0 12px" onclick="remDI(${i})">×</button>
      </div>
      <label class="form-label">Type de carton</label>
      <div class="cartons-grid">${cBtns}</div>
      <label class="form-label">Couloir(s) concerné(s)</label>
      <div class="couloirs-grid">${kBtns}</div>
    </div>`;
  }).join('');
}
function addDI(){window._di.push({carton:null,couloirs:[]});refDI()}
function remDI(i){window._di.splice(i,1);refDI()}
function setC2(i,c){window._di[i].carton=c;refDI()}
function togDIC(i,n){const c=window._di[i];const j=c.couloirs.indexOf(n);if(j>=0)c.couloirs.splice(j,1);else c.couloirs.push(n);refDI()}
function refDI(){const el=document.getElementById('di-list');if(el)el.innerHTML=renderDI()}

function takeTime(){
  const btn=document.getElementById('btn-take-time');
  if(!btn) return;
  const n=new Date();
  const hms=[n.getHours(),n.getMinutes(),n.getSeconds()].map(v=>String(v).padStart(2,'0')).join(':');
  // Store in hidden input
  const inp=document.getElementById('cf-h');
  if(inp) inp.value=hms;
  // Update display
  const disp=document.getElementById('time-display-hhmmss');
  if(disp){
    disp.textContent=hms;
    disp.style.color='var(--orange)';
    disp.style.background='var(--orange-lt)';
    disp.style.border='2px solid var(--orange-bd)';
  }
  // Remove rocket button after click — one shot
  btn.remove();
  // Remove hint text if present
  const hint=btn.parentElement&&btn.parentElement.nextElementSibling;
}
function updateTimeDisplay(){}

async function saveView(id){
  const course=await dbGet('courses',id);
  const hv=document.getElementById('cf-h').value;
  if(hv){
    const p=hv.split(':');
    const d=new Date();d.setHours(+p[0],+p[1],+(p[2]||0),0);
    course.departHeure=d.toISOString();
  } else {
    course.departHeure=null;
  }
  course.nb=document.getElementById('cf-nb').value||null;
  course.dnsDnfIncidents=window._dd||[];
  course.departIncidents=window._di||[];
  course.remarques=document.getElementById('cf-rem').value;
  if(course.departHeure) course.locked=true;
  await dbPut('courses',course);

  const btn=document.getElementById('save-btn');
  if(btn){btn.textContent='✓ Enregistré !';btn.style.background='var(--green)'}

  // Return to comp detail
  setTimeout(async()=>{
    navStack=[];
    currentCompId=course.compId;
    showBack();
    await renderCompDetail(course.compId);
  },500);
}


async function unlockCourse(id){
  if(!confirm('Déverrouiller cette fiche ?\nVous pourrez modifier le départ et les incidents.'))return;
  const course=await dbGet('courses',id);
  course.locked=false;
  await dbPut('courses',course);
  await renderCourseView(id);
}

