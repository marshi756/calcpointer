/* CalcPointer: accessible, localized mobile menu toggle (☰ / ✕). */
(function(){
  function getLabels(){
    var l=(document.documentElement.lang||'en').slice(0,2);
    if(l==='ar') return { open:'فتح القائمة', close:'إغلاق القائمة' };
    if(l==='hi') return { open:'मेनू खोलें', close:'मेनू बंद करें' };
    return { open:'Open menu', close:'Close menu' };
  }
  function init(){
    var btn=document.getElementById('menu-toggle');
    var nav=document.getElementById('main-nav');
    if(!btn||!nav) return;
    var L=getLabels();
    function set(open){
      nav.classList.toggle('open',open);
      btn.setAttribute('aria-expanded',open?'true':'false');
      btn.textContent=open?'✕':'☰';
      btn.setAttribute('aria-label',open?L.close:L.open);
    }
    btn.setAttribute('aria-label',L.open);
    btn.addEventListener('click',function(){ set(!nav.classList.contains('open')); });
    nav.addEventListener('click',function(e){ if(e.target.tagName==='A') set(false); });
    document.addEventListener('keydown',function(e){ if(e.key==='Escape') set(false); });
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init); else init();
})();
