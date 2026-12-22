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
  const line1=[`Compétition : ${comp.nom}`,`Date : ${fmtDate(comp.date)||''}`,comp.lieu?`Lieu : ${comp.lieu}`:''].filter(Boolean).join('   ');
  doc.text(line1,ML,18);
  const profStr=[prof.nom,prof.titre,prof.club].filter(Boolean).join(' — ');
  if(profStr) doc.text(`Coordinateur : ${profStr}`,ML,23);
  doc.text(`Édité le ${new Date().toLocaleString('fr-FR')}`,pw-MR,23,{align:'right'});
  let headEnd=23;
  const zeros=getZeros(comp);
  if(zeros.length){
    const zl=doc.splitTextToSize(`Point zéro : ${zeros.map(zeroLabel).join(', ')}`,TW);
    doc.text(zl,ML,28);
    headEnd=28+(zl.length-1)*3.6;
  }
  doc.setLineWidth(0.3);doc.line(ML,headEnd+3,pw-MR,headEnd+3);

  /* ---- TABLE DEF ---- */
  // Largeur utile : 281mm, le reste va aux Remarques
  const cols=[
    {h:'#',         w:10, mono:false, center:true, nowrap:true},
    {h:'Course',    w:40, mono:false, center:false},
    {h:'Type',      w:20, mono:false, center:false},
    {h:'Départ',    w:20, mono:true,  center:true},
    {h:'Starter',   w:30, mono:false, center:false},
    {h:'DNS',       w:24, mono:false, center:true},
    {h:'DNF',       w:24, mono:false, center:true},
    {h:'Partants',  w:15, mono:false, center:true},
    {h:'Incidents', w:50, mono:false, center:false},
  ];
  cols.push({h:'Remarques', w:TW-cols.reduce((t,c)=>t+c.w,0), mono:false, center:false});

  const HEADER_H=8, ROW_H=10, LINE_H=3.2, MAX_LINES=50;
  let y=headEnd+6, tableTop=y;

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
  // Séparateurs verticaux de la page courante
  function drawColumnLines(){
    doc.setDrawColor(200);doc.setLineWidth(0.1);
    let sx=ML;
    cols.slice(0,-1).forEach(col=>{sx+=col.w;doc.line(sx,tableTop,sx,y)});
  }

  y=drawTableHeader(y);

  const vals=(r)=>[r.num, r.course, r.type, r.depart, r.starter, r.dns, r.dnf, r.nb, r.inc, r.rem];
  const setCellFont=(col,ci)=>{doc.setFont(col.mono?'courier':'helvetica','normal');doc.setFontSize(ci===0?9:7.5);doc.setTextColor(0)};

  rows.forEach((r,i)=>{
    // Découper d'abord toutes les cellules : la hauteur de ligne suit la plus longue
    const cells=vals(r).map((v,ci)=>{
      setCellFont(cols[ci],ci);
      return cols[ci].nowrap?[String(v)]:doc.splitTextToSize(String(v),cols[ci].w-2).slice(0,MAX_LINES);
    });
    const h=Math.max(ROW_H,5.5+(Math.max(...cells.map(c=>c.length))-1)*LINE_H+3);
    if(y+h>ph-12){
      drawColumnLines();
      doc.addPage();y=tableTop=12;
      y=drawTableHeader(y);
    }
    if(i%2===1){doc.setFillColor(248,248,248);doc.rect(ML,y,TW,h,'F')}

    let x=ML;
    cols.forEach((col,ci)=>{
      setCellFont(col,ci);
      const tx=col.center?x+col.w/2:x+1.5;
      cells[ci].forEach((line,k)=>doc.text(line,tx,y+6+k*LINE_H,{align:col.center?'center':'left'}));
      x+=col.w;
    });

    doc.setDrawColor(180);doc.setLineWidth(0.1);
    doc.line(ML,y+h,pw-MR,y+h);
    y+=h;
  });

  drawColumnLines();

  // footer
  doc.setFontSize(7);doc.setFont('helvetica','italic');doc.setTextColor(120);
  doc.text(`${rows.filter(r=>r._hasDep).length}/${rows.length} départs enregistrés · StarterPro`,pw/2,ph-4,{align:'center'});

  doc.save(`StarterPro_${comp.nom.replace(/[^a-zA-Z0-9]/g,'_')}_${(comp.date||new Date().toISOString().slice(0,10))}.pdf`);
}

