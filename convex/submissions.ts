import { mutation, MutationCtx } from "./_generated/server";
import { v } from "convex/values";
import { classifyChannel } from "./defaults";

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

      await ctx.db.patch(latestLog._id, {
        converted: true,
        conversionCode,
        conversionType,
      });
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
    return { id, requestCode, status: "pending" };
  },
});
