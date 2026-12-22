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

  currentCompId=course.compId;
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

    <!-- ATHLÈTES -->
    <div class="card">
      <div class="card-title">👥 Athlètes</div>
      <div class="form-group">
        <label class="form-label">Nombre de partants *</label>
        <input class="form-input" id="cf-nb" type="number" inputmode="numeric" pattern="[0-9]*" min="0" value="${esc(String(course.nb??''))}" placeholder="0" oninput="this.classList.remove('invalid')"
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

    <!-- DÉPART -->
    <div class="card">
      <div class="card-title">⏱ Heure de départ</div>
      <div style="display:flex;gap:12px;align-items:center">
        <div id="time-display-hhmmss" style="flex:1;font-family:var(--mono);font-size:28px;font-weight:900;color:${course.departHeure?'var(--orange)':'var(--text-lt)'};letter-spacing:2px;padding:14px;background:${course.departHeure?'var(--orange-lt)':'var(--surface2)'};border-radius:var(--radius);border:2px solid ${course.departHeure?'var(--orange-bd)':'var(--border)'};text-align:center;min-height:60px;display:flex;align-items:center;justify-content:center">
          ${course.departHeure?fmtT(course.departHeure):'— : — : —'}
        </div>
        <input type="hidden" id="cf-h" value="${course.departHeure?new Date(course.departHeure).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit',second:'2-digit'}):''}">
        ${!course.locked?`<button class="btn btn-primary" style="width:auto;padding:0 20px;font-size:32px;flex-shrink:0" id="btn-take-time" onclick="takeTime('${id}')">🚀</button>`:''}
      </div>
      ${!course.locked?`<div id="time-hint" style="font-size:13px;color:var(--text-lt);margin-top:8px;text-align:center;${course.departHeure?'display:none':''}">Appuyez sur 🚀 pour enregistrer l'heure actuelle</div>
      <button id="btn-clear-time" class="btn btn-secondary btn-sm" style="margin-top:8px;${course.departHeure?'':'display:none'}" onclick="clearTime('${id}')">Effacer l'heure</button>`:''}
    </div>

    ${course.locked?`<div style='background:var(--green-lt);border:1.5px solid var(--green);border-radius:var(--radius);padding:16px;text-align:center;font-weight:800;color:var(--green);font-size:16px'>✅ Fiche verrouillée</div>`: `<button class='btn btn-success' id='save-btn' onclick='saveView("${id}")'>✓ Enregistrer</button>`}
  </div>`, course.compId);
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
      ${renderDossards('dd',i,inc)}
    </div>`;
  }).join('');
}

