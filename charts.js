/* CalcPointer: zero-lag localized breakdown progress bar + donut chart (rAF throttled + change memoized). */
(function(){
  var lastKey='', raf=0;
  function getLabels(){
    var l=(document.documentElement.lang||'en').slice(0,2);
    if(l==='ar') return { principal:'أصل المبلغ', interest:'الفائدة', interestShort:'فائدة' };
    if(l==='hi') return { principal:'मूलधन', interest:'ब्याज', interestShort:'ब्याज' };
    return { principal:'Principal', interest:'Interest', interestShort:'interest' };
  }
  function num(s){ var m=String(s).replace(/,/g,'').match(/-?\d+(\.\d+)?/); return m?parseFloat(m[0]):NaN; }
  function rowsOf(res){
    var out={}; res.querySelectorAll('.r').forEach(function(r){
      var k=(r.querySelector('span')||{}).textContent||'', v=(r.querySelector('b')||{}).textContent||'';
      out[k]=v;
    }); return out;
  }
  function pick(rows,re,skip){
    for(var k in rows){ if(re.test(k) && !(skip&&skip.test(k))) return num(rows[k]); }
    return NaN;
  }
  function draw(){
    var res=document.getElementById('res'), panel=res&&res.parentNode; if(!res||!panel) return;
    var rows=rowsOf(res);
    var interest=pick(rows,/interest|returns|gain|profit|ब्याज|लाभ|रिटर्न|الفائدة|الأرباح|العائد/i,/share|rate|%|दर|प्रतिशत|نسبة/i);
    var principal=pick(rows,/invested|principal|put in|deposit|paid in|you pay in|total paid|निवेश|मूलधन|जमा|अصل|المودع|المبلغ المستثمر/i,/share|%/i);
    if(!(interest>=0) || !(principal>0)){
      lastKey='';
      var old0=document.getElementById('cp-donut'); if(old0) old0.remove();
      var oldB0=document.getElementById('cp-bar'); if(oldB0) oldB0.remove();
      return;
    }
    var key=Math.round(principal*100)+':'+Math.round(interest*100);
    if(key===lastKey) return;
    lastKey=key;
    var old=document.getElementById('cp-donut'); if(old) old.remove();
    var oldBar=document.getElementById('cp-bar'); if(oldBar) oldBar.remove();
    var L=getLabels();
    var total=principal+interest, p=principal/total, C=2*Math.PI*54;
    var pPct=Math.round(p*100), iPct=100-pPct;

    var bar=document.createElement('div'); bar.id='cp-bar'; bar.className='cp-bar-wrap';
    bar.innerHTML=
      '<div class="cp-bar-track" role="img" aria-label="'+L.principal+' '+pPct+'%, '+L.interest+' '+iPct+'%">'+
        '<div class="cp-bar-seg a" style="flex-grow:'+Math.max(0.02,p).toFixed(4)+'"></div>'+
        '<div class="cp-bar-seg b" style="flex-grow:'+Math.max(0.02,1-p).toFixed(4)+'"></div>'+
      '</div>'+
      '<div class="cp-bar-meta">'+
        '<span><i style="background:#2563EB"></i>'+L.principal+' '+pPct+'%</span>'+
        '<span><i style="background:#F59E0B"></i>'+L.interest+' '+iPct+'%</span>'+
      '</div>';
    panel.insertBefore(bar,res);

    var dark=document.documentElement.getAttribute('data-theme')==='dark';
    var trackClr=dark?'#334155':'#E2E8F0', inkClr=dark?'#F8FAFC':'#0F172A', subClr=dark?'#94A3B8':'#475569';
    var wrap=document.createElement('div'); wrap.id='cp-donut'; wrap.className='donut-wrap';
    wrap.innerHTML=
      '<svg viewBox="0 0 140 140" width="136" height="136" role="img" aria-label="'+L.principal+' '+pPct+'%, '+L.interest+' '+iPct+'%">'+
        '<circle cx="70" cy="70" r="54" fill="none" stroke="'+trackClr+'" stroke-width="15"/>'+
        '<circle cx="70" cy="70" r="54" fill="none" stroke="#2563EB" stroke-width="15" stroke-linecap="butt" stroke-dasharray="'+(C*p).toFixed(2)+' '+C.toFixed(2)+'" transform="rotate(-90 70 70)"/>'+
        '<circle cx="70" cy="70" r="54" fill="none" stroke="#F59E0B" stroke-width="15" stroke-linecap="butt" stroke-dasharray="'+(C*(1-p)).toFixed(2)+' '+C.toFixed(2)+'" stroke-dashoffset="'+(-C*p).toFixed(2)+'" transform="rotate(-90 70 70)"/>'+
        '<text x="70" y="66" text-anchor="middle" font-size="20" font-weight="800" fill="'+inkClr+'">'+iPct+'%</text>'+
        '<text x="70" y="84" text-anchor="middle" font-size="11" fill="'+subClr+'">'+L.interestShort+'</text>'+
      '</svg>'+
      '<div class="donut-legend">'+
        '<div><i style="background:#2563EB"></i>'+L.principal+' <b>'+pPct+'%</b></div>'+
        '<div><i style="background:#F59E0B"></i>'+L.interest+' <b>'+iPct+'%</b></div>'+
      '</div>';
    panel.insertBefore(wrap,res);
  }
  function schedule(){ if(raf) return; raf=requestAnimationFrame(function(){ raf=0; draw(); }); }
  function start(){
    var res=document.getElementById('res'); if(!res) return;
    new MutationObserver(schedule).observe(res,{childList:true});
    draw();
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start); else start();
})();
