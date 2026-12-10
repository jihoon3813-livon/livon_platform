/* Rich service panels: visual covers, editorial content and persistent actions. */
const panelHistory=[];
const coverConfig={
 membershipintro:{theme:'rose',kind:'mascot',caption:'A little closer. A lot more care.',tag:'LIFE CARE MEMBERSHIP'},
 membershipproducts:{theme:'rose',kind:'mascot',caption:'Care tailored for your everyday.',tag:'MEMBERSHIP PRODUCTS'},
 membership:{theme:'rose',kind:'mascot',caption:'Your care, your everyday.',tag:'MEMBERSHIP LOUNGE'},
 membershiphelp:{theme:'rose',kind:'mascot',caption:'We are here for you.',tag:'MEMBERSHIP SUPPORT'},
 apply:{theme:'forest',kind:'hands',caption:'Care begins with a touch.',tag:'REQUEST CARE'},
 careregister:{theme:'forest',kind:'hands',caption:'Care begins with a touch.',tag:'CARE REGISTRATION'},
 service:{theme:'forest',kind:'hands',caption:'Every moment deserves care.',tag:'PERSONAL CARE'},
 process:{theme:'sage',kind:'hands',caption:'One step at a time.',tag:'YOUR CARE JOURNEY'},
 caregiver:{theme:'forest',kind:'people',caption:'People who care.',tag:'JOIN OUR CARE TEAM'},
 caregiverintro:{theme:'forest',kind:'people',caption:'Your warmth makes a difference.',tag:'PEOPLE WHO CARE'},
 partner:{theme:'sand',kind:'sculpture',caption:'Better care, together.',tag:'PARTNER WITH US'},
 network:{theme:'sand',kind:'sculpture',caption:'Connected for better care.',tag:'CARE NETWORK'},
 diary:{theme:'sage',kind:'mascot',caption:'A day of care. A little peace of mind.',tag:'AI CARE DIARY'},
 mate:{theme:'sage',kind:'mascot',caption:'Your everyday care companion.',tag:'LIVON CARE MATE'},
 mycare:{theme:'rose',kind:'mascot',caption:'A space just for your care.',tag:'MY CARE'},
 help:{theme:'sage',kind:'mascot',caption:'Always here to help.',tag:'CUSTOMER SUPPORT'},
 about:{theme:'forest',kind:'people',caption:'Life, connected by care.',tag:'ABOUT LIVON CARE'},
 vision:{theme:'sand',kind:'sculpture',caption:'Care beyond today.',tag:'OUR VISION'},
 journal:{theme:'sage',kind:'hands',caption:'Stories that bring us closer.',tag:'CARE JOURNAL'},
 press:{theme:'sand',kind:'sculpture',caption:'The next chapter of care.',tag:'NEWSROOM'},
 video:{theme:'sage',kind:'people',caption:'Care, in motion.',tag:'CARE VIDEO'},
 location:{theme:'sand',kind:'sculpture',caption:'Let us connect.',tag:'CONTACT'},
 privacy:{theme:'sage',kind:'minimal',caption:'Your trust matters.',tag:'PRIVACY'},
 terms:{theme:'sand',kind:'minimal',caption:'Care with clear promises.',tag:'TERMS OF SERVICE'}
};
const panelActions={
 membershipintro:[['membershipproducts','멤버십 상품 목록','primary'],['membership','내 멤버십 혜택 확인','secondary']],
 membershipproducts:[['membership','내 멤버십 혜택 확인','primary'],['partner','멤버십 제휴문의','secondary']],
 service:[['apply','간병 신청하기','primary'],['process','이용 절차·비용 안내','secondary']],
 process:[['apply','간병 신청하기','primary']],
 caregiverintro:[['caregiver','간병인 지원하기','primary']],
 diary:[['partner','AI 간병일지 도입문의','primary']],
 network:[['partner','제휴 제안하기','primary']],
 about:[['partner','LivOn Care와 함께하기','primary']],
 vision:[['about','LivOn Care 알아보기','primary']],
 mate:[['caregiver','신규 간병인 지원','primary']],
 location:[['partner','기업·기관 문의','primary']]
};
const coverAsset={mascot:'/assets/care-companion.webp',hands:'/assets/care.webp',people:'/assets/hero.webp',sculpture:'/assets/care-connection.webp'};
function renderPanel(key,html){
 const t=document.createElement('template');t.innerHTML=html;
 const label=t.content.querySelector('.eyebrow'),title=t.content.querySelector('h2'),desc=t.content.querySelector('.panel-desc');
 const conf=coverConfig[key]||{theme:'sage',kind:'hands',caption:'Stories for your everyday care.',tag:'CARE JOURNAL'};
 const titleText=title?.innerHTML||'',description=desc?.innerHTML||'',tag=conf.tag||label?.textContent||'LIVON CARE';
 [label,title,desc].forEach(e=>e?.remove());
 if(panelActions[key]){t.content.querySelectorAll('.panel-actions').forEach(e=>e.remove());Array.from(t.content.children).filter(e=>e.matches('button[data-open]')).forEach(e=>e.remove());}
 const steps=key==='membership'?'<div class="cover-progress"><span class="current"><b>01</b> 가입 확인</span><i></i><span><b>02</b> 내 혜택</span><i></i><span><b>03</b> 이용 신청</span></div>':'';
 if(key==='membership')t.content.querySelector('.panel-service-tabs')?.remove();
 const actionbar=panelActions[key]?`<div class="panel-actionbar"><span class="actionbar-message">필요한 순간, LivOn Care와 함께.</span><div>${panelActions[key].map(([target,text,style])=>`<button class="panel-cta ${style}" data-open="${target}">${text}<span>↗</span></button>`).join('')}</div></div>`:'';
 const image=conf.kind==='minimal'?'<div class="cover-seal" aria-hidden="true">r<span>♡</span></div>':`<img class="cover-image ${conf.kind}" src="${coverAsset[conf.kind]}" alt="" aria-hidden="true">`;
 const decoration=conf.kind==='mascot'?'<span class="cover-orbit one"></span><span class="cover-orbit two"></span><span class="cover-star star-one">✧</span><span class="cover-star star-two">✦</span>':'';
 drawer.dataset.theme=conf.theme;drawer.dataset.panel=key;
 return `<div class="panel-topbar">${panelHistory.length?'<button class="panel-back" data-panel-back aria-label="이전 화면으로 돌아가기">← <span>돌아가기</span></button>':'<span class="panel-mini-logo"><img src="https://res.cloudinary.com/lyjyvy54/image/upload/v1792052606/LivOn_1_rptk5n.png" alt="LivOn Care" class="panel-mini-logo-img"><i>✧</i></span>'}<span class="panel-top-label">${tag}</span></div><section class="panel-cover cover-${conf.kind}">${image}${decoration}<div class="cover-content"><p class="eyebrow">${tag}</p><h2 id="panelTitle">${titleText}</h2><p class="panel-desc">${description}</p></div><div class="cover-caption">${conf.caption}</div>${steps}</section><div class="panel-body ${panelActions[key]?'has-actionbar':''}">${t.innerHTML}</div>${actionbar}`;
}
panels.membershipintro=()=>heading('LIFE CARE MEMBERSHIP','일상에 더하는<br><em>든든한 케어 혜택.</em>','소중한 사람의 일상을 지키는 준비.<br>가입하신 제휴상품의 케어 혜택을 만나보세요.')+
 '<div class="membership-editorial"><div class="editorial-heading"><span>01 — YOUR BENEFITS</span><h3>나의 일상에 맞는,<br>두 가지 든든함.</h3><p>갑작스러운 돌봄부터 평소의 건강까지,<br>가입 상품에 포함된 혜택을 연결합니다.</p></div><div class="membership-benefits"><article class="benefit-item"><span class="benefit-symbol" data-icon="heart"></span><div><small>PERSONAL CARE</small><h4>돌봄이 필요할 때, 간병 지원</h4><p>갑작스러운 입원과 돌봄이 필요한 순간.<br>지정 대상자의 간병 지원 혜택을 확인하세요.</p></div><span class="benefit-order">01</span></article><article class="benefit-item"><span class="benefit-symbol sage" data-icon="activity"></span><div><small>HEALTH & LIFE CARE</small><h4>일상을 위한 건강관리·치료지원</h4><p>건강상담, 검진 지원, 병원 동행 등<br>해당 계약에 포함된 서비스를 안내합니다.</p></div><span class="benefit-order">02</span></article></div></div>'+
 '<div class="membership-photo-note"><img src="/assets/care.webp" alt="어르신의 손을 따뜻하게 감싸는 손"><div><span>CARE FOR YOUR EVERYDAY</span><p>가족을 생각하는 마음에,<br>LivOn Care의 든든함을 더하세요.</p></div></div>'+
 '<div class="membership-how"><div class="editorial-heading compact"><span>02 — HOW TO USE</span><h3>내 혜택, 이렇게 이용하세요.</h3></div><ol class="care-journey"><li><b>01</b><strong>가입내역 확인</strong><p>가입하신 멤버십 상품을 확인해요.</p></li><li><b>02</b><strong>제공 혜택 조회</strong><p>대상자와 이용 조건을 살펴봐요.</p></li><li><b>03</b><strong>필요한 서비스 신청</strong><p>희망 일정과 상황을 알려주세요.</p></li></ol></div>'+
 '<div class="care-fineprint"><span data-icon="shield"></span><p><b>내 상품의 조건을 먼저 확인해 주세요.</b>이용 대상자·시작일·유효기간·횟수·최장 일수 및 추가비용은 가입 상품에 따라 달라집니다. 건강관리·치료지원 서비스는 제휴 계약에 포함된 범위에서 제공됩니다.</p></div>';
