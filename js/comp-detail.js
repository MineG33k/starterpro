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

  // Point zéro : historique, le dernier mis en avant
  const zeros=getZeros(comp);
  const last=zeros[zeros.length-1];
  const zeroBlock = last
    ? `<div class="zero-btn done">
        <div>
          <div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.7px;color:var(--green)">Point Zéro${zeros.length>1?' n°'+zeros.length:''}</div>
          <div style="font-size:13px;color:var(--green);margin-top:2px">${last.starter?'👤 '+esc(last.starter):'Starter non renseigné'}</div>
        </div>
        <div class="zero-val" style="margin-left:auto">${esc(last.time)}</div>
        <button class="zero-del" title="Supprimer ce point zéro" aria-label="Supprimer ce point zéro" onclick="deletePointZero('${id}',${zeros.length-1})">×</button>
      </div>
      ${zeros.slice(0,-1).map((z,i)=>`<div class="zero-old"><span>n°${i+1} · ${z.starter?esc(z.starter):'starter non renseigné'}</span><strong style="margin-left:auto">${esc(z.time)}</strong><button class="zero-del" title="Supprimer ce point zéro" aria-label="Supprimer ce point zéro" onclick="deletePointZero('${id}',${i})">×</button></div>`).reverse().join('')}
      <button class="btn btn-ghost btn-sm" style="width:100%;margin-top:8px" onclick="setPointZero('${id}')">+ Nouveau point zéro</button>`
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
          <div class="c-meta">${hasData?'✅ '+fmtT(c.departHeure):'⏳ En attente'}${c.nb!=null&&c.nb!==''?' · '+esc(String(c.nb))+' partant'+(Number(c.nb)>1?'s':''):''}${incCnt?' · ⚠ '+incCnt+' incident'+(incCnt>1?'s':''):''}${hasData&&!c.locked?' · <strong style="color:var(--orange)">à enregistrer</strong>':''}</div>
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
      <button class="btn btn-ghost btn-sm" style="width:auto;padding:0 18px;min-height:var(--tap)" onclick="exportCompPDF('${id}')">⬇ Exporter</button>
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
  </div>`, id);

  courses.forEach(c=>attachSwipe(c.id));
}

async function setPointZero(compId){
  const time=nowHHMM(); // heure prise à l'appui, pas après le choix du starter
  const starters=(await dbGet('competitions',compId)).starters||[];
  const starter=await chooseDialog(`Point zéro à ${time}`,
    starters.length?'Qui a effectué le point zéro ?':'Aucun starter dans l’équipe. Vous pouvez en ajouter avec « Modifier ».',
    starters.length?starters.map(s=>({label:s,value:s})):[{label:'Enregistrer sans starter',value:''}]);
  if(starter===null)return;
  const comp=await dbGet('competitions',compId);
  comp.zeros=[...getZeros(comp),{time,starter}];
  delete comp.zero;
  await dbPut('competitions',comp);
  renderCompDetail(compId);
}

async function deletePointZero(compId,index){
  const comp=await dbGet('competitions',compId);
  const zeros=getZeros(comp), z=zeros[index];
  if(!z||!confirm(`Supprimer le point zéro de ${zeroLabel(z)} ?`))return;
  comp.zeros=zeros.filter((_,i)=>i!==index);
  delete comp.zero;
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
  await deletePdfsOfComp(id);
  await dbDel('competitions',id);
  if(currentCompId===id) currentCompId=null;
  navTo('home');
}

