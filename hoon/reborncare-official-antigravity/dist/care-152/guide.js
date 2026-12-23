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
return {blank,extract,fmt,today,iso};})();