panels.service=()=>heading('PERSONAL CARE','한 사람의 상황에 맞는,<br>세심한 돌봄.','환자에게 필요한 도움을 살피고,<br>가족의 마음까지 생각하며 연결합니다.')+
 '<div class="service-opening"><span class="section-kicker">CARE THAT UNDERSTANDS YOU</span><h3>어디서부터 시작할지 막막할 때,<br>이야기를 듣는 것부터 시작합니다.</h3><p>간병이 필요한 장소와 일정, 일상생활에서 필요한 도움을 함께 확인합니다.</p></div>'+
 '<div class="care-vertical-journey"><article><b>01</b><div><small>LISTEN</small><h3>지금의 상황을 먼저 듣습니다.</h3><p>간병 지역과 희망 일정, 환자에게 필요한 돌봄을 상담으로 확인합니다.</p></div><span data-icon="chat"></span></article><article><b>02</b><div><small>CONNECT</small><h3>필요에 맞는 돌봄을 연결합니다.</h3><p>제공 가능한 범위, 일정, 비용을 함께 확인한 후 배정을 진행합니다.</p></div><span data-icon="link"></span></article><article><b>03</b><div><small>STAY CLOSE</small><h3>이용 과정에서도 함께합니다.</h3><p>필요한 안내와 돌봄 기록으로 보호자와 소통합니다.</p></div><span data-icon="heart"></span></article></div>'+
 '<div class="soft-message"><img src="/assets/care-companion.webp" alt="하트를 안은 LivOn Care 안내 캐릭터"><div><span>YOU ARE NOT ALONE</span><h3>돌봄의 고민,<br>혼자 안고 있지 마세요.</h3><p>간단한 신청부터 차근차근 도와드릴게요.</p></div></div>';
