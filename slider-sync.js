/* CalcPointer: zero-lag glowing active-track range sliders + currency/unit affix badges (scoped strictly to #form). */
(function(){
  var busy=false, raf=0;
  function niceStep(max){ if(max>=1000) return Math.pow(10,Math.floor(Math.log10(max))-2); if(max>=100) return 1; if(max>=10) return 0.1; return 0.01; }
  function niceMax(v){
    if(v===0) return 100;
    var a=Math.abs(v), p=Math.pow(10,Math.floor(Math.log10(a)));
    return Math.ceil((a*3)/p)*p;
  }
  function paintTrack(r){
    var min=parseFloat(r.min); if(isNaN(min)) min=0;
    var max=parseFloat(r.max); if(isNaN(max)||max<=min) max=min+100;
    var val=parseFloat(r.value); if(isNaN(val)) val=min;
    var pct=Math.max(0,Math.min(100,((val-min)/(max-min))*100));
    r.style.setProperty('--pct',pct.toFixed(1)+'%');
  }
  function parseAffix(labelText){
    if(!labelText) return null;
    var m=labelText.match(/\(([^()]{1,14})\)/);
    if(!m) return null;
    var raw=m[1].trim();
    if(/^%/.test(raw)) return { text:'%', side:'suffix' };
    if(/^(?:cm|mm|m|km|in|ft|kg|g|lb|oz|hrs?|yrs?|mo|days?|sqft|sqm|m²|L|gal)$/i.test(raw)) return { text:raw, side:'suffix' };
    if(/^(?:[$€£¥₹৳₨]|SAR|AED|QAR|KWD|OMR|BHD|USD|GBP|EUR|CAD|AUD|INR|PKR|BDT|NPR|LKR|ر\.س|د\.إ|د\.ك|ر\.ق|ر\.ع|د\.ب|₹)$/i.test(raw)) return { text:raw, side:'prefix' };
    return null;
  }
  function syncAffix(input,wrap){
    var lblEl=wrap.querySelector('label');
    if(!lblEl) return;
    var info=parseAffix(lblEl.textContent||'');
    var box=input.parentElement && input.parentElement.classList && input.parentElement.classList.contains('cp-input-box') ? input.parentElement : null;
    if(!info){
      if(box){ var p=box.parentNode; p.insertBefore(input,box); box.remove(); }
      return;
    }
    if(!box){
      box=document.createElement('div'); box.className='cp-input-box';
      input.parentNode.insertBefore(box,input);
      box.appendChild(input);
    }
    var badge=box.querySelector('.cp-affix');
    if(!badge){ badge=document.createElement('span'); badge.setAttribute('aria-hidden','true'); box.appendChild(badge); }
    var cls='cp-affix'+(info.side==='suffix'?' suffix':'');
    if(badge.className!==cls) badge.className=cls;
    if(badge.textContent!==info.text) badge.textContent=info.text;
    if(info.side==='prefix' && box.firstChild!==badge) box.insertBefore(badge,input);
    if(info.side==='suffix' && box.lastChild!==badge) box.appendChild(badge);
  }
  function enhance(input){
    if(input.type!=='number') return;
    var wrap=input.closest('.f'); if(!wrap) return;
    syncAffix(input,wrap);
    if(input.dataset.slider) return;
    var lblEl=wrap.querySelector('label');
    var lbl=(lblEl||{}).textContent||'';
    if(/optional|type it|اختياري|वैकल्पिक/i.test(lbl)) return;
    input.dataset.slider='1';
    var v=parseFloat(input.value); if(isNaN(v)) v=0;
    var min=input.hasAttribute('min')?parseFloat(input.min):(v<0?v*3:0);
    var max=input.hasAttribute('max')?parseFloat(input.max):niceMax(v);
    if(max<=min) max=min+100;
    var row=document.createElement('div'); row.className='slider-row';
    var r=document.createElement('input'); r.type='range'; r.className='cp-range';
    r.min=min; r.max=max; r.step=niceStep(max-min); r.value=Math.min(Math.max(v,min),max);
    r.setAttribute('aria-label',lbl||'Slider');
    row.appendChild(r);
    var lab=document.createElement('div'); lab.className='slider-scale';
    var lo=document.createElement('span'); lo.textContent=min;
    var hi=document.createElement('span'); hi.textContent=max;
    lab.appendChild(lo); lab.appendChild(hi); row.appendChild(lab);
    wrap.appendChild(row);
    paintTrack(r);
    r.addEventListener('input',function(){
      if(hi.textContent!==String(r.max)) hi.textContent=r.max;
      paintTrack(r);
      input.value=r.value;
      input.dispatchEvent(new Event('input',{bubbles:true}));
    });
    input.addEventListener('input',function(){
      var nv=parseFloat(input.value);
      if(isNaN(nv)) return;
      if(nv>parseFloat(r.max)){ r.max=Math.ceil(nv*1.5); hi.textContent=r.max; }
      if(nv<parseFloat(r.min)){ r.min=Math.floor(nv*1.5); lo.textContent=r.min; }
      r.value=nv;
      paintTrack(r);
    });
    if(lblEl){
      try{
        new MutationObserver(function(){ if(busy) return; busy=true; syncAffix(input,wrap); busy=false; }).observe(lblEl,{childList:true,characterData:true});
      }catch(e){}
    }
  }
  function scan(){
    if(busy) return;
    busy=true;
    try{ document.querySelectorAll('#form .f input[type="number"], .f input[type="number"]').forEach(enhance); }
    finally{ busy=false; }
  }
  function schedule(){
    if(raf) return;
    raf=requestAnimationFrame(function(){ raf=0; scan(); });
  }
  function start(){
    scan();
    var form=document.getElementById('form');
    if(form){
      new MutationObserver(schedule).observe(form,{childList:true});
    }
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start); else start();
  window.addEventListener('load',schedule);
})();
