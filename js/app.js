/* ================================================================
   DB
================================================================ */
const DB='starterpro_v3'; let db;
function openDB(){return new Promise((r,j)=>{const q=indexedDB.open(DB,1);q.onupgradeneeded=e=>{const d=e.target.result;['profile','competitions','courses'].forEach(s=>{if(!d.objectStoreNames.contains(s))d.createObjectStore(s,{keyPath:'id'})})};q.onsuccess=e=>{db=e.target.result;r(db)};q.onerror=()=>j(q.error)})}
const dbGet=(s,k)=>new Promise((r,j)=>{const t=db.transaction(s,'readonly');const q=t.objectStore(s).get(k);q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)});
const dbPut=(s,o)=>new Promise((r,j)=>{const t=db.transaction(s,'readwrite');const q=t.objectStore(s).put(o);q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)});
const dbDel=(s,k)=>new Promise((r,j)=>{const t=db.transaction(s,'readwrite');const q=t.objectStore(s).delete(k);q.onsuccess=()=>r();q.onerror=()=>j(q.error)});
const dbAll=(s)=>new Promise((r,j)=>{const t=db.transaction(s,'readonly');const q=t.objectStore(s).getAll();q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)});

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

/* ================================================================
   ROUTER — bouton retour avec visibility (ne décale pas le layout)
================================================================ */
async function navTo(view, params={}){
  document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
  const nav=document.getElementById('nav-'+view);
  if(nav) nav.classList.add('active');

  // Bouton retour : visibility plutôt que display pour éviter le saut de layout
  document.getElementById('backBtn').style.visibility='hidden';
  document.getElementById('pageTitle').textContent='';
  currentView=view;

  if(view==='home')          await renderHome();
  else if(view==='recap')    await renderRecap();
  else if(view==='settings') await renderSettings();
  else if(view==='comp-detail')   await renderCompDetail(params.id);
  else if(view==='new-comp')      await renderNewComp();
  else if(view==='new-course')    await renderNewCourse(params.compId);
  else if(view==='course-view')   await renderCourseView(params.id);
  else if(view==='profile-setup') await renderProfileSetup();
}

function showBack(){ document.getElementById('backBtn').style.visibility='visible'; }

function goBack(){
  if(navStack.length>0){
    const p=navStack.pop();
    // don't push again when going back
    _navGo(p.view, p.params||{});
  } else {
    navTo('home');
  }
}

// internal nav that doesn't push to stack
async function _navGo(view, params={}){
  document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
  const nav=document.getElementById('nav-'+view);
  if(nav) nav.classList.add('active');
  document.getElementById('backBtn').style.visibility='hidden';
  document.getElementById('pageTitle').textContent='';
  currentView=view;

  if(view==='home')          await renderHome();
  else if(view==='recap')    await renderRecap();
  else if(view==='settings') await renderSettings();
  else if(view==='comp-detail')   await renderCompDetail(params.id);
  else if(view==='new-comp')      await renderNewComp();
  else if(view==='new-course')    await renderNewCourse(params.compId);
  else if(view==='course-view')   await renderCourseView(params.id);
  else if(view==='profile-setup') await renderProfileSetup();
}

function pushNav(view, params={}){
  navStack.push({view:currentView, params:{id:currentCompId}});
  showBack();
  _navGo(view, params);
}

/* ================================================================
   HOME
================================================================ */
async function renderHome(){
  if(!profile?.nom){
    setC(`<div class="empty-state anim">
      <div class="empty-icon"><img src="icon.svg" style="width:64px;height:64px;border-radius:14px"></div>
      <div class="empty-title">Bienvenue sur StarterPro</div>
      <div class="empty-text" style="margin-bottom:28px">Configurez votre profil coordinateur pour commencer</div>
      <button class="btn btn-primary" onclick="pushNav('profile-setup')">Configurer mon profil</button>
    </div>`);
    return;
  }
  const comps=await dbAll('competitions');
  comps.sort((a,b)=>b.createdAt-a.createdAt);
  const active=comps.filter(c=>!c.archived);
  const archived=comps.filter(c=>c.archived);

  let html=`<div class="anim">
    <div style="margin-bottom:20px">
      <div style="font-size:24px;font-weight:900">Compétitions</div>
      <div style="font-size:14px;color:var(--text-lt);margin-top:3px">${esc(profile.nom)}${profile.titre?' · '+esc(profile.titre):''}</div>
    </div>
    <button class="btn btn-primary" style="margin-bottom:22px" onclick="pushNav('new-comp')">+ Nouvelle compétition</button>`;

  if(active.length===0){
    html+=`<div class="empty-state" style="padding:30px 0"><div class="empty-icon">🏟️</div><div class="empty-title">Aucune compétition active</div></div>`;
  } else {
    html+=`<div class="sec-lbl">Actives (${active.length})</div>`;
    for(const c of active){
      const cs=await coursesOf(c.id);
      const done=cs.filter(x=>x.departHeure).length;
      html+=`<div class="comp-item" onclick="openComp('${c.id}')">
        <div class="comp-icon">🏟️</div>
        <div class="comp-info">
          <div class="comp-name">${esc(c.nom)}</div>
          <div class="comp-date">📅 ${fmtDate(c.date)||''}${c.lieu?' · '+esc(c.lieu):''}</div>
          <div class="comp-stats">${cs.length} course${cs.length!==1?'s':''} · ${done} départ${done!==1?'s':''}</div>
        </div>
        <div style="color:var(--text-lt);font-size:24px">›</div>
      </div>`;
    }
  }
  if(archived.length>0){
    html+=`<div class="sec-lbl" style="margin-top:20px">Archivées (${archived.length})</div>`;
    archived.forEach(c=>{
      html+=`<div class="comp-item" style="opacity:.5" onclick="openComp('${c.id}')">
        <div class="comp-icon">📁</div>
        <div class="comp-info"><div class="comp-name">${esc(c.nom)}</div><div class="comp-date">${fmtDate(c.date)||''}</div></div>
        <div style="color:var(--text-lt);font-size:24px">›</div>
      </div>`;
    });
  }
  html+='</div>';
  setC(html);
}
function openComp(id){ currentCompId=id; pushNav('comp-detail',{id}); }

