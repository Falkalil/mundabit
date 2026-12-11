
/* =========================================================
   منضبط — متابعة دوام المعلمين
   ========================================================= */
const KEY='mundabit_v1';
const STATUS={present:'حاضر',late:'متأخر',absent:'غائب',leave:'إجازة',excused:'غياب بعذر',mission:'انتداب/مهمة'};
const SHORT={present:'ح',late:'م',absent:'غ',leave:'إ',excused:'ع',mission:'ن'};
const DAYS=['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const defaults=()=>({settings:{dept:'',school:'',principal:'',deputy:'',start:'06:45',end:'12:45',grace:0,hours:7,thr:3,weekend:[5,6]},teachers:[],records:{}});
let S=load();

function load(){try{const r=JSON.parse(localStorage.getItem(KEY));if(r&&r.teachers){const d=defaults();r.settings=Object.assign(d.settings,r.settings||{});r.records=r.records||{};return r}}catch(e){}return defaults()}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){toast('تعذّر الحفظ: مساحة التخزين ممتلئة')}}

/* ---------- helpers ---------- */
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4);
const pad=n=>String(n).padStart(2,'0');
const isoOf=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const todayISO=()=>isoOf(new Date());
const parseISO=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
const addDays=(s,n)=>{const d=parseISO(s);d.setDate(d.getDate()+n);return isoOf(d)};
const toMin=t=>{if(!t)return null;const m=String(t).match(/^(\d{1,2}):(\d{2})/);return m?(+m[1])*60+(+m[2]):null};
const fromMin=m=>pad(Math.floor(m/60)%24)+':'+pad(m%60);
const hijriFmt=new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn',{day:'numeric',month:'long',year:'numeric'});
const hijriShort=new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn',{day:'2-digit',month:'2-digit',year:'numeric'});
const hijri=s=>{try{return hijriFmt.format(parseISO(s))}catch(e){return ''}};
const hijriS=s=>{try{return hijriShort.format(parseISO(s)).replace(/\s?هـ/,'')}catch(e){return ''}};
const dayName=s=>DAYS[parseISO(s).getDay()];
const gregS=s=>{const[a,b,c]=s.split('-');return c+'/'+b+'/'+a};
function dur(m){m=Math.round(m||0);if(!m)return '0';const h=Math.floor(m/60),r=m%60;return (h?h+' س ':'')+(r?r+' د':'').trim()}
const teacherById=id=>S.teachers.find(t=>t.id===id);
const sortedTeachers=()=>[...S.teachers].sort((a,b)=>a.name.localeCompare(b.name,'ar'));
function toast(msg){const t=$('toast');t.textContent=msg;t.classList.add('show');clearTimeout(toast._t);toast._t=setTimeout(()=>t.classList.remove('show'),2300)}
function modal(title,body,btns){$('mTitle').textContent=title;$('mBody').innerHTML=body;const b=$('mBtns');b.innerHTML='';(btns||[{t:'حسنًا'}]).forEach(x=>{const e=document.createElement('button');e.className='btn '+(x.c||'');e.textContent=x.t;e.onclick=()=>{$('modal').classList.remove('show');x.f&&x.f()};b.appendChild(e)});$('modal').classList.add('show')}
function confirmBox(title,body,okText,fn){modal(title,body,[{t:'إلغاء',c:'ghost'},{t:okText,c:'red',f:fn}])}

/* ---------- core calc ---------- */
function startOf(t){return toMin((t&&t.start)||S.settings.start)}
// evaluate a single record -> {status, late, early}
function evalRec(t,r){
  if(!r)return null;
  let st=r.s||'present',late=0,early=0;
  const inM=toMin(r.t),outM=toMin(r.o),endM=toMin(S.settings.end),stM=startOf(t);
  if((st==='present'||st==='late')&&inM!=null){
    const diff=inM-stM;
    if(diff>(+S.settings.grace||0)){st='late';late=diff}else if(st==='late'&&diff<=0){st='present'}
  }
  if(st==='late'&&!late&&r.lm)late=+r.lm; // manual minutes when no time
  if((st==='present'||st==='late')&&outM!=null&&endM!=null&&outM<endM)early=endM-outM;
  return {status:st,late,early};
}
function datesIn(from,to){const out=[];let d=from;let guard=0;while(d<=to&&guard<4000){out.push(d);d=addDays(d,1);guard++}return out}
function recordedDates(from,to){return Object.keys(S.records).filter(d=>d>=from&&d<=to&&Object.keys(S.records[d]).length).sort()}
function teacherStats(t,from,to){
  const o={t,days:0,present:0,late:0,lateMin:0,absent:0,leave:0,excused:0,mission:0,early:0,earlyMin:0,lateDays:[],items:[],maxLate:0};
  for(const d of recordedDates(from,to)){
    const r=S.records[d][t.id];const e=evalRec(t,r);if(!e)continue;
    o.days++;o[e.status]++;
    if(e.status==='late'){o.lateMin+=e.late;o.lateDays.push(d);o.maxLate=Math.max(o.maxLate,e.late)}
    if(e.early){o.early++;o.earlyMin+=e.early}
    o.items.push({d,r,e});
  }
  const base=o.days-o.leave-o.mission-o.excused;
  o.rate=base>0?Math.round((o.present/base)*100):null; // انضباط = حضور في الوقت
  o.attend=base>0?Math.round(((o.present+o.late)/base)*100):null;
  o.dayEq=o.lateMin/(S.settings.hours*60);
  return o;
}
function allStats(from,to,spec){return sortedTeachers().filter(t=>!spec||t.spec===spec).map(t=>teacherStats(t,from,to))}

/* ---------- ranges ---------- */
function weekStart(iso){const d=parseISO(iso);d.setDate(d.getDate()-d.getDay());return isoOf(d)}
function presetRange(k){
  const t=todayISO(),d=new Date();
  if(k==='today')return[t,t];
  if(k==='week')return[weekStart(t),t];
  if(k==='month')return[isoOf(new Date(d.getFullYear(),d.getMonth(),1)),t];
  if(k==='lmonth')return[isoOf(new Date(d.getFullYear(),d.getMonth()-1,1)),isoOf(new Date(d.getFullYear(),d.getMonth(),0))];
  if(k==='30')return[addDays(t,-29),t];
  if(k==='all'){const ks=Object.keys(S.records).sort();return ks.length?[ks[0],ks[ks.length-1]]:[t,t]}
}
const RANGES={stats:presetRange('month'),teacher:presetRange('month')};
function rangeBox(boxId,key,onChange){
  const box=$(boxId);
  box.innerHTML=`<div class="chips">${[['today','اليوم'],['week','هذا الأسبوع'],['month','هذا الشهر'],['lmonth','الشهر الماضي'],['30','آخر 30 يومًا'],['all','كل البيانات']].map(([k,l])=>`<button class="chip" data-k="${k}">${l}</button>`).join('')}</div>
  <span class="grow"></span><label class="f">من<input type="date" class="rf"></label><label class="f">إلى<input type="date" class="rt"></label>`;
  const rf=box.querySelector('.rf'),rt=box.querySelector('.rt');
  const sync=()=>{rf.value=RANGES[key][0];rt.value=RANGES[key][1]};sync();
  box.querySelectorAll('.chip').forEach(c=>c.onclick=()=>{RANGES[key]=presetRange(c.dataset.k);box.querySelectorAll('.chip').forEach(x=>x.classList.toggle('on',x===c));sync();onChange()});
  const man=()=>{if(rf.value&&rt.value){RANGES[key]=rf.value<=rt.value?[rf.value,rt.value]:[rt.value,rf.value];box.querySelectorAll('.chip').forEach(x=>x.classList.remove('on'));sync();onChange()}};
  rf.onchange=man;rt.onchange=man;
  box.querySelector('[data-k=month]').classList.add('on');
}
const periodText=(f,t)=>f===t?`يوم ${dayName(f)} ${hijri(f)} (${gregS(f)}م)`:`من ${hijri(f)} إلى ${hijri(t)} (${gregS(f)} – ${gregS(t)}م)`;

/* ---------- navigation ---------- */
function go(p){document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.p===p));document.querySelectorAll('section.page').forEach(s=>s.classList.toggle('on',s.id==='p-'+p));render(p);window.scrollTo({top:0})}
$('tabs').onclick=e=>{const b=e.target.closest('button');if(b)go(b.dataset.p)};
function render(p){({dash:renderDash,daily:renderDaily,stats:renderStats,teacher:renderTeacher,teachers:renderTeachers,import:()=>{},settings:renderSettings})[p]()}
function renderHeader(){
  const s=S.settings;$('hdrSchool').textContent=(s.school?s.school+' — ':'')+'متابعة دوام المعلمين: التأخر والغياب والإحصائيات والكشوف';
  const t=todayISO();$('hdrToday').innerHTML=`${dayName(t)}<br>${hijri(t)}<br><span style="opacity:.8">${gregS(t)}م</span>`;
}

