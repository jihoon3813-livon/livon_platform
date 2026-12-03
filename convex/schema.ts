import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const statusHistoryItem = v.object({
  status: v.string(),
  note: v.optional(v.string()),
  changedBy: v.optional(v.string()),
  changedAt: v.number(),
});

const trackingMetaFields = {
  landingSlug: v.optional(v.string()),
  landingName: v.optional(v.string()),
  referrer: v.optional(v.string()),
  channel: v.optional(v.string()),
  utmSource: v.optional(v.string()),
  utmMedium: v.optional(v.string()),
  utmCampaign: v.optional(v.string()),
  ip: v.optional(v.string()),
  sessionId: v.optional(v.string()),
  priority: v.optional(v.string()),
  assignee: v.optional(v.string()),
  adminMemo: v.optional(v.string()),
  updatedAt: v.optional(v.number()),
  statusHistory: v.optional(v.array(statusHistoryItem)),
};

export default defineSchema({
  careRequests: defineTable({
    name: v.string(),
    phone: v.string(),
    region: v.string(),
    preferredStartDate: v.string(),
    message: v.optional(v.string()),
    status: v.string(),
    requestCode: v.string(),
    createdAt: v.number(),
    ...trackingMetaFields,
  })
    .index("by_phone", ["phone"])
    .index("by_requestCode", ["requestCode"])
    .index("by_status", ["status"])
    .index("by_createdAt", ["createdAt"]),

  membershipInquiries: defineTable({
    name: v.string(),
    phone: v.string(),
    message: v.string(),
    status: v.string(),
    requestCode: v.string(),
    createdAt: v.number(),
    ...trackingMetaFields,
  })
    .index("by_phone", ["phone"])
    .index("by_status", ["status"])
    .index("by_createdAt", ["createdAt"]),

  membershipContracts: defineTable({
    subscriberName: v.string(),
    phone: v.string(),
    partnerName: v.string(),
    productName: v.string(),
    beneficiaryName: v.string(),
    status: v.string(),
    validFrom: v.string(),
    validUntil: v.string(),
    remainingUses: v.number(),
    maxDaysPerUse: v.number(),
    benefits: v.array(v.string()),
    createdAt: v.number(),
  })
    .index("by_phone", ["phone"])
    .index("by_name_phone", ["subscriberName", "phone"]),

  caregiverApplications: defineTable({
    name: v.string(),
    phone: v.string(),
    region: v.string(),
    experience: v.string(),
    availableStart: v.string(),
    status: v.string(),
    requestCode: v.string(),
    createdAt: v.number(),
    ...trackingMetaFields,
  })
    .index("by_phone", ["phone"])
    .index("by_status", ["status"])
    .index("by_createdAt", ["createdAt"]),

  partnerInquiries: defineTable({
    company: v.string(),
    contactName: v.string(),
    phone: v.string(),
    email: v.string(),
    partnershipType: v.string(),
    message: v.string(),
    status: v.string(),
    requestCode: v.string(),
    createdAt: v.number(),
    ...trackingMetaFields,
  })
    .index("by_phone", ["phone"])
    .index("by_status", ["status"])
    .index("by_createdAt", ["createdAt"]),

  careDiaries: defineTable({
    patientKey: v.string(),
    patientDisplayName: v.string(),
    guardianPhone: v.optional(v.string()),
    recordDate: v.string(),
    dateLabel: v.string(),
    statusLabel: v.string(),
    summary: v.string(),
    mealStatus: v.string(),
    sleepStatus: v.string(),
    activityStatus: v.string(),
    signalLevel: v.string(),
    timeline: v.array(
      v.object({
        time: v.string(),
        note: v.string(),
      })
    ),
    caregiverNote: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_patientKey", ["patientKey"])
    .index("by_guardianPhone", ["guardianPhone"]),

  mobileCareDiaries: defineTable({
    patientKey: v.string(),
    patientInfo: v.object({
      name: v.string(),
      age: v.string(),
      gender: v.string(),
      carerName: v.string(),
      startDate: v.string(),
      endDate: v.string(),
      totalDays: v.number(),
    }),
    records: v.array(
      v.object({
        date: v.string(),
        overall: v.string(),
        states: v.array(v.string()),
        scores: v.array(v.union(v.number(), v.null())),
        care: v.array(v.string()),
        family: v.array(v.string()),
      })
    ),
    updatedAt: v.number(),
  }).index("by_patientKey", ["patientKey"]),

  membershipProducts: defineTable({
    order: v.number(),
    code: v.string(),
    categoryLabel: v.string(),
    title: v.string(),
    description: v.string(),
    image: v.string(),
    imageAlt: v.string(),
    badgeText: v.string(),
    isLive: v.boolean(),
    href: v.optional(v.string()),
    tags: v.array(v.string()),
    footLabel: v.string(),
    footIcon: v.string(),
    isActive: v.boolean(),
  }).index("by_order", ["order"]),

  careArticles: defineTable({
    order: v.number(),
    category: v.string(),
    title: v.string(),
    bodyHtml: v.string(),
    theme: v.string(),
    kind: v.string(),
    tag: v.string(),
    visualTitle: v.string(),
    visualIcon: v.string(),
    visualCode: v.string(),
    visualClass: v.string(),
    isPublished: v.boolean(),
  }).index("by_order", ["order"]),

  faqItems: defineTable({
    order: v.number(),
    question: v.string(),
    answer: v.string(),
    isPublished: v.boolean(),
  }).index("by_order", ["order"]),

  newsItems: defineTable({
    order: v.number(),
    title: v.string(),
    summary: v.string(),
    publishedDate: v.string(),
    url: v.optional(v.string()),
    isPublished: v.boolean(),
  }).index("by_order", ["order"]),

  videoItems: defineTable({
    order: v.number(),
    title: v.string(),
    description: v.string(),
    url: v.string(),
    isPublished: v.boolean(),
  }).index("by_order", ["order"]),

  // ── Admin & Site Customization Tables ──
  siteSettings: defineTable({
    key: v.string(), // "hero" | "topBanner" | "footer" | "adminAuth"
    data: v.any(),
    updatedAt: v.number(),
  }).index("by_key", ["key"]),

  popups: defineTable({
    order: v.number(),
    title: v.string(),
    subtitle: v.optional(v.string()),
    bodyHtml: v.optional(v.string()),
    imageUrl: v.optional(v.string()),
    imageStorageId: v.optional(v.id("_storage")),
    linkUrl: v.optional(v.string()),
    linkLabel: v.optional(v.string()),
    position: v.string(), // "center" | "bottom-left" | "bottom-right" | "top-left"
    width: v.number(),
    isActive: v.boolean(),
    targetLanding: v.string(), // "all" | "main" | landing slug
    startDate: v.optional(v.string()),
    endDate: v.optional(v.string()),
    dismissHours: v.optional(v.number()),
    theme: v.optional(v.string()), // "light" | "dark"
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_order", ["order"]),

  landingPages: defineTable({
    slug: v.string(),
    name: v.string(),
    memo: v.optional(v.string()),
    isActive: v.boolean(),
    sourceSlug: v.optional(v.string()), // "main" or cloned slug
    metaTitle: v.optional(v.string()),
    metaDescription: v.optional(v.string()),
    heroOverride: v.optional(
      v.object({
        enabled: v.boolean(),
        bgType: v.optional(v.string()),
        bgImageUrl: v.optional(v.string()),
        bgStorageId: v.optional(v.id("_storage")),
        bgVideoUrl: v.optional(v.string()),
        bgColor: v.optional(v.string()),
        bgPositionX: v.optional(v.number()),
        bgPositionY: v.optional(v.number()),
        overlayOpacity: v.optional(v.number()),
        enableMotion: v.optional(v.boolean()),
        eyebrow: v.optional(v.string()),
        titleHtml: v.optional(v.string()),
        descriptionHtml: v.optional(v.string()),
        primaryBtnText: v.optional(v.string()),
        primaryBtnTarget: v.optional(v.string()),
        secondaryBtnText: v.optional(v.string()),
        secondaryBtnTarget: v.optional(v.string()),
      })
    ),
    topBannerOverride: v.optional(
      v.object({
        enabled: v.boolean(),
        isActive: v.boolean(),
        badgeText: v.optional(v.string()),
        message: v.string(),
        linkText: v.optional(v.string()),
        linkTarget: v.optional(v.string()),
        bgColor: v.optional(v.string()),
        textColor: v.optional(v.string()),
        dismissible: v.optional(v.boolean()),
      })
    ),
    sectionVisibility: v.optional(
      v.object({
        quickPaths: v.boolean(),
        services: v.boolean(),
        aiDiary: v.boolean(),
        membership: v.boolean(),
        membershipProducts: v.boolean(),
        quality: v.boolean(),
        partners: v.boolean(),
        stories: v.boolean(),
        faq: v.boolean(),
        closing: v.boolean(),
      })
    ),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_slug", ["slug"])
    .index("by_createdAt", ["createdAt"]),

  visitorLogs: defineTable({
    dateKey: v.string(), // YYYY-MM-DD (KST)
    hourKey: v.number(), // 0..23 (KST)
    timestamp: v.number(),
    sessionId: v.string(),
    visitorId: v.string(),
    ip: v.string(),
    path: v.string(),
    landingSlug: v.string(), // "main" or cloned slug
    referrer: v.string(),
    referrerDomain: v.string(),
    channel: v.string(), // naver, google, kakao, social, youtube, daum, direct, referral
    utmSource: v.optional(v.string()),
    utmMedium: v.optional(v.string()),
    utmCampaign: v.optional(v.string()),
    utmTerm: v.optional(v.string()),
    utmContent: v.optional(v.string()),
    deviceType: v.string(), // PC, Mobile, Tablet
    os: v.string(),
    browser: v.string(),
    userAgent: v.optional(v.string()),
    screenSize: v.optional(v.string()),
    language: v.optional(v.string()),
    converted: v.optional(v.boolean()),
    conversionCode: v.optional(v.string()),
    conversionType: v.optional(v.string()),
  })
    .index("by_dateKey", ["dateKey"])
    .index("by_timestamp", ["timestamp"])
    .index("by_landingSlug", ["landingSlug"])
    .index("by_sessionId", ["sessionId"])
    .index("by_ip", ["ip"]),
});
