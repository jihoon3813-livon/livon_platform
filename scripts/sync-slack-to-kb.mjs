#!/usr/bin/env node
/**
 * Slack 상담 전사 → 로컬 PII 마스킹 → Q&A 정제·중복 병합 → 검수 대기함 전송 스크립트
 *
 * 기본값은 --dry-run (외부 Slack / OpenAI / Ingest 호출 없음).
 * 실제 전송 시에만 --send (및 LIVON_SLACK_INGEST_URL, LIVON_SLACK_INGEST_TOKEN)를 명시하세요.
 *
 * Existing Ingest Contract (convex/http.ts + convex/careChat.ts):
 *   POST /api/internal/slack-ingest
 *   Authorization: Bearer <LIVON_SLACK_INGEST_TOKEN>
 *   Content-Type: application/json
 *   Body: {
 *     sourceLabel: string (<= 80 chars),
 *     items: Array<{
 *       category: "비용/견적"|"보험/특약"|"배정/일정"|"병원/재택"|"간병인/교육"|"AI간병일지"|"정책/금지",
 *       suggestedTitle: string (<= 80 chars),
 *       suggestedQuestion: string (<= 400 chars),
 *       suggestedAnswer: string (<= 900 chars)
 *     }> (max 50 items per request)
 *   }
 */

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ALLOWED_CATEGORIES = [
  "비용/견적",
  "보험/특약",
  "배정/일정",
  "병원/재택",
  "간병인/교육",
  "AI간병일지",
  "정책/금지",
];

export const INGEST_LIMITS = {
  maxItemsPerRequest: 50,
  sourceLabel: 80,
  suggestedTitle: 80,
  suggestedQuestion: 400,
  suggestedAnswer: 900,
};

const IGNORED_SUBTYPES = new Set([
  "channel_join",
  "channel_leave",
  "channel_topic",
  "channel_purpose",
  "channel_name",
  "channel_archive",
  "channel_unarchive",
  "pinned_item",
  "unpinned_item",
  "bot_add",
  "bot_remove",
]);

const KOREAN_STOPWORDS = new Set([
  "있나요", "인가요", "할까요", "되나요", "가능한가요", "가능할까요", "얼마인가요",
  "알려주세요", "궁금합니다", "궁금해요", "문의드립니다", "문의해요", "부탁드립니다",
  "어떻게", "언제", "어디서", "무엇", "어떤", "혹시", "그리고", "그런데", "하지만",
  "저희", "제가", "우리", "보호자", "환자", "어머니", "아버지", "부모님", "대상자",
  "상담", "관련", "경우", "필요", "정도", "확인", "안내", "입니다", "합니다", "해요",
  "있어요", "없어요", "주세요", "대한", "대해", "에서", "으로", "부터", "까지", "하고",
]);

const RISK_PATTERNS = {
  price_claim: /(?:하루|1일|일당|월)\s*[0-9.,]+\s*(?:만|천|백)?\s*원|[0-9]{1,3}(?:,[0-9]{3})+\s*원|[0-9]+\s*만원/g,
  guarantee_claim: /(?:무조건|100%|확정\s*배정|바로\s*배정|즉시\s*배정|배정\s*보장|지급\s*보장|독점\s*(?:운영|제휴|계약)|최저가|반드시\s*지급)/g,
  bias_claim: /(?:중국인|조선족|외국인|한국인)\s*(?:이|은|는|보다)\s*(?:더\s*)?(?:낫|좋|불친절|떨어|우수|안전)|(?:연세|나이|고령)(?:가)?\s*(?:많으|어리).{0,8}(?:힘들|못|좋|우수)/g,
  medical_advice: /(?:처방|복약|복용량|투약|주사|항암제|진단명|의무기록|혈압약|인슐린|석션\s*방법)/g,
};

const FLAG_ONLY_PATTERNS = {
  time_claim: /(?:최소\s*\d+\s*(?:일|시간)|\d+\s*(?:일|시간)\s*(?:이내|내에?|소요|걸림|걸립))/,
  caregiver_recruitment: /(?:간병인\s*등록|간병\s*협회|구직|채용|일자리|지원서)/,
  external_org_ref: /['‘"][^'’"]{1,20}(?:협회|단체|센터)['’"]/,
};

/**
 * 로컬 1차 개인정보 마스킹 (convex/careChat.ts redactPiiText + policy.js careFilter 기준 강화)
 * 고객센터 대표번호(1600-7835, 1588-5114) 및 운영시간(09:00~18:00)은 보존한다.
 */
