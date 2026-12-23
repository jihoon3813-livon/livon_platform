/* This module runs locally. Never send the conversation to a lead endpoint. */
globalThis.LivonIntent=(()=>{
 const mobile=s=>String(s).normalize('NFKC').match(/(?:^|[^\d])((?:010|\+82[\s.-]?10)[ .-]?\d{4}[ .-]?\d{4})(?!\d)/)?.[1]?.replace(/^\+82/,'0').replace(/\D/g,'')||'';
 function decide({question,conditions={},risk='',previous='',intent='',preset=false}){
   const t=question.normalize('NFKC').replace(/(?:010|\+82[\s.-]?10)[ .-]?\d{4}[ .-]?\d{4}/g,'').replace(/\s+/g,'');
   if(/전화(는|가|상담은|는좀)?(말|안|하지|싫|괜찮|필요없|원치|사절)|전화상담(은|을)?(안|괜찮|싫|거절|필요없)|연락(은|처는|처를)?(말|주지|하지|싫|원치|필요없)|상담(은|을|신청은)?(안|필요없|원치|거절)|신청하지|나중에|정보만|아직(은)?(괜찮|알아)|필요없|전화상담은나중|채팅(으로)?만|문의만/.test(t))return 'decline';
   if(/구직|일자리|지원서|이력서|간병인(으로|으로서)일|일하고싶|채용|취업|교육신청|회원권|보험|특약|간병인지원일당|삼성화재|현대해상|격리|응급|쓰러졌|의식이없|119|숨을못|숨이안|약물|진단|청구|취소|환불|교체|민원|배정조회|이미신청/.test(t))return '';
   if(risk==='personal'&&mobile(question))return 'number';
   if(risk)return '';
   if(/전화(로)?상담(을)?(받|신청|하고|가능|원)|직접통화|상담원연락|전화(로)?(좀)?(상담받|상담하|부탁|해|주|할|주세요|받고|신청|연결)|전화상담(신청|원|희망)|연락(을)?(부탁|주|해|받고)|상담(사|원)(이랑|과|와)?(통화|연결|전화)|상담신청(해|할|하|원)|통화하고|콜백/.test(t))return 'request';
   if(/간병(인|사)?(이|을|를|은|한분)?(꼭|급히|바로|정말|좀|지금)?(필요|구해|구하|찾아|찾고|찾는|보내|부탁|원해|예약|신청|불러|알아보|알아봐|구할|연결)|간병인(분)?(을|이)?(언제|바로|지금)?(가능|올수|오실)|매칭(해|요청|원)|배정(해|부탁|가능)|신청할게|급하게구/.test(t))return 'needs';
   if(intent==='contact'&&/신청|가능한분|부탁|연락|연결|통화|보내|사람|모시고|구하고|원합니다/.test(t))return 'request';
   if(intent==='match'&&/모시고|가능한분|부탁|구하고|와주|찾습니다|급해|해주실|구할/.test(t))return 'needs';
   const has=k=>!!conditions[k]&&conditions[k]!=='미정';
   const count=['place','area','start','days','shift'].filter(has).length;
   const specific=/간병|급히|찾아|원해|구해|신청|비용|견적|가능|얼마|필요/.test(t)||!!previous||preset||['match','cost'].includes(intent);
   if(count>=2&&specific&&(has('area')||has('start')||has('days')))return 'details';
   return '';
 }
 const attribution=search=>{
   const p=new URLSearchParams(search);
   const valid=p.get('utm_source')==='instagram'&&p.get('utm_medium')==='paid_social'&&p.get('utm_campaign')==='livon_care_chat';
   const tag=p.get('utm_content');
   return valid&&/^(weekend|diary)_(feed|story)$/.test(tag)?tag:'direct';
 };
 return {decide,mobile,attribution};
})();
