import { internalAction, internalMutation, mutation, MutationCtx } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { classifyChannel } from "./defaults";

const DISCORD_FIELD_MAX_LEN = 1024;

function getDiscordWebhookUrl(): string {
  const raw = process.env.DISCORD_WEBHOOK_URL?.trim();
  if (!raw) {
    throw new Error("DISCORD_WEBHOOK_URL environment variable is not configured.");
  }
  return raw.replace("https://discordapp.com/", "https://discord.com/");
}

function clampFieldValue(value: string | undefined, maxLen = DISCORD_FIELD_MAX_LEN): string {
  const text = (value || "").trim();
  if (!text) return "-";
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1)}…`;
}

function formatKstTimestamp(ms: number): string {
  const d = new Date(ms + 9 * 60 * 60 * 1000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${y}-${m}-${day} ${hh}:${mm} (KST)`;
}

export const notifyDiscordWebhook = internalAction({
  args: {
    category: v.string(),
    code: v.string(),
    name: v.string(),
    phone: v.string(),
    source: v.optional(v.string()),
    region: v.optional(v.string()),
    option: v.optional(v.string()),
    message: v.optional(v.string()),
  },
  handler: async (_ctx, args) => {
    const webhookUrl = getDiscordWebhookUrl();
    const fields: Array<{ name: string; value: string; inline?: boolean }> = [
      { name: "접수번호", value: clampFieldValue(args.code), inline: true },
      { name: "신청자", value: clampFieldValue(args.name), inline: true },
      { name: "연락처", value: clampFieldValue(args.phone), inline: true },
    ];
    if (args.source?.trim()) {
      fields.push({ name: "유입 / 상품", value: clampFieldValue(args.source), inline: true });
    }
    if (args.region?.trim()) {
      fields.push({ name: "지역", value: clampFieldValue(args.region), inline: true });
    }
    if (args.option?.trim()) {
      fields.push({ name: "선택 옵션", value: clampFieldValue(args.option), inline: true });
    }
    if (args.message?.trim()) {
      fields.push({
        name: "내용",
        value: clampFieldValue(args.message, 900),
        inline: false,
      });
    }
    fields.push({
      name: "접수 시각",
      value: formatKstTimestamp(Date.now()),
      inline: false,
    });

    const title = `🔔 [${args.category}] 신규 상담/신청이 접수되었습니다`.slice(0, 256);
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        embeds: [
          {
            title,
            color: 0xe65b9a,
            fields,
          },
        ],
      }),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      console.error(
        `Discord webhook failed: HTTP ${res.status} ${res.statusText} (code=${args.code}) ${errBody.slice(0, 300)}`
      );
      throw new Error(`Discord webhook failed with HTTP ${res.status}`);
    }

    return { ok: true, status: res.status };
  },
});

function normalizePhone(raw: string): string {
  return raw.replace(/\D/g, "");
}

