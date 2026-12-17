'use strict';
const $=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s));
const on=(s,fn)=>all(s).forEach(el=>el.addEventListener('click',fn));
const dock=$('.dock'), hero=$('.hero'), ending=$('.ending');
function positionBar(){
  const show=hero.getBoundingClientRect().bottom<65 && ending.getBoundingClientRect().top>innerHeight*.75;
  if(dock.classList.contains('on')===show)return;
  dock.classList.toggle('on',show);
  dock.toggleAttribute('inert',!show);
  dock.setAttribute('aria-hidden',String(!show));
}
addEventListener('scroll',positionBar,{passive:true});
addEventListener('resize',positionBar);positionBar();
on('[data-details]',e=>{
  const dest=document.getElementById(e.currentTarget.dataset.details);
  dest.open=true;dest.querySelector('summary').focus({preventScroll:true});
  dest.scrollIntoView({block:'center'});
});
const pass=$('#pass');
on('#pass,#turn',()=>{
  const flipped=pass.getAttribute('aria-pressed')!=='true';
  pass.setAttribute('aria-pressed',String(flipped));
  pass.setAttribute('aria-label',flipped?'VIP 이용권 앞면 보기':'VIP 이용권 뒷면 보기');
  $('#turn span').textContent=flipped?'이용권 앞면 보기':'이용권 뒤집어 보기';
});
on('[data-photo]',()=>$('#studio-modal').showModal());
on('[data-contact]',()=>$('#contact-modal').showModal());
on('[data-close]',e=>e.currentTarget.closest('dialog').close());
all('dialog').forEach(dialog=>dialog.addEventListener('click',e=>{
  if(e.target!==dialog)return;
  const {left,right,top,bottom}=dialog.getBoundingClientRect();
  if(e.clientX<left||e.clientX>right||e.clientY<top||e.clientY>bottom)dialog.close();
}));
const message=$('#message'),copy=$('#copy');
function refreshText(){
  let topics=all('.topics input:checked').map(i=>i.value);
  message.value='안녕하세요. 부모님께 효도한팩을 선물하고 싶어요. '+(topics.length?topics.join(', ')+'에 대해 안내받을 수 있을까요?':'상품 구성을 안내해 주실 수 있을까요?');
  copy.textContent='문구 복사';
}
all('.topics input').forEach(el=>el.addEventListener('change',refreshText));refreshText();
message.addEventListener('input',()=>{copy.textContent='문구 복사'});
let copiedTimer;
on('#copy',async()=>{
  if(!message.value.trim())refreshText();
  let done=false;
  try{await navigator.clipboard.writeText(message.value);done=true}catch(e){
    message.focus();message.select();
    try{done=document.execCommand('copy')}catch(e){}
  }
  copy.textContent=done?'복사했어요':'직접 복사하기';clearTimeout(copiedTimer);
  copiedTimer=setTimeout(()=>copy.textContent='문구 복사',2700);
});

