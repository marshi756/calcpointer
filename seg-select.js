/* CalcPointer: zero-lag segmented pill tabs for short dropdowns (scoped strictly to #form with rAF guard). */
(function(){
  var busy=false, raf=0;
  function sigOf(sel){ return Array.prototype.map.call(sel.options,function(o){return o.value+'='+o.text;}).join('|'); }
  function build(){
    if(busy) return;
    busy=true;
    try{
      document.querySelectorAll('.calc select').forEach(function(sel){
        if(sel.id==='f_m') return;
        var n=sel.options.length; if(n<2||n>4) return;
        var labels=Array.prototype.map.call(sel.options,function(o){return o.text.trim();});
        if(labels.some(function(l){return l.length>16;})) return;
        var row=sel.closest('.f'); if(!row) return;
        var sig=sigOf(sel);
        var box=row.querySelector('.seg-switch');
        function paint(){ box.querySelectorAll('button').forEach(function(b){ var on=b.dataset.v===sel.value; b.classList.toggle('on',on); b.setAttribute('aria-selected',on?'true':'false'); }); }
        if(box && box.dataset.sig===sig){ paint(); return; }
        if(box) box.remove();
        sel.style.display='none';
        box=document.createElement('div'); box.className='seg-switch metal-switch'; box.dataset.sig=sig; box.setAttribute('role','tablist');
        Array.prototype.forEach.call(sel.options,function(o){
          var b=document.createElement('button'); b.type='button'; b.setAttribute('role','tab'); b.dataset.v=o.value; b.textContent=o.text.trim();
          b.addEventListener('click',function(){ sel.value=o.value; sel.dispatchEvent(new Event('change',{bubbles:true})); paint(); });
          box.appendChild(b);
        });
        var lab=row.querySelector('label'); if(lab) lab.insertAdjacentElement('afterend',box); else row.insertBefore(box,row.firstChild);
        sel.addEventListener('change',paint);
        paint();
      });
    } finally { busy=false; }
  }
  function schedule(){
    if(raf) return;
    raf=requestAnimationFrame(function(){ raf=0; build(); });
  }
  function start(){
    build();
    var form=document.getElementById('form');
    if(form){ new MutationObserver(schedule).observe(form,{childList:true}); }
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start); else start();
  window.addEventListener('load',schedule);
})();
