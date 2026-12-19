// يحوّل جدول الأشخاص (من Excel) إلى بيانات الشجرة family.json
(function(root){
function str(v){return v===null||v===undefined?'':String(v).trim()}
function convert(people, review){
  var errs=[], warns=[], P={}, list=[], maxId=0;
  people.forEach(function(r){var n=parseInt(r['الرقم']);if(n>maxId)maxId=n});
  people.forEach(function(r,i){
    var name=str(r['الاسم']); if(!name&&!str(r['الرقم'])) return;
    var id=parseInt(r['الرقم']); if(!id){id=++maxId; warns.push('صف '+(i+2)+' ('+name+'): ما له رقم، أعطيته الرقم '+id)}
    if(P[id]){errs.push('الرقم '+id+' مكرر ('+name+')');return}
    if(!name){errs.push('الرقم '+id+' بدون اسم');return}
    var g=str(r['الجنس']); g=g==='ذكر'?'m':g==='أنثى'?'f':'';
    var f=parseInt(r['رقم الأب'])||null, m=parseInt(r['رقم الأم'])||null;
    var sp=(str(r['أرقام الأزواج']).match(/\d+/g)||[]).map(Number);
    var d=str(r['متوفى']); d=(d==='نعم'||d==='1'||d==='yes')?1:0;
    var p={id:id,n:name,g:g,f:f,m:m,sp:sp,k:[],d:d,dn:str(r['ملاحظة الوفاة']),note:str(r['ملاحظات']),place:str(r['المكان']),member:0,anon:name.indexOf('بدون اسم')>-1?1:0,fl:'',src:str(r['المصدر في الملف الأصلي'])};
    var by=str(r['سنة الميلاد']); if(by)p.by=by;
    var ph=str(r['ملف الصورة']); if(ph)p.photo=ph;
    var ord=parseInt(str(r['الترتيب']));if(ord>0)p.o=ord;
    var rtv=str(r['أصل مستقل']);if(rtv==='نعم'||rtv==='1'||rtv==='yes')p.rt=1;
    var rvv=str(r['تمت المراجعة']); if(rvv==='نعم'||rvv==='1')p.rv=1; else if(rvv==='الفرع'||rvv==='الفرع كله'){p.rv=1;p._rvb=1}
    P[id]=p; list.push(p);
  });
  (review||[]).forEach(function(r){var id=parseInt(r['الرقم']);if(P[id])P[id].fl=str(r['سبب المراجعة'])});
  if(!P[1]) errs.push('لازم يكون فيه شخص رقمه 1 (جذر الشجرة)');
  list.forEach(function(p){
    if(p.f&&!P[p.f]){errs.push(p.n+' (رقم '+p.id+'): رقم الأب '+p.f+' غير موجود');p.f=null}
    if(p.m&&!P[p.m]){errs.push(p.n+' (رقم '+p.id+'): رقم الأم '+p.m+' غير موجود');p.m=null}
    p.sp=p.sp.filter(function(s){if(s===p.id){errs.push(p.n+': مكتوب زوج لنفسه');return false}if(!P[s]){errs.push(p.n+' (رقم '+p.id+'): رقم الزوج/ة '+s+' غير موجود');return false}return true});
    if(p.f&&p.f===p.id)errs.push(p.n+': أبوه نفسه');
  });
  // الأزواج متبادلة
  list.forEach(function(p){p.sp.forEach(function(s){var q=P[s];if(q.sp.indexOf(p.id)<0){q.sp.push(p.id);warns.push('أضفت '+p.n+' (رقم '+p.id+') كزوج/ة لـ '+q.n+' لأن العلاقة كانت من جهة واحدة')}})});
  // الأبناء
  list.forEach(function(p){[p.f,p.m].forEach(function(x){if(x&&P[x]&&P[x].k.indexOf(p.id)<0)P[x].k.push(p.id)})});
  list.forEach(function(p){p.k.sort(function(a,b){return ((P[a].o||1e9)-(P[b].o||1e9))||(a-b)})});
  // ترتيب مكرر بين أبناء نفس الأب (أو الأم إذا الأب غير معروف)
  var og={};
  list.forEach(function(p){if(!p.o)return;var key=p.f?'f'+p.f:(p.m?'m'+p.m:'');if(!key)return;(og[key]=og[key]||{});(og[key][p.o]=og[key][p.o]||[]).push(p.n)});
  Object.keys(og).forEach(function(k){Object.keys(og[k]).forEach(function(o){var a=og[k][o];if(a.length>1)warns.push('ترتيب '+o+' مكرر بين أبناء نفس الأب: '+a.join('، '))})});
  // منع الدوران ثم تحديد أبناء العائلة (النازلين من الجذر)
  var st=[], seen={}; 
  list.forEach(function(p){if(p.rt&&(p.f||p.m)){warns.push(p.n+' (رقم '+p.id+'): له أب أو أم، فتجاهلت علامة «أصل مستقل»');delete p.rt}});
  if(P[1]){st.push(1)}
  list.forEach(function(p){if(p.rt&&p.id!==1)st.push(p.id)});
  while(st.length){var x=st.pop();if(seen[x])continue;seen[x]=1;P[x].member=1;P[x].k.forEach(function(c){st.push(c)})}
  list.forEach(function(p){
    var a=p,n=0;while(a&&a.f&&n<200){a=P[a.f];n++}
    if(n>=200)errs.push(p.n+' (رقم '+p.id+'): سلسلة الآباء فيها دوران');
  });
  list.forEach(function(p){if(!p.member&&!p.sp.some(function(s){return P[s].member}))warns.push(p.n+' (رقم '+p.id+'): غير مرتبط بالشجرة (لا أب ولا زوج/ة من العائلة)')});
  // «الفرع»: يعلّم الشخص وكل نسله وأزواجهم كمراجَعين
  list.forEach(function(p){if(p._rvb){var st=[p.id],sn={};while(st.length){var x=st.pop();if(sn[x])continue;sn[x]=1;var q=P[x];q.rv=1;q.sp.forEach(function(sid){P[sid].rv=1});q.k.forEach(function(c){st.push(c)})}}});
  list.forEach(function(p){delete p._rvb});
  list.sort(function(a,b){return a.id-b.id});
  var out='[\n'+list.map(function(p){return JSON.stringify(p)}).join(',\n')+'\n]';
  return {json:out,count:list.length,members:list.filter(function(p){return p.member}).length,errors:errs,warnings:warns};
}
root.convertFamily=convert;
if(typeof module!=='undefined')module.exports=convert;
})(typeof window!=='undefined'?window:globalThis);
