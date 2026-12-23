// Shared by the browser and the API. A backstop, not complete anonymization.
globalThis.careFilter = (input) => {
  const s = String(input).normalize('NFKC').replace(/[\s\u200B-\u200D\uFEFF]/g,'');
  if (/의식(이)?(없|안|흐려|잃)|의식을잃|숨(을|이)?(안|못|쉬지못|쉴수없|멎)|호흡(이)?(없|곤란|안|멈)|의식불명|쓰러졌|응급상황|심정지|가슴통증|119/.test(s)) return "urgent";
  if (/\d{6}[-.]?\d{7}|(?:\+?82|0\d{1,2})[-().]?\d{3,4}[-.]\d{4}|01[016789]\d{7,8}|@\S+|\d+(?:동\d+호|호실|병동|호병실|번지)|[가-힣]+(?:로|길)\d+|주민등록|환자명|진단명|생년월일|(?:이름|성함|주소)(?:은|는|이|가|:)|(?:연락처|전화번호)(?:은|는|이|가|:)?[+0-9]|[가-힣]{2,4}(?:환자입니다|보호자입니다|라고합니다|입니다제번호)|https?:\/\//i.test(s) || s.replace(/\D/g,'').length>=10) return "personal";
  if (/격리|감염병|전염병/.test(s)) return 'isolation';
  if (/진단|치매|암환자|말기암|위암|폐암|유방암|대장암|뇌졸중|뇌경색|뇌출혈|골절|혈압|혈당|암수술|당뇨|뇌전증|파킨슨|정신질환|투석|욕창|기관절개|수술했|수술받|복약|복용|처방|약물|주사|투약|통증|의무기록|항암|석션|흡인|치료법|병력|병실|병명이/.test(s)) return "health";
  return "";
};
