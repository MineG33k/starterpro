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
      ${profile?.nom?`<button class="btn btn-secondary btn-sm" style="margin-top:10px" onclick="addSelf()">+ M'ajouter (${esc(profile.nom)})</button>`:''}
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
    zeros:[],
    starters:[...(window._starters||[])],
    createdAt:Date.now(),archived:false};
  await dbPut('competitions',comp);
  currentCompId=comp.id;
  navStack=[];
  showBack();
  await renderCompDetail(comp.id);
}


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
      ${profile?.nom?`<button class="btn btn-secondary btn-sm" style="margin-top:10px" onclick="addSelf()">+ M'ajouter (${esc(profile.nom)})</button>`:''}
    </div>
    <button class="btn btn-primary" onclick="saveEditComp('${id}')">Enregistrer les modifications</button>
  </div>`, id);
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

