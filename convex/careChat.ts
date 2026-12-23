import { action, internalMutation, internalQuery, mutation, MutationCtx, query, QueryCtx } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { getKstDateParts } from "./defaults";

async function assertAdminToken(ctx: QueryCtx | MutationCtx, token: string) {
  if (!token) throw new Error("관리자 인증이 필요합니다. 다시 로그인해 주세요.");
  const doc = await ctx.db
    .query("siteSettings")
    .withIndex("by_key", (q) => q.eq("key", "adminAuth"))
    .first();
  const tokens = (doc?.data?.tokens as Array<{ token: string; expiresAt: number }>) || [];
  const now = Date.now();
  if (!tokens.some((t) => t.token === token && t.expiresAt > now)) {
    throw new Error("세션이 만료되었거나 유효하지 않습니다. 다시 로그인해 주세요.");
  }
}

export const ALLOWED_CATEGORIES = [
  "비용/견적",
  "보험/특약",
  "배정/일정",
  "병원/재택",
  "간병인/교육",
  "AI간병일지",
  "정책/금지",
];

export const ALLOWED_REASON_TAGS = [
  "비용 기준 부족",
  "보험 안내 모호",
  "주말·일정 정보 부족",
  "너무 길음·어려움",
  "상담 연결 아쉬움",
  "기타",
];

export function redactPiiText(raw: string): { text: string; count: number } {
  let count = 0;
  let text = String(raw || "").normalize("NFKC");
  const rules: Array<[RegExp, string]> = [
    [/\d{6}[-.\s]?\d{7}/g, "[주민번호삭제]"],
    [/(?:\+?82[-.\s]?|0)(?:1[016789]|2|[3-6][1-5])[-.\s)]?\d{3,4}[-.\s]?\d{4}/g, "[연락처삭제]"],
    [/01[016789]\d{7,8}/g, "[연락처삭제]"],
    [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[이메일삭제]"],
    [/\d+\s*(?:병동|호실|호\s*병실|동\s*\d+\s*호)/g, "[병실삭제]"],
    [/[가-힣]{2,10}(?:대로|로|길)\s*\d+(?:-\d+)?/g, "[주소삭제]"],
    [/(?:환자명|보호자명|성함|이름)\s*[:은는이가]?\s*[가-힣]{2,4}/g, "[이름삭제]"],
    [/[가-힣]{2,4}\s*(?:환자님?|어르신|보호자님?)/g, "[대상자]"],
    [/<@[A-Z0-9]+>/g, "[상담원]"],
  ];
  for (const [re, replacement] of rules) {
    text = text.replace(re, () => {
      count++;
      return replacement;
    });
  }
  return { text: text.trim(), count };
}

function guessCategory(text: string): string {
  const s = text.replace(/\s+/g, "");
  if (/보험|특약|삼성화재|현대해상|청구|입원일당/.test(s)) return "보험/특약";
  if (/비용|얼마|요금|가격|추가|할증|결제/.test(s)) return "비용/견적";
  if (/주말|공휴일|야간|시간|내일|급히|배정|연장|취소/.test(s)) return "배정/일정";
  if (/간병일지|리포트|모바일기록|식사기록|AI요약/.test(s)) return "AI간병일지";
  if (/요양보호사|교육|한국어|소통|국적|교체|경력/.test(s)) return "간병인/교육";
  if (/재택|가정|집에서|퇴원|병원|중증|휠체어|격리/.test(s)) return "병원/재택";
  return "정책/금지";
}

