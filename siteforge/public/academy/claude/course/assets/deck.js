// Deck v3: colour wipe, story progress, word pop, keyboard (RTL: ← next, → back), swipe, ?s=N, lightbox, copy.
(function(){
  const S=[...document.querySelectorAll('.slide')], deck=document.querySelector('.deck');
  const wa=deck.querySelector('.wl.a'), wb=deck.querySelector('.wl.b'), story=document.querySelector('.story'), cnt=document.querySelector('.nav .count');
  S.forEach(()=>story.appendChild(document.createElement('i')));const bars=[...story.children];
  // split headline words for the pop-in (keeps <em> stickers whole). An English phrase arrives as <bdi dir="ltr"> (build_deck.py):
  // the bdi and any text glued to it ("ב-" before, "." after) become one word, so it keeps LTR order and never loses its prefix
  // or full stop to another line; a long phrase still wraps inside its word.
  document.querySelectorAll('.say').forEach(p=>{let k=0,cur=null;const f=document.createDocumentFragment();
    const word=()=>{cur=document.createElement('span');cur.className='w';cur.style.setProperty('--i',k++);f.append(cur);return cur};
    [...p.childNodes].forEach(n=>{
      if(n.nodeType===3)n.textContent.split(/(\s+)/).forEach(t=>{if(!t)return;if(/^\s+$/.test(t)){f.append(t);cur=null;return}(cur||word()).append(t)});
      else if(n.nodeName==='BDI')(cur||word()).append(n);
      else{if(n.nodeType===1)n.style.setProperty('--i',k++);f.append(n);cur=null}});
    p.replaceChildren(f)});
  let i=Math.max(0,Math.min(S.length-1,(parseInt(new URLSearchParams(location.search).get('s')||'1',10)||1)-1)),first=true;
  function go(n){n=Math.max(0,Math.min(S.length-1,n));if(n===i&&!first)return;
    S.forEach(s=>s.classList.remove('was'));if(!first)S[i].classList.add('was');S.forEach((s,k)=>s.classList.toggle('active',k===n));
    if(!first){const t=S[n];wa.style.background=t.dataset.w1;wb.style.background=t.dataset.w2;[wa,wb].forEach(w=>{w.classList.remove('run');void w.offsetWidth;w.classList.add('run')})}
    i=n;first=false;bars.forEach((b,k)=>{b.className=k<n?'done':k===n?'on':''});cnt.textContent=(n+1)+' / '+S.length;
    const inn=S[n].querySelector('.in');if(inn)inn.scrollTop=0;}
  document.querySelector('.nav .next').onclick=e=>{e.stopPropagation();go(i+1)};document.querySelector('.nav .back').onclick=e=>{e.stopPropagation();go(i-1)};
  addEventListener('keydown',e=>{const lb=document.querySelector('.lb');if(lb.classList.contains('on')){if(e.key==='Escape')lb.classList.remove('on');return}
    if(e.key==='ArrowLeft'||e.key===' '||e.key==='PageDown')go(i+1);if(e.key==='ArrowRight'||e.key==='PageUp')go(i-1);if(e.key==='Home')go(0);if(e.key==='End')go(S.length-1);
    if(e.key==='f'||e.key==='F'){document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>{})}});
  let x0=null,y0=null;addEventListener('touchstart',e=>{x0=e.touches[0].clientX;y0=e.touches[0].clientY},{passive:true});
  addEventListener('touchend',e=>{if(x0===null)return;const dx=e.changedTouches[0].clientX-x0,dy=e.changedTouches[0].clientY-y0;
    if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.3){dx>0?go(i+1):go(i-1)}x0=null},{passive:true});
  const lb=document.querySelector('.lb'),lbi=lb.querySelector('img');
  document.querySelectorAll('.print img').forEach(im=>im.addEventListener('click',()=>{lbi.src=im.src;lb.classList.add('on')}));lb.onclick=()=>lb.classList.remove('on');
  document.querySelectorAll('.copy button').forEach(b=>b.onclick=()=>{navigator.clipboard.writeText(b.parentElement.querySelector('pre').innerText).then(()=>{b.textContent='הועתק ✓';setTimeout(()=>b.textContent='העתק הכל',1800)})});
  // confetti on medal slide
  document.querySelectorAll('.confetti').forEach(c=>{const cols=['#ffe0a8','#ffb35c','#ff7a45','#ffb08a','#f5ede6'];for(let k=0;k<46;k++){const e=document.createElement('i');
    e.style.cssText=`--x:${Math.random()*100}%;--w:${8+Math.random()*12}px;--c:${cols[k%5]};--d:${3+Math.random()*3}s;--dl:${Math.random()*3}s;--r:${Math.random()*360}deg;--dx:${(Math.random()-.5)*160}px`;c.appendChild(e)}});
  go(i);
})();
// Chart.js (only on slides that have a chart)
(function(){const c=document.getElementById('ch');if(!c)return;const sc=document.createElement('script');sc.src='https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js';sc.onload=draw;document.body.appendChild(sc);function draw(){const d=JSON.parse(c.dataset.chart);
 Chart.defaults.font.family='Heebo';Chart.defaults.font.size=15;
 new Chart(c,{type:'bar',data:{labels:d.labels,datasets:[{label:d.la,data:d.a,backgroundColor:'#ffb08a',borderColor:'#111',borderWidth:2},{label:d.lb,data:d.b,backgroundColor:'#ff7a45',borderColor:'#111',borderWidth:2}]},
 options:{maintainAspectRatio:false,locale:'he',plugins:{legend:{rtl:true,labels:{color:'#1a0d06',font:{weight:'700'}}},tooltip:{rtl:true,callbacks:{label:x=>x.dataset.label+': $'+x.raw}}},
 scales:{x:{ticks:{color:'#1a0d06',font:{weight:'700'}},grid:{display:false}},y:{ticks:{color:'#4a3020',callback:v=>'$'+v},grid:{color:'rgba(0,0,0,.08)'}}}}})}})();