export function redactPiiLocal(raw) {
  let count = 0;
  const hitTypes = new Set();
  let text = String(raw || "")
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\uFEFF]/g, "");

  const rules = [
    // Slack mailto & links
    [/<mailto:[^|>]+(?:\|[^>]+)?>/gi, "[이메일삭제]", "email"],
    [/<https?:\/\/[^|>]+(?:\|[^>]+)?>/gi, "[링크삭제]", "url"],
    [/https?:\/\/[^\s)>"']+/gi, "[링크삭제]", "url"],
    // Slack mentions & channel refs
    [/<@[A-Z0-9]+(?:\|[^>]+)?>/g, "[상담원]", "slack_user"],
    [/<#[A-Z0-9]+\|([^>]+)>/g, "#$1", "slack_channel"],
    // Korean resident registration number
    [/\d{6}[-.\s]?\d{7}/g, "[주민번호삭제]", "rrn"],
    // Labeled DOB
    [/(?:생년월일|출생일)\s*[:은는이가]?\s*(?:19|20)?\d{2}[-./년\s]?\d{1,2}[-./월\s]?\d{1,2}일?/g, "[생년월일삭제]", "dob"],
    // Card / Bank account / long digit sequences (10+ digits with optional separators)
    [/(?:계좌|카드|접수번호|증권번호)\s*[:：]?\s*[\d-]{6,22}/g, "[번호삭제]", "account"],
    // Phones (KR mobile, landline, +82)
    [/(?:\+?82[-.\s]?|0)(?:1[016789]|2|[3-6][1-5])[-.\s)]?\d{3,4}[-.\s]?\d{4}/g, "[연락처삭제]", "phone"],
    [/01[016789]\d{7,8}/g, "[연락처삭제]", "phone"],
    // Any remaining 10+ digit identifier (excluding masked tags)
    [/(?<!\d)\d{3,4}[-.\s]?\d{3,4}[-.\s]?\d{4,6}(?!\d)/g, "[번호삭제]", "long_digits"],
    [/(?<!\d)\d{10,16}(?!\d)/g, "[번호삭제]", "long_digits"],
    // Email
    [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[이메일삭제]", "email"],
    // Hospital rooms, wards, apartment units, street addresses
    [/\d+\s*(?:동\s*\d+\s*호|병동\s*\d+\s*호?|호\s*병실|병동|호실)/g, "[병실삭제]", "room"],
    [/(?<!고객|고객콜|콜|상담|케어|고객케어|지원|민원)[가-힣]{2,12}(?:대학병원|요양병원|종합병원|의료원|병원|의원)/g, "[병원명삭제]", "hospital"],
    [/[가-힣]{2,10}(?:대로|로|길)\s*\d+(?:-\d+)?(?:\s*\d+(?:층|호))?/g, "[주소삭제]", "address"],
    [/\d{1,5}(?:-\d{1,4})?\s*번지/g, "[주소삭제]", "address"],
    // Labeled names, diagnosis, addresses
    [/(?:환자명|보호자명|신청자명?|고객명|성함|이름)\s*[:：은는이가]?\s*[가-힣]{2,4}/g, "[이름삭제]", "name"],
    [/(?:진단명|병명)\s*[:：은는이가]?\s*[^\n,.]{2,20}/g, "[진단명삭제]", "diagnosis"],
    [/(?:주소|거주지)\s*[:：은는이가]\s*[^\n,]{2,40}/g, "[주소삭제]", "address"],
    // Name + role patterns (avoid matching common Korean words like 따라 환자, 일반 보호자, 모든 환자)
    [/(?:^|[\s,(])(?!(?:따라|일반|모든|중증|경증|입원|퇴원|재택|격리|고령|치매|해당|우리|다른|가족|본인|담당)\s*)(?!환자|어르신|보호자)[가-힣]{2,4}\s+(?:환자님?|어르신|보호자님?)(?=[\s,.!?]|$)/g, (m) => (m.match(/^[\s,(]/)?.[0] || "") + "[대상자]", "name"],
    [/[가-힣]{2,4}(?:환자입니다|보호자입니다|라고합니다)/g, "[대상자]입니다", "name"],
    // Clean standalone label with Korean name after "연락처/전화번호"
    [/(?:연락처|전화번호)\s*[:：은는이가]?\s*\[?[^\s,\n]{4,18}\]?/g, (m) => (m.includes("[연락처삭제]") ? "[연락처삭제]" : m), "phone"],
  ];

  for (const [re, replacement, type] of rules) {
    text = text.replace(re, (...args) => {
      const match = args[0];
      const digitsOnly = String(match).replace(/\D/g, "");
      if (type === "phone" || type === "long_digits") {
        if (digitsOnly === "16007835" || digitsOnly === "15885114") return match;
      }
      if (type === "slack_channel") {
        return typeof replacement === "string" ? replacement.replace("$1", args[1] || "") : match;
      }
      const next = typeof replacement === "function" ? replacement(...args) : replacement;
      if (next !== match) {
        count++;
        hitTypes.add(type);
      }
      return next;
    });
  }

  // Collapse repeated whitespace while preserving intentional newlines
  text = text
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return { text, count, types: Array.from(hitTypes) };
}

/**
 * 카테고리 추론 (convex/careChat.ts ALLOWED_CATEGORIES와 정확히 일치)
 */
export function guessCategory(text) {
  const s = String(text || "").replace(/\s+/g, "");
  if (/보험|특약|삼성화재|현대해상|청구|입원일당|간병인지원/.test(s)) return "보험/특약";
  if (/비용|얼마|요금|가격|추가비용|할증|결제|총액|금액/.test(s)) return "비용/견적";
  if (/주말|공휴일|야간|주간|24시간|시간|내일|급히|배정|연장|취소|교대/.test(s)) return "배정/일정";
  if (/간병일지|리포트|모바일기록|식사기록|AI요약|돌봄기록/.test(s)) return "AI간병일지";
  if (/요양보호사|교육|한국어|소통|국적|교체|경력|자격/.test(s)) return "간병인/교육";
  if (/재택|가정|집에서|퇴원|병원|중증|휠체어|격리|감염병/.test(s)) return "병원/재택";
  return "정책/금지";
}

/**
 * 위험 표현 감지 및 순화(자동 차단 대신 플래그 + 안전 안내 치환)
 */
export function sanitizeRiskyClaims(answer) {
  let text = String(answer || "");
  const flags = [];

  if (RISK_PATTERNS.price_claim.test(text)) {
    flags.push("price_claim");
    text = text.replace(RISK_PATTERNS.price_claim, "[비용은 상담 시 조건별 확인]");
  }
  if (RISK_PATTERNS.guarantee_claim.test(text)) {
    flags.push("guarantee_claim");
    text = text
      .replace(RISK_PATTERNS.guarantee_claim, "담당자 확인 필요")
      .replace(/(?:담당자 확인 필요\s*)+/g, "담당자 확인 필요 ");
  }
  if (RISK_PATTERNS.bias_claim.test(text)) {
    flags.push("bias_claim");
    text = text.replace(RISK_PATTERNS.bias_claim, "소통 가능 여부와 경험은 상담 시 확인 요청 가능");
  }
  if (RISK_PATTERNS.medical_advice.test(text)) {
    flags.push("medical_advice");
  }
  for (const [flagName, re] of Object.entries(FLAG_ONLY_PATTERNS)) {
    if (re.test(text) && !flags.includes(flagName)) {
      flags.push(flagName);
    }
  }
  // Reset stateful global regexes
  for (const re of Object.values(RISK_PATTERNS)) re.lastIndex = 0;

  return { text: text.replace(/\s{2,}/g, " ").trim(), flags };
}

/**
 * RFC 4180 호환 경량 CSV 파서 (외부 패키지 없음, UTF-8 BOM 자동 제거)
 * 오류 메시지에는 셀 원문이나 실제 값을 절대 포함하지 않는다.
 */
export function parseCsv(rawText) {
  const input = String(rawText || "").replace(/^\uFEFF/, "");
  if (input.includes("\uFFFD")) {
    throw new Error("CSV 인코딩 오류: UTF-8(BOM) 형식으로 다시 저장해 주세요.");
  }

  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = input[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      if (cell.length > 0) {
        throw new Error("CSV 형식 오류: 필드 중간에 이스케이프되지 않은 따옴표가 있습니다.");
      }
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  if (inQuotes) {
    throw new Error("CSV 형식 오류: 닫히지 않은 따옴표가 있습니다.");
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  // Skip leading completely empty rows before finding header
  let headerRowIdx = 0;
  while (headerRowIdx < rows.length && rows[headerRowIdx].every((v) => !String(v || "").trim())) {
    headerRowIdx++;
  }
  if (headerRowIdx >= rows.length) {
    return { headers: [], records: [], meta: { duplicateHeadersCount: 0, columnMismatchRows: 0, emptyRowsSkipped: rows.length } };
  }

  const normalizeHeader = (h) =>
    String(h || "")
      .replace(/^\uFEFF/, "")
      .normalize("NFKC")
      .replace(/[\s_]+/g, "")
      .trim();

  const headers = rows[headerRowIdx].map(normalizeHeader);
  const seenHeaders = new Set();
  let duplicateHeadersCount = 0;
  for (const h of headers) {
    if (!h) continue;
    if (seenHeaders.has(h)) duplicateHeadersCount++;
    seenHeaders.add(h);
  }

  const records = [];
  let columnMismatchRows = 0;
  let emptyRowsSkipped = headerRowIdx;

  for (let r = headerRowIdx + 1; r < rows.length; r++) {
    const vals = rows[r];
    if (vals.every((v) => !String(v || "").trim())) {
      emptyRowsSkipped++;
      continue;
    }
    if (vals.length !== headers.length) {
      columnMismatchRows++;
      continue;
    }
    const obj = {};
    for (let c = 0; c < headers.length; c++) {
      if (headers[c] && !(headers[c] in obj)) {
        obj[headers[c]] = String(vals[c] ?? "").trim();
      }
    }
    records.push(obj);
  }
  return { headers, records, meta: { duplicateHeadersCount, columnMismatchRows, emptyRowsSkipped } };
}

const CALL_LOG_ALLOWED_COLUMNS = new Set([
  "구분",
  "경로",
  "ARS메뉴",
  "문의유형1",
  "문의유형2",
  "문의유형3",
  "상담제목",
  "상담요약",
  "키워드",
]);

const KNOWN_SENSITIVE_COLUMNS = new Set([
  "회원이름",
  "이름",
  "고객명",
  "보호자명",
  "환자명",
  "생년월일",
  "성별",
  "질병유형",
  "진단명",
  "병명",
  "그룹",
  "전화번호",
  "연락처",
  "휴대폰",
  "우편번호",
  "주소",
  "주소1",
  "주소2",
  "연결시간",
  "대기시간",
  "상담시간",
  "처리결과",
  "상담원",
  "담당자",
]);

function safeBucketLabel(val) {
  const s = String(val || "").normalize("NFKC").trim();
  if (!s) return "";
  if (s.length > 16 || /[\r\n]/.test(s) || /\d{3,}/.test(s) || /@/.test(s)) return "[마스킹됨]";
  if (redactPiiLocal(s).count > 0) return "[마스킹됨]";
  return /^[가-힣A-Za-z0-9_-]+$/.test(s) ? s : "[기타]";
}

/**
 * 통화로그 CSV 레코드 → 민감 컬럼 완전 제거(drop) 후 KB 후보 추출
 * (회원이름·생년월일·성별·질병유형·전화번호·우편번호·주소·상담원 등은 절대 읽지 않음)
 * 오류 및 요약 집계에는 실제 값·임의 헤더 문자열을 절대 노출하지 않는다.
 */
export function extractQaFromCallLogCsv({ headers, records, meta = {} }) {
  const headerList = Array.isArray(headers) ? headers.filter(Boolean) : [];
  const hasSummary = headerList.includes("상담요약");
  const hasTitle = headerList.includes("상담제목");
  if (!hasSummary && !hasTitle) {
    throw new Error("CSV 헤더 오류: 필수 컬럼('상담요약' 또는 '상담제목')이 없습니다.");
  }

  const droppedSensitiveColumns = [];
  let droppedUnknownColumnCount = 0;
  for (const h of headerList) {
    if (CALL_LOG_ALLOWED_COLUMNS.has(h)) continue;
    if (KNOWN_SENSITIVE_COLUMNS.has(h)) {
      if (!droppedSensitiveColumns.includes(h)) droppedSensitiveColumns.push(h);
    } else {
      droppedUnknownColumnCount++;
    }
  }

  const callLogCoverage = {
    totalRows: records.length,
    emptyRowsSkipped: meta.emptyRowsSkipped || 0,
    columnMismatchRowsSkipped: meta.columnMismatchRows || 0,
    duplicateHeadersCount: meta.duplicateHeadersCount || 0,
    droppedSensitiveColumns,
    droppedUnknownColumnCount,
    includedRows: 0,
    skippedEmptySummary: 0,
    skippedTooShort: 0,
    caregiverRecruitmentRows: 0,
    byRoute: {},
    byArsMenu: {},
  };

  const candidates = [];

  for (const rec of records) {
    const route = rec["경로"] || "";
    const ars = rec["ARS메뉴"] || "";
    const safeRoute = safeBucketLabel(route);
    const safeArs = safeBucketLabel(ars);
    if (safeRoute) callLogCoverage.byRoute[safeRoute] = (callLogCoverage.byRoute[safeRoute] || 0) + 1;
    if (safeArs) callLogCoverage.byArsMenu[safeArs] = (callLogCoverage.byArsMenu[safeArs] || 0) + 1;

    const rawTitle = (rec["상담제목"] || "").trim();
    const rawSummary = (rec["상담요약"] || "").trim();
    const rawKeywords = (rec["키워드"] || "").trim();
    const types = [rec["문의유형1"], rec["문의유형2"], rec["문의유형3"]]
      .map((t) => String(t || "").trim())
      .filter(Boolean);

    if (!rawSummary && !rawTitle) {
      callLogCoverage.skippedEmptySummary++;
      continue;
    }
    if (rawSummary.length < 10) {
      callLogCoverage.skippedTooShort++;
      continue;
    }

    const tRed = redactPiiLocal(rawTitle);
    const sRed = redactPiiLocal(rawSummary);
    const kRed = redactPiiLocal(rawKeywords);
    const typeRed = types.map((t) => redactPiiLocal(t));

    const totalRedacted =
      tRed.count +
      sRed.count +
      kRed.count +
      typeRed.reduce((acc, r) => acc + r.count, 0);
    const redactedTypes = Array.from(
      new Set([
        ...tRed.types,
        ...sRed.types,
        ...kRed.types,
        ...typeRed.flatMap((r) => r.types),
      ])
    );

    const safeAnswer = sanitizeRiskyClaims(sRed.text);
    const routePrefix = route ? `[${redactPiiLocal(route).text}] ` : "";
    const titleText = tRed.text || buildTitle(sRed.text);
    const questionParts = [
      ...typeRed.map((r) => r.text).filter(Boolean),
      tRed.text,
      kRed.text,
    ].filter(Boolean);
    const questionText = questionParts.join(" · ") || titleText;

    const category = guessCategory(`${route} ${questionText} ${safeAnswer.text}`);
    if (safeAnswer.flags.includes("caregiver_recruitment") || /간병인\s*등록/.test(titleText)) {
      callLogCoverage.caregiverRecruitmentRows++;
      if (!safeAnswer.flags.includes("caregiver_recruitment")) {
        safeAnswer.flags.push("caregiver_recruitment");
      }
    }

    candidates.push({
      category,
      suggestedTitle: clampText(`${routePrefix}${titleText}`, INGEST_LIMITS.suggestedTitle),
      suggestedQuestion: clampText(questionText, INGEST_LIMITS.suggestedQuestion),
      suggestedAnswer: safeAnswer.text,
      redactedCount: totalRedacted,
      redactedTypes,
      reviewFlags: safeAnswer.flags,
      frequency: 1,
      sourceKind: "call_log",
      approvalStatus: "unapproved_local_review_only",
      ingestAllowed: false,
      mayContainSensitiveInfo: true,
    });
    callLogCoverage.includedRows++;
  }

  return { candidates, callLogCoverage };
}

const CALL_LOG_DISGUISED_KEYS = new Set([
  "상담요약",
  "상담제목",
  "통화로그",
  "전화번호",
  "회원이름",
  "생년월일",
  "상담원",
]);

function hasCallLogSchemaKeys(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return false;
  return Object.keys(obj).some((k) => {
    const norm = String(k || "").replace(/^\uFEFF/, "").normalize("NFKC").replace(/[\s_]+/g, "");
    return CALL_LOG_DISGUISED_KEYS.has(norm);
  });
}

const FORBIDDEN_ENVELOPE_KEYS = new Set([
  "batches",
  "candidatesPreview",
  "localReviewItems",
  "callLogCoverage",
  "suggestedTitle",
  "suggestedQuestion",
  "suggestedAnswer",
]);

function isLegacyOrReviewEnvelope(parsed) {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return false;
  if (
    parsed.sourceKind === "call_log" ||
    parsed.sourceKind === "call_log_json" ||
    parsed.approvalStatus === "unapproved_local_review_only" ||
    parsed.ingestAllowed === false ||
    parsed.mayContainSensitiveInfo === true
  ) {
    return true;
  }
  if (parsed.stats?.callLogCoverage || parsed.stats?.inputKind === "call_log") {
    return true;
  }
  return Object.keys(parsed).some((k) => FORBIDDEN_ENVELOPE_KEYS.has(k));
}

function isStrictSlackMessage(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return false;
  if (isTaintedUnapproved(obj) || hasCallLogSchemaKeys(obj)) return false;
  if (
    "suggestedTitle" in obj ||
    "suggestedQuestion" in obj ||
    "suggestedAnswer" in obj ||
    "items" in obj ||
    "batches" in obj ||
    "candidatesPreview" in obj
  ) {
    return false;
  }
  // Real Slack export messages carry numeric-string `ts` and at least one standard Slack field
  const hasSlackTs = typeof obj.ts === "string" && /^\d+(?:\.\d+)?$/.test(obj.ts.trim());
  const hasSlackBody =
    typeof obj.text === "string" ||
    Array.isArray(obj.blocks) ||
    Array.isArray(obj.attachments) ||
    Array.isArray(obj.files) ||
    typeof obj.subtype === "string" ||
    obj.type === "message";
  return hasSlackTs && hasSlackBody;
}

function classifyJsonPayload(parsed) {
  if (isLegacyOrReviewEnvelope(parsed)) {
    return "call_log_json";
  }

  const isTopArray = Array.isArray(parsed);
  const isMessagesObj =
    !isTopArray &&
    parsed &&
    typeof parsed === "object" &&
    Array.isArray(parsed.messages);

  if (!isTopArray && !isMessagesObj) {
    return "unknown_json";
  }

  const list = isTopArray ? parsed : parsed.messages;
  if (
    list.some(
      (item) =>
        item &&
        typeof item === "object" &&
        (item.sourceKind === "call_log" ||
          item.sourceKind === "call_log_json" ||
          item.approvalStatus === "unapproved_local_review_only" ||
          item.ingestAllowed === false ||
          hasCallLogSchemaKeys(item))
    )
  ) {
    return "call_log_json";
  }

  // Strict allowlist: every element must look like a real Slack message object
  if (list.length > 0 && !list.every(isStrictSlackMessage)) {
    return "unknown_json";
  }
  return "slack_export";
}

/**
 * 입력 경로의 종류를 사전 판별해 혼합 입력·구버전/위장/알 수 없는 JSON을 작업 시작 전에 차단한다.
 * (파일 본문은 오류가 나도 절대 노출하지 않음)
 */
export async function detectInputKind(inputPath) {
  const abs = path.resolve(inputPath);
  const stat = await fs.stat(abs);
  if (stat.isFile()) {
    if (/\.(?:csv|tsv|xlsx|xls)$/i.test(abs)) {
      if (!/\.csv$/i.test(abs)) {
        throw new Error("지원하지 않는 스프레드시트 형식입니다. CSV UTF-8(.csv)로 저장 후 로컬 오프라인으로 실행하세요.");
      }
      return { kind: "call_log", csvFiles: [abs], jsonFiles: [] };
    }
    if (/\.json$/i.test(abs)) {
      const raw = (await fs.readFile(abs, "utf8")).replace(/^\uFEFF/, "");
      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch {
        throw new Error("JSON 파일 파싱 오류입니다. 파일 형식을 확인하세요.");
      }
      const cls = classifyJsonPayload(parsed);
      if (cls === "unknown_json") {
        throw new Error(
          "알 수 없는 JSON 구조 차단: 공식 Slack Export JSON 형식으로 확인되지 않아 작업을 시작하지 않았습니다."
        );
      }
      return { kind: cls, csvFiles: [], jsonFiles: [abs] };
    }
    throw new Error("지원하지 않는 입력 파일 형식입니다. Slack JSON(.json) 또는 통화로그 CSV(.csv)를 지정하세요.");
  }

  if (stat.isDirectory()) {
    const csvFiles = [];
    const jsonFiles = [];
    const otherSheetFiles = [];
    const walk = async (dir) => {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      for (const e of entries) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) await walk(full);
        else if (e.isFile()) {
          if (/\.csv$/i.test(e.name)) csvFiles.push(full);
          else if (/\.(?:tsv|xlsx|xls)$/i.test(e.name)) otherSheetFiles.push(full);
          else if (/\.json$/i.test(e.name) && !/^(?:users|channels|groups|integration_logs)\.json$/i.test(e.name)) {
            jsonFiles.push(full);
          }
        }
      }
    };
    await walk(abs);
    if (otherSheetFiles.length > 0) {
      throw new Error("혼합/미지원 스프레드시트 파일이 디렉터리에 포함되어 있습니다. 콜로그는 별도 폴더의 .csv 파일만 오프라인으로 실행하세요.");
    }
    if (csvFiles.length > 0 && jsonFiles.length > 0) {
      throw new Error("혼합 입력 차단: 디렉터리 안에 Slack JSON과 콜로그 CSV가 함께 있어 작업을 시작하지 않았습니다.");
    }
    if (csvFiles.length > 0) {
      return { kind: "call_log", csvFiles: csvFiles.sort(), jsonFiles: [] };
    }
    // Check EVERY JSON file inside directory with strict fail-closed allowlist
    for (const jf of jsonFiles) {
      const raw = (await fs.readFile(jf, "utf8")).replace(/^\uFEFF/, "");
      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch {
        throw new Error("JSON 파일 파싱 오류입니다. 파일 형식을 확인하세요.");
      }
      const cls = classifyJsonPayload(parsed);
      if (cls === "unknown_json") {
        throw new Error(
          "알 수 없는 JSON 구조 차단: 디렉터리 내 파일 중 공식 Slack Export JSON 형식이 아닌 파일이 있어 작업을 시작하지 않았습니다."
        );
      }
      if (cls === "call_log_json") {
        if (jsonFiles.length > 1) {
          throw new Error("혼합 입력 차단: 디렉터리 안에 콜로그/미승인/구버전 출력 JSON이 섞여 있어 작업을 시작하지 않았습니다.");
        }
        return { kind: "call_log_json", csvFiles: [], jsonFiles: [jf] };
      }
    }
    return { kind: "slack_export", csvFiles: [], jsonFiles: jsonFiles.sort() };
  }

  throw new Error("유효한 파일 또는 디렉터리 경로가 아닙니다.");
}

function isTaintedUnapproved(item) {
  return (
    !item ||
    typeof item !== "object" ||
    item.sourceKind === "call_log" ||
    item.sourceKind === "call_log_json" ||
    item.approvalStatus === "unapproved_local_review_only" ||
    item.ingestAllowed === false ||
    item.mayContainSensitiveInfo === true
  );
}

function assertNoCallLogForNetwork(items, targetLabel) {
  if ((Array.isArray(items) ? items : []).some((it) => isTaintedUnapproved(it))) {
    throw new Error(`콜로그/미승인·민감정보 포함 가능 자료는 ${targetLabel}로 전달할 수 없습니다.`);
  }
}

/**
 * 로컬 CSV 파일 또는 디렉터리(.csv) 읽기
 */
export async function loadCallLogCsv(inputPath) {
  const abs = path.resolve(inputPath);
  const stat = await fs.stat(abs);
  const files = [];

  if (stat.isFile()) {
    files.push(abs);
  } else if (stat.isDirectory()) {
    const entries = await fs.readdir(abs, { withFileTypes: true });
    for (const e of entries) {
      if (e.isFile() && /\.csv$/i.test(e.name)) {
        files.push(path.join(abs, e.name));
      }
    }
  }
  files.sort();

  const headerSet = new Set();
  const records = [];
  const meta = { duplicateHeadersCount: 0, columnMismatchRows: 0, emptyRowsSkipped: 0 };
  for (const f of files) {
    const raw = await fs.readFile(f, "utf8");
    const parsed = parseCsv(raw);
    for (const h of parsed.headers) headerSet.add(h);
    for (const r of parsed.records) records.push(r);
    meta.duplicateHeadersCount += parsed.meta?.duplicateHeadersCount || 0;
    meta.columnMismatchRows += parsed.meta?.columnMismatchRows || 0;
    meta.emptyRowsSkipped += parsed.meta?.emptyRowsSkipped || 0;
  }
  return { files, headers: Array.from(headerSet), records, meta };
}

export const READ_ONLY_SLACK_METHODS = new Set([
  "conversations.history",
  "conversations.replies",
]);

export const MASKING_LIMITATIONS = [
  "공백·한글로 풀어쓴 전화번호(예: 공일공...)는 정규식으로 완전히 제거되지 않을 수 있음",
  "호칭·라벨 없는 이름이나 별칭, 병원 약칭은 남을 수 있음",
  "비정형 보험 증권·사고번호 및 구술형 병명·증상 맥락은 수동 검수 필수",
  "blocks/attachments/files 내부 텍스트는 현재 자동 추출하지 않음(감지 및 건수 보고만 수행)",
];

/**
 * 개별 Slack 메시지의 본문 컨테이너(text / blocks / attachments / files) 지원 여부를 판별한다.
 * 민감 내용은 반환하지 않고 구조 플래그만 반환한다.
 */
export function inspectMessageContent(m) {
  const hasText = typeof m?.text === "string" && m.text.trim().length > 0;
  const hasBlocks = Array.isArray(m?.blocks) && m.blocks.length > 0;
  const hasAttachments = Array.isArray(m?.attachments) && m.attachments.length > 0;
  const hasFiles = Array.isArray(m?.files) && m.files.length > 0;

  const unsupportedReasons = [];
  if (hasBlocks) unsupportedReasons.push("blocks_unparsed");
  if (hasAttachments) unsupportedReasons.push("attachments_unparsed");
  if (hasFiles) unsupportedReasons.push("files_unparsed");
  if (!hasText) unsupportedReasons.push("missing_text");

  let mode = "empty";
  if (hasText && (hasBlocks || hasAttachments || hasFiles)) mode = "text_and_structured";
  else if (hasText) mode = "text_only";
  else if (hasBlocks || hasAttachments) mode = "structured_only";
  else if (hasFiles) mode = "file_only";

  return { hasText, hasBlocks, hasAttachments, hasFiles, mode, unsupportedReasons };
}

/**
 * Slack 메시지 배열을 분석하고 text 기반 메시지를 스레드(thread_ts || ts) 단위로 묶는다.
 * blocks/attachments/files 등 미지원 컨테이너 건수는 절대 숨기지 않고 coverage에 집계한다.
 */
export function analyzeAndGroupMessages(messages, { minTimestampSec = 0 } = {}) {
  const coverage = {
    totalMessagesRead: 0,
    ignoredSystemMessages: 0,
    filteredByDate: 0,
    deduplicatedMessages: 0,
    textMessagesIncluded: 0,
    messagesWithBlocks: 0,
    messagesWithAttachments: 0,
    messagesWithFiles: 0,
    textAndStructuredMessages: 0,
    skippedStructuredOnlyMessages: 0,
    skippedFileOnlyMessages: 0,
    skippedEmptyMessages: 0,
  };

  const seenTs = new Set();
  const valid = [];

  for (const m of Array.isArray(messages) ? messages : []) {
    if (!m || typeof m !== "object") continue;
    coverage.totalMessagesRead++;

    if (m.subtype && IGNORED_SUBTYPES.has(m.subtype)) {
      coverage.ignoredSystemMessages++;
      continue;
    }

    const tsKey = m.ts ? String(m.ts) : "";
    if (tsKey) {
      if (seenTs.has(tsKey)) {
        coverage.deduplicatedMessages++;
        continue;
      }
      seenTs.add(tsKey);
    }

    const tsNum = Number(m.ts || 0);
    if (minTimestampSec && tsNum && tsNum < minTimestampSec) {
      coverage.filteredByDate++;
      continue;
    }

    const info = inspectMessageContent(m);
    if (info.hasBlocks) coverage.messagesWithBlocks++;
    if (info.hasAttachments) coverage.messagesWithAttachments++;
    if (info.hasFiles) coverage.messagesWithFiles++;

    if (info.mode === "text_only" || info.mode === "text_and_structured") {
      if (info.mode === "text_and_structured") coverage.textAndStructuredMessages++;
      coverage.textMessagesIncluded++;
      valid.push({ ...m, _contentMode: info.mode, _unsupportedReasons: info.unsupportedReasons });
    } else if (info.mode === "structured_only") {
      coverage.skippedStructuredOnlyMessages++;
    } else if (info.mode === "file_only") {
      coverage.skippedFileOnlyMessages++;
    } else {
      coverage.skippedEmptyMessages++;
    }
  }

  const byThread = new Map();
  for (const m of valid) {
    const key = String(m.thread_ts || m.ts || "");
    if (!key) continue;
    if (!byThread.has(key)) byThread.set(key, []);
    byThread.get(key).push(m);
  }

  const threads = Array.from(byThread.entries())
    .map(([threadTs, msgs]) => {
      const sorted = [...msgs].sort((a, b) => Number(a.ts || 0) - Number(b.ts || 0));
      return {
        threadTs,
        messages: sorted,
        messageCount: sorted.length,
        oldestTs: Number(sorted[0]?.ts || 0),
        latestTs: Number(sorted[sorted.length - 1]?.ts || 0),
      };
    })
    .sort((a, b) => a.oldestTs - b.oldestTs);

  return { threads, coverage };
}

/**
 * Slack 메시지 배열을 스레드(thread_ts || ts) 단위로 묶는다. (하위 호환 래퍼)
 */
export function groupMessagesIntoThreads(messages, options = {}) {
  return analyzeAndGroupMessages(messages, options).threads;
}

/**
 * Slack Export JSON 파일 또는 디렉터리(날짜별 .json 파일들)를 읽는다.
 */
export async function loadSlackExport(inputPath) {
  const abs = path.resolve(inputPath);
  const stat = await fs.stat(abs);
  const files = [];

  if (stat.isFile()) {
    files.push(abs);
  } else if (stat.isDirectory()) {
    const collect = async (dir) => {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      for (const e of entries) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) await collect(full);
        else if (e.isFile() && /\.json$/i.test(e.name) && !/^(?:users|channels|groups|integration_logs)\.json$/i.test(e.name)) {
          files.push(full);
        }
      }
    };
    await collect(abs);
  }

  files.sort();
  const messages = [];
  for (const f of files) {
    const raw = (await fs.readFile(f, "utf8")).replace(/^\uFEFF/, "");
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.messages)
      ? parsed.messages
      : [];
    for (const m of list) {
      if (m && typeof m === "object") messages.push(m);
    }
  }
  return { files, messages };
}

