/* ================================================================
   VISIONNEUSE PDF — zoom, déplacement, rognage, annotations
   Stylet = dessine ; doigt / souris = déplace et zoome (sauf option « Doigt »).
   Les traits et le cadrage sont stockés en coordonnées 0..1 de la page,
   ils restent donc alignés quel que soit le zoom. Le fichier PDF n'est
   jamais modifié.
================================================================ */
const PV={
  doc:null, docId:null, page:null, pageNo:1, notes:null,
  zoom:1, tx:0, ty:0, scale:1,
  annot:false, tool:'pen', penColor:'#C0241A', hlColor:'#FFF176', finger:false,
  cropping:false, cropSel:null,
  history:[], stroke:null, erased:null, drawId:null, penDown:false,
  pointers:new Map(), pinch:null,
  seq:0, renderTask:null, renderTimer:null
};
const PEN_W=0.0028, HL_W=0.02, FULL={x:0,y:0,w:1,h:1};
const $pv=id=>document.getElementById(id);

/* ---- Chargement de PDF.js (à la demande) ---- */
let pdfjsPromise=null;
function loadPdfjs(){
  if(!pdfjsPromise){
    const url=p=>new URL(p,document.baseURI).href;
    pdfjsPromise=import(url('vendor/pdfjs/pdf.min.js')).then(lib=>{
      lib.GlobalWorkerOptions.workerSrc=url('vendor/pdfjs/pdf.worker.min.js');
      return lib;
    }).catch(e=>{pdfjsPromise=null;throw e});
  }
  return pdfjsPromise;
}
async function openPdfDocument(buffer){
  const lib=await loadPdfjs();
  return lib.getDocument({
    data:new Uint8Array(buffer.slice(0)),   // copie : PDF.js « consomme » le tampon
    standardFontDataUrl:new URL('vendor/pdfjs/standard_fonts/',document.baseURI).href,
    isEvalSupported:false
  }).promise;
}

/* ---- Ouverture / pages ---- */
async function viewerOpen(id,buffer){
  viewerClose();
  const seq=PV.seq;
  const doc=await openPdfDocument(buffer);
  const notes=(await dbGet('pdfNotes',id))||{id,pages:{}};
  if(seq!==PV.seq){doc.destroy();return}
  PV.doc=doc; PV.docId=id; PV.notes=notes;
  await goToPage(1);
}

function viewerClose(){
  PV.seq++;
  clearTimeout(PV.renderTimer);
  PV.renderTask?.cancel();
  PV.doc?.destroy();
  Object.assign(PV,{doc:null,docId:null,page:null,notes:null,history:[],stroke:null,erased:null,drawId:null,penDown:false,pinch:null});
  PV.pointers.clear();
  endCrop();
  $pv('pdfStage').style.width=$pv('pdfStage').style.height='0px';
  $pv('pdfPageLbl').textContent='–';
}

async function goToPage(n){
  if(!PV.doc||n<1||n>PV.doc.numPages)return;
  const seq=++PV.seq;
  const page=await PV.doc.getPage(n);
  if(seq!==PV.seq)return;
  endCrop();
  PV.page=page; PV.pageNo=n;
  PV.zoom=1; PV.tx=PV.ty=0;
  clearCanvases();
  $pv('pdfPageLbl').textContent=`${n} / ${PV.doc.numPages}`;
  $pv('pdfPager').classList.toggle('single',PV.doc.numPages<2);
  layout(); scheduleRender(0);
}

const pageData=()=>PV.notes.pages[PV.pageNo]||(PV.notes.pages[PV.pageNo]={strokes:[],crop:null});
const region=()=>(!PV.cropping&&PV.notes?.pages[PV.pageNo]?.crop)||FULL;
const pageSize=()=>PV.page.getViewport({scale:1});
const saveNotes=()=>dbPut('pdfNotes',PV.notes).catch(e=>{console.error(e);alert('Annotation non enregistrée.')});

/* ---- Mise en page : largeur ajustée × zoom ---- */
function layout(){
  const view=$pv('pdfView'), VW=view.clientWidth, VH=view.clientHeight;
  if(!PV.page||!VW||!VH)return;
  const r=region(), p=pageSize(), cw=r.w*p.width, ch=r.h*p.height;
  PV.scale=(PV.cropping?Math.min(VW/cw,VH/ch):VW/cw)*PV.zoom;
  const W=cw*PV.scale, H=ch*PV.scale;
  PV.tx=W<=VW?(VW-W)/2:Math.min(0,Math.max(VW-W,PV.tx));
  PV.ty=H<=VH?0:Math.min(0,Math.max(VH-H,PV.ty));
  const st=$pv('pdfStage').style;
  st.width=W+'px'; st.height=H+'px';
  st.transform=`translate(${PV.tx}px,${PV.ty}px)`;
}