panels.caregiverintro=()=>heading('PEOPLE WHO CARE','당신의 따뜻함이,<br>누군가의 안심이 됩니다.','간병인의 경험과 진심으로<br>더 좋은 돌봄을 함께 만들어 갑니다.')+
 '<div class="service-opening"><span class="section-kicker">OUR PEOPLE, OUR CARE</span><h3>사람을 아끼는 마음,<br>LivOn Care가 함께하겠습니다.</h3><p>활동을 희망하는 지역과 일정, 경험을 알려주세요. 등록 절차를 차근차근 안내합니다.</p></div>'+
 '<div class="care-vertical-journey"><article><b>01</b><div><small>RESPECT</small><h3>존중하는 말과 행동</h3><p>환자의 생활과 마음을 세심하게 살핍니다.</p></div><span data-icon="heart"></span></article><article><b>02</b><div><small>RESPONSIBILITY</small><h3>기본을 지키는 돌봄</h3><p>안전을 생각하며 활동 기준과 약속을 지킵니다.</p></div><span data-icon="shield"></span></article><article><b>03</b><div><small>COMMUNICATION</small><h3>기록하고 소통하는 하루</h3><p>돌봄 과정과 작은 변화를 함께 공유합니다.</p></div><span data-icon="document"></span></article></div>';
