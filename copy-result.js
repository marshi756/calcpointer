/* CalcPointer: adds a "Copy result" button next to the Print / Save as PDF button in the result card. */
(function(){
  function resultText(){
    var label=(document.getElementById('bigl')||{}).textContent||'';
    var big=(document.getElementById('big')||{}).textContent||'';
    var lines=[];
    if(label||big) lines.push((label?label.trim()+': ':'')+big.trim());
    document.querySelectorAll('#res .r').forEach(function(r){
      var k=(r.querySelector('span')||{}).textContent||'', v=(r.querySelector('b')||{}).textContent||'';
      if(k) lines.push(k.trim()+': '+v.trim());
    });
    var title=(document.querySelector('h1')||{}).textContent||'CalcPointer';
    return title.trim()+'\n'+lines.join('\n')+'\n\ncalcpointer.com';
  }
  function copy(text){
    if(navigator.clipboard && window.isSecureContext){ return navigator.clipboard.writeText(text); }
    return new Promise(function(res,rej){
      var ta=document.createElement('textarea'); ta.value=text; ta.setAttribute('readonly',''); ta.style.position='fixed'; ta.style.opacity='0';
      document.body.appendChild(ta); ta.select();
      try{ document.execCommand('copy')?res():rej(); }catch(e){ rej(e); } finally{ document.body.removeChild(ta); }
    });
  }
  function build(){
    var print=document.querySelector('.btn-print');
    if(!print || document.getElementById('cp-copy')) return;
    var b=document.createElement('button'); b.type='button'; b.id='cp-copy'; b.className='btn-print';
    b.textContent='📋 Copy result';
    b.addEventListener('click',function(){
      copy(resultText()).then(function(){ b.textContent='✓ Copied'; setTimeout(function(){ b.textContent='📋 Copy result'; },1800); },
                              function(){ b.textContent='Copy not available'; setTimeout(function(){ b.textContent='📋 Copy result'; },1800); });
    });
    print.insertAdjacentElement('afterend',b);
    b.style.marginLeft='8px';
  }
  if(document.readyState==='loading') if(document.body) document.addEventListener('DOMContentLoaded',function(){setTimeout(build,0);}); else setTimeout(build,0);
  new MutationObserver(build).observe(document.body,{childList:true,subtree:true});
})();
