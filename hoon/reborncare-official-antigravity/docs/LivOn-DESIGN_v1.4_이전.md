---
version: 1.4
name: LivOn-Care-Design-System
canon: Brand Canon v1.15 (2026-11-30)
description: 믿을 만하고 앞서가며 경쾌한 돌봄 의료기술 기업의 디자인 시스템. 제품 화면(앱·웹)은 흰 캔버스 위에 블루 틸 계열의 거의 검은 잉크(#072429)로 쓰고, 브랜드 전압은 LivOn Pink(#E65B9A) 하나뿐이다. 핑크는 로고 외에 한 화면에 한 번 — 그 화면의 주 버튼 하나, 또는 (주 버튼이 없는 화면이면) 신뢰 숫자 하나 — 만 나타난다. 마케팅 히어로·발표자료 표지·섹션은 블루 틸(#004650) 위에 핑크 로고와 흰 큰 글자를 올린다. 서체는 Pretendard Variable 하나, 굵기는 절제(제목 600~700, 본문 400)하고 크기는 보호자·어르신이 읽기 쉽게 넉넉히 잡는다. 모서리는 부드럽게(버튼 8px·카드 16px), 그림자는 한 단계뿐이며, 무게는 실제 현장 사진과 넉넉한 여백이 진다.

colors:
  # Brand
  primary: "#E65B9A"            # LivOn Pink — 유일한 브랜드 색
  primary-active: "#D0357B"     # 누른 상태, 흰 바탕 본문 크기 강조 글자
  primary-disabled: "#F8D3E3"   # 비활성 주 버튼
  on-primary: "#FFFFFF"
  # Brand dark surface (마케팅·발표)
  brand-surface: "#004650"      # Blue Teal — 히어로·표지·섹션 배경
  on-brand: "#FFFFFF"
  on-brand-muted: "#C2DDE3"     # 블루 틸 위 보조 글자 (블루 틸 명암)
  on-brand-accent: "#90C9D4"    # 블루 틸 위 키커·작은 강조 (블루 틸 명암)
  # Ink & text (블루 틸 색상각 210.8° 계열)
  ink: "#072429"
  body: "#3E5B60"
  muted: "#5C7074"
  muted-soft: "#91A2A5"         # 비활성 글자 전용
  # Surface
  canvas: "#FFFFFF"
  surface-soft: "#F3F8F9"
  surface-strong: "#E7EEF0"
  surface-card: "#FFFFFF"
  photo-placeholder: "#E7EEF0"  # 사진 대기 자리 = surface-strong + 잉크 선 아이콘
  # Lines
  hairline: "#D8E2E4"
  hairline-soft: "#EDF3F4"
  border-strong: "#808F92"     # 입력창·체크박스 테두리 (흰 바탕 3.35:1)
  # Data
  data-accent: "#D0357B"        # 차트 강조 계열 하나
  data-base: "#B8D8DE"          # 비강조 막대·면 (블루 틸 명암) — 반드시 data-base-stroke와 함께
  data-base-stroke: "#808F92"   # 비강조 막대 1px 테두리 (흰 바탕 3.35:1)
  data-secondary: "#3E5B60"     # 비강조 선·두 번째 계열
  # Semantic
  alert: "#BA2842"              # 경보·오류 — 핑크 색상각 +22°, 흰 바탕 전용
  alert-active: "#AC1537"       # 경보 버튼 누른 상태
  alert-surface: "#FFEDED"
  info: "#072429"               # 안내 아이콘·정보 배지 = 잉크
  link: "#072429"               # 링크 = 잉크 + 항상 밑줄
  # Status (돌봄 기록 상태 4단계 — 상태 표시 전용)
  status-good: "#007B66"        # 양호
  status-good-surface: "#E0FBF2"
  status-watch: "#AD5D00"       # 관찰 필요 (오렌지)
  status-watch-surface: "#FFF7F1"
  status-urgent: "#BA2842"      # 즉시 확인 = alert
  status-urgent-surface: "#FFEDED"
  status-unknown: "#5C7074"     # 미확인 = muted
  status-unknown-surface: "#EEF5F6"
  # Utility
  focus-ring: "#072429"
  scrim: "#071417"              # 50% 불투명으로 사용

typography:
  # 공통 fontFamily: "'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', system-ui, sans-serif"
  trust-number:
    fontFamily: "'Pretendard Variable', Pretendard, sans-serif"
    fontSize: 72px
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: -1.5px
    fontVariantNumeric: tabular-nums
  display-xl:
    fontFamily: "'Pretendard Variable', Pretendard, sans-serif"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: -0.4px
  display-lg:
    fontFamily: "'Pretendard Variable', Pretendard, sans-serif"
    fontSize: 26px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: -0.4px
  display-md:
    fontFamily: "'Pretendard Variable', Pretendard, sans-serif"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: -0.2px
  display-sm:
    fontFamily: "'Pretendard Variable', Pretendard, sans-serif"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: -0.2px
  title-md:
    fontFamily: "'Pretendard Variable', Pretendard, sans-serif"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0
  title-sm:
    fontFamily: "'Pretendard Variable', Pretendard, sans-serif"
    fontSize: 18px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0
  body-md:
    fontFamily: "'Pretendard Variable', Pretendard, sans-serif"
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0
  body-sm:
    fontFamily: "'Pretendard Variable', Pretendard, sans-serif"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0
  caption:
    fontFamily: "'Pretendard Variable', Pretendard, sans-serif"
    fontSize: 16px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0
  caption-sm:
    fontFamily: "'Pretendard Variable', Pretendard, sans-serif"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: 0
  badge:
    fontFamily: "'Pretendard Variable', Pretendard, sans-serif"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: 0
  micro-label:
    fontFamily: "'Pretendard Variable', Pretendard, sans-serif"
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0
  kicker-latin:
    fontFamily: "'Pretendard Variable', Pretendard, sans-serif"
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 1.2px
    textTransform: uppercase    # 영문·숫자 전용
  button-md:
    fontFamily: "'Pretendard Variable', Pretendard, sans-serif"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: 0
  button-sm:
    fontFamily: "'Pretendard Variable', Pretendard, sans-serif"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: 0
  link:
    fontFamily: "'Pretendard Variable', Pretendard, sans-serif"
    fontSize: 16px
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: 0
    textDecoration: underline
  nav-link:
    fontFamily: "'Pretendard Variable', Pretendard, sans-serif"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0

rounded:
  none: 0px
  xs: 4px       # 배지 안쪽 칩, 체크박스
  sm: 8px       # 버튼, 입력창
  md: 12px      # 검색창, 드롭다운, 작은 카드
  lg: 16px      # 카드, 사진, 시트 상단
  xl: 24px      # 발표자료 사진·흰 데이터 카드, 바텀시트
  full: 9999px  # 아바타, 배지, 아이콘 버튼(중립색), 상태 배지

spacing:
  xxs: 2px
  xs: 4px
  sm: 8px
  md: 12px
  base: 16px
  lg: 24px
  xl: 32px
  xxl: 48px
  section: 64px          # 제품 화면 큰 구획
  section-marketing: 96px # 마케팅 웹 큰 구획
  slide-margin: 64px     # 1280×720 슬라이드 바깥 여백

elevation:
  flat: none
  float: "rgba(7,36,41,0.04) 0 0 0 1px, rgba(7,36,41,0.06) 0 2px 6px 0, rgba(7,36,41,0.10) 0 4px 12px 0"

components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button-md}"
    rounded: "{rounded.sm}"
    padding: 16px 28px
    height: 56px
  button-primary-active:
    backgroundColor: "{colors.primary-active}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.sm}"
  button-primary-disabled:
    backgroundColor: "{colors.primary-disabled}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.sm}"
  button-secondary:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    border: "1px solid {colors.ink}"
    typography: "{typography.button-md}"
    rounded: "{rounded.sm}"
    padding: 15px 27px
    height: 56px
  button-tertiary-text:
    backgroundColor: transparent
    textColor: "{colors.ink}"
    typography: "{typography.button-md}"
    textDecoration: underline
  button-on-brand:
    backgroundColor: "{colors.on-brand}"
    textColor: "{colors.ink}"
    typography: "{typography.button-md}"
    rounded: "{rounded.sm}"
    height: 56px
  button-ghost-on-brand:
    backgroundColor: transparent
    textColor: "{colors.on-brand}"
    border: "1px solid {colors.on-brand}"
    typography: "{typography.button-md}"
    rounded: "{rounded.sm}"
    height: 56px
  button-alert:
    backgroundColor: "{colors.alert}"
    activeBackgroundColor: "{colors.alert-active}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button-md}"
    rounded: "{rounded.sm}"
    height: 56px
  icon-button:
    backgroundColor: "{colors.surface-strong}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    size: 44px
    hitArea: 56px
  icon-button-outline:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    border: "1px solid {colors.hairline}"
    rounded: "{rounded.full}"
    size: 44px
    hitArea: 56px
  top-nav:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.nav-link}"
    height: 80px
    borderBottom: "1px solid {colors.hairline}"
  service-tab-active:
    textColor: "{colors.ink}"
    typography: "{typography.nav-link}"
    indicator: "2px solid {colors.ink}"
  service-tab-inactive:
    textColor: "{colors.muted}"
    typography: "{typography.nav-link}"
  care-status-hero:                 # 로그인 후 첫 화면 주인공 — 부모님 오늘 상태
    backgroundColor: "{colors.surface-card}"
    textColor: "{colors.ink}"
    headlineTypography: "{typography.display-lg}"   # 한 문장 요약, 26px/600
    metaTypography: "{typography.caption}"
    elevation: "{elevation.float}"
    rounded: "{rounded.lg}"
    padding: 22px
    primaryAction: "{component.button-primary}"     # 평소: 오늘 리포트 보기
    primaryActionUrgent: "{component.button-alert}" # 즉시 확인: 요양보호사에게 연락 (핑크 없음)
    borderUrgent: "1px solid {colors.alert}"
  benefit-check-card:               # 로그인 전 첫 화면 주인공 — 보험 간병 혜택 확인 + 신청
    backgroundColor: "{colors.surface-card}"
    textColor: "{colors.ink}"
    titleTypography: "{typography.title-md}"
    fieldComponent: "{component.text-input}"        # 가입 보험사 · 간병 받으실 분 · 필요한 기간
    elevation: "{elevation.float}"
    rounded: "{rounded.lg}"
    padding: 20px
    primaryAction: "{component.button-primary}"     # 간병 신청
  search-bar:                       # 보조 기능(파트너·센터 찾기 등) — 강조하지 않음
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    border: "1px solid {colors.border-strong}"
    rounded: "{rounded.md}"
    height: 56px
  filter-chip:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    border: "1px solid {colors.hairline}"
    typography: "{typography.button-sm}"
    rounded: "{rounded.full}"
    height: 44px
    padding: 0 16px
  filter-chip-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-brand}"
    rounded: "{rounded.full}"
  care-card:
    backgroundColor: "{colors.surface-card}"
    textColor: "{colors.ink}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.lg}"
  care-card-photo:
    rounded: "{rounded.lg}"
    aspectRatio: "4:3"
    placeholderColor: "{colors.photo-placeholder}"
  review-card:
    backgroundColor: "{colors.surface-card}"
    textColor: "{colors.ink}"
    bodyColor: "{colors.body}"
    typography: "{typography.body-md}"
    metaTypography: "{typography.caption}"
    border: "1px solid {colors.hairline}"
    rounded: "{rounded.lg}"
    padding: 24px
  partner-card:
    backgroundColor: "{colors.surface-card}"
    textColor: "{colors.ink}"
    border: "1px solid {colors.hairline}"
    rounded: "{rounded.lg}"
    padding: 24px
  request-card:
    backgroundColor: "{colors.surface-card}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    border: "1px solid {colors.hairline}"
    elevation: "{elevation.float}"
    rounded: "{rounded.lg}"
    padding: 24px
  trust-number-block:
    textColor: "{colors.ink}"
    numberColor: "{colors.ink}"       # 화면에 핑크 주 버튼이 없을 때만 {colors.primary}
    typography: "{typography.trust-number}"
    labelTypography: "{typography.caption}"
  metric-tile:
    backgroundColor: "{colors.surface-soft}"
    textColor: "{colors.ink}"
    valueTypography: "{typography.display-md}"
    labelTypography: "{typography.caption}"
    rounded: "{rounded.lg}"
    padding: 20px
  metric-tile-on-brand:
    backgroundColor: transparent
    textColor: "{colors.on-brand}"
    labelColor: "{colors.on-brand-muted}"
    border: "1px solid rgba(255,255,255,0.2)"
    rounded: "{rounded.lg}"
    padding: 20px
  report-row:
    backgroundColor: transparent
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    padding: 16px 0
    divider: "1px solid {colors.hairline-soft}"
  report-group-card:
    backgroundColor: "{colors.surface-soft}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: 24px
  alert-banner:
    backgroundColor: "{colors.alert-surface}"
    textColor: "{colors.ink}"
    accentColor: "{colors.alert}"
    border: "1px solid {colors.alert}"
    rounded: "{rounded.md}"
    padding: 16px 20px
  badge:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.badge}"
    rounded: "{rounded.full}"
    padding: 4px 10px
  new-tag:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-brand}"
    typography: "{typography.kicker-latin}"
    rounded: "{rounded.full}"
    padding: 2px 8px
  icon:
    set: "Phosphor Icons 2.x (MIT)"
    weight: bold                      # 기본 선 아이콘
    weightSelected: fill              # 선택·저장된 상태
    size: 24px                        # 선 2.25px
    sizeServiceTab: 32px
    sizeSenior: 28px
    color: "{colors.ink}"
    colorOnBrand: "{colors.on-brand}"
    colorSaved: "{colors.primary}"    # 저장 상태 하나만
  status-badge:
    typography: "{typography.button-sm}"  # 16px/600
    rounded: "{rounded.full}"
    padding: 6px 12px 6px 8px
    iconSize: 20px
    variants:
      good: { textColor: "{colors.status-good}", backgroundColor: "{colors.status-good-surface}", icon: check-circle-fill }
      watch: { textColor: "{colors.status-watch}", backgroundColor: "{colors.status-watch-surface}", icon: eye-fill }
      urgent: { textColor: "{colors.status-urgent}", backgroundColor: "{colors.status-urgent-surface}", icon: warning-fill }
      unknown: { textColor: "{colors.status-unknown}", backgroundColor: "{colors.status-unknown-surface}", icon: question-fill }
  avatar:
    rounded: "{rounded.full}"
    size: 48px
  date-picker-day:
    textColor: "{colors.ink}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.full}"
    size: 48px
  date-picker-day-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-brand}"
    rounded: "{rounded.full}"
  date-picker-range:
    backgroundColor: "{colors.surface-soft}"
  text-input:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    border: "1px solid {colors.border-strong}"
    rounded: "{rounded.sm}"
    padding: 16px
    height: 56px
  text-input-focus:
    border: "2px solid {colors.focus-ring}"
  text-input-error:
    border: "2px solid {colors.alert}"
    helperColor: "{colors.alert}"
  toggle:
    trackOn: "{colors.ink}"
    trackOff: "{colors.border-strong}"
    thumb: "{colors.canvas}"
    height: 32px
    hitArea: 56px
  checkbox:
    checkedBackground: "{colors.ink}"
    border: "2px solid {colors.border-strong}"
    rounded: "{rounded.xs}"
    size: 24px
    hitArea: 56px
  bottom-sheet:
    backgroundColor: "{colors.canvas}"
    rounded: "{rounded.xl} {rounded.xl} 0 0"
    elevation: "{elevation.float}"
    scrim: "{colors.scrim} @50%"
  modal:
    backgroundColor: "{colors.canvas}"
    rounded: "{rounded.lg}"
    padding: 32px
    scrim: "{colors.scrim} @50%"
  toast:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-brand}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: 14px 20px
  hero-brand:
    backgroundColor: "{colors.brand-surface}"
    textColor: "{colors.on-brand}"
    kickerColor: "{colors.on-brand-accent}"
    logoColor: "{colors.primary}"
    padding: 96px 80px
  footer-light:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-sm}"
    padding: 48px 80px
    borderTop: "1px solid {colors.hairline}"
  legal-band:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.muted}"
    typography: "{typography.caption-sm}"
  slide-cover:
    backgroundColor: "{colors.brand-surface}"
    size: 1280x720
    padding: 64px
  slide-content:
    backgroundColor: "{colors.brand-surface}"
    size: 1280x720
    padding: 64px
  slide-data-card:
    backgroundColor: "{colors.canvas}"
    rounded: "{rounded.xl}"
    padding: 40px
  slide-print-variant:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