/* ---------- dashboard ---------- */
function renderDash(){
  const has=S.teachers.length>0;$('dashStart').style.display=has&&Object.keys(S.records).length?'none':'block';
  const t=todayISO(),rec=S.records[t]||{};
  const c={present:0,late:0,absent:0,leave:0,excused:0,mission:0};let lm=0,none=0;
  S.teachers.forEach(x=>{const e=evalRec(x,rec[x.id]);if(!e){none++;return}c[e.status]++;lm+=e.late});
  $('dashHint').textContent=`ملخص يوم ${dayName(t)} ${hijri(t)} — عدد المعلمين ${S.teachers.length}`;
  $('dashToday').innerHTML=kpi(c.present,'حاضر في الوقت','green')+kpi(c.late,'متأخر اليوم','orange',lm?('مجموع '+dur(lm)):'')+kpi(c.absent,'غائب','red')+kpi(c.leave+c.excused+c.mission,'إجازة/عذر/مهمة','blue')+kpi(none,'لم يُسجَّل','gold',none?'<a href="#" data-act="go(\'daily\');return false">سجّل الآن</a>':'');
  const [f,to]=presetRange('month');const st=allStats(f,to);
  const top=st.filter(x=>x.lateMin>0).sort((a,b)=>b.lateMin-a.lateMin).slice(0,8);
  $('dashTop').innerHTML=top.length?bars(top.map(x=>({n:x.t.name,v:x.lateMin,lbl:dur(x.lateMin),id:x.t.id}))):'<div class="empty">لا يوجد تأخر مسجّل هذا الشهر 👏</div>';
  const disc=st.filter(x=>x.rate!=null).sort((a,b)=>b.rate-a.rate);
  const avg=disc.length?Math.round(disc.reduce((a,b)=>a+b.rate,0)/disc.length):null;
  const full=disc.filter(x=>x.rate===100).length;
  $('dashDisc').innerHTML=avg==null?'<div class="empty">لا توجد بيانات هذا الشهر</div>':
    `<div class="kpis" style="grid-template-columns:1fr 1fr">${kpi(avg+'%','متوسط الانضباط','green')}${kpi(full,'معلم بانضباط كامل','blue')}</div>
     <div class="small">الانضباط = أيام الحضور في الوقت ÷ أيام العمل (باستبعاد الإجازات والأعذار والمهام).</div>`;
  const thr=+S.settings.thr;const over=st.filter(x=>x.late>=thr).sort((a,b)=>b.late-a.late);
  $('dashAlerts').innerHTML=over.length?`<div class="alert">⚠ ${over.length} معلم تجاوزوا حد التنبيه (${thr} مرات تأخر) هذا الشهر: ${over.map(x=>`<a href="#" data-act="openTeacher('${x.t.id}');return false">${esc(x.t.name)}</a> (${x.late})`).join('، ')}</div>`:'';
}
const kpi=(v,l,c,s)=>`<div class="kpi ${c||''}"><div class="v mono">${v}</div><div class="l">${l}</div>${s?`<div class="s">${s}</div>`:''}</div>`;
function bars(arr,cls){const mx=Math.max(1,...arr.map(a=>a.v));return `<div class="bars">${arr.map(a=>`<div class="bar"><span class="n" title="${esc(a.n)}">${a.id?`<a href="#" data-act="openTeacher('${a.id}');return false">${esc(a.n)}</a>`:esc(a.n)}</span><span class="track"><span class="fill ${cls||''}" style="width:${(a.v/mx*100).toFixed(1)}%;display:block"></span></span><span class="val mono">${a.lbl}</span></div>`).join('')}</div>`}
function cols(arr){const mx=Math.max(1,...arr.map(a=>a.v));return `<div class="cols">${arr.map(a=>`<div class="c"><span class="y">${a.v}</span><span class="b" style="height:${(a.v/mx*80).toFixed(1)}%"></span><span class="x">${a.n}</span></div>`).join('')}</div>`}

/* ---------- daily ---------- */
let curDay=todayISO();
function setDay(d){curDay=d;renderDaily()}
function shiftDay(n){let d=addDays(curDay,n);let g=0;while(S.settings.weekend.includes(parseISO(d).getDay())&&g<7){d=addDays(d,n);g++}setDay(d)}
$('dDate').onchange=e=>{if(e.target.value)setDay(e.target.value)};
$('dSearch').oninput=()=>renderDailyTable();
function dayRec(){return S.records[curDay]||(S.records[curDay]={})}
function cleanDay(d){if(S.records[d]&&!Object.keys(S.records[d]).length)delete S.records[d]}
function renderDaily(){
  $('dDate').value=curDay;
  const wk=S.settings.weekend.includes(parseISO(curDay).getDay());
  $('dHijri').innerHTML=`<b>${dayName(curDay)}</b> — ${hijri(curDay)}${wk?' <span class="pill p-absent">عطلة أسبوعية</span>':''}`;
  renderDailyTable();
}
function renderDailyTable(){
  const rec=S.records[curDay]||{},q=$('dSearch').value.trim();
  const list=sortedTeachers().filter(t=>!q||t.name.includes(q));
  const c={present:0,late:0,absent:0,leave:0,excused:0,mission:0};let lm=0,none=0;
  S.teachers.forEach(x=>{const e=evalRec(x,rec[x.id]);if(!e){none++;return}c[e.status]++;lm+=e.late});
  $('dSummary').innerHTML=kpi(c.present,'حاضر','green')+kpi(c.late,'متأخر','orange',lm?dur(lm):'')+kpi(c.absent,'غائب','red')+kpi(c.leave+c.excused+c.mission,'إجازة/عذر/مهمة','blue')+kpi(none,'غير مسجّل','gold');
  if(!S.teachers.length){$('dTable').innerHTML='<tr><td class="empty">أضف المعلمين أولاً من تبويب «المعلمون».</td></tr>';return}
  $('dTable').innerHTML=`<thead><tr><th class="num">#</th><th>المعلم</th><th>الحالة</th><th>وقت الحضور</th><th>وقت الانصراف</th><th class="num">التأخر</th><th class="num">خروج مبكر</th><th>ملاحظة</th></tr></thead><tbody>`+
  list.map((t,i)=>{const r=rec[t.id];const e=evalRec(t,r);const st=e?e.status:'';
    return `<tr data-id="${t.id}"><td class="num">${i+1}</td><td><b>${esc(t.name)}</b><div class="small">${esc(t.spec||'')}${t.start?' · يبدأ '+t.start:''}</div></td>
    <td><div class="seg">${Object.keys(SHORT).map(k=>`<button data-s="${k}" class="${st===k?'on':''}" title="${STATUS[k]}">${SHORT[k]}</button>`).join('')}</div></td>
    <td><input type="time" class="tin" value="${r&&r.t||''}"></td>
    <td><input type="time" class="tout" value="${r&&r.o||''}"></td>
    <td class="num">${e&&e.late?`<span class="lateMin">${dur(e.late)}</span>`:'—'}</td>
    <td class="num">${e&&e.early?`<span class="lateMin">${dur(e.early)}</span>`:'—'}</td>
    <td><input class="note" value="${esc(r&&r.n||'')}" placeholder="…"></td></tr>`}).join('')+'</tbody>';
}
$('dTable').addEventListener('click',e=>{
  const b=e.target.closest('.seg button');if(!b)return;
  const id=b.closest('tr').dataset.id,rec=dayRec(),s=b.dataset.s,r=rec[id]||(rec[id]={});
  if(r.s===s&&!r.t&&!r.o&&!r.n){delete rec[id];cleanDay(curDay)}else{
    r.s=s;

    if(s!=='present'&&s!=='late'){delete r.t;delete r.o}
    if(s==='present'&&r.t&&toMin(r.t)-startOf(teacherById(id))>(+S.settings.grace||0))delete r.t;
  }
  save();renderDailyTable();
  if(s==='late'&&rec[id]&&!rec[id].t){const tr=$('dTable').querySelector(`tr[data-id="${id}"] .tin`);tr&&tr.focus();toast('أدخل وقت الحضور لحساب دقائق التأخر')}
});
$('dTable').addEventListener('change',e=>{
  const tr=e.target.closest('tr');if(!tr)return;const id=tr.dataset.id,rec=dayRec(),r=rec[id]||(rec[id]={s:'present'});
  if(e.target.classList.contains('tin')){r.t=e.target.value;if(!r.t)delete r.t;if(r.t&&r.s!=='present'&&r.s!=='late')r.s='present';if(r.t&&!r.s)r.s='present'}
  if(e.target.classList.contains('tout')){r.o=e.target.value;if(!r.o)delete r.o}
  if(e.target.classList.contains('note')){r.n=e.target.value.trim();if(!r.n)delete r.n}
  if(r.t){const ev=evalRec(teacherById(id),r);r.s=ev.status}
  save();renderDailyTable();
});
function markAll(s){const rec=dayRec();S.teachers.forEach(t=>{if(!rec[t.id])rec[t.id]={s}});save();renderDailyTable();toast('تم تعيين غير المسجلين كحاضرين')}
function fillTimeAll(){const rec=dayRec();let n=0;S.teachers.forEach(t=>{const r=rec[t.id];if(r&&r.s==='present'&&!r.t){r.t=fromMin(startOf(t));n++}});save();renderDailyTable();toast('تمت تعبئة '+n+' وقت')}
function copyPrevDay(){let d=addDays(curDay,-1),g=0;while(!S.records[d]&&g<14){d=addDays(d,-1);g++}if(!S.records[d])return toast('لا يوجد يوم سابق مسجّل');const rec=dayRec();Object.entries(S.records[d]).forEach(([id,r])=>{if(!rec[id]&&['leave','mission'].includes(r.s))rec[id]={s:r.s}});save();renderDailyTable();toast('نُسخت الإجازات والمهام المستمرة من '+gregS(d))}
function askClearDay(){confirmBox('مسح بيانات اليوم','سيتم حذف جميع سجلات يوم <b>'+dayName(curDay)+' '+hijri(curDay)+'</b>.','مسح',()=>{delete S.records[curDay];save();renderDailyTable();toast('تم المسح')})}

