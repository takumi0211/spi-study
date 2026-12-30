'use strict';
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
  ctx.drawImage(img,x,y,w,h,0,offset,w,h);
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
function lessonPanel(data){
 const panel=el('section','','lesson');
 const prev=el('button','←'),play=el('button','▶ 再生'),next=el('button','→');
 const text=el('p',''),art=el('div','','drawing'),count=el('small','');
 let i=0,timer;
 const stop=()=>{clearInterval(timer);timer=null;play.textContent='▶ 再生'};
 const draw=()=>{
  const [caption,svg]=data.steps[i];
  art.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -2 368 224">'+svg+'</svg>';
  text.textContent=caption;count.textContent=(i+1)+' / '+data.steps.length;
  prev.disabled=!i;next.disabled=i===data.steps.length-1;
  if(next.disabled)stop();
 };
 prev.onclick=()=>{stop();i--;draw()};
 next.onclick=()=>{stop();i++;draw()};
 play.onclick=()=>{
  if(timer)return stop();
  if(next.disabled)i=0;
  draw();play.textContent='Ⅱ 停止';
  timer=setInterval(()=>{if(!panel.isConnected)return stop();i++;draw()},3600);
 };
 const bar=el('div','','bar');bar.append(prev,play,next,count);
 panel.append(el('h3',data.title),art,text,bar);draw();return panel;
}