/**
 * Slack Web API (읽기 전용: conversations.history + conversations.replies) 로 스레드 수집.
 * 주의: --from-api 및 --allow-slack-api 가 함께 명시된 경우에만 호출하며,
 * 토큰이나 실제 메시지 원문은 오류 메시지에 절대 포함하지 않는다.
 */
export async function fetchSlackThreadsFromApi({
  token,
  channelId,
  oldest,
  latest,
  maxPages = 10,
  maxReplyPages = 5,
  maxMessages = 2000,
  maxRetries = 1,
  sleepImpl = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  fetchImpl = fetch,
}) {
  if (!token || !String(token).trim()) {
    throw new Error("SLACK_BOT_TOKEN이 설정되지 않았습니다.");
  }
  const cleanChannel = String(channelId || "").trim();
  if (!cleanChannel) throw new Error("--channel <채널ID>가 필요합니다.");
  if (!/^[CGD][A-Z0-9]{2,32}$/i.test(cleanChannel)) {
    throw new Error("유효하지 않은 Slack 채널 ID 형식입니다.");
  }
  if (!Number.isInteger(maxMessages) || maxMessages < 1) {
    throw new Error("--max-messages는 1 이상의 정수여야 합니다.");
  }

  const formatSlackError = (method, errCode, needed) => {
    if (errCode === "missing_scope") {
      return `Slack API 권한 부족 (${method}: missing_scope${needed ? `, needed=${needed}` : ""})`;
    }
    if (errCode === "not_in_channel") {
      return `Slack 봇이 해당 채널에 초대되지 않았습니다 (${method}: not_in_channel)`;
    }
    if (errCode === "channel_not_found") {
      return `Slack 채널을 찾을 수 없습니다 (${method}: channel_not_found)`;
    }
    if (errCode === "invalid_auth" || errCode === "not_authed" || errCode === "token_revoked" || errCode === "account_inactive") {
      return `Slack 인증 실패 (${method}: ${errCode})`;
    }
    if (errCode === "ratelimited") {
      return `Slack API 요청 한도 초과 (${method}: ratelimited)`;
    }
    return `Slack API 오류 (${method}: ${errCode || "unknown"})`;
  };

  const callSlack = async (method, params) => {
    if (!READ_ONLY_SLACK_METHODS.has(method)) {
      throw new Error(`허용되지 않은 Slack API 메서드입니다: ${method}`);
    }
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
    }

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      let res;
      try {
        res = await fetchImpl(`https://slack.com/api/${method}?${qs.toString()}`, {
          method: "GET",
          headers: { Authorization: `Bearer ${String(token).trim()}` },
          signal: AbortSignal.timeout(15000),
        });
      } catch {
        throw new Error(`Slack API 네트워크 오류 (${method}: request_failed)`);
      }

      if (res.status === 429) {
        const retryAfterSec = Math.max(0, Number(res.headers?.get?.("retry-after") || 0));
        if (attempt < maxRetries) {
          await sleepImpl(Math.min(retryAfterSec || 1, 5) * 1000);
          continue;
        }
        throw new Error(
          `Slack API 요청 한도 초과 (${method}: HTTP 429${retryAfterSec ? `, retry_after=${retryAfterSec}s` : ""})`
        );
      }

      if (!res.ok) {
        throw new Error(`Slack API HTTP 오류 (${method}: ${res.status})`);
      }

      let data;
      try {
        data = await res.json();
      } catch {
        throw new Error(`Slack API 응답 파싱 오류 (${method}: invalid_json)`);
      }

      if (!data?.ok) {
        if (data?.error === "ratelimited" && attempt < maxRetries) {
          await sleepImpl(1000);
          continue;
        }
        throw new Error(formatSlackError(method, data?.error, data?.needed));
      }
      return data;
    }
    throw new Error(`Slack API 오류 (${method}: retries_exhausted)`);
  };

  const apiCoverage = {
    maxMessages,
    rawMessagesReceived: 0,
    uniqueMessagesStored: 0,
    duplicateMessagesSkipped: 0,
    overshootDroppedMessages: 0,
    historyPagesFetched: 0,
    replyRequestsFetched: 0,
    truncatedHistory: false,
    historyMessagesSkippedDueToCap: 0,
    truncatedReplyThreads: 0,
    failedReplyThreads: 0,
    incompleteReplyThreads: 0,
    repliesSkippedDueToCap: 0,
    partialReplyThreads: 0,
    messageCapReached: false,
  };

  const byTs = new Map();
  const pushMsg = (m) => {
    if (!m || typeof m !== "object") return false;
    const key = m.ts ? String(m.ts) : "";
    if (key) {
      if (byTs.has(key)) {
        apiCoverage.duplicateMessagesSkipped++;
        return false;
      }
      byTs.set(key, m);
      return true;
    }
    byTs.set(`noid_${byTs.size}`, m);
    return true;
  };

  const getRemaining = () => Math.max(0, maxMessages - apiCoverage.rawMessagesReceived);

  let cursor = "";
  let page = 0;
  let stoppedByCap = false;

  for (; page < maxPages; page++) {
    const remainingForHistory = getRemaining();
    if (remainingForHistory <= 0) {
      apiCoverage.messageCapReached = true;
      apiCoverage.truncatedHistory = true;
      stoppedByCap = true;
      break;
    }

    const pageLimit = Math.min(200, remainingForHistory);
    const data = await callSlack("conversations.history", {
      channel: cleanChannel,
      limit: pageLimit,
      oldest,
      latest,
      cursor,
    });
    apiCoverage.historyPagesFetched++;

    const rawHistoryMsgs = Array.isArray(data.messages) ? data.messages : [];
    let historyMsgs = rawHistoryMsgs;
    if (rawHistoryMsgs.length > remainingForHistory) {
      apiCoverage.overshootDroppedMessages += rawHistoryMsgs.length - remainingForHistory;
      historyMsgs = rawHistoryMsgs.slice(0, remainingForHistory);
      apiCoverage.messageCapReached = true;
      apiCoverage.truncatedHistory = true;
      stoppedByCap = true;
    }

    // Consume history page slots immediately so remaining budget is exact for replies
    apiCoverage.rawMessagesReceived += historyMsgs.length;
    for (const m of historyMsgs) {
      pushMsg(m);
    }

    for (const m of historyMsgs) {
      if (!((m.reply_count || 0) > 0 && m.ts)) continue;

      let rCursor = "";
      let fetchedReplyCount = 0;
      let threadFailed = false;
      let threadCapped = false;
      let threadOvershoot = false;

      if (getRemaining() <= 0) {
        apiCoverage.repliesSkippedDueToCap++;
        apiCoverage.partialReplyThreads++;
        apiCoverage.messageCapReached = true;
        stoppedByCap = true;
        continue;
      }

      for (let rPage = 0; rPage < maxReplyPages; rPage++) {
        const remainingForReply = getRemaining();
        if (remainingForReply <= 0) {
          threadCapped = true;
          apiCoverage.messageCapReached = true;
          stoppedByCap = true;
          break;
        }

        const replyLimit = Math.min(200, remainingForReply);
        let replies;
        try {
          replies = await callSlack("conversations.replies", {
            channel: cleanChannel,
            ts: m.ts,
            limit: replyLimit,
            cursor: rCursor,
          });
          apiCoverage.replyRequestsFetched++;
        } catch {
          apiCoverage.failedReplyThreads++;
          threadFailed = true;
          break;
        }

        const rawReplyMsgs = Array.isArray(replies.messages) ? replies.messages : [];
        let replyMsgs = rawReplyMsgs;
        if (rawReplyMsgs.length > remainingForReply) {
          apiCoverage.overshootDroppedMessages += rawReplyMsgs.length - remainingForReply;
          replyMsgs = rawReplyMsgs.slice(0, remainingForReply);
          threadOvershoot = true;
          threadCapped = true;
          apiCoverage.messageCapReached = true;
          stoppedByCap = true;
        }

        apiCoverage.rawMessagesReceived += replyMsgs.length;
        for (const rm of replyMsgs) {
          const isRootDup = rm.ts === m.ts;
          const added = pushMsg(rm);
          if (!isRootDup && added) {
            fetchedReplyCount++;
          }
        }

        rCursor = replies.response_metadata?.next_cursor || "";
        if (threadOvershoot || !rCursor) break;
      }

      const threadTruncated = !threadFailed && Boolean(rCursor) && !threadCapped;
      const threadIncomplete = !threadFailed && fetchedReplyCount < Number(m.reply_count || 0);
      if (threadTruncated) apiCoverage.truncatedReplyThreads++;
      if (threadIncomplete) apiCoverage.incompleteReplyThreads++;
      if (threadFailed || threadTruncated || threadIncomplete || threadCapped) {
        apiCoverage.partialReplyThreads++;
      }
      if (getRemaining() <= 0) {
        apiCoverage.messageCapReached = true;
        stoppedByCap = true;
      }
    }

    cursor = data.response_metadata?.next_cursor || "";
    if (!cursor) break;
    if (stoppedByCap || getRemaining() <= 0) {
      apiCoverage.messageCapReached = true;
      apiCoverage.truncatedHistory = true;
      break;
    }
  }
  if (cursor) {
    apiCoverage.truncatedHistory = true;
  }

  apiCoverage.uniqueMessagesStored = byTs.size;
  const { threads, coverage } = analyzeAndGroupMessages(Array.from(byTs.values()));
  return { threads, coverage, apiCoverage };
}

