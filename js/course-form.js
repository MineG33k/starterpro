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
        Si cette course se répète dans la journée, indiquez le nombre total de séries. Le nombre de partants pourra varier sur chaque série.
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
  </div>`, compId);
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