const originalPartner=panels.partner;
panels.partner=()=>{const s=originalPartner();return s.replace('<div class="preview-badge">','<div class="partner-invite"><span>LET’S BUILD BETTER CARE</span><p>고객 서비스 · 임직원 복지 · 간병 운영 · 디지털 케어</p></div><div class="preview-badge">')};
const originalMembership=panels.membership;
panels.membership=()=>originalMembership().replace('나를 위한 케어,<br>내 혜택부터 확인하세요.','나를 위한 케어,<br><em>내 혜택부터 확인하세요.</em>');
const originalApply=panels.apply;
panels.apply=()=>originalApply().replace('<div class="preview-badge">','<div class="form-intro-line"><span data-icon="chat"></span><div><b>어려운 준비 없이, 간단한 정보부터.</b><p>자세한 돌봄 상황은 상담에서 함께 확인합니다.</p></div></div><div class="preview-badge">');
articles.forEach((a,i)=>{panels['article-'+i]=()=>heading(a.category,a.title,'LivOn Care가 전하는 일상의 돌봄 이야기')+`<div class="article-body">${a.body}</div>`;coverConfig['article-'+i]={theme:i===2?'rose':'sage',kind:i===2?'mascot':'hands',caption:'A little story for better care.',tag:i===2?'MEMBERSHIP GUIDE':'CARE JOURNAL'}});

