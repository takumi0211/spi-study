'use strict';
// Draw the same part of the photographed page in the exercise and the copied image.
function drawQuestion(ctx,img,item,offset){
 const [x,y,w,h]=item.rect;
 ctx.save();
 ctx.translate(0,offset);
 if(item.clip){
  const [tl,tr,bl,br]=item.clip;
  ctx.beginPath();ctx.moveTo(0,tl);ctx.lineTo(w,tr);
  ctx.lineTo(w,br);ctx.lineTo(0,bl);ctx.closePath();ctx.clip();
 }
 ctx.drawImage(img,x,y,w,h,0,0,w,h);
 ctx.restore();
}
function imageTools(current,img){
 const wrap=el('div','','tools');
 const copy=el('button','ChatGPT用にコピー','copy');
 const note=el('small','');note.setAttribute('role','status');
 copy.disabled=true;
 img.addEventListener('load',()=>copy.disabled=false);
 copy.onclick=async()=>{
  const [x,y,w,h]=current.rect;
  const c=el('canvas','');
  const lines=(current.passage||'').split('\n').filter(Boolean).flatMap(s=>s.match(/.{1,33}/gu)||[]);
  const offset=60+lines.length*34+(current.extra?.[3]||0);
  c.width=Math.max(w,740);c.height=h+offset;
  const ctx=c.getContext('2d');
  ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);
  ctx.fillStyle='#172235';ctx.font='bold 24px system-ui';
  ctx.fillText(current.subject+'　p.'+current.page+'　問'+current.number,18,40);
  ctx.font='20px system-ui';
  lines.forEach((line,i)=>ctx.fillText(line,18,72+34*i));
  if(current.extra)ctx.drawImage(img,...current.extra,0,offset-current.extra[3],current.extra[2],current.extra[3]);
  drawQuestion(ctx,img,current,offset);
  const blob=new Promise(resolve=>c.toBlob(resolve,'image/png'));
  try{
   await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);
   note.textContent='コピーしました。ChatGPTに貼り付けてください。';
  }catch{
   const s=modal('問題の画像','画像を長押し、または右クリックでコピーできます。');
   s.append(Object.assign(el('img',''),{src:c.toDataURL()}));
  }
 };
 wrap.append(copy,note);return wrap;
}
function answerPhoto(item){
 const b=el('button','別冊の解説を開く');
 b.onclick=()=>{
  const t=Number(item.official);
  const s=modal('別冊　問'+item.number,'IMG_3815　'+time(t)+'　画像をタップで拡大');
  const view=el('div','','reader'),img=el('img','');img.alt='解答と解説';
  if(item.continued){
   let second=false;
   const toggle=el('button','解説の続き →');
   toggle.onclick=()=>{
    second=!second;
    toggle.textContent=second?'← 解説の最初に戻る':'解説の続き →';
    const file=second?item.continued:item.source;
    s.querySelector('p').textContent='IMG_3815　'+time(Number(file.slice(2,-4)))+'　画像をタップで拡大';
    view.classList.remove('zoom');view.scrollTo(0,0);attach(img,file);
   };
   s.append(toggle);
  }
  img.onclick=()=>view.classList.toggle('zoom');
  view.append(img);s.append(view);attach(img,item.source);
 };
 return b;
}
function findLesson(item){
 if(!item.number||item.subject!=='非言語')return;
 const data=course?.lessons||{};
 return data[item.number]||data[item.number.split('-')[0]];
}
// Layout is measured in SVG units. Lesson labels are text nodes, never markup.
function diagramFrame(type,rows,height=202){
 const node=(tag,attrs={},parent=root)=>{
  const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
  parent.append(n);return n;
 };
 const root=document.createElementNS('http://www.w3.org/2000/svg','svg');
 root.setAttribute('viewBox','0 '+((202-height)/2)+' 360 '+height);
 root.setAttribute('role','img');
 root.setAttribute('aria-label',rows.flat().join('、').replaceAll('*',''));
 root.classList.add('worked-figure');
 const ctx=document.createElement('canvas').getContext('2d');
 const blue='#125bc1',ink='#1c3554',line='#bccde2',pale='#edf4ff';
 const marked=s=>String(s).startsWith('*');
 const clean=s=>String(s).replace(/^\*/,'');
 function box(x,y,w,h,fill,stroke='none',rx=9){
  return node('rect',{x,y,width:w,height:h,rx,fill,stroke,'stroke-width':1.4});
 }
 ctx.font='650 20px system-ui, sans-serif';
 const measure=s=>ctx.measureText(s).width/20;
 function label(x,y,value,w,size=19,color=ink,limit=2,maxHeight=Infinity){
  const text=clean(value);
  if(!text)return;
  const lines=[text];
  if(limit>1&&measure(text)*15>w&&text.length>2){
   const chars=Array.from(text);
   let split=1,best=Infinity;
   for(let j=1;j<chars.length;j++){
    const left=chars.slice(0,j).join(''),right=chars.slice(j).join('');
    const penalty=/^[、。，．％%）)]/.test(right)||/[（(]$/.test(left)?10:
     /[0-9.]$/.test(left)&&/^[0-9.]/.test(right)?5:/[、，]$/.test(left)?-1:0;
    const cost=Math.max(measure(left),measure(right))+penalty;
    if(cost<best){best=cost;split=j}
   }
   lines.splice(0,1,chars.slice(0,split).join(''),chars.slice(split).join(''));
  }
  const fs=Math.min(size,lines.length>1?maxHeight*.40:Infinity,...lines.map(l=>w/measure(l)));
  lines.forEach((l,i)=>{
   const t=node('text',{x,y:y+fs*(.35+(i-(lines.length-1)/2)*1.12),'font-size':fs,'font-weight':650,'text-anchor':'middle',fill:color});
   t.textContent=l;
  });
 }
 function tile(x,y,w,h,value,header=false){
  const hot=marked(value);
  const r=box(x,y,w,h,hot?blue:header?pale:'#fff',hot?blue:line,Math.min(9,h/5));
  if(hot)r.classList.add('focus-tile');
  label(x+w/2,y+h/2,value,w-8,Math.min(type==='grid'?19:21,h*.55),hot?'white':header?'#30537e':ink,2,h);
 }
 function arrow(x,y,to,ty){
  const mid=(x+to)/2;
  node('path',{d:'M'+x+' '+y+' H'+mid+' V'+ty+' H'+(to-5),stroke:'#6e8fb9','stroke-width':2.2,fill:'none','stroke-linejoin':'round',class:'connector',pathLength:1});
  node('path',{d:'M'+(to-7)+' '+(ty-5)+' l7 5 -7 5Z',fill:'#6e8fb9'});
 }
 if(type==='grid'||type==='flow'){
  const grid=type==='grid';
  const cols=rows[0].length;
  const weights=Array.from({length:cols},(_,j)=>Math.max(2,...rows.map(r=>Math.min(10,Array.from(clean(r[j]??'')).length))));
  const total=weights.reduce((a,b)=>a+b,0);
  const width=(row,j)=>(352-(grid?4:21)*(row.length-1))*(grid ? .62/cols+.38*weights[j]/total:1/row.length);
  const heights=rows.map((row,i)=>!grid?65:row.some((v,j)=>measure(clean(v))*15>width(row,j)-8)?64:i?48:42);
  const required=heights.reduce((a,b)=>a+b,0),scale=Math.min(1,(height-6)/required);
  let y=101-required*scale/2+2;
  rows.forEach((row,i)=>{
   const dy=heights[i]*scale,gap=grid?4:21;
   let x=4;
   row.forEach((value,j)=>{
    // One shared condition spans the two alternatives.
    if(grid&&row.length===3&&row[1]===row[2]&&clean(row[1])==='片方以上'&&j>0){
     if(j===1)tile(x,y,width(row,1)+gap+width(row,2),dy-4,marked(value)?'*少なくとも一方':'少なくとも一方');
     return;
    }
    const w=width(row,j);
    tile(x,y,w,dy-4,value,grid&&i===0&&rows.length>1);
    x+=w;
    if(!grid&&j<row.length-1)arrow(x+3,y+(dy-4)/2,x+gap-3,y+(dy-4)/2);
    x+=gap;
   });
   y+=dy;
  });
 }else if(type==='bars'){
  const max=Math.max(...rows.map(r=>r[1]))||1;
  const dy=Math.min(69,196/rows.length);
  rows.forEach(([name,n,value],i)=>{
   const y=101+(i-(rows.length-1)/2)*dy,hot=marked(value)||marked(name);
   label(48,y,name,88,17,hot?blue:ink);
   box(98,y-11,151,22,'#e9eff7','none',5);
   if(n>0)box(98,y-11,151*n/max,22,hot?blue:'#83acd8','none',4).classList.add('amount');
   label(304,y,value,100,19,hot?blue:ink);
  });
 }else if(type==='tree'){
  const [start,...branches]=rows,dy=Math.min(70,196/branches.length);
  branches.forEach(([a,b],i)=>{
   const y=101+(i-(branches.length-1)/2)*dy;
   arrow(86,101,111,y);arrow(202,y,224,y);
   tile(113,y-dy/2+3,87,dy-6,a);tile(226,y-dy/2+3,130,dy-6,b);
  });
  tile(4,76,80,50,start,true);
 }else if(type==='venn'){
  box(3,4,354,194,'#fbfdff',line,12);
  for(const [x,c] of [[137,blue],[223,'#027c71']]){
   node('circle',{cx:x,cy:103,r:72,fill:c,'fill-opacity':.09,stroke:c,'stroke-width':2});
  }
  label(118,20,rows[0],128,16,blue);
  label(242,20,rows[1],128,16,'#027c71');
  for(const [x,i,w] of [[109,2,72],[180,3,49],[251,4,72]]){
   if(marked(rows[i]))box(x-w/2,85,w,36,blue);
   label(x,103,rows[i],w-4,20,marked(rows[i])?'white':ink,1);
  }
  label(266,185,'どちらでもない',104,14);
  label(334,185,rows[5],40,16,marked(rows[5])?blue:ink,1);
 }
 return root;
}