/**
 * 스레드 1개 → 마스킹된 Q&A 후보 추출 (로컬 휴리스틱, 외부 API 호출 없음)
 */
export function extractQaFromThread(thread) {
  const msgs = thread?.messages || [];
  if (!msgs.length) return [];

  let totalRedacted = 0;
  const redactedTypes = new Set();
  const cleanMsgs = msgs
    .map((m) => {
      const r = redactPiiLocal(m.text);
      totalRedacted += r.count;
      r.types.forEach((t) => redactedTypes.add(t));
      return {
        text: r.text,
        user: m.user || "",
        ts: m.ts || "",
      };
    })
    .filter((m) => m.text.length >= 2);

  if (!cleanMsgs.length) return [];

  const combined = cleanMsgs.map((m) => m.text).join("\n\n");
  const candidates = [];

  // Pattern 1: Explicit Q:/질문:/보호자:/고객: + A:/답변:/상담원: blocks
  const explicitBlocks = combined.split(/\n\s*\n+/);
  let matchedExplicit = false;
  for (const blk of explicitBlocks) {
    const parts = blk.split(/\n\s*(?:답변|A|상담원)\s*[:：]\s*/i);
    if (parts.length >= 2) {
      const qRaw = parts[0].replace(/^(?:질문|Q|고객|보호자)\s*[:：]\s*/i, "").trim();
      const aRaw = parts.slice(1).join(" ").trim();
      if (qRaw.length >= 4 && aRaw.length >= 6) {
        matchedExplicit = true;
        const safe = sanitizeRiskyClaims(aRaw);
        candidates.push({
          category: guessCategory(`${qRaw} ${safe.text}`),
          suggestedTitle: buildTitle(qRaw),
          suggestedQuestion: qRaw,
          suggestedAnswer: safe.text,
          redactedCount: totalRedacted,
          redactedTypes: Array.from(redactedTypes),
          reviewFlags: safe.flags,
          threadTs: thread.threadTs,
          frequency: 1,
        });
      }
    }
  }

  // Pattern 2: Conversational thread (1st message = question, rest = agent reply)
  if (!matchedExplicit && cleanMsgs.length >= 2) {
    const qRaw = cleanMsgs[0].text.replace(/^(?:질문|Q|고객|보호자)\s*[:：]\s*/i, "").trim();
    const aRaw = cleanMsgs
      .slice(1)
      .map((m) => m.text.replace(/^(?:답변|A|상담원)\s*[:：]\s*/i, "").trim())
      .join(" ")
      .trim();
    if (qRaw.length >= 4 && aRaw.length >= 6) {
      const safe = sanitizeRiskyClaims(aRaw);
      candidates.push({
        category: guessCategory(`${qRaw} ${safe.text}`),
        suggestedTitle: buildTitle(qRaw),
        suggestedQuestion: qRaw,
        suggestedAnswer: safe.text,
        redactedCount: totalRedacted,
        redactedTypes: Array.from(redactedTypes),
        reviewFlags: safe.flags,
        threadTs: thread.threadTs,
        frequency: 1,
      });
    }
  }

  // Pattern 3: Single long message with inline "질문: ... 답변: ..."
  if (!matchedExplicit && cleanMsgs.length === 1) {
    const single = cleanMsgs[0].text;
    const inlineSplit = single.split(/\s*(?:답변|A|상담원)\s*[:：]\s*/i);
    if (inlineSplit.length >= 2) {
      const qRaw = inlineSplit[0].replace(/^(?:질문|Q|고객|보호자)\s*[:：]\s*/i, "").trim();
      const aRaw = inlineSplit.slice(1).join(" ").trim();
      if (qRaw.length >= 4 && aRaw.length >= 6) {
        const safe = sanitizeRiskyClaims(aRaw);
        candidates.push({
          category: guessCategory(`${qRaw} ${safe.text}`),
          suggestedTitle: buildTitle(qRaw),
          suggestedQuestion: qRaw,
          suggestedAnswer: safe.text,
          redactedCount: totalRedacted,
          redactedTypes: Array.from(redactedTypes),
          reviewFlags: safe.flags,
          threadTs: thread.threadTs,
          frequency: 1,
        });
      }
    }
  }

  return candidates;
}

