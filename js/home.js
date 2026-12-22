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