function zoomAt(factor,cx,cy){
  if(!PV.page)return;
  const before=PV.scale;
  PV.zoom=Math.min(8,Math.max(0.3,PV.zoom*factor));
  const u=(cx-PV.tx), v=(cy-PV.ty);
  layout();                                  // calcule la nouvelle échelle
  const ratio=PV.scale/before;
  PV.tx=cx-u*ratio; PV.ty=cy-v*ratio;
  layout(); scheduleRender();
}
function zoomButton(f){const v=$pv('pdfView');zoomAt(f,v.clientWidth/2,v.clientHeight/2)}
function zoomFit(){PV.zoom=1;PV.tx=PV.ty=0;layout();scheduleRender()}

/* ---- Rendu ---- */
function clearCanvases(){$pv('pdfCanvas').width=$pv('pdfInk').width=1}
function scheduleRender(delay=180){clearTimeout(PV.renderTimer);PV.renderTimer=setTimeout(renderPage,delay)}

async function renderPage(){
  if(!PV.page||!$pv('pdfView').clientWidth)return;
  PV.renderTask?.cancel();
  const page=PV.page, r=region(), p=pageSize(), cw=r.w*p.width, ch=r.h*p.height;
  let s=PV.scale*Math.min(window.devicePixelRatio||1,2);
  s=Math.min(s,Math.sqrt(8e6/(cw*ch)));      // limite mémoire des canvas sur tablette
  const off=document.createElement('canvas');
  off.width=Math.max(1,Math.round(cw*s)); off.height=Math.max(1,Math.round(ch*s));
  const task=page.render({canvasContext:off.getContext('2d'),
    viewport:page.getViewport({scale:s,offsetX:-r.x*p.width*s,offsetY:-r.y*p.height*s})});
  PV.renderTask=task;
  try{await task.promise}catch(e){if(e?.name!=='RenderingCancelledException')console.error(e);return}
  if(page!==PV.page)return;
  const c=$pv('pdfCanvas'), ink=$pv('pdfInk');
  c.width=ink.width=off.width; c.height=ink.height=off.height;
  c.getContext('2d').drawImage(off,0,0);
  drawInk();
}

function drawStroke(ctx,st,r,W,H){
  const X=p=>(p[0]-r.x)/r.w*W, Y=p=>(p[1]-r.y)/r.h*H;
  ctx.strokeStyle=ctx.fillStyle=st.color;
  ctx.lineWidth=st.w*W/r.w;
  ctx.lineCap=ctx.lineJoin='round';
  ctx.beginPath();
  if(st.pts.length===1){ctx.arc(X(st.pts[0]),Y(st.pts[0]),ctx.lineWidth/2,0,Math.PI*2);ctx.fill();return}
  st.pts.forEach((p,i)=>i?ctx.lineTo(X(p),Y(p)):ctx.moveTo(X(p),Y(p)));
  ctx.stroke();
}
function drawInk(){
  const ink=$pv('pdfInk');
  if(!PV.page||ink.width<2)return;
  const ctx=ink.getContext('2d'), r=region();
  ctx.clearRect(0,0,ink.width,ink.height);
  const all=[...(PV.notes.pages[PV.pageNo]?.strokes||[]),...(PV.stroke?[PV.stroke]:[])];
  // surlignages d'abord, l'écriture reste lisible par-dessus
  [...all.filter(s=>s.hl),...all.filter(s=>!s.hl)].forEach(s=>drawStroke(ctx,s,r,ink.width,ink.height));
}

/* ---- Outils ---- */
function setTool(tool,color){
  PV.tool=tool;
  if(color) PV[tool==='hl'?'hlColor':'penColor']=color;
  updateToolbar();
}
function toggleFinger(){PV.finger=!PV.finger;updateToolbar()}
// Fermé : les annotations restent affichées, mais stylet et doigt ne font que déplacer
function toggleAnnot(){PV.annot=!PV.annot;updateToolbar()}
function updateToolbar(){
  document.querySelectorAll('#pdfPane [data-tool]').forEach(b=>{
    const color=b.dataset.color;
    b.classList.toggle('on',b.dataset.tool===PV.tool&&(!color||color===(PV.tool==='hl'?PV.hlColor:PV.penColor)));
  });
  $pv('pdfFinger').classList.toggle('on',PV.finger);
  $pv('pdfPane').classList.toggle('annot',PV.annot);
  $pv('pdfAnnot').classList.toggle('on',PV.annot);
  $pv('pdfAnnot').setAttribute('aria-pressed',PV.annot);
}

