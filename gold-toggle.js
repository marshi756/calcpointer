/* CalcPointer: Gold / Silver switch placed inside the calculator card, in place of the Metal dropdown. */
(function(){
  function build(){
    var sel=document.getElementById('f_m'); if(!sel || document.getElementById('cp-metal')) return;
    var row=sel.closest('.f'); if(!row) return;
    row.style.display='none';
    var box=document.createElement('div'); box.id='cp-metal'; box.className='metal-switch'; box.setAttribute('role','tablist');
    var _lg=(document.documentElement.lang||'en').slice(0,2); var _g=_lg==='ar'?'ذهب':_lg==='hi'?'सोना':'Gold'; var _s=_lg==='ar'?'فضة':_lg==='hi'?'चाँदी':'Silver';
    box.innerHTML='<button type="button" role="tab" data-v="gold"><span class="dot gold"></span>'+_g+'</button>'+'<button type="button" role="tab" data-v="silver"><span class="dot silver"></span>'+_s+'</button>';
    row.parentNode.insertBefore(box,row);
    function paint(){
      box.querySelectorAll('button').forEach(function(b){
        var on=b.dataset.v===sel.value; b.classList.toggle('on',on); b.setAttribute('aria-selected',on?'true':'false');
      });
    }
    box.querySelectorAll('button').forEach(function(b){
      b.addEventListener('click',function(){
        if(sel.value===b.dataset.v) return;
        sel.value=b.dataset.v; sel.dispatchEvent(new Event('change',{bubbles:true})); paint();
      });
    });
    sel.addEventListener('change',paint);
    paint();
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',function(){setTimeout(build,0);}); else setTimeout(build,0);
  var _f=document.getElementById('form'); if(_f && !document.getElementById('cp-metal')){ var _mo=new MutationObserver(function(){ build(); if(document.getElementById('cp-metal')) _mo.disconnect(); }); _mo.observe(_f,{childList:true}); }
})();