/* ================================================================
   COMP DETAIL
================================================================ */
async function renderCompDetail(id){
  currentCompId=id;
  const comp=await dbGet('competitions',id);
  if(!comp){navTo('home');return}
  document.getElementById('pageTitle').textContent=comp.nom;
  showBack();

  const courses=await coursesOf(id);
  courses.sort((a,b)=>a.createdAt-b.createdAt);
  const done=courses.filter(c=>c.departHeure).length;

  // Point zéro block
  const zeroBlock = comp.zero
    ? `<div class="zero-btn done">
        <div>
          <div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.7px;color:var(--green)">Point Zéro</div>
          <div style="font-size:13px;color:var(--green);margin-top:2px">Enregistré</div>
        </div>
        <div class="zero-val">${esc(comp.zero)}</div>
      </div>`
    : `<button class="zero-btn" onclick="setPointZero('${id}')">
        <div>
          <div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.7px;color:var(--orange)">Point Zéro</div>
          <div style="font-size:13px;color:var(--text-lt);margin-top:2px">Appuyer pour enregistrer l'heure actuelle</div>
        </div>
        <div style="font-size:28px">⏱</div>
      </button>`;

  let courseHtml='';
  courses.forEach(c=>{
    const hasData=!!c.departHeure;
    const incCnt=(c.dnsDnfIncidents||[]).length+(c.departIncidents||[]).length;
    courseHtml+=`<div class="course-wrap" id="wrap-${c.id}">
      <div class="course-delete-bg" id="delbg-${c.id}" onclick="confirmDeleteCourse('${c.id}')">🗑️ Supprimer</div>
      <div class="course-item ${hasData?'has-data':'no-data'}" id="ci-${c.id}"
           onclick="openCourseView('${c.id}')" data-id="${c.id}">
        <div class="c-dot ${hasData?'ok':'wait'}"></div>
        <div class="c-info">
          <div class="c-name">${esc(courseLabel(c))}</div>
          <div class="c-meta">${hasData?'✅ '+fmtT(c.departHeure):'⏳ En attente'}${c.nb?' · '+c.nb+' athlètes':''}${incCnt?' · ⚠ '+incCnt+' incident'+(incCnt>1?'s':''):''}</div>
        </div>
        ${hasData?`<div class="c-time">${fmtT(c.departHeure)}</div>`:''}
      </div>
    </div>`;
  });

  setC(`<div class="anim">
    <div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:14px">
      <div>
        <div style="font-size:22px;font-weight:900">${esc(comp.nom)}</div>
        <div style="font-size:13px;color:var(--text-lt);margin-top:3px">${fmtDate(comp.date)}${comp.lieu?' · '+esc(comp.lieu):''}</div>
      </div>
      <div style="text-align:right;flex-shrink:0;margin-left:12px">
        <div style="font-size:32px;font-weight:900;color:var(--orange)">${done}/${courses.length}</div>
        <div style="font-size:10px;color:var(--text-lt);text-transform:uppercase;letter-spacing:.5px">Courses</div>
      </div>
    </div>

    <div style="margin-bottom:16px">${zeroBlock}</div>

    <div style="display:flex;gap:10px;margin-bottom:18px">
      <button class="btn btn-primary" style="flex:3" onclick="pushNav('new-course',{compId:'${id}'})">+ Ajouter une course</button>
      <button class="btn btn-ghost btn-sm" style="width:auto;padding:0 18px;min-height:var(--tap)" onclick="exportCompPDF('${id}')">📄 PDF</button>
    </div>

    ${courses.length===0
      ? `<div class="empty-state" style="padding:30px 0"><div class="empty-icon">🏃</div><div class="empty-title">Aucune course</div><div class="empty-text">Ajoutez des courses ci-dessus</div></div>`
      : `<div class="sec-lbl">Programme · ← Balayer pour supprimer</div>${courseHtml}`}

    <div class="divider"></div>
    <div style="display:flex;gap:10px">
      <button class="btn btn-secondary" style="flex:1" onclick="editComp('${id}')">✏️ Modifier</button>
      <button class="btn btn-secondary" style="flex:1" onclick="archiveComp('${id}')">📁 Archiver</button>
      <button class="btn btn-outline-red" style="flex:1" onclick="deleteComp('${id}')">🗑 Supprimer</button>
    </div>
  </div>`);

  courses.forEach(c=>attachSwipe(c.id));
}