function buildTitle(question) {
  const cleaned = String(question || "")
    .replace(/\[[^\]]+삭제\]|\[대상자\]|\[상담원\]|\[링크[^\]]*\]/g, "")
    .replace(/[\s,·/|]+$/g, "")
    .replace(/[?.!]+$/g, "")
    .replace(/\s+/g, " ")
    .replace(/\s*,\s*$/g, "")
    .trim();
  if (!cleaned) return "슬랙 추출 상담 FAQ";
  return cleaned.length > 42 ? cleaned.slice(0, 41) + "…" : cleaned;
}

function tokenizeKorean(text) {
  const normalized = String(text || "")
    .normalize("NFKC")
    .replace(/\[[^\]]+\]/g, " ")
    .replace(/[^가-힣a-zA-Z0-9\s]/g, " ")
    .toLowerCase();

  const tokens = normalized
    .split(/\s+/)
    .map((t) => t.replace(/(?:으로|에서|까지|부터|인가요|있나요|되나요|할까요|이에요|예요|해요|은|는|이|가|을|를|에|도|의|만)$/g, ""))
    .filter((t) => t.length >= 2 && !KOREAN_STOPWORDS.has(t));

  return new Set(tokens);
}

function jaccardSimilarity(setA, setB) {
  if (!setA.size || !setB.size) return 0;
  let inter = 0;
  for (const t of setA) {
    if (setB.has(t)) inter++;
  }
  const union = setA.size + setB.size - inter;
  return union === 0 ? 0 : inter / union;
}

/**
 * 유사한 Q&A 후보를 병합해 중복을 줄이고 빈도순(frequency DESC)으로 정렬한다.
 */
export function deduplicateAndMergeQa(candidates, { similarityThreshold = 0.45 } = {}) {
  const clusters = [];

  for (const c of candidates) {
    const qTokens = tokenizeKorean(c.suggestedQuestion);
    const qaTokens = tokenizeKorean(`${c.suggestedQuestion} ${c.suggestedTitle}`);

    let bestCluster = null;
    let bestScore = 0;

    for (const cl of clusters) {
      if (cl.category !== c.category) continue;
      const score = Math.max(
        jaccardSimilarity(qTokens, cl.qTokens),
        jaccardSimilarity(qaTokens, cl.qaTokens)
      );
      const exactNorm =
        cl.representative.suggestedQuestion.replace(/\s+/g, "") ===
        c.suggestedQuestion.replace(/\s+/g, "");
      if (exactNorm) {
        bestCluster = cl;
        bestScore = 1;
        break;
      }
      if (score >= similarityThreshold && score > bestScore) {
        bestScore = score;
        bestCluster = cl;
      }
    }

      if (bestCluster) {
      bestCluster.frequency += c.frequency || 1;
      bestCluster.redactedCount += c.redactedCount || 0;
      for (const f of c.reviewFlags || []) bestCluster.reviewFlags.add(f);
      for (const t of c.redactedTypes || []) bestCluster.redactedTypes.add(t);
      if (isTaintedUnapproved(c)) {
        bestCluster.sourceKind = c.sourceKind || "call_log";
        bestCluster.approvalStatus = "unapproved_local_review_only";
        bestCluster.ingestAllowed = false;
        bestCluster.mayContainSensitiveInfo = true;
      }
      if (!bestCluster.questionVariants.includes(c.suggestedQuestion)) {
        bestCluster.questionVariants.push(c.suggestedQuestion);
      }
      for (const tk of qTokens) bestCluster.qTokens.add(tk);
      for (const tk of qaTokens) bestCluster.qaTokens.add(tk);
      // Keep the cleaner/more informative answer
      if (
        c.suggestedAnswer.length > bestCluster.representative.suggestedAnswer.length &&
        c.suggestedAnswer.length <= INGEST_LIMITS.suggestedAnswer
      ) {
        bestCluster.representative.suggestedAnswer = c.suggestedAnswer;
      }
    } else {
      const tainted = c.sourceKind === "call_log" || c.ingestAllowed === false || c.mayContainSensitiveInfo === true;
      clusters.push({
        category: ALLOWED_CATEGORIES.includes(c.category) ? c.category : guessCategory(c.suggestedQuestion),
        representative: { ...c },
        qTokens: new Set(qTokens),
        qaTokens: new Set(qaTokens),
        questionVariants: [c.suggestedQuestion],
        frequency: c.frequency || 1,
        redactedCount: c.redactedCount || 0,
        redactedTypes: new Set(c.redactedTypes || []),
        reviewFlags: new Set(c.reviewFlags || []),
        sourceKind: tainted ? (c.sourceKind || "call_log") : undefined,
        approvalStatus: tainted ? "unapproved_local_review_only" : undefined,
        ingestAllowed: tainted ? false : undefined,
        mayContainSensitiveInfo: tainted ? true : undefined,
      });
    }
  }

  return clusters
    .map((cl) => {
      const uniqueQuestionText = cl.questionVariants.slice(0, 3).join(" / ");
      const base = {
        category: cl.category,
        suggestedTitle: clampText(cl.representative.suggestedTitle, INGEST_LIMITS.suggestedTitle),
        suggestedQuestion: clampText(uniqueQuestionText, INGEST_LIMITS.suggestedQuestion),
        suggestedAnswer: clampText(cl.representative.suggestedAnswer, INGEST_LIMITS.suggestedAnswer),
        frequency: cl.frequency,
        redactedCount: cl.redactedCount,
        redactedTypes: Array.from(cl.redactedTypes),
        reviewFlags: Array.from(cl.reviewFlags),
      };
      if (cl.ingestAllowed === false) {
        return {
          ...base,
          sourceKind: cl.sourceKind || "call_log",
          approvalStatus: "unapproved_local_review_only",
          ingestAllowed: false,
          mayContainSensitiveInfo: true,
        };
      }
      return base;
    })
    .sort((a, b) => b.frequency - a.frequency || b.suggestedAnswer.length - a.suggestedAnswer.length);
}

