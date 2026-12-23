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
const product=$('#consultProduct'),consult=$('#consultDialog'),care=$('#careDialog'),specDialog=$('#productSpecDialog'),smartcareDetailDialog=$('#smartcareDetailDialog'),smartcareDetailFrame=$('#smartcareDetailFrame'),smartcareDetailLoading=$('#smartcareDetailLoading');
const openSmartcareDetailBtn=$('#openSmartcareDetailBtn');
if(openSmartcareDetailBtn&&smartcareDetailDialog){
 openSmartcareDetailBtn.onclick=()=>{
  menu(false);
  if(smartcareDetailFrame&&!smartcareDetailFrame.getAttribute('src')){
   if(smartcareDetailLoading)smartcareDetailLoading.classList.remove('is-hidden');
   smartcareDetailFrame.addEventListener('load',()=>{
    if(smartcareDetailLoading)smartcareDetailLoading.classList.add('is-hidden');
   },{once:true});
   smartcareDetailFrame.setAttribute('src','/smartcare.html?embed=modal');
  }
  smartcareDetailDialog.showModal();
 };
 smartcareDetailDialog.addEventListener('close',()=>{
  try{
   if(smartcareDetailFrame&&smartcareDetailFrame.contentWindow){
    smartcareDetailFrame.contentWindow.postMessage({type:'livon:resetMedia'},location.origin);
   }
  }catch{}
 });
}
window.addEventListener('message',e=>{
 if(e.origin!==location.origin||!e.data)return;
 if(e.data.type==='livon:openConsult'){
  if(smartcareDetailDialog&&smartcareDetailDialog.open)smartcareDetailDialog.close();
  currentTopic=e.data.topic||'설치 가능 여부';
  const fr=$('.form-row');if(fr)fr.hidden=false;
  if(consultDone&&!consultDone.hidden){consultDone.hidden=true;consultForm.hidden=false}
  if(consultError)showError('');
  consult.showModal();consult.scrollTop=0;
 }
});
let currentTopic='설치 가능 여부';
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
function buildConsultMessage(){
 return '리본 안심케어 60 월 59,800원 상품을 문의드립니다. '+(product.value?'선택한 사은품은 '+product.value+'입니다. ':'')+(summaries[currentTopic]||'');
}
function choose(s){
 product.value=s;
 $$('[data-item]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.item===s)));
 $('#choiceCta').textContent=s?s+' 상담하기':'제품 선택 상담하기';
 $('#picked').textContent=s?'헬스케어 제품 1종 · '+s:'헬스케어 제품 1종 선택';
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
 $('#specConsultBtn').onclick=()=>{choose(itemName);specDialog.close();currentTopic='제품 모델과 규격';const fr=$('.form-row');if(fr)fr.hidden=false;if(consultDone&&!consultDone.hidden){consultDone.hidden=true;consultForm.hidden=false}consult.showModal();consult.scrollTop=0};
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
product.onchange=()=>choose(product.value);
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
  if(b.dataset.topic)currentTopic=b.dataset.topic;
  else if(b.id==='choiceCta')currentTopic='제품 모델과 규격';
  else if(b.closest('#price'))currentTopic='렌탈료와 만기 조건';
  else if(b.closest('#roomView'))currentTopic='설치 가능 여부';
  const fr=$('.form-row');if(fr)fr.hidden=false;
  if(consultDone&&!consultDone.hidden){consultDone.hidden=true;consultForm.hidden=false}
  if(consultError)showError('');
  consult.showModal();consult.scrollTop=0;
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
window.addEventListener('scroll',position,{passive:true});window.addEventListener('resize',position);position();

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
 const ch=(p.get('ch')||'').trim().toLowerCase();
 if(ch)try{sessionStorage.setItem('livon_ad_code',ch)}catch{}
 let savedCh='';try{savedCh=sessionStorage.getItem('livon_ad_code')||''}catch{}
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
   adCode:ch||savedCh||undefined,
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
const KR_REGIONS={
 '서울특별시':['강남구','강동구','강북구','강서구','관악구','광진구','구로구','금천구','노원구','도봉구','동대문구','동작구','마포구','서대문구','서초구','성동구','성북구','송파구','양천구','영등포구','용산구','은평구','종로구','중구','중랑구'],
 '경기도':['수원시','용인시','성남시','부천시','화성시','안산시','안양시','평택시','시흥시','김포시','광주시','광명시','군포시','하남시','오산시','이천시','안성시','의왕시','양평군','여주시','과천시','고양시','남양주시','파주시','의정부시','양주시','구리시','포천시','동두천시','가평군','연천군'],
 '인천광역시':['계양구','미추홀구','남동구','동구','부평구','서구','연수구','중구','강화군','옹진군'],
 '부산광역시':['강서구','금정구','기장군','남구','동구','동래구','부산진구','북구','사상구','사하구','서구','수영구','연제구','영도구','중구','해운대구'],
 '대구광역시':['군위군','남구','달서구','달성군','동구','북구','서구','수성구','중구'],
 '대전광역시':['대덕구','동구','서구','유성구','중구'],
 '광주광역시':['광산구','남구','동구','북구','서구'],
 '울산광역시':['남구','동구','북구','울주군','중구'],
 '세종특별자치시':['세종시 전체'],
 '강원특별자치도':['강릉시','고성군','동해시','삼척시','속초시','양구군','양양군','영월군','원주시','인제군','정선군','철원군','춘천시','태백시','평창군','홍천군','화천군','횡성군'],
 '충청북도':['괴산군','단양군','보은군','영동군','옥천군','음성군','제천시','증평군','진천군','청주시','충주시'],
 '충청남도':['계룡시','공주시','금산군','논산시','당진시','보령시','부여군','서산시','서천군','아산시','예산군','천안시','청양군','태안군','홍성군'],
 '전북특별자치도':['고창군','군산시','김제시','남원시','무주군','부안군','순창군','완주군','익산시','임실군','장수군','전주시','정읍시','진안군'],
 '전라남도':['강진군','고흥군','곡성군','광양시','구례군','나주시','담양군','목포시','무안군','보성군','순천시','신안군','여수시','영광군','영암군','완도군','장성군','장흥군','진도군','함평군','해남군','화순군'],
 '경상북도':['경산시','경주시','고령군','구미시','김천시','문경시','봉화군','상주시','성주군','안동시','영덕군','영양군','영주시','영천시','예천군','울릉군','울진군','의성군','청도군','청송군','칠곡군','포항시'],
 '경상남도':['거제시','거창군','고성군','김해시','남해군','밀양시','사천시','산청군','양산시','의령군','진주시','창녕군','창원시','통영시','하동군','함안군','함양군','합천군'],
 '제주특별자치도':['서귀포시','제주시']
};
const sidoEl=$('#consultSido'),sigunguEl=$('#consultSigungu');
if(sidoEl&&sigunguEl){
 sidoEl.innerHTML='<option value="">시/도 선택</option>'+Object.keys(KR_REGIONS).map(s=>`<option value="${s}">${s}</option>`).join('');
 sidoEl.addEventListener('change',()=>{
  const list=KR_REGIONS[sidoEl.value]||[];
  sigunguEl.innerHTML='<option value="">시/군/구 선택</option>'+list.map(g=>`<option value="${g}">${g}</option>`).join('');
  sigunguEl.disabled=!list.length;
  if(list.length===1)sigunguEl.value=list[0];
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
  const sido=sidoEl?sidoEl.value.trim():'';
  const sigungu=sigunguEl?sigunguEl.value.trim():'';
  const region=sido&&sigungu?(sigungu==='세종시 전체'?sido:`${sido} ${sigungu}`):'';
  const agreed=$('#consultAgree').checked;
  if(!name){showError('성함을 입력해 주세요.');$('#consultName').focus();return}
  if(phone.replace(/\D/g,'').length<9){showError('올바른 연락처를 입력해 주세요.');consultPhone.focus();return}
  if(!sido){showError('설치 희망 시/도를 선택해 주세요.');sidoEl?.focus();return}
  if(!sigungu){showError('설치 희망 시/군/구를 선택해 주세요.');sigunguEl?.focus();return}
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
      preferredStartDate:currentTopic,
      message:($('#consultMessage')?.value||'').trim()||undefined,
      productCode:'LIVON_CARE_60',
      productName:'리본 안심케어 60',
      selectedOption:selected,
      landingSlug:'smartcare60',
      sessionId:getSessionId(),
      referrer:document.referrer||'',
      utmSource:p.get('utm_source')||undefined,
      utmMedium:p.get('utm_medium')||undefined,
      utmCampaign:p.get('utm_campaign')||undefined,
      adCode:(p.get('ch')||(function(){try{return sessionStorage.getItem('livon_ad_code')||''}catch{return ''}})()).trim().toLowerCase()||undefined
     },
     format:'json'
    })
   });
   const data=await resp.json().catch(()=>({}));
   const code=data&&data.value&&data.value.requestCode;
   if(!resp.ok||data.status==='error'||!code){
    throw new Error((data&&data.errorMessage)||'상담 접수에 실패했습니다. 잠시 후 다시 시도하거나 1600-7835로 전화해 주세요.');
   }
   const fr=$('.form-row');if(fr)fr.hidden=true;
   const giftEl=$('#consultGiftReadonly');
   if(giftEl){giftEl.innerHTML=`<b>선택한 사은품</b>${esc(selected)}`;giftEl.hidden=false}
   consultForm.hidden=true;
   consultDone.hidden=false;
   consultForm.reset();
   if(sigunguEl){sigunguEl.innerHTML='<option value="">시/군/구 선택</option>';sigunguEl.disabled=true}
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

