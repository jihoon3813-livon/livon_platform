'use strict';
const $ = s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const press=(selector,active)=> $$(selector).forEach(b=>b.setAttribute('aria-pressed',b===active?'true':'false'));
const scenes=[
 ['오전 8:32 · 거실 활동','거실에서 움직임이 감지됐어요.','거실의 활동 기록을 보고 부모님께 “오늘 아침은 어떻게 보내셨어요?” 하고 먼저 안부를 물어보세요.'],
 ['오후 2:15 · 현관문 열림','부모님 댁 현관문이 열렸어요.','문이 열린 시간은 외출 일정을 확인하는 단서가 돼요. 누가 드나들었는지, 어디에 계신지는 부모님께 직접 확인하세요.'],
 ['오후 7:42 · 도움 요청','부모님 댁에서 응급호출기 버튼을 눌렀어요.','부모님께 바로 연락해 상황을 확인하세요. 긴급한 도움이 필요한 경우에는 119로 신고하세요.']
];
function scene(button){
 press('[data-scene]',button);
 const [a,b,c]=scenes[Number(button.dataset.scene)];
 $('#msgTitle').textContent=a; $('#msgBody').textContent=b; $('#advice').textContent=c;
}
$$('[data-scene]').forEach(b=>b.onclick=()=>scene(b));
scene($('[data-scene]'));
$('.push').onclick=()=>scene($('[data-scene]'));
const devices={
 all:['set','돌봄 장비 다섯 종류의 구성 예시','장비를 선택해 사진과 쓰임을 살펴보세요. 케어비전이 집 안 센서의 신호를 모아 보호자 앱으로 전달해요.'],
 vision:['vision','케어비전 1대','여러 센서의 신호를 LTE로 전송하는 본체예요. 말벗 버튼을 누르면 미리 설정한 가족에게 전화를 걸 수 있어요.'],
 motion:['motion','활동량 감지기 4대','거실·주방·침실·욕실 입구 등 자주 지나는 곳에 배치해 움직임이 감지된 시간과 평소 생활 흐름을 살펴요.'],
 door:['door','출입문 감지기 1대','현관문과 문틀에 한 쌍으로 설치해요. 문이 열리고 닫힌 시각을 기록해 보호자 앱에서 확인할 수 있어요.'],
 fire:['fire','화재감지기 1대','집 안의 화재 징후를 감지하는 장비예요. 집 구조에 맞는 설치 위치와 점검 방법을 안내해요.'],
 help:['help','응급호출기 1대','침대나 소파처럼 손이 닿기 쉬운 곳에 두세요. 도움이 필요하면 버튼을 눌러 호출 신호를 보낼 수 있어요.']
};
$$('[data-device]').forEach(button=>button.onclick=()=>{
 press('[data-device]',button);
 const key=button.dataset.device,[src,alt,desc]=devices[key];
 $('#deviceImg').src='/smartcare60/assets/'+src+'.webp'; $('#deviceImg').alt=alt;
 $('.device-photo').classList.toggle('single',key!=='all');
 $('#deviceCaption').textContent=key==='all'?'구성 예시 · 실제 설치 수량은 총 8대입니다.':alt;
 $('#deviceInfo').textContent=desc;
});
const rooms={
 living:['거실','케어비전과 활동량 감지기','가족과 통화할 때 쓰기 편한 소파 옆에 케어비전을 두고, 자주 지나는 곳에 감지기를 설치해요.'],
 kitchen:['주방','식탁 주변의 움직임','아침에 주방을 지나거나 식탁에 머물 때의 움직임을 살펴요. 활동 기록만으로 식사 여부까지는 알 수 없어요.'],
 bed:['침실','손을 뻗으면 닿는 응급호출기','잠자리에서 일어나지 않아도 손이 닿는 위치를 함께 찾아요. 활동량 감지기는 침실의 동선을 고려해 배치해요.'],
 entry:['현관','문이 열린 시간을 기록해요','출입문 감지기를 현관문과 문틀에 설치해 문이 열리고 닫히는 시각을 기록해요. 실제 설치 위치는 현장에 따라 달라져요.']
};
function room(b){
 press('[data-room]',b);
 const [a,t,x]=rooms[b.dataset.room];
 $('#roomTag').textContent=a+' · 설치 예시';$('#roomTitle').textContent=t;$('#roomDesc').textContent=x;
}
$$('[data-room]').forEach(b=>b.onclick=()=>room(b));room($('[data-room]'));
$$('[data-mode]').forEach(b=>b.onclick=()=>{
 press('[data-mode]',b);const device=b.dataset.mode==='device';
 $('#deviceView').hidden=!device;$('#roomView').hidden=device;
});
const product=$('#consultProduct'),topic=$('#consultTopic'),consult=$('#consultDialog'),care=$('#careDialog'),specDialog=$('#productSpecDialog');
let copiedTimer;
let catalogProducts=[
 {name:'LG가전',model:'LG가전',summary:'매일 쓰는 가전을 바꿀 때',fallbackArt:'art0',specs:[{label:'구분',value:'LG전자 생활·주방·헬스케어 가전'},{label:'약정',value:'60개월 렌탈 · 만기 후 고객 소유'}]},
 {name:'매트리스',model:'매트리스',summary:'부모님 잠자리를 새로 준비할 때',fallbackArt:'art1',specs:[{label:'구분',value:'시니어 맞춤 프리미엄 매트리스'},{label:'약정',value:'60개월 렌탈 · 만기 후 고객 소유'}]},
 {name:'운동기구',model:'운동기구',summary:'집에서 꾸준히 운동하고 싶을 때',fallbackArt:'art2',specs:[{label:'구분',value:'실내 유산소·근력 헬스케어 기구'},{label:'약정',value:'60개월 렌탈 · 만기 후 고객 소유'}]}
];
const summaries={
 '설치 가능 여부':'부모님 댁에 장비 5종 8대를 설치할 수 있는지, 설치비가 따로 있는지 궁금합니다.',
 '제품 모델과 규격':'선택 가능한 모델과 규격, 배송·설치 조건을 안내해 주세요.',
 '간병 이용 조건':'간병 대상과 이용 가능한 지역, 시간 기준, 추가 비용과 배정 절차를 알고 싶습니다.',
 '렌탈료와 만기 조건':'60개월 납부 후 소유권과 월 16,500원 멤버십에 포함된 기능을 알고 싶습니다.',
 '이전 설치와 중도해지':'이사나 시설 입소 시 이전 설치 비용과 중도해지 정산 기준을 알고 싶습니다.'
};
function draft(){
 $('#memoText').textContent='리본 안심케어 60 월 59,800원 상품을 문의드립니다. '+(product.value?'관심 제품은 '+product.value+'입니다. ':'')+summaries[topic.value];
 clearTimeout(copiedTimer); $('#copy span').textContent='메모 복사';
}
function choose(s){
 product.value=s;
 $$('[data-item]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.item===s)));
 $('#choiceCta').textContent=s?s+' 상담하기':'제품 선택 상담하기';
 $('#picked').textContent=s?'헬스케어 제품 1종 · '+s:'헬스케어 제품 1종 선택';
 draft();
}
function esc(v){return String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
function openSpecModal(p){
 if(!specDialog||!p)return;
 const itemName=p.name||p.model||'';
 $('#specModel').textContent=p.model&&p.model!==itemName?p.model:'제품 상세 스펙';
 $('#specTitle').textContent=itemName;
 $('#specSummary').textContent=p.summary||'';
 const thumbs=Array.isArray(p.thumbnails)?p.thumbnails.filter(Boolean):[];
 const mainUrl=p.selectedThumbnail||thumbs[0]||'';
 const mainImg=$('#specMainImg'),thumbsEl=$('#specThumbs');
 if(mainUrl){mainImg.src=mainUrl;mainImg.alt=itemName;mainImg.hidden=false}
 else{mainImg.hidden=true;mainImg.src=''}
 if(thumbs.length>1){
  thumbsEl.hidden=false;
  thumbsEl.innerHTML=thumbs.map(u=>`<button type="button" class="${u===mainUrl?'is-active':''}" data-spec-thumb="${esc(u)}"><img src="${esc(u)}" alt=""></button>`).join('');
  thumbsEl.querySelectorAll('[data-spec-thumb]').forEach(tb=>{
   tb.onclick=()=>{
    mainImg.src=tb.dataset.specThumb;
    thumbsEl.querySelectorAll('[data-spec-thumb]').forEach(x=>x.classList.toggle('is-active',x===tb));
   };
  });
 }else{thumbsEl.hidden=true;thumbsEl.innerHTML=''}
 const specs=Array.isArray(p.specs)?p.specs:[];
 $('#specTable').innerHTML=specs.length
  ?specs.map(s=>`<div><dt>${esc(s.label)}</dt><dd>${esc(s.value)}</dd></div>`).join('')
  :'<div><dt>안내</dt><dd>상세 모델 및 규격은 상담 시 안내해 드립니다.</dd></div>';
 $('#specPickBtn').onclick=()=>{choose(itemName);specDialog.close()};
 $('#specConsultBtn').onclick=()=>{choose(itemName);specDialog.close();topic.value='제품 모델과 규격';if(consultDone&&!consultDone.hidden){consultDone.hidden=true;consultForm.hidden=false}draft();consult.showModal();consult.scrollTop=0};
 specDialog.showModal();
 specDialog.scrollTop=0;
}
function bindChoiceCards(){
 $$('[data-item]').forEach(b=>b.onclick=()=>{
  const idx=Number(b.dataset.prodIdx);
  const prod=Number.isInteger(idx)&&catalogProducts[idx]?catalogProducts[idx]:catalogProducts.find(x=>(x.name||x.model)===b.dataset.item);
  choose(b.dataset.item);
  if(prod)openSpecModal(prod);
 });
}
let expandedChoices=false;
let lastLoadedCols=3,lastLoadedItems=[];
function renderProductChoices(cols,items){
 const grid=$('.choices');
 if(!grid)return;
 lastLoadedCols=cols===4?4:3;
 lastLoadedItems=Array.isArray(items)?items:[];
 const c=lastLoadedCols;
 const limit=c===4?8:9;
 const allVisible=lastLoadedItems.filter(p=>p&&p.visible!==false);
 if(!allVisible.length)return;
 const visible=expandedChoices?allVisible:allVisible.slice(0,limit);
 catalogProducts=allVisible;
 grid.classList.remove('cols-3','cols-4');
 grid.classList.add(c===4?'cols-4':'cols-3');
 grid.innerHTML=visible.map((p,idx)=>{
  const rawName=p.name||p.model||'';
  const modelCode=(p.model||'').trim();
  const displayName=modelCode&&rawName.endsWith(`(${modelCode})`)?rawName.slice(0,-(modelCode.length+2)).trim():rawName;
  const thumb=p.selectedThumbnail||(Array.isArray(p.thumbnails)&&p.thumbnails[0])||'';
  const mediaHtml=thumb
   ?`<img class="choice-thumb" src="${esc(thumb)}" alt="${esc(displayName)}" loading="lazy">`
   :`<span class="product ${esc(p.fallbackArt||'art0')}"></span>`;
  const modelHtml=modelCode&&modelCode!==displayName?`<span class="choice-model">${esc(modelCode)}</span>`:'';
  return `<button type="button" data-item="${esc(rawName)}" data-prod-idx="${idx}" aria-pressed="${String(product.value===rawName)}"><span class="tick"><svg><use href="#check"/></svg></span>${mediaHtml}<b>${esc(displayName)}</b>${modelHtml}<small>${esc(p.summary||'')}</small></button>`;
 }).join('');
 const moreBtn=$('#choiceMoreBtn');
 if(moreBtn){
  if(allVisible.length>limit){
   moreBtn.hidden=false;
   moreBtn.textContent=expandedChoices?'제품 접기':`제품 더보기 (+${allVisible.length-limit})`;
   moreBtn.onclick=()=>{expandedChoices=!expandedChoices;renderProductChoices(lastLoadedCols,lastLoadedItems)};
  }else{
   moreBtn.hidden=true;
  }
 }
 const prev=product.value;
 product.innerHTML='<option value="">상담 후 결정</option>'+allVisible.map(p=>`<option>${esc(p.name||p.model||'')}</option>`).join('');
 if(allVisible.some(p=>(p.name||p.model)===prev))product.value=prev;
 bindChoiceCards();
}
bindChoiceCards();
(async()=>{
 try{
  const url=window.LIVON_CONVEX_URL;
  if(!url)return;
  const res=await fetch(url+'/api/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({path:'site:getSmartCare60Products',args:{},format:'json'})});
  if(!res.ok)return;
  const json=await res.json();
  const data=json&&json.status==='success'?json.value:json;
  if(data&&Array.isArray(data.products)&&data.products.length){
   renderProductChoices(data.columns,data.products);
  }
 }catch{}
})();
product.onchange=()=>choose(product.value);topic.onchange=draft;
$('#copy').onclick=async()=>{
 const memo=$('#memoText'),label=$('#copy span');
 try{await navigator.clipboard.writeText(memo.textContent);label.textContent='복사했어요'}
 catch{
  const range=document.createRange(),sel=window.getSelection();range.selectNodeContents(memo);sel.removeAllRanges();sel.addRange(range);
  try{if(document.execCommand('copy')){label.textContent='복사했어요';sel.removeAllRanges()}else{label.textContent='선택된 문구를 복사하세요'}}catch{label.textContent='선택된 문구를 복사하세요'}
 }
 clearTimeout(copiedTimer);copiedTimer=setTimeout(()=>label.textContent='메모 복사',3500);
};
$$('dialog').forEach(d=>{
 d.querySelector('.dismiss').onclick=()=>d.close();
 d.addEventListener('click',e=>{if(e.target===d)d.close()});
});
$('[data-more]').onclick=()=>care.showModal();
$$('[data-consult]').forEach(b=>{
 b.setAttribute('aria-haspopup','dialog');
 b.onclick=()=>{
  menu(false);
  if(care.open)care.close();
  if(b.dataset.topic)topic.value=b.dataset.topic;
  else if(b.id==='choiceCta')topic.value='제품 모델과 규격';
  else if(b.closest('#price'))topic.value='렌탈료와 만기 조건';
  else if(b.closest('#roomView'))topic.value='설치 가능 여부';
  if(consultDone&&!consultDone.hidden){consultDone.hidden=true;consultForm.hidden=false}
  if(consultError)showError('');
  draft();consult.showModal();consult.scrollTop=0;
 };
});
const menuBtn=$('#navBtn'),nav=$('#nav');
function menu(open){
 nav.classList.toggle('open',open);
 menuBtn.setAttribute('aria-expanded',String(open));
 menuBtn.setAttribute('aria-label',open?'메뉴 닫기':'메뉴 열기');
 menuBtn.querySelector('use').setAttribute('href',open?'#close':'#menu');
}
menuBtn.onclick=()=>menu(!nav.classList.contains('open'));
document.addEventListener('click',e=>{if(!e.target.closest('#navBtn'))menu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){menu(false);menuBtn.focus()}});
const links=$$('#nav a'), mobile=$('.mobile-bar');
function position(){
 let current=null;for(const link of links){if($(link.hash).getBoundingClientRect().top<=100)current=link}
 links.forEach(a=>a.classList.toggle('on',a===current));
 mobile.hidden=$('.hero').getBoundingClientRect().bottom>80||$('.outro').getBoundingClientRect().top<window.innerHeight-60;
}
window.addEventListener('scroll',position,{passive:true});window.addEventListener('resize',position);position();draft();

function getSessionId(){
 try{
  let sid=sessionStorage.getItem('livon_sid');
  if(!sid){sid='s-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);sessionStorage.setItem('livon_sid',sid)}
  return sid;
 }catch{return 's-'+Date.now().toString(36)}
}
function getVisitorId(){
 try{
  let vid=localStorage.getItem('livon_vid');
  if(!vid){vid='v-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);localStorage.setItem('livon_vid',vid)}
  return vid;
 }catch{return getSessionId()}
}
(function recordVisit(){
 const site=(window.LIVON_CONVEX_SITE_URL||'').replace(/\/+$/,'');
 if(!site)return;
 const p=new URLSearchParams(location.search);
 fetch(site+'/api/track',{
  method:'POST',
  headers:{'Content-Type':'application/json'},
  body:JSON.stringify({
   sessionId:getSessionId(),
   visitorId:getVisitorId(),
   landingSlug:'smartcare60',
   path:location.pathname+location.search,
   referrer:document.referrer||'',
   utmSource:p.get('utm_source')||undefined,
   utmMedium:p.get('utm_medium')||undefined,
   utmCampaign:p.get('utm_campaign')||undefined,
   userAgent:navigator.userAgent||'',
   screenSize:window.screen.width+'x'+window.screen.height,
   language:navigator.language||''
  })
 }).catch(()=>{});
})();

const consultForm=$('#consultForm'),consultDone=$('#consultDone'),consultError=$('#consultError'),consultSubmitBtn=$('#consultSubmitBtn'),consultPhone=$('#consultPhone'),consultResetBtn=$('#consultResetBtn');
function showError(msg){
 consultError.textContent=msg;
 consultError.hidden=!msg;
}
if(consultPhone){
 consultPhone.addEventListener('input',()=>{
  const d=consultPhone.value.replace(/\D/g,'').slice(0,11);
  if(d.length<=3)consultPhone.value=d;
  else if(d.length<=7)consultPhone.value=d.slice(0,3)+'-'+d.slice(3);
  else consultPhone.value=d.slice(0,3)+'-'+d.slice(3,d.length===10?6:7)+'-'+d.slice(d.length===10?6:7);
 });
}
let submitting=false;
if(consultForm){
 consultForm.addEventListener('submit',async e=>{
  e.preventDefault();
  if(submitting)return;
  showError('');
  const name=$('#consultName').value.trim();
  const phone=consultPhone.value.trim();
  const region=$('#consultRegion').value.trim();
  const agreed=$('#consultAgree').checked;
  if(!name){showError('성함을 입력해 주세요.');$('#consultName').focus();return}
  if(phone.replace(/\D/g,'').length<9){showError('올바른 연락처를 입력해 주세요.');consultPhone.focus();return}
  if(!region){showError('설치 희망 시·군·구를 입력해 주세요.');$('#consultRegion').focus();return}
  if(!agreed){showError('개인정보 수집·이용에 동의해 주세요.');$('#consultAgree').focus();return}
  const base=(window.LIVON_CONVEX_URL||'').replace(/\/+$/,'');
  if(!base){showError('서버 연결 설정을 찾을 수 없습니다. 1600-7835로 전화 상담을 이용해 주세요.');return}
  submitting=true;
  consultSubmitBtn.disabled=true;
  consultSubmitBtn.textContent='접수 중...';
  const ctrl=new AbortController();
  const timer=setTimeout(()=>ctrl.abort(),15000);
  try{
   const p=new URLSearchParams(location.search);
   const selected=product.value||'상담 후 결정';
   const resp=await fetch(base+'/api/mutation',{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    signal:ctrl.signal,
    body:JSON.stringify({
     path:'submissions:submitCareRequest',
     args:{
      name,
      phone,
      region,
      preferredStartDate:topic.value,
      message:$('#memoText').textContent,
      productCode:'LIVON_CARE_60',
      productName:'리본 안심케어 60',
      selectedOption:selected,
      landingSlug:'smartcare60',
      sessionId:getSessionId(),
      referrer:document.referrer||'',
      utmSource:p.get('utm_source')||undefined,
      utmMedium:p.get('utm_medium')||undefined,
      utmCampaign:p.get('utm_campaign')||undefined
     },
     format:'json'
    })
   });
   const data=await resp.json().catch(()=>({}));
   const code=data&&data.value&&data.value.requestCode;
   if(!resp.ok||data.status==='error'||!code){
    throw new Error((data&&data.errorMessage)||'상담 접수에 실패했습니다. 잠시 후 다시 시도하거나 1600-7835로 전화해 주세요.');
   }
   $('#consultCodeText').textContent='접수번호: '+code;
   consultForm.hidden=true;
   consultDone.hidden=false;
   consultForm.reset();
  }catch(err){
   showError(err&&err.name==='AbortError'?'응답 시간이 초과되었습니다. 다시 시도하거나 1600-7835로 전화해 주세요.':(err&&err.message)||'상담 접수에 실패했습니다.');
  }finally{
   clearTimeout(timer);
   submitting=false;
   consultSubmitBtn.disabled=false;
   consultSubmitBtn.textContent='상담 신청 접수하기';
  }
 });
}
if(consultResetBtn){
 consultResetBtn.onclick=()=>{
  consultDone.hidden=true;
  consultForm.hidden=false;
  showError('');
 };
}
