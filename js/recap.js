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

