export const DEFAULT_HERO_SETTINGS = {
  bgType: "image", // "image" | "video" | "color"
  bgImageUrl: "assets/hero.webp",
  bgStorageId: null as string | null,
  bgVideoUrl: "",
  bgColor: "#3f4739",
  bgPositionX: 68,
  bgPositionY: 52,
  overlayOpacity: 55, // 0 ~ 90 (%)
  enableMotion: true,
  eyebrow: "LIFE, CONNECTED BY CARE",
  titleHtml: "돌봄을 잇다.<br>안심을 더하다.",
  descriptionHtml:
    "돌봄이 필요한 순간부터, 가족이 안심하는 일상까지.<br>당신의 가장 가까운 곳에 LivOn Care가 있습니다.",
  primaryBtnText: "간병 신청하기",
  primaryBtnTarget: "apply",
  secondaryBtnText: "멤버십 혜택 이용하기",
  secondaryBtnTarget: "membership",
};

export const DEFAULT_TOP_BANNER = {
  isActive: false,
  badgeText: "NEW BENEFIT",
  message: "LivOn Care 프리미엄 멤버십 & AI 간병일지 실시간 케어 리포트 서비스를 만나보세요.",
  linkText: "자세히 보기",
  linkTarget: "open:membershipproducts",
  bgColor: "#253930",
  textColor: "#f7f6f2",
  accentColor: "#e6b3be",
  dismissible: true,
  startDate: "",
  endDate: "",
};

export const DEFAULT_FOOTER_SETTINGS = {
  brandLogoUrl: "https://res.cloudinary.com/lyjyvy54/image/upload/v1792052606/LivOn_1_rptk5n.png",
  slogan: "돌봄을 잇다, 안심을 더하다.",
  brandDescription:
    "사람의 따뜻한 돌봄에 스마트한 디지털 연결을 더해 환자와 보호자 모두 안심할 수 있는 케어 기준을 만들어갑니다.",
  csTitle: "LivOn Care 고객케어센터",
  csPhone: "1600-7835",
  csHours: "평일 09:00 – 18:00 (점심시간 12:00 – 13:00)",
  csHolidayNote: "주말·공휴일 휴무 · 온라인 간병 신청은 24시간 상시 접수",
  csCtaText: "온라인 상담 신청",
  csCtaTarget: "open:apply",
  companyName: "주식회사 리본케어",
  ceoName: "이승엽",
  bizRegNo: "105-86-21696",
  telecomSalesNo: "",
  privacyOfficer: "이승엽 (lsy@livon.care)",
  address: "서울특별시 금천구 가산디지털2로 34, 3층 325~328호(가산동, 지밸리 더리브스마트타워)",
  tel: "1600-7835",
  fax: "02-6203-6502",
  email: "lsy@livon.care",
  copyright: "© LivOn Care. All rights reserved.",
  showAdminLink: true,
  adminLinkLabel: "관리자 콘솔",
  columns: [
    {
      title: "서비스 안내",
      links: [
        { label: "맞춤 간병 서비스", target: "open:service" },
        { label: "AI 간병일지 리포트", target: "#ai-diary" },
        { label: "돌봄 품질 약속", target: "#quality" },
        { label: "이용 절차 · 비용 안내", target: "open:process" },
      ],
    },
    {
      title: "멤버십 · 케어",
      links: [
        { label: "멤버십 상품 라인업", target: "open:membershipproducts" },
        { label: "내 멤버십 혜택 조회", target: "open:membership" },
        { label: "나의 케어 조회", target: "open:mycare" },
        { label: "가입내역 확인 도움", target: "open:membershiphelp" },
      ],
    },
    {
      title: "파트너 · 회사소개",
      links: [
        { label: "기업 · 기관 제휴문의", target: "open:partner" },
        { label: "전문 간병인 지원", target: "open:caregiver" },
        { label: "돌봄 저널 · 보도자료", target: "open:journal" },
        { label: "LivOn Care 회사소개", target: "open:about" },
      ],
    },
  ],
  socialLinks: [
    { type: "kakao", label: "카카오톡 상담", url: "", isActive: false },
    { type: "blog", label: "공식 블로그", url: "", isActive: false },
    { type: "instagram", label: "인스타그램", url: "", isActive: false },
    { type: "youtube", label: "유튜브", url: "", isActive: false },
  ],
  privacyHtml:
    "<h3>1. 개인정보의 수집 및 이용 목적</h3><p>LivOn Care는 간병 상담 신청, 제휴 멤버십 가입내역 조회 및 혜택 안내, 간병인 지원 접수, 기업·기관 제휴 문의 응대를 위해 최소한의 개인정보를 처리합니다.</p><h3>2. 수집하는 개인정보 항목</h3><p>• 필수항목: 성명(또는 담당자명), 연락처(휴대전화번호), 서비스 지역/희망일 또는 문의내용<br>• 자동수집항목: 접속 IP 정보, 접속 일시, 유입 경로(Referrer), 브라우저 및 기기 정보</p><h3>3. 보유 및 이용 기간</h3><p>수집된 개인정보는 상담 및 서비스 제공 목적 달성 후 관련 법령에 따라 일정 기간 보관 후 지체 없이 파기합니다. (소비자 불만 또는 분쟁처리에 관한 기록: 3년)</p><h3>4. 개인정보 보호책임자 안내</h3><p>성명: 이승엽 / 문의처: 1600-7835 / 이메일: lsy@livon.care</p>",
  termsHtml:
    "<h3>제1조 (목적)</h3><p>본 약관은 LivOn Care(이하 '회사')가 운영하는 공식 웹사이트 및 온라인 상담·멤버십 안내 서비스의 이용 조건 및 절차를 규정함을 목적으로 합니다.</p><h3>제2조 (서비스의 내용)</h3><p>회사는 간병 서비스 연결 상담, 제휴 멤버십 혜택 조회 및 이용 안내, AI 간병일지 열람 안내, 간병인 지원 및 기업 제휴 접수 서비스를 제공합니다.</p><h3>제3조 (이용자의 의무 및 유의사항)</h3><p>온라인 간병 신청은 전문 상담사의 일정·조건 확인 절차를 거쳐 최종 배정이 확정되며, 제휴 멤버십 혜택은 가입하신 상품의 약정 조건(대상자, 기간, 잔여 횟수)에 따라 제공됩니다.</p>",
};