async function setPointZero(compId){
  const comp=await dbGet('competitions',compId);
  comp.zero=nowHHMM();
  await dbPut('competitions',comp);
  renderCompDetail(compId);
}

/* ---- SWIPE + TAP DELETE ---- */
function attachSwipe(courseId){
  const el=document.getElementById('ci-'+courseId);
  if(!el)return;
  let sx=0,cx=0,drag=false;
  const THRESH=80;
  const REVEAL=110;

  el.addEventListener('touchstart',e=>{
    sx=e.touches[0].clientX; drag=true; el.style.transition='none';
  },{passive:true});

  el.addEventListener('touchmove',e=>{
    if(!drag)return;
    cx=e.touches[0].clientX-sx;
    // Swipe droite→gauche : cx négatif
    if(cx<0&&cx>-200) el.style.transform=`translateX(${cx}px)`;
  },{passive:true});

  el.addEventListener('touchend',()=>{
    if(!drag)return; drag=false;
    el.style.transition='transform .25s ease';
    if(cx<-THRESH){
      el.style.transform=`translateX(${-REVEAL}px)`;
      // User can now tap the red bg button — pointer-events already handled by z-index
    } else {
      el.style.transform='';
    }
    cx=0;
  });
}

async function confirmDeleteCourse(courseId){
  if(!confirm('Supprimer cette course définitivement ?'))return;
  await dbDel('courses',courseId);
  renderCompDetail(currentCompId);
}

async function openCourseView(id){
  pushNav('course-view',{id});
}

async function archiveComp(id){
  if(!confirm('Archiver cette compétition ?\nElle sera masquée mais les données seront conservées.'))return;
  const c=await dbGet('competitions',id); c.archived=true; await dbPut('competitions',c);
  navTo('home');
}
async function deleteComp(id){
  const c=await dbGet('competitions',id);
  if(!confirm(`SUPPRIMER définitivement "${c.nom}" ?\n\nToutes les courses et données seront effacées. Action irréversible.`))return;
  const cs=await coursesOf(id);
  for(const x of cs) await dbDel('courses',x.id);
  await dbDel('competitions',id);
  if(currentCompId===id) currentCompId=null;
  navTo('home');
}

/* ================================================================
   NEW COMPETITION
================================================================ */
async function renderNewComp(){
  document.getElementById('pageTitle').textContent='Nouvelle compétition';
  showBack();
  window._starters=[];

  setC(`<div class="anim">
    <div style="font-size:22px;font-weight:900;margin-bottom:4px">Nouvelle compétition</div>
    <div style="font-size:14px;color:var(--text-lt);margin-bottom:20px">Paramétrez la journée</div>
    <div class="card">
      <div class="card-title">Informations</div>
      <div class="form-group">
        <label class="form-label">Nom *</label>
        <input class="form-input" id="nc-nom" type="text" placeholder="Ex : Meeting Régional AuRA" autocomplete="off">
      </div>
      <div class="form-group">
        <label class="form-label">Date</label>
        <input class="form-input" id="nc-date" type="date" value="${todayISO()}">
      </div>
      <div class="form-group">
        <label class="form-label">Lieu</label>
        <input class="form-input" id="nc-lieu" type="text" placeholder="Ex : Stade Gerland, Lyon" autocomplete="off">
      </div>
    </div>
    <div class="card">
      <div class="card-title">Équipe de starters</div>
      <div style="font-size:14px;color:var(--text-lt);margin-bottom:14px;line-height:1.5">Ces starters seront sélectionnables à la création de chaque course.</div>
      <div id="starters-list"></div>
      <div style="display:flex;gap:10px;margin-top:8px">
        <input class="form-input" id="new-st" type="text" placeholder="Nom du starter" style="flex:1"
          onkeydown="if(event.key==='Enter')addSt()">
        <button class="btn btn-ghost btn-sm" style="width:auto;white-space:nowrap" onclick="addSt()">+ Ajouter</button>
      </div>
      ${profile?.nom?`<button class="btn btn-secondary btn-sm" style="margin-top:10px" onclick="addSelf()">+ Me ajouter (${esc(profile.nom)})</button>`:''}
    </div>
    <button class="btn btn-primary" onclick="saveComp()">Créer la compétition →</button>
  </div>`);
  renderStTags();
}
function addSt(){const i=document.getElementById('new-st');const v=i.value.trim();if(!v||window._starters.includes(v))return;window._starters.push(v);i.value='';i.focus();renderStTags()}
function addSelf(){if(!profile?.nom||window._starters.includes(profile.nom))return;window._starters.push(profile.nom);renderStTags()}
function removeSt(i){window._starters.splice(i,1);renderStTags()}
function renderStTags(){
  const el=document.getElementById('starters-list');if(!el)return;
  if(!window._starters.length){el.innerHTML='<div style="color:var(--text-lt);font-size:13px;padding:6px 0">Aucun starter ajouté</div>';return}
  el.innerHTML='<div style="display:flex;flex-wrap:wrap">'+window._starters.map((s,i)=>`<div class="stag">👤 ${esc(s)}<span class="rm" onclick="removeSt(${i})">×</span></div>`).join('')+'</div>';
}
async function saveComp(){
  const nom=document.getElementById('nc-nom').value.trim();
  if(!nom){alert('Nom requis');return}
  const comp={id:uid(),nom,
    date:document.getElementById('nc-date').value,
    lieu:document.getElementById('nc-lieu').value.trim(),
    zero:'',
    starters:[...(window._starters||[])],
    createdAt:Date.now(),archived:false};
  await dbPut('competitions',comp);
  currentCompId=comp.id;
  navStack=[];
  showBack();
  await renderCompDetail(comp.id);
}