panels.careregister=()=>{
 const now=new Date();
 const todayLabel=`${now.getFullYear()}년 ${String(now.getMonth()+1).padStart(2,'0')}월 ${String(now.getDate()).padStart(2,'0')}일`;
 return heading('CARE REGISTRATION','간병 등록 신청서','간병 서비스 등록을 위한 접수자·간병대상자 및 신청 내역을 입력해 주세요.')+
 `<form class="panel-form cr-form">
  <div class="cr-section">
   <div class="cr-section-head"><h3>접수자 인적사항</h3></div>
   <div class="form-row">
    <label>성명 <em class="cr-req">*</em><input type="text" name="receiverName" maxlength="12" placeholder="이름을 입력하세요(한글만)" required></label>
    <div class="cr-field">
     <span class="cr-label">성별 <em class="cr-req">*</em></span>
     <div class="cr-radio-group">
      <label class="cr-radio"><input type="radio" name="receiverGender" value="남" checked><span>남</span></label>
      <label class="cr-radio"><input type="radio" name="receiverGender" value="여"><span>여</span></label>
     </div>
    </div>
   </div>
   <label>연락처 <em class="cr-req">*</em><input type="tel" name="receiverPhone" inputmode="numeric" maxlength="13" placeholder="핸드폰번호를 입력하세요(숫자만)" required></label>
  </div>

  <div class="cr-section">
   <div class="cr-section-head">
    <h3>간병대상자 인적사항</h3>
    <label class="cr-same-check"><input type="checkbox" id="crSameAsReceiver"><span>접수자와 동일</span></label>
   </div>
   <div class="form-row">
    <label>성명 <em class="cr-req">*</em><input type="text" name="patientName" maxlength="12" placeholder="이름을 입력하세요(한글만)" required></label>
    <label>연락처 <em class="cr-req">*</em><input type="tel" name="patientPhone" inputmode="numeric" maxlength="13" placeholder="핸드폰번호를 입력하세요(숫자만)" required></label>
   </div>
   <label>접수자와의 관계 <em class="cr-req">*</em>
    <select name="relation" id="crRelationSelect" required>
     <option value="">선택하세요</option>
     <option value="본인">본인</option>
     <option value="플래너">플래너</option>
     <option value="가족">가족</option>
     <option value="기타">기타</option>
    </select>
   </label>
   <label id="crRelationOtherWrap" hidden>기타 관계 직접 입력 <em class="cr-req">*</em>
    <input type="text" name="relationOther" id="crRelationOther" maxlength="30" placeholder="접수자와의 관계를 직접 입력하세요">
   </label>
  </div>

  <div class="cr-section">
   <div class="cr-section-head"><h3>간병인 서비스 신청 내역</h3></div>
   <div class="form-row">
    <div class="cr-field">
     <span class="cr-label">사고유형 <em class="cr-req">*</em></span>
     <div class="cr-radio-group">
      <label class="cr-radio"><input type="radio" name="accidentType" value="질병" checked><span>질병</span></label>
      <label class="cr-radio"><input type="radio" name="accidentType" value="상해"><span>상해</span></label>
     </div>
    </div>
    <div class="cr-field">
     <span class="cr-label">신청유형 <em class="cr-req">*</em></span>
     <div class="cr-radio-group">
      <label class="cr-radio"><input type="radio" name="applyType" value="재택" checked><span>재택</span></label>
      <label class="cr-radio"><input type="radio" name="applyType" value="입원"><span>입원</span></label>
     </div>
    </div>
   </div>

   <div class="cr-field">
    <span class="cr-label">주소 <em class="cr-req">*</em></span>
    <div class="cr-addr-row">
     <input type="text" name="baseAddress" id="crBaseAddress" placeholder="주소 검색을 눌러 기본 주소를 먼저 검색하세요" readonly>
     <button type="button" class="cr-addr-btn" id="crAddrSearchBtn">주소 검색</button>
    </div>
    <input type="text" name="detailAddress" id="crDetailAddress" placeholder="세부 주소를 입력하세요 (동·호수 등)" required>
    <div class="form-row" id="crHospitalWrap" hidden>
     <input type="text" name="hospitalName" id="crHospitalName" placeholder="병원명을 입력하세요 (주소 검색 시 자동 입력)">
     <input type="text" name="hospitalRoom" id="crHospitalRoom" placeholder="호실을 입력하세요">
    </div>
   </div>

   <div class="form-row">
    <label>간병시작 희망일 <em class="cr-req">*</em><input type="date" name="startDate" required></label>
    <label>예상 사용기간(일) <em class="cr-req">*</em><input type="text" name="expectedDays" inputmode="numeric" pattern="[0-9]*" maxlength="5" placeholder="예: 3 (3일: 숫자만)" required></label>
   </div>

   <label>사고(발병) 경위 <em class="cr-req">*</em><input type="text" name="accidentDetail" placeholder="사고(발병) 경위를 입력하세요" required></label>

   <div class="form-row">
    <div class="cr-field">
     <span class="cr-label">거동 가능 여부 <em class="cr-req">*</em></span>
     <div class="cr-radio-group">
      <label class="cr-radio"><input type="radio" name="mobility" value="예" checked><span>예</span></label>
      <label class="cr-radio"><input type="radio" name="mobility" value="아니오"><span>아니오</span></label>
     </div>
    </div>
    <label>사고일자<input type="date" name="accidentDate"></label>
   </div>

   <div class="cr-date-display"><span>신청일자</span><strong>${todayLabel}</strong></div>
  </div>

  <div class="cr-section">
   <div class="cr-section-head"><h3>고객 확인사항</h3></div>
   <textarea name="customerNotes" rows="3" placeholder="고객 확인사항이나 요청사항을 입력하세요"></textarea>
  </div>

  <div class="cr-section cr-consent-box">
   <div class="cr-consent-row">
    <label class="cr-consent-check">
     <input type="checkbox" name="privacyAgree" id="crPrivacyAgree" required>
     <span>개인정보 수집 및 이용 동의 <em class="cr-req">(필수)</em></span>
    </label>
    <button type="button" class="cr-consent-toggle" id="crPrivacyToggleBtn" aria-expanded="false">전문 보기</button>
   </div>
   <div class="cr-consent-detail" id="crPrivacyDetail" hidden>
    <p><strong>개인정보 수집 및 이용 안내</strong></p>
    <p>㈜리본케어(이하 “회사”)는 간병인 배정 및 서비스 제공을 위해 아래와 같이 개인정보를 수집·이용합니다.</p>
    <ul>
     <li><b>수집 목적:</b> 간병 접수 확인, 간병인 배정 및 일정 관리, 서비스 제공 및 상담 안내</li>
     <li><b>수집 항목:</b> 접수자 및 간병대상자 성명, 성별, 연락처, 관계, 주소(병원명·병실), 간병 희망일, 예상 사용기간, 사고(발병) 경위 및 거동 가능 여부</li>
     <li><b>보유 기간:</b> 간병 서비스 제공 종료 후 관계 법령에 따른 보관 기간 또는 동의 철회 시까지</li>
    </ul>
    <p class="cr-consent-note">동의를 거부할 권리가 있으나, 필수 항목 동의 거부 시 간병 등록 및 서비스 배정이 제한될 수 있습니다.</p>
   </div>
  </div>

  <button type="submit" class="button button-dark">간병 등록 신청하기 <span>↗</span></button>
  <div class="form-result" hidden></div>
 </form>`;
};