const DEFAULT_KNOWLEDGE_SEEDS = [
  {
    category: "비용/견적",
    title: "간병 비용 산정 기준",
    questionPatterns: "하루 간병비, 얼마, 가격, 요금, 추가 비용, 총액",
    approvedAnswer:
      "비용은 지역, 이용 기간, 하루 간병 시간, 필요한 도움 범위에 따라 달라집니다. 숫자 금액을 단정하지 말고 하루 기준 금액·추가 비용 조건·전체 기간 예상 금액을 상담 시 함께 확인하도록 안내하세요.",
    priority: 100,
  },
  {
    category: "배정/일정",
    title: "주말·공휴일 접수 및 운영시간",
    questionPatterns: "주말 배정, 공휴일, 24시간, 야간, 내일 간병",
    approvedAnswer:
      "일반 유료 간병 상담 신청은 주말·공휴일을 포함해 홈페이지에서 24시간 접수 가능합니다. 일반 고객센터 전화는 평일 09:00~18:00(점심 12:00~13:00, 주말·공휴일 휴무)이며, 온라인 접수와 실제 배정 시점은 다를 수 있습니다.",
    priority: 95,
  },
  {
    category: "보험/특약",
    title: "현대해상·삼성화재 간병인지원 특약 안내",
    questionPatterns: "현대해상, 삼성화재, 보험 특약, 간병인지원일당, 청구",
    approvedAnswer:
      "현대해상 간병인지원입원일당 특약 연계 서비스는 리본케어가 전담 운영하며 해당 특약 절차로 신청해야 합니다. 삼성화재 해당 특약은 이용 24시간 전까지 삼성화재 고객콜센터로 신청하며 리본케어가 배정을 담당합니다(주말·공휴일·운영시간 외 최대 48시간 소요 가능). 일반 상담으로 보험 지원은 접수되지 않으며, 독점 표현이나 보험금 지급 보장은 금지합니다.",
    priority: 95,
  },
  {
    category: "병원/재택",
    title: "병원·재택 돌봄 범위 및 격리·의료 처치 제한",
    questionPatterns: "재택 간병, 퇴원 후, 중증, 격리, 감염병, 의료 처치",
    approvedAnswer:
      "전국 병원과 재택에서 경증부터 이동·자세 변경이 필요한 중증까지 상담합니다. 감염병 등으로 격리 중인 기간에는 배정할 수 없으며, 의료 처치·진단·약물 조언은 병동 의료진이 담당합니다. 응급 상황은 즉시 119와 의료진에게 알리도록 안내합니다.",
    priority: 90,
  },
  {
    category: "간병인/교육",
    title: "간병인과 요양보호사의 차이 · 한국어 소통 확인",
    questionPatterns: "요양보호사 차이, 한국인, 한국어 소통, 교육 이력, 장기요양보험",
    approvedAnswer:
      "간병인은 돌봄 역할이고 요양보호사는 국가자격으로, 자격자가 개인 간병을 맡기도 합니다. 장기요양보험 방문요양은 인정 여부와 급여 범위 확인이 필요합니다. 한국인 희망은 전달할 수 있으나 배정은 지역·일정에 따라 미확정이며, 국적·나이로 역량을 단정하지 않습니다.",
    priority: 85,
  },
  {
    category: "AI간병일지",
    title: "모바일 AI 간병일지 제공 범위",
    questionPatterns: "AI 간병일지, 돌봄 기록, 가족 공유, 점심 식사 확인",
    approvedAnswer:
      "AI 간병일지는 간병인이 남긴 식사·활동·휴식 기록을 AI가 정리하고 담당자가 확인한 뒤, 이용 서비스와 열람 권한에 따라 환자와 보호자가 모바일에서 확인하는 기능입니다. 화면의 일지는 가상 예시이며, 실시간 감시나 의료 진단 기능을 설명하지 않습니다.",
    priority: 80,
  },
  {
    category: "정책/금지",
    title: "확약·개인정보·응대 금지 원칙",
    questionPatterns: "확정 배정, 바로 보내줘, 할인, 전화번호 입력, 환자명",
    approvedAnswer:
      "배정 완료·접수 확정·보험금 보장·일률 가격·독점 표현을 절대 사용하지 않습니다. 채팅에 이름·연락처·병명·상세 주소를 요청하지 말고, 전화 상담을 원할 때만 분리된 전용 신청서를 통해 안내합니다. 거절 시 같은 대화에서 재권유하지 않습니다.",
    priority: 100,
  },
];

// ── Public Endpoints ──

export const getPublicActiveKnowledge = query({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db
      .query("careChatKnowledge")
      .withIndex("by_isActive", (q) => q.eq("isActive", true))
      .collect();
    return rows
      .sort((a, b) => b.priority - a.priority || b.updatedAt - a.updatedAt)
      .slice(0, 100)
      .map((r) => ({
        category: r.category,
        title: r.title,
        questionPatterns: r.questionPatterns,
        approvedAnswer: r.approvedAnswer,
      }));
  },
});

export const recordAnonymousFeedback = internalMutation({
  args: {
    rating: v.union(v.literal("up"), v.literal("down")),
    reasonTag: v.optional(v.string()),
    intent: v.string(),
    sourceMode: v.union(v.literal("ai"), v.literal("local")),
    creative: v.string(),
    adLinkCode: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const safeIntent = ["match", "cost", "diary", "insurance", "contact", "general", "medical"].includes(args.intent)
      ? args.intent
      : "general";
    const safeCreative = ["direct", "weekend_feed", "weekend_story", "diary_feed", "diary_story"].includes(args.creative)
      ? args.creative
      : "direct";
    const safeReason =
      args.rating === "down" && args.reasonTag && ALLOWED_REASON_TAGS.includes(args.reasonTag)
        ? args.reasonTag
        : undefined;
    const safeAdCode = (args.adLinkCode || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, "")
      .slice(0, 32);

    const now = Date.now();
    const { dateKey } = getKstDateParts(now);
    await ctx.db.insert("careChatFeedback", {
      dateKey,
      rating: args.rating,
      reasonTag: safeReason,
      intent: safeIntent,
      sourceMode: args.sourceMode,
      creative: safeCreative,
      adLinkCode: safeAdCode || undefined,
      createdAt: now,
    });
    return { ok: true };
  },
});