function clampText(val, maxLen) {
  const s = String(val || "").trim();
  if (s.length <= maxLen) return s;
  return s.slice(0, maxLen - 1) + "…";
}

/**
 * 선택형 OpenAI 정제 단계 (이미 로컬 마스킹된 후보만 전송).
 * --use-openai 및 --allow-openai 가 모두 명시된 경우에만 실행한다.
 */
export async function refineWithOpenAi(mergedItems, { apiKey, model = "gpt-4.1-mini", fetchImpl = fetch }) {
  assertNoCallLogForNetwork(mergedItems, "OpenAI");
  if (!apiKey?.trim()) throw new Error("OPENAI_API_KEY가 설정되지 않았습니다.");
  if (!mergedItems.length) return [];

  // Double-check masking right before external call
  const safeInput = mergedItems.slice(0, 60).map((it, idx) => ({
    idx,
    category: it.category,
    frequency: it.frequency,
    question: redactPiiLocal(it.suggestedQuestion).text,
    answer: redactPiiLocal(it.suggestedAnswer).text,
  }));

  const instructions = [
    "당신은 리본케어 고객상담 지식베이스 정제 담당자입니다.",
    "입력은 이미 1차 마스킹된 상담 Q&A 후보입니다.",
    "규칙:",
    "1. 개별 환자의 일회성 사연이 아니라, 다른 보호자도 반복해서 묻는 재사용 가능한 질문과 표준 답변만 정리하세요.",
    "2. 이름·연락처·병원명·병실·진단명·약물명·구체 주소가 남아 있으면 반드시 제거하세요.",
    "3. 특정 숫자 가격, 할인 약속, 배정 확정, 보험금 지급 보장, 독점 표현, 국적/연령 편견은 빼고 '담당자 확인 필요'로 순화하세요.",
    "4. 의미가 같은 항목은 하나로 병합하세요.",
    `5. category는 반드시 다음 중 하나만 사용하세요: ${ALLOWED_CATEGORIES.join(", ")}`,
  ].join("\n");

  const schema = {
    type: "json_schema",
    name: "slack_kb_refined",
    strict: true,
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["items"],
      properties: {
        items: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["category", "suggestedTitle", "suggestedQuestion", "suggestedAnswer"],
            properties: {
              category: { type: "string", enum: ALLOWED_CATEGORIES },
              suggestedTitle: { type: "string" },
              suggestedQuestion: { type: "string" },
              suggestedAnswer: { type: "string" },
            },
          },
        },
      },
    },
  };

  const res = await fetchImpl("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey.trim()}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(30000),
    body: JSON.stringify({
      model,
      store: false,
      instructions,
      input: JSON.stringify(safeInput),
      text: { format: schema },
    }),
  });
  if (!res.ok) throw new Error(`OpenAI 정제 API 오류 (HTTP ${res.status})`);
  const result = await res.json();
  const outText = (result.output || [])
    .filter((o) => o.type === "message")
    .flatMap((o) => o.content || [])
    .filter((c) => c.type === "output_text")
    .map((c) => c.text)
    .join("");
  const parsed = JSON.parse(outText);
  return (Array.isArray(parsed?.items) ? parsed.items : []).map((it) => {
    const q = redactPiiLocal(it.suggestedQuestion);
    const a = sanitizeRiskyClaims(redactPiiLocal(it.suggestedAnswer).text);
    const t = redactPiiLocal(it.suggestedTitle);
    return {
      category: ALLOWED_CATEGORIES.includes(it.category) ? it.category : guessCategory(`${q.text} ${a.text}`),
      suggestedTitle: clampText(t.text, INGEST_LIMITS.suggestedTitle),
      suggestedQuestion: clampText(q.text, INGEST_LIMITS.suggestedQuestion),
      suggestedAnswer: clampText(a.text, INGEST_LIMITS.suggestedAnswer),
      frequency: 1,
      redactedCount: q.count + t.count,
      redactedTypes: [],
      reviewFlags: a.flags,
    };
  });
}

export function chunkArray(arr, size = INGEST_LIMITS.maxItemsPerRequest) {
  const chunks = [];
  for (let i = 0; i < arr.length; i += size) chunks.push(arr.slice(i, i + size));
  return chunks;
}

/**
 * convex/http.ts /api/internal/slack-ingest 계약에 정확히 맞춘 페이로드 배열 생성
 */
export function buildIngestBatches(items, { sourceLabel = "#cs-상담전사", maxItems = 100 } = {}) {
  assertNoCallLogForNetwork(items, "ingest payload");
  const safeLabel = clampText(sourceLabel, INGEST_LIMITS.sourceLabel) || "#cs-상담전사";
  const strictItems = items.slice(0, maxItems).map((it) => ({
    category: ALLOWED_CATEGORIES.includes(it.category) ? it.category : "정책/금지",
    suggestedTitle: clampText(redactPiiLocal(it.suggestedTitle).text, INGEST_LIMITS.suggestedTitle),
    suggestedQuestion: clampText(redactPiiLocal(it.suggestedQuestion).text, INGEST_LIMITS.suggestedQuestion),
    suggestedAnswer: clampText(redactPiiLocal(it.suggestedAnswer).text, INGEST_LIMITS.suggestedAnswer),
  })).filter((it) => it.suggestedQuestion && it.suggestedAnswer);

  return chunkArray(strictItems, INGEST_LIMITS.maxItemsPerRequest).map((batch) => ({
    sourceLabel: safeLabel,
    items: batch,
  }));
}

