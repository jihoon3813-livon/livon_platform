import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

function normalizePhone(raw: string): string {
  return raw.replace(/\D/g, "");
}

export const lookupMembership = query({
  args: {
    name: v.string(),
    phone: v.string(),
  },
  handler: async (ctx, args) => {
    const phone = normalizePhone(args.phone);
    const name = args.name.trim();
    if (!phone) return [];

    const contracts = await ctx.db
      .query("membershipContracts")
      .withIndex("by_phone", (q) => q.eq("phone", phone))
      .collect();

    if (!name) return contracts;
    return contracts.filter(
      (c) => c.subscriberName.trim() === name || c.beneficiaryName.trim() === name
    );
  },
});

export const lookupMyCare = query({
  args: {
    phone: v.string(),
    name: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const phone = normalizePhone(args.phone);
    if (!phone) {
      return { careRequests: [], contracts: [], diaries: [] };
    }

    const [careRequests, contracts, diaries] = await Promise.all([
      ctx.db
        .query("careRequests")
        .withIndex("by_phone", (q) => q.eq("phone", phone))
        .order("desc")
        .take(10),
      ctx.db
        .query("membershipContracts")
        .withIndex("by_phone", (q) => q.eq("phone", phone))
        .collect(),
      ctx.db
        .query("careDiaries")
        .withIndex("by_guardianPhone", (q) => q.eq("guardianPhone", phone))
        .order("desc")
        .take(10),
    ]);

    const nameFilter = args.name?.trim();
    const filteredRequests = nameFilter
      ? careRequests.filter((r) => r.name.trim() === nameFilter)
      : careRequests;
    const filteredContracts = nameFilter
      ? contracts.filter(
          (c) =>
            c.subscriberName.trim() === nameFilter ||
            c.beneficiaryName.trim() === nameFilter
        )
      : contracts;

    return {
      careRequests: filteredRequests,
      contracts: filteredContracts,
      diaries,
    };
  },
});

export const getPublicDiaryDemo = query({
  args: {
    patientKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const key = args.patientKey?.trim() || "demo-ko";
    return await ctx.db
      .query("careDiaries")
      .withIndex("by_patientKey", (q) => q.eq("patientKey", key))
      .order("desc")
      .take(10);
  },
});

export const seedSampleData = mutation({
  args: {},
  handler: async (ctx) => {
    const existingContracts = await ctx.db.query("membershipContracts").take(1);
    const existingDiaries = await ctx.db.query("careDiaries").take(1);

    let seededContracts = 0;
    let seededDiaries = 0;

    if (existingContracts.length === 0) {
      await ctx.db.insert("membershipContracts", {
        subscriberName: "김리본",
        phone: "01012345678",
        partnerName: "LivOn Care 직영",
        productName: "LivOn Care 멤버십 PREMIUM",
        beneficiaryName: "고○○",
        status: "active",
        validFrom: "2026-01-01",
        validUntil: "2026-12-31",
        remainingUses: 3,
        maxDaysPerUse: 5,
        benefits: ["간병 지원", "병원 동행", "가사 지원", "스마트 홈케어"],
        createdAt: Date.now(),
      });
      seededContracts = 1;
    }

    if (existingDiaries.length === 0) {
      await ctx.db.insert("careDiaries", {
        patientKey: "demo-ko",
        patientDisplayName: "고○○ 님 · 60대",
        guardianPhone: "01012345678",
        recordDate: "2026-11-17",
        dateLabel: "11월 17일 화요일",
        statusLabel: "담당자 확인 완료",
        summary:
          "식사를 잘 하셨고, 오후에는 가벼운 산책과 휴식으로 편안하게 하루를 보내셨습니다.",
        mealStatus: "잘 드셨어요",
        sleepStatus: "편안했어요",
        activityStatus: "가벼운 산책",
        signalLevel: "green",
        timeline: [
          { time: "09:00", note: "아침 식사 및 복약 확인을 마쳤어요." },
          { time: "14:00", note: "보행 보조와 함께 실내 산책을 했어요." },
          { time: "18:30", note: "저녁 식사 후 휴식 및 상태 점검을 완료했어요." },
        ],
        caregiverNote: "수분 섭취도 양호하며 전반적으로 안정적인 컨디션입니다.",
        createdAt: Date.now(),
      });
      seededDiaries = 1;
    }

    return { seededContracts, seededDiaries };
  },
});
