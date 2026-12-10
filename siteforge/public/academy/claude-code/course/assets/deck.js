// Deck v3: colour wipe, story progress, word pop, keyboard (RTL: ← next, → back), swipe, ?s=N, lightbox, copy.
// Perf: defer screenshot loads until the slide (and next) is active.
(function(){
  const S=[...document.querySelectorAll('.slide')], deck=document.querySelector('.deck');
  const wa=deck.querySelector('.wl.a'), wb=deck.querySelector('.wl.b'), story=document.querySelector('.story'), cnt=document.querySelector('.nav .count');
  S.forEach(()=>story.appendChild(document.createElement('i')));const bars=[...story.children];
  document.querySelectorAll('.say').forEach(p=>{let k=0,cur=null;const f=document.createDocumentFragment();
    const word=()=>{cur=document.createElement('span');cur.className='w';cur.style.setProperty('--i',k++);f.append(cur);return cur};
    [...p.childNodes].forEach(n=>{
      if(n.nodeType===3)n.textContent.split(/(\s+)/).forEach(t=>{if(!t)return;if(/^\s+$/.test(t)){f.append(t);cur=null;return}(cur||word()).append(t)});
      else if(n.nodeName==='BDI')(cur||word()).append(n);
      else{if(n.nodeType===1)n.style.setProperty('--i',k++);f.append(n);cur=null}});
    p.replaceChildren(f)});
  let i=Math.max(0,Math.min(S.length-1,(parseInt(new URLSearchParams(location.search).get('s')||'1',10)||1)-1)),first=true;
  const seen=new Set([i]);

  function parkMedia(slide){
    slide.querySelectorAll('.print img').forEach(im=>{
      const src=im.getAttribute('src');
      if(!src||im.dataset.src)return;
      im.dataset.src=src;
      im.removeAttribute('src');
      im.loading='lazy';
      im.decoding='async';
    });
    slide.querySelectorAll('.shotbg').forEach(el=>{
      if(el.dataset.bg)return;
      const bg=el.style.backgroundImage||'';
      const m=bg.match(/url\((['"]?)(.+?)\1\)/);
      if(!m)return;
      el.dataset.bg=m[2];
      el.style.backgroundImage='none';
    });
  }
  function hydrateMedia(slide){
    slide.querySelectorAll('.print img[data-src]').forEach(im=>{
      im.src=im.dataset.src;
      delete im.dataset.src;
    });
    slide.querySelectorAll('.shotbg[data-bg]').forEach(el=>{
      el.style.backgroundImage='url('+el.dataset.bg+')';
      delete el.dataset.bg;
    });
  }
  S.forEach((s,k)=>{ if(k!==i && k!==i+1) parkMedia(s); });

  function go(n){n=Math.max(0,Math.min(S.length-1,n));if(n===i&&!first)return;
    S.forEach(s=>s.classList.remove('was'));if(!first)S[i].classList.add('was');S.forEach((s,k)=>s.classList.toggle('active',k===n));
    if(!first){const t=S[n];wa.style.background=t.dataset.w1;wb.style.background=t.dataset.w2;[wa,wb].forEach(w=>{w.classList.remove('run');void w.offsetWidth;w.classList.add('run')})}
    i=n;first=false;bars.forEach((b,k)=>{b.className=k<n?'done':k===n?'on':''});cnt.textContent=(n+1)+' / '+S.length;
    hydrateMedia(S[n]);
    if(S[n+1]) hydrateMedia(S[n+1]);
    const inn=S[n].querySelector('.in');if(inn)inn.scrollTop=0;
    seen.add(n);
    if(n===S.length-1){try{const last=S[n];const box=last&&(last.querySelector('.medal > div')||last.querySelector('.in'));const oldMsg=last&&last.querySelector('.sf-next-map');if(seen.size>=S.length){const idEl=document.querySelector('.top .id');const lid=(idEl&&idEl.textContent.trim())||location.pathname.split('/').pop().replace(/\.html$/i,'');const key='sf-academy-done-claude-code';const arr=JSON.parse(localStorage.getItem(key)||'[]');if(lid&&!arr.includes(lid)){arr.push(lid);localStorage.setItem(key,JSON.stringify(arr));try{const pk='siteforge-academy-progress-v1';const st=JSON.parse(localStorage.getItem(pk)||'{}');const cp=st['claude-code']||{courseId:'claude-code',completed:[],current:lid,medals:[]};if(!cp.completed.includes(lid))cp.completed.push(lid);st['claude-code']=cp;localStorage.setItem(pk,JSON.stringify(st));}catch{}}if(oldMsg)oldMsg.remove();if(box){const a=document.createElement('a');a.className='sf-next-map';a.href='../index.html';a.textContent='השלב הושלם ✓ חזרה למפה (השלב הבא נפתח)';a.style.cssText='display:inline-flex;align-items:center;gap:8px;margin-top:20px;padding:12px 22px;border-radius:999px;background:#ffb35c;color:#1a0f08;font-weight:800;font-size:15px;text-decoration:none;box-shadow:0 8px 24px rgba(255,179,92,.35)';box.appendChild(a);}}else if(box&&!oldMsg){const p=document.createElement('p');p.className='sf-next-map';p.textContent='כדי לפתוח את השלב הבא יש לעבור על כל השקופיות במצגת ('+seen.size+'/'+S.length+')';p.style.cssText='margin-top:18px;font-size:14px;color:#ffb35c;font-weight:700';box.appendChild(p);}}catch{}}}
  document.querySelector('.nav .next').onclick=e=>{e.stopPropagation();go(i+1)};document.querySelector('.nav .back').onclick=e=>{e.stopPropagation();go(i-1)};
  addEventListener('keydown',e=>{const lb=document.querySelector('.lb');if(lb.classList.contains('on')){if(e.key==='Escape')lb.classList.remove('on');return}
    if(e.key==='ArrowLeft'||e.key===' '||e.key==='PageDown')go(i+1);if(e.key==='ArrowRight'||e.key==='PageUp')go(i-1);if(e.key==='Home')go(0);if(e.key==='End')go(S.length-1);
    if(e.key==='f'||e.key==='F'){document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>{})}});
  let x0=null,y0=null;addEventListener('touchstart',e=>{x0=e.touches[0].clientX;y0=e.touches[0].clientY},{passive:true});
  addEventListener('touchend',e=>{if(x0===null)return;const dx=e.changedTouches[0].clientX-x0,dy=e.changedTouches[0].clientY-y0;
    if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.3){dx>0?go(i+1):go(i-1)}x0=null},{passive:true});
  const lb=document.querySelector('.lb'),lbi=lb.querySelector('img');
  document.querySelectorAll('.print img').forEach(im=>im.addEventListener('click',()=>{
    const src=im.getAttribute('src')||im.dataset.src; if(!src)return; lbi.src=src; lb.classList.add('on');
  }));lb.onclick=()=>lb.classList.remove('on');
  document.querySelectorAll('.copy button').forEach(b=>b.onclick=()=>{navigator.clipboard.writeText(b.parentElement.querySelector('pre').innerText).then(()=>{b.textContent='הועתק ✓';setTimeout(()=>b.textContent='העתק הכל',1800)})});
  document.querySelectorAll('.confetti').forEach(c=>{const cols=['#ffe0a8','#ffb35c','#ff7a45','#ffb08a','#f5ede6'];for(let k=0;k<46;k++){const e=document.createElement('i');
    e.style.cssText=`--x:${Math.random()*100}%;--w:${8+Math.random()*12}px;--c:${cols[k%5]};--d:${3+Math.random()*3}s;--dl:${Math.random()*3}s;--r:${Math.random()*360}deg;--dx:${(Math.random()-.5)*160}px`;c.appendChild(e)}});
  go(i);
})();
(function(){const c=document.getElementById('ch');if(!c)return;const sc=document.createElement('script');sc.src='https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js';sc.onload=draw;document.body.appendChild(sc);function draw(){const d=JSON.parse(c.dataset.chart);
 Chart.defaults.font.family='Heebo';Chart.defaults.font.size=15;
 new Chart(c,{type:'bar',data:{labels:d.labels,datasets:[{label:d.la,data:d.a,backgroundColor:'#ffb08a',borderColor:'#111',borderWidth:2},{label:d.lb,data:d.b,backgroundColor:'#ff7a45',borderColor:'#111',borderWidth:2}]},
 options:{maintainAspectRatio:false,locale:'he',plugins:{legend:{rtl:true,labels:{color:'#1a0d06',font:{weight:'700'}}},tooltip:{rtl:true,callbacks:{label:x=>x.dataset.label+': $'+x.raw}}},
 scales:{x:{ticks:{color:'#1a0d06',font:{weight:'700'}},grid:{display:false}},y:{ticks:{color:'#4a3020',callback:v=>'$'+v},grid:{color:'rgba(0,0,0,.08)'}}}}})}})();