/* ---------- stats ---------- */
let sSort={k:'lateMin',dir:-1};
function fillSpecs(){const sp=[...new Set(S.teachers.map(t=>t.spec).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));const cur=$('sSpec').value;$('sSpec').innerHTML='<option value="">كل التخصصات</option>'+sp.map(s=>`<option ${s===cur?'selected':''}>${esc(s)}</option>`).join('');$('specList').innerHTML=sp.map(s=>`<option value="${esc(s)}">`).join('')}
$('sSpec').onchange=()=>renderStats();
function statsData(){const[f,t]=RANGES.stats;return{f,t,st:allStats(f,t,$('sSpec').value)}}
function renderStats(){
  fillSpecs();const{f,t,st}=statsData();
  const days=recordedDates(f,t).length;
  const sum=k=>st.reduce((a,b)=>a+b[k],0);
  const lateMin=sum('lateMin'),lateN=sum('late');
  const rated=st.filter(x=>x.rate!=null);const avg=rated.length?Math.round(rated.reduce((a,b)=>a+b.rate,0)/rated.length):0;
  const withLate=st.filter(x=>x.late>0).length;
  $('sKpis').innerHTML=kpi(days,'أيام عمل مسجّلة','blue',periodText(f,t).length>60?'':'')+kpi(lateN,'حالات تأخر','orange',withLate+' معلم متأخر')+kpi(dur(lateMin),'مجموع التأخر','orange','≈ '+(lateMin/(S.settings.hours*60)).toFixed(1)+' يوم عمل')+kpi(sum('absent'),'أيام غياب','red')+kpi(sum('leave')+sum('excused')+sum('mission'),'إجازة/عذر/مهمة','blue')+kpi(sum('early'),'خروج مبكر','gold',dur(sum('earlyMin')))+kpi(avg+'%','متوسط الانضباط','green');
  const top=st.filter(x=>x.lateMin).sort((a,b)=>b.lateMin-a.lateMin).slice(0,12);
  $('sBars').innerHTML=top.length?bars(top.map(x=>({n:x.t.name,v:x.lateMin,lbl:dur(x.lateMin),id:x.t.id}))):'<div class="empty">لا يوجد تأخر في هذه الفترة</div>';
  const wk=[0,0,0,0,0,0,0],bk=[0,0,0,0];
  st.forEach(x=>x.items.forEach(i=>{if(i.e.status==='late'){wk[parseISO(i.d).getDay()]++;const m=i.e.late;bk[m<=15?0:m<=30?1:m<=60?2:3]++}}));
  const wd=[0,1,2,3,4,5,6].filter(i=>!S.settings.weekend.includes(i));
  $('sWeek').innerHTML=lateN?cols(wd.map(i=>({n:DAYS[i],v:wk[i]}))):'<div class="empty">—</div>';
  $('sBuckets').innerHTML=lateN?bars([['حتى 15 دقيقة',bk[0]],['16–30 دقيقة',bk[1]],['31–60 دقيقة',bk[2]],['أكثر من ساعة',bk[3]]].map(([n,v])=>({n,v,lbl:v+' حالة'})),'teal'):'<div class="empty">—</div>';
  renderStatsTable(st);
}
const SCOLS=[['name','المعلم'],['spec','التخصص'],['days','أيام مسجلة'],['present','حضور بالوقت'],['late','مرات التأخر'],['lateMin','مجموع التأخر'],['avgLate','متوسط التأخر'],['absent','غياب'],['leave','إجازة'],['excused','بعذر'],['mission','مهمة'],['early','خروج مبكر'],['rate','الانضباط']];
function sval(x,k){if(k==='name')return x.t.name;if(k==='spec')return x.t.spec||'';if(k==='avgLate')return x.late?x.lateMin/x.late:0;if(k==='rate')return x.rate??-1;return x[k]}
function renderStatsTable(st){
  const thr=+S.settings.thr;
  st=[...st].sort((a,b)=>{const A=sval(a,sSort.k),B=sval(b,sSort.k);return (typeof A==='string'?A.localeCompare(B,'ar'):A-B)*sSort.dir});
  if(!st.length){$('sTable').innerHTML='<tr><td class="empty">لا يوجد معلمون</td></tr>';return}
  $('sTable').innerHTML=`<thead><tr><th class="num">#</th>${SCOLS.map(([k,l])=>`<th class="sort ${k==='name'||k==='spec'?'':'num'}" data-k="${k}">${l}</th>`).join('')}</tr></thead><tbody>`+
  st.map((x,i)=>`<tr><td class="num">${i+1}</td><td><a href="#" data-act="openTeacher('${x.t.id}');return false"><b>${esc(x.t.name)}</b></a>${x.late>=thr?' <span class="pill p-late">تنبيه</span>':''}</td><td>${esc(x.t.spec||'')}</td>
  <td class="num">${x.days}</td><td class="num">${x.present}</td><td class="num"><b>${x.late}</b></td><td class="num lateMin">${x.lateMin?dur(x.lateMin):'—'}</td><td class="num">${x.late?dur(x.lateMin/x.late):'—'}</td>
  <td class="num">${x.absent||'—'}</td><td class="num">${x.leave||'—'}</td><td class="num">${x.excused||'—'}</td><td class="num">${x.mission||'—'}</td><td class="num">${x.early?x.early+' ('+dur(x.earlyMin)+')':'—'}</td>
  <td class="num">${x.rate==null?'—':rateBadge(x.rate)}</td></tr>`).join('')+'</tbody>';
}
const rateBadge=r=>`<span class="pill ${r>=95?'p-present':r>=85?'p-leave':r>=70?'p-late':'p-absent'}">${r}%</span>`;
$('sTable').addEventListener('click',e=>{const th=e.target.closest('th.sort');if(!th)return;const k=th.dataset.k;sSort=sSort.k===k?{k,dir:-sSort.dir}:{k,dir:(k==='name'||k==='spec')?1:-1};renderStatsTable(statsData().st)});

