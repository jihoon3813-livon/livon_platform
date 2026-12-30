'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const won=n=>n.toLocaleString("ko-KR")+"원", fee=152000, original=169000;
const today=guide.iso(guide.today());
const menu=$('#menu'), nav=$('nav');
function toggleMenu(state){menu.setAttribute('aria-expanded',state);menu.setAttribute('aria-label',state?'메뉴 닫기':'메뉴 열기');nav.classList.toggle('open',state)}
menu.onclick=()=>toggleMenu(!nav.classList.contains('open'));
document.addEventListener('click',e=>{if(!menu.contains(e.target))toggleMenu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')toggleMenu(false)});
const sticky=$('.sticky');
function bar(){sticky.hidden=$('.heroact').getBoundingClientRect().bottom>=$('header').offsetHeight||$('.bottom').getBoundingClientRect().top<window.innerHeight-60}
window.addEventListener('scroll',bar,{passive:true});window.addEventListener('resize',bar);bar();
$$('.faqs details').forEach(d=>d.addEventListener('toggle',()=>{if(d.open)$$('.faqs details').forEach(k=>{if(k!==d)k.open=false})}));
let days=[3],draft=[0],edited=false,proposed=null,context=guide.blank();
const total=a=>a[0];
function split(a){return a[0]?'병원 '+a[0]+'일':''}
const main=$('.costbox'), form=$('#schedule'), book=$('#book'), chat=$('#chat');
const sidoEl=$('#sido'), sigunguEl=$('#sigungu'), startEl=$('#start'), startWrap=$('#startWrap'), nameEl=$('#bookName'), telEl=$('#tel'), bookErr=$('#bookError'), submitBtn=$('#submit');
const REGIONS=window.LIVON_REGIONS||{};
if(sidoEl){
 Object.keys(REGIONS).forEach(s=>{const o=document.createElement('option');o.value=s;o.textContent=s;sidoEl.append(o)});
}
function fillSigungu(sido,pick=''){
 if(!sigunguEl)return;
 sigunguEl.innerHTML='';
 const list=REGIONS[sido]||[];
 if(!sido||!list.length){
  const o=document.createElement('option');o.value='';o.textContent='시·도 먼저 선택';sigunguEl.append(o);sigunguEl.disabled=true;return;
 }
 const head=document.createElement('option');head.value='';head.textContent='시·군·구 선택';sigunguEl.append(head);
 list.forEach(g=>{const o=document.createElement('option');o.value=g;o.textContent=g;sigunguEl.append(o)});
 sigunguEl.disabled=false;
 if(pick&&list.includes(pick))sigunguEl.value=pick;
 else if(list.length===1)sigunguEl.value=list[0];
}
if(sidoEl)sidoEl.onchange=()=>fillSigungu(sidoEl.value);
function prefillRegion(raw){
 if(!sidoEl||!raw)return;
 const txt=String(raw).trim();
 const sido=Object.keys(REGIONS).find(s=>s===txt||s.startsWith(txt.split(/\s+/)[0])||txt.split(/\s+/)[0]===s.slice(0,2));
 if(!sido)return;
 sidoEl.value=sido;
 const rest=txt.replace(/^\S+\s*/,'').trim();
 const match=(REGIONS[sido]||[]).find(g=>g===rest||(rest&&g.includes(rest))||(rest&&rest.includes(g)));
 fillSigungu(sido,match||'');
}
function openDatePicker(){
 if(!startEl)return;
 if(typeof startEl.showPicker==='function'){try{startEl.showPicker()}catch{}}
}
if(startEl){
 startEl.min=today;
 startEl.addEventListener('click',openDatePicker);
}
if(startWrap){
 startWrap.addEventListener('click',e=>{if(e.target!==startEl)openDatePicker()});
}
function formatPhone(v){
 const d=String(v||'').replace(/\D/g,'').slice(0,11);
 if(d.length<=3)return d;
 if(d.startsWith('02')){
  if(d.length<=5)return d.slice(0,2)+'-'+d.slice(2);
  if(d.length<=9)return d.slice(0,2)+'-'+d.slice(2,5)+'-'+d.slice(5);
  return d.slice(0,2)+'-'+d.slice(2,6)+'-'+d.slice(6);
 }
 if(d.length<=7)return d.slice(0,3)+'-'+d.slice(3);
 if(d.length<=10)return d.slice(0,3)+'-'+d.slice(3,6)+'-'+d.slice(6);
 return d.slice(0,3)+'-'+d.slice(3,7)+'-'+d.slice(7);
}
if(telEl)telEl.oninput=()=>{telEl.value=formatPhone(telEl.value)};
function showBookError(msg){if(!bookErr)return;bookErr.textContent=msg;bookErr.hidden=!msg}
function getTrackingMeta(){
 const t=window.LIVON_CARE152_TRACK||{};
 let saved={};try{saved=JSON.parse(sessionStorage.getItem('livon_utm_meta')||'{}')||{}}catch{}
 const p=new URLSearchParams(location.search);
 let sid='';try{sid=sessionStorage.getItem('livon_sid')||''}catch{}
 return {
  landingSlug:'care-152',
  referrer:t.referrer||saved.referrer||'',
  utmSource:t.utmSource||p.get('utm_source')||saved.utmSource||'',
  utmMedium:t.utmMedium||p.get('utm_medium')||saved.utmMedium||'',
  utmCampaign:t.utmCampaign||p.get('utm_campaign')||saved.utmCampaign||'',
  adCode:(t.adCode||p.get('ch')||saved.adCode||'').trim().toLowerCase(),
  sessionId:t.sessionId||sid||'',
 };
}
$$('.costbox .day').forEach((element,i)=>{const dupe=element.cloneNode(true);dupe.querySelector('input').id='edit'+i;dupe.querySelectorAll('button').forEach(b=>b.type='button');$('.bookingDays').append(dupe)});
function refresh(inBook=false,keep=null){
const a=inBook?draft:days, box=inBook?form:main,n=total(a);
box.querySelectorAll('.counter input').forEach((el,i)=>{if(el!==keep)el.value=a[i];el.style.width=Math.max(1.3,String(a[i]).length+.35)+'ch'});
box.querySelectorAll('[data-inc]').forEach(b=>{const i=+b.dataset.place;b.disabled=Number(b.dataset.inc)<0?!a[i]:a[i]>=365});
if(inBook){$('#subdays').textContent=n?'총 '+n+'일 예상':'이용 기간 미정';$('#subsum').textContent=n?won(fee*n):'하루 '+won(fee);const sv=$('#subsave');if(sv){sv.hidden=!n;sv.textContent=n?won((original-fee)*n)+' 할인':'';}return}
$('#formula').textContent=won(fee)+' × '+n+'일';$('#old').textContent=won(original*n);$('#duration').textContent='총 '+n+'일';$('#sum').textContent=won(fee*n);$('#savings').textContent=won((original-fee)*n)+' 할인';$('#calcBook').textContent=n?'이 일정으로 상담 신청':'일정 없이 상담 신청';
}
[main,form].forEach((box,idx)=>{
 const is=Boolean(idx);
 function change(i,n,k){const a=is?draft:days;a[i]=Math.min(365,Math.max(0,n));if(!is){edited=true;proposed=null;lastCalc='';}refresh(is,k)}
 box.querySelectorAll('[data-inc]').forEach(el=>el.onclick=()=>{const i=+el.dataset.place;change(i,(is?draft:days)[i]+Number(el.dataset.inc))});
 box.querySelectorAll('.counter input').forEach((el,i)=>{el.addEventListener('focus',()=>el.select());el.oninput=()=>{let t=el.value.replace(/\D/g,'');el.value=t?Math.min(365,+t):'';change(i,+el.value,el)};el.onblur=()=>refresh(is)});
});refresh();
$('#reset').onclick=()=>{days=[0];edited=true;proposed=null;refresh()};
function show(el){const other=$('dialog[open]');if(other)other.close();el.showModal();el.querySelector('.square').focus({preventScroll:true})}
function openBook(source){
const fromCalc=source==='calcBook', selected=fromCalc?days:(proposed||(edited?days:[0]));
draft=[...selected];
form.reset();form.hidden=false;$('#done').hidden=true;showBookError('');
if(submitBtn){submitBtn.disabled=false;submitBtn.textContent='간병 상담 신청하기'}
fillSigungu('');
if(context.area)prefillRegion(context.area);
startEl.value=/^\d{4}-/.test(context.start)?context.start:'';
refresh(true);show(book);$('.bookscroll').scrollTop=0;
}
$$('[data-book]').forEach(b=>b.onclick=()=>openBook(b.id));
$$('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$$('dialog').forEach(el=>el.onclick=e=>{if(e.target!==el)return;const r=el.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)el.close()});
form.onsubmit=async e=>{
 e.preventDefault();showBookError('');
 const sido=(sidoEl?.value||'').trim(), sigungu=(sigunguEl?.value||'').trim();
 const start=(startEl?.value||'').trim();
 const name=(nameEl?.value||'').trim();
 const phone=(telEl?.value||'').trim();
 const phoneDigits=phone.replace(/\D/g,'');
 const time=($('#time')?.value||'').trim();
 if(!sido||!sigungu)return showBookError('시·도와 시·군·구를 선택해 주세요.');
 if(!start)return showBookError('희망 시작일을 선택해 주세요.');
 if(!name)return showBookError('신청자 성함을 입력해 주세요.');
 if(phoneDigits.length<9||phoneDigits.length>11)return showBookError('올바른 연락처를 입력해 주세요.');
 if(!$('#agree').checked)return showBookError('개인정보 수집·이용에 동의해 주세요.');
 const convexUrl=(window.LIVON_CONVEX_URL||'').replace(/\/+$/,'');
 if(!convexUrl)return showBookError('접수 서버에 연결하지 못했습니다. 고객케어센터(1600-7835)로 문의해 주세요.');
 const region=sido===sigungu?sido:(sido+' '+sigungu);
 const n=total(draft);
 const selectedOption=n?`병원 간병 ${n}일 (${won(n*fee)})`:'병원 간병 (기간 미정 · 하루 152,000원)';
 const msgParts=[
  `통화 희망 시간: ${time||'미지정'}`,
  n?`정상가: ${won(n*original)} / 예상 할인: ${won(n*(original-fee))}`:'정찰제 한시 특가(152,000원/일)',
 ];
 const meta=getTrackingMeta();
 if(submitBtn){submitBtn.disabled=true;submitBtn.textContent='접수 중…'}
 try{
  const res=await fetch(convexUrl+'/api/mutation',{
   method:'POST',
   headers:{'Content-Type':'application/json'},
   body:JSON.stringify({
    path:'submissions:submitCareRequest',
    args:{
     name,
     phone,
     region,
     preferredStartDate:start,
     productCode:'LIVON_CARE_152',
     productName:'전국 간병비 정찰제 (152,000원)',
     selectedOption,
     message:msgParts.join(' · '),
     landingSlug:meta.landingSlug,
     referrer:meta.referrer||undefined,
     utmSource:meta.utmSource||undefined,
     utmMedium:meta.utmMedium||undefined,
     utmCampaign:meta.utmCampaign||undefined,
     adCode:meta.adCode||undefined,
     sessionId:meta.sessionId||undefined,
    }
   })
  });
  const data=await res.json().catch(()=>({}));
  if(!res.ok||data.status==='error')throw new Error(data.errorMessage||'submit_failed');
  const code=data.value?.requestCode||'';
  const codeBox=$('#doneCode');
  if(codeBox){codeBox.hidden=!code;codeBox.textContent=code?'접수번호 '+code:''}
  $('#confirm').textContent=[
   `${region} · 시작일 ${start}`,
   n?`병원 ${n}일 · 예상 간병비 ${won(n*fee)}`:'이용 기간 상담 후 확정 (하루 152,000원)',
  ].join('\n');
  form.hidden=true;$('#done').hidden=false;form.reset();fillSigungu('');
  $('.bookscroll').scrollTop=0;$('#done button').focus({preventScroll:true});
 }catch{
  showBookError('접수 중 문제가 발생했습니다. 잠시 후 다시 시도하거나 고객케어센터(1600-7835)로 문의해 주세요.');
 }finally{
  if(submitBtn){submitBtn.disabled=false;submitBtn.textContent='간병 상담 신청하기'}
 }
};
book.addEventListener('close',()=>{form.reset();showBookError('')});
const log=$('#msgs'),chatScroll=$('#chatScroll')||log,chatModeText=$('#chatModeText'),chatModeBtn=$('#chatModeBtn'),askInput=$('#ask input'),askBtn=$('#ask button');
const scrollChatBottom=()=>{if(chatScroll)chatScroll.scrollTop=chatScroll.scrollHeight};
let declined=false,chatAccess='checking',chatConsent='allow',chatHistory=[],chatBusy=false,chatAbort=null,chatSimulation=false;
const chatAvailability=fetch('/api/chat',{cache:'no-store',signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(3000):undefined})
 .then(r=>r.ok?r.json():null)
 .then(x=>{chatSimulation=x?.simulation===true;chatAccess=x?.enabled===true?'ready':'local'})
 .catch(()=>{chatAccess='local'})
 .finally(paintChatMode);
function setNoticeWithLink(text){
 chatModeText.textContent=text+' ';
 const a=document.createElement('a');
 a.className='notice-link';
 a.href='https://developers.openai.com/api/docs/guides/your-data';
 a.target='_blank';a.rel='noopener noreferrer';a.textContent='안내';
 chatModeText.append(a);
}
function paintChatMode(){
 if(!chatModeText||!chatModeBtn)return;
 if(chatAccess==='checking'){
  chatModeText.textContent='AI 상담 연결 중 · 이름·연락처·병명 입력 금지';
  chatModeBtn.hidden=true;return;
 }
 if(chatAccess==='ready'){
  chatModeBtn.hidden=false;
  if(chatConsent==='allow'){
   if(chatSimulation)chatModeText.textContent='개발용 모의 AI 응답 중 · 개인정보 입력 금지';
   else setNoticeWithLink('AI 상담 · OpenAI 전송 · 개인정보 입력 금지');
   chatModeBtn.textContent='기본 안내로';
  }else{
   chatModeText.textContent='기본 안내 모드 · 외부 전송 없음';
   chatModeBtn.textContent='AI 상담 켜기';
  }
 }else{
  chatModeText.textContent='기본 안내 모드 · 이름·연락처·병명 입력 금지';
  chatModeBtn.hidden=true;
 }
}
function recordChatPair(user,replyText){
 if(careFilter(user)||careFilter(replyText))return;
 chatHistory.push([{role:'user',text:user},{role:'assistant',text:replyText}]);
 chatHistory=chatHistory.slice(-3);
}
function sendChatFeedback(rating,intent,sourceMode,reasonTag,row){
 const siteUrl=(window.LIVON_CONVEX_SITE_URL||'').replace(/\/+$/,'');
 const p=new URLSearchParams(location.search);
 const adCode=(p.get('ch')||'').trim().toLowerCase().replace(/[^a-z0-9-_]/g,'').slice(0,32)||undefined;
 if(siteUrl){
  fetch(siteUrl+'/api/care-chat-feedback',{
   method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({rating,reasonTag:reasonTag||undefined,intent:intent||'general',sourceMode:sourceMode==='ai'?'ai':'local',creative:'direct',adLinkCode:adCode})
  }).catch(()=>{});
 }
 const wrap=row.querySelector('.chat-fb');
 if(wrap)wrap.innerHTML='<span class="chat-fb-done">'+(rating==='up'?'소중한 의견 감사합니다':'개선에 반영할게요 · 감사합니다')+'</span>';
 row.querySelector('.chat-fb-reasons')?.remove();
}
function attachFeedback(row,intent,sourceMode){
 const fb=document.createElement('div');fb.className='chat-fb';
 const up=document.createElement('button');up.type='button';up.textContent='도움이 됐어요';
 const down=document.createElement('button');down.type='button';down.textContent='아쉬워요';
 up.onclick=()=>sendChatFeedback('up',intent,sourceMode,'',row);
 down.onclick=()=>{
  if(row.querySelector('.chat-fb-reasons'))return;
  const box=document.createElement('div');box.className='chat-fb-reasons';
  ['비용 기준 부족','보험 안내 모호','주말·일정 정보 부족','너무 길음·어려움','상담 연결 아쉬움','기타'].forEach(tag=>{
   const b=document.createElement('button');b.type='button';b.textContent=tag;
   b.onclick=()=>sendChatFeedback('down',intent,sourceMode,tag,row);
   box.append(b);
  });
  fb.after(box);
 };
 fb.append(up,down);row.append(fb);
}
function bubble(msg,me=false,buttons=[],opts={}){
 const row=document.createElement('div');row.className='bubble'+(me?' me':'');
 if(!me&&opts.sourceLabel){
  const meta=document.createElement('div');meta.className='chat-meta';
  const badge=document.createElement('span');badge.className='chat-src'+(opts.isLocal?' is-local':'');badge.textContent=opts.sourceLabel;
  meta.append(badge);row.append(meta);
 }
 if(!me&&opts.warn){
  const warn=document.createElement('p');warn.className='chat-warn';warn.textContent=opts.warn;row.append(warn);
 }
 if(opts.htmlNode)row.append(opts.htmlNode);
 else{const body=document.createElement('span');body.textContent=msg;row.append(body)}
 buttons.forEach(([title,fn])=>{let b=document.createElement('button');b.type='button';b.textContent=title;b.onclick=fn;row.append(b)});
 if(!me&&opts.feedback)attachFeedback(row,opts.intent||'general',opts.sourceMode||'local');
 log.append(row);scrollChatBottom();
 return row;
}
if(chatModeBtn)chatModeBtn.onclick=()=>{
 if(chatBusy)return;
 if(chatConsent==='allow'){chatConsent='local';chatHistory=[];paintChatMode();bubble('기본 안내 모드로 전환했어요. 질문은 외부로 전송되지 않습니다.',false,[],{sourceLabel:'기본 안내',isLocal:true})}
 else{chatConsent='allow';chatHistory=[];paintChatMode();bubble('AI 상담 모드로 전환했어요. 질문과 최근 문답 최대 3쌍이 OpenAI로 전송됩니다. 개인정보는 입력하지 마세요.',false,[],{sourceLabel:'AI 상담 · OpenAI'})}
};
window.addEventListener('pagehide',()=>{if(chatAbort)chatAbort.abort()});
const consult=['전화 상담 신청',()=>openBook('chat')];
const example=['일지 예시 열기',()=>{chat.close();$('#diary').scrollIntoView();}];
const calc=['계산기에서 일수 조정',()=>{if(proposed){days=[...proposed];edited=true;refresh()}chat.close();$('#price').scrollIntoView()}];
const later=['더 물어볼게요',()=>{declined=true;bubble('네, 편하게 질문해 주세요. 전화 상담은 원하실 때 신청하시면 돼요.');askInput.focus()}];
const quote=a=>split(a)+' 기준으로 총 '+total(a)+'일, 예상 간병비는 '+won(total(a)*fee)+'이에요.';
let lastCalc='';
const aiTeaser=$('#c152AiTeaser'),aiTeaserClose=$('#c152AiTeaserClose'),AI_TEASER_KEY='livon_c152_ai_teaser_closed';
try{if(aiTeaser&&sessionStorage.getItem(AI_TEASER_KEY)==='1')aiTeaser.hidden=true}catch{}
if(aiTeaserClose&&aiTeaser)aiTeaserClose.onclick=()=>{aiTeaser.hidden=true;try{sessionStorage.setItem(AI_TEASER_KEY,'1')}catch{}};
function openChat(){
 if(aiTeaser)aiTeaser.hidden=true;
 show(chat);
 if(!log.childElementCount)bubble('안녕하세요. 리본케어입니다. 병원에서 며칠 동안 간병이 필요하신가요? 간병비와 이용 방법을 안내해 드릴게요.',false,[],{sourceLabel:'리본케어 안내'});
 if(edited&&total(days)&&lastCalc!==days.join()){lastCalc=days.join();proposed=[...days];bubble('계산기에서 선택한 '+quote(days),false,declined?[calc]:[consult,calc],{sourceLabel:'계산기 연동'})}
 if(log.querySelectorAll('.bubble').length>1)scrollChatBottom();
 else chatScroll.scrollTop=0;
}
$$('[data-chat]').forEach(el=>el.onclick=openChat);
function hospitalDays(t){
 const z=t.replace(/(?:20\d\d년)?\d{1,2}월\d{1,2}일|\d{1,2}일부터/g,'').replace(/일주일/g,'7일').replace(/이틀/g,'2일').replace(/하루/g,'1일').replace(/사흘/g,'3일').replace(/한달/g,'30일');
 const list=Array.from(z.matchAll(/(?:병원|입원)(?:에서|은|는|으로|에|간병|간|도|만|하고|을|를|동안|간병인|간병을|간병이|약|으로는)*(\d{1,3})일(?!부터)/g));
 if(!list.length)return null;
 const v=list.reduce((sum,m)=>sum+Number(m[1]),0);return v>0&&v<=365?[v]:null
}
function buttonsForAiIntent(intent){
 if(intent==='diary')return [example,...(declined?[]:[consult])];
 if(intent==='contact')return declined?[]:[consult,later];
 if(intent==='cost')return [calc,...(declined?[]:[consult])];
 if(intent==='insurance'||intent==='medical')return [];
 return declined?[]:[consult,later];
}
function buildLocalReply(q){
 const t=q.replace(/\s/g,'');
 const parsed=guide.extract(q,context);
 const asksHome=/재택|자택|집에서|집에|집으로|집간병|집도|가정간병|가정에서|퇴원후|^집$|집\d{1,3}일|집(?:과|랑|하고)/.test(t)||/(?:^|[\s,/·])집(?:$|[\s,/·])/.test(q)||parsed.found.place==='재택';
 const hospInHome=asksHome?hospitalDays(t):null;
 context=asksHome?{...parsed.data,place:hospInHome?'병원':context.place==='재택'?'':context.place,days:hospInHome?hospInHome[0]+'일':context.days}:parsed.data;
 const act=LivonIntent.decide({question:q,conditions:context});
 if(act==='decline'){declined=true;return {text:'네, 전화 상담 없이 계속 질문하셔도 돼요.',buttons:[],intent:'general'}}
 if(act==='request'){declined=false;return {text:'아래 버튼에서 희망 지역, 일정, 연락처를 남기시면 담당자가 확인 후 연락드려요.',buttons:[consult],intent:'contact'}}
 const cta=()=>declined?[]:[consult,later];
 if(/어떤회사|뭐하는회사|리본케어가|리본케어는|신뢰|믿을|실적|몇건|몇시간|회사소개/.test(t))return {text:'주식회사 리본케어는 2025년 12월~2026년 12월 운영 기록 기준 누적 139,742시간(완료 496건, 병원 100곳)의 간병 실적을 보유한 전문 간병 운영사예요. 삼성화재 간병인지원 배정과 현대해상 간병인지원입원일당 특약 전담 운영 경험을 바탕으로 AI 간병일지까지 함께 제공하고 있어요.',buttons:cta(),intent:'general'};
 if(/개인정보|안전하게보호|정보보안|유출/.test(t))return {text:'채팅창에는 성명, 연락처, 병명, 상세 주소, 병실 정보를 입력하지 말아 주세요. 민감 정보는 필터로 차단되며, 전화 상담이 필요할 때만 분리된 신청서에서 입력하시면 돼요.',buttons:[],intent:'general'};
 if(/보험|삼성화재|현대해상|특약|실비|청구/.test(t))return {text:'리본케어는 삼성화재 간병인지원 서비스의 배정을 맡고 현대해상 간병인지원입원일당 특약 서비스를 전담 운영해요. 이 할인은 일반 유료 간병 대상이에요. 보험사 지원은 해당 특약의 신청 절차를 확인해 주세요.',buttons:[],intent:'insurance'};
 if(/예시.*실제|실제.*달라|가상예시/.test(t))return {text:'페이지의 간병일지는 보호자 이해를 돕기 위해 개인정보를 제외한 실제 13일 기록을 재구성한 예시예요. 실제 이용 시에는 담당 간병인의 일일 기록을 AI가 정리하고 담당자가 확인한 뒤 모바일과 PDF로 제공해요.',buttons:[example],intent:'diary'};
 if(/일지|리포트|기록|보고서|PDF|pdf|모바일/.test(t))return {text:'간병인이 매일 앱에 남긴 내용을 AI가 정리하고 담당자가 확인해요. 간병이 끝나면 환자와 권한이 확인된 보호자가 각각 모바일과 PDF로 보실 수 있어요.',buttons:[example],intent:'diary'};
 if(/기간내내|하루만|전기간|10%할인/.test(t))return {text:'현재 한시 프로모션은 하루만이 아니라 간병 기간 내내 일일 간병비 기준 약 10% 할인이 적용돼요. 정상가 169,000원에서 하루 152,000원(17,000원 할인)으로 계산됩니다.',buttons:[calc,...(declined?[]:[consult])],intent:'cost'};
 if(/준비할정보|상담전준비|어떤정보/.test(t))return {text:'병원명(또는 입원 지역 시·군·구), 희망 시작일, 예상 기간, 하루 이용 시간만 대략 정리하셔도 상담을 시작하기 수월해요. 일정이 미정이어도 필요한 도움 중심으로 문의하실 수 있어요.',buttons:cta(),intent:'general'};
 if(/주말|공휴일/.test(t)&&/신청|접수|상담/.test(t))return {text:'일반 유료 간병 온라인 상담 신청은 주말·공휴일 포함 24시간 가능해요. 고객케어센터 전화(1600-7835)는 평일 09:00~18:00(점심 12:00~13:00, 주말·공휴일 휴무)에 운영돼요.',buttons:cta(),intent:'contact'};
 if(/바로배정|즉시배정|신청하면바로/.test(t))return {text:'온라인 상담 신청은 담당자 확인을 위한 접수 단계예요. 접수 후 24시간 이내 배정을 목표로 지역·일정·돌봄 범위를 확인한 뒤 진행을 도와드려요.',buttons:cta(),intent:'match'};
 if(/주간|야간|24시간/.test(t)&&/선택|교대/.test(t))return {text:'주간, 야간, 24시간 등 필요한 시간대를 중심으로 상담하실 수 있어요. 지역·인력 상황에 따라 가능 여부가 달라 상담 시 희망 시간대를 알려 주세요.',buttons:cta(),intent:'match'};
 if(/추가비용|할증|별도비용/.test(t))return {text:'이 한시 정찰제 특가는 질병·상해 구분 없이 하루 152,000원이며, 간병인 식대·교통비 추가 비용이 없어요. 하루 미만 이용 정산 기준은 상담 시 안내해 드려요.',buttons:[calc,...(declined?[]:[consult])],intent:'cost'};
 if(/언제까지|종료일|마감/.test(t))return {text:'종료일이 아직 정해지지 않은 한시 행사예요. 신청 일정에 대한 할인 적용 여부는 상담 때 확인해 드려요.',buttons:[],intent:'general'};
 if(/취소|변경|환불|연장|교체/.test(t))return {text:'기존 신청의 변경이나 연장, 중도 종료 정산은 이용 조건에 따라 달라요. 담당자나 고객케어센터 1600-7835로 확인해 주세요.',buttons:[],intent:'general'};
 if(/요양보호|방문요양/.test(t))return {text:'간병인은 병원에서 일상 돌봄을 돕는 분이에요. 요양보호사는 국가자격으로, 그 자격을 가진 분도 개인 간병을 맡을 수 있어요. 이 페이지의 요금은 병원 일반 유료 간병에 적용돼요.',buttons:[],intent:'general'};
 if(/전화번호|고객센터|운영시간|대표번호|몇시/.test(t))return {text:'고객케어센터는 1600-7835, 평일 오전 9시부터 오후 6시까지입니다. 주말에도 온라인 상담을 신청할 수 있어요.',buttons:[],intent:'contact'};
 if(/구직|채용|취업|간병인으로|일자리/.test(t))return {text:'이곳은 환자와 보호자를 위한 간병 서비스 상담 페이지입니다. 간병인으로 일하고 싶으시면 리본케어 홈페이지의 간병인 지원 메뉴를 이용해 주세요.',buttons:[],intent:'general'};
 if(parsed.invalid)return {text:'시작일이 지난 날짜이거나 올바르지 않아요. 다시 입력해 주세요.',buttons:[],intent:'general'};
 if(/반나절|한나절|시간제|시간만|야간만|하루미만|몇시간/.test(t)||(parsed.found.shift&&/시간/.test(parsed.found.shift)&&parsed.found.shift!=='24시간'))return {text:'하루 단위의 행사가는 152,000원이에요. 하루보다 짧은 간병은 이용 가능 시간과 정산 기준을 담당자와 확인해 주세요.',buttons:cta(),intent:'cost'};
 const count=parseInt(parsed.found.days,10);
 const cost=/비용|금액|가격|요금|일당|얼마|비싸|정찰|간병비|견적|계산|할인|식대|교통비|추가|식비|차비|밥값|따로|총액|프로모션/.test(t);
 const needs=/가능|언제|주말|시간내|시간이내|배정|매칭|곧바로|오늘|내일|주일후|필요|시작|급해|공휴일|구해|지금|신청/.test(t)||parsed.found.start||parsed.found.area;
 let answers=[];
 if(asksHome){
  answers.push('이 페이지의 정찰제 한시 특가는 병원(입원) 일반 유료 간병 전용이에요. 재택 간병은 안내나 일정 접수를 하지 않아요.');
  if(hospInHome){
   proposed=hospInHome;
   answers.push('병원 간병 '+hospInHome[0]+'일은 '+won(hospInHome[0]*fee)+'이에요. 간병인 식대와 교통비는 따로 내지 않으셔도 돼요.');
  }else answers.push('병원 간병이 필요하신 일수를 알려주시면 예상 간병비를 계산해 드릴게요.');
  return {text:answers.join(' '),buttons:hospInHome?[calc,...(declined?[]:[consult])]:cta(),intent:hospInHome||cost?'cost':'general'};
 }
 if(count)proposed=[count];
 if(count||cost||/병원|입원|질병|상해|환자상태|중증/.test(t)){
  const a=proposed||(edited&&total(days)?days:null);
  if(a&&(count||cost)&&!/하루(에|는|비용|가격|요금|얼마)|일당/.test(t)){
   answers.push(quote(a));
  }else answers.push('전국 병원 어디서나 하루 152,000원이에요. 정상가보다 하루 17,000원 할인됩니다.');
  answers.push('간병인 식대와 교통비는 따로 내지 않으셔도 돼요.');
 }
 if(/거동|부축|이동|식사|돌봄|화장실|기저귀|휠체어|중증|위생|목욕/.test(t)) answers.push('식사나 이동, 위생 관리에 필요한 도움을 알려주시면 담당자가 가능한 돌봄 범위를 확인해 드려요.');
 if(needs){
  let value=[context.area,context.start&&guide.fmt(context.start)].filter(Boolean).join(' · ');
  answers.push((value?value+' 일정으로 상담을 신청할 수 있어요. ':'')+'접수 후 24시간 이내 배정이 목표예요. 실제 배정 가능 여부와 시간은 담당자가 지역과 일정을 확인한 뒤 안내해 드려요.');
 }
 if(answers.length)return {text:answers.join(' '),buttons:needs?cta():[calc,...(declined?[]:[consult])],intent:cost?'cost':'match'};
 if(/안녕|반가|감사|고마워/.test(q))return {text:'편하게 물어보세요. 필요한 일수를 알려주시면 총액을 계산해 드릴게요.',buttons:[],intent:'general'};
 return {text:'간병비, 배정 일정, 간병일지를 안내할 수 있어요. “병원 3일이면 얼마예요?”처럼 질문해 보세요. 그 외 문의는 담당자와 상담할 수 있어요.',buttons:cta(),intent:'general'};
}
async function sendReply(question){
 const q=question.trim();if(!q||chatBusy)return;
 const risk=careFilter(q);
 if(risk){
  bubble('민감한 내용은 표시하지 않아요.',true);
  if(risk==='urgent')return bubble('응급 상황은 이 상담창에서 처리할 수 없습니다. 즉시 119에 연락해 주세요.',false,[],{sourceLabel:'긴급 안내',isLocal:true});
  if(risk==='isolation')return bubble('격리 중인 경우 현장 조건에 따라 간병이 어려울 수 있어요. 자세한 의료정보는 적지 마시고 담당자와 가능 여부를 확인해 주세요.',false,[],{sourceLabel:'기본 안내',isLocal:true});
  if(risk==='health')return bubble('질병이나 상해 종류에 따라 정찰제 금액이 달라지지 않아요. 구체적인 건강정보는 입력하지 마세요. 필요한 돌봄 범위는 담당자가 확인합니다.',false,[],{sourceLabel:'기본 안내',isLocal:true});
  return bubble('개인정보는 이곳에 남기지 말아 주세요. 연락처 없이도 필요한 일수에 따른 간병비를 확인할 수 있어요.',false,[],{sourceLabel:'기본 안내',isLocal:true});
 }
 if(chatAccess==='checking'){
  chatBusy=true;askBtn.disabled=true;
  await chatAvailability;
  chatBusy=false;askBtn.disabled=false;
 }
 bubble(q,true);
 const localPre=buildLocalReply(q);
 const useAi=chatAccess==='ready'&&chatConsent==='allow'&&!localPre.text.startsWith('시작일이 지난')&&!localPre.text.startsWith('네, 전화 상담 없이');
 if(!useAi){
  bubble(localPre.text,false,localPre.buttons,{sourceLabel:'기본 안내',isLocal:true,feedback:true,intent:localPre.intent,sourceMode:'local'});
  return;
 }
 chatBusy=true;askBtn.disabled=true;
 const pendingRow=bubble('답변을 준비하고 있어요…',false,[],{sourceLabel:'AI 상담 중'});
 pendingRow.classList.add('chat-thinking');
 const controller=new AbortController();chatAbort=controller;
 const deadline=setTimeout(()=>controller.abort(),21000);
 try{
  const prior=chatHistory.slice();
  const res=await fetch('/api/chat',{
   method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',signal:controller.signal,
   body:JSON.stringify({consent:true,promo:'fixed152',message:q,history:prior.flat(),noOffer:declined,next:'none'})
  });
  if(!res.ok)throw new Error('http_'+res.status);
  const data=await res.json();
  if(typeof data?.answer!=='string'||!data.answer.trim())throw new Error('bad_reply');
  const aiIntent=data.intent||'general';
  if(aiIntent==='contact')declined=false;
  recordChatPair(q,data.answer.trim());
  pendingRow.remove();
  bubble(data.answer.trim(),false,buttonsForAiIntent(aiIntent),{
   sourceLabel:chatSimulation?'개발용 모의 응답':'AI 상담 · OpenAI',
   feedback:true,intent:aiIntent,sourceMode:'ai'
  });
 }catch{
  pendingRow.remove();
  bubble(localPre.text,false,localPre.buttons,{
   sourceLabel:'기본 안내',isLocal:true,
   warn:'AI 응답을 확인하지 못해 기본 안내를 보여드려요.',
   feedback:true,intent:localPre.intent,sourceMode:'local'
  });
 }finally{
  clearTimeout(deadline);chatAbort=null;chatBusy=false;askBtn.disabled=false;
 }
}
$('#ask').onsubmit=e=>{e.preventDefault();const q=askInput.value;if(!q.trim()||chatBusy)return;askInput.value='';if(isMobileChat())setPromptsOpen(false);sendReply(q);askInput.focus({preventScroll:true})};
const togglePromptsBtn=$('#togglePromptsBtn'),promptsBody=$('#promptsBody'),morePromptsBtn=$('#morePromptsBtn'),extraPrompts=$('#extraPrompts');
const isMobileChat=()=>window.matchMedia('(max-width:760px)').matches;
function setPromptsOpen(open){
 if(!promptsBody||!togglePromptsBtn)return;
 promptsBody.hidden=!open;
 togglePromptsBtn.setAttribute('aria-expanded',String(open));
 const lbl=togglePromptsBtn.querySelector('span');
 if(lbl)lbl.textContent=open?'추천 질문 숨기기':'추천 질문';
 if(morePromptsBtn){
  morePromptsBtn.hidden=!open;
  if(!open&&extraPrompts){
   extraPrompts.hidden=true;
   morePromptsBtn.setAttribute('aria-expanded','false');
   morePromptsBtn.textContent='더보기 +';
  }
 }
}
if(togglePromptsBtn&&promptsBody){
 setPromptsOpen(!isMobileChat());
 togglePromptsBtn.onclick=()=>setPromptsOpen(promptsBody.hidden);
}
if(morePromptsBtn&&extraPrompts){
 morePromptsBtn.onclick=()=>{
  const open=extraPrompts.hidden;
  extraPrompts.hidden=!open;
  morePromptsBtn.setAttribute('aria-expanded',String(open));
  morePromptsBtn.textContent=open?'접기 −':'더보기 +';
 };
}
$$('.prompts button').forEach(el=>el.onclick=()=>{if(isMobileChat())setPromptsOpen(false);sendReply(el.textContent)});
const legalDialog=$('#legalDialog'),legalTitle=$('#legalTitle'),legalBody=$('#legalBody');
const LEGAL_DOCS={
 terms:{
  title:'서비스 이용약관',
  html:'<h3>제1조 (목적)</h3><p>본 약관은 LivOn Care(이하 \'회사\')가 운영하는 공식 웹사이트 및 온라인 상담·멤버십 안내 서비스의 이용 조건 및 절차를 규정함을 목적으로 합니다.</p><h3>제2조 (서비스의 내용)</h3><p>회사는 간병 서비스 연결 상담, 제휴 멤버십 혜택 조회 및 이용 안내, AI 간병일지 열람 안내, 간병인 지원 및 기업 제휴 접수 서비스를 제공합니다.</p><h3>제3조 (이용자의 의무 및 유의사항)</h3><p>온라인 간병 신청은 전문 상담사의 일정·조건 확인 절차를 거쳐 최종 배정이 확정되며, 제휴 멤버십 혜택은 가입하신 상품의 약정 조건(대상자, 기간, 잔여 횟수)에 따라 제공됩니다.</p>'
 },
 privacy:{
  title:'개인정보처리방침',
  html:'<h3>1. 개인정보의 수집 및 이용 목적</h3><p>LivOn Care는 간병 상담 신청, 제휴 멤버십 가입내역 조회 및 혜택 안내, 간병인 지원 접수, 기업·기관 제휴 문의 응대를 위해 최소한의 개인정보를 처리합니다.</p><h3>2. 수집하는 개인정보 항목</h3><p>• 필수항목: 성명(또는 담당자명), 연락처(휴대전화번호), 서비스 지역/희망일 또는 문의내용<br>• 자동수집항목: 접속 IP 정보, 접속 일시, 유입 경로(Referrer), 브라우저 및 기기 정보</p><h3>3. 보유 및 이용 기간</h3><p>수집된 개인정보는 상담 및 서비스 제공 목적 달성 후 관련 법령에 따라 일정 기간 보관 후 지체 없이 파기합니다. (소비자 불만 또는 분쟁처리에 관한 기록: 3년)</p><h3>4. AI 상담 외부 처리 안내</h3><p>AI 상담 이용 시 입력하신 질문과 최근 문답 최대 3쌍이 답변 생성을 위해 OpenAI에 전송됩니다. 이름·연락처·병명·병실 등 개인정보는 입력하지 말아 주세요.</p><h3>5. 개인정보 보호책임자 안내</h3><p>성명: 이승엽 / 문의처: 1600-7835 / 이메일: lsy@livon.care</p>'
 }
};
$$('[data-legal]').forEach(btn=>btn.onclick=()=>{
 const doc=LEGAL_DOCS[btn.dataset.legal];
 if(!doc||!legalDialog)return;
 legalTitle.textContent=doc.title;legalBody.innerHTML=doc.html;show(legalDialog);
});

