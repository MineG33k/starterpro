/* ================================================================
   PANNEAU PDF — moitié d'écran en paysage, PDF rattachés à la compétition
   Le panneau est hors de #content : l'ouvrir ne recharge pas l'écran
   en cours (une heure de départ non enregistrée est conservée).
================================================================ */
const PdfPanel={
  ctx:null,          // compétition affichée par l'écran courant
  open:localStorage.getItem('sp_pdfOpen')==='1',
  left:localStorage.getItem('sp_pdfLeft')==='1',
  shown:null,        // compétition dont les PDF sont chargés
  last:{},           // dernier PDF consulté par compétition
  seq:0
};

function applyPdfClasses(){
  const c=document.body.classList;
  c.toggle('has-pdf-ctx',!!PdfPanel.ctx);
  c.toggle('pdf-open',PdfPanel.open);
  c.toggle('pdf-left',PdfPanel.left);
}

function setPdfContext(compId){
  PdfPanel.ctx=compId||null;
  applyPdfClasses();
  refreshPdfPanel();
}

function togglePdfPane(){
  PdfPanel.open=!PdfPanel.open;
  localStorage.setItem('sp_pdfOpen',PdfPanel.open?'1':'0');
  applyPdfClasses();
  refreshPdfPanel();
}

function swapPdfSide(){
  PdfPanel.left=!PdfPanel.left;
  localStorage.setItem('sp_pdfLeft',PdfPanel.left?'1':'0');
  applyPdfClasses();
}

function resetPdfPanel(){PdfPanel.shown=null;viewerClose()}

/* ---- Barre centrale : glisser pour répartir la largeur ---- */
(function initSplitter(){
  const bar=document.getElementById('splitter');
  const apply=f=>document.body.style.setProperty('--split',(f*100).toFixed(2)+'%');
  const saved=parseFloat(localStorage.getItem('sp_pdfSplit'));
  let ratio=saved>0&&saved<1?saved:0.5, dragging=false;
  apply(ratio);
  bar.addEventListener('pointerdown',e=>{
    e.preventDefault(); dragging=true;
    try{bar.setPointerCapture(e.pointerId)}catch(_){}
    bar.classList.add('drag');
  });
  bar.addEventListener('pointermove',e=>{
    if(!dragging)return;
    const W=document.body.clientWidth;
    const x=PdfPanel.left?W-e.clientX:e.clientX;   // largeur côté application
    ratio=Math.min(0.72,Math.max(0.28,x/W));
    apply(ratio);
  });
  const end=()=>{
    if(!dragging)return;
    dragging=false; bar.classList.remove('drag');
    localStorage.setItem('sp_pdfSplit',ratio.toFixed(4));
  };
  bar.addEventListener('pointerup',end);
  bar.addEventListener('pointercancel',end);
  bar.addEventListener('dblclick',()=>{ratio=0.5;apply(ratio);localStorage.removeItem('sp_pdfSplit')});
})();

async function refreshPdfPanel(force){
  const {ctx,open}=PdfPanel;
  if(!ctx||!open)return;
  if(!force&&PdfPanel.shown===ctx)return;
  PdfPanel.shown=ctx;
  const seq=++PdfPanel.seq;
  const list=(await dbAll('pdfs')).filter(p=>p.compId===ctx).sort((a,b)=>a.createdAt-b.createdAt);
  if(seq!==PdfPanel.seq)return;

  const current=list.find(p=>p.id===PdfPanel.last[ctx])||list[0];
  const sel=document.getElementById('pdfSelect');
  sel.innerHTML=list.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')||'<option value="">Aucun PDF</option>';
  sel.disabled=!list.length;
  document.getElementById('pdfDelete').disabled=!list.length;
  document.getElementById('pdfPane').classList.toggle('empty',!list.length);
  if(!current){viewerClose();return}
  sel.value=current.id;
  await showPdf(current.id);
}

async function showPdf(id){
  if(!id)return;
  PdfPanel.last[PdfPanel.shown]=id;
  const file=await dbGet('pdfFiles',id);
  if(!file){viewerClose();return}
  try{await viewerOpen(id,file.data)}
  catch(e){console.error(e);alert('Impossible d’afficher ce PDF.')}
}

async function importPdf(input){
  const file=input.files&&input.files[0];
  input.value='';
  const compId=PdfPanel.shown;
  if(!file||!compId)return;
  try{
    const data=await file.arrayBuffer();
    // Vérifier que le fichier s'ouvre avant de l'enregistrer
    const doc=await openPdfDocument(data);
    await doc.destroy();
    const id=uid();
    await dbPut('pdfFiles',{id,data});
    await dbPut('pdfs',{id,compId,name:file.name.replace(/\.pdf$/i,''),createdAt:Date.now()});
    navigator.storage?.persist?.();   // demande au navigateur de ne pas purger les données
    PdfPanel.last[compId]=id;
    await refreshPdfPanel(true);
  }catch(e){
    console.error(e);
    alert(e?.name==='PasswordException'?'Ce PDF est protégé par un mot de passe.'
      :e?.name==='QuotaExceededError'?'Plus assez d’espace sur l’appareil.'
      :'Ce fichier n’a pas pu être importé (PDF illisible ?).');
  }
}

async function removePdfRecords(id){
  await dbDel('pdfs',id);
  await dbDel('pdfFiles',id);
  await dbDel('pdfNotes',id);
}

async function deleteCurrentPdf(){
  const sel=document.getElementById('pdfSelect'), id=sel.value;
  if(!id)return;
  if(!confirm(`Supprimer le PDF « ${sel.options[sel.selectedIndex].text} » et ses annotations ?`))return;
  viewerClose();
  await removePdfRecords(id);
  await refreshPdfPanel(true);
}

async function deletePdfsOfComp(compId){
  for(const p of (await dbAll('pdfs')).filter(p=>p.compId===compId)) await removePdfRecords(p.id);
  resetPdfPanel();
}