export async function sendIngestBatches({ ingestUrl, token, batches, fetchImpl = fetch }) {
  if (!Array.isArray(batches)) {
    throw new Error("유효하지 않은 ingest 배치 형식입니다. 구버전 출력 전체 객체는 전송할 수 없습니다.");
  }
  for (const b of batches) {
    if (isLegacyOrReviewEnvelope(b)) {
      throw new Error("콜로그/미승인/구버전 출력 자료는 외부 ingest 엔드포인트로 전달할 수 없습니다.");
    }
    if (!b || !Array.isArray(b.items)) {
      throw new Error("유효하지 않은 ingest 배치 항목입니다.");
    }
    assertNoCallLogForNetwork(b.items, "외부 ingest 엔드포인트");
  }
  if (!ingestUrl) throw new Error("LIVON_SLACK_INGEST_URL이 설정되지 않았습니다.");
  const u = new URL(ingestUrl);
  if (u.protocol !== "https:") throw new Error("보안을 위해 HTTPS 엔드포인트만 허용합니다.");
  if (!token?.trim()) throw new Error("LIVON_SLACK_INGEST_TOKEN이 설정되지 않았습니다.");

  const results = [];
  for (let i = 0; i < batches.length; i++) {
    const res = await fetchImpl(ingestUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token.trim()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(batches[i]),
      signal: AbortSignal.timeout(15000),
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    if (!res.ok) {
      throw new Error(`Ingest 실패 (batch ${i + 1}/${batches.length}, HTTP ${res.status}): ${json?.error || "error"}`);
    }
    results.push({ batch: i + 1, status: res.status, response: json });
  }
  return results;
}

const VALUE_FLAGS = new Set([
  "--input",
  "--channel",
  "--days",
  "--source",
  "--threshold",
  "--max-items",
  "--max-messages",
  "--out",
]);

const BOOLEAN_FLAGS = new Set([
  "--help",
  "-h",
  "--from-api",
  "--allow-slack-api",
  "--use-openai",
  "--allow-openai",
  "--send",
  "--dry-run",
  "--offline",
  "--summary-only",
  "--topics-only",
]);

function parseStrictInt(flag, raw, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  if (!/^\d+$/.test(raw)) {
    throw new Error(`${flag} 값은 ${min} 이상의 정수여야 합니다.`);
  }
  const n = Number(raw);
  if (!Number.isSafeInteger(n) || n < min || n > max) {
    const rangeDesc = max === Number.MAX_SAFE_INTEGER ? `${min} 이상` : `${min}~${max}`;
    throw new Error(`${flag} 값은 ${rangeDesc} 범위의 정수여야 합니다.`);
  }
  return n;
}

function parseStrictNumber(flag, raw, { min, max }) {
  if (!/^-?\d+(?:\.\d+)?$/.test(raw)) {
    throw new Error(`${flag} 값은 숫자여야 합니다.`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new Error(`${flag} 값은 ${min}~${max} 범위여야 합니다.`);
  }
  return n;
}

export const SAFE_TOPIC_KEYWORDS = Object.freeze([
  "보험", "특약", "청구", "서류", "지원보험", "사용보험", "입원일당", "간병보험",
  "현대해상", "삼성화재", "보험사", "계약",
  "비용", "요금", "가격", "추가비용", "할증", "결제", "총액", "견적", "환불",
  "주말", "공휴일", "야간", "주간", "교대", "연장", "취소", "일정", "신청", "배정", "접수", "시간",
  "병원", "재택", "가정", "퇴원", "입원", "중증", "경증", "휠체어", "격리", "감염",
  "간병인", "요양보호사", "교육", "한국어", "소통", "교체", "경력", "자격", "등록", "구직", "협회",
  "간병일지", "리포트", "모바일", "기록", "가족",
  "장기요양", "방문요양", "식사", "이동", "위생", "체위", "돌봄",
]);

const SAFE_TOPIC_KEYWORD_SET = new Set(SAFE_TOPIC_KEYWORDS);

/**
 * 고정 도메인 키워드 화이트리스트(SAFE_TOPIC_KEYWORDS)와 고정 카테고리(ALLOWED_CATEGORIES)만 사용한다.
 * 원문에서 임의 토큰(이름·병원·병명·약물·자유어)을 절대 추출하지 않으며,
 * 저빈도(frequency < minFrequency) 클러스터는 개별 출력하지 않고 suppressed로 집계한다.
 */
export function buildTopicClusters(mergedItems, { topN = 30, minFrequency = 2 } = {}) {
  const safeMinFreq = Math.max(1, Math.floor(Number(minFrequency) || 1));
  const buckets = new Map();

  for (const item of Array.isArray(mergedItems) ? mergedItems : []) {
    const category = ALLOWED_CATEGORIES.includes(item?.category) ? item.category : "정책/금지";
    const textForMatch = `${item?.suggestedTitle || ""} ${item?.suggestedQuestion || ""}`.normalize("NFKC");
    const matchedKws = [];
    for (const kw of SAFE_TOPIC_KEYWORDS) {
      if (SAFE_TOPIC_KEYWORD_SET.has(kw) && textForMatch.includes(kw)) {
        matchedKws.push(kw);
      }
      if (matchedKws.length >= 6) break;
    }

    const freq = Math.max(1, Number(item?.frequency || 1));
    const hasFlag = Array.isArray(item?.reviewFlags) && item.reviewFlags.length > 0;
    const key = `${category}|${matchedKws.slice(0, 2).sort().join("+") || "기타"}`;

    if (!buckets.has(key)) {
      buckets.set(key, {
        category,
        frequency: 0,
        flaggedCount: 0,
        kwFreq: new Map(),
      });
    }
    const b = buckets.get(key);
    b.frequency += freq;
    if (hasFlag) b.flaggedCount += freq;
    for (const kw of matchedKws) {
      b.kwFreq.set(kw, (b.kwFreq.get(kw) || 0) + freq);
    }
  }

  const allSorted = Array.from(buckets.values()).sort((a, b) => b.frequency - a.frequency);
  const kept = [];
  let suppressedLowFrequencyClusters = 0;
  let suppressedLowFrequencyCount = 0;

  for (const b of allSorted) {
    if (b.frequency < safeMinFreq) {
      suppressedLowFrequencyClusters++;
      suppressedLowFrequencyCount += b.frequency;
      continue;
    }
    kept.push(b);
  }

  const clusters = kept.slice(0, Math.max(1, topN)).map((b, idx) => ({
    rank: idx + 1,
    category: b.category,
    frequency: b.frequency,
    keywords: Array.from(b.kwFreq.entries())
      .sort((a, b2) => b2[1] - a[1])
      .slice(0, 5)
      .map(([k]) => k),
    flaggedRatio: b.frequency > 0 ? Math.round((b.flaggedCount / b.frequency) * 100) / 100 : 0,
  }));

  return {
    clusters,
    minFrequency: safeMinFreq,
    suppressedLowFrequencyClusters,
    suppressedLowFrequencyCount,
  };
}

export function parseCliArgs(argv) {
  const opts = {
    input: "",
    fromApi: false,
    allowSlackApi: false,
    channel: "",
    days: 0,
    source: "#cs-상담전사",
    threshold: 0.45,
    maxItems: 100,
    maxMessages: 2000,
    maxMessagesRaw: undefined,
    out: "",
    useOpenAi: false,
    allowOpenAi: false,
    send: false,
    offline: false,
    summaryOnly: false,
    topicsOnly: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const token = String(argv[i] ?? "");
    if (!token.startsWith("-")) {
      throw new Error(`허용되지 않은 인자입니다: ${token}`);
    }

    const eqIdx = token.indexOf("=");
    const flag = eqIdx >= 0 ? token.slice(0, eqIdx) : token;
    const inlineValue = eqIdx >= 0 ? token.slice(eqIdx + 1) : undefined;

    if (BOOLEAN_FLAGS.has(flag)) {
      if (inlineValue !== undefined) {
        throw new Error(`값을 받지 않는 옵션입니다: ${flag}`);
      }
      if (flag === "--help" || flag === "-h") opts.help = true;
      else if (flag === "--from-api") opts.fromApi = true;
      else if (flag === "--allow-slack-api") opts.allowSlackApi = true;
      else if (flag === "--use-openai") opts.useOpenAi = true;
      else if (flag === "--allow-openai") opts.allowOpenAi = true;
      else if (flag === "--send") opts.send = true;
      else if (flag === "--dry-run") opts.send = false;
      else if (flag === "--offline") opts.offline = true;
      else if (flag === "--summary-only") opts.summaryOnly = true;
      else if (flag === "--topics-only") opts.topicsOnly = true;
      continue;
    }

    if (!VALUE_FLAGS.has(flag)) {
      throw new Error(`알 수 없는 옵션입니다: ${flag}`);
    }

    let rawVal;
    if (inlineValue !== undefined) {
      rawVal = inlineValue;
    } else {
      const next = argv[i + 1];
      if (next === undefined || String(next).startsWith("--") || String(next) === "-h") {
        throw new Error(`옵션 값이 누락되었습니다: ${flag}`);
      }
      rawVal = String(next);
      i++;
    }

    if (!rawVal.trim()) {
      throw new Error(`옵션 값이 비어 있습니다: ${flag}`);
    }

    if (flag === "--input") opts.input = rawVal;
    else if (flag === "--channel") opts.channel = rawVal;
    else if (flag === "--days") opts.days = parseStrictInt(flag, rawVal.trim(), { min: 0 });
    else if (flag === "--source") opts.source = rawVal;
    else if (flag === "--threshold") opts.threshold = parseStrictNumber(flag, rawVal.trim(), { min: 0.15, max: 0.95 });
    else if (flag === "--max-items") opts.maxItems = parseStrictInt(flag, rawVal.trim(), { min: 1, max: 500 });
    else if (flag === "--max-messages") {
      opts.maxMessagesRaw = rawVal;
      opts.maxMessages = parseStrictInt(flag, rawVal.trim(), { min: 1 });
    } else if (flag === "--out") opts.out = rawVal;
  }

  return opts;
}

export async function runPipeline(opts, env = process.env, fetchImpl = fetch) {
  if (opts.summaryOnly && opts.out) {
    throw new Error(
      "--summary-only 모드에서는 --out으로 본문 파일을 저장할 수 없습니다. 집계만 보려면 --out을 제거하세요."
    );
  }

  if (opts.topicsOnly) {
    if (opts.out) {
      throw new Error(
        "--topics-only 모드에서는 --out으로 파일을 저장할 수 없습니다. 빈도 요약만 보려면 --out을 제거하세요."
      );
    }
    const blockedFlags = [];
    if (opts.fromApi) blockedFlags.push("--from-api");
    if (opts.allowSlackApi) blockedFlags.push("--allow-slack-api");
    if (opts.useOpenAi) blockedFlags.push("--use-openai");
    if (opts.allowOpenAi) blockedFlags.push("--allow-openai");
    if (opts.send) blockedFlags.push("--send");
    if (blockedFlags.length > 0) {
      throw new Error(
        `--topics-only 모드에서는 네트워크/AI/ingest 옵션을 사용할 수 없습니다: ${blockedFlags.join(", ")}`
      );
    }
  }

  const maxMessages = opts.maxMessages === undefined ? 2000 : opts.maxMessages;
  if (!Number.isInteger(maxMessages) || maxMessages < 1) {
    throw new Error("--max-messages는 1 이상의 정수여야 합니다.");
  }

  if (opts.offline) {
    const conflicts = [];
    if (opts.fromApi) conflicts.push("--from-api");
    if (opts.allowSlackApi) conflicts.push("--allow-slack-api");
    if (opts.useOpenAi) conflicts.push("--use-openai");
    if (opts.allowOpenAi) conflicts.push("--allow-openai");
    if (opts.send) conflicts.push("--send");
    if (conflicts.length > 0) {
      throw new Error(
        `--offline 모드에서는 네트워크 옵션을 함께 사용할 수 없습니다: ${conflicts.join(", ")}`
      );
    }
  }

  if (opts.input && opts.fromApi) {
    throw new Error("혼합 입력 차단: --input과 --from-api는 함께 사용할 수 없습니다.");
  }

  // Pre-flight fail-closed check for call-log / mixed inputs BEFORE any work or network call
  let detected = null;
  if (opts.input) {
    detected = await detectInputKind(opts.input);
    if (detected.kind === "call_log_json") {
      throw new Error(
        "콜로그/미승인 JSON 입력 차단: 콜로그 및 미승인 미리보기 자료는 Slack JSON 파이프라인·OpenAI·ingest로 재처리할 수 없습니다."
      );
    }
    if (detected.kind === "call_log") {
      const blockedFlags = [];
      if (opts.fromApi) blockedFlags.push("--from-api");
      if (opts.allowSlackApi) blockedFlags.push("--allow-slack-api");
      if (opts.useOpenAi) blockedFlags.push("--use-openai");
      if (opts.allowOpenAi) blockedFlags.push("--allow-openai");
      if (opts.send) blockedFlags.push("--send");
      if (blockedFlags.length > 0) {
        throw new Error(
          `콜로그 처리 fail-closed 차단: 콜로그 입력에는 OpenAI/ingest/API 옵션을 사용할 수 없습니다 (${blockedFlags.join(", ")})`
        );
      }
    }
  }

  const isCallLogRun = detected?.kind === "call_log";
  const effectiveFetch =
    opts.offline || opts.topicsOnly || isCallLogRun
      ? async () => {
          throw new Error(
            isCallLogRun
              ? "콜로그 처리 모드에서는 모든 네트워크 호출이 원천 차단됩니다."
              : opts.topicsOnly
              ? "--topics-only 모드에서는 모든 네트워크 호출이 차단됩니다."
              : "--offline 모드에서는 모든 네트워크 호출이 차단됩니다."
          );
        }
      : fetchImpl;

  const dryRun = opts.offline || opts.topicsOnly || isCallLogRun ? true : !opts.send;
  let threads = [];
  let sourceFiles = [];
  let contentCoverage = null;
  let apiCoverage = null;
  let callLogCoverage = null;
  let rawCandidates = [];

  const minTimestampSec = opts.days > 0 ? Math.floor(Date.now() / 1000) - opts.days * 86400 : 0;

  if (opts.fromApi) {
    if (!opts.allowSlackApi) {
      throw new Error("Slack API 호출은 명시적 안전 플래그(--allow-slack-api)가 필요합니다.");
    }
    const apiRes = await fetchSlackThreadsFromApi({
      token: env.SLACK_BOT_TOKEN,
      channelId: opts.channel,
      oldest: minTimestampSec || undefined,
      maxMessages,
      fetchImpl: effectiveFetch,
    });
    threads = apiRes.threads;
    contentCoverage = apiRes.coverage;
    apiCoverage = apiRes.apiCoverage;
  } else if (opts.input) {
    if (isCallLogRun) {
      const loadedCsv = await loadCallLogCsv(opts.input);
      sourceFiles = loadedCsv.files;
      const csvRes = extractQaFromCallLogCsv({
        headers: loadedCsv.headers,
        records: loadedCsv.records,
        meta: loadedCsv.meta,
      });
      rawCandidates = csvRes.candidates;
      callLogCoverage = csvRes.callLogCoverage;
    } else {
      const loaded = await loadSlackExport(opts.input);
      sourceFiles = loaded.files;
      const grouped = analyzeAndGroupMessages(loaded.messages, { minTimestampSec });
      threads = grouped.threads;
      contentCoverage = grouped.coverage;
    }
  } else {
    throw new Error("--input <Slack JSON 또는 통화로그 CSV> 또는 --from-api --allow-slack-api --channel <ID>를 지정하세요.");
  }

  let singleMessageThreadsSkippedAsNonQa = 0;
  if (!isCallLogRun) {
    rawCandidates = threads.flatMap((t) => {
      const extracted = extractQaFromThread(t);
      if (extracted.length === 0 && t.messageCount === 1) {
        singleMessageThreadsSkippedAsNonQa++;
      }
      return extracted;
    });
  }
  let merged = deduplicateAndMergeQa(rawCandidates, { similarityThreshold: opts.threshold });

  let usedOpenAi = false;
  if (opts.useOpenAi) {
    if (!opts.allowOpenAi) {
      throw new Error("OpenAI 정제 호출은 명시적 안전 플래그(--allow-openai)가 필요합니다.");
    }
    merged = await refineWithOpenAi(merged, {
      apiKey: env.OPENAI_API_KEY,
      model: env.OPENAI_MODEL || "gpt-4.1-mini",
      fetchImpl: effectiveFetch,
    });
    usedOpenAi = true;
  }

  const batches = isCallLogRun
    ? []
    : buildIngestBatches(merged, {
        sourceLabel: opts.source,
        maxItems: opts.maxItems,
      });

  const categoryCounts = {};
  const flagCounts = {};
  const redactedTypeCounts = {};
  for (const m of merged) {
    categoryCounts[m.category] = (categoryCounts[m.category] || 0) + 1;
    for (const f of m.reviewFlags || []) flagCounts[f] = (flagCounts[f] || 0) + 1;
    for (const t of m.redactedTypes || []) redactedTypeCounts[t] = (redactedTypeCounts[t] || 0) + 1;
  }

  const topicSummary = buildTopicClusters(merged, {
    topN: Math.min(opts.maxItems || 30, 50),
    minFrequency: 2,
  });
  const topicClusters = topicSummary.clusters;

  const stats = {
    inputKind: isCallLogRun ? "call_log" : "slack",
    approvalStatus: isCallLogRun ? "unapproved_local_review_only" : "pending_human_review",
    ingestAllowed: !isCallLogRun,
    ingestPayloadExported: !isCallLogRun && batches.length > 0,
    mayContainSensitiveInfo: isCallLogRun ? true : undefined,
    dryRun,
    offline: Boolean(opts.offline),
    usedOpenAi,
    sourceFiles: sourceFiles.length,
    threadCount: threads.length,
    rawCandidateCount: rawCandidates.length,
    mergedCount: merged.length,
    singleMessageThreadsSkippedAsNonQa,
    totalRedacted: rawCandidates.reduce((s, x) => s + (x.redactedCount || 0), 0),
    flaggedCount: merged.filter((m) => m.reviewFlags?.length > 0).length,
    batchCount: batches.length,
    payloadItemCount: batches.reduce((s, b) => s + b.items.length, 0),
    topicClusterCount: topicClusters.length,
    topicMinFrequency: topicSummary.minFrequency,
    suppressedLowFrequencyClusters: topicSummary.suppressedLowFrequencyClusters,
    suppressedLowFrequencyCount: topicSummary.suppressedLowFrequencyCount,
    categoryCounts,
    flagCounts,
    redactedTypeCounts,
    contentCoverage,
    apiCoverage,
    callLogCoverage,
    maskingLimitations: MASKING_LIMITATIONS,
  };

  let sendResults = null;
  if (!dryRun && !isCallLogRun) {
    sendResults = await sendIngestBatches({
      ingestUrl: env.LIVON_SLACK_INGEST_URL,
      token: env.LIVON_SLACK_INGEST_TOKEN,
      batches,
      fetchImpl: effectiveFetch,
    });
  }

  if (opts.out) {
    await fs.mkdir(path.dirname(path.resolve(opts.out)), { recursive: true });
    if (isCallLogRun) {
      await fs.writeFile(
        path.resolve(opts.out),
        JSON.stringify(
          {
            warning:
              "미승인·로컬 검토 전용 자료입니다. 정규식 마스킹은 익명화를 보장하지 않으며 민감정보가 포함될 수 있습니다. 개별 상담 답변은 검토된 일반 FAQ가 아닙니다. 외부 AI·ingest·공유·커밋을 금지합니다.",
            sourceKind: "call_log",
            approvalStatus: "unapproved_local_review_only",
            ingestAllowed: false,
            mayContainSensitiveInfo: true,
            stats,
            topicClusters,
            localReviewItems: merged.slice(0, opts.maxItems),
          },
          null,
          2
        ),
        "utf8"
      );
    } else {
      await fs.writeFile(
        path.resolve(opts.out),
        JSON.stringify({ stats, batches, candidatesPreview: merged }, null, 2),
        "utf8"
      );
    }
  }

  return { stats, batches, merged, topicClusters, sendResults };
}

function printHelp() {
  console.log(`
사용법:
  node scripts/sync-slack-to-kb.mjs --input <Slack JSON 파일 또는 폴더> [옵션]

기본 동작:
  --dry-run (기본 ON): Ingest 전송 없이 로컬 마스킹·정제·중복병합 결과만 출력

주요 옵션:
  --input <path>        Slack Export JSON 파일 또는 날짜별 JSON 폴더
  --source <label>      검수 대기함 출처 라벨 (기본: "#cs-상담전사", 최대 80자)
  --days <n>            최근 N일치 메시지만 필터링
  --threshold <0.15~0.95> 유사 질문 병합 임계치 (기본: 0.45)
  --max-items <n>       정제 후 배치에 담을 최대 후보 수 (기본: 100, 조회량 제한 아님)
  --max-messages <n>    Slack API history+replies 전역 최대 수신 메시지 상한 (1 이상 정수, 기본: 2000)
  --out <path>          마스킹·정제 완료 JSON 미리보기 저장 경로 (--summary-only와 함께 사용 불가)
  --offline             Slack/OpenAI/ingest 등 모든 네트워크 경로 차단 (충돌 옵션 즉시 거부)
  --summary-only        터미널에 원문/마스킹 Q&A 및 제목을 출력하지 않고 집계 통계만 출력 (--out 거부)
  --topics-only         원문·답변 없이 카테고리·빈도·대표 키워드 클러스터 요약표만 출력

실연동 옵션 (명시적 opt-in 필수, --offline과 함께 사용 불가):
  --from-api --allow-slack-api --channel <ID>   Slack Web API 수집 (SLACK_BOT_TOKEN 필요)
  --use-openai --allow-openai                   1차 마스킹본 OpenAI 정제 (OPENAI_API_KEY 필요)
  --send                                        POST /api/internal/slack-ingest 실제 전송
                                                (LIVON_SLACK_INGEST_URL, LIVON_SLACK_INGEST_TOKEN 필요)
`);
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help || (!opts.input && !opts.fromApi)) {
    printHelp();
    process.exitCode = opts.help ? 0 : 1;
    return;
  }

  const { stats, batches, merged, topicClusters } = await runPipeline(opts, process.env, fetch);
  if (opts.topicsOnly) {
    const safeTopicsStats = {
      inputKind: stats.inputKind,
      approvalStatus: stats.approvalStatus,
      ingestAllowed: stats.ingestAllowed,
      dryRun: stats.dryRun,
      offline: stats.offline,
      usedOpenAi: stats.usedOpenAi,
      sourceFiles: stats.sourceFiles,
      rawCandidateCount: stats.rawCandidateCount,
      mergedCount: stats.mergedCount,
      totalRedacted: stats.totalRedacted,
      flaggedCount: stats.flaggedCount,
      topicMinFrequency: stats.topicMinFrequency,
      topicClusterCount: stats.topicClusterCount,
      suppressedLowFrequencyClusters: stats.suppressedLowFrequencyClusters,
      suppressedLowFrequencyCount: stats.suppressedLowFrequencyCount,
      categoryCounts: stats.categoryCounts,
      flagCounts: stats.flagCounts,
      redactedTypeCounts: stats.redactedTypeCounts,
      callLogRowCounts: stats.callLogCoverage
        ? {
            totalRows: stats.callLogCoverage.totalRows,
            includedRows: stats.callLogCoverage.includedRows,
            skippedEmptySummary: stats.callLogCoverage.skippedEmptySummary,
            columnMismatchRowsSkipped: stats.callLogCoverage.columnMismatchRowsSkipped,
            droppedUnknownColumnCount: stats.callLogCoverage.droppedUnknownColumnCount,
            caregiverRecruitmentRows: stats.callLogCoverage.caregiverRecruitmentRows,
          }
        : undefined,
    };
    console.log("=== sync-slack-to-kb [TOPICS-ONLY] 집계 요약 ===");
    console.log(JSON.stringify(safeTopicsStats, null, 2));
    console.log(
      `\n=== [TOPICS-ONLY] 고정 도메인 키워드 클러스터 (빈도 ${stats.topicMinFrequency}건 이상, 원문·자유어·답변·파일 미생성) ===`
    );
    for (const c of topicClusters) {
      const flagPct = c.flaggedRatio > 0 ? ` · 검수주의 ${Math.round(c.flaggedRatio * 100)}%` : "";
      console.log(
        `${String(c.rank).padStart(2, " ")}. [${c.category}] 빈도 ${c.frequency}건${flagPct} | 키워드: ${c.keywords.join(", ") || "-"}`
      );
    }
    if (stats.suppressedLowFrequencyClusters > 0) {
      console.log(
        `※ 저빈도 클러스터 ${stats.suppressedLowFrequencyClusters}개(총 ${stats.suppressedLowFrequencyCount}건)는 식별 위험 방지를 위해 개별 출력에서 제외했습니다.`
      );
    }
    return;
  }
  console.log("=== sync-slack-to-kb 실행 요약 ===");
  console.log(JSON.stringify(stats, null, 2));
  if (opts.summaryOnly) {
    console.log(
      stats.inputKind === "call_log"
        ? `\n[SUMMARY-ONLY][LOCAL-REVIEW-ONLY] 원문 및 마스킹 후보 미리보기/파일/ingest payload를 생성하지 않았습니다.`
        : `\n[SUMMARY-ONLY] 원문 및 마스킹된 Q&A 미리보기는 터미널에 출력하지 않았습니다. 전송 예정 배치 수: ${batches.length}개 (배치당 최대 ${INGEST_LIMITS.maxItemsPerRequest}건)`
    );
    return;
  }
  if (stats.inputKind === "call_log") {
    console.log(
      `\n[LOCAL-REVIEW-ONLY] 미승인·민감정보 포함 가능 자료입니다. ingest payload 내보내기 및 외부 전송은 차단되었습니다 (batchCount: 0).`
    );
    return;
  }
  if (stats.dryRun) {
    console.log("\n[DRY-RUN] 외부 전송을 수행하지 않았습니다. 정제 후보 미리보기 (상위 10건):");
    for (const [i, item] of merged.slice(0, 10).entries()) {
      const flagStr = item.reviewFlags?.length ? ` [검수주의:${item.reviewFlags.join(",")}]` : "";
      console.log(
        `${i + 1}. [${item.category}] (빈도 ${item.frequency}, PII삭제 ${item.redactedCount})${flagStr} ${item.suggestedTitle}`
      );
      console.log(`   Q: ${item.suggestedQuestion}`);
      console.log(`   A: ${item.suggestedAnswer}`);
    }
    console.log(`\n전송 예정 배치 수: ${batches.length}개 (배치당 최대 ${INGEST_LIMITS.maxItemsPerRequest}건)`);
  } else {
    console.log(`\n[SENT] 총 ${batches.length}개 배치(${stats.payloadItemCount}건) 검수 대기함 전송 완료.`);
  }
}

const isCli =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isCli) {
  main().catch((err) => {
    console.error("[ERROR]", err.message || err);
    process.exitCode = 1;
  });
}
