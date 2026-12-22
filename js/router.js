/* ================================================================
   ROUTER — bouton retour avec visibility (ne décale pas le layout)
================================================================ */
async function navTo(view, params={}){
  document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
  const nav=document.getElementById('nav-'+view);
  if(nav) nav.classList.add('active');

  // Bouton retour : visibility plutôt que display pour éviter le saut de layout
  document.getElementById('backBtn').style.visibility='hidden';
  document.getElementById('pageTitle').textContent='';
  currentView=view;

  if(view==='home')          await renderHome();
  else if(view==='recap')    await renderRecap();
  else if(view==='settings') await renderSettings();
  else if(view==='comp-detail')   await renderCompDetail(params.id);
  else if(view==='new-comp')      await renderNewComp();
  else if(view==='new-course')    await renderNewCourse(params.compId);
  else if(view==='course-view')   await renderCourseView(params.id);
  else if(view==='profile-setup') await renderProfileSetup();
}

function showBack(){ document.getElementById('backBtn').style.visibility='visible'; }

function goBack(){
  if(navStack.length>0){
    const p=navStack.pop();
    // don't push again when going back
    _navGo(p.view, p.params||{});
  } else {
    navTo('home');
  }
}

// internal nav that doesn't push to stack
async function _navGo(view, params={}){
  document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
  const nav=document.getElementById('nav-'+view);
  if(nav) nav.classList.add('active');
  document.getElementById('backBtn').style.visibility='hidden';
  document.getElementById('pageTitle').textContent='';
  currentView=view;

  if(view==='home')          await renderHome();
  else if(view==='recap')    await renderRecap();
  else if(view==='settings') await renderSettings();
  else if(view==='comp-detail')   await renderCompDetail(params.id);
  else if(view==='new-comp')      await renderNewComp();
  else if(view==='new-course')    await renderNewCourse(params.compId);
  else if(view==='course-view')   await renderCourseView(params.id);
  else if(view==='profile-setup') await renderProfileSetup();
}

function pushNav(view, params={}){
  navStack.push({view:currentView, params:{id:currentCompId}});
  showBack();
  _navGo(view, params);
}