export const ingestSlackCandidatesInternal = internalMutation({
  args: {
    sourceLabel: v.string(),
    items: v.array(
      v.object({
        suggestedTitle: v.optional(v.string()),
        suggestedQuestion: v.string(),
        suggestedAnswer: v.string(),
        category: v.optional(v.string()),
      })
    ),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    let inserted = 0;
    let totalRedacted = 0;
    for (const item of args.items.slice(0, 50)) {
      const qRed = redactPiiText(item.suggestedQuestion);
      const aRed = redactPiiText(item.suggestedAnswer);
      const tRed = redactPiiText(item.suggestedTitle || qRed.text.slice(0, 42));
      if (!qRed.text || !aRed.text) continue;
      const redactedCount = qRed.count + aRed.count + tRed.count;
      totalRedacted += redactedCount;
      const cat =
        item.category && ALLOWED_CATEGORIES.includes(item.category)
          ? item.category
          : guessCategory(`${qRed.text} ${aRed.text}`);
      await ctx.db.insert("careChatSlackCandidates", {
        category: cat,
        suggestedTitle: tRed.text.slice(0, 80),
        suggestedQuestion: qRed.text.slice(0, 400),
        suggestedAnswer: aRed.text.slice(0, 900),
        redactedCount,
        sourceLabel: args.sourceLabel.slice(0, 80) || "슬랙 전사 수집",
        status: "pending",
        createdAt: now,
      });
      inserted++;
    }
    return { ok: true, inserted, totalRedacted };
  },
});

// ── Admin Knowledge Base CRUD ──

export const listKnowledge = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const items = await ctx.db.query("careChatKnowledge").collect();
    return items.sort((a, b) => b.priority - a.priority || b.updatedAt - a.updatedAt);
  },
});

export const seedDefaultKnowledge = mutation({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const existing = await ctx.db.query("careChatKnowledge").collect();
    const existingTitles = new Set(existing.map((r) => r.title.trim()));
    const now = Date.now();
    let inserted = 0;
    for (const seed of DEFAULT_KNOWLEDGE_SEEDS) {
      if (existingTitles.has(seed.title)) continue;
      await ctx.db.insert("careChatKnowledge", {
        ...seed,
        sourceType: "manual",
        sourceLabel: "리본케어 공식 기본 정책",
        isActive: true,
        updatedBy: "시스템",
        createdAt: now,
        updatedAt: now,
      });
      inserted++;
    }
    return { ok: true, inserted };
  },
});

export const saveKnowledge = mutation({
  args: {
    token: v.string(),
    id: v.optional(v.id("careChatKnowledge")),
    category: v.string(),
    title: v.string(),
    questionPatterns: v.string(),
    approvedAnswer: v.string(),
    sourceType: v.optional(v.string()),
    sourceLabel: v.optional(v.string()),
    priority: v.optional(v.number()),
    isActive: v.boolean(),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const title = args.title.trim();
    const approvedAnswer = redactPiiText(args.approvedAnswer).text;
    if (!title || !approvedAnswer) {
      throw new Error("제목과 승인 답변 가이드를 입력해 주세요.");
    }
    const category = ALLOWED_CATEGORIES.includes(args.category) ? args.category : "정책/금지";
    const now = Date.now();
    const payload = {
      category,
      title: title.slice(0, 100),
      questionPatterns: args.questionPatterns.trim().slice(0, 300),
      approvedAnswer: approvedAnswer.slice(0, 1200),
      sourceType: args.sourceType === "slack_curated" ? "slack_curated" : "manual",
      sourceLabel: args.sourceLabel?.trim().slice(0, 80) || undefined,
      priority: Math.min(100, Math.max(1, Number(args.priority || 50))),
      isActive: args.isActive,
      updatedBy: "관리자",
      updatedAt: now,
    };
    if (args.id) {
      await ctx.db.patch(args.id, payload);
      return { ok: true, id: args.id };
    }
    const id = await ctx.db.insert("careChatKnowledge", {
      ...payload,
      createdAt: now,
    });
    return { ok: true, id };
  },
});

export const toggleKnowledge = mutation({
  args: { token: v.string(), id: v.id("careChatKnowledge"), isActive: v.boolean() },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    await ctx.db.patch(args.id, { isActive: args.isActive, updatedAt: Date.now() });
    return { ok: true };
  },
});