// ── Scroll Reveal (once per section) & Number Count-Up Animations ──
(function initMotion(){
 const reduced=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(reduced||!('IntersectionObserver' in window))return;
 document.documentElement.classList.add('rv-ready');

 function setReveal(el,mode,delay){
  if(!el||el.hasAttribute('data-rv'))return;
  el.setAttribute('data-rv',mode||'up');
  if(delay)el.style.setProperty('--rv-delay',delay+'ms');
 }

 function animateCount(el,duration){
  if(!el||el.dataset.counted==='1')return;
  const raw=el.textContent;
  const m=raw.match(/[\d,]+/);
  if(!m)return;
  el.dataset.counted='1';
  const target=Number(m[0].replace(/,/g,''));
  if(!Number.isFinite(target)||target===0)return;
  const prefix=raw.slice(0,m.index);
  const suffix=raw.slice(m.index+m[0].length);
  const hasComma=m[0].includes(',');
  const start=performance.now();
  const dur=duration||1100;
  const fmt=v=>hasComma?Math.round(v).toLocaleString('en-US'):String(Math.round(v));
  el.textContent=prefix+'0'+suffix;
  function tick(now){
   const p=Math.min(1,(now-start)/dur);
   const eased=1-Math.pow(1-p,3);
   el.textContent=prefix+fmt(target*eased)+suffix;
   if(p<1)requestAnimationFrame(tick);
   else el.textContent=raw;
  }
  requestAnimationFrame(tick);
 }

 setReveal($('.hero-copy'),'up',0);
 setReveal($('.hero-photo'),'scale',120);
 $$('.at-a-glance > a').forEach((el,i)=>setReveal(el,'up',i*80));
 setReveal($('#alerts .section-intro'),'up',0);
 setReveal($('#alerts .demo'),'up',100);
 $$('#alerts .together article').forEach((el,i)=>setReveal(el,'up',i*120));
 setReveal($('#kit .section-intro'),'up',0);
 setReveal($('#kit .device-layout'),'up',100);
 setReveal($('.aihome-banner'),'scale',0);
 setReveal($('#care .care-photo'),'up',0);
 $$('#care .care-steps > div').forEach((el,i)=>setReveal(el,'up',i*100));
 setReveal($('#choice .section-intro'),'up',0);
 setReveal($('#choice .choices'),'up',90);
 setReveal($('#price .section-intro'),'up',0);
 setReveal($('#price .bill'),'left',80);
 setReveal($('#price .after'),'right',140);
 setReveal($('#faq .section-intro'),'left',0);
 $$('#faq .questions details').forEach((el,i)=>setReveal(el,'up',i*60));
 setReveal($('.outro .wrap'),'up',0);

 const priceObserver=new IntersectionObserver((entries,obs)=>{
  entries.forEach(entry=>{
   if(!entry.isIntersecting)return;
   entry.target.classList.add('is-revealed');
   const b=entry.target.querySelector('h3 b');
   if(b)animateCount(b,1150);
   const p=entry.target.querySelector('p');
   if(p&&p.textContent.includes('3,588,000')){
    const raw=p.textContent;
    const m=raw.match(/3,588,000/);
    if(m){
     const prefix=raw.slice(0,m.index),suffix=raw.slice(m.index+m[0].length);
     const start=performance.now();
     const tick=now=>{
      const prog=Math.min(1,(now-start)/1200);
      const eased=1-Math.pow(1-prog,3);
      p.textContent=prefix+Math.round(3588000*eased).toLocaleString('en-US')+suffix;
      if(prog<1)requestAnimationFrame(tick);
      else p.textContent=raw;
     };
     requestAnimationFrame(tick);
    }
   }
   obs.unobserve(entry.target);
  });
 },{threshold:0.12,rootMargin:'0px 0px -30px 0px'});

 const afterObserver=new IntersectionObserver((entries,obs)=>{
  entries.forEach(entry=>{
   if(!entry.isIntersecting)return;
   entry.target.classList.add('is-revealed');
   entry.target.querySelectorAll('h3').forEach(h3=>{
    if(h3.textContent.includes('16,500'))animateCount(h3,1050);
   });
   obs.unobserve(entry.target);
  });
 },{threshold:0.12,rootMargin:'0px 0px -30px 0px'});

 const observer=new IntersectionObserver((entries,obs)=>{
  entries.forEach(entry=>{
   if(!entry.isIntersecting)return;
   entry.target.classList.add('is-revealed');
   obs.unobserve(entry.target);
  });
 },{threshold:0.05,rootMargin:'0px 0px -24px 0px'});

 $$('[data-rv]').forEach(el=>{
  if(el.matches('#price .bill'))priceObserver.observe(el);
  else if(el.matches('#price .after'))afterObserver.observe(el);
  else observer.observe(el);
 });

 requestAnimationFrame(()=>{
  $$('.hero [data-rv]').forEach(el=>el.classList.add('is-revealed'));
  const heroCost=$('.hero-cost b');
  if(heroCost)animateCount(heroCost,950);
 });
})();
