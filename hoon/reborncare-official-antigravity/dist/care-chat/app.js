"use strict";
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const inp=$('#input'),dialog=$('#dialog'),thread=$('#thread'),scroller=$('.scroller');
const act=(action,label,cl='btn')=>'<button type="button" class="'+cl+'" data-action="'+action+'">'+label+'</button>';
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const faq=[
 ['리본케어에 맡기면 어떤 점이 다른가요?',guide.knowledge.find(x=>x[0]==='livon')[3]],
 ['상담을 신청하면 바로 간병인이 배정되나요?','상담 신청 후 담당자가 지역과 일정, 필요한 도움을 확인합니다. 비용과 가능한 시간을 안내받고 진행을 결정하시면 배정 절차가 시작돼요. 온라인 신청과 실제 간병 시작 시점은 다를 수 있어요.'],
 ['간병 비용은 어떻게 정해지나요?','지역과 이용 기간, 하루 간병 시간, 필요한 도움에 따라 달라집니다. 상담 시 하루 기준 비용과 전체 기간의 예상 금액, 추가 비용이 발생하는 조건을 함께 확인해 주세요.'],
 ['한국인 간병인을 요청할 수 있나요?','희망 사항을 상담 때 말씀해 주세요. 부모님과 한국어로 편하게 대화할 수 있는지, 이동을 돕는 일에 익숙한지, 관련 교육을 받았는지 확인을 요청하실 수 있어요. 희망 조건에 맞는 인력이 있는지는 지역과 일정에 따라 달라집니다.'],
 ['간병인과 요양보호사는 어떻게 다른가요?',guide.knowledge.find(x=>x[0]==='diff')[3]],
 ['거동이 어려워도 신청할 수 있나요?',guide.knowledge.find(x=>x[0]==='difficult')[3]+' 감염병 등으로 격리 중이라면 해제 후의 일정으로 문의해 주세요.'],
 ['보험으로 간병인을 지원받고 싶어요.','보험을 통한 간병인 지원은 가입하신 상품의 신청 절차를 따라야 해요. 일반 간병 상담으로 보험 지원이 접수되지는 않습니다. 삼성화재 해당 특약은 삼성화재 고객콜센터 1588-5114로, 현대해상은 해당 특약의 접수 안내에 따라 신청해 주세요.']
];
$('#questions').innerHTML=faq.map(([q,a])=>'<details><summary>'+q+icon('down')+'</summary><p>'+a+'</p></details>').join('');
function mode(k){
 const hosp=k==='hospital';
 $$('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===k);b.setAttribute('aria-pressed',b.dataset.mode===k)});
 $('#placeInfo').innerHTML='<p>'+(hosp?'입원 중 식사와 위생 관리부터 자세 바꾸기, 휠체어 이동까지.<br>병동 지침과 필요한 도움에 맞춰 간병을 상담할 수 있어요.':'퇴원 후 익숙한 집에서 일상을 이어갈 수 있도록<br>식사 준비와 이동 보조 등 필요한 도움과 시간을 상의하세요.')+'</p><button class="outline" data-ask="'+(hosp?'병원에서 간병이 필요해요':'퇴원 후 집에서 간병이 필요해요')+'">'+(hosp?'병원':'재택')+' 간병 문의하기</button>';
}mode('hospital');
let state=guide.blank(),pending='',topic='',timer,halt=null,modal='',recognition=null,menuArea='',isBusy=false;

const routes={
  direct:'<strong>보험과 관계없이 간병이 필요해요</strong><p>지역과 날짜만 알아도 상담을 시작할 수 있어요. 주말·공휴일에도 홈페이지에서 24시간 신청을 받습니다. 담당자가 배정 가능 시간과 비용을 확인해 드려요.</p><button data-action="call">일반 간병 상담 준비하기 '+icon('edit')+'</button>',
  hyundai:'<strong>간병인지원입원일당 특약이 있어요</strong><p>가입하신 현대해상 상품에 해당 특약이 있는지 먼저 확인하세요. 특약에 정해진 절차로 신청하면 리본케어가 연계 간병 서비스를 운영해요.</p><small>일반 상담으로는 보험 지원이 접수되지 않습니다.</small><a href="https://www.hankyung.com/article/202604061504O" rel="noopener noreferrer" target="_blank">현대해상 전담 운영 소식 ↗</a>',
  samsung:'<strong>삼성화재 간병인지원을 이용하고 싶어요</strong><p>해당 특약은 이용 24시간 전까지 삼성화재 고객콜센터로 신청해 주세요. 리본케어가 배정을 맡습니다.</p><small>토·일·공휴일이나 운영시간 외 신청 시 지원까지 최대 48시간이 걸릴 수 있습니다. <a href="https://www.samsungfire.com/v2/html/claim/01/C_010_130_001.html" target="_blank" rel="noopener noreferrer">적용 상품 확인 ↗</a></small><a href="tel:15885114">'+icon('phone')+'삼성화재 1588-5114</a>'
};
function selectRoute(key){
  $$('[data-route]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.route===key));
  $('#pathDetail').innerHTML=routes[key];
}
selectRoute('direct');
const careNeeds=[
 ['한국어로 편하게 대화할 수 있는 분','한국어로 요청을 잘 이해하고 상황을 설명해 주실 수 있나요?'],
 ['이동·자세 변경을 도와본 경험','이동과 자세 변경을 도와본 경험이 있는 분을 찾고 있어요.'],
 ['돌봄 관련 사전 교육 이력','배정 전에 어떤 돌봄 교육을 받으셨는지 확인하고 싶어요.'],
 ['가족이 보는 모바일 간병일지','보호자가 모바일로 간병일지를 받을 수 있나요?'],
 ['하루 비용과 추가 비용을 합한 총액','하루 금액과 추가 비용을 포함한 예상 총액을 알려 주세요.']
];
const chosen=new Set();
function paintNeeds(){
 $('#needList').innerHTML=careNeeds.map(([name],n)=>'<button data-need="'+n+'" aria-pressed="'+chosen.has(n)+'">'+icon('check')+name+'</button>').join('');
 $('#needCount').textContent=(chosen.size?chosen.size+'개 항목을 담은 ':'')+'상담 메모 확인하기';
}
paintNeeds();
const memo=()=>[...chosen].map(i=>careNeeds[i][1]);
let access='checking',consent='',queued=null;
let historyPairs=[],simulation=false;
const modeLabel=$('#modeLabel');
function paintMode(){
  modeLabel.textContent=access==='ready'?(consent==='allow'?'AI 상담 중':consent==='local'?'기본 안내':'AI 상담 가능'):'기본 안내';
  if(simulation)modeLabel.textContent="모의 연결";
  modeLabel.classList.toggle('online',access==='ready'&&consent!=='local');
}
const availability=fetch('/api/chat',{cache:'no-store',signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(3000):undefined})
  .then(r=>r.ok?r.json():null).then(x=>{simulation=x?.simulation===true;access=x?.enabled===true?'ready':'local'}).catch(()=>access='local').finally(paintMode);
function permission(){
 if(halt)halt(false);
 const intro=simulation?note('개발용 모의 응답 환경입니다. 이 모드에서는 OpenAI 호출이나 과금이 발생하지 않습니다.'):access==='ready'?'<p>AI 상담을 선택하면 지금부터 입력하는 질문과 최근 AI 문답 최대 3쌍이 답변 생성을 위해 OpenAI에 전송됩니다. 상담 메모는 전송하지 않습니다.</p><p>대화창은 새로고침하거나 새 대화를 시작하면 비워집니다. 서비스 제공자의 안전 점검용 로그에는 내용이 통상 최대 30일간 남을 수 있습니다. <a target="_blank" rel="noopener noreferrer" href="https://developers.openai.com/api/docs/guides/your-data">데이터 처리 안내 ↗</a></p>':'<p>현재 기기에 준비된 간병 안내를 이용합니다. 질문은 외부로 보내지 않으며 이 화면을 새로고침하거나 새 대화를 시작하면 지워집니다.</p>';
 overlay('privacy',access==='ready'?'상담 방식을 선택해 주세요':'기본 안내 이용 중',
   intro+note('환자 이름, 연락처, 병명, 병실 등 개인 정보는 입력하지 마세요. 답변은 참고용이며 배정과 비용은 담당자가 확인합니다.')+
   (access==='ready'?act('allow','동의하고 AI 상담 이용하기')+act('local','전송 없이 기본 안내 이용하기','outline'):act('close','알겠습니다'))+
   '<p class="muted" style="margin-top:15px">상담을 신청하려면 공식 홈페이지에서 ‘간병 상담’을 선택하세요.</p>'+liveLink);
}
function chooseService(value){
 consent=value;historyPairs=[];paintMode();
 const q=queued;queued=null;close();
 if(q)send(q);
}
function recordPair(user,reply){
 if(careFilter(user)||careFilter(reply))return;
 historyPairs.push([{role:'user',text:user},{role:'assistant',text:reply}]);
 historyPairs=historyPairs.slice(-3);
}
function labelsFor(intent,result){
 const btns={insurance:['보험사 안내','고객센터 안내'],diary:['간병일지 예시','상담 신청'],contact:['상담 신청','고객센터 안내'],medical:['고객센터 안내'],general:['간병 조건 설정','상담 신청']};
 return btns[intent]||(result.pending?result.buttons:['이 조건으로 상담 신청','간병 조건 설정']);
}

const chatOn=()=>document.body.classList.contains('inchat');
const centerLink='<a class="btn" href="tel:16007835">'+icon('phone')+'1600-7835 전화하기</a>';
const liveLink='<a class="outline" target="_blank" rel="noopener noreferrer" href="https://www.livon.care/care">공식 홈페이지에서 실제 상담 신청</a>';
const cta=act('call','전화 상담 신청');
const note=s=>'<p class="note">'+s+'</p>';
function message(t){const toast=$('#toast');toast.textContent=t;toast.hidden=false;clearTimeout(timer);timer=setTimeout(()=>toast.hidden=true,2800)}
function overlay(type,title,content){
 modal=type;$('#dialogTitle').textContent=title;$('#content').innerHTML=content;
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;
}
function close(){if(!leadSending)dialog.close()}
dialog.addEventListener('close',()=>{if(recognition)recognition.abort();if(modal==='privacy')queued=null;modal=''});
dialog.addEventListener('click',e=>{const b=dialog.getBoundingClientRect();if(e.target===dialog&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))close()});
function info(key){
 if(key==='privacy')return permission();
 const diaryRows=[['sun','08:20','아침 식사','아침 식사는 절반 정도 드셨어요.'],['walker','11:10','오전 산책','휠체어로 창가까지 함께 다녀왔어요.'],['meal','12:30','점심 식사','밥은 한 공기의 ⅔ 정도 드셨어요.'],['moon','14:30','오후 휴식','점심 후 한 시간 정도 편안히 주무셨어요.']];
 const views={
  menu:['서비스 메뉴',act('s-service',icon('shield')+'서비스 안내','navlink')+act('s-diary',icon('book')+'AI 간병일지','navlink')+act('s-faq',icon('chat')+'자주 묻는 질문','navlink')+act('times',icon('phone')+'고객케어센터','navlink')+act('privacy',icon('lock')+'상담 방식 안내','navlink')+(thread.childElementCount?act('new',icon('edit')+'새 대화','navlink'):'')],
  partners:['보험사와 함께하는 간병 서비스','<h3>현대해상</h3><p>리본케어는 현대해상 간병인지원입원일당 특약과 연계된 간병 서비스를 전담 운영합니다.</p><h3>삼성화재</h3><p>삼성화재 간병인지원 서비스에서 간병인 배정을 담당합니다. 해당 특약은 이용 24시간 전까지 삼성화재 고객콜센터 1588-5114로 신청해 주세요. 주말·공휴일 및 운영시간 외 신청 시 지원까지 최대 48시간이 걸릴 수 있습니다.</p>'+note('보험 지원 신청은 일반 유료 간병 상담과 절차가 다릅니다. 가입하신 상품의 대상 여부와 이용 조건을 확인해 주세요.')+'<p class="muted"><a target="_blank" rel="noopener" href="https://www.samsungfire.com/v2/html/claim/01/C_010_130_001.html">삼성화재 지원 안내</a>　<a target="_blank" rel="noopener" href="https://www.hankyung.com/article/202604061504O">현대해상 협력 보도</a></p>'+act('call','일반 간병 상담 신청')],
  times:['고객케어센터','<p>주말과 공휴일에도 홈페이지에서 24시간 온라인 신청을 받습니다. 실제 배정과 시작 일정은 상담 후 안내해 드려요.</p><div class="review"><span>상담 시간</span><b>평일 09:00–18:00</b><span>점심시간</span><b>12:00–13:00</b><span>전화 휴무</span><b>주말·공휴일</b></div>'+centerLink+liveLink],
  diary:['오늘의 간병일지 · 예시',note('이해를 돕기 위한 가상 기록입니다.')+diaryRows.map(([i,t,k,p])=>'<div class="daily">'+icon(i)+'<div><strong>'+k+'</strong><p>'+p+'</p></div><time>'+t+'</time></div>').join('')+'<h3>가족이 확인하는 오늘 하루</h3><p>오전에는 창가에서 바깥 풍경을 보며 시간을 보냈어요. 점심은 아침보다 조금 더 드셨고, 오후에는 한 시간가량 쉬셨어요.</p><p class="muted">간병인 기록을 AI가 정리하고 담당자가 확인합니다. 이용 서비스와 열람 권한이 확인된 환자·보호자에게 제공됩니다.</p><button data-ask="우리 가족도 간병일지를 받을 수 있나요?" class="outline">일지 제공 조건 물어보기</button>'+cta],
  new:['새 대화를 시작할까요?','<p>현재 대화와 선택한 간병 조건이 이 화면에서 삭제됩니다.</p>'+act('clear','새 대화 시작')+act('close','돌아가기','subtle')],
  voice:['음성으로 질문하기','<p>지역과 희망 기간을 짧게 말씀해 주세요. 인식한 문장을 확인한 뒤 직접 보내실 수 있어요.</p>'+note('기기에서 한국어 음성 인식을 지원해야 합니다. 이름·연락처·병명은 말씀하지 마세요.')+act('listen',icon('mic')+'음성 입력 시작')+act('keyboard','키보드로 질문하기','subtle')],
  noVoice:['음성 입력 안내','<p>이 브라우저에서는 기기 내 한국어 음성 인식을 사용할 수 없어요. 휴대폰 키보드의 마이크를 이용하거나 추천 질문을 선택하실 수 있어요.</p>'+act('keyboard','질문 입력하기')+act('conditions','간병 조건으로 시작','outline')]
 };
 if(views[key])overlay(key,...views[key])
}
function listen(){
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!SR||!('processLocally' in SR.prototype))return info('noVoice');
 try{
 const r=new SR();recognition=r;r.lang='ko-KR';r.processLocally=true;r.maxAlternatives=1;
 let done=false;
 r.onresult=e=>{done=true;inp.value=e.results[0][0].transcript.slice(0,400);close();inp.focus();resize()};
 r.onerror=()=>{done=true;if(modal==='listen')info('noVoice')};
 r.onend=()=>{recognition=null;if(!done&&modal==='listen')info('voice')};
 overlay('listen','듣고 있어요','<p>원하는 지역과 일정을 말씀해 주세요.</p>'+act('close','음성 입력 중지'));r.start();
 }catch{info('noVoice')}
}
const summaryData=()=>[['간병 장소',state.place],['간병 지역',state.area],['희망 시작일',guide.fmt(state.start)],['이용 기간',state.days],['하루 일정',state.shift]];
function review(){return '<div class="review">'+summaryData().map(([k,v])=>'<span>'+k+'</span><b>'+esc(v||'미정')+'</b>').join('')+'</div>'}
function conditions(next='apply',focus=''){
 const checked=(k,n)=>state[k]===n?'true':'false';
 const options=(k,l)=>'<div class="switch" data-field="'+k+'">'+l.map(n=>'<button type="button" data-value="'+n+'" aria-pressed="'+checked(k,n)+'">'+n+'</button>').join('')+'</div>';
 let choices=['1일','2일','3일','4일','5일','6일','7일','10일','14일','21일','30일','60일','90일'];
 if(state.days&&state.days!=='미정'&&!choices.includes(state.days))choices.push(state.days);
 const shifts=['24시간','주간','야간'];if(state.shift&&state.shift!=='미정'&&!shifts.includes(state.shift))shifts.push(state.shift);
 overlay('conditions','간병 조건 설정','<form id="pick" autocomplete="off"><p>정해진 항목만 선택하세요. 언제든 바꿀 수 있어요.</p><div class="labels">간병 장소<button type="button" class="reset" data-action="reset">초기화</button></div>'+options('place',['병원','재택','미정'])+'<label class="labels" for="region">지역</label><input id="region" class="field" placeholder="예) 경기 파주시" maxlength="24" value="'+esc(state.area==='미정'?'':state.area)+'" pattern="[가-힣a-zA-Z ·]+" title="시·군·구까지만 입력해 주세요."><div class="row2"><div><label for="date" class="labels">희망 시작일</label><input class="field" type="date" id="date" min="'+guide.iso(guide.today())+'" value="'+esc(state.start)+'"></div><div><label class="labels" for="days">이용 기간</label><select id="days" class="field"><option value="">미정</option>'+choices.map(v=>'<option '+(state.days===v?'selected':'')+'>'+v+'</option>').join('')+'<option value="custom">직접 입력</option></select></div></div><div id="customWrap" hidden><label class="labels" for="customDays">기간 직접 입력 (일)</label><input type="number" class="field" id="customDays" min="1" max="365" placeholder="1~365일"></div><div class="labels">하루 이용 시간</div>'+options('shift',[...shifts,'미정'])+'<button class="btn" type="submit">'+(next==='call'?'조건 확인하고 상담 신청':chatOn()?'조건 적용하기':'이 조건으로 대화 시작')+'</button></form>');
 $('#days').onchange=()=>{$('#customWrap').hidden=$('#days').value!=='custom';$('#customDays').required=!$('#customWrap').hidden;$('#customDays').disabled=$('#customWrap').hidden};
 if(focus==='area')$('#region').focus();
 $('#pick').onsubmit=e=>{
   e.preventDefault();
   const val=k=>document.querySelector('[data-field="'+k+'"] button[aria-pressed=true]')?.dataset.value||'';
   const d={place:val('place'),area:$('#region').value.trim(),start:$('#date').value,days:$('#days').value==='custom'?$('#customDays').value+'일':$('#days').value,shift:val('shift')};
   if(/(아파트|병동|병실|병원|의료원|번지|전화|연락처|호실|환자|이름)/.test(d.area)){$('#region').setCustomValidity('시·군·구까지만 입력해 주세요.');$('#region').reportValidity();$('#region').oninput=()=>$('#region').setCustomValidity('');return}
   state=d;refreshSummary();
   if(next==='call')return callback();
   close();pending='';topic='';send(guide.summary(state)||'간병 상담을 시작하고 싶어요',true)
 };
}
function refreshSummary(){
 const s=guide.summary(state);
 $('.adjust span').textContent=s?'간병 조건 수정':'간병 조건 설정';$('.adjust').classList.toggle('filled',!!s);
 $('#summary').textContent=s||'상담 조건 설정';$('.summaryBar').hidden=!chatOn();
 $('#resume').hidden=chatOn()||!thread.childElementCount;
}
function resize(){inp.style.height='auto';inp.style.height=Math.min(inp.scrollHeight,105)+'px'}
function end(){scroller.scrollTop=scroller.scrollHeight}
function showChat(on){
 document.body.classList.toggle('inchat',on);
 inp.placeholder=on?'추가로 궁금한 점을 물어보세요':'예) 이번 주말부터 파주에서 3일간 간병이 필요해요';
 refreshSummary();resize();window.scrollTo({top:0,behavior:'instant'});if(on)end();
}
function home(){if(halt)halt(false);showChat(false)}
function clearChat(){clearLead();chosen.clear();paintNeeds();historyPairs=[];consent="";queued=null;paintMode();if(halt)halt(false);thread.replaceChildren();inp.value='';pending='';topic='';state=guide.blank();home()}
async function copy(t,b){
 try{await navigator.clipboard.writeText(t)}catch{
 const a=document.createElement('textarea');a.value=t;(dialog.open?$('#content'):document.body).append(a);a.select();const ok=document.execCommand('copy');a.remove();if(!ok){b.textContent='복사할 내용을 직접 선택해 주세요';return}
 }
 const old=b.innerHTML;b.innerHTML=icon('check')+(b.classList.contains('btn')?'복사했어요':'');setTimeout(()=>b.innerHTML=old,1900)
}
async function send(raw,preset=false){
 const s=raw.trim();if(!s||isBusy){if(!s){inp.focus();message('질문을 입력하거나 추천 질문을 선택해 주세요.')}return}
 const mobile=LivonIntent.mobile(s);
 const risk=mobile?careFilter(s.normalize('NFKC').replace(/(?:010|\+82[\s.-]?10)[ .-]?\d{4}[ .-]?\d{4}/g,''))||'personal':careFilter(s);
 if(mobile&&risk!=='urgent'){
    inp.value='';resize();
    const standalone=LivonIntent.decide({question:s,risk:'personal'});
    if(standalone==='number'){queued=null;return callback(mobile)}
    if(standalone==='decline'){declined=true;removeOffer()}
    message('휴대폰 번호는 대화에 남기지 않았어요. 번호를 빼고 질문해 주세요.');return
 }
 if(risk==='personal'){message('이름·연락처·상세 주소를 지우고 다시 입력해 주세요.');inp.focus();return}
 if(!preset&&!risk&&access==='checking'){isBusy=true;await availability;isBusy=false;return send(s,preset)}
 if(!preset&&!risk&&access==='ready'&&!consent){queued=s;return permission()}
 let online=!preset&&!risk&&access==='ready'&&consent==='allow';
 const controller=new AbortController();let done=false,fromAPI=false,replyIntent="";
 const prior=historyPairs.slice();
 const old={state:{...state},pending,topic};
 const refusing=LivonIntent.decide({question:s,risk})==='decline';
 const result=preset?guide.answer('간병인을 구하려고 해요',state):guide.answer(s,state,pending,topic);
 if(preset&&guide.summary(state))result.text='선택하신 조건을 반영했어요.\n\n'+(result.pending?result.text.split('\n\n').at(-1):'이 조건으로 상담 내용을 확인해 보세요.');
 if(risk==='urgent') Object.assign(result,{data:state,text:'응급상황이라면 즉시 119에 연락하세요. 병원에서는 바로 병동 의료진에게 알려주세요. 이 화면은 출동을 요청할 수 없습니다.',buttons:[]});
 if(risk==='health')Object.assign(result,{data:state,text:'개인의 건강 정보가 포함될 수 있어 외부로 전송하지 않았어요. 병명 대신 식사, 이동, 자세 바꾸기처럼 필요한 도움만 알려주세요. 처치와 약에 관한 판단은 담당 의료진에게 문의해 주세요.',buttons:['간병 조건 설정','고객센터 안내']});
 if(refusing&&!risk){declined=true;removeOffer();if(!/(비용|일지|얼마|가격|어떻게|인가요|해요\?|가능한가요)/.test(s)){online=false;Object.assign(result,{data:state,text:'네, 전화 상담을 권하지 않을게요. 궁금한 점만 편하게 물어보세요.',buttons:['간병 비용','간병일지 예시']})}}
 if(result.text.startsWith('입력하신 날짜를'))online=false;
 state=result.data;pending=result.pending;topic=result.topic;
 inp.value='';showChat(true);
 const bubble=document.createElement('div');bubble.className='bubble';bubble.textContent=risk==='health'?'건강 관련 질문 · 입력 내용 숨김':risk==='urgent'?'긴급 상황 문의':s;
 const row=document.createElement('div');row.className='reply';row.innerHTML='<img src="heart.svg" alt=""><div><strong>리본케어<span class="src"></span></strong><div class="respond thinking">답변을 준비하고 있어요…</div><div class="suggest"></div><div class="actions"></div></div>';
 const tag=row.querySelector('.src');tag.textContent=online?'AI 상담':'기본 안내';
 thread.append(bubble,row);end();
 const answer=row.querySelector('.respond');let i=0,job;
 const commit=full=>{
  if(done)return;done=true;controller.abort();
  if(full&&fromAPI)recordPair(s,result.text);
  clearTimeout(job);halt=null;isBusy=false;$('#send').innerHTML=icon('send');$('#send').setAttribute('aria-label','질문 보내기');
  answer.classList.remove('thinking');answer.textContent=full?result.text:result.text.slice(0,i)+'\n답변을 중단했어요.';
  const reason=full?LivonIntent.decide({question:s,conditions:state,risk,previous:old.pending,intent:replyIntent,preset}):'';
  if(full)result.buttons.filter(label=>!label.includes('신청')&&!risk.includes('urgent')&&reason!=='request').forEach(label=>{
    const button=document.createElement('button');button.textContent=label;button.dataset.quick=label;
    if(label.includes('신청'))button.className='emph';
    row.querySelector('.suggest').append(button);
  });
  const actions=row.querySelector('.actions');
  actions.innerHTML='<button aria-label="답변 복사" title="답변 복사">'+icon('copy')+'</button><button aria-label="다시 답변" title="다시 답변">'+icon('refresh')+'</button><span class="fbWrap"><button type="button" class="fbBtn" data-fb="up" aria-label="도움이 됐어요">도움이 됐어요</button><button type="button" class="fbBtn" data-fb="down" aria-label="아쉬워요">아쉬워요</button></span>';
  actions.children[0].onclick=()=>copy(answer.textContent,actions.children[0]);
  actions.children[1].onclick=()=>{
    if(isBusy)return;
    if(row===thread.lastElementChild){if(row.querySelector('.callbackPrompt'))leadOffer=false;if(fromAPI&&consent==='allow')historyPairs=prior;state=old.state;pending=old.pending;topic=old.topic;row.remove();bubble.remove()}
    send(s,preset)
  };
  const sendFb=(rating,reasonTag)=>{
    const siteUrl=(window.LIVON_CONVEX_SITE_URL||'').replace(/\/+$/,'');
    const p=new URLSearchParams(location.search);
    const adCode=(p.get('ch')||'').trim().toLowerCase().replace(/[^a-z0-9-_]/g,'').slice(0,32)||undefined;
    const cr=(typeof creative==='string'&&creative)||'direct';
    if(siteUrl){
      fetch(siteUrl+'/api/care-chat-feedback',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({rating,reasonTag:reasonTag||undefined,intent:replyIntent||'general',sourceMode:fromAPI?'ai':'local',creative:cr,adLinkCode:adCode})
      }).catch(()=>{});
    }
    const wrap=actions.querySelector('.fbWrap');
    if(wrap)wrap.innerHTML='<span class="fbDone">'+(rating==='up'?'소중한 의견 감사합니다':'개선에 반영할게요 · 감사합니다')+'</span>';
    row.querySelector('.fbReasons')?.remove();
  };
  actions.querySelector('[data-fb="up"]').onclick=()=>sendFb('up');
  actions.querySelector('[data-fb="down"]').onclick=()=>{
    if(row.querySelector('.fbReasons'))return;
    const rBox=document.createElement('div');rBox.className='fbReasons';
    ['비용 기준 부족','보험 안내 모호','주말·일정 정보 부족','너무 길음·어려움','상담 연결 아쉬움','기타'].forEach(tag=>{
      const b=document.createElement('button');b.type='button';b.textContent=tag;
      b.onclick=()=>sendFb('down',tag);rBox.append(b);
    });
    actions.after(rBox);
  };
  if(full)showOffer(row,reason);
  if(stick)end();
 };
 let stick=true;
 const reveal=()=>{
  stick=scroller.scrollHeight-scroller.scrollTop-scroller.clientHeight<90;
  answer.classList.remove('thinking');i+=5;answer.textContent=result.text.slice(0,i);
  if(stick)end();
  if(i<result.text.length)job=setTimeout(reveal,20);else commit(true)
 };
 isBusy=true;halt=commit;$('#send').innerHTML=icon('stop');$('#send').setAttribute('aria-label','답변 중지');
 if(online){
  const deadline=setTimeout(()=>controller.abort(),21000);
  try{
   const response=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({consent:true,message:s,history:prior.flat(),noOffer:declined||!!leadReceipt,next:result.pending||'none'}),signal:controller.signal,cache:'no-store'});
   if(!response.ok)throw new Error('offline');
   const reply=await response.json();
   if(done)return;
   if(typeof reply.answer!=='string'||!reply.answer.trim())throw new Error('bad reply');
   replyIntent=reply.intent;result.text=reply.answer;result.buttons=labelsFor(reply.intent,result);fromAPI=true;
   tag.textContent=simulation?'개발용 모의 응답':'AI 상담 · OpenAI';
  }catch{
   if(done)return;
   tag.textContent='기본 안내';
   const warn=document.createElement('p');warn.className='statusline';
   warn.textContent='AI 응답을 확인하지 못해 기본 안내를 보여드려요.';
   answer.before(warn);
  }finally{clearTimeout(deadline)}
 }
 if(done)return;
 if(reduce||result.text.includes('119'))commit(true);else job=setTimeout(reveal,online?20:230);
}
const quickMap={'지역 선택':'region','날짜 선택':'date','간병 조건 설정':'conditions','이 조건으로 상담 신청':'call','상담 신청':'call','고객센터 안내':'times','보험사 안내':'partners','간병일지 예시':'diary'};
function run(k,button){
 if(leadSending)return;
 if(k==='close')return close();
 if(k==='allow'||k==='local')return chooseService(k);
 if(k==='flip'){
    const rows=$('#dailyRows');rows.hidden=!rows.hidden;$('#dailySummary').hidden=!rows.hidden;
    button.querySelector('span').textContent=rows.hidden?'시간별 기록 보기':'AI 요약으로 보기';return
 }
 if(k==='copy')return copy('리본케어 상담 희망 조건\n'+summaryData().map(([a,b])=>a+'  '+(b||'미정')).concat(memo()).join('\n'),button);
 if(k==='reset'){const f=$('#pick');if(f){f.reset();$('#region').value='';$('#date').value='';$('#days').value='';$('#days').onchange();$$('[data-value]').forEach(b=>b.setAttribute('aria-pressed','false'))}return}
 if(k==='listen')return listen();
 if(k==='editCall')return conditions('call');
 if(k==='later'){declined=true;removeOffer();inp.focus();return}
 if(k==='resetTest'){clearLead();return callback()}
 if(k==='call'){if(halt)halt(false);return callback()}
 if(k==='conditions'||k==='date'||k==='region'){if(halt)halt(false);return conditions('apply',k==='region'?'area':'')}
 if(k==='new'&&thread.childElementCount)return info('new');
 if(k==='voice'){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;return info(SR&&'processLocally' in SR.prototype?'voice':'noVoice')}
 if(k.startsWith('s-')){close();home();requestAnimationFrame(()=>$('#'+k.slice(2)).scrollIntoView());return}
 if(['clear','new','home','keyboard','ask','resume'].includes(k)){
   if(dialog.open)close();
   if(k==='new'||k==='clear')clearChat();
   else if(k==='home')home();
   else if(k==='resume')showChat(true);
   else{if(!chatOn())window.scrollTo({top:0,behavior:'instant'});inp.focus()}
   return
 }
 info(k)
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 const {mode:m,action:a,ask:q,quick:t,value:v}=b.dataset;
 if(b.dataset.route)selectRoute(b.dataset.route);
 if(b.dataset.need!==undefined){const i=Number(b.dataset.need);if(chosen.has(i))chosen.delete(i);else chosen.add(i);paintNeeds();$('[data-need="'+i+'"]').focus({preventScroll:true});}
 if(m)mode(m);
 if(a)run(a,b);
 if(q||t){
   if(halt)halt(false);
   if(dialog.open)close();
   if(t&&quickMap[t])run(quickMap[t],b);else send(q||t)
 }
 if(v){b.parentNode.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b?'true':'false'))}
});
inp.addEventListener('input',resize);
inp.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){e.preventDefault();if(!isBusy)send(inp.value)}});
$('#chat').onsubmit=e=>{e.preventDefault();if(halt)halt(false);else send(inp.value)};
window.addEventListener('resize',resize);
function vh(){if(window.visualViewport){document.documentElement.style.setProperty('--vh',window.visualViewport.height+'px');if(chatOn()&&document.activeElement===inp)end()}}
window.visualViewport?.addEventListener('resize',vh);vh();resize();