export const setAllKnowledgeActive = mutation({
  args: { token: v.string(), isActive: v.boolean() },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const items = await ctx.db.query("careChatKnowledge").collect();
    const now = Date.now();
    let updated = 0;
    for (const item of items) {
      if (item.isActive !== args.isActive) {
        await ctx.db.patch(item._id, { isActive: args.isActive, updatedAt: now });
        updated++;
      }
    }
    return { ok: true, updated };
  },
});

export const deleteKnowledge = mutation({
  args: { token: v.string(), id: v.id("careChatKnowledge") },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    await ctx.db.delete(args.id);
    return { ok: true };
  },
});

export const bulkSaveKnowledge = mutation({
  args: {
    token: v.string(),
    sourceLabel: v.optional(v.string()),
    defaultInactive: v.optional(v.boolean()),
    items: v.array(
      v.object({
        category: v.string(),
        title: v.string(),
        questionPatterns: v.string(),
        approvedAnswer: v.string(),
        priority: v.optional(v.number()),
      })
    ),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const existing = await ctx.db.query("careChatKnowledge").collect();
    const existingTitles = new Set(existing.map((r) => r.title.trim().toLowerCase()));
    const now = Date.now();
    const isActive = args.defaultInactive === false;
    const sourceLabel = (args.sourceLabel || "일반 FAQ 일괄 등록").trim().slice(0, 80);

    let inserted = 0;
    let skippedDuplicates = 0;
    let blockedPiiCount = 0;
    let invalidCount = 0;

    for (const raw of args.items.slice(0, 100)) {
      const title = String(raw.title || "").trim().slice(0, 100);
      const questionPatterns = String(raw.questionPatterns || "").trim().slice(0, 300);
      const answerRaw = String(raw.approvedAnswer || "").trim();
      if (!title || !answerRaw) {
        invalidCount++;
        continue;
      }

      // Reject any item containing detectable PII (never silently accept raw transcripts)
      const piiCheck =
        redactPiiText(title).count +
        redactPiiText(questionPatterns).count +
        redactPiiText(answerRaw).count;
      if (piiCheck > 0) {
        blockedPiiCount++;
        continue;
      }

      const normTitle = title.toLowerCase();
      if (existingTitles.has(normTitle)) {
        skippedDuplicates++;
        continue;
      }

      const category = ALLOWED_CATEGORIES.includes(raw.category) ? raw.category : "정책/금지";
      await ctx.db.insert("careChatKnowledge", {
        category,
        title,
        questionPatterns,
        approvedAnswer: answerRaw.slice(0, 1200),
        sourceType: "manual",
        sourceLabel,
        priority: Math.min(100, Math.max(1, Number(raw.priority || 70))),
        isActive,
        updatedBy: "관리자(일괄등록)",
        createdAt: now,
        updatedAt: now,
      });
      existingTitles.add(normTitle);
      inserted++;
    }

    return { ok: true, inserted, skippedDuplicates, blockedPiiCount, invalidCount, savedInactive: !isActive };
  },
});

// ── Admin Feedback Stats ──

export const getFeedbackStats = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const rows = await ctx.db.query("careChatFeedback").order("desc").take(5000);
    let up = 0;
    let down = 0;
    const byReason: Record<string, number> = {};
    const byIntent: Record<string, { up: number; down: number }> = {};
    const byCreative: Record<string, { up: number; down: number }> = {};
    const byMode: Record<string, { up: number; down: number }> = {};

    for (const r of rows) {
      if (r.rating === "up") up++;
      else {
        down++;
        const tag = r.reasonTag || "미선택";
        byReason[tag] = (byReason[tag] || 0) + 1;
      }
      if (!byIntent[r.intent]) byIntent[r.intent] = { up: 0, down: 0 };
      byIntent[r.intent][r.rating === "up" ? "up" : "down"]++;

      if (!byCreative[r.creative]) byCreative[r.creative] = { up: 0, down: 0 };
      byCreative[r.creative][r.rating === "up" ? "up" : "down"]++;

      if (!byMode[r.sourceMode]) byMode[r.sourceMode] = { up: 0, down: 0 };
      byMode[r.sourceMode][r.rating === "up" ? "up" : "down"]++;
    }

    const total = up + down;
    return {
      total,
      up,
      down,
      satisfactionRate: total > 0 ? Math.round((up / total) * 1000) / 10 : null,
      byReason: Object.entries(byReason)
        .map(([tag, count]) => ({ tag, count }))
        .sort((a, b) => b.count - a.count),
      byIntent: Object.entries(byIntent).map(([intent, s]) => ({ intent, ...s })),
      byCreative: Object.entries(byCreative).map(([creative, s]) => ({ creative, ...s })),
      byMode: Object.entries(byMode).map(([mode, s]) => ({ mode, ...s })),
    };
  },
});