export const DEFAULT_SECTION_VISIBILITY = {
  quickPaths: true,
  services: true,
  aiDiary: true,
  membership: true,
  membershipProducts: true,
  quality: true,
  partners: true,
  stories: true,
  faq: true,
  closing: true,
};

export function getKstDateParts(ts = Date.now()) {
  const kst = new Date(ts + 9 * 60 * 60 * 1000);
  const y = kst.getUTCFullYear();
  const m = String(kst.getUTCMonth() + 1).padStart(2, "0");
  const d = String(kst.getUTCDate()).padStart(2, "0");
  const h = kst.getUTCHours();
  return {
    dateKey: `${y}-${m}-${d}`,
    hourKey: h,
  };
}

export function classifyChannel(referrer: string, utmSource?: string, utmMedium?: string): {
  channel: string;
  referrerDomain: string;
} {
  const src = (utmSource || "").toLowerCase().trim();
  const med = (utmMedium || "").toLowerCase().trim();
  let domain = "";

  if (referrer) {
    try {
      domain = new URL(referrer).hostname.replace(/^www\./i, "").toLowerCase();
    } catch {
      domain = referrer.slice(0, 80).toLowerCase();
    }
  }

  const combined = `${src} ${domain}`;
  if (combined.includes("naver") || combined.includes("네이버") || combined.includes("search.naver") || combined.includes("blog.naver") || combined.includes("m.naver")) {
    return { channel: "naver", referrerDomain: domain || "naver.com" };
  }
  if (combined.includes("google") || combined.includes("구글") || combined.includes("gclid")) {
    return { channel: "google", referrerDomain: domain || "google.com" };
  }
  if (combined.includes("kakao") || combined.includes("카카오") || (combined.includes("daum.net") && src.includes("kakao")) || combined.includes("kakaotalk")) {
    return { channel: "kakao", referrerDomain: domain || "kakao.com" };
  }
  if (combined.includes("daum") || combined.includes("다음") || combined.includes("zum")) {
    return { channel: "daum", referrerDomain: domain || "daum.net" };
  }
  if (combined.includes("instagram") || combined.includes("인스타") || combined.includes("facebook") || combined.includes("페이스북") || combined.includes("fb.") || combined.includes("meta") || combined.includes("메타") || combined.includes("threads")) {
    return { channel: "social", referrerDomain: domain || "instagram/meta" };
  }
  if (combined.includes("youtube") || combined.includes("유튜브") || combined.includes("youtu.be")) {
    return { channel: "youtube", referrerDomain: domain || "youtube.com" };
  }
  if (combined.includes("karrot") || combined.includes("daangn") || combined.includes("당근")) {
    return { channel: "daangn", referrerDomain: domain || "daangn.com" };
  }
  if (src || med) {
    return { channel: "campaign", referrerDomain: domain || src || med };
  }
  if (!domain) {
    return { channel: "direct", referrerDomain: "직접 유입 (Direct)" };
  }
  return { channel: "referral", referrerDomain: domain };
}

export function parseUserAgent(uaRaw?: string): {
  deviceType: string;
  os: string;
  browser: string;
} {
  const ua = uaRaw || "";
  let deviceType = "PC";
  if (/iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(ua)) {
    deviceType = "Tablet";
  } else if (/Mobile|iPhone|iPod|Android.*Mobile|BlackBerry|IEMobile|Opera Mini/i.test(ua)) {
    deviceType = "Mobile";
  }

  let os = "기타 OS";
  if (/Windows NT/i.test(ua)) os = "Windows";
  else if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  let browser = "기타 브라우저";
  if (/KAKAOTALK/i.test(ua)) browser = "KakaoTalk 인앱";
  else if (/NAVER\(/i.test(ua)) browser = "Naver 앱";
  else if (/Instagram/i.test(ua)) browser = "Instagram 인앱";
  else if (/SamsungBrowser/i.test(ua)) browser = "Samsung Internet";
  else if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/Whale\//i.test(ua)) browser = "Naver Whale";
  else if (/Chrome\//i.test(ua) && !/Edg\/|OPR\//i.test(ua)) browser = "Chrome";
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = "Safari";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";

  return { deviceType, os, browser };
}


export const DEFAULT_SMARTCARE_SETTINGS = {
  topBarEnabled: false,
  topBarBadge: "리본 AI홈케어",
  topBarText: "돌봄 장비 5종 8대 + 기본 LTE 통신료 포함 월 77,000원 구독 안내",
  topBarCtaText: "혜택 확인하기 →",
  topBarCtaAction: "#plans",
  heroEyebrow: "부모님 댁에서 온 생활 알림",
  heroTitle: "오늘도, <em>안부</em>가<br>도착했어요.",
  heroCtaText: "우리 집 설치 상담",
  stripText: "설치비·장비 5종 8대·기본 LTE 통신료 포함",
  stripPrice: "월 77,000원",
  stripNote: "36개월 약정 · 부가세 포함",
  consultPhone: "1600-7835",
  footerEmail: "lsy@livon.care",
};
