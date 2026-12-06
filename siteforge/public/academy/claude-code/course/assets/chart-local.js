// Draws the lesson bar chart from the local Chart.js copy (assets/vendor/chart.umd.min.js). Same look as the approved deck.
(function(){const c=document.getElementById('chl');if(!c||!window.Chart)return;const d=JSON.parse(c.dataset.chart);
 Chart.defaults.font.family='Heebo';Chart.defaults.font.size=15;
 new Chart(c,{type:'bar',data:{labels:d.labels,datasets:[{label:d.la,data:d.a,backgroundColor:'#ffb08a',borderColor:'#111',borderWidth:2},{label:d.lb,data:d.b,backgroundColor:'#ff7a45',borderColor:'#111',borderWidth:2}]},
 options:{maintainAspectRatio:false,locale:'he',plugins:{legend:{rtl:true,labels:{color:'#1a0d06',font:{weight:'700'}}},tooltip:{rtl:true,callbacks:{label:x=>x.dataset.label+': $'+x.raw}}},
 scales:{x:{ticks:{color:'#1a0d06',font:{weight:'700'}},grid:{display:false}},y:{ticks:{color:'#4a3020',callback:v=>'$'+v},grid:{color:'rgba(0,0,0,.08)'}}}}})})();
