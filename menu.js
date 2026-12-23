/* CalcPointer: slide-out mobile drawer + smooth Light/Dark sync + instant homepage category tabs. */
(function(){
  function getLabels(){
    var l=(document.documentElement.lang||'en').slice(0,2);
    if(l==='ar') return { open:'فتح القائمة', close:'إغلاق القائمة', title:'التنقل السريع', light:'التبديل إلى الوضع الفاتح', dark:'التبديل إلى الوضع الداكن' };
    if(l==='hi') return { open:'मेनू खोलें', close:'मेनू बंद करें', title:'त्वरित नेविगेशन', light:'लाइट मोड चालू करें', dark:'डार्क मोड चालू करें' };
    return { open:'Open menu', close:'Close menu', title:'Menu', light:'Switch to light mode', dark:'Switch to dark mode' };
  }
  function isDarkNow(){
    var t=document.documentElement.getAttribute('data-theme');
    if(t==='dark') return true;
    if(t==='light') return false;
    return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  }
  function initThemeSync(L){
    var btn=document.getElementById('cp-theme');
    if(!btn) return;
    function sync(){
      var dark=isDarkNow();
      btn.setAttribute('aria-pressed',dark?'true':'false');
      var lbl=dark?L.light:L.dark;
      btn.setAttribute('aria-label',lbl);
      btn.setAttribute('title',lbl);
    }
    sync();
    btn.addEventListener('click',function(){
      document.documentElement.classList.add('theme-animating');
      setTimeout(sync,10);
      setTimeout(function(){ document.documentElement.classList.remove('theme-animating'); },300);
    },true);
    try{
      new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
    }catch(e){}
  }
  function initDrawer(L){
    var btn=document.getElementById('menu-toggle');
    var nav=document.getElementById('main-nav');
    if(!btn||!nav) return;
    var backdrop=document.querySelector('.nav-backdrop');
    if(!backdrop){
      backdrop=document.createElement('div');
      backdrop.className='nav-backdrop';
      backdrop.setAttribute('aria-hidden','true');
      document.body.appendChild(backdrop);
    }
    if(!nav.querySelector('.drawer-head')){
      var head=document.createElement('div');
      head.className='drawer-head';
      head.innerHTML='<strong>'+L.title+'</strong>';
      var cb=document.createElement('button');
      cb.type='button'; cb.className='drawer-close'; cb.setAttribute('aria-label',L.close); cb.textContent='✕';
      head.appendChild(cb);
      nav.insertBefore(head,nav.firstChild);
      cb.addEventListener('click',function(){ set(false); });
    }
    function set(open){
      nav.classList.toggle('open',open);
      backdrop.classList.toggle('open',open);
      document.body.classList.toggle('nav-open',open);
      btn.setAttribute('aria-expanded',open?'true':'false');
      btn.textContent=open?'✕':'☰';
      btn.setAttribute('aria-label',open?L.close:L.open);
    }
    btn.setAttribute('aria-label',L.open);
    btn.addEventListener('click',function(){ set(!nav.classList.contains('open')); });
    backdrop.addEventListener('click',function(){ set(false); });
    nav.addEventListener('click',function(e){ if(e.target.tagName==='A') set(false); });
    document.addEventListener('keydown',function(e){ if(e.key==='Escape') set(false); });
  }
  function initCatTabs(){
    var bar=document.getElementById('cp-cat-tabs');
    if(!bar) return;
    var tabs=[].slice.call(bar.querySelectorAll('.cp-tab'));
    var secs=[].slice.call(document.querySelectorAll('.cat-sec'));
    var active='popular';
    function apply(tab){
      if(tab) active=tab;
      window.CP_ACTIVE_TAB=active;
      tabs.forEach(function(b){
        var on=b.getAttribute('data-tab')===active;
        b.classList.toggle('on',on);
        b.setAttribute('aria-selected',on?'true':'false');
      });
      var q=document.getElementById('cp-search');
      if(q && q.value.trim()) return;
      secs.forEach(function(sec){
        if(active==='all'){ sec.hidden=false; return; }
        sec.hidden=(sec.id!==active);
      });
    }
    window.CP_APPLY_TAB=function(){ apply(active); };
    bar.addEventListener('click',function(e){
      var b=e.target.closest('.cp-tab');
      if(!b) return;
      var q=document.getElementById('cp-search');
      if(q && q.value){ q.value=''; q.dispatchEvent(new Event('input',{bubbles:true})); }
      apply(b.getAttribute('data-tab'));
    });
    // Wire hero quick-access pills to activate matching category tab cleanly
    document.querySelectorAll('.pills a[href^="#"]').forEach(function(a){
      a.addEventListener('click',function(){
        var id=(a.getAttribute('href')||'').slice(1);
        if(bar.querySelector('[data-tab="'+id+'"]')) apply(id);
      });
    });
    // Respect hash links like /#gulf
    var h=(location.hash||'').slice(1);
    if(h && bar.querySelector('[data-tab="'+h+'"]')) apply(h); else apply('popular');
  }
  function initOmniMore(){
    document.querySelectorAll('.omni-more').forEach(function(btn){
      btn.addEventListener('click',function(){
        var card=btn.closest('.omni-cat'); if(!card) return;
        var expanded=btn.getAttribute('aria-expanded')==='true';
        var next=!expanded;
        card.querySelectorAll('.omni-extra').forEach(function(li){ li.hidden=!next; });
        btn.setAttribute('aria-expanded',next?'true':'false');
        btn.textContent=next?(btn.getAttribute('data-less')||'Show less'):(btn.getAttribute('data-more')||'Show all');
      });
    });
  }
  function init(){
    var L=getLabels();
    initDrawer(L);
    initThemeSync(L);
    initOmniMore();
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init); else init();
})();
