(function(){
var T='https://falkalil.github.io/mundabit/?from=bm',O='https://falkalil.github.io';
function tx(x){return (x.innerText||x.textContent||'').replace(/\s+/g,' ').trim()}
function grab(d,out){try{
d.querySelectorAll('table').forEach(function(t){var r=[];t.querySelectorAll('tr').forEach(function(tr){var c=[].map.call(tr.querySelectorAll('th,td'),tx);if(c.some(Boolean))r.push(c)});if(r.length>1)out.push(r)});
d.querySelectorAll('[role=grid],[role=table]').forEach(function(g){if(g.tagName=='TABLE')return;var r=[];g.querySelectorAll('[role=row]').forEach(function(w){var c=[].map.call(w.querySelectorAll('[role=gridcell],[role=cell],[role=columnheader]'),tx);if(c.some(Boolean))r.push(c)});if(r.length>1)out.push(r)});
d.querySelectorAll('iframe').forEach(function(f){try{grab(f.contentDocument,out)}catch(e){}});
}catch(e){}}
var ts=[];grab(document,ts);
if(!ts.length){alert('منضبط: لم أجد جدولاً في هذه الصفحة.\nافتح صفحة التقرير التي يظهر فيها جدول الحضور ثم اضغط الزر مرة أخرى.');return}
ts.sort(function(a,b){return b.length-a.length});var best=ts[0],h=best[0].join('|');
ts.slice(1).forEach(function(t){if(t[0].join('|')==h)best=best.concat(t.slice(1))});
var dm=(document.body.innerText.match(/\b(\d{4}[\/-]\d{1,2}[\/-]\d{1,2}|\d{1,2}[\/-]\d{1,2}[\/-]\d{4})\b/)||[])[1]||'';
var w=window.open(T,'mundabit');
if(!w){alert('منضبط: اسمح بالنوافذ المنبثقة لهذا الموقع ثم أعد المحاولة.');return}
var sent=0;function on(e){if(e.source===w&&e.data&&e.data.type=='mundabit-ready'&&!sent){sent=1;w.postMessage({type:'mundabit-import',rows:best,date:dm,src:location.hostname},O);removeEventListener('message',on)}}
addEventListener('message',on);
setTimeout(function(){if(!sent)alert('منضبط: لم تكتمل عملية الإرسال. تأكد من الاتصال بالإنترنت ثم أعد المحاولة.')},20000);
})();