/* ================================================================
   NEW COURSE
================================================================ */
async function renderNewCourse(compId){
  document.getElementById('pageTitle').textContent='Nouvelle course';
  showBack();
  const comp=await dbGet('competitions',compId);
  const starters=comp?.starters||[];
  const opts=['— Non assigné —',...starters].map(s=>`<option value="${esc(s)}">${esc(s)}</option>`).join('');
  window._sexe=''; window._typeEpreuve='';

  setC(`<div class="anim">
    <div style="font-size:22px;font-weight:900;margin-bottom:4px">Nouvelle course</div>
    <div style="font-size:14px;color:var(--text-lt);margin-bottom:20px">${esc(comp?.nom||'')}</div>

    <div class="card">
      <div class="card-title">Définition</div>

      <div class="form-group">
        <label class="form-label">Distance *</label>
        <div class="pill-group">${['60m','100m','200m','400m','800m','1500m','3000m','110m H','400m H','4×100m','4×400m'].map(d=>`<button class="pill" onclick="setPill('dist','${d}',this)">${d}</button>`).join('')}</div>
        <input class="form-input" id="nc-dist" type="text" placeholder="ou saisir manuellement…">
      </div>

      <div class="form-group">
        <label class="form-label">Catégorie *</label>
        <div class="pill-group">${['Poussins','Benjamins','Minimes','Cadets','Juniors','Espoirs','Seniors','Masters','TC'].map(c=>`<button class="pill" onclick="setPill('cat','${c}',this)">${c}</button>`).join('')}</div>
        <input class="form-input" id="nc-cat" type="text" placeholder="ou saisir manuellement…">
      </div>

      <div class="form-group">
        <label class="form-label">Sexe</label>
        <div class="pill-group">
          <button class="pill" onclick="setSexe('Homme',this)">Hommes</button>
          <button class="pill" onclick="setSexe('Femme',this)">Femmes</button>
          <button class="pill" onclick="setSexe('Mixte',this)">Mixte</button>
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">Type d'épreuve</label>
        <div class="pill-group">
          <button class="pill" onclick="setTypeEpreuve('Série',this)">Série</button>
          <button class="pill" onclick="setTypeEpreuve('Demi-finale',this)">Demi-finale</button>
          <button class="pill" onclick="setTypeEpreuve('Finale',this)">Finale</button>
        </div>
        <input class="form-input" id="nc-type" type="text" placeholder="ou saisir manuellement…" style="margin-top:8px">
      </div>
    </div>

    <div class="card">
      <div class="card-title">Nombre de séries</div>
      <div style="font-size:14px;color:var(--text-lt);margin-bottom:14px;line-height:1.5">
        Si cette course se répète dans la journée, indiquez le nombre total de séries. Le nombre d'athlètes pourra varier sur chaque série.
      </div>
      <div class="number-input">
        <button onclick="chRep(-1)">−</button>
        <input type="number" inputmode="numeric" pattern="[0-9]*" id="nc-rep" value="1" min="1" max="20">
        <button onclick="chRep(1)">+</button>
      </div>
    </div>

    <div class="card">
      <div class="card-title">Starter principal</div>
      <select class="form-input" id="nc-starter">${opts}</select>
    </div>

    <button class="btn btn-primary" id="btn-create-course" onclick="saveCourse('${compId}')">Créer la course →</button>
  </div>`);
}

function setPill(field,value,btn){
  const map={dist:'nc-dist',cat:'nc-cat'};
  if(map[field]) document.getElementById(map[field]).value=value;
  btn.parentElement.querySelectorAll('.pill').forEach(p=>p.classList.remove('selected'));
  btn.classList.add('selected');
}
function setSexe(v,btn){
  window._sexe=v;
  btn.closest('.pill-group').querySelectorAll('.pill').forEach(b=>b.classList.remove('selected'));
  btn.classList.add('selected');
}
function setTypeEpreuve(v,btn){
  window._typeEpreuve=v;
  document.getElementById('nc-type').value=v;
  btn.closest('.pill-group').querySelectorAll('.pill').forEach(b=>b.classList.remove('selected'));
  btn.classList.add('selected');
}
function chRep(d){const e=document.getElementById('nc-rep');e.value=Math.max(1,Math.min(20,parseInt(e.value||1)+d))}