function makeRequestCode(prefix: string): string {
  const now = new Date(Date.now() + 9 * 60 * 60 * 1000);
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${y}${m}${d}-${rand}`;
}

const optionalTrackingArgs = {
  landingSlug: v.optional(v.string()),
  referrer: v.optional(v.string()),
  utmSource: v.optional(v.string()),
  utmMedium: v.optional(v.string()),
  utmCampaign: v.optional(v.string()),
  adCode: v.optional(v.string()),
  ip: v.optional(v.string()),
  sessionId: v.optional(v.string()),
};

async function buildTrackingMeta(
  ctx: MutationCtx,
  args: {
    landingSlug?: string;
    referrer?: string;
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
    adCode?: string;
    ip?: string;
    sessionId?: string;
  },
  conversionCode: string,
  conversionType: string
) {
  const now = Date.now();
  const slug = args.landingSlug?.trim() || "main";
  let landingName = "공식 메인 홈페이지";
  if (slug === "smartcare") {
    landingName = "리본 AI홈케어";
  } else if (slug === "smartcare60") {
    landingName = "리본 AI홈케어 60";
  } else if (slug === "hyodo") {
    landingName = "효도한팩";
  } else if (slug === "lifecare") {
    landingName = "라이프케어";
  } else if (slug === "care-plus") {
    landingName = "케어플러스";
  } else if (slug === "care-152") {
    landingName = "전국 간병비 정찰제 (152,000원)";
  }
  if (slug !== "main") {
    const lp = await ctx.db
      .query("landingPages")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .first();
    if (lp) landingName = lp.name;
  }

  let resolvedIp = args.ip?.trim() || "";
  let resolvedRef = args.referrer?.trim() || "";
  let resolvedChannel = classifyChannel(
    resolvedRef,
    args.utmSource,
    args.utmMedium
  ).channel;

  let resolvedAdCode = (args.adCode || "").trim().toLowerCase();
  let resolvedAdChannel = "";
  let resolvedAdCampaign = "";
  let resolvedAdType = "";
  let resolvedAdPartnerName = "";

  if (args.sessionId) {
    const recentLogs = await ctx.db
      .query("visitorLogs")
      .withIndex("by_sessionId", (q) => q.eq("sessionId", args.sessionId!))
      .order("desc")
      .take(5);

    if (recentLogs.length > 0) {
      const latestLog = recentLogs[0];
      if (!resolvedIp && latestLog.ip) resolvedIp = latestLog.ip;
      if (!resolvedRef && latestLog.referrer) resolvedRef = latestLog.referrer;
      if (latestLog.channel) resolvedChannel = latestLog.channel;
      if (!resolvedAdCode && latestLog.adLinkCode) {
        resolvedAdCode = latestLog.adLinkCode;
      }
      const adLog = recentLogs.find((l) => l.adLinkCode);
      if (adLog) {
        if (!resolvedAdCode && adLog.adLinkCode) resolvedAdCode = adLog.adLinkCode;
        resolvedAdChannel = adLog.adChannel || resolvedAdChannel;
        resolvedAdCampaign = adLog.adCampaign || resolvedAdCampaign;
        resolvedAdType = adLog.adType || resolvedAdType;
        resolvedAdPartnerName = adLog.adPartnerName || resolvedAdPartnerName;
      }

      await ctx.db.patch(latestLog._id, {
        converted: true,
        conversionCode,
        conversionType,
      });
    }
  }

  if (resolvedAdCode && !resolvedAdChannel) {
    const adDoc = await ctx.db
      .query("landingPages")
      .withIndex("by_adCode", (q) => q.eq("adCode", resolvedAdCode))
      .first();
    if (adDoc) {
      resolvedAdChannel = adDoc.adChannel || "";
      resolvedAdCampaign = adDoc.adCampaign || adDoc.name || "";
      resolvedAdType = adDoc.adType || "";
      resolvedAdPartnerName = adDoc.partnerName || "직영";
      if (adDoc.adChannel) {
        resolvedChannel = classifyChannel("", adDoc.adChannel, adDoc.adType).channel;
      }
    }
  }

  return {
    landingSlug: slug,
    landingName,
    referrer: resolvedRef || undefined,
    channel: resolvedChannel,
    utmSource: args.utmSource?.trim() || undefined,
    utmMedium: args.utmMedium?.trim() || undefined,
    utmCampaign: args.utmCampaign?.trim() || undefined,
    adLinkCode: resolvedAdCode || undefined,
    adChannel: resolvedAdChannel || undefined,
    adCampaign: resolvedAdCampaign || undefined,
    adType: resolvedAdType || undefined,
    adPartnerName: resolvedAdPartnerName || undefined,
    ip: resolvedIp || undefined,
    sessionId: args.sessionId?.trim() || undefined,
    priority: "normal",
    updatedAt: now,
    statusHistory: [
      {
        status: "pending",
        note: "온라인 신청 접수",
        changedBy: "시스템",
        changedAt: now,
      },
    ],
  };
}

export const submitCareRequest = mutation({
  args: {
    name: v.string(),
    phone: v.string(),
    region: v.string(),
    preferredStartDate: v.string(),
    message: v.optional(v.string()),
    productCode: v.optional(v.string()),
    productName: v.optional(v.string()),
    selectedOption: v.optional(v.string()),
    ...optionalTrackingArgs,
  },
  handler: async (ctx, args) => {
    const isCare60 =
      args.productCode?.trim() === "LIVON_CARE_60" ||
      args.landingSlug?.trim() === "smartcare60";
    const requestCode = makeRequestCode(isCare60 ? "SC60" : "RC");
    const meta = await buildTrackingMeta(
      ctx,
      args,
      requestCode,
      isCare60 ? "smartcare60" : "care"
    );
    const id = await ctx.db.insert("careRequests", {
      name: args.name.trim(),
      phone: normalizePhone(args.phone),
      region: args.region.trim(),
      preferredStartDate: args.preferredStartDate.trim(),
      message: args.message?.trim() || undefined,
      productCode: args.productCode?.trim() || undefined,
      productName: args.productName?.trim() || undefined,
      selectedOption: args.selectedOption?.trim() || undefined,
      status: "pending",
      requestCode,
      createdAt: Date.now(),
      ...meta,
    });
    await ctx.scheduler.runAfter(0, internal.submissions.notifyDiscordWebhook, {
      category: isCare60 ? "리본 AI홈케어 60" : args.productName?.trim() || "간병/상담 신청",
      code: requestCode,
      name: args.name.trim(),
      phone: args.phone.trim(),
      source: meta.landingName,
      region: args.region.trim(),
      option: args.selectedOption?.trim() || undefined,
      message: args.message?.trim() || undefined,
    });
    return { id, requestCode, status: "pending" };
  },
});

export const submitCareRegistration = mutation({
  args: {
    receiverName: v.string(),
    receiverGender: v.string(),
    receiverPhone: v.string(),
    patientName: v.string(),
    patientPhone: v.string(),
    relation: v.string(),
    accidentType: v.string(),
    applyType: v.string(),
    hospitalName: v.optional(v.string()),
    hospitalRoom: v.optional(v.string()),
    baseAddress: v.optional(v.string()),
    detailAddress: v.string(),
    startDate: v.string(),
    expectedDays: v.string(),
    accidentDetail: v.string(),
    mobility: v.string(),
    accidentDate: v.optional(v.string()),
    customerNotes: v.optional(v.string()),
    privacyAgreed: v.boolean(),
  },
  handler: async (ctx, args) => {
    const registrationCode = makeRequestCode("CR");
    const id = await ctx.db.insert("careRegistrations", {
      receiverName: args.receiverName.trim(),
      receiverGender: args.receiverGender.trim(),
      receiverPhone: normalizePhone(args.receiverPhone),
      patientName: args.patientName.trim(),
      patientPhone: normalizePhone(args.patientPhone),
      relation: args.relation.trim(),
      accidentType: args.accidentType.trim(),
      applyType: args.applyType.trim(),
      hospitalName: args.hospitalName?.trim() || undefined,
      hospitalRoom: args.hospitalRoom?.trim() || undefined,
      baseAddress: args.baseAddress?.trim() || undefined,
      detailAddress: args.detailAddress.trim(),
      startDate: args.startDate.trim(),
      expectedDays: args.expectedDays.trim(),
      accidentDetail: args.accidentDetail.trim(),
      mobility: args.mobility.trim(),
      accidentDate: args.accidentDate?.trim() || undefined,
      customerNotes: args.customerNotes?.trim() || undefined,
      privacyAgreed: args.privacyAgreed,
      status: "pending",
      registrationCode,
      createdAt: Date.now(),
    });
    await ctx.scheduler.runAfter(0, internal.submissions.notifyDiscordWebhook, {
      category: "간병 등록",
      code: registrationCode,
      name: args.receiverName.trim(),
      phone: args.receiverPhone.trim(),
      source: "간병등록 폼",
      region: [args.baseAddress?.trim(), args.detailAddress.trim()].filter(Boolean).join(" "),
      option: `${args.applyType.trim()} / ${args.accidentType.trim()}`,
      message: `대상자: ${args.patientName.trim()} (${args.relation.trim()}) · 시작일: ${args.startDate.trim()} · ${args.accidentDetail.trim()}`,
    });
    return { id, registrationCode, status: "pending" };
  },
});

export const submitMembershipHelp = mutation({
  args: {
    name: v.string(),
    phone: v.string(),
    message: v.string(),
    ...optionalTrackingArgs,
  },
  handler: async (ctx, args) => {
    const requestCode = makeRequestCode("MH");
    const meta = await buildTrackingMeta(ctx, args, requestCode, "membership");
    const id = await ctx.db.insert("membershipInquiries", {
      name: args.name.trim(),
      phone: normalizePhone(args.phone),
      message: args.message.trim(),
      status: "pending",
      requestCode,
      createdAt: Date.now(),
      ...meta,
    });
    await ctx.scheduler.runAfter(0, internal.submissions.notifyDiscordWebhook, {
      category: "멤버십 문의",
      code: requestCode,
      name: args.name.trim(),
      phone: args.phone.trim(),
      source: meta.landingName,
      message: args.message.trim(),
    });
    return { id, requestCode, status: "pending" };
  },
});

export const submitCaregiverApplication = mutation({
  args: {
    name: v.string(),
    phone: v.string(),
    region: v.string(),
    experience: v.string(),
    availableStart: v.string(),
    ...optionalTrackingArgs,
  },
  handler: async (ctx, args) => {
    const requestCode = makeRequestCode("CG");
    const meta = await buildTrackingMeta(ctx, args, requestCode, "caregiver");
    const id = await ctx.db.insert("caregiverApplications", {
      name: args.name.trim(),
      phone: normalizePhone(args.phone),
      region: args.region.trim(),
      experience: args.experience.trim(),
      availableStart: args.availableStart.trim(),
      status: "pending",
      requestCode,
      createdAt: Date.now(),
      ...meta,
    });
    await ctx.scheduler.runAfter(0, internal.submissions.notifyDiscordWebhook, {
      category: "간병인 지원",
      code: requestCode,
      name: args.name.trim(),
      phone: args.phone.trim(),
      source: meta.landingName,
      region: args.region.trim(),
      option: `경력: ${args.experience.trim()} · 시작가능: ${args.availableStart.trim()}`,
    });
    return { id, requestCode, status: "pending" };
  },
});

export const submitPartnerInquiry = mutation({
  args: {
    company: v.string(),
    contactName: v.string(),
    phone: v.string(),
    email: v.string(),
    partnershipType: v.string(),
    message: v.string(),
    ...optionalTrackingArgs,
  },
  handler: async (ctx, args) => {
    const requestCode = makeRequestCode("PT");
    const meta = await buildTrackingMeta(ctx, args, requestCode, "partner");
    const id = await ctx.db.insert("partnerInquiries", {
      company: args.company.trim(),
      contactName: args.contactName.trim(),
      phone: normalizePhone(args.phone),
      email: args.email.trim(),
      partnershipType: args.partnershipType.trim(),
      message: args.message.trim(),
      status: "pending",
      requestCode,
      createdAt: Date.now(),
      ...meta,
    });
    await ctx.scheduler.runAfter(0, internal.submissions.notifyDiscordWebhook, {
      category: "기업·제휴 문의",
      code: requestCode,
      name: `${args.company.trim()} (${args.contactName.trim()})`,
      phone: args.phone.trim(),
      source: meta.landingName,
      option: args.partnershipType.trim(),
      message: args.message.trim(),
    });
    return { id, requestCode, status: "pending" };
  },
});

const WINDOW_LABELS: Record<string, string> = {
  any: "평일 중 언제든",
  am: "평일 오전 9시~12시",
  pm: "평일 오후 1시~6시",
};

export const upsertCareCallback = internalMutation({
  args: {
    externalId: v.string(),
    channel: v.union(v.literal("web_chat"), v.literal("instagram_landing")),
    creative: v.union(
      v.literal("direct"),
      v.literal("weekend_feed"),
      v.literal("weekend_story"),
      v.literal("diary_feed"),
      v.literal("diary_story")
    ),
    phone: v.string(),
    preferredWindow: v.union(v.literal("any"), v.literal("am"), v.literal("pm")),
    consentVersion: v.string(),
    consentAcceptedAt: v.string(),
  },
  handler: async (ctx, args) => {
    const cleanPhone = normalizePhone(args.phone);
    if (!/^010[1-9]\d{7}$/.test(cleanPhone)) {
      return { status: "invalid" as const, reason: "invalid_phone" };
    }
    if (args.consentVersion !== "callback-v1.0") {
      return { status: "invalid" as const, reason: "invalid_consent_version" };
    }

    const fingerprint = JSON.stringify([
      args.channel,
      args.creative,
      cleanPhone,
      args.preferredWindow,
      args.consentVersion,
    ]);

    const existingReceipt = await ctx.db
      .query("careCallbackReceipts")
      .withIndex("by_externalId", (q) => q.eq("externalId", args.externalId))
      .first();

    if (existingReceipt) {
      if (existingReceipt.payloadFingerprint !== fingerprint) {
        return { status: "conflict" as const, externalId: args.externalId };
      }
      return {
        status: "duplicate" as const,
        externalId: args.externalId,
        receiptId: existingReceipt.receiptId,
      };
    }

    const now = Date.now();
    const receiptId = makeRequestCode("LC");
    const windowLabel = WINDOW_LABELS[args.preferredWindow] || "평일 중 언제든";
    const isIg = args.channel === "instagram_landing";

    const careRequestId = await ctx.db.insert("careRequests", {
      name: "", // Never fabricate a fake real name
      phone: cleanPhone,
      region: "전화 상담 요청",
      preferredStartDate: windowLabel,
      message: isIg
        ? `[AI 간병 상담 · 인스타] 희망 통화: ${windowLabel} · 소재: ${args.creative}`
        : `[AI 간병 상담 · 웹] 희망 통화: ${windowLabel}`,
      productCode: "LIVON_CARE_CHAT",
      productName: "리본케어 AI 간병 상담",
      selectedOption: windowLabel,
      externalId: args.externalId,
      requestType: "care_callback",
      preferredWindow: args.preferredWindow,
      consentVersion: args.consentVersion,
      consentAcceptedAt: args.consentAcceptedAt,
      creative: args.creative,
      channelSource: args.channel,
      status: "pending",
      requestCode: receiptId,
      createdAt: now,
      landingSlug: "care-chat",
      landingName: "리본케어 AI 간병 상담",
      channel: isIg ? "social" : "direct",
      utmSource: isIg ? "instagram" : undefined,
      utmMedium: isIg ? "paid_social" : undefined,
      utmCampaign: isIg ? "livon_care_chat" : undefined,
      adChannel: isIg ? "인스타그램 (AI상담)" : "웹 AI상담",
      adCampaign: isIg ? args.creative : "direct",
      priority: "normal",
      updatedAt: now,
      statusHistory: [
        {
          status: "pending",
          note: `AI 간병 상담 콜백 접수 (${args.channel} / ${args.creative})`,
          changedBy: "시스템",
          changedAt: now,
        },
      ],
    });

    await ctx.db.insert("careCallbackReceipts", {
      externalId: args.externalId,
      payloadFingerprint: fingerprint,
      receiptId,
      careRequestId,
      consentAcceptedAt: args.consentAcceptedAt,
      notificationStatus: "enqueued",
      createdAt: now,
    });

    // Enqueue notification once on created only (failure does not duplicate lead)
    await ctx.scheduler.runAfter(0, internal.submissions.notifyDiscordWebhook, {
      category: "간병 전화 상담",
      code: receiptId,
      name: "(미입력 · 전화 상담)",
      phone: cleanPhone,
      source: isIg ? `인스타 랜딩 (${args.creative})` : "웹 AI 상담",
      option: windowLabel,
    });

    return {
      status: "created" as const,
      externalId: args.externalId,
      receiptId,
    };
  },
});
