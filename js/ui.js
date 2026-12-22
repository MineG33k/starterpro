/* ================================================================
   DIALOGUE DE CHOIX — résout avec la valeur choisie, ou null si annulé
================================================================ */
function chooseDialog(title,subtitle,options){
  return new Promise(resolve=>{
    const back=document.createElement('div');
    back.className='dlg-back';
    back.innerHTML=`<div class="dlg" role="dialog" aria-modal="true">
      <div class="dlg-title">${esc(title)}</div>
      <div class="dlg-sub">${esc(subtitle)}</div>
      ${options.map((o,i)=>`<button class="btn btn-secondary" data-i="${i}">${esc(o.label)}</button>`).join('')}
      <button class="btn btn-ghost" data-i="-1">Annuler</button>
    </div>`;
    back.addEventListener('click',e=>{
      const b=e.target.closest('button[data-i]');
      if(!b&&e.target!==back)return;
      back.remove();
      const i=b?+b.dataset.i:-1;
      resolve(i<0?null:options[i].value);
    });
    document.body.appendChild(back);
  });
}