async function saveCourse(compId){
  const dist=document.getElementById('nc-dist').value.trim();
  const cat=document.getElementById('nc-cat').value.trim();
  // type from input (in case manually typed)
  const type=document.getElementById('nc-type').value.trim() || window._typeEpreuve || '';
  const sexe=window._sexe||'';
  const rep=parseInt(document.getElementById('nc-rep').value)||1;
  const sp=document.getElementById('nc-starter').value;
  const starter=(sp==='— Non assigné —')?'':sp;

  if(!dist||!cat){alert('Distance et catégorie requises');return}

  // disable button to prevent double-tap
  const btn=document.getElementById('btn-create-course');
  if(btn){btn.disabled=true;btn.textContent='Création…'}

  const base={compId,distance:dist,categorie:cat,sexe,typeEpreuve:type,
    starterPrincipal:starter,nb:null,departHeure:null,
    dnsDnfIncidents:[],departIncidents:[],remarques:''};

  for(let i=0;i<rep;i++){
    await dbPut('courses',{...base,id:uid(),
      serie: rep>1 ? (i+1) : null,
      createdAt:Date.now()+i});
  }

  // Navigate back to comp detail
  navStack=[];
  currentCompId=compId;
  showBack();
  await renderCompDetail(compId);
}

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

/* ================================================================
   BUILD RECAP ROWS (shared between app view and PDF)
================================================================ */
function buildRecapRows(courses){
  return courses.map((c,i)=>{
    const dnsInc=(c.dnsDnfIncidents||[]).find(x=>x.type==='DNS');
    const dnfInc=(c.dnsDnfIncidents||[]).find(x=>x.type==='DNF');
    const dnsStr=dnsInc ? (dnsInc.couloirs&&dnsInc.couloirs.length ? dnsInc.couloirs.sort((a,b)=>a-b).join(',') : '—') : '—';
    const dnfStr=dnfInc ? (dnfInc.couloirs&&dnfInc.couloirs.length ? dnfInc.couloirs.sort((a,b)=>a-b).join(',') : '—') : '—';
    const incStr=(c.departIncidents||[]).map(inc=>`${inc.carton||'?'} ${(inc.couloirs||[]).sort((a,b)=>a-b).join(',')}`).join(' | ')||'RAS';

    return {
      num:    String(i+1),
      course: `${c.distance} ${c.categorie}${c.sexe?' '+c.sexe:''}`,
      type:   `${c.typeEpreuve||''}${c.serie?' '+c.serie:''}`.trim(),
      depart: c.departHeure ? fmtT(c.departHeure) : '—',
      starter:c.starterPrincipal||'—',
      dns:    dnsStr,
      dnf:    dnfStr,
      nb:     c.nb||'—',
      inc:    incStr,
      rem:    c.remarques||'—',
      _hasDep:!!c.departHeure,
      _hasDNS:!!dnsInc,
      _hasDNF:!!dnfInc,
      _hasInc:incStr!=='RAS',
    };
  });
}

/* ================================================================
   RECAP VIEW
================================================================ */
async function renderRecap(){
  document.getElementById('pageTitle').textContent='Récap';

  // Load all non-archived competitions for the selector
  const allComps=await dbAll('competitions');
  allComps.sort((a,b)=>b.createdAt-a.createdAt);
  const activeComps=allComps.filter(c=>!c.archived);

  if(activeComps.length===0){
    setC(`<div class="empty-state anim"><div class="empty-icon">📋</div><div class="empty-title">Aucune compétition active</div></div>`);
    return;
  }

  // Auto-select if none selected or selection is invalid
  if(!currentCompId||!activeComps.find(c=>c.id===currentCompId)){
    currentCompId=activeComps[0].id;
  }

  const selectOpts=activeComps.map(c=>`<option value="${c.id}" ${c.id===currentCompId?'selected':''}>${esc(c.nom)} — ${fmtDate(c.date)}</option>`).join('');

  const comp=await dbGet('competitions',currentCompId);
  const courses=await coursesOf(currentCompId);
  courses.sort((a,b)=>a.createdAt-b.createdAt);
  const rows=buildRecapRows(courses);

  const tableRows=rows.map(r=>`<tr>
    <td style="font-weight:800;text-align:center">${r.num}</td>
    <td><strong>${esc(r.course)}</strong></td>
    <td>${esc(r.type)}</td>
    <td style="font-family:var(--mono);font-weight:800;white-space:nowrap;color:${r._hasDep?'var(--green)':'var(--text-lt)'}">${esc(r.depart)}</td>
    <td>${esc(r.starter)}</td>
    <td style="color:${r._hasDNS?'var(--yellow)':'var(--text-lt)'}">${esc(r.dns)}</td>
    <td style="color:${r._hasDNF?'var(--red)':'var(--text-lt)'}">${esc(r.dnf)}</td>
    <td style="text-align:center">${esc(r.nb)}</td>
    <td style="color:${r._hasInc?'var(--red)':'var(--text-lt)'};font-size:12px">${esc(r.inc)}</td>
    <td style="font-size:12px;color:var(--text-lt)">${esc(r.rem)}</td>
  </tr>`).join('');

  setC(`<div class="anim">
    <div style="margin-bottom:16px">
      <div style="font-size:20px;font-weight:900;margin-bottom:10px">Récapitulatif</div>
      <div class="form-group">
        <label class="form-label">Compétition</label>
        <select class="form-input" onchange="currentCompId=this.value;renderRecap()">${selectOpts}</select>
      </div>
      ${comp?`<div style="font-size:13px;color:var(--text-lt)">${fmtDate(comp.date)}${comp.lieu?' · '+esc(comp.lieu):''}${comp.zero?' · Point zéro : '+esc(comp.zero):''} · ${courses.length} course(s)</div>`:''}
    </div>

    <button class="btn btn-primary" style="margin-bottom:18px" onclick="exportCompPDF('${currentCompId}')">📄 Exporter PDF</button>

    ${rows.length===0
      ? `<div class="empty-state" style="padding:30px 0"><div class="empty-icon">🏃</div><div class="empty-title">Aucune course</div></div>`
      : `<div style="overflow-x:auto;border-radius:var(--radius);border:1.5px solid var(--border)">
          <table class="recap-table">
            <thead><tr>
              <th>#</th><th>Course</th><th>Type</th><th>Départ</th><th>Starter</th>
              <th>DNS</th><th>DNF</th><th>Nb</th><th>Incidents</th><th>Remarques</th>
            </tr></thead>
            <tbody>${tableRows}</tbody>
          </table>
        </div>`}
  </div>`);
}