---

## Overview

LivOn Care는 **믿을 만하고 · 앞서가며 · 경쾌한** 돌봄 의료기술 기업이다. 보호자에게는 "이 회사가 우리 부모님 변화를 미리 알아챈다"는 믿음을, 보험사·투자자에게는 "데이터로 증명하는 회사"라는 인상을 준다. 이렇게 보이면 안 된다: **우울한 복지·요양 기관**(고독·동정·낡음), **감시하는 AI 회사**(차가움·사람 대체·감시).

디자인 철학은 **흰 캔버스, 거의 검은 잉크, 브랜드 전압 하나**다. 제품 화면은 대부분 흰색(`{colors.canvas}`)과 잉크(`{colors.ink}` #072429)로 되어 있고, LivOn Pink(`{colors.primary}` #E65B9A)는 로고와, 그 화면의 주 버튼 하나(또는 주 버튼이 없는 화면의 신뢰 숫자 하나)에만 나타난다. 한 화면에서 핑크가 보이는 곳은 로고 포함 2군데까지다. 무게는 굵은 글씨가 아니라 **실제 돌봄 현장 사진과 여백**이 진다. 가장 크게 쓰는 글자는 신뢰 숫자 하나(`{typography.trust-number}` 72px)뿐이다.

원칙 세 가지:
1. **두 가지 표면**: 제품 화면은 흰 캔버스, 마케팅 히어로·발표자료 표지·섹션은 블루 틸(`{colors.brand-surface}` #004650) 위에 핑크 로고와 흰 큰 글자를 쓴다.
2. **큰 글자**: 보호자·어르신이 보므로 본문 18px, 최소 14px, 터치 영역 56px.
3. **잉크는 무채색이 아니라 블루 틸 계열**: #072429는 블루 틸 #004650과 같은 색상각(OKLCH 210.8°)에서 거의 검정까지 내린 색이다. 흰 화면과 블루 틸 화면이 한 가족으로 보인다.

**첫 화면의 주인공은 검색창이 아니라 "부모님 오늘 상태"다.** 보호자는 무언가를 찾으러 오지 않고, 오늘 괜찮은지 확인하고 이상이 있으면 바로 연락하러 온다. 그래서 하나뿐인 그림자와 핑크는 로그인 후에는 오늘 상태 카드(`care-status-hero`)에, 로그인 전에는 간병 혜택 확인 카드(`benefit-check-card`)에 둔다. 검색은 보조 기능이라 강조하지 않는다.

**Key Characteristics**
- 브랜드 색 하나: `{colors.primary}` #E65B9A. **로고 + 화면당 하나**(주 버튼 또는 신뢰 숫자). 두 번째 행동 버튼·아이콘·차트·장식에 핑크를 늘리지 않는다.
- 잉크 #072429. 순검정(#000)은 쓰지 않는다. 지표·별점·아이콘은 잉크 단색이고(예외: 상태·경보 아이콘, 저장 하트) 금색 별·무지개 차트는 쓰지 않는다.
- 서체 Pretendard Variable 하나. 제목 600~700, 본문 400. 800 이상은 발표자료 표지 큰 선언에만 쓴다.
- 모서리 체계: 버튼 8 · 입력·검색창 12 · 카드 16 · 시트 24 · 아바타·배지·아이콘 버튼 원형(중립색, 상태 배지만 상태색).
- 그림자는 한 단계(`{elevation.float}`)뿐이다. 첫 화면 주인공 카드(오늘 상태·혜택 확인)·드롭다운·바텀시트에만 쓰고, 블루 틸 표면·발표자료·인쇄물에는 쓰지 않는다.
- 4px 기반 간격. 제품 구획 64px, 마케팅 구획 96px. "위는 시원하게, 목록은 촘촘하게."
- 의미색은 경보색 + 링크(잉크·밑줄) + 돌봄 기록 상태 4단계(양호·관찰 필요·즉시 확인·미확인)뿐이다. 경보색 `{colors.alert}` #BA2842는 핑크를 22° 돌린 빨강이며 흰 바탕에서만, 항상 아이콘 + 글자와 함께 쓴다.

## Colors

### Brand
- **LivOn Pink** (`{colors.primary}` — #E65B9A): 유일한 브랜드 색. 주 버튼 면, 신뢰 숫자 하나, 로고. 흰 바탕 대비 3.32:1이므로 **글자로 쓸 때는 24px 이상 또는 19px 이상 굵게만**.
- **Pink Active** (`{colors.primary-active}` — #D0357B): 누른 상태. 흰 바탕 본문 크기 강조 글자(4.69:1), 차트 강조 계열 `{colors.data-accent}`.
- **Pink Disabled** (`{colors.primary-disabled}` — #F8D3E3): 비활성 주 버튼(흰 글자, 의도적으로 낮은 대비).

### Brand Surface (마케팅·발표 전용)
- **Blue Teal** (`{colors.brand-surface}` — #004650): 마케팅 히어로, 발표자료 표지·섹션·본문 배경. 흰 글자 10.54:1, 핑크 로고·큰 숫자 3.18:1.
- 배경 블루 틸은 #004650 하나뿐이다.
- 블루 틸 위 글자: 흰색 `{colors.on-brand}`(10.54:1), 보조 `{colors.on-brand-muted}` #C2DDE3(7.40:1), 키커·작은 강조 `{colors.on-brand-accent}` #90C9D4(5.77:1). 둘 다 블루 틸과 같은 계열의 밝은 명암이다. 진핑크·경보색은 블루 틸 위에서 쓰지 않는다(2.25:1, 1.74:1).

### Ink & Text
| 토큰 | HEX | 흰 바탕 대비 | 쓰는 곳 |
|---|---|---|---|
| `{colors.ink}` | #072429 | 16.24:1 | 제목·본문·링크(밑줄)·별점·지표·선택된 날짜·토글 |
| `{colors.body}` | #3E5B60 | 7.32:1 | 긴 리포트 본문·후기처럼 잉크가 무거운 곳 |
| `{colors.muted}` | #5C7074 | 5.22:1 | 부제·비활성 탭·메타 정보·각주 |
| `{colors.muted-soft}` | #91A2A5 | 2.65:1 | 비활성 글자 전용(정보 전달에 쓰지 않음) |

네 색 모두 블루 틸과 같은 색상각(210.8°)에서 밝기만 바꿨다.

### Surface & Lines
- **Canvas** (`{colors.canvas}` — #FFFFFF): 제품 화면 기본 바닥. 다크 모드 없음.
- **Surface Soft** (`{colors.surface-soft}` — #F3F8F9): 지표 타일, 비활성 입력, 날짜 범위 띠, 필터 띠.
- **Surface Strong** (`{colors.surface-strong}` — #E7EEF0): 원형 아이콘 버튼 바탕, 사진 대기 자리(`{colors.photo-placeholder}`, 가운데 잉크 선 아이콘 24px). 베이지·회갈색 자리 채움 금지.
- **Hairline** (`{colors.hairline}` — #D8E2E4): 기본 1px 선 — 표, 카드 테두리, 상단 바 아래.
- **Hairline Soft** (`{colors.hairline-soft}` — #EDF3F4): 긴 목록 행 구분.
- **Border Strong** (`{colors.border-strong}` — #808F92): 입력창 테두리, 체크박스, 꺼진 토글. 흰 바탕 3.35:1, 연한 면 3.13:1(그래픽 요소 기준 3:1 충족).

### Data
- 강조 한 계열만 `{colors.data-accent}` #D0357B, 나머지는 `{colors.data-base}` #B8D8DE 면 + `{colors.data-base-stroke}` #808F92 1px 테두리(면만으로는 흰 바탕 1.51:1이라 안 보임), 선 그래프는 `{colors.data-secondary}` #3E5B60. 축·격자는 `{colors.hairline}`. 값 라벨을 함께 쓴다.
- 강조 #D0357B(L* 48.7)와 비강조 #B8D8DE(L* 84.3)는 흑백에서도 진하고 연하게 갈린다(서로 대비 3.11:1).
- 원형 게이지는 실제 비율 데이터일 때만.

### Semantic
| 토큰 | HEX | 흰 바탕 대비 | 쓰는 곳 |
|---|---|---|---|
| `{colors.alert}` | #BA2842 | 6.05:1 | 응급·낙상 경보, 오류 문구, 입력 오류 테두리. 흰 바탕 전용 |
| `{colors.alert-active}` | #AC1537 | 7.20:1 | 경보 버튼 누른 상태 |
| `{colors.alert-surface}` | #FFEDED | — | 경보 배너 바탕(경보 글자 5.36:1, 잉크 14.37:1) |
| `{colors.info}` | #072429 | 16.24:1 | 안내 아이콘·정보 배지(잉크) |
| `{colors.link}` | #072429 | 16.24:1 | 링크. 항상 밑줄 |

- 경보색은 진핑크 #D0357B와 색차(ΔE2000) 13.9로 가깝다. 따라서 ① 경보는 반드시 경고 아이콘 + 글자 ② 한 화면에 핑크 주 버튼과 경보 버튼을 나란히 두지 않는다 ③ 핑크를 경보·오류 의미로 쓰지 않는다.

상태는 색만으로 전달하지 않는다. 항상 아이콘 + 글자를 함께 쓴다(색각 이상·흑백 인쇄 대비).

### Status (돌봄 기록 상태 4단계)
| 단계 | 글자·아이콘 | 바탕 | 흰 바탕 대비 | 바탕 위 대비 | 아이콘(Phosphor Fill) |
|---|---|---|---|---|---|
| 양호 | `{colors.status-good}` #007B66 | #E0FBF2 | 5.22:1 | 4.78:1 | check-circle |
| 관찰 필요 | `{colors.status-watch}` #AD5D00 | #FFF7F1 | 4.84:1 | 4.57:1 | eye |
| 즉시 확인 | `{colors.status-urgent}` #BA2842 | #FFEDED | 6.05:1 | 5.36:1 | warning |
| 미확인 | `{colors.status-unknown}` #5C7074 | #EEF5F6 | 5.22:1 | 4.73:1 | question |

- **상태 표시 전용:** 간병일지·돌봄 리포트·기록 목록의 상태 배지, 상태 아이콘, 범례에만 쓴다. 버튼·배경 면·장식·차트 추이선·제목에는 쓰지 않는다. 양호 청록과 관찰 주황은 이 표 밖에서 쓰지 않는다.
- **흑백·색약 구분은 아이콘이 맡는다.** 네 색은 밝기가 비슷하고(L* 41~50), 적록색약에서는 양호와 미확인이 거의 같아 보인다(시뮬레이션 색차 ΔE 6.3). 상태는 반드시 아이콘 모양 + 글자("양호" 등)로 함께 표시한다.
- **즉시 확인은 경보색과 같다.** 핑크 계열로 표시하지 않는다. 한 화면에 즉시 확인이 있으면 핑크 주 버튼을 바로 옆에 두지 않는다.
- 일 단위 상태 행(날짜별 배지)은 `status-badge`를 작게(14px/600, 아이콘 16px) 쓰고, 오늘 칸만 1px 잉크 테두리로 구분한다.

### Scrim & Focus
- **Scrim** (`{colors.scrim}` — #071417, 50% 불투명): 모달·바텀시트·날짜 선택 뒤 배경.
- **Focus Ring** (`{colors.focus-ring}` — #072429): 키보드 초점 2px 실선 + 2px 바깥 여백. 글로우·번짐 없음.

### 쓰지 않는 색
- 핑크·블루 틸 두 계열 밖의 색: 민트·초록, 베이지·샌드·브라운, 주황, 파랑, 퍼플, 라임그린, 형광, 회색 계열 단독 사용. 예외는 Status 표의 상태 전용 색뿐이다.
- 비슷해 보여도 쓰지 않는 값: 구 로고 핑크 #EA7EAF, 페트롤 #0D2F3C, 블루 틸 변형 #0C4952, 네이비 #192442(역할 미정).
- 서브브랜드(CarePort·Act·LivOnMate1) 강조색은 해당 제품 UI 안에서만 쓰고, 이 문서의 공용 컴포넌트에는 넣지 않는다.

## Typography

### Font Family
**Pretendard Variable** 하나로 제목·본문·버튼·숫자를 모두 처리한다(SIL OFL 1.1, 상업 사용·임베드 가능). 폴백: `Pretendard, -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', system-ui, sans-serif`. 명조·세리프·손글씨·스크립트는 쓰지 않는다.

### Hierarchy (제품·웹 기본)
| 토큰 | 크기 | 굵기 | 줄간격 | 자간 | 쓰는 곳 |
|---|---|---|---|---|---|
| `{typography.trust-number}` | 72px | 700 | 1.05 | -1.5px | 신뢰 숫자 하나(예: "400억", "27년"). 화면당 하나, 기본 잉크 |
| `{typography.display-xl}` | 32px | 700 | 1.35 | -0.4px | 페이지 제목(홈 첫 문장) |
| `{typography.display-lg}` | 26px | 600 | 1.3 | -0.4px | 상세 화면 제목 |
| `{typography.display-md}` | 24px | 700 | 1.4 | -0.2px | 구획 제목, 지표 값 |
| `{typography.display-sm}` | 22px | 600 | 1.35 | -0.2px | 하위 구획 제목 |
| `{typography.title-md}` | 18px | 600 | 1.4 | 0 | 카드 제목, 목록 제목 |
| `{typography.title-sm}` | 18px | 500 | 1.4 | 0 | 푸터 열 제목 |
| `{typography.body-md}` | 18px | 400 | 1.6 | 0 | 기본 본문 |
| `{typography.body-sm}` | 16px | 400 | 1.55 | 0 | 카드 메타·날짜·가격 |
| `{typography.caption}` | 16px | 500 | 1.4 | 0 | 입력 라벨, 지표 라벨 |
| `{typography.caption-sm}` | 14px | 400 | 1.4 | 0 | 법적 고지·출처(최소 크기) |
| `{typography.badge}` | 14px | 600 | 1.2 | 0 | 배지("보험 연계") |
| `{typography.micro-label}` | 14px | 700 | 1.3 | 0 | 작은 강조 라벨 |
| `{typography.kicker-latin}` | 14px | 700 | 1.3 | 1.2px | 영문·숫자 키커·NEW(대문자). 한글에 넓은 자간 금지 |
| `{typography.button-md}` | 18px | 600 | 1.25 | 0 | 주·보조 버튼 |
| `{typography.button-sm}` | 16px | 600 | 1.25 | 0 | 필터 칩, 작은 버튼 |
| `{typography.link}` | 16px | 500 | 1.5 | 0 | 본문 링크(밑줄) |
| `{typography.nav-link}` | 18px | 600 | 1.3 | 0 | 상단 서비스 탭 |

### 어르신 모드 (보호자·어르신 전용 화면·안내문)
모든 크기 × 약 1.25, 굵기 한 단계 위: 본문 22px/400·줄간격 1.65, 카드 제목 22px/700, 버튼 22px/700(핑크 버튼 위 흰 글자가 큰 글자 기준 3:1을 넘김), 최소 18px, 터치 64px. 한 화면 항목 5개 이하.

### 발표자료 (1280×720) · 문서(A4)
- 슬라이드: 큰 선언 96~140px/800(자간 -4%), 큰 숫자 200~260px/700, 제목 40~58px/700, 본문 최소 24px(어르신 대상 28px), 출처 최소 14px.
- A4 문서: 제목 20~24pt/700, 본문 11pt(어르신용 14pt)/400, 줄간격 160%.

### Principles
- **굵기는 절제한다.** 제목도 600~700이고, 위계는 크기와 여백으로 만든다. 800 이상은 발표자료 표지 선언에만.
- **가장 큰 글자는 신뢰 숫자 하나.** 숫자는 크게, 단위는 라벨로("400억" + "라이프로그 데이터(건)"). 숫자에는 `tabular-nums`.
- **한글 줄바꿈은 단어 단위**(`word-break: keep-all`).
- 넓은 자간·대문자는 영문·숫자 라벨에만 쓴다.

## Layout

### Spacing System
- **기본 단위 4px**(2px 미세 단계). 토큰: 2 · 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64, 마케팅 구획 96, 슬라이드 여백 64.
- **카드 안쪽 여백:** 신청 카드·파트너 카드 24px, 지표 타일 20px, 돌봄 카드 메타 16px, 캡션 줄 사이 8px.
- **간격:** 카드 사이 16px(모바일 12px), 푸터 열 사이 24px, 필터 칩 사이 8px.

### Grid & Container
- 제품 화면 최대 폭 1280px, 상세 화면 1080px(본문 약 64% + 오른쪽 고정 신청 카드 약 32%).
- 마케팅 웹 최대 폭 1280px, 히어로는 전체 폭.
- 12열 격자, 거터 24px(데스크톱) / 16px(모바일).

### Whitespace Philosophy
"위는 시원하게, 목록은 촘촘하게." 첫 화면과 구획 사이는 64px(마케팅 96px)로 넉넉히, 카드 목록은 16px로 촘촘히. 한 화면 한 메시지. 발표자료는 한 장에 큰 문장 또는 큰 숫자 하나, 불릿 5개 이하.

## Elevation
- **Flat (`{elevation.flat}`):** 본문·히어로·푸터·블루 틸 표면·발표자료·인쇄물 전부(95%).
- **Float (`{elevation.float}`):** `rgba(7,36,41,0.04) 0 0 0 1px, rgba(7,36,41,0.06) 0 2px 6px, rgba(7,36,41,0.10) 0 4px 12px` — 첫 화면 주인공 카드(`care-status-hero`·`benefit-check-card`), 드롭다운, 사진 위 떠 있는 배지, 오른쪽 고정 신청 카드, 바텀시트, 마우스를 올린 돌봄 카드에만. 한 화면에서 떠 있는 큰 카드는 하나. 그림자 색은 잉크 계열이다.
- 단계는 이 둘뿐이다. 깊이는 사진, 흰색끼리의 구분, 모서리로 만든다.

## Components

### Buttons
- **`button-primary`**: 핑크 면, 흰 글자 18px/600, 8px 모서리, 높이 56px, 안쪽 16×28px. "간병 신청", "다음", "확인" 같은 주 행동. **한 화면에 하나.**
- **`button-primary-active`**: 누르면 #D0357B. 크기 변화·그림자 변화 없음.
- **`button-primary-disabled`**: #F8D3E3 + 흰 글자, 커서 금지.
- **`button-secondary`**: 흰 면, 잉크 글자, 1px 잉크 테두리. "저장", "취소", 핑크 면 위의 반대 행동.
- **`button-tertiary-text`**: 잉크 글자 + 밑줄. "더 보기", "닫기".
- **`button-on-brand`**: 블루 틸 위 흰 면 + 잉크 글자(마케팅 히어로 주 행동). 블루 틸 위에서 핑크 버튼을 쓰지 않는다(3.18:1, 핑크는 로고에 양보).
- **`button-ghost-on-brand`**: 블루 틸 위 투명 + 흰 1px 테두리(보조 행동).
- **`button-alert`**: 경보 해제·긴급 연락 같은 위급 행동만. 흰 바탕 화면에서만.

### Home (첫 화면)
- **`care-status-hero`** (로그인 후): 떠 있는 카드 하나. 아바타 48px + "어머님 · 담당 ○○ 요양보호사" + 마지막 기록 시각(16px muted) → 한 문장 요약 26px/600(`{typography.display-lg}`, "오늘은 평소와 같으세요.") → `status-badge` → 주 버튼.
  - 평소: 주 버튼 = 핑크 "오늘 리포트 보기".
  - 즉시 확인인 날: 카드에 1px 경보 테두리, 주 버튼 = `button-alert` "요양보호사에게 연락"(전화 아이콘), 그 아래 "리포트 보기"는 잉크 밑줄. **이날 화면에는 핑크 버튼을 두지 않는다.** 평소 핑크였던 버튼이 빨강으로 바뀌는 것 자체가 신호다.
  - 카드 아래 "오늘의 기록" 목록(`report-row` + `status-badge`). 자세한 내용은 리포트 화면으로 넘긴다.
- **`benefit-check-card`** (로그인 전): 큰 선언("부모님 곁에, 미리 돌봅니다.") 아래 떠 있는 카드 하나. 제목 "간병 혜택 확인" + 입력 3칸(가입 보험사 · 간병 받으실 분 · 필요한 기간) + 핑크 "간병 신청". 카드 아래 신뢰 숫자 타일(`metric-tile`)은 잉크.
- 로그인 전 화면에는 리포트·연락 탭을 보여 주지 않는다.

### Search & Filter
- **`search-bar`**: 파트너·센터 찾기 같은 보조 기능에만. 흰 면 + 1px border-strong, 12px 모서리, 높이 56px, 그림자 없음. 실행 버튼은 잉크 아이콘 또는 `button-secondary`이고 핑크를 쓰지 않는다. 알약형·원형 핑크 버튼 금지.
- **`filter-chip`**: 흰 면 + 1px 선, 원형 모서리, 높이 44px(터치 56px). 선택되면 잉크 면 + 흰 글자. 핑크 칩은 쓰지 않는다.

### Navigation
- **`top-nav`**: 흰 면, 높이 80px, 아래 1px 선. 왼쪽 핑크 로고, 가운데 서비스 탭, 오른쪽 계정·알림.
- **`service-tab-active`**: 32px 선 아이콘(Bold) 위 + 잉크 글자 18px/600 + 아래 2px 잉크 줄. **`service-tab-inactive`**: 같은 아이콘·글자 muted, 줄 없음. 새 서비스는 `new-tag`("NEW", 잉크 면 흰 글자).
- 모바일: 아래 탭바 4~5칸, 24px 아이콘 + 라벨 14px, 선택 항목은 잉크 채움(Fill) 아이콘, 나머지 muted 선 아이콘. 핑크 탭 아이콘은 쓰지 않는다.

### Cards
- **`care-card`**: 사진 우선 카드. 4:3 사진(16px 모서리) → 아래 제목 18px/600, 메타 16px muted, 오른쪽 가격·상태. 사진 왼쪽 위에 `badge`(흰 원형, 한 단계 그림자). 저장 아이콘은 잉크 선 하트, 저장되면 핑크 채움 하트(핑크 사용 1회로 셈).
- **`partner-card`**: 간병 파트너·센터 소개. 흰 면 + 1px 선, 24px 안쪽 여백, 아바타 48px, 이름, 자격 배지, 응답률 같은 신뢰 지표, `button-secondary`("문의하기").
- **`request-card`**: 상세 화면 오른쪽에 고정되는 신청 카드(모바일은 아래 고정 바). 금액 24px/700, 기간 선택, 대상자 정보, 전체 폭 `button-primary`, 아래 비용 내역 16px.
- **`review-card`**: 보호자 후기. 흰 면 + 1px 선, 24px 여백. 위에 아바타 40px(사진 없으면 이니셜 원) + "김○○ 보호자" + 이용 기간 16px muted, 별점은 잉크 단색 별, 본문 18px body 색 최대 4줄 + "더 보기"(잉크 밑줄). 실명·얼굴은 동의받은 경우만, 지어낸 후기 금지.
- **`status-badge`**: 돌봄 기록 상태 4단계 배지. 원형 모서리, 상태 바탕 + 상태색 Fill 아이콘 20px + 상태색 글자 16px/600(`{typography.button-sm}`). 간병일지 항목 카드는 카드 오른쪽 위에 배지(또는 아이콘 + 글자)를 둔다. 신호등 3색 원 모양은 쓰지 않는다(흑백·색각 이상에서 구분 불가).
- **`metric-tile`**: 돌봄 리포트 지표(수면·활동·심박 등). surface-soft 면, 값 24px/700 잉크, 라벨 16px muted, 변화는 화살표 아이콘 + 글자(색만으로 표시 안 함).
- **`report-group-card`**: 하루 리포트 묶음. surface-soft 면(#F3F8F9), 24px 여백. 그 안에 `report-row`(아이콘 + 항목 + 시각, 행 구분 1px).

### Trust Number
- **`trust-number-block`**: 72px/700 숫자 + 16px 라벨 + 14px 출처. 숫자 색은 기본 잉크. 그 화면에 핑크 주 버튼이 없을 때만 핑크(발표자료 핵심 장표·마케팅 구획). 좌우에 장식(월계관 등)을 붙이지 않는다.

### Alerts & Feedback
- **`alert-banner`**: 연한 경보 바탕(#FFEDED) + 1px 경보 선, 경보색 경고 아이콘 + 잉크 글자. "어머님 활동이 6시간째 없습니다" 같은 문구는 사람이 주어이고 다음 행동 버튼을 붙인다.
- **`toast`**: 잉크 면 + 흰 글자, 12px 모서리, 4초.
- 오류 입력: 2px 경보색 테두리 + 아래 경보색 도움말 14px 이상.

### Forms & Pickers
- **`text-input`**: 흰 면, 1px border-strong, 8px 모서리, 높이 56px, 라벨은 위에 16px/500 muted. 초점은 2px 잉크(글로우 없음).
- **`checkbox`** 24px, **`toggle`** 높이 32px, 둘 다 터치 56px. 선택 색은 잉크.
- **`date-picker-day`** 48px 원형, 선택일은 잉크 원 + 흰 글자, 범위는 surface-soft 띠.
- **`bottom-sheet`**: 위 모서리 24px, 한 단계 그림자, 뒤는 scrim 50%. **`modal`**: 16px 모서리, 32px 여백.

### Marketing Web
- **`hero-brand`**: 블루 틸 전면, 왼쪽에 핑크 로고 + 영문 키커(#90C9D4) + 흰 큰 글자(32~56px/700) + `button-on-brand`, 오른쪽 절반은 밝은 현장 사진(24px 모서리 또는 전면 블리드). 위아래 96px.
- 본문 구획은 흰 캔버스 + 제품 화면 규칙. 블루 틸 구획과 흰 구획을 번갈아 쓰되 한 페이지에 블루 틸 구획 최대 3개.
- **`footer-light`**: 흰 면(대비 푸터 없음), 3~4열 링크, 열 제목 18px/500, 링크 16px 잉크. **`legal-band`**: muted 14px, 사업자 정보·저작권.

### Presentation & Documents
- **`slide-cover`**: 블루 틸 전면, 핑크 로고(왼쪽 위), 흰 큰 선언 96~140px/800, "미리 돌봅니다 · Care In Advance"(흰색), 오른쪽 절반 현장 사진 가능. 장식 없음.
- **`slide-content`**: 블루 틸 배경 + 흰 글자 + 큰 숫자. 차트·표·항목 6개 이상은 `slide-data-card`(흰 면, 24px 모서리, 40px 여백) 안에 제품 화면 색 규칙으로.
- **`slide-print-variant`**: 흑백 인쇄·보험사 공동 문서용. 흰 바탕 + 잉크 글자 + 1px 선, 핑크는 로고와 숫자 하나. 블루 틸 전면은 흑백에서 짙은 회색(L* 26.4)이 되므로 같은 내용을 이 변형으로 따로 만든다.
- 로고는 표지 왼쪽 위, 본문 오른쪽 아래(폭 90~120px), 여백은 로고 높이의 50% 이상.

### Hardware & Print
- 로고 색은 #E65B9A. 인쇄용 CMYK·Pantone 값은 **미정** — 인쇄소 교정 시안으로 확정 전까지 새 인쇄물은 교정 확인 필수.
- 기기 실크·명함의 로고도 #E65B9A. 응급 버튼 빨강은 경보색 #BA2842와 맞춘다(인쇄·사출 색 맞춤은 확인 필요).
- 흑백 인쇄물은 `slide-print-variant` 규칙을 따른다.

## Imagery & Iconography
- **사진이 무게를 진다.** 실제 돌봄 현장(밝은 실내, 자연광, 웃는 얼굴, 손잡기 같은 사람 사이의 장면), 동의받은 사진만. 피부·자연광의 따뜻한 색이 블루 틸의 보색이라 서로 살린다.
- 사진 모서리: 제품 16px, 발표자료 24px, 전면 블리드는 0.
- **금지:** 공포·고독을 강조하는 노인 사진, 사진에 두른 동그라미 테두리(O 링), 외부 템플릿 통째 복제.

### Icons
- **세트:** Phosphor Icons 2.x(MIT 라이선스) 하나만 쓴다. 다른 세트를 섞지 않는다. 없는 아이콘은 같은 256 격자·굵기로 그려 추가한다.
- **모양:** 평소에는 선 아이콘(Bold), 선택·저장·켜짐 상태만 같은 아이콘의 채움(Fill). 상태가 색에만 기대지 않아 흑백에서도 보인다.
- **크기:** 기본 24px(선 2.25px), 상단 서비스 탭 32px, 어르신 모드 28px. 터치 영역은 아이콘 크기와 별개로 56px(어르신 64px).
- **색:** 흰 면 위 잉크 `{colors.ink}`, 블루 틸 위 흰색 `{colors.on-brand}`, 비활성 `{colors.muted}`. 핑크는 **저장 상태 하나만**(채운 하트 등) 쓰고, 화면당 핑크 1회에 포함한다. 경보 아이콘은 경보색 `{colors.alert}`, 상태 아이콘은 Status 표의 상태색.
- **아이콘만 단독으로 쓰지 않는다.** 서비스 탭·하단 탭바·주요 행동은 아이콘 + 글자. 아이콘만 있는 버튼(닫기·뒤로·더 보기)은 접근성 이름을 단다.

## Voice & Copy
- 슬로건 **Care In Advance**(로고·해외·투자자) / 국문 **미리 돌봅니다**(대고객 기본). "미리" 뒤에는 능동 동사(알아채다·살피다·돌보다)만. "미리 준비하세요"처럼 고객에게 대비를 시키는 문장 금지.
- 사람이 주어: "미리 알아채고, 사람이 돌봅니다." "실시간 모니터링" 대신 "변화를 미리 알려드립니다." AI는 돌봄을 돕는 도구이고 사람을 대체한다고 쓰지 않는다.
- 카피 다이어트: 읽는 사람이 이미 아는 단어는 뺀다. 단위는 라벨로(400억 건 → **400억** / 라이프로그 데이터(건)). 제목은 15자 안팎의 결론형.
- 근거 없는 최상급 금지, 숫자마다 출처. 대상별 톤: 보호자·어르신은 따뜻하고 쉽게, 보험사·투자자는 전문적이고 신뢰감 있게, 기술 제품은 정교하게.

## Accessibility
- 본문 글자 4.5:1 이상, 큰 글자(24px 이상 또는 19px 이상 굵게) 3:1 이상. 위 표의 대비는 실제 HEX 계산값이다.
- **알려진 예외:** 주 버튼은 핑크 면 + 흰 글자 18px/600으로 3.32:1이다. 일반 크기 글자 기준(4.5:1)에는 못 미친다. 보완: ① 버튼 라벨은 18px 이상만 ② 어르신 모드는 22px/700으로 큰 글자 기준 충족 ③ 비활성·로딩 상태를 색만으로 구분하지 않음.
- 터치 영역 최소 56px(어르신 모드 64px). 아이콘 버튼은 보이는 크기 44px + 터치 56px.
- 초점 표시는 2px 잉크 실선. 움직임은 `prefers-reduced-motion`을 따르고 기본 전환은 150~200ms 이하.
- 상태·경보는 색 + 아이콘 + 글자. 차트는 흑백에서도 구분되게(강조 계열은 진하게, 나머지는 연하게).

## Responsive Behavior
| 이름 | 폭 | 바뀌는 것 |
|---|---|---|
| Mobile | < 744px | 상단 바는 로고 + 알림, 서비스 탭은 아래 탭바로. 첫 화면 주인공 카드는 전체 폭. 돌봄 카드 1열. 신청 카드는 아래 고정 바(금액 + 주 버튼). 본문 18px 유지 |
| Tablet | 744–1128px | 서비스 탭 유지, 주인공 카드는 내용 폭의 2/3. 카드 2열. 신청 카드 오른쪽 고정 유지(좁게) |
| Desktop | 1128–1440px | 전체 상단 바, 주인공 카드 왼쪽 + 오늘의 기록 오른쪽 2열. 카드 3~4열. 상세 화면 2열 + 오른쪽 신청 카드 |
| Wide | > 1440px | 내용 폭 1280px 고정, 나머지는 여백 |

- 줄을 다시 흐르게 하지 않고 열 수를 줄인다.
- 글자 크기는 화면 폭에 따라 줄이지 않는다(어르신 가독성 우선). 제목만 모바일에서 한 단계 작게.

## Do's and Don'ts
**Do**
- 핑크는 로고 + 화면당 하나(주 버튼·신뢰 숫자 중 하나). 첫 화면에서는 로그인 후 "오늘 리포트 보기", 로그인 전 "간병 신청", 상세 화면에서는 "신청", 소개 구획에서는 신뢰 숫자. 즉시 확인인 날은 핑크 대신 경보 버튼.
- 지표·별점·아이콘은 잉크 단색(예외: 상태·경보 아이콘, 저장 하트). 아이콘은 Phosphor 하나, 선택 상태만 채움.
- 사진과 여백으로 무게를 준다.
- 흑백 인쇄·보험사 공동 문서는 흰 바탕 변형으로 따로 만든다.

**Don't**
- 검색창을 첫 화면 주인공으로 두기, 검색 버튼에 핑크·그림자 쓰기, 알약형 검색창 + 원형 핑크 버튼.
- 블루 틸 위 작은 핑크 글자·진핑크·경보색.
- 민트·베이지 등 핑크·블루 틸 계열 밖의 색(사진 자리 채움 포함). 상태색을 상태 표시 밖에서 쓰기.
- 파란 링크·밑줄 없는 링크.
- 핑크 주 버튼과 경보 버튼을 나란히 두기, 핑크로 오류 표시.
- 어두운(검정·네이비급) 표지, 핑크 면 분할 표지.
- 서브브랜드 색을 회사 대외 자료에 쓰기.
- 네이비 #192442 사용(역할 미정).

## Known Gaps
- **강조 서체:** 검토 중. 확정 전까지 Pretendard만.
- **서브브랜드 색 값:** CarePort·Act·LivOnMate1별 강조색 미정(제품 담당과 결정).
- **인쇄 색:** #E65B9A의 CMYK·Pantone 미정, 홈페이지 CSS 원본 값 확인 필요.
- **네이비 #192442 역할:** 미정.
- **일러스트 허용 기준:** 미정.
- **현장 사진 라이브러리:** 고해상도·사용권 확보 전. 사진 없이 이 시스템을 쓰면 화면이 가벼워진다.
- **호버 상태:** 카드는 한 단계 그림자만, 그 밖은 미정.
- **다크 모드:** 없음(블루 틸 표면은 다크 모드가 아니라 마케팅·발표용 브랜드 표면).