/* ---------- teacher report ---------- */
let curT=null;
function openTeacher(id){curT=id;RANGES.teacher=[...(document.querySelector('#p-stats.on')?RANGES.stats:RANGES.teacher)];go('teacher');}
$('tSel').onchange=e=>{curT=e.target.value;renderTeacherBody()};
function renderTeacher(){
  const ts=sortedTeachers();if(!curT||!teacherById(curT))curT=ts[0]&&ts[0].id;
  $('tSel').innerHTML=ts.length?ts.map(t=>`<option value="${t.id}" ${t.id===curT?'selected':''}>${esc(t.name)}</option>`).join(''):'<option>لا يوجد معلمون</option>';
  rangeBox('tRangeBox','teacher',renderTeacherBody);
  // reflect current range
  const b=$('tRangeBox');b.querySelector('.rf').value=RANGES.teacher[0];b.querySelector('.rt').value=RANGES.teacher[1];
  renderTeacherBody();
}
function teacherReportHTML(o,f,t,forPrint){
  const tt=o.t;
  const rows=o.items.filter(i=>i.e.status!=='present'||i.e.early||(i.r&&i.r.n));
  return `
  ${forPrint?'':`<div class="card"><div class="row"><div><h3 style="margin:0">${esc(tt.name)}</h3><div class="small">${esc(tt.spec||'')} ${tt.nid?'· السجل '+esc(tt.nid):''} ${tt.phone?'· '+esc(tt.phone):''}</div></div><span class="grow"></span><span class="small">${periodText(f,t)}</span></div></div>`}
  ${forPrint?`<table class="t" style="margin-bottom:10px"><tr><th>اسم المعلم</th><td>${esc(tt.name)}</td><th>التخصص</th><td>${esc(tt.spec||'')}</td><th>السجل</th><td>${esc(tt.nid||'')}</td></tr></table>`:''}
  <div class="kpis">${kpi(o.days,'أيام مسجّلة','blue')}${kpi(o.late,'مرات التأخر','orange')}${kpi(dur(o.lateMin),'مجموع التأخر','orange',o.lateMin?'≈ '+o.dayEq.toFixed(2)+' يوم عمل':'')}${kpi(o.late?dur(o.lateMin/o.late):'—','متوسط التأخر','gold',o.maxLate?'أعلى: '+dur(o.maxLate):'')}${kpi(o.absent,'أيام الغياب','red')}${kpi(o.leave+o.excused+o.mission,'إجازة/عذر/مهمة','blue')}${kpi(o.early,'خروج مبكر','gold',o.earlyMin?dur(o.earlyMin):'')}${kpi(o.rate==null?'—':o.rate+'%','نسبة الانضباط','green')}</div>
  <div class="${forPrint?'':'card'}"><h3 style="color:var(--navy);margin:6px 0 8px;font-size:15px">سجل الحالات (التأخر والغياب والإجازات والخروج المبكر)</h3>
  ${rows.length?`<div class="tbl-wrap"><table class="t"><thead><tr><th class="num">#</th><th>اليوم</th><th>التاريخ الهجري</th><th>الميلادي</th><th>الحالة</th><th class="num">الحضور</th><th class="num">التأخر</th><th class="num">الانصراف</th><th class="num">خروج مبكر</th><th>ملاحظة</th></tr></thead><tbody>
  ${rows.map((i,n)=>`<tr><td class="num">${n+1}</td><td>${dayName(i.d)}</td><td class="mono">${hijriS(i.d)}</td><td class="mono">${gregS(i.d)}</td><td><span class="pill p-${i.e.status}">${STATUS[i.e.status]}</span></td><td class="num mono">${i.r.t||'—'}</td><td class="num lateMin">${i.e.late?dur(i.e.late):'—'}</td><td class="num mono">${i.r.o||'—'}</td><td class="num">${i.e.early?dur(i.e.early):'—'}</td><td>${esc(i.r.n||'')}</td></tr>`).join('')}
  </tbody>${o.lateMin?`<tfoot><tr><th colspan="6">المجموع</th><th class="num">${dur(o.lateMin)}</th><th></th><th class="num">${o.earlyMin?dur(o.earlyMin):''}</th><th></th></tr></tfoot>`:''}</table></div>`:'<div class="empty">لا توجد حالات تأخر أو غياب في هذه الفترة — انضباط كامل ✔</div>'}
  </div>`;
}
function renderTeacherBody(){
  const t=teacherById(curT);if(!t){$('tBody').innerHTML='<div class="card empty">أضف المعلمين أولاً.</div>';return}
  const[f,to]=RANGES.teacher;const o=teacherStats(t,f,to);
  let trend='';
  // monthly trend (last 6 months)
  const d=new Date();const ms=[];for(let k=5;k>=0;k--){const a=new Date(d.getFullYear(),d.getMonth()-k,1),b=new Date(d.getFullYear(),d.getMonth()-k+1,0);const x=teacherStats(t,isoOf(a),isoOf(b));ms.push({n:new Intl.DateTimeFormat('ar-SA-u-ca-gregory',{month:'short'}).format(a),v:x.late})}
  if(ms.some(m=>m.v))trend=`<div class="card"><h3>مرات التأخر خلال آخر 6 أشهر</h3>${cols(ms)}</div>`;
  $('tBody').innerHTML=teacherReportHTML(o,f,to,false)+trend;
}

/* ---------- teachers ---------- */
$('tSearch').oninput=()=>renderTeachers();
function renderTeachers(){
  fillSpecs();const q=$('tSearch').value.trim();const list=sortedTeachers().filter(t=>!q||t.name.includes(q)||(t.spec||'').includes(q));
  $('tCount').textContent='('+S.teachers.length+')';
  $('tList').innerHTML=list.length?`<thead><tr><th class="num">#</th><th>الاسم</th><th>التخصص</th><th>السجل</th><th>الجوال</th><th>دوام خاص</th><th></th></tr></thead><tbody>`+
  list.map((t,i)=>`<tr><td class="num">${i+1}</td><td><b>${esc(t.name)}</b></td><td>${esc(t.spec||'')}</td><td class="mono">${esc(t.nid||'')}</td><td class="mono">${esc(t.phone||'')}</td><td>${t.start||'—'}</td>
  <td style="white-space:nowrap"><button class="btn ghost sm" data-act="openTeacher('${t.id}')">التقرير</button> <button class="btn ghost sm" data-act="editTeacher('${t.id}')">تعديل</button> <button class="btn ghost sm" style="color:var(--red)" data-act="delTeacher('${t.id}')">حذف</button></td></tr>`).join('')+'</tbody>':'<tr><td class="empty">لا يوجد معلمون بعد</td></tr>';
}
function resetTForm(){['tfId','tfName','tfSpec','tfNid','tfPhone','tfStart'].forEach(i=>$(i).value='');$('tfTitle').textContent='إضافة معلم'}
function saveTeacher(){
  const name=$('tfName').value.trim().replace(/\s+/g,' ');if(!name)return toast('اكتب اسم المعلم');
  const id=$('tfId').value;const data={name,spec:$('tfSpec').value.trim(),nid:$('tfNid').value.trim(),phone:$('tfPhone').value.trim(),start:$('tfStart').value||''};
  if(!id&&S.teachers.some(t=>t.name===name))return toast('المعلم موجود مسبقًا');
  if(id)Object.assign(teacherById(id),data);else S.teachers.push({id:uid(),...data});
  save();resetTForm();renderTeachers();toast('تم الحفظ');
}
function editTeacher(id){const t=teacherById(id);$('tfId').value=id;$('tfName').value=t.name;$('tfSpec').value=t.spec||'';$('tfNid').value=t.nid||'';$('tfPhone').value=t.phone||'';$('tfStart').value=t.start||'';$('tfTitle').textContent='تعديل: '+t.name;$('tfName').focus();window.scrollTo({top:0,behavior:'smooth'})}
function delTeacher(id){const t=teacherById(id);confirmBox('حذف معلم','سيتم حذف <b>'+esc(t.name)+'</b> وجميع سجلاته. لا يمكن التراجع.','حذف',()=>{S.teachers=S.teachers.filter(x=>x.id!==id);Object.keys(S.records).forEach(d=>{delete S.records[d][id];cleanDay(d)});save();renderTeachers();toast('تم الحذف')})}
function bulkTeachers(){
  const lines=$('tfBulk').value.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);let n=0;
  lines.forEach(l=>{const p=l.split(/\t|,|؛|;/).map(x=>x.trim());const name=(p[0]||'').replace(/\s+/g,' ');if(!name||/^(الاسم|اسم المعلم|م)$/.test(name)||S.teachers.some(t=>t.name===name))return;S.teachers.push({id:uid(),name,spec:p[1]||'',nid:p[2]||'',phone:p[3]||'',start:''});n++});
  save();$('tfBulk').value='';renderTeachers();toast('أُضيف '+n+' معلم');
}