/* ================================================================
   SETTINGS
================================================================ */
async function renderSettings(){
  document.getElementById('pageTitle').textContent='Réglages';
  const p=profile||{};
  setC(`<div class="anim">
    <div style="font-size:22px;font-weight:900;margin-bottom:20px">Réglages</div>
    <div class="card">
      <div class="card-title">Profil coordinateur</div>
      <div class="form-group"><label class="form-label">Nom complet *</label><input class="form-input" id="s-nom" value="${esc(p.nom||'')}" placeholder="Prénom NOM"></div>
      <div class="form-group"><label class="form-label">Qualité / Titre</label><input class="form-input" id="s-titre" value="${esc(p.titre||'')}" placeholder="Starter Fédéral / Arbitre"></div>
      <div class="form-group"><label class="form-label">Club / Organisation</label><input class="form-input" id="s-club" value="${esc(p.club||'')}" placeholder="Club ou Ligue"></div>
      <div class="form-group"><label class="form-label">Email</label><input class="form-input" id="s-email" type="email" value="${esc(p.email||'')}" placeholder="coordinateur@club.fr"></div>
      <button class="btn btn-primary" onclick="saveProfile()">Enregistrer</button>
    </div>
    <div class="card">
      <div class="card-title">Archivage & Suppression</div>
      <div style="font-size:14px;color:var(--text-mid);line-height:1.6">
        <strong>Archiver</strong> masque une compétition de l'écran principal sans effacer les données.<br><br>
        <strong>Supprimer</strong> efface définitivement la compétition et toutes ses courses. Action irréversible — exportez le PDF avant.
      </div>
    </div>
    <div class="card">
      <div class="card-title">Données locales</div>
      <div style="font-size:14px;color:var(--text-lt);margin-bottom:14px;line-height:1.5">Application 100% hors-ligne. Données stockées uniquement sur cet appareil.</div>
      <button class="btn btn-secondary" onclick="exportAll()">📦 Exporter toutes les données (JSON)</button>
    </div>

    <div style="margin-top:24px;padding:16px;border-top:1px solid var(--border);text-align:center">
      <div style="font-size:12px;font-weight:800;color:var(--text-lt);letter-spacing:.5px;margin-bottom:4px">StarterPro — V1.0 — Mai 2026</div>
      <div style="font-size:12px;color:var(--text-lt)">Hugo OILLIC &amp; Emma DUFLOS</div>
      <div style="font-size:11px;color:var(--border-dk);margin-top:4px">Données stockées localement · Aucune transmission externe</div>
    </div>
  </div>`);
}

async function renderProfileSetup(){
  document.getElementById('pageTitle').textContent='Mon profil';
  showBack();
  setC(`<div class="anim">
    <div style="font-size:22px;font-weight:900;margin-bottom:4px">Mon profil</div>
    <div style="font-size:14px;color:var(--text-lt);margin-bottom:20px">Affiché sur les récapitulatifs imprimés</div>
    <div class="card">
      <div class="form-group"><label class="form-label">Nom complet *</label><input class="form-input" id="s-nom" placeholder="Prénom NOM"></div>
      <div class="form-group"><label class="form-label">Qualité / Titre</label><input class="form-input" id="s-titre" placeholder="Starter Fédéral / Arbitre"></div>
      <div class="form-group"><label class="form-label">Club / Organisation</label><input class="form-input" id="s-club" placeholder="Club ou Ligue"></div>
      <div class="form-group"><label class="form-label">Email</label><input class="form-input" id="s-email" type="email" placeholder="coordinateur@club.fr"></div>
      <button class="btn btn-primary" onclick="saveProfile(true)">Continuer →</button>
    </div>
  </div>`);
}

