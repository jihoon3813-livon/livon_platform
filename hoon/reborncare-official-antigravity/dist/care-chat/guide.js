"use strict";
// Local retrieval and scheduling. No network, cookies or visitor storage.
const guide=(()=>{
const blank=()=>({area:'',place:'',start:'',days:'',shift:''});
const dayMs=86400000;
const today=()=>Math.floor((Date.now()+9*3600000)/dayMs)*dayMs;
const iso=t=>new Date(t).toISOString().slice(0,10);
const fmt=s=>!s||s==='미정'?'날짜 미정':(Number(s.slice(5,7))+'월 '+Number(s.slice(8))+'일('+('일월화수목금토'[new Date(s+'T00:00:00Z').getUTCDay()])+')');
const number = x=>({하루:1,이틀:2,사흘:3,나흘:4,닷새:5,일주일:7,한주일:7,한달:30,보름:15,한시간:1,두시간:2,세시간:3,네시간:4,다섯시간:5,여섯시간:6,일곱시간:7,여덟시간:8,아홉시간:9,열시간:10}[x]);
const locate=t=>{
 const n=today(),cur=new Date(n), y=cur.getUTCFullYear(), m=cur.getUTCMonth(), w=cur.getUTCDay();
 let r=t.match(/(?:(20\d\d)[년.\/-])?(\d{1,2})[월.\/-](\d{1,2})일?/);
 if(r){let yy=+r[1]||y,mm=+r[2]-1,d=+r[3],a=Date.UTC(yy,mm,d);if(!r[1]&&a<n)a=Date.UTC(yy+1,mm,d);let f=new Date(a);return f.getUTCDate()===d&&f.getUTCMonth()===mm&&a>=n?iso(a):'invalid'}
 if(/날짜미정|날짜는미정|시작일미정|아직안정/.test(t))return '미정';
 r=t.match(/(다음달|이번달)?(\d{1,2})일부터/);
 if(r){let a=Date.UTC(y,m+(r[1]==='다음달'?1:0),+r[2]);if(a<n)a=Date.UTC(y,m+1,+r[2]);return new Date(a).getUTCDate()===+r[2]?iso(a):'invalid'}
 if(/오늘부터/.test(t))return iso(n);
 if(/내일부터/.test(t))return iso(n+dayMs);
 if(/모레/.test(t))return iso(n+(t.includes('글피')?3:2)*dayMs);
 if(/내일|낼부터/.test(t))return iso(n+dayMs);
 if(/오늘|당장|지금부터/.test(t))return iso(n);
 r=t.match(/(다다음주|다음주|이번주|금주|차주)?([월화수목금토일])요일/);
 if(!r)r=t.match(/(다음주|이번주|다다음주)([월화수목금토일])(?:부터|에|$)/);
 if(r){const target='월화수목금토일'.indexOf(r[2]);let delta=target-(w+6)%7;if(r[1]==='다음주'||r[1]==='차주')delta+=7;else if(r[1]==='다다음주')delta+=14;else if(delta<0)delta+=7;return iso(n+delta*dayMs)}
 return ''
};
const cityMap={
 서울:'종로구 중구 용산구 성동구 광진구 동대문구 중랑구 성북구 강북구 도봉구 노원구 은평구 서대문구 마포구 양천구 강서구 구로구 금천구 영등포구 동작구 관악구 서초구 강남구 송파구 강동구',
 경기:'수원 화성 성남 의정부 안양 부천 광명 평택 동두천 안산 고양 과천 구리 남양주 오산 시흥 군포 의왕 하남 파주 이천 용인 안성 김포 포천 여주 양주 광주 연천군 가평군 양평군',
 부산:'해운대구 수영구 금정구 동래구 부산진구 영도구 사하구 연제구 사상구 기장군',
 인천:'계양구 부평구 미추홀구 연수구 남동구 강화군 옹진군',
 대구:'수성구 달서구 달성군 군위군',대전:'유성구 대덕구',울산:'울주군',광주:'광산구',
 강원:'춘천 원주 강릉 동해 태백 속초 삼척 홍천군 횡성군 영월군 평창군 정선군 철원군 화천군 양구군 인제군 고성군 양양군',
 충남:'천안 공주 보령 아산 서산 논산 계룡 당진 금산군 부여군 서천군 청양군 홍성군 예산군 태안군',
 충북:'청주 충주 제천 보은군 옥천군 영동군 증평군 진천군 괴산군 음성군 단양군',
 경북:'포항 경주 김천 안동 구미 영주 영천 상주 문경 경산 의성군 청송군 영양군 영덕군 청도군 고령군 성주군 칠곡군 예천군 봉화군 울진군 울릉군',
 경남:'창원 진주 통영 사천 김해 밀양 거제 양산 의령군 함안군 창녕군 남해군 하동군 산청군 함양군 거창군 합천군',
 전북:'전주 군산 익산 정읍 남원 김제 완주군 진안군 무주군 장수군 임실군 순창군 고창군 부안군',
 전남:'목포 여수 순천 나주 광양 담양군 곡성군 구례군 고흥군 보성군 화순군 장흥군 강진군 해남군 영암군 무안군 함평군 영광군 장성군 완도군 진도군 신안군',
 제주:'서귀포',세종:''
};
function region(s){
 let t=s.replace(/서울아산병원|보험사|현대해상|간병인|[가-힣]+의료원/g,' ');
 const places=t.match(/서울|인천|대구|광주|부산|대전|울산|제주|세종|경기|강원|경상남도|경상북도|전라남도|전라북도|충청남도|충청북도|경남|경북|충남|충북|전남|전북/g);
 let prov=places?.at(-1)||'';
 if(prov.length===4) prov=prov[0]+prov[2];
 if(/경기(도)?광주/.test(t.replace(/\s/g,'')))return '경기 광주시';
 if(/서울아산병원/.test(s))return '서울 송파구';
 if(/(?:서울|인천|제주|경기|부산|울산|광주|대전|대구|세종)(?:대|대학교)병원/.test(s)&&!prov)return '';
 let best='',pos=-1;
 for(let [p,list] of Object.entries(cityMap)){
   for(let item of list.split(' ').filter(Boolean)){
     let short=item.endsWith('구')&&item.length>2?item.slice(0,-1):item;
     if(['중구','광주','수영','동대문','서대문','아산','영주','진주','상주','계룡','군산','공주','양산','광명','구리','동해','강서','청주','평택','성남','남원','김천','의왕','수원'].includes(short)&&!t.includes(item+'시')&&!t.includes(short+'구')&&!new RegExp('(?:^|\\s|에서|말고|는|부터|도)'+short+'(?:\\s|에서|로|$|에|쪽|병원)').test(t))continue;
     if(item==='광주')continue;
     let i=t.lastIndexOf(short);if(i<0||i<pos||(/주말|이번주|다음주/.test(t)&&short==='경주'&&!t.includes('경주시')))continue;
     if((short==='강서'||item==='중구')&&prov&&prov!==p)continue;
     pos=i;best=p+' '+item+(/[구군]$/.test(item)?'':'시');
   }
 }
 if(/일산/.test(t))return '경기 고양시 일산'; if(/분당/.test(t))return '경기 성남시 분당구';
 if(prov&&t.match(/(?:동구|중구|서구|남구|북구|강서구)(?![가-힣]*구)/)&&!best)return prov+' '+t.match(/강서구|동구|중구|서구|남구|북구/)[0];
 return best||prov
}
function extract(s,old=blank(),pending=''){
 const t=s.replace(/\s+/g,'').replace(/(토|일)욜/g,'$1요일');
 let a=blank();
 a.area=region(s);const start=locate(t);if(start!=='invalid')a.start=start;
 let time=t.replace(/(?:20\d\d[.년\/-])?\d{1,2}[.월\/-]\d{1,2}일?|\d{1,2}일부터/g,' ');
 let d=time.match(/(\d+)일(?!요일|자|당|부터|정표)|하루(?!에|얼마|요금|비용|일당|가격|간병비|당|\d)|이틀|사흘|나흘|닷새|일주일|보름|한달|(\d+)주(?:간|일|정도|동안|$)/);
 if(d){const count=d[1]?Number(d[1]):d[2]?Number(d[2])*7:number(d[0]);if(count>0&&count<=365)a.days=count+'일'}
 if(/퇴원후|재택|집에|자택|가정|집으로|집이|^집$|집간병/.test(t))a.place='재택';else if(/입원|병실|병동|병원/.test(t))a.place='병원';
 const h=t.match(/(\d{1,2}|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)시간(?!이내|안에|접수|신청|내배정)/);
 if(h){let n=+h[1]||number(h[0]);if(n>0&&n<=24)a.shift=n+'시간'}
 if(/오늘부터내일까지/.test(t))a.days="2일";
 if(!a.shift){if(/야간|밤에|밤만|저녁만|밤시간/.test(t))a.shift='야간';else if(/낮에|낮만|낮시간|(?<![0-9])주간/.test(t))a.shift='주간';else if(/종일|온종일/.test(t))a.shift='24시간'}
 if(pending&&/미정|모르겠|안정했|상담후|나중에|몰라요/.test(t))a[pending]='미정';
 if(pending==='days'&&/^\d{1,3}$/.test(t)&&+t>0&&+t<=365)a.days=+t+'일';
 const found=Object.fromEntries(Object.entries(a).filter(([,v])=>v));return {data:{...old,...found},found,invalid:start==='invalid'}
}
const knowledge=[
 ['livon',/리본케어(는|가|만의|만|의)?(뭐|무엇|어떻게|어떤|왜|좋은|장점|특징|특별|다른|강점)|차별|특장점|타사와|다른업체/,'리본케어의 차별화 서비스와 강점 간병을 맡기는 이유','리본케어는 현대해상 간병인지원입원일당 특약 연계 서비스를 전담 운영하고 삼성화재 간병인지원 서비스의 배정을 맡고 있어요. 전국 병원과 집에서 거동이 어려운 분까지 상담해요. 간병일지가 제공되는 서비스라면 식사·활동·휴식 기록을 AI가 정리하고 담당자가 확인한 뒤 보호자가 휴대폰으로 볼 수 있어요.'],
 ['urgent',/당일|당장|오늘부터|지금바로|급해|급히|바로구/,'지금 급하게 바로 와주시나요 당일에 가능한가요 언제 오나요','당일 시작을 원하시면 지역과 희망 시간을 먼저 알려주세요. 담당자가 가능한 인력을 확인해야 해요. 급한 일정은 운영시간에 1600-7835로 전화하실 수도 있어요.'],
 ['week',/주말|공휴일|토요일|일요일|연휴|명절|휴일|24시간이내|며칠전|언제까지신청/,'휴일에도 구할 수 있어요 언제부터 매칭 가능 주말에 토요일 일요일 배정 신청 가능한가요 24시간 내로','주말과 공휴일에도 온라인으로 신청할 수 있어요. 실제 시작 가능 여부는 담당자가 해당 지역 인력과 일정을 확인한 뒤 안내해 드려요.'],
 ['cost',/요금|비용|가격|얼마|비싸|금액|견적|간병비|일당(?!특약)|시급|단가|할증|추가금|싸게|돈은/,'비용이 궁금한데요 얼마가 드나요 돈은 얼마나 나와요 금액 가격 요금 일당 견적을 알려 주세요','비용은 지역과 이용 시간, 필요한 도움에 따라 달라져요. 상담 때 하루 기준 금액과 전체 예상 비용, 별도 비용이 생기는 조건까지 함께 확인하실 수 있어요.'],
 ['home',/퇴원|재택|집에서|자택|가정간병|집으로/,'집에 와서 돌봐 주시나요 퇴원 후 집에 와 줄 수 있나요 재택 간병도 가능할까요','네, 퇴원 후 집에서 돌보실 때도 상담할 수 있어요. 식사나 이동처럼 필요한 도움을 상담 시 말씀해 주세요.'],
 ['difficult',/중증|거동|와상|기저귀|욕창|체위|부축|휠체어|대소변|걷지|못걷|일어나지|치매|섬망|누워|마비|배변|화장실/,'환자가 혼자서 움직일 수 없어요 걷기 어려운 분 무거운 환자 움직이지 못해요 누워 계세요 중증 거동','거동이 어렵거나 많은 도움이 필요한 경우에도 상담할 수 있어요. 자세 바꾸기나 휠체어 이동 등 필요한 도움과 현장 여건에 맞춰 담당자가 인력과 지원 범위를 확인해요.'],
 ['diff',/요양보호|방문요양|장기요양|요양등급|등급이/,'간병인 요양보호사 차이 장기 요양 등급 방문 요양 보험 차이가 뭔가요','간병인은 병원이나 집에서 약속한 시간 동안 돌봄을 맡아요. 요양보호사는 교육과 시험을 거친 국가자격으로, 자격을 갖춘 분이 개인 간병인으로 일할 수도 있어요. 장기요양보험으로 방문요양을 이용하려면 장기요양 인정과 급여 범위를 확인해야 해요.'],
 ['people',/한국인|외국|한국말|한국어|국적|내국|소통|한국분|조선족|중국|언어|말이통|말은통|교포/,'우리말 잘 하시나요 소통 잘 되는 간병사 분 한국어 대화 가능한 분 국적 한국분 원해요','희망 조건은 상담 때 말씀하실 수 있어요. 환자와 한국어로 편하게 대화하고 보호자에게 하루 일과를 설명할 수 있는지 확인을 요청해 보세요. 희망 조건에 맞는 분의 배정은 지역과 일정에 따라 달라집니다.'],
 ['diary',/일지|보고서|기록|모바일|리포트|안부|가족과공유/,'가족에게 소식 어떻게 알려 주시나요 핸드폰으로 확인할 수 있나요 AI 간병일지','간병인이 식사·활동·휴식 등을 기록하면 AI가 정리하고 담당자가 확인해요. 대상 서비스와 열람 권한이 확인된 환자와 보호자가 휴대폰으로 볼 수 있어요.'],
 ['insurance',/보험|삼성화재|현대해상|실비|실손|특약|청구|보장|제휴/,'보험 혜택 현대해상 삼성화재 지원금 청구 받을 수 있나요','리본케어는 현대해상 간병인지원입원일당 특약 연계 서비스를 전담 운영하며, 삼성화재 간병인지원 서비스에서 배정을 맡고 있어요. 보험 지원은 일반 유료 상담과 신청 절차가 달라요.'],
 ['call',/고객센터|전화번호|전화상담|통화|전화해|연락처|상담원|사람과|운영시간|몇시|상담시간|상담사/,'사람이랑 통화하고 싶어요 고객 센터 연결 영업시간 전화 주실래요','일반 고객케어센터는 1600-7835예요. 평일 오전 9시부터 오후 6시까지 운영하고, 낮 12시부터 1시까지는 점심시간이에요. 주말과 공휴일에는 온라인 신청을 이용해 주세요.'],
 ['cancel',/교체|바꾸고|변경|취소|환불|불만|민원|위약|해지|연장/,'취소하고 싶어요 다른 간병인으로 바꿀 수 있나요 일정 연장','신청 변경·교체·취소는 이용 중인 계약과 진행 단계에 따라 달라요. 이미 신청하셨다면 새로 신청하지 마시고 담당자나 고객케어센터에 문의해 주세요.'],
 ['medical',/주사|처방|치료|흡인|석션|수액|의료행위|진단|간호사|약먹|투약|드레싱|응급처치/,'의료행위 간호사 처치 진료 수술 방법 약 복용','처치와 약물 관련 판단은 담당 의료진에게 문의해 주세요. 일반 간병에서는 식사, 일상생활과 이동을 돕는 범위를 상담할 수 있어요.'],
 ['verified',/교육|검증|신원|경력|자격증|믿을|전문성|안심|성별|여성|남성|남자|여자/,'전문 간병인인지 믿어도 되나요 교육 받은 검증된 분 경험 많은 사람 추천','배정 전에 관련 교육 이력과 돌봄 경험, 보호자와 소통하는 방식을 확인해 달라고 요청하실 수 있어요. 특정 분의 배정은 담당자가 가능 여부를 확인해요.'],
 ['length',/최소|단기|시간제|몇시간|반나절|하루만|24시간간병|장기결제|야간만/,'하루만 이용할 수 있나요 짧게 몇 시간만 밤에만 가능해요','짧은 기간이나 특정 시간대도 희망 조건으로 남길 수 있어요. 가능한 최소 이용 시간과 비용은 지역과 일정에 따라 담당자가 확인합니다.'],
 ['scope',/전국|지역|지방|범위|어디까지|어떤일|하는일|업무|뭘해|어떤도움|식사|목욕|병원간병|돌봄내용/,'어떤 도움을 받을 수 있나요 지방에도 와주시나요 어디까지 가능한가요 어떤 서비스인가요','전국에서 병원·재택 간병을 상담하실 수 있어요. 식사와 이동, 위생 관리 등 일상생활에 필요한 도움을 알려 주시면 지역과 일정에 따라 가능한 범위를 확인해 드려요.'],
 ['apply',/신청|접수|구해|구하|필요|구할|예약|진행|매칭|배정|절차|시작|도와주|부탁|상담받/,'간병인 찾고 있어요 어디서 어떻게 신청하면 되나요 신청 방법 도움 필요해요','장소와 일정을 정리하면 전화 상담 신청 화면에서 바로 확인할 수 있어요. 실제 진행 시에는 담당자와 비용과 조건을 확인한 뒤 배정이 이뤄져요.']
];
// TF-IDF on Korean character bigrams for paraphrases without exact rule matches.
const grams=s=>{let chars=s.toLowerCase().replace(/\s+/g,'');return new Set(Array.from(chars.slice(1),(_,i)=>chars.slice(i,i+2)))};
const docs=knowledge.map(x=>grams(x[2]));
function retrieve(s){const v=grams(s), w=g=>Math.log((docs.length+1)/(1+docs.filter(x=>x.has(g)).length))**2;
 let best=0,id='';
 const size=x=>[...x].reduce((a,g)=>a+w(g),0);
 const norm=size(v);
 for(let [i,d] of docs.entries()){const common=new Set([...d].filter(a=>v.has(a)));let val=size(common)/Math.sqrt(norm*size(d));if(common.size>1&&val>best){best=val;id=knowledge[i][0]}}
 return best>.205?id:''
}
const labels={place:'어디에서 간병이 필요하세요?',area:'어느 지역에서 필요하세요? 시·군·구까지만 알려주세요.',start:'언제부터 간병이 필요하세요?',days:'며칠 동안 필요하세요?',shift:'하루에 어느 시간대가 필요하세요?'};
const choices={place:['병원','재택','아직 미정'],area:['지역 선택','아직 미정'],start:['오늘','내일','날짜 선택','아직 미정'],days:['하루','3일','일주일','아직 미정'],shift:['24시간','주간','야간','아직 미정']};
const summary=d=>[d.area,d.place,d.start&&d.start!=='미정'?fmt(d.start):'',d.days,d.shift].filter(x=>x&&x!=='미정').join(' · ');
function answer(s,old=blank(),pending='',prev=''){
 const t=s.replace(/\s+/g,'');let result={data:old,pending,topic:prev,buttons:[],text:''};
 const finish=(text,buttons=[])=>({...result,text,buttons});
 if(/의식(이)?없|숨(을|이)?(안|못|쉬지못)|호흡곤란|의식불명|쓰러졌|응급상황|심정지|가슴통증|119/.test(t))return finish('응급상황이라면 즉시 119에 연락하세요. 입원 중이면 병동 의료진에게 바로 알려주세요. 이 화면에서는 긴급 출동을 요청할 수 없습니다.');
 if(/격리|전염병|감염병/.test(t)&&!/격리(가)?(해제|끝|아니|아님|필요없)/.test(t))return finish('감염병 등으로 격리가 필요한 기간에는 간병인을 보내드릴 수 없어요. 격리가 해제된 이후의 희망 일정을 상담해 주세요.',['고객센터 안내']);
 if(/^(안녕|하이|반가|뭐해|누구|처음|도움말|ㅎㅇ|테스트)/.test(t)&&t.length<14)return finish('안녕하세요. 리본케어 간병 상담을 도와드릴게요. 비용부터 물어보셔도 좋고, 희망 지역과 일정을 한 번에 적어주셔도 돼요.',['간병 비용','주말 배정','간병 조건 설정']);
 if(/고마워|감사합니다|감사해|고맙/.test(t))return finish('도움이 되셨다니 다행이에요. 다른 궁금한 점이 생기면 편하게 물어보세요.',['간병일지 예시','상담 신청']);
 const {data,found,invalid}=extract(s,old,pending);
 if(invalid)return finish('입력하신 날짜를 다시 확인해 주세요. 달력에서 오늘 이후 날짜를 고를 수 있어요.',['날짜 선택']);
 let ids=knowledge.filter(x=>x[1].test(t)).map(x=>x[0]);
 if(/(신청|접수)할게|신청해줘|상담신청|신청하고싶/.test(t))return {...result,data,text:'연락처는 별도 신청서에서 안전하게 남기실 수 있어요. 원하시는 통화 시간도 고를 수 있어요.',buttons:['상담 신청','고객센터 안내']};
 const got=Object.keys(found).length>0;
 if(!ids.length&&!got&&/얼만|비싸|요율|금액|금전|기본료|몇만원|비싸요/.test(t))ids=['cost'];
 if(!ids.length&&!got){const suggestion=retrieve(s);if(suggestion)ids=[suggestion]}
 if(!got&&!ids.length&&/^(네|그래|좋아|응|알겠|맞아|가능|그럼|그래요)/.test(t)&&prev)ids=[prev];
 if(!ids.length&&!got)return finish('그 부분은 이 상담 안내에서 확인하기 어려워요. 간병 비용, 지역, 희망 일정이나 일지에 대해 물어보시거나 고객센터를 이용해 주세요.',['간병 비용','간병 조건 설정','고객센터 안내']);
 result.data=data;
 let topic=ids[0]||prev||'apply';
 if(ids.includes('difficult'))topic='difficult';
 if(ids.includes('insurance'))topic='insurance';
 if(ids.includes('medical'))topic='medical';
 if(ids.includes('cost')&&!['insurance','medical'].includes(topic))topic='cost';
 result.topic=topic;
 const text=k=>knowledge.find(x=>x[0]===k)[3];
 const direct={livon:['간병일지 예시','보험사 안내','상담 신청'],insurance:['보험사 안내','고객센터 안내'],diary:['간병일지 예시','상담 신청'],diff:['병원 간병','재택 간병'],call:['고객센터 안내','상담 신청'],cancel:['고객센터 안내'],medical:['서비스 범위'],people:['간병 조건 설정','상담 신청'],verified:['간병 조건 설정','상담 신청']};
 if(direct[topic]&&ids.length)return finish(text(topic),direct[topic]);
 let parts=[];
 if(got&&summary(data))parts.push((pending?'말씀하신 조건을 반영했어요.':'이렇게 이해했어요.')+'\n'+summary(data));
 if(ids.includes('week')&&topic==='cost')parts.push('주말에도 온라인으로 신청할 수 있지만, 실제 시작 일정은 담당자의 확인이 필요해요.');
 if(ids.includes('difficult')&&topic==='cost')parts.push('거동이 불편한 경우에도 필요한 도움에 맞춰 상담할 수 있어요.');
 if(topic==='cost'&&data.days&&data.days!=='미정'&&(!pending||ids.includes('cost')))parts.push(data.days+' 동안의 총비용은 이용 시간과 지역, 돌봄 범위에 따라 달라요. 상담 시 하루 금액과 추가 비용을 포함한 예상 총액을 함께 문의할 수 있어요.');
 else if(ids.length&&(!got||!pending||ids.includes('week')||ids.includes('cost')||ids.includes('difficult'))&&!(topic==='apply'&&got))parts.push(text(topic));
 if(topic==='apply'&&got&&!pending&&Object.values(data).some(x=>!x))parts.push('지역과 일정에 따른 배정 가능 여부는 담당자가 상담 후 안내해 드려요.');
 const order=topic==='cost'?['place','shift','days','area','start']:['place','area','start','days','shift'];
 let next=order.find(k=>!data[k]);result.pending=next||'';
 if(next){parts.push(labels[next]);return finish(parts.join('\n\n'),choices[next])}
 parts.push('이제 희망 조건을 확인하고 상담을 신청할 수 있어요. 실제 배정과 비용은 담당자 상담 후 결정됩니다.');
 return finish(parts.join('\n\n'),['이 조건으로 상담 신청','간병 조건 설정'])
}
return {blank,extract,fmt,iso,today,summary,answer,knowledge}
})();
