'use strict';
const $=s=>document.querySelector(s);
const el=(tag,text,cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls});
const course=window.course;
const qs=course?.questions?.length?course.questions:window.examples;
const demo=qs===window.examples;
const key='spi:v1:'+(demo?'demo':course.id);
let db={};
try{db=JSON.parse(localStorage.getItem(key)||'{}')}catch{$('#warn').hidden=false}
// Merge only fields edited here so another tab's notes and results survive.
function save(fields=[],navigation=false,reset=[]){
 try{
  const latest=JSON.parse(localStorage.getItem(key)||'{}');
  if(navigation){
   latest.last=db.last;
   if(fields.includes('correct'))latest.recent=db.recent;
   if(db.practice)latest.practice=db.practice;else delete latest.practice;
  }
  for(const n of reset){
   const entry=latest[qs[n].id];
   if(entry)delete entry.draft;
  }
  if(fields.length){
   const entry=latest[q.id]??={};
   for(const field of fields){
    if(field==='draft'&&!navigation&&entry.correct!=null&&entry.correct!==state(q).correct)continue;
    if(field in state(q))entry[field]=state(q)[field];else delete entry[field];
   }
  }
  localStorage.setItem(key,JSON.stringify(latest));
 }catch{$('#warn').hidden=false}
}
let index=Math.max(0,qs.findIndex(q=>q.id===(location.hash.slice(1)||db.last)));
let round=null,advanceAfter=0;
// A practice set is local to this reader. Persist IDs so reordering the course is safe.
const byId=new Map(qs.map((item,n)=>[item.id,n]));
if(db.practice?.ids?.includes(qs[index].id)&&db.last===qs[index].id&&db.practice.ids.every(id=>byId.has(id))){
 round=db.practice.ids.map(id=>byId.get(id));
 round.revisit=db.practice.revisit;
 round.done=new Set(db.practice.done.map(id=>byId.get(id)));
}
function saveRound(fields=[],reset=[]){
 if(round){
  round.done??=new Set();
  db.practice={revisit:round.revisit,ids:round.map(n=>qs[n].id),done:[...round.done].map(n=>qs[n].id)};
 }else delete db.practice;
 save(fields,true,reset);
}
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
}
const skip=el('button','後で');
skip.id='skip';skip.hidden=true;skip.setAttribute('aria-label','この問題を後回しにする');
$('#again').before(skip);
const jump=el('button','選択肢 ↓');
jump.id='jump';jump.hidden=true;
skip.after(jump);
const resume=el('button','');
resume.id='resume';resume.hidden=true;
$('aside').append(resume);
const recent=el('button','','recent');
recent.hidden=true;
resume.after(recent);
const matching=el('div','','matching');
const practiceMatches=el('button',''),resetFilters=el('button','条件を解除');
matching.hidden=true;
matching.append(practiceMatches,resetFilters);
recent.after(matching);
resetFilters.onclick=()=>{
 $('aside input').value='';filter=0;subjectFilter.selectedIndex=0;
 opened.add(unitKey(q));list();locate();$('#close').focus({preventScroll:true});
};
recent.onclick=()=>{
 const n=byId.get(db.recent);
 if(n==null)return;
 if(round&&!round.done?.has(n))round=null;
 show(n);drawer(false);
};
let readingAnchor=null,jumpFrame,readingTimer,onlyDrafts=false;
const underway=item=>state(item).draft?.choice!=null||state(item).draft?.seconds>=15;
if(!demo)history.scrollRestoration='manual';
const anchors=()=>document.querySelectorAll('.reading p,.prompt .table-frame,.prompt .plate,.prompt h1,.option');
function capturePosition(){
 if(!q.print||scrollY<2)return null;
 const top=$('header').offsetHeight+8;
 const nodes=anchors();
 const i=Array.from(nodes).findIndex(n=>n.getBoundingClientRect().bottom>top);
 return i<0?null:{i,offset:nodes[i].getBoundingClientRect().top-top};
}
function positionOf(anchor){
 const node=anchor&&anchors()[anchor.i];
 if(!node)return 0;
 const rect=node.getBoundingClientRect();
 return Math.max(0,scrollY+rect.top-$('header').offsetHeight-8-Math.max(anchor.offset,8-rect.height));
}
function restorePosition(anchor){
 if(anchor)$('.table-scroll')?.dispatchEvent(new Event('scroll'));
 const y=positionOf(anchor);
 window.scrollTo(0,y);
 const img=$('.prompt .plate img');
 if(!img||img.complete||!anchor)return;
 const start=scrollY;
 img.addEventListener('load',()=>{
  if(img.isConnected&&Math.abs(start-scrollY)<2)window.scrollTo(0,positionOf(anchor));
 },{once:true});
}
const fontControl=$('#type-size');
const sizes=['標準','大','特大'];
let size=0;
try{size=Math.max(0,sizes.indexOf(localStorage.getItem('spi:font')))}catch{}
function setSize(){
 document.documentElement.dataset.size=String(size);
 fontControl.replaceChildren('文字',el('span',sizes[size]));
 fontControl.setAttribute('aria-label','文字サイズ、現在は'+sizes[size]+'。次は'+sizes[(size+1)%3]);
}
setSize();
fontControl.onclick=()=>{
 const top=$('header').offsetHeight+8;
 const anchor=[...document.querySelectorAll('.reading p,.prompt h1,.option,.feedback>p')].find(n=>n.getBoundingClientRect().bottom>top);
 const y=anchor?.getBoundingClientRect().top;
 const active=$('#list button.active');
 const row=active?.getBoundingClientRect(),box=$('#list').getBoundingClientRect();
 const inView=row&&row.bottom>box.top&&row.top<box.bottom;
 size=(size+1)%sizes.length;
 setSize();
 if(inView)active.scrollIntoView({block:'nearest'});
 if(anchor&&scrollY>0)window.scrollBy(0,anchor.getBoundingClientRect().top-y);
 try{localStorage.setItem('spi:font',sizes[size])}catch{}
};
function updateJump(){
 jumpFrame=0;
 const answers=$('.typeset .answers');
 if(!answers||graded||paused||innerWidth>760){jump.hidden=true;return}
 const top=$('header').getBoundingClientRect().bottom+8;
 const bottom=innerHeight-$('.actions').offsetHeight;
 jump.hidden=$('article').offsetHeight<=bottom-top;
 if(jump.hidden)return;
 const up=answers.getBoundingClientRect().top<=(top+bottom)/2||scrollY+innerHeight>=document.documentElement.scrollHeight-2;
 jump.dataset.up=String(up);
 const chosen=up?[...document.querySelectorAll('.option.active')]:[];
 const hidden=chosen.length&&chosen.every(n=>{
  const r=n.getBoundingClientRect();
  return r.bottom<top||r.top>bottom;
 });
 const target=hidden?chosen.reduce((a,b)=>Math.abs(a.getBoundingClientRect().top-top)<Math.abs(b.getBoundingClientRect().top-top)?a:b):null;
 const letter=target?.querySelector('strong').textContent;
 jump.dataset.target=letter||'';
 const label=target?'選択'+letter+'\n'+(target.getBoundingClientRect().top<top?'↑':'↓'):up?'本文\n↑':'選択肢\n↓';
 jump.setAttribute('aria-label',target?'選択した'+letter+'を確認':up?'本文に戻る':'選択肢へ移動');
 if(jump.textContent!==label)jump.textContent=label;
 clearTimeout(readingTimer);
 if(!up)readingTimer=setTimeout(()=>{if(!graded&&!jump.hidden&&jump.dataset.up==='false')readingAnchor=capturePosition()},400);
}
function scheduleJump(){
 if(!jumpFrame)jumpFrame=requestAnimationFrame(updateJump);
}
window.addEventListener('scroll',scheduleJump,{passive:true});
window.addEventListener('resize',scheduleJump);
new ResizeObserver(scheduleJump).observe($('article'));
jump.onclick=()=>{
 const up=jump.dataset.up==='true';
 if(!up)readingAnchor=capturePosition();
 const ask=$('.prompt h1');
 const selectedOption=jump.dataset.target&&document.querySelectorAll('.option')[letters.indexOf(jump.dataset.target)];
 const target=selectedOption||($('.prompt .reading')&&ask&&ask.offsetHeight<=120?ask:$('.answers'));
 const returning=up&&!selectedOption;
 const top=returning?positionOf(readingAnchor):scrollY+target.getBoundingClientRect().top-$('header').getBoundingClientRect().bottom-8;
 window.scrollTo({top,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
 const node=returning&&readingAnchor&&anchors()[readingAnchor.i];
 if(node?.matches('.reading p')){
  node.classList.add('returning');setTimeout(()=>node.classList.remove('returning'),1200);
 }
};
function updateResume(){
 const last=qs[byId.get(db.recent)];
 recent.hidden=demo||!last||last===q||!!state(last).draft;
 if(!recent.hidden)recent.replaceChildren('↩ 直前の解答',el('small','p.'+last.page+'・問'+last.number));
 const scope=round||qs.map((_,i)=>i);
 const at=scope.indexOf(index);
 const next=graded?[...scope.slice(at+1),...scope.slice(0,at)].find(i=>round?!round.done.has(i):result(qs[i])==null):index;
 resume.hidden=demo||next==null;
 if(resume.hidden)return;
 const full=(graded?'次の未回答へ':'続きへ')+'　p.'+qs[next].page+'・問'+qs[next].number;
 resume.textContent=recent.hidden?full:(graded?'次へ':'続きへ')+'　問'+qs[next].number;
 resume.title=full;
 resume.onclick=()=>{if(next!==index)show(next);drawer(false)};
}
const unitKey=i=>i.subject+' / '+i.title;
const opened=new Set([unitKey(qs[index])]);
const matched=new Set();
let toggleEvents;
let lastSearch='';
function list(){
 updateResume();
 const done=qs.filter(i=>result(i)!=null).length;
 const correct=qs.filter(result).length;
 $('#score').textContent='回答 '+done+' / '+qs.length;
 $('header').style.setProperty('--done',100*done/qs.length+'%');
 $('progress').max=qs.length;
 $('progress').value=done;
 $('progress').setAttribute('aria-label','回答済みの問題');
 $('#label').textContent=(demo?'自作例題':'教科書演習')+'　正解 '+correct;
 const box=$('#list');
 toggleEvents?.abort();toggleEvents=new AbortController();
 box.replaceChildren();
 document.querySelectorAll('nav button').forEach((b,i)=>{
  b.classList.toggle('active',filter===i);
  b.onclick=()=>{onlyDrafts=false;filter=i;list();if(!filter&&!$('input').value)locate()};
 });
 const query=$('input').value.trim().normalize('NFKC').toLowerCase();
 const pageMatch=query.match(/^(?:p\.?\s*|ページ\s*)(\d+)$|^(\d+)\s*(?:頁|ページ)$/);
 let items=qs.filter(i=>(!subjectFilter.selectedIndex||demo||i.subject===subjectFilter.value)&&(pageMatch?i.page===Number(pageMatch[1]||pageMatch[2]):[i.subject,i.title,i.question,i.passage,i.page,i.number,i.topic,i.print?.body,i.print?.ask,...i.options].join(' ').normalize('NFKC').toLowerCase().includes(query))
   && (!filter||(filter===1?result(i)==null||underway(i):state(i).flag||result(i)===false)));
 const drafts=filter===1?items.filter(underway):[];
 if(!drafts.length)onlyDrafts=false;
 if(onlyDrafts)items=drafts;
 const searching=!!query||filter!==0;
 matching.hidden=demo||(!searching&&!subjectFilter.selectedIndex)||(!items.length&&filter===2&&!query&&!subjectFilter.selectedIndex);
 practiceMatches.disabled=!items.length;
 practiceMatches.textContent=!items.length?'該当なし':filter===2?'苦手を復習（'+items.length+'問）':items.length+'問を解く';
 practiceMatches.onclick=()=>{round=items.map(i=>qs.indexOf(i));show(round[0]);drawer(false)};
 const signature=[query,filter,subjectFilter.value,onlyDrafts].join('|');
 if(lastSearch!==signature){
  lastSearch=signature;matched.clear();
  if(searching)items.forEach(i=>matched.add(unitKey(i)));
  box.scrollTop=0;
 }
 const groups=searching?matched:opened;
 if(!demo&&items.length){
  const tools=el('div','','outline');
  const collapse=el('button','すべて閉じる');
  const here=el('button','現在の問題へ');
  const updateToggle=()=>{collapse.textContent=box.querySelector('details[open]')?'すべて閉じる':'すべて開く'};
  collapse.onclick=()=>{
   const expand=!box.querySelector('details[open]');
   box.querySelectorAll('details').forEach(d=>d.open=expand);
   for(const i of items)expand?groups.add(unitKey(i)):groups.delete(unitKey(i));
   updateToggle();
  };
  box.addEventListener('toggle',updateToggle,{capture:true,signal:toggleEvents.signal});
  queueMicrotask(updateToggle);
  here.onclick=()=>{
   $('input').value='';filter=0;subjectFilter.selectedIndex=0;
   opened.add(unitKey(q));list();locate();
  };
  tools.append(here,collapse);box.append(tools);
 }
 for(const subject of new Set(items.map(i=>i.subject))){
  const subset=items.filter(i=>i.subject===subject);
  box.append(el('h3',subject+'　'+subset.length+'問'));
  for(const title of new Set(subset.map(i=>i.title))){
   const rows=subset.filter(i=>i.title===title);
   const id=unitKey(rows[0]);
   const group=el('details','','unit');
   const head=el('summary','');
   const total=rows.filter(i=>result(i)!=null).length;
   head.append(el('b',title),el('small',total+' / '+rows.length));
   head.lastChild.setAttribute('aria-label','回答済み'+total+'問、全'+rows.length+'問');
   if(rows.includes(q))group.classList.add('current');
   group.open=groups.has(id);
   group.ontoggle=()=>{if(group.isConnected)groups[group.open?'add':'delete'](id)};
   group.append(head);
   if(!demo){
    box.append(group);
    const practice=el('button','この単元を解く（'+rows.length+'問）','start');
    practice.onclick=()=>{round=rows.map(i=>qs.indexOf(i));show(round[0]);drawer(false)};
    group.append(practice);
   }
   for(const item of rows){
    const n=qs.indexOf(item),b=el('button','',item===q?'active':'');
    const label=demo?item.title:item.question.replace(/^問[0-9-]+\s*/,'');
    const number=el('strong',demo?String(n+1):item.number);
    if(!demo)number.append(el('small','p.'+item.page));
    b.append(number,el('div',label));
    const status=(state(item).flag?'★':'')+(result(item)==null?'':result(item)?'○':'×');
    const indicator=el('i',status);
    if(underway(item))indicator.prepend(el('small','途中','draft-badge'));
    b.append(indicator);
    b.title=label;
    b.setAttribute('aria-label',[item.number,item.page?'教科書'+item.page+'ページ':'',label,underway(item)?'解答途中':'',state(item).flag?'復習マーク':'',result(item)==null?'未回答':result(item)?'正解':'不正解'].filter(Boolean).join('、'));
    if(item===q)b.setAttribute('aria-current','step');
    b.onclick=()=>{if(n!==index){round=null;show(n)}drawer(false)};
    (demo?box:group).append(b);
   }
  }
 }
 $('aside').classList.toggle('review-mode',filter===2);
 if(!demo&&filter===2){
  items.sort((a,b)=>Number(result(b)===false)-Number(result(a)===false));
  resume.hidden=!items.length;
  resume.textContent='苦手を復習（'+items.length+'問）';resume.title=resume.textContent;
  resume.onclick=()=>{round=items.map(i=>qs.indexOf(i));show(round[0]);drawer(false)};
 }
 if(!demo&&items.length){const run=el('button','この範囲を解く（'+items.length+'問）','start');run.onclick=()=>{round=items.map(i=>qs.indexOf(i));show(round[0]);drawer(false)};box.prepend(run)}
 if(!demo&&filter===2&&!query){
  const missed=new Map();
  for(const item of items){
   if(result(item)!==false)continue;
   const name=unitKey(item);
   if(!missed.has(name))missed.set(name,[]);
   missed.get(name).push(qs.indexOf(item));
  }
  if(missed.size){
   const panel=el('div','','weak-units');
   panel.append(el('h3','間違えた単元から解き直す'));
   for(const batch of [...missed.values()].sort((a,b)=>b.length-a.length).slice(0,2)){
    const b=el('button','');
    b.append(el('span',qs[batch[0]].title),el('b',batch.length+'問 →'));
    b.onclick=()=>{round=batch;show(batch[0],true,batch);drawer(false)};
    panel.append(b);
   }
   box.prepend(panel);
  }
 }
 if(!demo&&drafts.length){
  const toggle=el('button','途中だけ　'+drafts.length+'問','draft-filter');
  toggle.setAttribute('aria-pressed',onlyDrafts);
  toggle.onclick=()=>{onlyDrafts=!onlyDrafts;list();$('.draft-filter')?.focus({preventScroll:true})};
  box.prepend(toggle);
 }
 if(!items.length)box.append(el('p',!query&&filter===2?'間違えた問題と★を付けた問題がここに並びます。':'該当する問題はありません。'));
 if(!items.length){
  const emptyReview=filter===2&&!query&&!subjectFilter.selectedIndex;
  const clear=el('button',emptyReview?'未回答を見る':'条件をリセット','clear');
  clear.onclick=()=>{$('input').value='';filter=emptyReview?1:filter===2?2:0;subjectFilter.selectedIndex=0;list()};
  box.append(clear);
 }
}
function clock(){
 $('#timer').classList.toggle('paused',paused&&!graded);
 $('#timer').disabled=graded;
 $('#timer').textContent=(graded?'':paused?'▶ ':'Ⅱ ')+time(seconds)+' / '+time(q.seconds||90);
}
setInterval(()=>{if(!paused&&!document.hidden&&!$('aside.open')&&(!$('dialog').open||$('.magnify'))){seconds++;clock()}},1000);
$('#timer').onclick=()=>{if(!graded){paused=!paused;clock();paint();remember()}};
function star(){
 $('#flag').textContent=state(q).flag?'★ 復習':'☆ 復習';
 const marked=!!state(q).flag;
 $('#flag').classList.toggle('active',marked);
 $('#flag').setAttribute('aria-pressed',String(marked));
 const pin=$('.review-line button');
 if(pin){
  if(result(q)){
   pin.previousElementSibling.textContent=marked?'復習中の問題':'復習から外しました';
   pin.textContent=marked?'★ 復習から外す':'元に戻す';
  }else pin.textContent=marked?'★ 復習に追加済み':'☆ 復習に残す';
  pin.setAttribute('aria-pressed',String(marked));
 }
}
$('#flag').onclick=()=>{state(q).flag=!state(q).flag;save(['flag']);star();list()};
function adjacent(step){
 if(!round)return qs[index+step]?index+step:undefined;
 const at=round.indexOf(index);
 if(step===1&&round.revisit)return round.slice(at+1).find(n=>!round.done.has(n));
 return round[at+step];
}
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
  const [x,y,w,h]=full?[0,0,img.naturalWidth,img.naturalHeight]:current.rect;
  const canvas=el('canvas','');canvas.width=w;const extra=full?null:current.extra;canvas.height=h+(extra?.[3]||0);
  const ctx=canvas.getContext('2d');
  if(extra)ctx.drawImage(img,...extra,0,0,w,extra[3]);
  if(full)ctx.drawImage(img,0,0);else drawQuestion(ctx,img,current,extra?.[3]||0);
  canvas.setAttribute('role','button');canvas.tabIndex=0;
  canvas.setAttribute('aria-label','問題を拡大');
  canvas.onclick=()=>{
   const panel=modal('問'+current.number,'拡大した画像は上下左右に動かせます。');
   const frame=el('div','','magnify'),view=el('canvas','');
   view.width=w;view.height=canvas.height;view.getContext('2d').drawImage(canvas,0,0);
   const scale=el('button','全体を表示');
   frame.append(view);panel.append(scale,frame);
   const zoom=()=>{scale.textContent=frame.classList.toggle('fit')?'拡大':'全体を表示'};
   scale.onclick=view.onclick=zoom;
  };
  canvas.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();canvas.click()}};
  pane.replaceChildren(canvas);
 };
 toggle.onclick=()=>{full=!full;toggle.textContent=full?'問題に戻る':'ページ全体を見る';draw()};
 img.onload=draw;img.onerror=()=>pane.textContent='画像を再読み込みしてください';
 const tools=imageTools(q,img);tools.prepend(toggle);
 pane.append(img);a.append(pane,tools);attach(img,course.pages[q.spread]);
}
function remember(){
 if(!q||graded)return;
 const position=capturePosition();
 const mark=$('.reading .marked');
 const marked=mark?[...document.querySelectorAll('.reading .markable')].indexOf(mark):-1;
 if(selected!=null||seconds>0||position||marked>=0)state(q).draft={choice:selected,seconds,position,readingAnchor,marked};
 else delete state(q).draft;
 save(['draft']);
}
window.addEventListener('pagehide',remember);
let hiddenAt;
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){hiddenAt=Date.now();remember()}
 else if(!graded&&hiddenAt&&Date.now()-hiddenAt>=30000){paused=true;clock();paint()}
});
function show(n,retry=false,reset=[]){
 remember();
 for(const pos of reset)delete state(qs[pos]).draft;
 const opening=!q;clearTimeout(readingTimer);readingAnchor=null;index=n;advanceAfter=0;
 if(retry)round?.done?.delete(n);
 q=qs[n];opened.add(unitKey(q));matched.add(unitKey(q));db.last=q.id;
 history.replaceState(null,'','#'+q.id);
 const st=state(q);
 if(retry)delete st.draft;
 saveRound(retry?['draft']:[],reset);
 graded=!retry&&!st.draft&&st.correct!=null&&(!round||round.done.has(n));
 selected=graded?st.choice:st.draft?.choice??null;
 paused=graded||!!(st.draft&&(opening||underway(q)));seconds=graded?st.seconds:st.draft?.seconds??0;
 $('#num').textContent=round?(round.indexOf(n)+1)+' / '+round.length:'問 '+(n+1)+' / '+qs.length;
 $('#prev').disabled=adjacent(-1)==null;
 $('#notes').open=false;
 $('textarea').value=st.note||'';
 const a=$('article');
 fontControl.hidden=!q.print;
 a.classList.toggle('typeset',!!q.print);
 if(q.print)paperPrompt(a,q);
 else {
 a.replaceChildren(el('small',q.subject+'　/　'+q.title+(demo?'　·　自作例題':'　p.'+q.page)),el('h1',q.question));
 if(q.passage)a.append(el('blockquote',q.passage));
 if(q.rect)sourcePhoto(a);
 if(q.image)a.append(Object.assign(el('img',''),{src:q.image,alt:q.alt||'問題の図'}));
 }
 const answers=el('section','','answers');
 if(q.rect){
  const prompt=el('div','','prompt');prompt.append(...a.children);
  a.append(prompt,answers);
 }
 const pad=el('div','',q.print?'pad written':'pad');
 pad.style.setProperty('--columns',q.options.length<=6?q.options.length:q.options.length<=8?4:5);
 if(q.rect){answers.append(el('small',q.multi?'選択肢　·　すべて選択':'選択肢　·　1つ選択'),pad)}
 q.options.forEach((opt,i)=>{
  const b=el('button','','option');
  const optionText=el('span','');richText(optionText,opt);b.append(el('strong',letters[i]),optionText);
  b.onclick=()=>{
   if(paused){paused=false;clock()}
   if(q.multi){
    const set=new Set(selected||'');
    if(set.has(letters[i]))set.delete(letters[i]);else set.add(letters[i]);
    selected=[...set].sort().join('')||null;
   }else selected=i;
   remember();paint();if(innerWidth>760)list()
  };
  (q.rect?pad:a).append(b);
 });
 (q.rect?answers:a).append(el('div','','feedback'));
 const draft=!graded&&st.draft;
 if(draft?.marked>=0)document.querySelectorAll('.reading .markable')[draft.marked]?.classList.add('marked');
 readingAnchor=draft?.readingAnchor||null;
 star();list();paint();locate();restorePosition(draft?.position);

}
function paint(){
 $('#book').hidden=$('#notes').hidden=!graded;
 document.querySelectorAll('.option').forEach((b,i)=>{
  b.disabled=graded;
  const chosen=q.multi?selected?.includes(letters[i]):i===selected;
  b.setAttribute('aria-pressed',String(!!chosen));
  b.className='option '+(graded&&(q.multi?q.answer.includes(letters[i]):i===q.answer)?'good':chosen?(graded?'bad':'active'):'');
  if(graded&&q.print&&(chosen||b.classList.contains('good'))){
   b.dataset.mark=chosen?(b.classList.contains('good')?'選択・正解':'あなたの答え'):q.multi?'選び忘れ':'正解';
  }else delete b.dataset.mark;
 });
 const picked=selected==null?'':q.multi?selected:letters[selected];
 const compact=picked.length>3?picked.length+'つ':[...picked].join('・');
 const waiting=paused&&!graded;
 $('#go').disabled=!waiting&&!picked;
 $('#go').classList.toggle('waiting',waiting);
 $('#go').removeAttribute('aria-label');
 if(!graded&&!waiting&&picked)$('#go').setAttribute('aria-label',[...picked].join('、')+'を採点');
 if(graded||waiting)jump.hidden=true;
 scheduleJump();
 if(q.multi&&$('.answers>small'))$('.answers>small').textContent='複数選択　·　'+(selected?selected.length+'つ選択'+(graded?'済み':'中'):'すべて選択');
 $('#go').textContent=graded?(adjacent(1)==null?'結果を見る':'次の問題 →'):waiting?'▶ 再開 '+time(seconds):picked?compact+'を採点':'答えを選択';
 if(waiting){
  const detail=(picked?compact+'選択中':'未選択')+(seconds?'・'+time(seconds):'');
  $('#go').replaceChildren('▶ 再開する',el('small',detail));
  $('#go').setAttribute('aria-label','再開、'+detail);
 }
 $('#again').hidden=!graded;
 $('#skip').hidden=graded||(!round&&adjacent(1)==null);
 clock();
 const f=$('.feedback');
 f.setAttribute('aria-live','polite');
 if(graded){
  const correct=selected===q.answer;
  f.className='feedback '+(correct?'good':'bad');
  const head=el('div','','solution-nav');
  const summary=el('b',correct?'✓ 正解':'× 不正解');
  const answer=q.multi?q.answer:letters[q.answer];
  summary.append(el('span','答え '+answer+(correct?'':'　選択 '+picked)));
  head.append(summary);
  const source=demo?'':q.verified?'別冊と正解照合済み':'AIによる解答・解説';
  f.replaceChildren(head,el('p',q.why),el('small',[source,time(seconds)].filter(Boolean).join('　')));
  if(!correct||state(q).flag){
   const row=el('div','','review-line');
   const pin=el('button','');
   pin.onclick=()=>$('#flag').click();
   row.append(el('span',''),pin);
   f.append(row);star();
  }
  const lesson=findLesson(q);
  if(lesson){
   const figure=lessonPanel(lesson);
   const explain=el('button','解説'),diagram=el('button','図解');
   head.append(explain,diagram);
   const move=target=>target.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
   explain.onclick=()=>move(f);
   const motion=lesson.motion?motionPanel(lesson.motion):null;
   diagram.onclick=()=>move(motion||figure);
   if(motion)f.append(motion);
   f.append(figure);
  }
  if(q.source)f.append(answerPhoto(q));
  if(q.print){
   if(q.print.note)f.append(el('small',q.print.note,'source-note'));
   paperTools(q,f);
  }else if(q.hint){
   const hint=el('details','');
   hint.append(el('summary','ヒント'),el('p',q.hint));f.append(hint);
  }
 }
}
function modal(title,desc){
 const s=$('dialog section');s.replaceChildren(el('h2',title),el('p',desc));$('dialog').showModal();return s;
}
// Ignore a second touch on the same spot if the exercise just changed.
let tapGuard=null;
document.addEventListener('pointerdown',e=>{
 if(!e.target.closest('.actions'))tapGuard=null;
},true);
$('.actions').addEventListener('click',e=>{
 const button=e.target.closest('#go,#prev,#skip,#again');
 if(e.pointerType!=='touch'||!button)return;
 if(tapGuard&&e.timeStamp-tapGuard.time<480&&(tapGuard.resuming&&button.id==='go'||Math.hypot(e.clientX-tapGuard.x,e.clientY-tapGuard.y)<32)){
  e.stopPropagation();return;
 }
 const resuming=button.id==='go'&&!graded&&paused;
 tapGuard=button.id==='go'&&!graded&&!resuming?null:{resuming,time:e.timeStamp,x:e.clientX,y:e.clientY};
},true);
$('#go').onclick=e=>{
 if(paused&&!graded){paused=false;clock();paint();return}
 if(graded&&e.isTrusted&&performance.now()<advanceAfter)return;
 if(!graded){
  delete state(q).draft;db.recent=q.id;
  Object.assign(state(q),{choice:selected,correct:selected===q.answer,seconds});
  advanceAfter=performance.now()+480;
  round?.done.add(index);
  graded=paused=true;saveRound(['draft','correct','choice','seconds']);paint();list();
  $('.feedback').scrollIntoView({block:innerWidth<=760?'start':'nearest'});return;
 }
 advance();
};
$('#skip').onclick=()=>{if(!graded)advance()};
function advance(){
 const next=adjacent(1);
 if(next!=null)return show(next);
 const pending=round?.filter(n=>!round.done.has(n))||[];
 const summary=round?'今回の正解 '+[...round.done].filter(n=>result(qs[n])).length+' / '+round.length+' 問　未回答 '+pending.length+' 問':$('#score').textContent;
 const s=modal(demo?'自作例題の結果':'演習結果',summary);
 if(pending.length){
  const resume=el('button','後回しの問題に戻る（'+pending.length+'問）');
  resume.onclick=()=>{$('dialog').close();round.revisit=true;show(pending[0])};
  s.append(resume);
 }
 for(const [label,test] of [['未回答を解く',i=>result(i)==null],['復習する',i=>result(i)===false||state(i).flag],['最初から解き直す',()=>true]]){
  if(round&&label==='未回答を解く')continue;
  const batch=(round||qs.map((_,i)=>i)).filter(i=>(!round||label!=='復習する'||round.done.has(i))&&test(qs[i]));if(!batch.length)continue;
  const b=el('button',label);b.onclick=()=>{$('dialog').close();round=batch;const fresh=label==='最初から解き直す';show(round[0],fresh,fresh?batch:[])};s.append(b);
 }
};
$('#again').onclick=()=>show(index,true);
$('#prev').onclick=()=>show(adjacent(-1));
$('textarea').oninput=e=>{state(q).note=e.target.value;save(['note'])};
$('input').oninput=list;
$('input').addEventListener('keydown',e=>{
 if(e.key==='Enter'&&!e.isComposing){
  e.preventDefault();
  e.target.blur();
 }
});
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
function locate(){
 const active=$('#list button.active');
 if(!active)return;
 const group=active.closest('details');
 if(group)group.open=true;
 active.scrollIntoView({block:'nearest'});
}
function drawer(open){
 if(open&&!graded){remember();list()}
 $('aside').classList.toggle('open',open);
 $('main').inert=open;
 $('header').inert=open;
 $('#menu').setAttribute('aria-expanded',String(open));
 if(open){if(!filter&&!$('input').value)locate();$('#close').focus({preventScroll:true})}
 else if($('#menu').offsetWidth)$('#menu').focus({preventScroll:true});
}
$('#menu').onclick=()=>drawer(true);
$('#close').onclick=()=>drawer(false);
window.matchMedia?.('(min-width:761px)').addEventListener('change',e=>{
 if(e.matches&&$('aside.open'))drawer(false);
});
function chooseWithKey(n){
 const option=document.querySelectorAll('.option')[n];
 if(!option||option.disabled)return;
 option.focus({preventScroll:true});
 option.click();
}
document.onkeydown=e=>{
 if($('.lesson-focus[open]'))return;
 if(e.key==='Escape'&&!$('dialog').open&&$('aside.open')){drawer(false);return}
 if($('dialog').open||e.target.matches('textarea,input,select')||e.metaKey||e.ctrlKey||e.altKey)return;

 if($('aside.open')||e.repeat||e.altKey||e.isComposing)return;
 if(e.target===document.body||e.target.closest('.option')){
  if(!q.multi&&e.key==='Enter'&&e.target.matches('.option[aria-pressed=false]'))return;
  if(e.key==='Enter'){e.preventDefault();if(performance.now()>=advanceAfter)$('#go').click();return}
  if(/^[a-z]$/i.test(e.key))chooseWithKey(letters.indexOf(e.key.toUpperCase()));
 }
 if(e.key==='ArrowLeft')$('#prev').click();
 if(e.key==='ArrowRight'&&graded&&performance.now()>=advanceAfter)$('#go').click();
 if(/^[1-9]$/.test(e.key))chooseWithKey(Number(e.key)-1);
};
show(index);