async function saveProfile(redirect=false){
  const nom=document.getElementById('s-nom').value.trim();
  if(!nom){alert('Nom requis');return}
  profile={id:'profile',nom,
    titre:document.getElementById('s-titre').value.trim(),
    club:document.getElementById('s-club').value.trim(),
    email:document.getElementById('s-email').value.trim()};
  await dbPut('profile',profile);
  if(redirect) navTo('home');
  else{
    const b=document.querySelector('[onclick="saveProfile()"]');
    if(b){b.textContent='✓ Enregistré';b.style.background='var(--green)';
      setTimeout(()=>{b.textContent='Enregistrer';b.style.background=''},1500)}
  }
}

/* ================================================================
   EXPORT PDF — noir & blanc, sobre, toutes colonnes visibles
================================================================ */

/* ================================================================
   EDIT COMPETITION
================================================================ */
async function editComp(id){
  currentCompId=id;
  const comp=await dbGet('competitions',id);
  if(!comp){navTo('home');return}
  document.getElementById('pageTitle').textContent='Modifier';
  showBack();

  // Build starters list
  window._starters=[...(comp.starters||[])];

  setC(`<div class="anim">
    <div style="font-size:22px;font-weight:900;margin-bottom:4px">Modifier la compétition</div>
    <div style="font-size:14px;color:var(--text-lt);margin-bottom:20px">${esc(comp.nom)}</div>
    <div class="card">
      <div class="card-title">Informations</div>
      <div class="form-group">
        <label class="form-label">Nom *</label>
        <input class="form-input" id="ec-nom" type="text" value="${esc(comp.nom)}" autocomplete="off">
      </div>
      <div class="form-group">
        <label class="form-label">Date</label>
        <input class="form-input" id="ec-date" type="date" value="${esc(comp.date||'')}">
      </div>
      <div class="form-group">
        <label class="form-label">Lieu</label>
        <input class="form-input" id="ec-lieu" type="text" value="${esc(comp.lieu||'')}" autocomplete="off">
      </div>
    </div>
    <div class="card">
      <div class="card-title">Équipe de starters</div>
      <div style="font-size:14px;color:var(--text-lt);margin-bottom:14px;line-height:1.5">Attention : supprimer un starter ici ne le retire pas des courses déjà créées.</div>
      <div id="starters-list"></div>
      <div style="display:flex;gap:10px;margin-top:8px">
        <input class="form-input" id="new-st" type="text" placeholder="Nom du starter" style="flex:1"
          onkeydown="if(event.key==='Enter')addSt()">
        <button class="btn btn-ghost btn-sm" style="width:auto;white-space:nowrap" onclick="addSt()">+ Ajouter</button>
      </div>
      ${profile?.nom?`<button class="btn btn-secondary btn-sm" style="margin-top:10px" onclick="addSelf()">+ Me ajouter (${esc(profile.nom)})</button>`:''}
    </div>
    <button class="btn btn-primary" onclick="saveEditComp('${id}')">Enregistrer les modifications</button>
  </div>`);
  renderStTags();
}

async function saveEditComp(id){
  const nom=document.getElementById('ec-nom').value.trim();
  if(!nom){alert('Nom requis');return}
  const comp=await dbGet('competitions',id);
  comp.nom=nom;
  comp.date=document.getElementById('ec-date').value;
  comp.lieu=document.getElementById('ec-lieu').value.trim();
  comp.starters=[...(window._starters||[])];
  await dbPut('competitions',comp);
  navStack=[];
  showBack();
  await renderCompDetail(id);
}

async function unlockCourse(id){
  if(!confirm('Déverrouiller cette fiche ?\nVous pourrez modifier le départ et les incidents.'))return;
  const course=await dbGet('courses',id);
  course.locked=false;
  await dbPut('courses',course);
  await renderCourseView(id);
}

