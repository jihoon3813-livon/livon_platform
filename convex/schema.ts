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
  adLinkCode: v.optional(v.string()),
  adChannel: v.optional(v.string()),
  adCampaign: v.optional(v.string()),
  adType: v.optional(v.string()),
  adPartnerName: v.optional(v.string()),
  ip: v.optional(v.string()),
  sessionId: v.optional(v.string()),
  priority: v.optional(v.string()),
  assignee: v.optional(v.string()),
  adminMemo: v.optional(v.string()),
  updatedAt: v.optional(v.number()),
  statusHistory: v.optional(v.array(statusHistoryItem)),
};

export default defineSchema({
  // Minimal, non-contact receipt for idempotency, intake state and sync checkpoints.
  igLeadSync: defineTable({
    key: v.string(),
    careId: v.optional(v.id("careRequests")),
    syncedTo: v.optional(v.number()),
    updated: v.optional(v.number()),
    state: v.optional(v.union(
      v.literal("registered"), v.literal("invalid_phone"), v.literal("needs_consent_review")
    )),
  }).index("by_key", ["key"]).index("by_state", ["state"]),

  careRequests: defineTable({
    name: v.string(),
    phone: v.string(),
    region: v.string(),
    preferredStartDate: v.string(),
    message: v.optional(v.string()),
    productCode: v.optional(v.string()),
    productName: v.optional(v.string()),
    selectedOption: v.optional(v.string()),
    // Care-chat callback metadata (no fabricated names; atomic idempotency via externalId)
    externalId: v.optional(v.string()),
    requestType: v.optional(v.string()), // "care_callback"
    preferredWindow: v.optional(v.string()), // "any" | "am" | "pm"
    consentVersion: v.optional(v.string()),
    consentAcceptedAt: v.optional(v.string()),
    creative: v.optional(v.string()), // "direct" | "weekend_feed" | ...
    channelSource: v.optional(v.string()), // "web_chat" | "instagram_landing"
    status: v.string(),
    requestCode: v.string(),
    createdAt: v.number(),
    ...trackingMetaFields,
  })
    .index("by_phone", ["phone"])
    .index("by_requestCode", ["requestCode"])
    .index("by_externalId", ["externalId"])
    .index("by_status", ["status"])
    .index("by_createdAt", ["createdAt"]),

  careCallbackReceipts: defineTable({
    externalId: v.string(),
    payloadFingerprint: v.string(),
    receiptId: v.string(),
    careRequestId: v.id("careRequests"),
    consentAcceptedAt: v.string(),
    notificationStatus: v.string(), // "enqueued" | "skipped"
    createdAt: v.number(),
  }).index("by_externalId", ["externalId"]),

  careRegistrations: defineTable({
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
    status: v.string(),
    registrationCode: v.string(),
    adminMemo: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.optional(v.number()),
  })
    .index("by_receiverPhone", ["receiverPhone"])
    .index("by_patientPhone", ["patientPhone"])
    .index("by_registrationCode", ["registrationCode"])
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
    // KCC-style base landing & ad-channel link fields
    pageKind: v.optional(v.string()), // "base" | "ad_link" | "custom_clone"
    category: v.optional(v.string()), // 상품군/카테고리
    baseUrl: v.optional(v.string()), // 예: "/", "/smartcare", "/smartcare60"
    description: v.optional(v.string()), // 간단 소개
    baseLandingId: v.optional(v.id("landingPages")),
    baseLandingSlug: v.optional(v.string()),
    adCode: v.optional(v.string()), // ?ch=xxxxx 단축 추적 코드
    adChannel: v.optional(v.string()), // 광고채널명 (예: 인스타그램, 네이버 검색광고)
    adCampaign: v.optional(v.string()), // 광고 캠페인/링크 구분명
    adType: v.optional(v.string()), // 광고 유형/지면 (검색광고, 배너·피드 등)
    partnerId: v.optional(v.id("partners")),
    partnerName: v.optional(v.string()), // 귀속 파트너 ("직영" 또는 파트너명)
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
    .index("by_adCode", ["adCode"])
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
    adLinkCode: v.optional(v.string()),
    adChannel: v.optional(v.string()),
    adCampaign: v.optional(v.string()),
    adType: v.optional(v.string()),
    adPartnerName: v.optional(v.string()),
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
    .index("by_adLinkCode", ["adLinkCode"])
    .index("by_sessionId", ["sessionId"])
    .index("by_ip", ["ip"]),

  // ── Membership Portal, Partners & Service Management Tables ──
  partners: defineTable({
    name: v.string(),
    code: v.string(),
    loginId: v.string(),
    password: v.string(),
    businessNumber: v.optional(v.string()),
    contactName: v.optional(v.string()),
    phone: v.optional(v.string()),
    email: v.optional(v.string()),
    address: v.optional(v.string()),
    allowedServices: v.array(v.string()), // ["careplus", "lifecare"]
    status: v.string(), // "active" | "suspended"
    memo: v.optional(v.string()),
    sessions: v.optional(
      v.array(
        v.object({
          token: v.string(),
          expiresAt: v.number(),
        })
      )
    ),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_loginId", ["loginId"])
    .index("by_code", ["code"])
    .index("by_createdAt", ["createdAt"]),

  membershipMembers: defineTable({
    serviceType: v.string(), // "careplus" | "lifecare"
    partnerId: v.optional(v.id("partners")),
    partnerName: v.string(),
    loginId: v.string(),
    password: v.string(),
    name: v.string(),
    phone: v.string(),
    email: v.optional(v.string()),
    address: v.optional(v.string()),
    productName: v.string(),
    enrolledAt: v.string(),
    serviceScope: v.string(),
    serviceStartDate: v.string(),
    serviceEndDate: v.string(),
    status: v.string(), // "유효" | "중지" | "종료"
    careTargetType: v.optional(v.string()), // "본인" | "직계가족"
    careTargetRelation: v.optional(v.string()),
    careTargetName: v.optional(v.string()),
    careTargetPhone: v.optional(v.string()),
    familyRelation: v.optional(v.string()),
    familyName: v.optional(v.string()),
    familyPhone: v.optional(v.string()),
    memo: v.optional(v.string()),
    sessions: v.optional(
      v.array(
        v.object({
          token: v.string(),
          expiresAt: v.number(),
        })
      )
    ),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_serviceType", ["serviceType"])
    .index("by_loginId", ["loginId"])
    .index("by_partnerId", ["partnerId"])
    .index("by_phone", ["phone"]),

  membershipMemberHistory: defineTable({
    serviceType: v.string(), // "careplus" | "lifecare"
    action: v.string(), // "등록" | "일괄등록" | "수정" | "삭제" | "선택삭제"
    memberId: v.optional(v.id("membershipMembers")),
    loginId: v.string(),
    memberName: v.string(),
    partnerId: v.optional(v.id("partners")),
    partnerName: v.string(),
    actorRole: v.string(), // "admin" | "partner"
    actorName: v.string(),
    summary: v.string(),
    createdAt: v.number(),
  })
    .index("by_serviceType", ["serviceType"])
    .index("by_partnerId", ["partnerId"]),

  membershipServiceCatalog: defineTable({
    serviceType: v.string(), // "careplus" | "lifecare"
    name: v.string(),
    category: v.string(),
    description: v.optional(v.string()),
    defaultLimit: v.optional(v.string()),
    isActive: v.boolean(),
    order: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_serviceType", ["serviceType"]),

  membershipServiceUsages: defineTable({
    serviceType: v.string(), // "careplus" | "lifecare"
    memberId: v.id("membershipMembers"),
    memberName: v.string(),
    memberPhone: v.optional(v.string()),
    partnerId: v.optional(v.id("partners")),
    partnerName: v.string(),
    serviceName: v.string(),
    usageDate: v.string(),
    usageCount: v.number(),
    note: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_memberId", ["memberId"])
    .index("by_serviceType", ["serviceType"])
    .index("by_partnerId", ["partnerId"]),

  membershipApplications: defineTable({
    serviceType: v.string(), // "careplus" | "lifecare"
    kind: v.string(), // "service" | "partner" | "inquiry"
    memberId: v.optional(v.id("membershipMembers")),
    partnerId: v.optional(v.id("partners")),
    partnerName: v.optional(v.string()),
    applicantName: v.string(),
    phone: v.string(),
    email: v.optional(v.string()),
    company: v.optional(v.string()),
    serviceName: v.optional(v.string()),
    preferredDate: v.optional(v.string()),
    title: v.optional(v.string()),
    message: v.string(),
    status: v.string(), // "접수" | "확인중" | "완료" | "보류" | "취소"
    memberSnapshot: v.optional(v.any()),
    adminReply: v.optional(v.string()),
    repliedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_serviceType_kind", ["serviceType", "kind"])
    .index("by_memberId", ["memberId"])
    .index("by_partnerId", ["partnerId"]),

  membershipServiceSettings: defineTable({
    serviceType: v.string(), // "careplus" | "lifecare"
    displayName: v.string(),
    noticeText: v.optional(v.string()),
    contactPhone: v.optional(v.string()),
    contactEmail: v.optional(v.string()),
    defaultValidDays: v.optional(v.number()),
    allowSelfSignup: v.boolean(),
    updatedAt: v.number(),
  }).index("by_serviceType", ["serviceType"]),

  // ── Care-Chat Knowledge Base, Anonymous Feedback & Slack Curation ──
  careChatKnowledge: defineTable({
    category: v.string(), // "비용/견적" | "보험/특약" | "배정/일정" | "병원/재택" | "간병인/교육" | "AI간병일지" | "정책/금지"
    title: v.string(),
    questionPatterns: v.string(), // 쉼표 구분 핵심 질문/키워드
    approvedAnswer: v.string(), // 승인된 표준 답변 가이드 (개인정보·확약 금지)
    sourceType: v.string(), // "manual" | "slack_curated"
    sourceLabel: v.optional(v.string()), // 예: "#cs-상담전사 · 2026-12"
    priority: v.number(),
    isActive: v.boolean(),
    updatedBy: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_isActive", ["isActive"])
    .index("by_category", ["category"]),

  careChatFeedback: defineTable({
    dateKey: v.string(), // YYYY-MM-DD (KST)
    rating: v.string(), // "up" | "down"
    reasonTag: v.optional(v.string()), // allowlisted tag only (no free text)
    intent: v.string(), // match | cost | diary | insurance | contact | general | medical
    sourceMode: v.string(), // "ai" | "local"
    creative: v.string(), // direct | weekend_feed | ...
    adLinkCode: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_dateKey", ["dateKey"])
    .index("by_rating", ["rating"]),

  careChatSlackCandidates: defineTable({
    category: v.string(),
    suggestedTitle: v.string(),
    suggestedQuestion: v.string(), // PII-masked only
    suggestedAnswer: v.string(), // PII-masked only
    redactedCount: v.number(),
    sourceLabel: v.string(), // 예: "슬랙 JSON 업로드" | "슬랙 채널 웹훅"
    status: v.string(), // "pending" | "approved" | "rejected"
    promotedKnowledgeId: v.optional(v.id("careChatKnowledge")),
    createdAt: v.number(),
    reviewedAt: v.optional(v.number()),
  })
    .index("by_status", ["status"])
    .index("by_createdAt", ["createdAt"]),

  // Numeric-only OpenAI usage telemetry (never stores prompts, replies, or PII)
  careChatAiUsageLogs: defineTable({
    dateKey: v.string(), // YYYY-MM-DD (KST)
    monthKey: v.string(), // YYYY-MM (KST)
    source: v.string(), // "chat" | "kb_draft" | "test"
    model: v.string(),
    inputTokens: v.number(),
    outputTokens: v.number(),
    totalTokens: v.number(),
    estimatedCostUsd: v.number(),
    status: v.string(), // "ok" | "error" | "timeout" | "rate_limited"
    createdAt: v.number(),
  })
    .index("by_dateKey", ["dateKey"])
    .index("by_monthKey", ["monthKey"])
    .index("by_createdAt", ["createdAt"]),
});