// ── Admin Slack Transcript Curation Queue ──

export const listSlackCandidates = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const items = await ctx.db
      .query("careChatSlackCandidates")
      .withIndex("by_createdAt")
      .order("desc")
      .take(200);
    const counts = {
      pending: items.filter((i) => i.status === "pending").length,
      approved: items.filter((i) => i.status === "approved").length,
      rejected: items.filter((i) => i.status === "rejected").length,
    };
    return { items, counts };
  },
});

export const importSlackTranscriptBatch = mutation({
  args: {
    token: v.string(),
    sourceLabel: v.string(),
    rawText: v.string(),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const raw = args.rawText.trim();
    if (!raw) throw new Error("가져올 슬랙 전사 내용이나 JSON을 입력해 주세요.");

    const parsedItems: Array<{
      suggestedTitle?: string;
      suggestedQuestion: string;
      suggestedAnswer: string;
      category?: string;
    }> = [];

    // 1. Try Slack Export JSON array ([{text, user, ts}, ...]) or Q/A JSON
    if (raw.startsWith("[") || raw.startsWith("{")) {
      try {
        const json = JSON.parse(raw);
        const list = Array.isArray(json) ? json : Array.isArray(json.messages) ? json.messages : [json];
        for (const entry of list) {
          if (entry.q && entry.a) {
            parsedItems.push({
              suggestedTitle: String(entry.title || entry.q).slice(0, 60),
              suggestedQuestion: String(entry.q),
              suggestedAnswer: String(entry.a),
              category: entry.category ? String(entry.category) : undefined,
            });
          } else if (typeof entry.text === "string" && entry.text.trim().length >= 8) {
            const txt = entry.text.trim();
            const qaSplit = txt.split(/\n\s*(?:답변|A|상담원)\s*[:：]\s*/i);
            if (qaSplit.length >= 2) {
              parsedItems.push({
                suggestedQuestion: qaSplit[0].replace(/^(?:질문|Q|고객|보호자)\s*[:：]\s*/i, "").trim(),
                suggestedAnswer: qaSplit.slice(1).join("\n").trim(),
              });
            } else {
              parsedItems.push({
                suggestedTitle: txt.slice(0, 42),
                suggestedQuestion: "슬랙 상담 전사 내용에서 추출된 질문(검수 시 정리 필요)",
                suggestedAnswer: txt,
              });
            }
          }
        }
      } catch {
        // Fallback to plain text parsing below
      }
    }

    // 2. Plain text blocks separated by blank lines (supports "Q: ... / A: ..." or "질문: ... / 답변: ...")
    if (parsedItems.length === 0) {
      const blocks = raw.split(/\n\s*\n+/).map((b) => b.trim()).filter(Boolean);
      for (const blk of blocks) {
        const qaSplit = blk.split(/\n\s*(?:답변|A|상담원)\s*[:：]\s*/i);
        if (qaSplit.length >= 2) {
          parsedItems.push({
            suggestedQuestion: qaSplit[0].replace(/^(?:질문|Q|고객|보호자)\s*[:：]\s*/i, "").trim(),
            suggestedAnswer: qaSplit.slice(1).join("\n").trim(),
          });
        } else if (blk.length >= 10) {
          parsedItems.push({
            suggestedTitle: blk.slice(0, 42),
            suggestedQuestion: "슬랙 전사 텍스트(검수 시 대표 질문 작성)",
            suggestedAnswer: blk,
          });
        }
      }
    }

    if (parsedItems.length === 0) {
      throw new Error("추출할 수 있는 상담 항목을 찾지 못했습니다. Q:/A: 형식 또는 슬랙 JSON을 확인해 주세요.");
    }

    const now = Date.now();
    let inserted = 0;
    let totalRedacted = 0;
    for (const item of parsedItems.slice(0, 50)) {
      const qRed = redactPiiText(item.suggestedQuestion);
      const aRed = redactPiiText(item.suggestedAnswer);
      const tRed = redactPiiText(item.suggestedTitle || qRed.text.slice(0, 42));
      if (!aRed.text) continue;
      const redactedCount = qRed.count + aRed.count + tRed.count;
      totalRedacted += redactedCount;
      const cat =
        item.category && ALLOWED_CATEGORIES.includes(item.category)
          ? item.category
          : guessCategory(`${qRed.text} ${aRed.text}`);
      await ctx.db.insert("careChatSlackCandidates", {
        category: cat,
        suggestedTitle: tRed.text.slice(0, 80),
        suggestedQuestion: qRed.text.slice(0, 400),
        suggestedAnswer: aRed.text.slice(0, 900),
        redactedCount,
        sourceLabel: args.sourceLabel.trim().slice(0, 80) || "슬랙 전사 붙여넣기",
        status: "pending",
        createdAt: now,
      });
      inserted++;
    }

    return { ok: true, inserted, totalRedacted };
  },
});