async function exportCompPDF(compId){
  const comp=await dbGet('competitions',compId);
  const courses=await coursesOf(compId);
  courses.sort((a,b)=>a.createdAt-b.createdAt);
  const prof=profile||{};
  const rows=buildRecapRows(courses);

  const {jsPDF}=window.jspdf;
  const doc=new jsPDF({orientation:'landscape',unit:'mm',format:'a4'});
  const pw=doc.internal.pageSize.getWidth();   // 297
  const ph=doc.internal.pageSize.getHeight();  // 210
  const ML=8, MR=8, TW=pw-ML-MR;              // 281mm

  /* ---- HEADER ---- */
  doc.setFont('helvetica','bold');doc.setFontSize(13);doc.setTextColor(0);
  doc.text('FICHE COORDINATEUR DE DÉPARTS',pw/2,11,{align:'center'});
  doc.setLineWidth(0.6);doc.line(ML,13,pw-MR,13);

  doc.setFont('helvetica','normal');doc.setFontSize(8.5);
  const line1=[`Compétition : ${comp.nom}`,`Date : ${fmtDate(comp.date)||''}`,comp.lieu?`Lieu : ${comp.lieu}`:'',comp.zero?`Point zéro : ${comp.zero}`:''].filter(Boolean).join('   ');
  doc.text(line1,ML,18);
  const profStr=[prof.nom,prof.titre,prof.club].filter(Boolean).join(' — ');
  if(profStr) doc.text(`Coordinateur : ${profStr}`,ML,23);
  doc.text(`Édité le ${new Date().toLocaleString('fr-FR')}`,pw-MR,23,{align:'right'});
  doc.setLineWidth(0.3);doc.line(ML,26,pw-MR,26);

  /* ---- TABLE DEF ---- */
  // Total usable width = 281mm
  // Fixed cols: #(7) + Départ(22) + DNS(18) + DNF(18) + Nb(10) = 75
  // Remaining = 206mm split: Course(42) Type(22) Starter(32) Incidents(52) Remarques(58)
  const cols=[
    {h:'#',         w:10, mono:false, center:true, nowrap:true},
    {h:'Course',    w:42, mono:false, center:false},
    {h:'Type',      w:22, mono:false, center:false},
    {h:'Départ',    w:22, mono:true,  center:true},
    {h:'Starter',   w:32, mono:false, center:false},
    {h:'DNS',      w:18, mono:false, center:true},
    {h:'DNF',      w:18, mono:false, center:true},
    {h:'Nb',        w:10, mono:false, center:true},
    {h:'Incidents', w:52, mono:false, center:false},
    {h:'Remarques', w:TW-10-42-22-22-32-18-18-10-52, mono:false, center:false},
  ];

  const HEADER_H=8, ROW_H=10;
  let y=29;

  function drawTableHeader(yy){
    doc.setFillColor(220,220,220);
    doc.rect(ML,yy,TW,HEADER_H,'F');
    doc.setFont('helvetica','bold');doc.setFontSize(7.5);doc.setTextColor(0);
    let x=ML;
    cols.forEach(col=>{
      const tx=col.center?x+col.w/2:x+1.5;
      doc.text(col.h,tx,yy+5.5,{align:col.center?'center':'left'});
      x+=col.w;
    });
    doc.setDrawColor(0);doc.setLineWidth(0.35);
    doc.rect(ML,yy,TW,HEADER_H,'S');
    return yy+HEADER_H;
  }

  y=drawTableHeader(y);

  const vals=(r)=>[r.num, r.course, r.type, r.depart, r.starter, r.dns, r.dnf, r.nb, r.inc, r.rem];

  rows.forEach((r,i)=>{
    if(y+ROW_H>ph-12){
      doc.addPage();y=12;
      y=drawTableHeader(y);
    }
    if(i%2===1){doc.setFillColor(248,248,248);doc.rect(ML,y,TW,ROW_H,'F')}

    const rowVals=vals(r);
    let x=ML;
    cols.forEach((col,ci)=>{
      const raw=String(rowVals[ci]);
      doc.setFont(col.mono?'courier':'helvetica','normal');
      doc.setFontSize(ci===0?9:7.5);
      doc.setTextColor(0);
      const tx=col.center?x+col.w/2:x+1.5;
      const maxW=col.w-2;
      // Colonne # : toujours sur une ligne, pas de wrap
      if(col.nowrap){
        doc.text(raw,tx,y+6.5,{align:col.center?'center':'left'});
      } else {
        const lines=doc.splitTextToSize(raw,maxW);
        doc.text(lines[0],tx,y+6.5,{align:col.center?'center':'left'});
        if(lines[1]) doc.text(lines[1],tx,y+9.5,{align:col.center?'center':'left'});
      }
      x+=col.w;
    });

    doc.setDrawColor(180);doc.setLineWidth(0.1);
    doc.line(ML,y+ROW_H,pw-MR,y+ROW_H);
    y+=ROW_H;
  });

  // vertical col separators
  doc.setDrawColor(200);doc.setLineWidth(0.1);
  let sx=ML;
  cols.slice(0,-1).forEach(col=>{
    sx+=col.w;
    doc.line(sx,29,sx,y);
  });

  // footer
  doc.setFontSize(7);doc.setFont('helvetica','italic');doc.setTextColor(120);
  doc.text(`${rows.filter(r=>r._hasDep).length}/${rows.length} départs enregistrés · StarterPro`,pw/2,ph-4,{align:'center'});

  doc.save(`StarterPro_${comp.nom.replace(/[^a-zA-Z0-9]/g,'_')}_${(comp.date||new Date().toISOString().slice(0,10))}.pdf`);
}

async function exportAll(){
  const comps=await dbAll('competitions');const courses=await dbAll('courses');
  const blob=new Blob([JSON.stringify({profile,comps,courses},null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);const a=document.createElement('a');
  a.href=url;a.download=`starterpro_export_${new Date().toISOString().slice(0,10)}.json`;
  a.click();URL.revokeObjectURL(url);
}

/* ================================================================
   INIT
================================================================ */

if('serviceWorker' in navigator){
  navigator.serviceWorker.register('./sw.js').catch(e=>console.warn('SW:',e));
}

async function init(){
  await openDB();
  profile=await dbGet('profile','profile');
  navTo('home');
}
init().catch(console.error);