/* ---------- import ---------- */
let IMP=null;
function loadXLSX(){return window.XLSX?Promise.resolve(window.XLSX):Promise.reject()}
function dateFromName(n){const m=normDigits(n).match(/(20\d{2})[_\-.\/](\d{1,2})[_\-.\/](\d{1,2})/);if(!m)return null;const mo=+m[2],d=+m[3];if(mo<1||mo>12||d<1||d>31)return null;return m[1]+'-'+pad(mo)+'-'+pad(d)}
async function readBook(f){const X=await loadXLSX();const wb=X.read(await f.arrayBuffer(),{type:'array',cellDates:false});return X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:true,defval:''})}
$('impFile').onchange=async e=>{
  const files=[...e.target.files];e.target.value='';if(!files.length)return;
  try{
    if(files.length===1){const rows=await readBook(files[0]);prepImport(rows);const d=dateFromName(files[0].name);if(d){$('impFixedDate').value=d;previewImport()}return}
    // عدة ملفات (ملف لكل يوم): استيراد مباشر بالأعمدة المكتشفة
    let tot={recs:0,added:0,days:new Set(),bad:[]};
    for(const f of files){const rows=await readBook(f);prepImport(rows,true);const d=dateFromName(f.name);if(d)$('impFixedDate').value=d;
      if($('map_date').value==='-1'&&!d){tot.bad.push(f.name);continue}
      const r=doImport(true);if(!r){tot.bad.push(f.name);continue}tot.recs+=r.recs;tot.added+=r.added;r.days.forEach(x=>tot.days.add(x))}
    $('impMapCard').style.display='none';IMP=null;importDone(tot.recs,tot.days,tot.added,tot.bad);
  }catch(err){modal('تعذّر قراءة الملف','تعذّرت قراءة الملف. تأكد أنه ملف Excel أو CSV سليم، أو افتحه وانسخ الجدول ثم استخدم «لصق من Excel».')}
};
function readPaste(){const t=$('impPaste').value.trim();if(!t)return toast('الصق الجدول أولاً');const rows=t.split(/\r?\n/).map(l=>l.split('\t'));prepImport(rows)}
const IMPF=[['name','اسم المعلم',/اسم|الموظف|المعلم|name/i],['nid','السجل المدني (اختياري)',/السجل|الهوية|هوية|سجل/i],['date','التاريخ',/تاريخ|اليوم|date/i],['tin','وقت الحضور',/حضور|دخول|البصمة|in|وصول/i],['tout','وقت الانصراف',/انصراف|خروج|out/i],['status','الحالة (اختياري)',/حالة|status/i],['lm','دقائق التأخر (اختياري)',/مدة التأخ|دقائق|التأخير|تأخير|التأخر|late/i]];
function prepImport(rows,silent){
  rows=rows.filter(r=>r.some(c=>String(c).trim()!==''));
  if(rows.length<2){if(!silent)toast('الجدول فارغ');return}
  // find header row = first row with >=2 text cells matching
  let h=0;for(let i=0;i<Math.min(8,rows.length);i++){const hits=rows[i].filter(c=>IMPF.some(f=>f[2].test(String(c)))).length;if(hits>=2){h=i;break}}
  const head=rows[h].map((c,i)=>String(c).trim()||('عمود '+(i+1)));
  IMP={head,rows:rows.slice(h+1)};
  const guess={};const pick=re=>head.findIndex((c,ix)=>re.test(c)&&!Object.values(guess).includes(ix));
  ['status','lm','nid','name','date','tin','tout'].forEach(k=>{const re=IMPF.find(f=>f[0]===k)[2];guess[k]=k==='date'&&pick(/تاريخ|date/i)>=0?pick(/تاريخ|date/i):pick(re)});
  if(guess.tin===guess.date)guess.tin=-1;
  $('impMap').innerHTML=IMPF.map(([k,l])=>`<label class="f">${l}<select id="map_${k}"><option value="-1">— لا يوجد —</option>${head.map((c,i)=>`<option value="${i}" ${guess[k]===i?'selected':''}>${esc(c)}</option>`).join('')}</select></label>`).join('');
  IMPF.forEach(([k])=>$('map_'+k).onchange=previewImport);$('impDateFmt').onchange=previewImport;$('impFixedDate').onchange=previewImport;if(!$('impFixedDate').value)$('impFixedDate').value=todayISO();
  if(!silent){$('impMapCard').style.display='block';previewImport()}
}
function excelDate(v){const d=new Date(Math.round((v-25569)*864e5));return d.getUTCFullYear()+'-'+pad(d.getUTCMonth()+1)+'-'+pad(d.getUTCDate())}
function normDigits(s){return String(s).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d))}
function parseDate(v,fmt){
  if(v===''||v==null)return null;
  if(typeof v==='number'&&v>20000&&v<80000)return excelDate(v);
  if(v instanceof Date)return isoOf(v);
  let s=normDigits(v).trim();const m=s.match(/(\d{1,4})[\/\-.](\d{1,2})[\/\-.](\d{1,4})/);if(!m)return null;
  let a=+m[1],b=+m[2],c=+m[3],y,mo,d;
  if(fmt==='ymd'||(fmt==='auto'&&m[1].length===4)){y=a;mo=b;d=c}
  else if(fmt==='mdy'){mo=a;d=b;y=c}
  else{d=a;mo=b;y=c;if(fmt==='auto'&&mo>12&&d<=12){[d,mo]=[mo,d]}}
  if(y<100)y+=2000;
  if(y<1600)return null; // hijri not supported here
  if(mo<1||mo>12||d<1||d>31)return null;
  return y+'-'+pad(mo)+'-'+pad(d);
}
function parseTime(v){
  if(v===''||v==null)return null;
  if(typeof v==='number'){const f=v%1;if(v>=0&&(v<1||f>0)){const m=Math.round(f*1440);return fromMin(m)}return null}
  let s=normDigits(v).trim();const m=s.match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*(ص|م|am|pm|AM|PM)?/);if(!m)return null;
  let h=+m[1];const mi=+m[2],ap=(m[3]||'').toLowerCase();if((ap==='م'||ap==='pm')&&h<12)h+=12;if((ap==='ص'||ap==='am')&&h===12)h=0;
  return pad(h)+':'+pad(mi);
}
function parseStatus(v){const s=String(v||'').trim();if(!s)return null;if(/غياب بعذر|عذر|استئذان/.test(s))return'excused';if(/غائب|غياب/.test(s))return'absent';if(/إجازة|اجازة/.test(s))return'leave';if(/انتداب|مهمة|مهمه/.test(s))return'mission';if(/متأخر|تأخر/.test(s))return'late';if(/حاضر|حضور/.test(s))return'present';return null}
function parseLM(v){if(v===''||v==null)return 0;if(typeof v==='number')return v<1?Math.round(v*1440):Math.round(v);const s=normDigits(v);const t=s.match(/(\d{1,2}):(\d{2})/);if(t)return (+t[1])*60+(+t[2]);let m=0;const h=s.match(/(\d+)\s*(س|ساعة|h)/);const n=s.match(/(\d+)\s*(د|دقيقة|دقائق|m)/);if(h)m+=(+h[1])*60;if(n)m+=+n[1];if(!h&&!n){const k=s.match(/\d+/);if(k)m=+k[0]}return m}
function mappedRows(){
  const g=k=>+$('map_'+k).value,fmt=$('impDateFmt').value;
  return IMP.rows.map(r=>{const name=g('name')>=0?String(r[g('name')]).trim().replace(/\s+/g,' '):'';const nid=g('nid')>=0?normDigits(String(r[g('nid')])).replace(/\D/g,''):'';return{name,nid,date:g('date')>=0?parseDate(r[g('date')],fmt):($('impFixedDate').value||null),lm:g('lm')>=0?parseLM(r[g('lm')]):0,tin:g('tin')>=0?parseTime(r[g('tin')]):null,tout:g('tout')>=0?parseTime(r[g('tout')]):null,status:g('status')>=0?parseStatus(r[g('status')]):null}}).filter(x=>x.name);
}
function previewImport(){
  const m=mappedRows();const ok=m.filter(x=>x.date);
  $('impPrev').innerHTML=`<thead><tr><th>الاسم</th><th>التاريخ</th><th>الحضور</th><th>الانصراف</th><th>الحالة</th><th>التأخر</th></tr></thead><tbody>`+m.slice(0,8).map(x=>`<tr><td>${esc(x.name)}</td><td>${x.date?gregS(x.date):'<span class="pill p-absent">غير مقروء</span>'}</td><td>${x.tin||'—'}</td><td>${x.tout||'—'}</td><td>${x.status?STATUS[x.status]:'—'}</td><td>${x.lm?dur(x.lm):'—'}</td></tr>`).join('')+`</tbody><tfoot><tr><td colspan="6" class="small">إجمالي الصفوف: ${m.length} · صالحة: ${ok.length} · أيام: ${new Set(ok.map(x=>x.date)).size} · معلمون: ${new Set(ok.map(x=>x.name)).size}</td></tr></tfoot>`;
}
function doImport(batch){
  const m=mappedRows().filter(x=>x.date);if(!m.length){if(!batch)toast('لا توجد صفوف صالحة — راجع عمود التاريخ وصيغته');return null}
  const keep=$('impMode').value==='keep',missAbs=$('impMissing').checked;let added=0,recs=0;const days=new Set();
  const byName={},byNid={};S.teachers.forEach(t=>{byName[t.name]=t;if(t.nid)byNid[t.nid]=t});
  m.forEach(x=>{let t=(x.nid&&byNid[x.nid])||byName[x.name];
    if(!t){t={id:uid(),name:x.name,spec:'',nid:x.nid||'',phone:'',start:''};S.teachers.push(t);byName[x.name]=t;if(x.nid)byNid[x.nid]=t;added++}
    else if(x.nid&&!t.nid){t.nid=x.nid;byNid[x.nid]=t}
    const rec=S.records[x.date]||(S.records[x.date]={});days.add(x.date);
    if(keep&&rec[t.id])return;
    const prev=rec[t.id];
    const r={s:x.status||(x.tin?'present':(x.lm?'late':(x.tout?'present':'absent')))};
    if(x.lm&&!x.tin&&(r.s==='late'||r.s==='present')){r.s='late';r.lm=x.lm}
    if(x.tin)r.t=prev&&prev.t&&prev.t<x.tin&&!keep?prev.t:x.tin; // أبكر بصمة
    if(x.tout)r.o=x.tout;
    if(!x.tin&&x.tout&&!x.status&&!x.lm)r.n='لا توجد بصمة حضور';
    if(r.t){r.s=evalRec(t,r).status}
    rec[t.id]=r;recs++;
  });
  if(missAbs)days.forEach(d=>{const rec=S.records[d];S.teachers.forEach(t=>{if(!rec[t.id]){rec[t.id]={s:'absent',n:'غير مسجّل في كشف حضوري'};recs++}})});
  save();
  if(batch)return{recs,added,days};
  $('impMapCard').style.display='none';IMP=null;importDone(recs,days,added,[]);
}
function importDone(recs,days,added,bad){
  const ds=[...days].sort();
  modal('تم الاستيراد',`تم استيراد <b>${recs}</b> سجل لعدد <b>${days.size}</b> يوم، وأُضيف <b>${added}</b> معلم جديد.${bad.length?'<br><span class="small">لم تُقرأ هذه الملفات (لا يوجد تاريخ في الاسم أو الجدول): '+bad.map(esc).join('، ')+'</span>':''}`,[{t:'عرض الإحصائيات',f:()=>{if(ds.length)RANGES.stats=[ds[0],ds[ds.length-1]];go('stats')}},{t:'إغلاق',c:'ghost'}]);
}