export const reviewSlackCandidate = mutation({
  args: {
    token: v.string(),
    id: v.id("careChatSlackCandidates"),
    decision: v.union(v.literal("approve"), v.literal("reject")),
    category: v.optional(v.string()),
    title: v.optional(v.string()),
    questionPatterns: v.optional(v.string()),
    approvedAnswer: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const cand = await ctx.db.get(args.id);
    if (!cand) throw new Error("검수 후보 항목을 찾을 수 없습니다.");

    const now = Date.now();
    if (args.decision === "reject") {
      await ctx.db.patch(args.id, { status: "rejected", reviewedAt: now });
      return { ok: true, status: "rejected" };
    }

    const finalCat =
      args.category && ALLOWED_CATEGORIES.includes(args.category) ? args.category : cand.category;
    const finalTitle = (args.title || cand.suggestedTitle).trim().slice(0, 100);
    const finalPatterns = (args.questionPatterns || cand.suggestedQuestion).trim().slice(0, 300);
    const finalAnswer = redactPiiText(args.approvedAnswer || cand.suggestedAnswer).text.slice(0, 1200);

    const kbId = await ctx.db.insert("careChatKnowledge", {
      category: finalCat,
      title: finalTitle,
      questionPatterns: finalPatterns,
      approvedAnswer: finalAnswer,
      sourceType: "slack_curated",
      sourceLabel: cand.sourceLabel,
      priority: 65,
      isActive: true,
      updatedBy: "관리자(슬랙검수)",
      createdAt: now,
      updatedAt: now,
    });

    await ctx.db.patch(args.id, {
      status: "approved",
      promotedKnowledgeId: kbId,
      reviewedAt: now,
    });
    return { ok: true, status: "approved", knowledgeId: kbId };
  },
});

export const deleteSlackCandidate = mutation({
  args: { token: v.string(), id: v.id("careChatSlackCandidates") },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    await ctx.db.delete(args.id);
    return { ok: true };
  },
});

// ── OpenAI API Config (key never returned to browser) & Usage Telemetry ──

const ALLOWED_AI_MODELS = ["gpt-4.1-mini", "gpt-4.1-nano", "gpt-4.1", "gpt-4o-mini"];

// Approximate USD per 1M tokens for reference dashboard estimates only
const MODEL_PRICING_PER_1M: Record<string, { input: number; output: number }> = {
  "gpt-4.1-mini": { input: 0.4, output: 1.6 },
  "gpt-4.1-nano": { input: 0.1, output: 0.4 },
  "gpt-4.1": { input: 2.0, output: 8.0 },
  "gpt-4o-mini": { input: 0.15, output: 0.6 },
};

function estimateCostUsd(model: string, inputTokens: number, outputTokens: number): number {
  const rate = MODEL_PRICING_PER_1M[model] || MODEL_PRICING_PER_1M["gpt-4.1-mini"];
  const cost = (inputTokens * rate.input + outputTokens * rate.output) / 1_000_000;
  return Math.round(cost * 1_000_000) / 1_000_000;
}

function maskApiKey(key?: string): string {
  const k = String(key || "").trim();
  if (!k) return "";
  if (k.length <= 10) return "****";
  return `${k.slice(0, 7)}…${k.slice(-4)}`;
}

async function getStoredAiConfig(ctx: QueryCtx | MutationCtx) {
  const doc = await ctx.db
    .query("siteSettings")
    .withIndex("by_key", (q) => q.eq("key", "careChatAiConfig"))
    .first();
  const data = (doc?.data || {}) as any;
  return {
    doc,
    apiKey: String(data.apiKey || "").trim(),
    model: ALLOWED_AI_MODELS.includes(data.model) ? String(data.model) : "gpt-4.1-mini",
    chatEnabled: data.chatEnabled !== false,
    kbDraftEnabled: data.kbDraftEnabled !== false,
    monthlyTokenBudget: Math.max(10_000, Number(data.monthlyTokenBudget || 2_000_000)),
    updatedAt: doc?.updatedAt || 0,
  };
}