document.addEventListener('change',e=>{
 if(e.target.id==='crSameAsReceiver'){
  const form=e.target.closest('.cr-form');if(!form)return;
  const rName=form.querySelector('input[name="receiverName"]')?.value||'';
  const rPhone=form.querySelector('input[name="receiverPhone"]')?.value||'';
  const pName=form.querySelector('input[name="patientName"]');
  const pPhone=form.querySelector('input[name="patientPhone"]');
  const relSelect=form.querySelector('#crRelationSelect');
  if(e.target.checked){
   if(pName)pName.value=rName;
   if(pPhone)pPhone.value=rPhone;
   if(relSelect){
    relSelect.value='본인';
    relSelect.dispatchEvent(new Event('change',{bubbles:true}));
   }
  }else{
   if(relSelect&&relSelect.value==='본인'){
    relSelect.value='';
    relSelect.dispatchEvent(new Event('change',{bubbles:true}));
   }
  }
 }
 if(e.target.name==='applyType'&&e.target.closest('.cr-form')){
  const form=e.target.closest('.cr-form');
  const isHospital=e.target.value==='입원';
  const detailInput=form.querySelector('#crDetailAddress');
  const hospWrap=form.querySelector('#crHospitalWrap');
  const hospName=form.querySelector('#crHospitalName');
  const hospRoom=form.querySelector('#crHospitalRoom');
  if(detailInput){
   detailInput.hidden=isHospital;
   detailInput.required=!isHospital;
   if(isHospital)detailInput.value='';
  }
  if(hospWrap)hospWrap.hidden=!isHospital;
  if(hospRoom){
   hospRoom.required=isHospital;
   if(!isHospital)hospRoom.value='';
  }
  if(hospName&&!isHospital)hospName.value='';
 }
 if(e.target.id==='crRelationSelect'){
  const form=e.target.closest('.cr-form');
  const sameChk=form?.querySelector('#crSameAsReceiver');
  if(sameChk&&e.target.value!=='본인')sameChk.checked=false;
  const wrap=document.getElementById('crRelationOtherWrap');
  const input=document.getElementById('crRelationOther');
  const isOther=e.target.value==='기타';
  if(wrap)wrap.hidden=!isOther;
  if(input){input.required=isOther;if(!isOther)input.value='';}
 }
});
function loadCrPostcode(){
 if((window.kakao&&window.kakao.Postcode)||(window.daum&&window.daum.Postcode)){
  return Promise.resolve();
 }
 return new Promise((resolve,reject)=>{
  const existing=document.querySelector('script[data-kakao-postcode]');
  if(existing){
   existing.addEventListener('load',resolve,{once:true});
   existing.addEventListener('error',reject,{once:true});
   return;
  }
  const s=document.createElement('script');
  s.src='https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js';
  s.dataset.kakaoPostcode='1';
  s.onload=resolve;
  s.onerror=()=>reject(new Error('주소 검색 스크립트를 불러오지 못했습니다.'));
  document.head.appendChild(s);
 });
}

