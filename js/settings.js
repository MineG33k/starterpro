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
      <button class="btn btn-secondary" style="margin-top:10px" onclick="document.getElementById('import-file').click()">📥 Importer une sauvegarde (JSON)</button>
      <input type="file" id="import-file" accept="application/json,.json" style="display:none" onchange="importAll(this)">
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