export const getAiConfigAndUsage = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const cfg = await getStoredAiConfig(ctx);
    const { dateKey: todayKey } = getKstDateParts();
    const monthKey = todayKey.slice(0, 7);

    const monthLogs = await ctx.db
      .query("careChatAiUsageLogs")
      .withIndex("by_monthKey", (q) => q.eq("monthKey", monthKey))
      .collect();

    let todayCalls = 0;
    let todayTokens = 0;
    let todayCostUsd = 0;
    let monthCalls = 0;
    let monthInputTokens = 0;
    let monthOutputTokens = 0;
    let monthTokens = 0;
    let monthCostUsd = 0;

    const bySource: Record<string, { calls: number; tokens: number; costUsd: number }> = {
      chat: { calls: 0, tokens: 0, costUsd: 0 },
      kb_draft: { calls: 0, tokens: 0, costUsd: 0 },
      test: { calls: 0, tokens: 0, costUsd: 0 },
    };
    const byStatus: Record<string, number> = { ok: 0, error: 0, timeout: 0, rate_limited: 0 };
    const dailyMap: Record<string, { date: string; calls: number; tokens: number; costUsd: number }> = {};

    for (let i = 13; i >= 0; i--) {
      const { dateKey } = getKstDateParts(Date.now() - i * 86_400_000);
      dailyMap[dateKey] = { date: dateKey, calls: 0, tokens: 0, costUsd: 0 };
    }

    for (const l of monthLogs) {
      monthCalls++;
      monthInputTokens += l.inputTokens;
      monthOutputTokens += l.outputTokens;
      monthTokens += l.totalTokens;
      monthCostUsd += l.estimatedCostUsd;

      if (l.dateKey === todayKey) {
        todayCalls++;
        todayTokens += l.totalTokens;
        todayCostUsd += l.estimatedCostUsd;
      }

      const sk = bySource[l.source] ? l.source : "chat";
      bySource[sk].calls++;
      bySource[sk].tokens += l.totalTokens;
      bySource[sk].costUsd += l.estimatedCostUsd;

      const st = l.status in byStatus ? l.status : "error";
      byStatus[st]++;

      if (dailyMap[l.dateKey]) {
        dailyMap[l.dateKey].calls++;
        dailyMap[l.dateKey].tokens += l.totalTokens;
        dailyMap[l.dateKey].costUsd += l.estimatedCostUsd;
      }
    }

    return {
      config: {
        hasStoredKey: Boolean(cfg.apiKey),
        keyPreview: maskApiKey(cfg.apiKey), // NEVER return raw apiKey!
        model: cfg.model,
        allowedModels: ALLOWED_AI_MODELS,
        chatEnabled: cfg.chatEnabled,
        kbDraftEnabled: cfg.kbDraftEnabled,
        monthlyTokenBudget: cfg.monthlyTokenBudget,
        updatedAt: cfg.updatedAt,
      },
      usage: {
        todayKey,
        monthKey,
        todayCalls,
        todayTokens,
        todayCostUsd: Math.round(todayCostUsd * 10000) / 10000,
        monthCalls,
        monthInputTokens,
        monthOutputTokens,
        monthTokens,
        monthCostUsd: Math.round(monthCostUsd * 10000) / 10000,
        budgetPct: Math.min(999, Math.round((monthTokens / cfg.monthlyTokenBudget) * 1000) / 10),
        bySource,
        byStatus,
        dailySeries: Object.values(dailyMap).sort((a, b) => a.date.localeCompare(b.date)),
      },
    };
  },
});

export const saveAiConfig = mutation({
  args: {
    token: v.string(),
    apiKey: v.optional(v.string()), // omit/empty keeps existing stored key
    clearApiKey: v.optional(v.boolean()),
    model: v.string(),
    chatEnabled: v.boolean(),
    kbDraftEnabled: v.boolean(),
    monthlyTokenBudget: v.number(),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const current = await getStoredAiConfig(ctx);

    let nextKey = current.apiKey;
    if (args.clearApiKey) {
      nextKey = "";
    } else if (args.apiKey !== undefined && args.apiKey.trim()) {
      const candidate = args.apiKey.trim();
      if (!/^sk-[A-Za-z0-9_-]{12,}$/.test(candidate)) {
        throw new Error("올바른 OpenAI API 키 형식이 아닙니다. (sk- 로 시작)");
      }
      nextKey = candidate;
    }

    const nextModel = ALLOWED_AI_MODELS.includes(args.model) ? args.model : "gpt-4.1-mini";
    const nextBudget = Math.min(100_000_000, Math.max(10_000, Math.round(args.monthlyTokenBudget || 2_000_000)));
    const nextData = {
      apiKey: nextKey,
      model: nextModel,
      chatEnabled: args.chatEnabled,
      kbDraftEnabled: args.kbDraftEnabled,
      monthlyTokenBudget: nextBudget,
    };

    if (current.doc) {
      await ctx.db.patch(current.doc._id, { data: nextData, updatedAt: Date.now() });
    } else {
      await ctx.db.insert("siteSettings", {
        key: "careChatAiConfig",
        data: nextData,
        updatedAt: Date.now(),
      });
    }

    return {
      ok: true,
      hasStoredKey: Boolean(nextKey),
      keyPreview: maskApiKey(nextKey),
      model: nextModel,
    };
  },
});