/* ---------- settings ---------- */
function renderSettings(){
  const s=S.settings;$('stDept').value=s.dept;$('stSchool').value=s.school;$('stPrincipal').value=s.principal;$('stDeputy').value=s.deputy;$('stStart').value=s.start;$('stEnd').value=s.end;$('stGrace').value=s.grace;$('stHours').value=s.hours;$('stThr').value=s.thr;
  $('stWeekend').innerHTML=DAYS.map((d,i)=>`<button class="chip ${s.weekend.includes(i)?'on':''}" data-i="${i}">${d}</button>`).join('');
  $('stWeekend').querySelectorAll('.chip').forEach(c=>c.onclick=()=>c.classList.toggle('on'));
  const n=Object.values(S.records).reduce((a,b)=>a+Object.keys(b).length,0);
  $('stInfo').textContent=`المحفوظ: ${S.teachers.length} معلم · ${Object.keys(S.records).length} يوم · ${n} سجل`;
}
function saveSettings(){
  const s=S.settings;s.dept=$('stDept').value.trim();s.school=$('stSchool').value.trim();s.principal=$('stPrincipal').value.trim();s.deputy=$('stDeputy').value.trim();
  s.start=$('stStart').value||'06:45';s.end=$('stEnd').value||'12:45';s.grace=Math.max(0,+$('stGrace').value||0);s.hours=Math.max(1,+$('stHours').value||7);s.thr=Math.max(1,+$('stThr').value||3);
  s.weekend=[...$('stWeekend').querySelectorAll('.chip.on')].map(c=>+c.dataset.i);
  save();renderHeader();toast('تم حفظ الإعدادات');
}
function exportJSON(){const b=new Blob([JSON.stringify(S,null,1)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='منضبط-نسخة-'+todayISO()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);toast('تم تصدير النسخة')}
$('impJSON').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const d=JSON.parse(await f.text());if(!d.teachers||!d.records)throw 0;confirmBox('استعادة نسخة',`ستُستبدل البيانات الحالية بالنسخة (${d.teachers.length} معلم، ${Object.keys(d.records).length} يوم).`,'استعادة',()=>{const df=defaults();d.settings=Object.assign(df.settings,d.settings||{});S=d;save();renderHeader();renderSettings();toast('تمت الاستعادة')})}catch(err){modal('ملف غير صالح','الملف ليس نسخة احتياطية من منضبط.')}e.target.value=''};
function askWipe(){confirmBox('مسح جميع البيانات','سيتم حذف جميع المعلمين والسجلات والإعدادات من هذا المتصفح نهائيًا. ننصح بتصدير نسخة احتياطية أولاً.','مسح الكل',()=>{S=defaults();save();renderHeader();renderSettings();toast('تم مسح البيانات')})}