function undoInk(){
  const h=PV.history.pop();
  if(!h)return;
  const data=PV.notes.pages[h.page];
  if(h.added) data.strokes=data.strokes.filter(s=>s!==h.added);
  else data.strokes.push(...h.removed);
  if(h.page!==PV.pageNo) goToPage(h.page); else drawInk();
  saveNotes();
}

/* ---- Rognage ---- */
function startCrop(){
  if(!PV.page)return;
  PV.cropping=true; PV.cropSel=null; PV.zoom=1; PV.tx=PV.ty=0;
  $pv('pdfPane').classList.add('cropping');
  drawCropBox(); clearCanvases(); layout(); scheduleRender(0);
}
function endCrop(){
  PV.cropping=false; PV.cropSel=null;
  $pv('pdfPane').classList.remove('cropping');
  drawCropBox();
}
function closeCrop(){endCrop();PV.zoom=1;PV.tx=PV.ty=0;clearCanvases();layout();scheduleRender(0)}
function applyCrop(){
  const s=PV.cropSel;
  if(!s||s.w<0.03||s.h<0.02){alert('Tracez d’abord un rectangle sur la zone à conserver.');return}
  pageData().crop=s; saveNotes(); closeCrop();
}
function resetCrop(){pageData().crop=null;saveNotes();closeCrop()}
function drawCropBox(){
  const box=$pv('pdfCropBox'), s=PV.cropSel;
  box.style.display=s?'block':'none';
  if(s) Object.assign(box.style,{left:s.x*100+'%',top:s.y*100+'%',width:s.w*100+'%',height:s.h*100+'%'});
}

/* ---- Gestes ---- */
function pagePoint(e){
  const b=$pv('pdfStage').getBoundingClientRect(), r=region();
  const clamp=v=>Math.min(1,Math.max(0,v));
  return [+clamp(r.x+(e.clientX-b.left)/b.width*r.w).toFixed(4), +clamp(r.y+(e.clientY-b.top)/b.height*r.h).toFixed(4)];
}
function viewPoint(e){const b=$pv('pdfView').getBoundingClientRect();return {x:e.clientX-b.left,y:e.clientY-b.top}}

function eraseAt(pt){
  const data=PV.notes.pages[PV.pageNo];
  if(!data)return;
  const p=pageSize(), px=pt[0]*p.width, py=pt[1]*p.height, radius=14/PV.scale;
  const hit=s=>s.pts.some((a,i)=>{
    const b=s.pts[i+1]||a;
    const ax=a[0]*p.width, ay=a[1]*p.height, dx=b[0]*p.width-ax, dy=b[1]*p.height-ay;
    const t=Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/(dx*dx+dy*dy||1)));
    return Math.hypot(px-ax-t*dx,py-ay-t*dy)<=radius+s.w*p.width/2;
  });
  const gone=data.strokes.filter(hit);
  if(!gone.length)return;
  data.strokes=data.strokes.filter(s=>!gone.includes(s));
  PV.erased.push(...gone);
  drawInk();
}

// La gomme balaie tout le trajet : un geste rapide ne saute pas par-dessus un trait
function eraseTo(pt){
  const [x0,y0]=PV.lastErase||pt, p=pageSize();
  const dist=Math.hypot((pt[0]-x0)*p.width,(pt[1]-y0)*p.height)*PV.scale;
  const n=Math.max(1,Math.ceil(dist/8));
  for(let i=1;i<=n;i++) eraseAt([x0+(pt[0]-x0)*i/n,y0+(pt[1]-y0)*i/n]);
  PV.lastErase=pt;
}

function startDraw(e){
  PV.drawId=e.pointerId;
  const pt=pagePoint(e);
  if(PV.tool==='eraser'){PV.erased=[];PV.lastErase=null;eraseTo(pt);return}
  const hl=PV.tool==='hl';
  PV.stroke={hl,color:hl?PV.hlColor:PV.penColor,w:hl?HL_W:PEN_W,pts:[pt]};
  drawInk();
}
function endDraw(keep){
  if(PV.stroke&&keep){
    pageData().strokes.push(PV.stroke);
    PV.history.push({page:PV.pageNo,added:PV.stroke});
    saveNotes();
  }
  if(PV.erased?.length){PV.history.push({page:PV.pageNo,removed:PV.erased});saveNotes()}
  PV.stroke=PV.erased=null; PV.drawId=null;
  drawInk();
}