export const getAiConfigInternalForAction = internalQuery({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const cfg = await getStoredAiConfig(ctx);
    return {
      apiKey: cfg.apiKey,
      model: cfg.model,
    };
  },
});

export const recordAiUsageInternal = internalMutation({
  args: {
    source: v.string(),
    model: v.string(),
    inputTokens: v.number(),
    outputTokens: v.number(),
    totalTokens: v.number(),
    status: v.string(),
  },
  handler: async (ctx, args) => {
    const safeSource = ["chat", "kb_draft", "test"].includes(args.source) ? args.source : "chat";
    const safeStatus = ["ok", "error", "timeout", "rate_limited"].includes(args.status) ? args.status : "error";
    const safeModel = ALLOWED_AI_MODELS.includes(args.model) ? args.model : String(args.model || "gpt-4.1-mini").slice(0, 40);
    const inTok = Math.max(0, Math.min(1_000_000, Math.round(Number(args.inputTokens || 0))));
    const outTok = Math.max(0, Math.min(1_000_000, Math.round(Number(args.outputTokens || 0))));
    const totTok = Math.max(inTok + outTok, Math.min(2_000_000, Math.round(Number(args.totalTokens || 0))));
    const now = Date.now();
    const { dateKey } = getKstDateParts(now);

    await ctx.db.insert("careChatAiUsageLogs", {
      dateKey,
      monthKey: dateKey.slice(0, 7),
      source: safeSource,
      model: safeModel,
      inputTokens: inTok,
      outputTokens: outTok,
      totalTokens: totTok,
      estimatedCostUsd: estimateCostUsd(safeModel, inTok, outTok),
      status: safeStatus,
      createdAt: now,
    });
    return { ok: true };
  },
});

/**
 * 어드민에서 저장한 OpenAI API 키를 서버 측(Convex Action)에서 안전하게 1회 연결 테스트한다.
 * 실제 키는 브라우저로 절대 되돌려보내지 않으며, 소량의 토큰 사용량만 careChatAiUsageLogs에 기록한다.
 */
export const testSavedAiKey = action({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const cfg = await ctx.runQuery(internal.careChat.getAiConfigInternalForAction, { token: args.token });
    const apiKey = cfg.apiKey || process.env.OPENAI_API_KEY?.trim() || "";
    if (!apiKey) {
      throw new Error("저장된 OpenAI API 키가 없습니다. 먼저 키를 입력하고 저장해 주세요.");
    }
    const model = cfg.model || "gpt-4.1-mini";
    try {
      const res = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          model,
          store: false,
          input: "연결 확인용입니다. 'OK' 한 단어만 답하세요.",
          max_output_tokens: 16,
        }),
      });
      if (!res.ok) {
        await ctx.runMutation(internal.careChat.recordAiUsageInternal, {
          source: "test",
          model,
          inputTokens: 0,
          outputTokens: 0,
          totalTokens: 0,
          status: res.status === 429 ? "rate_limited" : "error",
        });
        throw new Error(
          res.status === 401
            ? "OpenAI 인증 실패 (HTTP 401): API 키를 확인해 주세요."
            : res.status === 429
            ? "OpenAI 요청/결제 한도 초과 (HTTP 429)"
            : `OpenAI 연결 오류 (HTTP ${res.status})`
        );
      }
      const data: any = await res.json();
      const usage = data?.usage || {};
      const inTok = Number(usage.input_tokens || 0);
      const outTok = Number(usage.output_tokens || 0);
      const totTok = Number(usage.total_tokens || inTok + outTok);
      await ctx.runMutation(internal.careChat.recordAiUsageInternal, {
        source: "test",
        model,
        inputTokens: inTok,
        outputTokens: outTok,
        totalTokens: totTok,
        status: "ok",
      });
      return { ok: true, model, totalTokens: totTok, usedSource: cfg.apiKey ? "admin" : "env" };
    } catch (err: any) {
      if (err?.name === "TimeoutError") {
        await ctx.runMutation(internal.careChat.recordAiUsageInternal, {
          source: "test",
          model,
          inputTokens: 0,
          outputTokens: 0,
          totalTokens: 0,
          status: "timeout",
        });
        throw new Error("OpenAI 응답 시간 초과 (15초)");
      }
      throw err;
    }
  },
});