// Position a local photo on the two printable surfaces of the sample product.
const canvas=$('canvas'),c=canvas.getContext('2d'),scene=$('.mockup img'),zoom=$('#zoom'),upload=$('#upload'),info=$('#preview-message');
const frame=document.createElement('canvas');frame.width=900;frame.height=600;
const f=frame.getContext('2d');
let fileImg=null,panX=0,panY=0,drag=null,sequence=0,redraw=0;
const clamp=(v,n)=>Math.min(n,Math.max(-n,v));
function draw(){
  redraw=0;
  if(!fileImg)return;
  const scale=Math.max(900/fileImg.width,600/fileImg.height)*Number(zoom.value);
  const w=fileImg.width*scale,h=fileImg.height*scale;
  panX=clamp(panX,(w-900)*.5);panY=clamp(panY,(h-600)*.5);
  f.fillStyle='#fff3ea';f.fillRect(0,0,900,600);f.imageSmoothingQuality='high';
  f.drawImage(fileImg,450-w*.5+panX,300-h*.5+panY,w,h);
  c.drawImage(scene,0,0,1536,1024);
  c.save();c.beginPath();
  c.moveTo(415,108);c.lineTo(1050,120);c.quadraticCurveTo(1085,120,1083,154);c.lineTo(1054,556);
  c.quadraticCurveTo(1052,593,1019,592);c.lineTo(375,553);c.quadraticCurveTo(345,552,349,522);
  c.lineTo(387,139);c.quadraticCurveTo(390,108,415,108);c.closePath();c.clip();
  // Each row follows the slight perspective of the gold frame.
  for(let y=0;y<600;y+=2){
    let t=y/600;
    c.setTransform((701+10*t)/900,(13+30*t)/900,-.057,.80,385-39*t,105+448*t);
    c.drawImage(frame,0,y,900,3,0,0,900,3.6);
  }
  c.resetTransform();
  let glaze=c.createLinearGradient(350,475,1080,140);
  glaze.addColorStop(0,'#5b320c18');glaze.addColorStop(.45,'#ffc6a20c');glaze.addColorStop(.6,'#ffe9dc1e');glaze.addColorStop(1,'#672b0322');
  c.fillStyle=glaze;c.fillRect(330,95,780,530);
  c.shadowColor='#38160099';c.shadowBlur=14;c.strokeStyle='#52340b33';c.lineWidth=4;c.stroke();c.restore();
  c.save();c.beginPath();c.moveTo(1079,593);c.quadraticCurveTo(1215,634,1378,592);c.lineTo(1369,858);c.quadraticCurveTo(1222,910,1076,859);c.closePath();c.clip();
  c.fillStyle='#efdfd3';c.fillRect(1070,590,315,318);
  // Curve the print around the ceramic walls and preserve the highlights.
  for(let x=0;x<304;x++){
    let u=(x/303)*2-1,dist=Math.asin(u)/Math.PI+.5;
    let dy=24*u*u;
    c.drawImage(frame,dist*894,0,6,600,1076+x,614-dy,1.65,273);
  }
  let light=c.createLinearGradient(1076,0,1380,0);
  for(let [x,t] of [[0,'#ffffff90'],[.07,'#601e001e'],[.21,'#fff8f333'],[.54,'#ffe2c01d'],[.85,'#491c0b40'],[.96,'#fff3cf44'],[1,'#37070044']])light.addColorStop(x,t);
  c.fillStyle=light;c.fillRect(1068,570,325,330);c.restore();
}
function queueDraw(){if(!redraw)redraw=requestAnimationFrame(draw)}
function setMode(active){
  $('#tools').hidden=$('#save').hidden=canvas.hidden=!active;
  scene.hidden=$('#demo').hidden=active;
  $('#choose span').textContent=active?'다른 사진 선택':'사진 선택하기';
}
function clearPhoto(){
  sequence++;fileImg=null;drag=null;panX=panY=0;zoom.value='1';upload.value='';
  c.clearRect(0,0,1536,1024);f.clearRect(0,0,900,600);setMode(false);info.textContent='';
}
async function preview(src,example=false){
  const id=++sequence;
  info.textContent='사진을 불러오고 있어요.';
  try{
    const im=new Image();im.src=src;
    await Promise.all([im.decode(),scene.decode()]);
    if(id!==sequence)return;
    fileImg=im;panX=panY=0;zoom.value='1';draw();setMode(true);
    info.textContent=(example?'예시 사진이에요. ':'')+'사진을 끌어 위치를 맞추고 크기를 조절하세요.';
  }catch(err){if(id===sequence)info.textContent='사진을 열 수 없어요. JPG, PNG, WebP 사진으로 다시 선택해 주세요.'}
  finally{if(!example)URL.revokeObjectURL(src)}
}
on('#choose',()=>upload.click());
on('#demo',()=>preview('/hyodo/assets/sample.webp',true));
on('#reset',clearPhoto);
upload.addEventListener('change',()=>{
  const file=upload.files[0];upload.value='';
  if(!file)return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>25*1024*1024){
    info.textContent='25MB 이하의 JPG, PNG, WebP 파일을 선택해 주세요.';return;
  }
  preview(URL.createObjectURL(file));
});
zoom.addEventListener('input',queueDraw);
canvas.addEventListener('pointerdown',e=>{
  if(!fileImg||!e.isPrimary)return;
  canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,px:panX,py:panY};
});
canvas.addEventListener('pointermove',e=>{
  if(!drag||!e.isPrimary)return;
  let d=1970/canvas.clientWidth;
  panX=drag.px+(e.clientX-drag.x)*d;panY=drag.py+(e.clientY-drag.y)*d;queueDraw();
});
canvas.addEventListener('lostpointercapture',()=>drag=null);
canvas.addEventListener('keydown',e=>{
  let delta=({ArrowLeft:[-12,0],ArrowRight:[12,0],ArrowUp:[0,-12],ArrowDown:[0,12]})[e.key];
  if(!delta)return;e.preventDefault();panX+=delta[0];panY+=delta[1];queueDraw();
});
on('#save',()=>{
  if(!fileImg)return;draw();
  canvas.toBlob(blob=>{
    if(!blob){info.textContent='저장할 수 없어요. 사진을 다시 선택해 주세요.';return}
    const link=document.createElement('a');link.download='효도한팩_우리가족_미리보기.jpg';link.href=URL.createObjectURL(blob);document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  },'image/jpeg',.94);
});
addEventListener('pagehide',clearPhoto);

// Keep interest selection in this tab. Only the consultation method goes into the note.
on('.concerns button',e=>{
  const choice=e.currentTarget;
  all('.concerns button').forEach(item=>item.setAttribute('aria-pressed',String(item===choice)));
  $('#concern-title').textContent=choice.dataset.group;
  $('#ingredient').textContent=choice.dataset.nutrient;
});
on('#category-contact',()=>{
  if(!$('#topic-category').checked){
    $('#topic-category').checked=true;
    refreshText();
  }
  $('#contact-modal').showModal();
});