// Backups contain only this course's learning records. Never copy browser storage wholesale.
if(!demo){
 const settings=el('button','学習データの引き継ぎ・設定','transfer');
 $('aside').append(settings);
 function cleanRecords(raw){
  if(!raw||!byId.has(raw.last))throw Error();
  const data={last:raw.last};
  if(byId.has(raw.recent))data.recent=raw.recent;
  const practice=raw.practice;
  if(practice){
   const {ids,done}=practice;
   if(!Array.isArray(ids)||!Array.isArray(done)||!ids.includes(raw.last)||
      ids.length>qs.length||new Set(ids).size!==ids.length||!ids.every(id=>byId.has(id))||
      !done.every(id=>ids.includes(id)))throw Error();
   data.practice={ids,done,revisit:!!practice.revisit};
  }
  const anchor=a=>Number.isInteger(a?.i)&&Number.isFinite(a.offset)?{i:a.i,offset:a.offset}:null;
  for(const item of qs){
   const entry=raw[item.id];
   if(!entry)continue;
   const out={};
   const check=record=>{
    const {choice,seconds}=record;
    if(!Number.isSafeInteger(seconds)||seconds<0)throw Error();
    if(choice!=null&&!(item.multi?typeof choice==='string'&&/^[A-Z]+$/.test(choice)&&
       [...choice].every(c=>letters.indexOf(c)<item.options.length):
       Number.isInteger(choice)&&choice>=0&&choice<item.options.length))throw Error();
    return {choice,seconds};
   };
   if(entry.correct!=null){
    Object.assign(out,check(entry));
    if(out.choice==null)throw Error();
    out.correct=out.choice===item.answer;
   }
   if(typeof entry.note==='string')out.note=entry.note;
   if(typeof entry.flag==='boolean')out.flag=entry.flag;
   const d=entry.draft;
   if(d)out.draft={...check(d),position:anchor(d.position),readingAnchor:anchor(d.readingAnchor),marked:Number.isInteger(d.marked)?d.marked:-1};
   if(Object.keys(out).length)data[item.id]=out;
  }
  return data;
 }
 settings.onclick=()=>{
  remember();
  const panel=modal('学習データの引き継ぎ','今の端末でファイルを保存し、新しい端末で教科書版を開いて読み込んでください。メモを含むので、自分だけが使える場所に保存してください。');
  const group=el('div','','transfer-tools');
  const download=el('button','学習データを保存'),upload=el('button','ファイルから引き継ぐ');
  const input=el('input',''),report=el('p','');
  input.type='file';input.accept='.json,application/json';input.hidden=true;
  report.setAttribute('role','status');
  download.onclick=()=>{
   try{
    const records=cleanRecords(JSON.parse(localStorage.getItem(key)));
    const file=new Blob([JSON.stringify({format:'spi-progress-v1',course:course.id,records})],{type:'application/json'});
    const link=el('a','');
    link.href=URL.createObjectURL(file);
    link.download='SPI-'+new Date().toISOString().slice(0,10)+'.json';
    group.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),60000);
    report.textContent='保存先を確認してください。教材の鍵と写真は含まれません。';
   }catch{report.textContent='保存できませんでした。ブラウザの保存設定を確認してください。'}
  };
  upload.onclick=()=>input.click();
  input.onchange=async()=>{
   const file=input.files[0];if(!file)return;
   input.value='';
   try{
    const backup=JSON.parse(await file.text());
    if(backup.format!=='spi-progress-v1'||backup.course!==course.id)throw Error();
    const records=cleanRecords(backup.records);
    const count=qs.filter(item=>records[item.id]?.correct!=null).length;
    if(!panel.contains(group)||!$('dialog').open)return;
    if(!confirm('回答済み '+count+'問のデータを読み込みます。この端末のSPI履歴・メモ・途中の解答は置き換わります。続けますか？'))return;
    localStorage.setItem(key,JSON.stringify(records));
    graded=true; // Do not let pagehide save the old draft over the imported one.
    history.replaceState(null,'','#'+records.last);
    location.reload();
   }catch{report.textContent='読み込めませんでした。SPIの学習データと端末の空き容量を確認してください。'}
  };
  group.append(download,upload,input,report);
  if(window.forgetBook){
   const forget=el('button','この端末の鍵を削除');
   forget.onclick=window.forgetBook;group.append(forget);
  }
  panel.append(group);
 };
}
