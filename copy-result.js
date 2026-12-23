/* CalcPointer: localized "Copy result" button + side-by-side action bar inside Live Summary card. */
(function(){
  function getLang(){ return (document.documentElement.lang||'en').slice(0,2); }
  function labels(){
    var l=getLang();
    if(l==='ar') return { copy:'📋 نسخ النتيجة', ok:'✓ تم النسخ', fail:'النسخ غير متاح' };
    if(l==='hi') return { copy:'📋 परिणाम कॉपी करें', ok:'✓ कॉपी किया गया', fail:'कॉपी उपलब्ध नहीं' };
    return { copy:'📋 Copy result', ok:'✓ Copied', fail:'Copy not available' };
  }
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
    if(!document.body) return;
    var print=document.querySelector('.btn-print');
    if(!print || document.getElementById('cp-copy')) return;
    var L=labels();
    var bar=document.createElement('div'); bar.className='cp-result-actions';
    var b=document.createElement('button'); b.type='button'; b.id='cp-copy'; b.className='copy-result-btn';
    b.textContent=L.copy;
    b.addEventListener('click',function(){
      copy(resultText()).then(function(){ b.textContent=L.ok; setTimeout(function(){ b.textContent=L.copy; },1800); },
                              function(){ b.textContent=L.fail; setTimeout(function(){ b.textContent=L.copy; },1800); });
    });
    var parent=print.parentNode;
    parent.insertBefore(bar,print);
    bar.appendChild(print);
    bar.appendChild(b);
  }
  if(document.readyState==='loading'){
    document.addEventListener('DOMContentLoaded',function(){
      build();
      if(document.body) new MutationObserver(build).observe(document.body,{childList:true,subtree:true});
    });
  } else {
    build();
    if(document.body) new MutationObserver(build).observe(document.body,{childList:true,subtree:true});
  }
})();