/* ---------- Excel export ---------- */
async function exportStatsXlsx(){
  const{f,t,st}=statsData();
  const rows=[['#','المعلم','التخصص','أيام مسجلة','حضور بالوقت','مرات التأخر','مجموع التأخر (دقيقة)','مجموع التأخر','متوسط التأخر (دقيقة)','غياب','إجازة','غياب بعذر','مهمة','خروج مبكر','دقائق الخروج المبكر','نسبة الانضباط %']];
  st.forEach((x,i)=>rows.push([i+1,x.t.name,x.t.spec||'',x.days,x.present,x.late,x.lateMin,dur(x.lateMin),x.late?Math.round(x.lateMin/x.late):0,x.absent,x.leave,x.excused,x.mission,x.early,x.earlyMin,x.rate??'']));
  const det=[['المعلم','اليوم','التاريخ الهجري','التاريخ الميلادي','الحالة','وقت الحضور','دقائق التأخر','وقت الانصراف','دقائق الخروج المبكر','ملاحظة']];
  st.forEach(x=>x.items.forEach(i=>det.push([x.t.name,dayName(i.d),hijriS(i.d),i.d,STATUS[i.e.status],i.r.t||'',i.e.late||0,i.r.o||'',i.e.early||0,i.r.n||''])));
  try{const X=await loadXLSX();const wb=X.utils.book_new();
    const a=X.utils.aoa_to_sheet([[S.settings.school||'منضبط'],['إحصائية دوام المعلمين '+periodText(f,t)],[],...rows]);a['!cols']=[{wch:4},{wch:28},{wch:14},...Array(13).fill({wch:12})];
    const b=X.utils.aoa_to_sheet(det);b['!cols']=[{wch:28},{wch:10},{wch:12},{wch:12},{wch:12},{wch:10},{wch:10},{wch:10},{wch:10},{wch:24}];
    wb.Workbook={Views:[{RTL:true}]};X.utils.book_append_sheet(wb,a,'الإحصائية');X.utils.book_append_sheet(wb,b,'السجل التفصيلي');
    X.writeFile(wb,'إحصائية-المعلمين-'+f+'_'+t+'.xlsx');toast('تم التصدير');
  }catch(e){ // fallback CSV
    const csv='﻿'+rows.map(r=>r.map(c=>'"'+String(c).replace(/"/g,'""')+'"').join(',')).join('\r\n');
    const bl=new Blob([csv],{type:'text/csv'});const a=document.createElement('a');a.href=URL.createObjectURL(bl);a.download='إحصائية-المعلمين.csv';a.click();toast('صُدّر الملف بصيغة CSV');
  }
}

/* ---------- printing ---------- */
function pHead(title,period){
  const s=S.settings,t=todayISO();
  return `<div class="ph"><div class="r">المملكة العربية السعودية<br>وزارة التعليم<br>${esc(s.dept||'إدارة التعليم')}<br>${esc(s.school||'المدرسة')}</div>
  <div class="m"><svg width="58" height="58" viewBox="0 0 24 24" fill="none" stroke="#15445a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="M8 15l2.5 2.5L16 13"/></svg></div>
  <div class="l">التاريخ: ${hijri(t)}<br>الموافق: ${gregS(t)}م<br>المرفقات: ـــــــ</div></div>
  <div class="ptitle">${title}</div>${period?`<div class="pperiod">${period}</div>`:''}`;
}
function pSign(three){const s=S.settings;return three?`<div class="sign three"><div>المعلم<br>الاسم: ............................<br>التوقيع: ..........................</div><div>وكيل شؤون المعلمين<br>${esc(s.deputy||'............................')}<br>التوقيع: ..........................</div><div>مدير المدرسة<br>${esc(s.principal||'............................')}<br>التوقيع: ..........................</div></div>`:`<div class="sign"><div>وكيل شؤون المعلمين<br>${esc(s.deputy||'............................')}<br>التوقيع: ..........................</div><div>مدير المدرسة<br>${esc(s.principal||'............................')}<br>التوقيع: ..........................</div></div>`}
const pFoot=()=>`<div class="pfoot">طُبع من «منضبط» — إعداد أ. فهد الشيخي</div>`;
function doPrint(html){$('printArea').innerHTML=html;setTimeout(()=>window.print(),80)}
function printStats(){
  const{f,t,st}=statsData();const sum=k=>st.reduce((a,b)=>a+b[k],0);
  const rows=[...st].sort((a,b)=>b.lateMin-a.lateMin||a.t.name.localeCompare(b.t.name,'ar'));
  doPrint(`<div class="pdoc">${pHead('الإحصائية العامة لدوام المعلمين'+($('sSpec').value?' — '+esc($('sSpec').value):''),periodText(f,t))}
  <div class="kpis">${kpi(recordedDates(f,t).length,'أيام مسجلة','blue')}${kpi(sum('late'),'حالات تأخر','orange')}${kpi(dur(sum('lateMin')),'مجموع التأخر','orange')}${kpi(sum('absent'),'أيام غياب','red')}</div>
  <table class="t"><thead><tr><th>#</th><th>اسم المعلم</th><th>التخصص</th><th>أيام</th><th>مرات التأخر</th><th>مجموع التأخر</th><th>غياب</th><th>إجازة</th><th>بعذر</th><th>مهمة</th><th>خروج مبكر</th><th>الانضباط</th></tr></thead><tbody>
  ${rows.map((x,i)=>`<tr><td class="num">${i+1}</td><td>${esc(x.t.name)}</td><td>${esc(x.t.spec||'')}</td><td class="num">${x.days}</td><td class="num">${x.late||'—'}</td><td class="num">${x.lateMin?dur(x.lateMin):'—'}</td><td class="num">${x.absent||'—'}</td><td class="num">${x.leave||'—'}</td><td class="num">${x.excused||'—'}</td><td class="num">${x.mission||'—'}</td><td class="num">${x.early||'—'}</td><td class="num">${x.rate==null?'—':x.rate+'%'}</td></tr>`).join('')}
  </tbody><tfoot><tr><th colspan="4">المجموع</th><th class="num">${sum('late')}</th><th class="num">${dur(sum('lateMin'))}</th><th class="num">${sum('absent')}</th><th class="num">${sum('leave')}</th><th class="num">${sum('excused')}</th><th class="num">${sum('mission')}</th><th class="num">${sum('early')}</th><th></th></tr></tfoot></table>
  ${pSign()}${pFoot()}</div>`);
}
function printLateList(){
  const{f,t,st}=statsData();const rows=st.filter(x=>x.late).sort((a,b)=>b.lateMin-a.lateMin);
  if(!rows.length)return toast('لا يوجد متأخرون في هذه الفترة');
  doPrint(`<div class="pdoc">${pHead('كشف المعلمين المتأخرين',periodText(f,t))}
  <table class="t"><thead><tr><th>#</th><th>اسم المعلم</th><th>التخصص</th><th>مرات التأخر</th><th>مجموع التأخر</th><th>ما يعادله (أيام عمل)</th><th>أيام التأخر</th></tr></thead><tbody>
  ${rows.map((x,i)=>`<tr><td class="num">${i+1}</td><td>${esc(x.t.name)}</td><td>${esc(x.t.spec||'')}</td><td class="num">${x.late}</td><td class="num">${dur(x.lateMin)}</td><td class="num">${x.dayEq.toFixed(2)}</td><td style="font-size:11px">${x.lateDays.map(d=>hijriS(d)).join('، ')}</td></tr>`).join('')}
  </tbody></table>${pSign()}${pFoot()}</div>`);
}
function teacherPrintDoc(o,f,t){return `<div class="pdoc">${pHead('تقرير دوام معلم',periodText(f,t))}${teacherReportHTML(o,f,t,true)}${pSign(true)}${pFoot()}</div>`}
function printTeacher(){const t=teacherById(curT);if(!t)return;const[f,to]=RANGES.teacher;doPrint(teacherPrintDoc(teacherStats(t,f,to),f,to))}
function printAllTeachers(){const{f,t,st}=statsData();if(!st.length)return toast('لا يوجد معلمون');doPrint(st.map(o=>teacherPrintDoc(o,f,t)).join(''))}
function printNotice(){
  const t=teacherById(curT);if(!t)return;const[f,to]=RANGES.teacher;const o=teacherStats(t,f,to);
  if(!o.late)return toast('لا يوجد تأخر لهذا المعلم في الفترة المحددة');
  const s=S.settings;
  const lateItems=o.items.filter(i=>i.e.status==='late');
  doPrint(`<div class="pdoc">${pHead('نموذج تنبيه على التأخر عن بداية الدوام',periodText(f,to))}
  <div class="box">المكرم المعلم/ <b>${esc(t.name)}</b> &nbsp; التخصص: ${esc(t.spec||'.............')} &nbsp; السجل: ${esc(t.nid||'.............')}<br>
  السلام عليكم ورحمة الله وبركاته، وبعد:<br>
  فقد لوحظ تأخركم عن بداية الدوام الرسمي (${s.start}) خلال الفترة المذكورة أعلاه <b>${o.late}</b> ${o.late>=3&&o.late<=10?"مرات":"مرة"}، بمجموع <b>${dur(o.lateMin)}</b> (ما يعادل ${o.dayEq.toFixed(2)} يوم عمل)، وذلك وفق البيان التالي:</div>
  <table class="t"><thead><tr><th>#</th><th>اليوم</th><th>التاريخ الهجري</th><th>الميلادي</th><th>وقت الحضور</th><th>مدة التأخر</th></tr></thead><tbody>
  ${lateItems.map((i,n)=>`<tr><td class="num">${n+1}</td><td>${dayName(i.d)}</td><td>${hijriS(i.d)}</td><td>${gregS(i.d)}</td><td class="num">${i.r.t||'—'}</td><td class="num">${dur(i.e.late)}</td></tr>`).join('')}
  </tbody><tfoot><tr><th colspan="5">المجموع</th><th class="num">${dur(o.lateMin)}</th></tr></tfoot></table>
  <div class="box">نأمل منكم إيضاح أسباب التأخر، والحرص على الانضباط في الحضور مستقبلاً.<br><br>
  <b>إفادة المعلم:</b><br>.........................................................................................................................................<br>.........................................................................................................................................<br>
  <b>رأي مدير المدرسة:</b> &nbsp; ☐ العذر مقبول &nbsp; ☐ العذر غير مقبول ويُحسم ما يعادل مدة التأخر &nbsp; ☐ يُكتفى بالتنبيه</div>
  ${pSign(true)}${pFoot()}</div>`);
}
function printDaily(){
  const rec=S.records[curDay]||{};const ts=sortedTeachers();
  doPrint(`<div class="pdoc">${pHead('كشف الحضور اليومي للمعلمين',periodText(curDay,curDay))}
  <table class="t"><thead><tr><th>#</th><th>اسم المعلم</th><th>التخصص</th><th>الحالة</th><th>وقت الحضور</th><th>التأخر</th><th>وقت الانصراف</th><th>ملاحظة</th><th>التوقيع</th></tr></thead><tbody>
  ${ts.map((t,i)=>{const r=rec[t.id];const e=evalRec(t,r);return `<tr><td class="num">${i+1}</td><td>${esc(t.name)}</td><td>${esc(t.spec||'')}</td><td>${e?`<span class="pill p-${e.status}">${STATUS[e.status]}</span>`:''}</td><td class="num">${r&&r.t||''}</td><td class="num">${e&&e.late?dur(e.late):''}</td><td class="num">${r&&r.o||''}</td><td>${esc(r&&r.n||'')}</td><td style="width:90px"></td></tr>`}).join('')}
  </tbody></table>${pSign()}${pFoot()}</div>`);
}
function printTeacherList(){
  const ts=sortedTeachers();
  doPrint(`<div class="pdoc">${pHead('بيان بأسماء المعلمين','عدد المعلمين: '+ts.length)}
  <table class="t"><thead><tr><th>#</th><th>اسم المعلم</th><th>التخصص</th><th>السجل</th><th>الجوال</th></tr></thead><tbody>${ts.map((t,i)=>`<tr><td class="num">${i+1}</td><td>${esc(t.name)}</td><td>${esc(t.spec||'')}</td><td>${esc(t.nid||'')}</td><td>${esc(t.phone||'')}</td></tr>`).join('')}</tbody></table>${pSign()}${pFoot()}</div>`);
}

/* ---------- demo ---------- */
function loadDemo(){
  const run=()=>{
    const names=[['عبدالله محمد الغامدي','رياضيات'],['خالد سعد القحطاني','علوم'],['فيصل أحمد الزهراني','لغة عربية'],['سلطان علي الشهري','لغة إنجليزية'],['ماجد عبدالرحمن العتيبي','اجتماعيات'],['تركي حمد الحربي','تربية إسلامية'],['نايف ناصر الدوسري','رياضيات'],['بندر فهد المالكي','علوم'],['ياسر صالح العمري','تربية بدنية'],['عمر يوسف السبيعي','حاسب آلي'],['مشاري إبراهيم الشمري','لغة عربية'],['سعود عبدالعزيز المطيري','فنية']];
    S=defaults();S.settings.school='مدرسة تجريبية';S.settings.dept='إدارة التعليم';S.settings.principal='أ. مدير المدرسة';S.settings.deputy='أ. وكيل شؤون المعلمين';
    S.teachers=names.map(([n,s])=>({id:uid(),name:n,spec:s,nid:'',phone:'',start:''}));
    const prof=S.teachers.map((t,i)=>({p:[0.04,0.25,0.08,0.4,0.02,0.12,0.06,0.18,0.3,0.05,0.1,0.15][i]}));
    let d=addDays(todayISO(),-45);const end=todayISO();let seed=7;const rnd=()=>{seed=(seed*9301+49297)%233280;return seed/233280};
    while(d<=end){if(!S.settings.weekend.includes(parseISO(d).getDay())){const rec={};S.teachers.forEach((t,i)=>{const x=rnd();let r;
      if(x<0.025)r={s:'absent'};else if(x<0.045)r={s:'leave'};else if(x<0.055)r={s:'excused',n:'مراجعة طبية'};else if(x<0.06)r={s:'mission',n:'دورة تدريبية'};
      else if(rnd()<prof[i].p){r={s:'late',t:fromMin(toMin(S.settings.start)+Math.round(3+rnd()*(rnd()<0.2?75:28)))}}
      else r={s:'present',t:fromMin(toMin(S.settings.start)-Math.round(rnd()*20))};
      if(r.t&&rnd()<0.05)r.o=fromMin(toMin(S.settings.end)-Math.round(10+rnd()*60));
      if(r.t)r.s=evalRec(t,r).status;rec[t.id]=r});S.records[d]=rec}d=addDays(d,1)}
    save();renderHeader();go('dash');toast('تم تحميل بيانات تجريبية');
  };
  if(S.teachers.length)confirmBox('بيانات تجريبية','سيتم استبدال بياناتك الحالية ببيانات تجريبية.','متابعة',run);else run();
}

/* ---------- init ---------- */
rangeBox('sRangeBox','stats',renderStats);
renderHeader();renderDash();
document.addEventListener('keydown',e=>{if(e.key==='Escape')$('modal').classList.remove('show')});
window.addEventListener('afterprint',()=>{$('printArea').innerHTML=''});

/* ---------- action dispatcher (extension CSP: no inline handlers) ---------- */
function showPaste(){document.getElementById('impPasteBox').style.display='block'}
document.addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(!el)return;e.preventDefault();
  el.dataset.act.split(';').map(x=>x.trim()).filter(x=>x&&x!=='return false').forEach(st=>{const m=st.match(/^(\w+)\((.*)\)$/);if(!m||typeof window[m[1]]!=='function')return;const args=[...m[2].matchAll(/'([^']*)'/g)].map(x=>x[1]);window[m[1]](...args)})});

/* ---------- bookmarklet: استقبال جدول من صفحة حضوري ---------- */
const BOOKMARKLET='javascript:'+encodeURIComponent("(function(){var T='https://falkalil.github.io/mundabit/?from=bm',O='https://falkalil.github.io';function tx(x){return (x.innerText||x.textContent||'').replace(/\\s+/g,' ').trim()}function grab(d,out){try{d.querySelectorAll('table').forEach(function(t){var r=[];t.querySelectorAll('tr').forEach(function(tr){var c=[].map.call(tr.querySelectorAll('th,td'),tx);if(c.some(Boolean))r.push(c)});if(r.length>1)out.push(r)});d.querySelectorAll('[role=grid],[role=table]').forEach(function(g){if(g.tagName=='TABLE')return;var r=[];g.querySelectorAll('[role=row]').forEach(function(w){var c=[].map.call(w.querySelectorAll('[role=gridcell],[role=cell],[role=columnheader]'),tx);if(c.some(Boolean))r.push(c)});if(r.length>1)out.push(r)});d.querySelectorAll('iframe').forEach(function(f){try{grab(f.contentDocument,out)}catch(e){}});}catch(e){}}var ts=[];grab(document,ts);if(!ts.length){alert('منضبط: لم أجد جدولاً في هذه الصفحة.\\nافتح صفحة التقرير التي يظهر فيها جدول الحضور ثم اضغط الزر مرة أخرى.');return}ts.sort(function(a,b){return b.length-a.length});var best=ts[0],h=best[0].join('|');ts.slice(1).forEach(function(t){if(t[0].join('|')==h)best=best.concat(t.slice(1))});var dm=(document.body.innerText.match(/\\b(\\d{4}[\\/-]\\d{1,2}[\\/-]\\d{1,2}|\\d{1,2}[\\/-]\\d{1,2}[\\/-]\\d{4})\\b/)||[])[1]||'';var w=window.open(T,'mundabit');if(!w){alert('منضبط: اسمح بالنوافذ المنبثقة لهذا الموقع ثم أعد المحاولة.');return}var sent=0;function on(e){if(e.source===w&&e.data&&e.data.type=='mundabit-ready'&&!sent){sent=1;w.postMessage({type:'mundabit-import',rows:best,date:dm,src:location.hostname},O);removeEventListener('message',on)}}addEventListener('message',on);setTimeout(function(){if(!sent)alert('منضبط: لم تكتمل عملية الإرسال. تأكد من الاتصال بالإنترنت ثم أعد المحاولة.')},20000);})();");
(function(){const a=$('bmLink');if(a){a.setAttribute('href',BOOKMARKLET);a.addEventListener('click',e=>{e.preventDefault();toast('اسحب هذا الزر إلى شريط الإشارات المرجعية في الأعلى')})}
  const c=$('bmCopy');if(c)c.addEventListener('click',()=>{navigator.clipboard&&navigator.clipboard.writeText(BOOKMARKLET).then(()=>toast('تم النسخ'),()=>toast('تعذّر النسخ'))})})();
window.addEventListener('message',e=>{const d=e.data;if(!d||d.type!=='mundabit-import'||!Array.isArray(d.rows))return;
  const rows=d.rows.slice(0,20000).map(r=>Array.isArray(r)?r.slice(0,60).map(c=>String(c==null?'':c).slice(0,300)):[]);
  go('import');prepImport(rows);
  if(d.date){const iso=parseDate(String(d.date),'auto');if(iso){$('impFixedDate').value=iso;previewImport()}}
  toast('وصل '+Math.max(0,rows.length-1)+' صف من '+String(d.src||'الصفحة').slice(0,60)+' — راجع الأعمدة ثم اضغط «استيراد»');
});
if(window.opener&&/from=bm/.test(location.search)){try{window.opener.postMessage({type:'mundabit-ready'},'*')}catch(e){}}