function lessonPanel(data){
 const panel=el('section','','lesson');
 const prev=el('button','←'),play=el('button','▶ 再生'),next=el('button','→');
 const text=el('p',''),art=el('div','','drawing'),count=el('small','');
 prev.setAttribute('aria-label','前の手順');
 next.setAttribute('aria-label','次の手順');
 let start;
 art.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true});
 art.addEventListener('touchcancel',()=>{start=null});
 art.addEventListener('touchend',e=>{
  if(!start||e.touches.length)return;
  const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY;
  start=null;
  if(!art.classList.contains('zoomed')&&Math.abs(dx)>50&&Math.abs(dx)>2*Math.abs(dy))(dx<0?next:prev).click();
 },{passive:true});
 const phases=el('div','','phases');
 const height=Math.max(202,...data.steps.map(([,type,rows])=>type==='grid'?Math.min(248,rows.length*48+8):0));
 if(data.visual){
  for(const [j,name] of ['条件','考え方','結論'].entries()){
   const tab=el('button',(j+1)+'  '+name);
   tab.onclick=()=>{stop();i=j;draw()};
   phases.append(tab);
  }
 }
 let i=0,timer,observer;
 const heading=el('div','','lesson-heading');
 const expand=el('button','拡大 ↗','focus-open');
 expand.setAttribute('aria-label','図解を拡大');
 const speed=el('button','','pace');
 const paces=['ふつう','ゆっくり','はやい'];
 let pace=0;
 try{pace=Math.max(0,paces.indexOf(localStorage.getItem('spi:pace')))}catch{}
 function displayPace(){
  speed.textContent=paces[pace];
  speed.setAttribute('aria-label','再生速度 '+paces[pace]+'。押すと'+paces[(pace+1)%3]);
 }
 displayPace();
 const stop=()=>{
  clearTimeout(timer);timer=null;
  observer?.disconnect();
  document.removeEventListener('visibilitychange',stop);
  play.textContent=next.disabled?'↻ もう一度':'▶ 再生';
 };
 function schedule(){
  clearTimeout(timer);
  const ms=Math.max(4000,Math.min(12000,1800+text.textContent.length*130));
  timer=setTimeout(()=>{
   if(!panel.isConnected||document.hidden||$('dialog[open]:not(.lesson-focus)')||$('aside.open'))return stop();
   i++;draw();
   if(!next.disabled)schedule();
  },ms*[1,1.6,.7][pace]);
 }
 speed.onclick=()=>{
  pace=(pace+1)%3;
  displayPace();
  try{localStorage.setItem('spi:pace',paces[pace])}catch{}
  if(timer)schedule();
 };
 expand.onclick=()=>{
  stop();
  const dialog=el('dialog','','lesson-focus');
  dialog.setAttribute('aria-label',data.title);
  const close=el('button','閉じる','focus-close');
  const magnify=el('button','文字を大きく','magnify-lesson');
  magnify.setAttribute('aria-pressed','false');
  magnify.onclick=()=>{
   const zoomed=art.classList.toggle('zoomed');
   magnify.textContent=zoomed?'全体を見る':'文字を大きく';
   magnify.setAttribute('aria-pressed',String(zoomed));
   art.scrollTo(0,0);
  };
  if(!data.visual)panel.insertBefore(magnify,art);
  const spacer=el('div','');
  spacer.style.height=panel.getBoundingClientRect().height+'px';
  panel.before(spacer);
  const position=window.scrollY;
  heading.append(close);
  dialog.append(panel);document.body.append(dialog);
  close.onclick=()=>dialog.close();
  dialog.onclose=()=>{
   stop();close.remove();magnify.remove();art.classList.remove("zoomed");spacer.replaceWith(panel);dialog.remove();
   window.scrollTo(0,position);
   expand.focus({preventScroll:true});
  };
  dialog.onkeydown=e=>{
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();(e.key==='ArrowLeft'?prev:next).click();
   }
  };
  dialog.showModal();close.focus({preventScroll:true});
 };
 const draw=()=>{
  const [caption,svg,values]=data.steps[i];
  if(data.visual){
   art.replaceChildren(diagramFrame(svg,values,height));
   [...phases.children].forEach((tab,j)=>tab.setAttribute('aria-pressed',i===j));
  }else art.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -2 368 224">'+svg+'</svg>';
  art.scrollTo(0,0);text.textContent=caption;text.scrollTop=0;count.textContent=(i+1)+' / '+data.steps.length;
  prev.disabled=!i;next.disabled=i===data.steps.length-1;
  if(!timer||next.disabled)stop();
 };
 prev.onclick=()=>{stop();i--;draw()};
 next.onclick=()=>{stop();i++;draw()};
 play.onclick=()=>{
  if(timer)return stop();
  if(next.disabled)i=0;
  draw();play.textContent='Ⅱ 停止';
  document.addEventListener('visibilitychange',stop);
  observer=new MutationObserver(()=>{
   if($('dialog[open]:not(.lesson-focus)')||$('aside.open')||!panel.isConnected)stop();
  });
  observer.observe($('aside'),{attributes:true,attributeFilter:['class']});
  observer.observe($('dialog'),{attributes:true,attributeFilter:['open']});
  observer.observe($('article'),{childList:true});
  schedule();
 };
 text.setAttribute('aria-live','polite');
 text.tabIndex=0;
 const bar=el('div','','bar');bar.append(prev,play,next,speed);
 heading.append(el('h3',data.title),count,expand);
 panel.append(heading);
 if(data.visual)panel.append(phases);
 panel.append(art,text,bar);draw();return panel;
}
// The exercise can be read and graded without fetching the photographed pages.
function richText(container,text){
 for(const [n,part] of text.split(/【([^】]+)】/gu).entries()){
  if(n%2)container.append(el('u',part));
  else container.append(document.createTextNode(part));
 }
}
function paperText(item){
 const t=item.print;
 return ['SPI　'+item.subject+'　教科書 p.'+item.page+'　問'+item.number,t.body,
  (t.table||[]).map(row=>row.join(' ｜ ')).join('\n'),t.ask,
  item.multi?'該当するものをすべて選ぶ。':'',
  ...item.options.map((opt,i)=>letters[i]+'　'+opt)].filter(Boolean).join('\n');
}
let tableSizing;
function paperTable(rows){
 const frame=el('div','','table-frame');
 const hint=el('div','','pan-note');
 hint.setAttribute('aria-hidden','true');
 const scroller=el('div','','table-scroll');
 scroller.tabIndex=0;
 let table;
 for(const values of rows){
  if(!values.some(Boolean)){table=null;continue}
  if(values.length===1){table=null;scroller.append(el('div',values[0],'table-title'));continue}
  const first=!table;
  if(first){table=el('table','');scroller.append(table)}
  const tr=el('tr','');
  values.forEach((v,i)=>{
   const cell=el(first||!i?'th':'td',String(v));if(first||!i)cell.scope=first?'col':'row';
   tr.append(cell);
  });
  table.append(tr);
 }
 // Highlight one data row without interfering with horizontal scrolling.
 scroller.addEventListener('click',e=>{
  const row=e.target.closest('tr:not(:first-child)');
  if(!row||!window.getSelection().isCollapsed)return;
  const old=$('.table-scroll tr.mark');
  old?.classList.remove('mark');
  if(row!==old)row.classList.add('mark');
 });
 frame.append(hint,scroller);
 function update(){
  const room=scroller.scrollWidth-scroller.clientWidth;
  const end=room-scroller.scrollLeft<=4;
  hint.hidden=room<=4;
  hint.textContent=end?'← 戻せます':'横に動かせます →';
  frame.classList.toggle('pan-right',!end);
 }
 scroller.addEventListener('scroll',update,{passive:true});
 tableSizing=new ResizeObserver(update);
 tableSizing.observe(scroller);
 for(const table of scroller.querySelectorAll('table'))tableSizing.observe(table);
 return frame;
}
function paperFigure(item){
 const btn=el('button','','plate');
 btn.setAttribute('aria-label','問'+item.number+'の図を拡大');
 const pic=el('img','');pic.alt='問'+item.number+'の図';
 pic.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(item.print.svg);
 btn.append(pic,el('span','拡大 ↗'));
 btn.onclick=event=>{
  const s=modal('問'+item.number+'　図','');
  const frame=el('div','','large-plate');
  const zoom=el('button','さらに拡大');
  const copy=pic.cloneNode();
  zoom.onclick=copy.onclick=()=>{zoom.textContent=frame.classList.toggle('wide')?'全体を表示':'さらに拡大'};
  frame.append(copy);s.append(zoom,frame);
  if(matchMedia('(max-width:760px)').matches){
   const rect=pic.getBoundingClientRect();
   const fraction=(value,origin,size)=>event.detail?Math.min(1,Math.max(0,(value-origin)/size)):.5;
   const x=event.target===pic?fraction(event.clientX,rect.left,rect.width):.5;
   const y=event.target===pic?fraction(event.clientY,rect.top,rect.height):.5;
   const scale=(wide,cx=.5,cy=.5)=>{
    frame.classList.toggle('wide',wide);
    zoom.textContent=wide?'全体を見る':'拡大する';
    frame.scrollLeft=wide?frame.scrollWidth*cx-frame.clientWidth/2:0;
    frame.scrollTop=wide?frame.scrollHeight*cy-frame.clientHeight/2:0;
   };
   zoom.onclick=()=>scale(!frame.classList.contains('wide'));
   copy.onclick=e=>{
    const r=copy.getBoundingClientRect();
    scale(!frame.classList.contains('wide'),(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);
   };
   scale(true,x,y);
   copy.decode().then(()=>{if(frame.isConnected&&frame.classList.contains('wide'))scale(true,x,y)}).catch(()=>{});
  }
 };
 return btn;
}
async function paperPNG(item,img){
 await img.decode();
 const canvas=el('canvas','');
 canvas.width=1080;
 const ctx=canvas.getContext('2d');
 const font='30px -apple-system, system-ui, sans-serif';
 ctx.font=font;
 const lines=[];
 for(const line of paperText(item).split('\n')){
  let buf='';
  for(const c of line){
   if(ctx.measureText(buf+c).width>980){lines.push(buf);buf=''}
   buf+=c;
  }
  lines.push(buf);
 }
 const h=Math.round(960*img.naturalHeight/img.naturalWidth);
 canvas.height=h+lines.length*51+140;
 ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.font=font;ctx.fillStyle='#1c1c1e';
 lines.forEach((line,i)=>ctx.fillText(line,50,70+i*51));
 ctx.drawImage(img,60,80+lines.length*51,960,h);
 return new Promise((ok,fail)=>canvas.toBlob(blob=>blob?ok(blob):fail(),'image/png'));
}
function paperTools(item,a){
 const tools=el('div','','tools paper-tools');
 const source=el('button','教科書 p.'+item.page+'を見る','expand'),copy=el('button','ChatGPT用にコピー','copy');
 const note=el('small','');note.setAttribute('role','status');
 let restore;
 source.onclick=()=>$('#book').click();
 copy.onclick=async()=>{
  const text=paperText(item),img=a.closest('article').querySelector('.plate img');
  try{
   if(img)await navigator.clipboard.write([new ClipboardItem({'image/png':paperPNG(item,img),'text/plain':new Blob([text],{type:'text/plain'})})]);
   else await navigator.clipboard.writeText(text);
   clearTimeout(restore);
   copy.textContent='コピー済み ✓';
   restore=setTimeout(()=>{copy.textContent='ChatGPT用にコピー'},2000);
  }catch{
   const s=modal('問題をコピー','本文を選択してコピーしてください。');
   const field=el('textarea','');field.rows=10;field.value=text;field.readOnly=true;s.append(field);
   if(img){const pic=el('img','');pic.src=URL.createObjectURL(await paperPNG(item,img));s.append(pic);
    $('dialog').addEventListener('close',()=>URL.revokeObjectURL(pic.src),{once:true})}
   field.select();
  }
 };
 tools.append(source,copy,note);a.append(tools);
}
function paperPrompt(a,item){
 tableSizing?.disconnect();
 const t=item.print;
 const crumb=el('div','','bookline');
 crumb.append(el('span','問 '+item.number),el('b','教科書 p.'+item.page),el('small',item.subject+'　›　'+item.title));
 a.replaceChildren(crumb);
 if(t.body){
  const body=el('div','','reading');
  const canMark=t.body.length>=120||t.body.split('\n').filter(line=>/^[Ⅰ-ⅩアイウエオカキクケコP-Z]+[.．：:　\s]/u.test(line)).length>=3;
  for(const line of t.body.split('\n')){
   const p=el('p','');
   const match=line.match(/^([ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩ]+|[アイウエオカキクケコ]|[P-Z])(?:[.．：:　]|\s+)(.+)$/u);
   if(match){
    p.className='given';p.append(el('b',match[1]));
    const rest=el('span','');richText(rest,match[2]);p.append(rest);
    if(canMark)p.classList.add('markable');
   }else if(canMark){
    const segments=line.match(/(?:【[^】]*】|[^。【]|【(?![^】]*】))+。?|。/gu)||[];
    for(const sentence of segments){
     const span=el('span','','markable');
     richText(span,sentence);p.append(span);
    }
   }else richText(p,line);
   body.append(p);
  }
  if(item.title.includes('並べ替え')&&body.querySelectorAll('.given').length>=3)body.classList.add('ordering');
  if(canMark){
   let hinted=false;
   try{hinted=!!localStorage.getItem('spi:marker')}catch{}
   if(!hinted)body.dataset.hint='文をタップで目印';
   body.addEventListener('click',event=>{
    const mark=event.target.closest('.markable');
    if(!mark||!window.getSelection().isCollapsed)return;
    const old=body.querySelector('.marked');
    old?.classList.remove('marked');
    if(old!==mark)mark.classList.add('marked');
    try{localStorage.setItem('spi:marker','1')}catch{}
    if(!graded)remember();
   });
  }
  a.append(body);
 }
 if(t.table?.length)a.append(paperTable(t.table));
 if(t.svg)a.append(paperFigure(item));
 const ask=el('h1','');richText(ask,t.ask);a.append(ask);

}

// A timeline is precomputed with the lesson, with one sample per displayed unit.
function motionPanel(data){
 const panel=el('section','','motion');
 const title=el('h3',data.title),art=el('div','','motion-art');
 const bar=el('div','','motion-bar'),play=el('button','▶ 再生');
 const range=el('input'),note=el('p'),time=el('output');
 const stops=el('div','','motion-stops');
 art.innerHTML=data.svg;
 const tracks=data.tracks.map(([key,attr,values])=>[art.querySelector('[data-k="'+key+'"]'),attr,values]);
 panel.setAttribute('aria-live','off');time.setAttribute('aria-live','off');
 const end=data.times.length-1;
 range.type='range';range.min=0;range.max=end;range.step=1;
 range.setAttribute('aria-label',data.title+'の時間');
 const buttons=data.stops.map(([at,name])=>{
  const b=el('button',name);
  b.onclick=()=>{showTime(at);pause()};
  stops.append(b);return b;
 });
 let tick=0,frame=0;
 function showTime(value){
  tick=value;
  const n=Math.floor(value),a=Math.floor(value),b=Math.ceil(value);
  range.value=n;time.textContent=data.times[n];
  range.setAttribute('aria-valuetext',time.textContent);
  for(const [node,attr,values] of tracks){
   if(attr==='text')node.textContent=values[n];
   else node.setAttribute(attr,values[a]+(values[b]-values[a])*(value-a));
  }
  const phase=data.stops.findLastIndex(([at])=>n>=at);
  note.textContent=data.stops[phase][2];
  buttons.forEach((button,i)=>button.setAttribute('aria-pressed',i===phase));
 }
 function pause(){
  cancelAnimationFrame(frame);frame=0;
  play.textContent=tick===end?'↻':'▶';
  play.setAttribute('aria-label',tick===end?'最初から再生':'再生');
 }
 play.onclick=()=>{
  if(frame)return pause();
  if(tick===end)showTime(0);
  const start=performance.now(),from=tick;
  play.textContent='Ⅱ';play.setAttribute('aria-label','停止');
  function update(now){
   if(!panel.isConnected||document.hidden||$('dialog[open]')||$('aside.open'))return pause();
   showTime(Math.min(end,from+end*Math.max(0,now-start)/10000));
   if(tick===end)pause();
   else frame=requestAnimationFrame(update);
  }
  frame=requestAnimationFrame(update);
 };
 range.onpointerdown=pause;
 range.oninput=()=>{showTime(+range.value);pause()};
 play.className='motion-play';
 bar.append(range,time);
 if(buttons.length>3)bar.prepend(play);else stops.prepend(play);
 panel.append(title,art,bar,stops,note);
 showTime(0);pause();return panel;
}
