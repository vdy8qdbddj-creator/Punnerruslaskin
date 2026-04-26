const DAILY_TARGET = 100;
const STORAGE_KEY = 'pushupEntriesV1';
let entries = loadEntries();
let view = 'year';
let cursor = new Date();
let chart;
const fiMonths = ['Tammi','Helmi','Maalis','Huhti','Touko','Kesä','Heinä','Elo','Syys','Loka','Marras','Joulu'];

const $ = id => document.getElementById(id);
$('dateInput').value = toISODate(new Date());

function loadEntries(){
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; }
  catch { return {}; }
}
function saveEntries(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(entries)); }
function toISODate(d){ return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10); }
function parseISO(s){ const [y,m,d]=s.split('-').map(Number); return new Date(y,m-1,d); }
function daysInMonth(y,m){ return new Date(y,m+1,0).getDate(); }
function isoWeek(d){
  const tmp = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(),0,1));
  return Math.ceil((((tmp-yearStart)/86400000)+1)/7);
}
function weekStart(d){ const x=new Date(d); const day=(x.getDay()+6)%7; x.setDate(x.getDate()-day); x.setHours(0,0,0,0); return x; }

$('saveBtn').onclick = () => {
  const date = $('dateInput').value;
  const count = Math.max(0, parseInt($('countInput').value || '0',10));
  if(!date) return;
  entries[date] = (entries[date] || 0) + count;
  saveEntries();
  $('countInput').value = '';
  render();
};

document.querySelectorAll('.segmented button').forEach(btn => btn.onclick = () => {
  document.querySelectorAll('.segmented button').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active'); view = btn.dataset.view; cursor = new Date(); render();
});
$('prevPeriod').onclick = () => { movePeriod(-1); render(); };
$('nextPeriod').onclick = () => { movePeriod(1); render(); };
function movePeriod(dir){
  if(view==='year') cursor.setFullYear(cursor.getFullYear()+dir);
  if(view==='month') cursor.setMonth(cursor.getMonth()+dir);
  if(view==='week') cursor.setDate(cursor.getDate()+dir*7);
}

document.querySelectorAll('nav button').forEach(btn => btn.onclick = () => {
  document.querySelectorAll('nav button').forEach(b=>b.classList.remove('active'));
  document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));
  btn.classList.add('active'); $('tab-'+btn.dataset.tab).classList.add('active'); renderList();
});

function buildData(){
  const y = cursor.getFullYear(), m = cursor.getMonth();
  let labels=[], values=[], targets=[], title='';
  if(view==='year'){
    title = String(y);
    for(let month=0; month<12; month++){
      labels.push(fiMonths[month]);
      let sum=0; for(let d=1; d<=daysInMonth(y,month); d++) sum += entries[toISODate(new Date(y,month,d))] || 0;
      values.push(sum); targets.push(daysInMonth(y,month)*DAILY_TARGET);
    }
  } else if(view==='month'){
    title = `${fiMonths[m]} ${y}`;
    const weeks = new Map();
    for(let d=1; d<=daysInMonth(y,m); d++){
      const date = new Date(y,m,d); const w = isoWeek(date); const key = `vko ${w}`;
      if(!weeks.has(key)) weeks.set(key,{sum:0,days:0});
      const item = weeks.get(key); item.sum += entries[toISODate(date)] || 0; item.days++;
    }
    labels = [...weeks.keys()]; values = [...weeks.values()].map(x=>x.sum); targets = [...weeks.values()].map(x=>x.days*DAILY_TARGET);
  } else {
    const start = weekStart(cursor); const end = new Date(start); end.setDate(start.getDate()+6);
    title = `Viikko ${isoWeek(start)}: ${toISODate(start)} – ${toISODate(end)}`;
    for(let i=0;i<7;i++){
      const d = new Date(start); d.setDate(start.getDate()+i);
      labels.push(['Ma','Ti','Ke','To','Pe','La','Su'][i]);
      values.push(entries[toISODate(d)] || 0); targets.push(DAILY_TARGET);
    }
  }
  return {labels, values, targets, title};
}
function render(){
  const data = buildData(); $('periodTitle').textContent = data.title;
  const total = data.values.reduce((a,b)=>a+b,0); const target = data.targets.reduce((a,b)=>a+b,0);
  $('totalPushups').textContent = total; $('periodTarget').textContent = target;
  $('targetPercent').textContent = target ? Math.round(total/target*100) + ' %' : '0 %';
  const percentLabels = data.values.map((v,i)=> data.targets[i] ? Math.round(v/data.targets[i]*100)+' %' : '0 %');
  if(chart) chart.destroy();
  chart = new Chart($('chart'), { type:'bar', data:{ labels:data.labels, datasets:[{ label:'Punnerrukset', data:data.values }] }, options:{ responsive:true, maintainAspectRatio:false, plugins:{ legend:{display:false}, tooltip:{ callbacks:{ afterLabel:(ctx)=>'Tavoitteesta: '+percentLabels[ctx.dataIndex] } } }, scales:{ y:{ beginAtZero:true, ticks:{ color:'#d1d5db' }, grid:{ color:'rgba(255,255,255,.08)' } }, x:{ ticks:{ color:'#d1d5db' }, grid:{ display:false } } } } });
  renderList();
}
function renderList(){
  const wrap = $('entriesList'); if(!wrap) return;
  const dates = Object.keys(entries).sort().reverse();
  if(!dates.length){ wrap.innerHTML = '<div class="empty">Ei syötettyjä arvoja.</div>'; return; }
  wrap.innerHTML = '';
  dates.forEach(date => {
    const row = document.createElement('div'); row.className='entry';
    row.innerHTML = `<input type="date" value="${date}" aria-label="Päivä"><input type="number" min="0" value="${entries[date]}" aria-label="Punnerrukset"><button>Poista</button>`;
    const [dateInput,countInput,del] = row.querySelectorAll('input,button');
    dateInput.onchange = () => { const val = entries[date]; delete entries[date]; entries[dateInput.value]=val; saveEntries(); render(); };
    countInput.onchange = () => { entries[date] = Math.max(0, parseInt(countInput.value||'0',10)); saveEntries(); render(); };
    del.onclick = () => { delete entries[date]; saveEntries(); render(); };
    wrap.appendChild(row);
  });
}

if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
let deferredPrompt; window.addEventListener('beforeinstallprompt', e=>{ e.preventDefault(); deferredPrompt=e; $('installBtn').hidden=false; });
$('installBtn').onclick=async()=>{ if(deferredPrompt){ deferredPrompt.prompt(); deferredPrompt=null; $('installBtn').hidden=true; } };
render();
