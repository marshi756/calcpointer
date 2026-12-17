/* CalcPointer: phone menu. Opens and closes the navigation (☰ / ✕). */
(function(){
  function init(){
    var btn=document.getElementById('menu-toggle');
    var nav=document.getElementById('main-nav');
    if(!btn||!nav) return;
    function set(open){
      nav.classList.toggle('open',open);
      btn.setAttribute('aria-expanded',open?'true':'false');
      btn.textContent=open?'✕':'☰';
      btn.setAttribute('aria-label',open?'Close menu':'Open menu');
    }
    btn.addEventListener('click',function(){ set(!nav.classList.contains('open')); });
    nav.addEventListener('click',function(e){ if(e.target.tagName==='A') set(false); });
    document.addEventListener('keydown',function(e){ if(e.key==='Escape') set(false); });
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init); else init();
})();
