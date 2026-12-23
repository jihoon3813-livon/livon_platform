// Callback is independent of the question composer and AI history.
const creative=LivonIntent.attribution(location.search);
const callbackVersion='callback-v1.0';
let leadMode='loading',leadOffer=false,declined=false,leadReceipt=null,leadSending=false;
let requestRef=crypto.randomUUID();
const loadLead=fetch('/api/consultations',{cache:'no-store',signal:AbortSignal.timeout?.(5000)})
 .then(r=>r.ok?r.json():null).then(b=>leadMode=b?.policy===callbackVersion&&['preview','live'].includes(b.mode)?b.mode:'unavailable')
 .catch(()=>leadMode='unavailable');
function removeOffer(){
 thread.querySelectorAll('.callbackPrompt').forEach(x=>x.remove());
}
function showOffer(row,reason){
 if(!reason){removeOffer();return}
 if(reason==='decline'){declined=true;removeOffer();return}
 if(leadReceipt||leadSending)return;
 if((leadOffer||declined)&&reason!=='request')return;
 removeOffer();leadOffer=true;
 const wrap=document.createElement('section');
 wrap.className='callbackPrompt';
 const h=reason==='request'?'전화받을 번호를 남겨 주시겠어요?':'일정과 비용을 전화로 확인해 보실래요?';
 const line=reason==='request'?'연락처는 대화창과 분리된 신청서에 입력해 주세요.':'원하시면 담당자가 가능한 일정과 예상 비용을 안내해 드려요.';
 wrap.innerHTML='<div class="promptHead">'+icon('phone')+'<strong>'+h+'</strong></div><p>'+line+'</p>'+
 '<div>'+act('call','연락처 남기기')+act('later','계속 질문할게요','plain')+'</div>';
 row.querySelector('.actions').before(wrap);
}
function rememberReceipt(){
 const r=leadReceipt;
 if(!r)return;
 overlay('leadDone',r.preview?'신청 연습을 마쳤어요':'전화 상담이 접수됐어요',
  '<img class="success" src="heart.svg" alt="">'+
  (r.preview?note('예시 번호로 확인한 화면입니다. 상담 신청이 등록되거나 전화가 발신되지 않았어요.')+liveLink:
  '<p>남겨 주신 번호로 상담 담당자가 연락드립니다. 희망 시간과 실제 연락 시간은 다를 수 있어요.</p><div class="review"><span>접수번호</span><b>'+esc(r.id)+'</b><span>희망 시간</span><b>'+esc(r.label)+'</b></div>')+
  '<p class="leadHelp">간병인 배정은 상담 후 별도로 진행됩니다.</p>'+act('close','대화 계속하기','outline')+
  (r.preview?act('resetTest','다시 연습하기','subtle'):''));
}
function clearLead(){declined=false;leadOffer=false;leadReceipt=null;requestRef=crypto.randomUUID();removeOffer()}
async function callback(preNumber=''){
 if(leadSending)return message('접수 결과를 확인하고 있어요.');
 if(leadReceipt)return rememberReceipt();
 if(leadMode==='loading')await loadLead;
 if(leadMode==='unavailable'){
   overlay('call','전화 상담 신청',note('지금은 이 화면에서 접수할 수 없어요. 공식 홈페이지에서 간병 상담을 선택하거나 고객센터로 전화해 주세요.')+liveLink+centerLink);
   return;
 }
 const preview=leadMode==='preview',lines=memo(),details=guide.summary(state);
 const summaryPart='<details class="leadDetails"'+(lines.length?' open':'')+'><summary>상담 메모 보기'+(lines.length?' · '+lines.length+'개 항목':'')+'</summary>'+
 review()+(lines.length?'<div class="memorized">'+lines.map(esc).join('<br>')+'</div>':'')+
 act('editCall',icon('edit')+'조건 수정하기','subtle')+act('copy',icon('copy')+'상담 메모 복사하기','outline')+'</details>';
 overlay('call','전화 상담 신청',
   (preview?'<div class="tryout">비공개 미리보기 · 예시 번호로만 연습할 수 있어요. <a href="https://www.livon.care/care" target="_blank" rel="noopener noreferrer">실제 상담 신청 ↗</a></div>':'')+
   '<p class="leadReason">간병을 시작할 날짜가 정해지지 않아도 괜찮아요. 연락받을 휴대폰 번호를 남겨 주세요.</p>'+
   '<form id="callbackForm" autocomplete="off" novalidate>'+
   '<label class="labels" for="leadPhone">휴대폰 번호'+(preview?'<button type="button" class="reset" id="samplePhone">예시 번호 넣기</button>':'')+'</label>'+
   '<input id="leadPhone" type="tel" inputmode="numeric" autocomplete="'+(preview?'off':'tel-national')+'" class="field" maxlength="13" required placeholder="'+(preview?'010-0000-0000':'010-1234-5678')+'" aria-describedby="leadError">'+
   '<label class="labels" for="preferred">통화 희망 시간 <small>선택</small></label>'+
   '<select id="preferred" class="field"><option value="any">평일 중 언제든 괜찮아요</option><option value="am">평일 오전 9시~12시</option><option value="pm">평일 오후 1시~6시</option></select>'+
   '<div class="legalRow"><label class="agree"><input id="approveLead" type="checkbox" required> <span>개인정보 수집·이용 동의 (필수)</span></label><button type="button" id="legalMore" aria-expanded="false" aria-controls="legalText">내용 보기</button></div>'+
   '<div id="legalText" class="legalText" hidden>주식회사 리본케어는 간병 전화 상담과 신청 확인을 위해 휴대폰 번호, 희망 시간, 유입 구분, 동의 기록을 수집합니다. 상담 종료 시까지 보관하며 접수일로부터 최대 30일 이내에 파기합니다. 동의를 거부하실 수 있으며 거부하시면 전화 상담 신청이 제한됩니다. 채팅 안내는 계속 이용할 수 있어요.'+(preview?' 미리보기에서는 실제 연락처를 받거나 저장하지 않습니다.':'')+'</div>'+
   '<div id="leadError" role="alert" hidden></div>'+
   '<button type="submit" id="leadSubmit" class="btn">'+icon('phone')+(preview?'예시 번호로 신청해 보기':'전화 상담 신청하기')+'</button>'+
   '<div class="leadFoot">'+icon('lock')+' 연락처는 AI에 보내지 않아요. 상담 메모와 대화 내용은 접수에서 제외됩니다.</div></form>'+
   (details?'<div class="leadPlan">'+esc(details)+'</div>':'')+summaryPart+
   '<div class="leadPhoneLink">고객케어센터 <a href="tel:16007835">1600-7835</a> · 평일 09–18시</div>');
 const phone=$('#leadPhone'),check=$('#approveLead'),slot=$('#preferred'),btn=$('#leadSubmit'),err=$('#leadError'),form=$('#callbackForm');
 const showErr=text=>{err.textContent=text;err.hidden=!text};
 const format=()=>{const v=phone.value.replace(/\D/g,'').slice(0,11);phone.value=[v.slice(0,3),v.slice(3,7),v.slice(7)].filter(Boolean).join('-');showErr('')};
 phone.oninput=format;
 if(preview)$('#samplePhone').onclick=()=>{phone.value='01000000000';format();check.focus()};
 else if(preNumber){phone.value=preNumber;format()}
 $('#legalMore').onclick=e=>{const el=$('#legalText');el.hidden=!el.hidden;e.currentTarget.setAttribute('aria-expanded',!el.hidden);e.currentTarget.textContent=el.hidden?'내용 보기':'접기'};
 check.onchange=()=>showErr('');
 form.onsubmit=async e=>{
   e.preventDefault();if(leadSending||leadReceipt)return;
   const digits=phone.value.replace(/\D/g,'');
   if(preview&&digits!=='01000000000'){showErr('미리보기에서는 ‘예시 번호 넣기’를 눌러주세요.');phone.value='';phone.focus();return}
   if(!preview&&!/^010[1-9]\d{7}$/.test(digits)){showErr('010으로 시작하는 휴대폰 번호 11자리를 확인해 주세요.');phone.focus();return}
   if(!check.checked){showErr('전화 상담을 위해 수집·이용 동의를 확인해 주세요.');check.focus();return}
   showErr('');leadSending=true;btn.disabled=phone.disabled=slot.disabled=check.disabled=true;
   const old=btn.innerHTML;btn.textContent='접수 확인 중…';
   const payload={mode:leadMode,policy:callbackVersion,requestId:requestRef,phone:digits,window:slot.value,consent:true,creative};
   try{
    const r=await fetch('/api/consultations',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify(payload),signal:AbortSignal.timeout(12500)});
    if(!r.ok)throw Error(String(r.status));
    const d=await r.json();
    if(preview?d.status!=='preview'||!d.test:d.status!=='received'||!d.receiptId)throw Error('receipt');
    phone.value='';check.checked=false;
    leadReceipt={preview,id:d.receiptId,label:slot.selectedOptions[0].textContent};removeOffer();rememberReceipt();
   }catch(ex){
     showErr(ex.message==='429'?'요청이 많아 잠시 후 다시 시도해 주세요.':'접수 결과를 확인하지 못했어요. 같은 신청으로 다시 확인하거나 고객센터에 문의해 주세요.');
     btn.innerHTML=old;btn.disabled=phone.disabled=slot.disabled=check.disabled=false;
   }finally{leadSending=false}
 };
}
dialog.addEventListener('cancel',e=>{if(leadSending)e.preventDefault()});
dialog.addEventListener('close',()=>{if(!dialog.open&&$('#leadPhone'))$('#content').replaceChildren()});
function setupAd(){
 if(creative==='direct')return;
 const a=creative.startsWith('weekend'),button=$('#adQuestion');
 button.textContent=a?'이번 주말 간병 비용이 궁금해요':'오늘의 간병일지, 가족도 볼 수 있나요?';
 if(a)button.dataset.ask=button.textContent;
 else{button.textContent='오늘의 간병일지 예시 보기';button.dataset.action='diary'}
 button.hidden=false;
 $('.intro p').textContent=a?'병원과 집에서 필요한 간병 비용, 일정부터 물어보세요.':'하루의 돌봄 기록을 휴대폰에서 확인하는 방법을 물어보세요.';
}
setupAd();