function addDD(){
  const hasDNS=window._dd.some(x=>x.type==='DNS');
  const hasDNF=window._dd.some(x=>x.type==='DNF');
  if(hasDNS&&hasDNF){alert('Il ne peut y avoir qu\'un seul DNS et un seul DNF par course.');return}
  // Pre-select the missing type
  const preType=!hasDNS?'DNS':(!hasDNF?'DNF':null);
  window._dd.push({type:preType,couloirs:[],dossards:[]});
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

/* ---- DOSSARDS (DNS/DNF et incidents) ---- */
const incList=kind=>kind==='dd'?window._dd:window._di;
const refInc=kind=>kind==='dd'?refDD():refDI();
function renderDossards(kind,i,inc){
  const tags=(inc.dossards||[]).map((d,k)=>`<div class="stag">🎽 ${esc(d)}<span class="rm" onclick="remDossard('${kind}',${i},${k})">×</span></div>`).join('');
  return `<label class="form-label" style="margin-top:14px">Dossard(s)</label>
    ${tags?`<div style="display:flex;flex-wrap:wrap;margin-bottom:6px">${tags}</div>`:''}
    <div class="dossard-row">
      <input class="form-input" type="text" inputmode="numeric" id="${kind}-dos-${i}" placeholder="N° de dossard" autocomplete="off"
        value="${esc(inc.draft||'')}" oninput="incList('${kind}')[${i}].draft=this.value"
        onkeydown="if(event.key==='Enter'){event.preventDefault();addDossard('${kind}',${i})}">
      <button class="btn btn-ghost btn-sm" style="width:auto;white-space:nowrap" onclick="addDossard('${kind}',${i})">+ Ajouter</button>
    </div>`;
}
// Ajoute à la liste ce qui est saisi mais pas encore validé (plusieurs numéros possibles : « 12 15 »)
function commitDraft(inc){
  const nums=String(inc.draft||'').split(/[\s,;]+/).filter(Boolean);
  if(nums.length) inc.dossards=[...new Set([...(inc.dossards||[]),...nums])];
  delete inc.draft;
}
function addDossard(kind,i){
  commitDraft(incList(kind)[i]);
  refInc(kind);
  document.getElementById(`${kind}-dos-${i}`)?.focus();
}
function remDossard(kind,i,k){incList(kind)[i].dossards.splice(k,1);refInc(kind)}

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
      ${renderDossards('di',i,inc)}
    </div>`;
  }).join('');
}
function addDI(){window._di.push({carton:null,couloirs:[],dossards:[]});refDI()}
function remDI(i){window._di.splice(i,1);refDI()}
function setC2(i,c){window._di[i].carton=c;refDI()}
function togDIC(i,n){const c=window._di[i];const j=c.couloirs.indexOf(n);if(j>=0)c.couloirs.splice(j,1);else c.couloirs.push(n);refDI()}
function refDI(){const el=document.getElementById('di-list');if(el)el.innerHTML=renderDI()}

/* ---- Heure de départ : enregistrée dès l'appui, sans verrouiller la fiche ---- */
async function takeTime(id){
  const now=new Date();                       // heure prise à l'appui, avant toute question
  const course=await dbGet('courses',id);
  if(course.departHeure&&!confirm(`Remplacer l'heure de départ ${fmtT(course.departHeure)} par ${fmtT(now.toISOString())} ?`))return;
  course.departHeure=now.toISOString();
  showDepartTime(course.departHeure);
  try{await dbPut('courses',course)}
  catch(e){console.error(e);alert('L’heure n’a pas pu être sauvegardée. Appuyez sur « Enregistrer ».')}
}
async function clearTime(id){
  if(!confirm('Effacer l’heure de départ enregistrée ?'))return;
  const course=await dbGet('courses',id);
  course.departHeure=null;
  await dbPut('courses',course);
  showDepartTime(null);
}
// Met à jour le bloc sans redessiner la fiche (les champs déjà saisis sont conservés)
function showDepartTime(iso){
  const disp=document.getElementById('time-display-hhmmss');
  if(!disp)return;
  disp.textContent=iso?fmtT(iso):'— : — : —';
  disp.style.color=iso?'var(--orange)':'var(--text-lt)';
  disp.style.background=iso?'var(--orange-lt)':'var(--surface2)';
  disp.style.border=`2px solid ${iso?'var(--orange-bd)':'var(--border)'}`;
  document.getElementById('cf-h').value=iso?fmtT(iso):'';
  document.getElementById('btn-take-time').style.display=iso?'none':'';
  document.getElementById('time-hint').style.display=iso?'none':'';
  document.getElementById('btn-clear-time').style.display=iso?'':'none';
}

async function saveView(id){
  const nbEl=document.getElementById('cf-nb');
  const nb=nbEl.value.trim();
  if(!/^\d+$/.test(nb)){
    nbEl.classList.add('invalid');
    nbEl.scrollIntoView({block:'center'});
    alert('Renseignez le nombre de partants avant d’enregistrer (0 accepté).');
    nbEl.focus();
    return;
  }
  (window._dd||[]).forEach(commitDraft);
  (window._di||[]).forEach(commitDraft);
  const course=await dbGet('courses',id);
  const hv=document.getElementById('cf-h').value;
  if(hv&&course.departHeure&&fmtT(course.departHeure)===hv){
    // déjà enregistrée à l'appui sur 🚀
  } else if(hv){
    const p=hv.split(':');
    const d=new Date();d.setHours(+p[0],+p[1],+(p[2]||0),0);
    course.departHeure=d.toISOString();
  } else {
    course.departHeure=null;
  }
  course.nb=nb;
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

