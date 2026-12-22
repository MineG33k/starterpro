/* ================================================================
   EXPORT PDF — noir & blanc, sobre, toutes colonnes visibles
================================================================ */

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

