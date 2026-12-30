'use strict';
const $=s=>document.querySelector(s);
const el=(tag,text,cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls});
const course=window.course;
const qs=course?.questions?.length?course.questions:window.examples;
const demo=qs===window.examples;
const key='spi:v1:'+(demo?'demo':course.id);
let db={};
try{db=JSON.parse(localStorage.getItem(key)||'{}')}catch{$('#warn').hidden=false}
function save(){
 try{localStorage.setItem(key,JSON.stringify(db))}catch{$('#warn').hidden=false}
}
let index=Math.max(0,qs.findIndex(q=>q.id===(location.hash.slice(1)||db.last)));
let round=null;
let q,selected,graded,seconds,paused,filter=0;
const state=item=>db[item.id]??={};
const letters='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const time=t=>[Math.floor(t/60),t%60].map(v=>String(v).padStart(2,'0')).join(':');
const result=item=>state(item).correct;
function list(){
 const done=qs.filter(i=>result(i)!=null).length;
 $('#score').textContent='回答 '+done+' / '+qs.length+'　正解 '+qs.filter(result).length;
 $('progress').max=qs.length;
 $('progress').value=done;
 $('#label').textContent=demo?'自作例題':'教科書演習';
 const box=$('#list');
 box.replaceChildren();
 document.querySelectorAll('nav button').forEach((b,i)=>{
  b.classList.toggle('active',filter===i);
  b.onclick=()=>{filter=i;list()};
 });
 const query=$('input').value.trim().toLowerCase();
 const items=qs.filter(i=>[i.subject,i.title,i.question,i.passage,i.page].join(' ').toLowerCase().includes(query)
   && (!filter||(filter===1?result(i)==null:state(i).flag||result(i)===false)));
 for(const subject of new Set(items.map(i=>i.subject))){
  box.append(el('h3',subject));
  for(const item of items.filter(i=>i.subject===subject)){
   const n=qs.indexOf(item),b=el('button',String(n+1).padStart(2,'0')+'　'+item.title,item===q?'active':'');
   b.append(el('span',(state(item).flag?'★ ':'')+(result(item)==null?'':result(item)?'○':'×')));
   b.onclick=()=>{if(n!==index){round=null;show(n)}drawer(false)};
   box.append(b);
  }
 }
 if(!items.length)box.append(el('p',filter===2?'間違えた問題と★を付けた問題がここに並びます。':'該当する問題はありません。'));
}
function clock(){
 $('#timer').textContent=(paused?'▶ ':'Ⅱ ')+time(seconds)+' / '+time(q.seconds||90);
}
setInterval(()=>{if(!paused&&!document.hidden&&!$('dialog').open){seconds++;clock()}},1000);
$('#timer').onclick=()=>{if(!graded){paused=!paused;clock()}};
function star(){
 $('#flag').textContent=state(q).flag?'★ 復習':'☆ 復習';
 $('#flag').classList.toggle('active',!!state(q).flag);
}
$('#flag').onclick=()=>{state(q).flag=!state(q).flag;save();star();list()};
function adjacent(step){return round?round[round.indexOf(index)+step]:qs[index+step]?index+step:undefined}
function show(n,retry=false){
 index=n;q=qs[n];db.last=q.id;save();
 history.replaceState(null,'','#'+q.id);
 const st=state(q);
 graded=!retry&&st.correct!=null;
 selected=graded?st.choice:null;
 paused=graded;seconds=graded?st.seconds:0;
 $('#num').textContent='問 '+(n+1)+' / '+qs.length;
 $('#prev').disabled=adjacent(-1)==null;
 $('#notes').open=false;
 $('textarea').value=st.note||'';
 const a=$('article');
 a.replaceChildren(el('small',q.subject+'　/　'+q.title+(demo?'　·　自作例題':'　p.'+q.page)),el('h1',q.question));
 if(q.passage)a.append(el('blockquote',q.passage));
 if(q.image)a.append(Object.assign(el('img',''),{src:q.image,alt:q.alt||'問題の図'}));
 q.options.forEach((opt,i)=>{
  const b=el('button','','option');
  b.append(el('strong',letters[i]),el('span',opt));
  b.onclick=()=>{selected=i;paint()};
  a.append(b);
 });
 if(q.hint){
  const hint=el('details','');
  hint.append(el('summary','ヒント'),el('p',q.hint));a.append(hint);
 }
 a.append(el('div','','feedback'));
 star();clock();list();paint();window.scrollTo(0,0);
}
function paint(){
 document.querySelectorAll('.option').forEach((b,i)=>{
  b.disabled=graded;
  b.setAttribute('aria-pressed',String(i===selected));
  b.className='option '+(graded&&i===q.answer?'good':selected===i?(graded?'bad':'active'):'');
 });
 $('#go').disabled=selected==null;
 $('#go').textContent=graded?(adjacent(1)==null?'結果を見る':'次の問題 →'):'採点する';
 $('#again').hidden=!graded;
 $('#timer').disabled=graded;
 const f=$('.feedback');
 f.setAttribute('aria-live','polite');
 if(graded){
  f.className='feedback '+(selected===q.answer?'good':'bad');
  f.replaceChildren(el('b',(selected===q.answer?'正解':'不正解')+'　答え '+letters[q.answer]+'　'+time(seconds)),el('p',q.why));
 }
}
function modal(title,desc){
 const s=$('section');s.replaceChildren(el('h2',title),el('p',desc));$('dialog').showModal();return s;
}
$('#go').onclick=()=>{
 if(!graded){
  Object.assign(state(q),{choice:selected,correct:selected===q.answer,seconds});
  graded=paused=true;save();paint();list();
  $('.feedback').scrollIntoView({block:'nearest'});return;
 }
 if(adjacent(1)!=null)return show(adjacent(1),!!round);
 const s=modal(demo?'自作例題の結果':'演習結果',$('#score').textContent);
 for(const [label,test] of [['未回答を解く',i=>result(i)==null],['復習する',i=>result(i)===false||state(i).flag],['最初から解き直す',()=>true]]){
  const batch=qs.map((item,i)=>test(item)?i:-1).filter(i=>i>=0);if(!batch.length)continue;
  const b=el('button',label);b.onclick=()=>{$('dialog').close();round=batch;show(round[0],true)};s.append(b);
 }
};
$('#again').onclick=()=>show(index,true);
$('#prev').onclick=()=>show(adjacent(-1));
$('textarea').oninput=e=>{state(q).note=e.target.value;save()};
$('input').oninput=list;
$('#book').onclick=()=>{
 if(demo)return modal('教科書は準備中です','動画の取り込み後、原本ページと動画の時刻をここで確認できます。今は3分野の自作例題を各2問試せます。');
 const s=modal('教科書　p.'+q.page,q.timestamp?'動画 '+q.timestamp:'');
 for(const [page,url] of Object.entries(course.pages||{})){
  const b=el('button','p.'+page);b.onclick=()=>{img.src=url;img.alt='原本 p.'+page;$('section h2').textContent='教科書　p.'+page;$('section p').textContent=page==q.page&&q.timestamp?'動画 '+q.timestamp:''};s.append(b);
 }
 const img=el('img','');img.src=course.pages[q.page];img.alt='原本 p.'+q.page;s.append(img);
};
function drawer(open){$('aside').classList.toggle('open',open)}
$('#menu').onclick=()=>drawer(true);
$('#close').onclick=()=>drawer(false);
document.onkeydown=e=>{
 if($('dialog').open||e.target.matches('textarea,input')||e.metaKey||e.ctrlKey||e.altKey)return;
 if(e.key==='Escape')drawer(false);
 if(e.key==='ArrowLeft')$('#prev').click();
 if(e.key==='ArrowRight'&&graded)$('#go').click();
 if(/^[1-9]$/.test(e.key))document.querySelectorAll('.option')[Number(e.key)-1]?.click();
};
show(index);