function startPinch(){
  const [a,b]=[...PV.pointers.values()];
  PV.pinch={d:Math.hypot(a.x-b.x,a.y-b.y)||1,x:(a.x+b.x)/2,y:(a.y+b.y)/2};
}

function onDown(e){
  if(!PV.page||e.button>0)return;   // vue vide : laisser cliquer « Importer »
  e.preventDefault();
  try{$pv('pdfView').setPointerCapture(e.pointerId)}catch(_){}
  if(PV.cropping){
    PV.drawId=e.pointerId; PV.cropStart=pagePoint(e); PV.cropSel=null; drawCropBox();
    return;
  }
  if(e.pointerType==='pen'&&PV.annot){
    // Le stylet est prioritaire : la paume posée sur l'écran est ignorée
    PV.pointers.clear(); PV.pinch=null;
    startDraw(e); PV.penDown=true;
    return;
  }
  if(PV.penDown)return;
  if(PV.finger&&PV.annot){
    if(PV.drawId===null&&!PV.pointers.size){
      startDraw(e); PV.firstTouch={id:e.pointerId,...viewPoint(e)};
      return;
    }
    if(PV.drawId!==null){   // deuxième doigt : ce n'était pas un trait mais un zoom
      endDraw(false);
      PV.pointers.set(PV.firstTouch.id,{x:PV.firstTouch.x,y:PV.firstTouch.y});
    }
  }
  PV.pointers.set(e.pointerId,viewPoint(e));
  if(PV.pointers.size===2) startPinch();
}

function onMove(e){
  if(e.pointerId===PV.drawId){
    if(PV.cropping){
      const [x0,y0]=PV.cropStart, [x,y]=pagePoint(e);
      PV.cropSel={x:Math.min(x0,x),y:Math.min(y0,y),w:Math.abs(x-x0),h:Math.abs(y-y0)};
      drawCropBox(); return;
    }
    if(PV.firstTouch?.id===e.pointerId) Object.assign(PV.firstTouch,viewPoint(e));
    const events=e.getCoalescedEvents?.();
    for(const ev of events?.length?events:[e]){
      if(PV.erased) eraseTo(pagePoint(ev));
      else if(PV.stroke) PV.stroke.pts.push(pagePoint(ev));
    }
    if(PV.stroke) drawInk();
    return;
  }
  const prev=PV.pointers.get(e.pointerId);
  if(!prev)return;
  const now=viewPoint(e);
  PV.pointers.set(e.pointerId,now);
  if(PV.pointers.size===1){
    PV.tx+=now.x-prev.x; PV.ty+=now.y-prev.y; layout();
  } else if(PV.pointers.size===2&&PV.pinch){
    const old=PV.pinch; startPinch();
    PV.tx+=PV.pinch.x-old.x; PV.ty+=PV.pinch.y-old.y;
    zoomAt(PV.pinch.d/old.d,PV.pinch.x,PV.pinch.y);
  }
}

function onUp(e){
  if(e.pointerType==='pen') PV.penDown=false;
  if(e.pointerId===PV.drawId){
    if(PV.cropping) PV.drawId=null;
    else endDraw(e.type!=='pointercancel');
    PV.firstTouch=null;
    return;
  }
  PV.pointers.delete(e.pointerId);
  if(PV.pointers.size<2) PV.pinch=null;
}

function onWheel(e){
  if(!PV.page)return;
  e.preventDefault();
  if(e.ctrlKey){const p=viewPoint(e);zoomAt(Math.exp(-e.deltaY/300),p.x,p.y)}
  else {PV.tx-=e.deltaX;PV.ty-=e.deltaY;layout()}
}

(function initViewer(){
  const view=$pv('pdfView');
  view.addEventListener('pointerdown',onDown);
  view.addEventListener('pointermove',onMove);
  view.addEventListener('pointerup',onUp);
  view.addEventListener('pointercancel',onUp);
  view.addEventListener('wheel',onWheel,{passive:false});
  view.addEventListener('touchstart',e=>{if(PV.page)e.preventDefault()},{passive:false});
  view.addEventListener('contextmenu',e=>e.preventDefault());
  new ResizeObserver(()=>{if(view.clientWidth){layout();scheduleRender()}}).observe(view);
  updateToolbar();
})();