async function openCrAddressSearch(form){
 const baseInput=form?.querySelector('#crBaseAddress');
 const detailInput=form?.querySelector('#crDetailAddress');
 const hospitalInput=form?.querySelector('#crHospitalName');
 const roomInput=form?.querySelector('#crHospitalRoom');
 const isHospital=form?.querySelector('input[name="applyType"]:checked')?.value==='입원';
 try{
  await loadCrPostcode();
  const PostcodeCtor=(window.kakao&&window.kakao.Postcode)||(window.daum&&window.daum.Postcode);
  if(!PostcodeCtor)return;
  new PostcodeCtor({
   oncomplete(data){
    const roadAddr=data.roadAddress||data.autoRoadAddress||data.jibunAddress||data.address||'';
    const extraParts=[];
    if(data.bname&&/[동|로|가]$/.test(data.bname)){
     extraParts.push(data.bname);
    }
    if(data.buildingName){
     extraParts.push(data.buildingName);
    }
    const extraStr=extraParts.length?` (${extraParts.join(', ')})`:'';
    if(baseInput)baseInput.value=`${roadAddr}${extraStr}`.trim();
    if(isHospital){
     if(hospitalInput&&data.buildingName&&/(병원|의원|클리닉|요양|메디컬|의료원|보건소|한의원|치과)/.test(data.buildingName)){
      hospitalInput.value=data.buildingName;
     }
     if(hospitalInput&&!hospitalInput.value)hospitalInput.focus();
     else if(roomInput)roomInput.focus();
    }else if(detailInput){
     detailInput.focus();
    }
   }
  }).open();
 }catch(err){
  alert(err?.message||'주소 검색 창을 여는 중 오류가 발생했습니다.');
 }
}

document.addEventListener('click',e=>{
 const dateInput=e.target.closest('.cr-form input[type="date"]');
 if(dateInput&&typeof dateInput.showPicker==='function'){
  try{dateInput.showPicker();}catch(_){}
  return;
 }
 const addrTrigger=e.target.closest('#crAddrSearchBtn, #crBaseAddress');
 if(addrTrigger){
  openCrAddressSearch(addrTrigger.closest('.cr-form'));
  return;
 }
 const toggleBtn=e.target.closest('#crPrivacyToggleBtn');
 if(toggleBtn){
  const detail=document.getElementById('crPrivacyDetail');
  if(detail){
   const open=detail.hidden;
   detail.hidden=!open;
   toggleBtn.setAttribute('aria-expanded',String(open));
   toggleBtn.textContent=open?'닫기':'전문 보기';
  }
  return;
 }
 if(e.target.closest('[data-panel-back]')){const key=panelHistory.pop();if(key)openPanel(key,true)}
});
