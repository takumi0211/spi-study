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
const subjectFilter=$('#subject');
if(!demo){
 subjectFilter.hidden=false;
 for(const name of ['全分野',...new Set(qs.map(i=>i.subject))])subjectFilter.add(new Option(name,name));
 subjectFilter.onchange=()=>list();
 const only=el('button','図解とアニメーションのみ','only');only.setAttribute('aria-pressed','false');
 only.onclick=()=>{only.setAttribute('aria-pressed',String(only.classList.toggle('active')));list()};
 subjectFilter.after(only);
}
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
 const items=qs.filter(i=>(demo||!$('.only').classList.contains('active')||findLesson(i))&&(!subjectFilter.selectedIndex||demo||i.subject===subjectFilter.value)&&[i.subject,i.title,i.question,i.passage,i.page,i.number,i.topic].join(' ').toLowerCase().includes(query)
   && (!filter||(filter===1?result(i)==null:state(i).flag||result(i)===false)));
 for(const subject of new Set(items.map(i=>i.subject))){
  box.append(el('h3',subject));
  for(const item of items.filter(i=>i.subject===subject)){
   const n=qs.indexOf(item),b=el('button',demo?String(n+1).padStart(2,'0')+'　'+item.title:(findLesson(item)?'▷ ':'')+item.number+'　'+item.title,item===q?'active':'');
   b.append(el('span',(state(item).flag?'★ ':'')+(result(item)==null?'':result(item)?'○':'×')));
   b.onclick=()=>{if(n!==index){round=null;show(n)}drawer(false)};
   box.append(b);
  }
 }
 if(!demo&&items.length){const run=el('button','この範囲を解く（'+items.length+'問）','start');run.onclick=()=>{round=items.map(i=>qs.indexOf(i));show(round[0],true);drawer(false)};box.prepend(run)}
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
function attach(img,path){
 if(window.bookImage)window.bookImage(img,path);else img.src=path;
}
function sourcePhoto(a){
 const pane=el('div','','scan');
 const img=el('img','');img.alt='原本 p.'+q.page;
 const current=q;
 let full=false;
 const toggle=el('button','ページ全体を見る','expand');
 const draw=()=>{
  if(!img.naturalWidth)return;
  const [x,y,w,h]=full?[0,0,1920,1080]:current.rect;
  const canvas=el('canvas','');canvas.width=w;const extra=full?null:current.extra;canvas.height=h+(extra?.[3]||0);
  const ctx=canvas.getContext('2d');
  if(extra)ctx.drawImage(img,...extra,0,0,w,extra[3]);
  ctx.drawImage(img,x,y,w,h,0,extra?.[3]||0,w,h);
  canvas.onclick=()=>$('#book').click();
  pane.replaceChildren(canvas);
 };
 toggle.onclick=()=>{full=!full;toggle.textContent=full?'問題に戻る':'ページ全体を見る';draw()};
 img.onload=draw;img.onerror=()=>pane.textContent='画像を再読み込みしてください';
 const tools=imageTools(q,img);tools.prepend(toggle);
 pane.append(img);a.append(pane,tools);attach(img,course.pages[q.spread]);
}
function show(n,retry=false){
 index=n;q=qs[n];db.last=q.id;save();
 history.replaceState(null,'','#'+q.id);
 const st=state(q);
 graded=!retry&&st.correct!=null;
 selected=graded?st.choice:null;
 paused=graded;seconds=graded?st.seconds:0;
 $('#num').textContent=round?(round.indexOf(n)+1)+' / '+round.length:'問 '+(n+1)+' / '+qs.length;
 $('#prev').disabled=adjacent(-1)==null;
 $('#notes').open=false;
 $('textarea').value=st.note||'';
 const a=$('article');
 a.replaceChildren(el('small',q.subject+'　/　'+q.title+(demo?'　·　自作例題':'　p.'+q.page)),el('h1',q.question));
 if(q.passage)a.append(el('blockquote',q.passage));
 if(q.rect)sourcePhoto(a);
 if(q.image)a.append(Object.assign(el('img',''),{src:q.image,alt:q.alt||'問題の図'}));
 const pad=el('div','','pad');if(q.rect){a.append(el('small',q.multi?'該当するものをすべて選択':'記号を1つ選択'),pad)}
 q.options.forEach((opt,i)=>{
  const b=el('button','','option');
  b.append(el('strong',letters[i]),el('span',opt));
  b.onclick=()=>{
   if(q.multi){
    const set=new Set(selected||'');
    if(set.has(letters[i]))set.delete(letters[i]);else set.add(letters[i]);
    selected=[...set].sort().join('')||null;
   }else selected=i;
   paint()
  };
  (q.rect?pad:a).append(b);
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
  const chosen=q.multi?selected?.includes(letters[i]):i===selected;
  b.setAttribute('aria-pressed',String(!!chosen));
  b.className='option '+(graded&&(q.multi?q.answer.includes(letters[i]):i===q.answer)?'good':chosen?(graded?'bad':'active'):'');
 });
 $('#go').disabled=selected==null;
 $('#go').textContent=graded?(adjacent(1)==null?'結果を見る':'次の問題 →'):'採点する';
 $('#again').hidden=!graded;
 $('#timer').disabled=graded;
 const f=$('.feedback');
 f.setAttribute('aria-live','polite');
 if(graded){
  f.className='feedback '+(selected===q.answer?'good':'bad');
  f.replaceChildren(el('b',(selected===q.answer?'正解':'不正解')+'　答え '+(q.multi?q.answer:letters[q.answer])+'　'+time(seconds)),el('p',q.why),el('small',demo?'':q.verified?'別冊と正解照合済み':'AIによる解答・解説'));
  const lesson=findLesson(q);
  if(lesson)f.append(lessonPanel(lesson));
  if(q.source)f.append(answerPhoto(q));
 }
}
function modal(title,desc){
 const s=$('dialog section');s.replaceChildren(el('h2',title),el('p',desc));$('dialog').showModal();return s;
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
 if(demo)return modal('自作例題','教科書版を開くには、専用のQRコードを読み取ってください。');
 const s=modal('教科書','');
 const pages=Object.keys(course.pages);
 const scroll=el('div','','reader'),img=el('img','');
 const select=el('select','');select.setAttribute('aria-label','ページ');
 for(const page of pages)select.add(new Option('p.'+page+'–'+(+page+1),page));
 const prev=el('button','←'),next=el('button','→'),zoom=el('button','拡大');
 function openPage(id){
  select.value=id;
  prev.disabled=!select.selectedIndex;next.disabled=select.selectedIndex===pages.length-1;
  const url=course.pages[id];
  $('dialog section p').textContent=course.times?.[id]||'';
  img.alt='見開き p.'+id;img.onload=()=>{scroll.scrollLeft=id==q.spread&&q.page%2?scroll.scrollWidth:0;scroll.scrollTop=0};attach(img,url);
  scroll.scrollLeft=id==q.spread&&q.page%2?scroll.scrollWidth:0;
 }
 prev.onclick=()=>openPage(pages[select.selectedIndex-1]);
 next.onclick=()=>openPage(pages[select.selectedIndex+1]);
 select.onchange=()=>openPage(select.value);
 zoom.onclick=()=>{zoom.textContent=scroll.classList.toggle('zoom')?'縮小':'拡大';scroll.scrollLeft=q.page%2?scroll.scrollWidth:0};
 img.onclick=zoom.onclick;scroll.append(img);s.append(prev,select,next,zoom,scroll);
 openPage(q.spread);
};
function drawer(open){$('aside').classList.toggle('open',open)}
$('#menu').onclick=()=>drawer(true);
$('#close').onclick=()=>drawer(false);
document.onkeydown=e=>{
 if($('dialog').open||e.target.matches('textarea,input,select')||e.metaKey||e.ctrlKey||e.altKey)return;
 if(e.key==='Escape')drawer(false);
 if(e.key==='ArrowLeft')$('#prev').click();
 if(e.key==='ArrowRight'&&graded)$('#go').click();
 if(/^[1-9]$/.test(e.key))document.querySelectorAll('.option')[Number(e.key)-1]?.click();
};
show(index);
if(!demo)$('#list .active')?.scrollIntoView({block:'nearest'});
