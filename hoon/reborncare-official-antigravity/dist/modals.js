/* Rich service panels: visual covers, editorial content and persistent actions. */
const panelHistory=[];
const coverConfig={
 membershipintro:{theme:'rose',kind:'mascot',caption:'A little closer. A lot more care.',tag:'LIFE CARE MEMBERSHIP'},
 membershipproducts:{theme:'rose',kind:'mascot',caption:'Care tailored for your everyday.',tag:'MEMBERSHIP PRODUCTS'},
 membership:{theme:'rose',kind:'mascot',caption:'Your care, your everyday.',tag:'MEMBERSHIP LOUNGE'},
 membershiphelp:{theme:'rose',kind:'mascot',caption:'We are here for you.',tag:'MEMBERSHIP SUPPORT'},
 apply:{theme:'forest',kind:'hands',caption:'Care begins with a touch.',tag:'REQUEST CARE'},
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
document.addEventListener('click',e=>{if(e.target.closest('[data-panel-back]')){const key=panelHistory.pop();if(key)openPanel(key,true)}});
