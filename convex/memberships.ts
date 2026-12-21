import { internalMutation, mutation, MutationCtx, query, QueryCtx } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";

// ── Shared Auth Helpers ──

function makeSessionToken(prefix: string) {
  const p1 = Math.random().toString(36).slice(2);
  const p2 = Math.random().toString(36).slice(2);
  const p3 = Date.now().toString(36);
  return `${prefix}_${p3}_${p1}${p2}`;
}

function todayKst(): string {
  const d = new Date(Date.now() + 9 * 60 * 60 * 1000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDaysKst(days: number): string {
  const d = new Date(Date.now() + 9 * 60 * 60 * 1000 + days * 86400000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

async function verifyAdminToken(ctx: QueryCtx | MutationCtx, token?: string): Promise<boolean> {
  if (!token) return false;
  const doc = await ctx.db
    .query("siteSettings")
    .withIndex("by_key", (q) => q.eq("key", "adminAuth"))
    .first();
  const tokens = (doc?.data?.tokens as Array<{ token: string; expiresAt: number }>) || [];
  const now = Date.now();
  return tokens.some((t) => t.token === token && t.expiresAt > now);
}

async function assertAdmin(ctx: QueryCtx | MutationCtx, token?: string) {
  const ok = await verifyAdminToken(ctx, token);
  if (!ok) {
    throw new Error("관리자 인증이 필요합니다. 다시 로그인해 주세요.");
  }
}

async function findPartnerByToken(ctx: QueryCtx | MutationCtx, partnerToken?: string) {
  if (!partnerToken) return null;
  const partners = await ctx.db.query("partners").collect();
  const now = Date.now();
  for (const p of partners) {
    if (p.status !== "active") continue;
    const sessions = p.sessions || [];
    if (sessions.some((s) => s.token === partnerToken && s.expiresAt > now)) {
      return p;
    }
  }
  return null;
}

async function assertActor(
  ctx: QueryCtx | MutationCtx,
  auth: { token?: string; partnerToken?: string },
  serviceType?: string
): Promise<{ role: "admin" } | { role: "partner"; partner: any }> {
  if (auth.token && (await verifyAdminToken(ctx, auth.token))) {
    return { role: "admin" };
  }
  if (auth.partnerToken) {
    const partner = await findPartnerByToken(ctx, auth.partnerToken);
    if (!partner) {
      throw new Error("제휴사 세션이 만료되었거나 유효하지 않습니다. 다시 로그인해 주세요.");
    }
    if (serviceType && !partner.allowedServices.includes(serviceType)) {
      throw new Error("해당 멤버십 서비스에 대한 접근 권한이 없습니다.");
    }
    return { role: "partner", partner };
  }
  throw new Error("인증이 필요합니다. 다시 로그인해 주세요.");
}

async function findMemberByToken(ctx: QueryCtx | MutationCtx, memberToken?: string) {
  if (!memberToken) return null;
  const members = await ctx.db.query("membershipMembers").collect();
  const now = Date.now();
  for (const m of members) {
    const sessions = m.sessions || [];
    if (sessions.some((s) => s.token === memberToken && s.expiresAt > now)) {
      return m;
    }
  }
  return null;
}

function sanitizeMember(m: any) {
  const { password, sessions, ...safe } = m;
  return safe;
}

function sanitizePartner(p: any) {
  const { sessions, ...safe } = p;
  return safe;
}

function buildMemberDiffSummary(prev: any, next: Record<string, any>, pwdChanged: boolean): string {
  const fields: Array<[string, string]> = [
    ["partnerName", "제휴사"],
    ["loginId", "회원번호"],
    ["name", "회원명"],
    ["phone", "연락처"],
    ["email", "이메일"],
    ["productName", "제휴상품명"],
    ["serviceScope", "이용범위"],
    ["enrolledAt", "가입일"],
    ["serviceStartDate", "적용일"],
    ["serviceEndDate", "종료일"],
    ["status", "유효상태"],
    ["careTargetType", "대상자구분"],
    ["careTargetRelation", "대상자관계"],
    ["careTargetName", "대상자명"],
    ["careTargetPhone", "대상자연락처"],
    ["familyRelation", "가족관계"],
    ["familyName", "가족성함"],
    ["familyPhone", "가족연락처"],
    ["memo", "메모"],
  ];
  const diffs: string[] = [];
  for (const [k, label] of fields) {
    const a = String(prev[k] ?? "").trim();
    const b = String(next[k] ?? "").trim();
    if (a !== b) diffs.push(`${label}: ${a || "-"} → ${b || "-"}`);
  }
  if (pwdChanged) diffs.push("비밀번호 변경");
  return diffs.length ? diffs.join(" / ") : "변경 사항 없음 (저장)";
}

async function logMemberHistory(
  ctx: MutationCtx,
  actor: { role: "admin" } | { role: "partner"; partner: any },
  entry: {
    serviceType: string;
    action: string;
    memberId?: Id<"membershipMembers">;
    loginId: string;
    memberName: string;
    partnerId?: Id<"partners">;
    partnerName: string;
    summary: string;
    createdAt: number;
  }
) {
  await ctx.db.insert("membershipMemberHistory", {
    ...entry,
    actorRole: actor.role,
    actorName: actor.role === "admin" ? "본사 관리자" : actor.partner.name,
  });
}

function buildMemberSnapshot(member: any) {
  return {
    loginId: member.loginId,
    name: member.name,
    phone: member.phone,
    email: member.email || "",
    partnerName: member.partnerName,
    productName: member.productName,
    enrolledAt: member.enrolledAt,
    serviceScope: member.serviceScope,
    serviceStartDate: member.serviceStartDate,
    serviceEndDate: member.serviceEndDate,
    status: member.status,
    careTargetType: member.careTargetType || "",
    careTargetRelation: member.careTargetRelation || "",
    careTargetName: member.careTargetName || "",
    careTargetPhone: member.careTargetPhone || "",
    familyRelation: member.familyRelation || "",
    familyName: member.familyName || "",
    familyPhone: member.familyPhone || "",
  };
}

function snapshotsEqual(a: any, b: any): boolean {
  if (!a || !b) return false;
  for (const key of Object.keys(b)) {
    if ((a[key] ?? "") !== (b[key] ?? "")) return false;
  }
  return true;
}

async function syncMemberRelatedRecords(
  ctx: any,
  member: any,
  prevLoginId?: string,
  now: number = Date.now()
) {
  const loginIds = new Set<string>();
  if (member.loginId) loginIds.add(String(member.loginId).trim());
  if (prevLoginId) loginIds.add(String(prevLoginId).trim());

  const [linkedApps, serviceApps, inquiryApps, usages] = await Promise.all([
    ctx.db
      .query("membershipApplications")
      .withIndex("by_memberId", (q: any) => q.eq("memberId", member._id))
      .collect(),
    ctx.db
      .query("membershipApplications")
      .withIndex("by_serviceType_kind", (q: any) =>
        q.eq("serviceType", member.serviceType).eq("kind", "service")
      )
      .collect(),
    ctx.db
      .query("membershipApplications")
      .withIndex("by_serviceType_kind", (q: any) =>
        q.eq("serviceType", member.serviceType).eq("kind", "inquiry")
      )
      .collect(),
    ctx.db
      .query("membershipServiceUsages")
      .withIndex("by_memberId", (q: any) => q.eq("memberId", member._id))
      .collect(),
  ]);

  const appMap = new Map<string, any>();
  for (const a of linkedApps) {
    if (a.kind !== "partner") appMap.set(String(a._id), a);
  }
  for (const a of [...serviceApps, ...inquiryApps]) {
    if (appMap.has(String(a._id)) || a.memberId) continue;
    const snapLoginId = String(a.memberSnapshot?.loginId || "").trim();
    if (snapLoginId && loginIds.has(snapLoginId)) {
      appMap.set(String(a._id), a);
    }
  }

  const nextSnap = buildMemberSnapshot(member);
  const nextEmail = member.email || "";
  let syncedApps = 0;
  let syncedUsages = 0;

  for (const a of appMap.values()) {
    const patch: Record<string, any> = {};
    if (a.memberId !== member._id) patch.memberId = member._id;
    if ((a.partnerId ?? undefined) !== (member.partnerId ?? undefined)) {
      patch.partnerId = member.partnerId;
    }
    if ((a.partnerName ?? "") !== (member.partnerName ?? "")) {
      patch.partnerName = member.partnerName;
    }
    if ((a.applicantName ?? "") !== (member.name ?? "")) {
      patch.applicantName = member.name;
    }
    if ((a.phone ?? "") !== (member.phone ?? "")) {
      patch.phone = member.phone;
    }
    if (a.kind === "inquiry" || a.email !== undefined) {
      if ((a.email ?? "") !== nextEmail) patch.email = nextEmail;
    }
    if (a.kind === "service" || a.memberSnapshot) {
      if (!snapshotsEqual(a.memberSnapshot, nextSnap)) {
        patch.memberSnapshot = nextSnap;
      }
    }
    if (Object.keys(patch).length > 0) {
      patch.updatedAt = now;
      await ctx.db.patch(a._id, patch);
      syncedApps++;
    }
  }

  for (const u of usages) {
    const patch: Record<string, any> = {};
    if ((u.memberName ?? "") !== (member.name ?? "")) patch.memberName = member.name;
    if ((u.memberPhone ?? "") !== (member.phone ?? "")) patch.memberPhone = member.phone;
    if ((u.partnerId ?? undefined) !== (member.partnerId ?? undefined)) {
      patch.partnerId = member.partnerId;
    }
    if ((u.partnerName ?? "") !== (member.partnerName ?? "")) {
      patch.partnerName = member.partnerName;
    }
    if (Object.keys(patch).length > 0) {
      patch.updatedAt = now;
      await ctx.db.patch(u._id, patch);
      syncedUsages++;
    }
  }

  return { syncedApps, syncedUsages };
}

async function syncPartnerNameRelatedRecords(
  ctx: any,
  partnerId: Id<"partners">,
  nextPartnerName: string,
  now: number = Date.now()
) {
  const [members, apps, usages] = await Promise.all([
    ctx.db
      .query("membershipMembers")
      .withIndex("by_partnerId", (q: any) => q.eq("partnerId", partnerId))
      .collect(),
    ctx.db
      .query("membershipApplications")
      .withIndex("by_partnerId", (q: any) => q.eq("partnerId", partnerId))
      .collect(),
    ctx.db
      .query("membershipServiceUsages")
      .withIndex("by_partnerId", (q: any) => q.eq("partnerId", partnerId))
      .collect(),
  ]);

  for (const m of members) {
    if (m.partnerName !== nextPartnerName) {
      await ctx.db.patch(m._id, { partnerName: nextPartnerName, updatedAt: now });
    }
  }
  for (const a of apps) {
    const patch: Record<string, any> = {};
    if (a.partnerName !== nextPartnerName) patch.partnerName = nextPartnerName;
    if (a.memberSnapshot && a.memberSnapshot.partnerName !== nextPartnerName) {
      patch.memberSnapshot = { ...a.memberSnapshot, partnerName: nextPartnerName };
    }
    if (Object.keys(patch).length > 0) {
      patch.updatedAt = now;
      await ctx.db.patch(a._id, patch);
    }
  }
  for (const u of usages) {
    if (u.partnerName !== nextPartnerName) {
      await ctx.db.patch(u._id, { partnerName: nextPartnerName, updatedAt: now });
    }
  }
}

const DEFAULT_CATALOG: Record<
  string,
  Array<{ name: string; category: string; description: string; defaultLimit: string; order: number }>
> = {
  careplus: [
    {
      name: "전문 간병인 지원",
      category: "간병 지원",
      description: "LivOn Care 직영 전문 간병인 배정 및 돌봄 지원 (최장 3·6·9일)",
      defaultLimit: "상품별 최장 3~9일",
      order: 1,
    },
    {
      name: "평상시 건강관리",
      category: "건강관리",
      description: "전문 의료진 1:1 건강상담, 병원·명의 안내 및 예약 대행",
      defaultLimit: "연중 상시",
      order: 2,
    },
    {
      name: "가족 건강관리",
      category: "건강관리",
      description: "가족 건강검진 우대 예약 및 심리·영양 상담 지원",
      defaultLimit: "연 2회 우대",
      order: 3,
    },
    {
      name: "주요질병 치료지원",
      category: "치료지원",
      description: "중대질환 진단 시 진료 동행, 간호사 방문 및 회복 케어",
      defaultLimit: "진단 시 지원",
      order: 4,
    },
  ],
  lifecare: [
    {
      name: "맞춤 간병 지원",
      category: "간병",
      description: "병원·재가 전문 간병인 배정 서비스",
      defaultLimit: "라이프케어 160/320 포인트 차감",
      order: 1,
    },
    {
      name: "병원 동행 서비스",
      category: "동행",
      description: "외래 진료·검사 시 전담 매니저 동행 및 결과 안내",
      defaultLimit: "회당 신청 가능",
      order: 2,
    },
    {
      name: "가사·생활 지원",
      category: "가사",
      description: "가정 내 정리정돈, 식사 준비 등 일상 생활 케어",
      defaultLimit: "회당 신청 가능",
      order: 3,
    },
    {
      name: "스마트 홈케어",
      category: "홈케어",
      description: "주거 환경 점검 및 시니어 안전 케어 서비스",
      defaultLimit: "상품 기준 적용",
      order: 4,
    },
  ],
};

// ── 1. Public & Member Portal Endpoints ──

export const getPublicPortalInfo = query({
  args: {
    serviceType: v.string(),
  },
  handler: async (ctx, args) => {
    const partners = await ctx.db.query("partners").collect();
    const activePartners = partners
      .filter((p) => p.status === "active" && p.allowedServices.includes(args.serviceType))
      .map((p) => ({ _id: p._id, name: p.name, code: p.code }));

    const catalogDocs = await ctx.db
      .query("membershipServiceCatalog")
      .withIndex("by_serviceType", (q) => q.eq("serviceType", args.serviceType))
      .collect();

    const activeCatalog =
      catalogDocs.length > 0
        ? catalogDocs
            .filter((c) => c.isActive)
            .sort((a, b) => a.order - b.order)
            .map((c) => ({
              _id: c._id,
              name: c.name,
              category: c.category,
              description: c.description || "",
              defaultLimit: c.defaultLimit || "",
            }))
        : (DEFAULT_CATALOG[args.serviceType] || []).map((c, idx) => ({
            _id: `default_${idx}`,
            ...c,
          }));

    const settings = await ctx.db
      .query("membershipServiceSettings")
      .withIndex("by_serviceType", (q) => q.eq("serviceType", args.serviceType))
      .first();

    return {
      partners: activePartners,
      catalog: activeCatalog,
      settings: settings || {
        serviceType: args.serviceType,
        displayName: args.serviceType === "careplus" ? "케어PLUS 3/6/9" : "라이프케어 160/320",
        allowSelfSignup: true,
        contactPhone: "1522-9478",
        contactEmail: "care@livoncare.co.kr",
        defaultValidDays: 365,
      },
    };
  },
});

export const registerMember = mutation({
  args: {
    serviceType: v.string(),
    partnerId: v.optional(v.id("partners")),
    partnerName: v.optional(v.string()),
    loginId: v.string(),
    password: v.string(),
    name: v.string(),
    phone: v.string(),
    email: v.optional(v.string()),
    productName: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const loginId = args.loginId.trim();
    if (loginId.length < 3) {
      throw new Error("아이디는 3자 이상 입력해 주세요.");
    }
    if (args.password.trim().length < 4) {
      throw new Error("비밀번호는 4자 이상 입력해 주세요.");
    }

    const existing = await ctx.db
      .query("membershipMembers")
      .withIndex("by_loginId", (q) => q.eq("loginId", loginId))
      .first();
    if (existing) {
      throw new Error("이미 사용 중인 아이디입니다. 다른 아이디를 입력해 주세요.");
    }

    let resolvedPartnerId = args.partnerId;
    let resolvedPartnerName = (args.partnerName || "").trim() || "일반 제휴";
    if (resolvedPartnerId) {
      const p = await ctx.db.get(resolvedPartnerId);
      if (p) resolvedPartnerName = p.name;
    }

    const now = Date.now();
    const today = todayKst();
    const token = makeSessionToken("mem");
    const expiresAt = now + 7 * 24 * 60 * 60 * 1000;

    const defaultProduct =
      args.serviceType === "careplus"
        ? "케어PLUS 3 (LITE)"
        : "라이프케어 160";
    const defaultScope =
      args.serviceType === "careplus"
        ? "전문 간병인 지원 + 건강관리 2종"
        : "간병·병원 동행·가사 지원·스마트 홈케어";

    const id = await ctx.db.insert("membershipMembers", {
      serviceType: args.serviceType,
      partnerId: resolvedPartnerId,
      partnerName: resolvedPartnerName,
      loginId,
      password: args.password.trim(),
      name: args.name.trim(),
      phone: args.phone.trim(),
      email: args.email?.trim() || "",
      address: "",
      productName: args.productName?.trim() || defaultProduct,
      enrolledAt: today,
      serviceScope: defaultScope,
      serviceStartDate: today,
      serviceEndDate: addDaysKst(365),
      status: "유효",
      memo: "회원 직접 가입",
      sessions: [{ token, expiresAt }],
      createdAt: now,
      updatedAt: now,
    });

    const created = await ctx.db.get(id);
    return { token, member: sanitizeMember(created) };
  },
});

export const loginMember = mutation({
  args: {
    name: v.string(),
    phone: v.string(),
    serviceType: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const cleanName = args.name.trim();
    const cleanPhone = args.phone.replace(/\D/g, "");
    if (!cleanName || cleanPhone.length < 8) {
      throw new Error("이름과 연락처를 정확히 입력해 주세요.");
    }

    const all = await ctx.db.query("membershipMembers").collect();
    const member =
      all.find(
        (m) =>
          m.name.trim() === cleanName &&
          m.phone.replace(/\D/g, "") === cleanPhone &&
          (!args.serviceType || m.serviceType === args.serviceType)
      ) || null;

    if (!member) {
      throw new Error("입력하신 회원정보가 일치하지 않습니다. 가입하신 제휴사에 문의해 주세요.");
    }

    const now = Date.now();
    const token = makeSessionToken("mem");
    const expiresAt = now + 7 * 24 * 60 * 60 * 1000;
    const sessions = (member.sessions || []).filter((s) => s.expiresAt > now).slice(-9);
    sessions.push({ token, expiresAt });

    await ctx.db.patch(member._id, { sessions, updatedAt: now });
    return { token, member: sanitizeMember(member) };
  },
});

export const devQuickLoginMember = mutation({
  args: {
    serviceType: v.string(),
  },
  handler: async (ctx, args) => {
    const loginId = `dev_${args.serviceType}`;
    let member = await ctx.db
      .query("membershipMembers")
      .withIndex("by_loginId", (q) => q.eq("loginId", loginId))
      .first();

    const now = Date.now();
    const today = todayKst();
    const token = makeSessionToken("mem");
    const expiresAt = now + 7 * 24 * 60 * 60 * 1000;

    if (!member) {
      const id = await ctx.db.insert("membershipMembers", {
        serviceType: args.serviceType,
        partnerName: "교보다솜케어 (테스트)",
        loginId,
        password: "dev1234",
        name: "김리본 (테스트)",
        phone: "010-1234-5678",
        email: "dev@livoncare.co.kr",
        address: "서울시 강남구 테헤란로 123",
        productName:
          args.serviceType === "careplus"
            ? "케어PLUS 3 (LITE)"
            : "라이프케어 160",
        enrolledAt: today,
        serviceScope:
          args.serviceType === "careplus"
            ? "전문 간병인 지원 + 건강관리 2종"
            : "간병·병원 동행·가사 지원·스마트 홈케어",
        serviceStartDate: today,
        serviceEndDate: addDaysKst(365),
        status: "유효",
        memo: "개발 환경 테스트 회원",
        sessions: [{ token, expiresAt }],
        createdAt: now,
        updatedAt: now,
      });
      member = await ctx.db.get(id);
    } else {
      const sessions = (member.sessions || []).filter((s) => s.expiresAt > now).slice(-9);
      sessions.push({ token, expiresAt });
      await ctx.db.patch(member._id, { sessions, updatedAt: now });
    }

    return { token, member: sanitizeMember(member) };
  },
});

export const logoutMember = mutation({
  args: { memberToken: v.string() },
  handler: async (ctx, args) => {
    const member = await findMemberByToken(ctx, args.memberToken);
    if (member) {
      const sessions = (member.sessions || []).filter((s) => s.token !== args.memberToken);
      await ctx.db.patch(member._id, { sessions });
    }
    return { ok: true };
  },
});

export const getMyPageData = query({
  args: { memberToken: v.string() },
  handler: async (ctx, args) => {
    const member = await findMemberByToken(ctx, args.memberToken);
    if (!member) {
      return { authenticated: false };
    }

    const sameTypeMembers = await ctx.db
      .query("membershipMembers")
      .withIndex("by_serviceType", (q) => q.eq("serviceType", member.serviceType))
      .collect();
    const myPersonKey = makePersonKey(member.name, member.phone, member.loginId);
    const myAccounts = sameTypeMembers
      .filter((m) => makePersonKey(m.name, m.phone, m.loginId) === myPersonKey)
      .sort((a, b) => String(a.loginId || "").localeCompare(String(b.loginId || ""), "ko"));

    const catalogDocs = await ctx.db
      .query("membershipServiceCatalog")
      .withIndex("by_serviceType", (q) => q.eq("serviceType", member.serviceType))
      .collect();
    const catalog =
      catalogDocs.length > 0
        ? catalogDocs.filter((c) => c.isActive).sort((a, b) => a.order - b.order)
        : (DEFAULT_CATALOG[member.serviceType] || []).map((c, idx) => ({ _id: `default_${idx}`, ...c }));

    const allApps = await ctx.db.query("membershipApplications").collect();
    const allUsages = await ctx.db
      .query("membershipServiceUsages")
      .withIndex("by_serviceType", (q) => q.eq("serviceType", member.serviceType))
      .collect();

    const myAccountIdSet = new Set(myAccounts.map((m) => String(m._id)));
    const myLoginIdSet = new Set(myAccounts.map((m) => String(m.loginId || "").trim()));

    const relevantApps = allApps.filter((a) => {
      if (a.serviceType !== member.serviceType) return false;
      if (a.memberId && myAccountIdSet.has(String(a.memberId))) return true;
      const snapLoginId = String(a.memberSnapshot?.loginId || "").trim();
      return Boolean(snapLoginId && myLoginIdSet.has(snapLoginId));
    });
    const relevantUsages = allUsages.filter((u) => myAccountIdSet.has(String(u.memberId)));

    const enrichment = buildMemberEnrichment(myAccounts, relevantApps, relevantUsages, catalogDocs);

    const accounts = myAccounts.map((acc) => {
      const accIdStr = String(acc._id);
      const accUsages = relevantUsages
        .filter((u) => String(u.memberId) === accIdStr)
        .sort((a, b) => (b.usageDate || "").localeCompare(a.usageDate || "") || b.createdAt - a.createdAt);
      const accAllApps = relevantApps
        .filter((a) => {
          if (a.memberId && String(a.memberId) === accIdStr) return true;
          return !a.memberId && String(a.memberSnapshot?.loginId || "").trim() === String(acc.loginId || "").trim();
        })
        .sort((a, b) => b.createdAt - a.createdAt);
      const accApplications = accAllApps.filter((a) => a.kind === "service");
      const accInquiries = accAllApps.filter((a) => a.kind === "inquiry");
      const summary = enrichment.accountSummaryById.get(accIdStr);

      return {
        member: sanitizeMember(acc),
        usages: accUsages,
        applications: accApplications,
        inquiries: accInquiries,
        totalUsageCount: accUsages.reduce((s, u) => s + Number(u.usageCount || 1), 0),
        buckets: summary?.buckets || null,
        overallState: summary?.overallState || "empty",
        overallStateLabel: summary?.overallStateLabel || "비어있음",
      };
    });

    const primaryAccount =
      accounts.find((a) => String(a.member._id) === String(member._id)) || accounts[0];

    return {
      authenticated: true,
      member: primaryAccount ? primaryAccount.member : sanitizeMember(member),
      usages: primaryAccount ? primaryAccount.usages : [],
      applications: primaryAccount ? primaryAccount.applications : [],
      inquiries: primaryAccount ? primaryAccount.inquiries : [],
      accounts,
      catalog,
    };
  },
});

export const updateMyProfile = mutation({
  args: {
    memberToken: v.string(),
    phone: v.optional(v.string()),
    email: v.optional(v.string()),
    address: v.optional(v.string()),
    newPassword: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const member = await findMemberByToken(ctx, args.memberToken);
    if (!member) {
      throw new Error("로그인이 필요합니다.");
    }
    const patch: Record<string, any> = { updatedAt: Date.now() };
    if (args.phone !== undefined) patch.phone = args.phone.trim();
    if (args.email !== undefined) patch.email = args.email.trim();
    if (args.address !== undefined) patch.address = args.address.trim();
    if (args.newPassword && args.newPassword.trim().length > 0) {
      if (args.newPassword.trim().length < 4) {
        throw new Error("비밀번호는 4자 이상 입력해 주세요.");
      }
      patch.password = args.newPassword.trim();
    }
    await ctx.db.patch(member._id, patch);
    const updated = await ctx.db.get(member._id);
    if (updated) {
      await syncMemberRelatedRecords(ctx, updated, member.loginId, patch.updatedAt);
    }
    return { member: sanitizeMember(updated) };
  },
});

export const submitPartnerProposal = mutation({
  args: {
    serviceType: v.string(),
    company: v.string(),
    contactName: v.string(),
    phone: v.string(),
    email: v.optional(v.string()),
    title: v.optional(v.string()),
    message: v.string(),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const id = await ctx.db.insert("membershipApplications", {
      serviceType: args.serviceType,
      kind: "partner",
      company: args.company.trim(),
      applicantName: args.contactName.trim(),
      phone: args.phone.trim(),
      email: args.email?.trim() || "",
      title: args.title?.trim() || "제휴 제안",
      message: args.message.trim(),
      status: "접수",
      createdAt: now,
      updatedAt: now,
    });
    await ctx.scheduler.runAfter(0, internal.submissions.notifyDiscordWebhook, {
      category: `${args.serviceType === "lifecare" ? "라이프케어" : "케어플러스"} · 제휴 제안`,
      code: String(id).slice(-8).toUpperCase(),
      name: `${args.company.trim()} (${args.contactName.trim()})`,
      phone: args.phone.trim(),
      source: args.serviceType,
      option: args.title?.trim() || "제휴 제안",
      message: args.message.trim(),
    });
    return { id, ok: true };
  },
});

export const submitServiceApplication = mutation({
  args: {
    serviceType: v.string(),
    memberToken: v.optional(v.string()),
    memberId: v.optional(v.id("membershipMembers")),
    applicantName: v.string(),
    phone: v.string(),
    partnerName: v.optional(v.string()),
    serviceName: v.string(),
    preferredDate: v.optional(v.string()),
    message: v.string(),
  },
  handler: async (ctx, args) => {
    const tokenMember = args.memberToken ? await findMemberByToken(ctx, args.memberToken) : null;
    let member = tokenMember;
    if (tokenMember && args.memberId && String(args.memberId) !== String(tokenMember._id)) {
      const requested = await ctx.db.get(args.memberId);
      if (!requested) {
        throw new Error("선택하신 가입 구좌를 찾을 수 없습니다.");
      }
      const samePerson =
        requested.serviceType === tokenMember.serviceType &&
        makePersonKey(requested.name, requested.phone, requested.loginId) ===
          makePersonKey(tokenMember.name, tokenMember.phone, tokenMember.loginId);
      if (!samePerson) {
        throw new Error("본인 소유의 가입 구좌만 선택할 수 있습니다.");
      }
      member = requested;
    }
    const now = Date.now();
    const memberSnapshot = member
      ? {
          loginId: member.loginId,
          name: member.name,
          phone: member.phone,
          email: member.email || "",
          partnerName: member.partnerName,
          productName: member.productName,
          enrolledAt: member.enrolledAt,
          serviceScope: member.serviceScope,
          serviceStartDate: member.serviceStartDate,
          serviceEndDate: member.serviceEndDate,
          status: member.status,
          careTargetType: member.careTargetType || "",
          careTargetRelation: member.careTargetRelation || "",
          careTargetName: member.careTargetName || "",
          careTargetPhone: member.careTargetPhone || "",
          familyRelation: member.familyRelation || "",
          familyName: member.familyName || "",
          familyPhone: member.familyPhone || "",
        }
      : {
          name: args.applicantName.trim(),
          phone: args.phone.trim(),
          partnerName: args.partnerName?.trim() || "미확인",
          productName: "-",
          enrolledAt: "-",
          serviceScope: "-",
          serviceStartDate: "-",
          serviceEndDate: "-",
          status: "-",
        };

    const id = await ctx.db.insert("membershipApplications", {
      serviceType: args.serviceType,
      kind: "service",
      memberId: member?._id,
      partnerId: member?.partnerId,
      partnerName: member?.partnerName || args.partnerName?.trim() || "",
      applicantName: args.applicantName.trim() || member?.name || "",
      phone: args.phone.trim() || member?.phone || "",
      serviceName: args.serviceName.trim(),
      preferredDate: args.preferredDate?.trim() || "",
      title: args.serviceName.trim(),
      message: args.message.trim(),
      status: "신청중",
      memberSnapshot,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.scheduler.runAfter(0, internal.submissions.notifyDiscordWebhook, {
      category: `${args.serviceType === "lifecare" ? "라이프케어" : "케어플러스"} · 서비스 신청`,
      code: String(id).slice(-8).toUpperCase(),
      name: `${args.applicantName.trim() || member?.name || "-"}${member?.loginId ? ` (${member.loginId})` : ""}`,
      phone: args.phone.trim() || member?.phone || "-",
      source: member?.partnerName || args.partnerName?.trim() || args.serviceType,
      option: args.serviceName.trim(),
      message: args.message.trim(),
    });
    return { id, ok: true, memberId: member?._id };
  },
});

export const submitMemberInquiry = mutation({
  args: {
    memberToken: v.string(),
    memberId: v.optional(v.id("membershipMembers")),
    title: v.string(),
    message: v.string(),
  },
  handler: async (ctx, args) => {
    const tokenMember = await findMemberByToken(ctx, args.memberToken);
    if (!tokenMember) {
      throw new Error("로그인이 필요합니다.");
    }
    let member = tokenMember;
    if (args.memberId && String(args.memberId) !== String(tokenMember._id)) {
      const requested = await ctx.db.get(args.memberId);
      if (
        requested &&
        requested.serviceType === tokenMember.serviceType &&
        makePersonKey(requested.name, requested.phone, requested.loginId) ===
          makePersonKey(tokenMember.name, tokenMember.phone, tokenMember.loginId)
      ) {
        member = requested;
      }
    }
    const now = Date.now();
    const id = await ctx.db.insert("membershipApplications", {
      serviceType: member.serviceType,
      kind: "inquiry",
      memberId: member._id,
      partnerId: member.partnerId,
      partnerName: member.partnerName,
      applicantName: member.name,
      phone: member.phone,
      email: member.email || "",
      title: args.title.trim(),
      message: args.message.trim(),
      status: "접수",
      createdAt: now,
      updatedAt: now,
    });
    await ctx.scheduler.runAfter(0, internal.submissions.notifyDiscordWebhook, {
      category: `${member.serviceType === "lifecare" ? "라이프케어" : "케어플러스"} · 1:1 문의`,
      code: String(id).slice(-8).toUpperCase(),
      name: member.name,
      phone: member.phone,
      source: member.partnerName || member.serviceType,
      option: args.title.trim(),
      message: args.message.trim(),
    });
    return { id, ok: true };
  },
});

// ── 2. Partner Console Auth & Self Settings ──

export const loginPartner = mutation({
  args: {
    loginId: v.string(),
    password: v.string(),
  },
  handler: async (ctx, args) => {
    const partner = await ctx.db
      .query("partners")
      .withIndex("by_loginId", (q) => q.eq("loginId", args.loginId.trim()))
      .first();
    if (!partner || partner.password !== args.password) {
      throw new Error("제휴사 아이디 또는 비밀번호가 올바르지 않습니다.");
    }
    if (partner.status !== "active") {
      throw new Error("현재 이용이 중지된 제휴사 계정입니다. 관리자에게 문의해 주세요.");
    }
    const now = Date.now();
    const token = makeSessionToken("ptr");
    const expiresAt = now + 7 * 24 * 60 * 60 * 1000;
    const sessions = (partner.sessions || []).filter((s) => s.expiresAt > now).slice(-9);
    sessions.push({ token, expiresAt });
    await ctx.db.patch(partner._id, { sessions, updatedAt: now });
    return { token, partner: sanitizePartner(partner) };
  },
});

export const verifyPartnerSession = query({
  args: { partnerToken: v.string() },
  handler: async (ctx, args) => {
    const partner = await findPartnerByToken(ctx, args.partnerToken);
    if (!partner) return { valid: false };
    return { valid: true, partner: sanitizePartner(partner) };
  },
});

export const logoutPartner = mutation({
  args: { partnerToken: v.string() },
  handler: async (ctx, args) => {
    const partner = await findPartnerByToken(ctx, args.partnerToken);
    if (partner) {
      const sessions = (partner.sessions || []).filter((s) => s.token !== args.partnerToken);
      await ctx.db.patch(partner._id, { sessions });
    }
    return { ok: true };
  },
});

export const updatePartnerSelfSettings = mutation({
  args: {
    partnerToken: v.string(),
    loginId: v.string(),
    newPassword: v.optional(v.string()),
    contactName: v.optional(v.string()),
    phone: v.optional(v.string()),
    email: v.optional(v.string()),
    address: v.optional(v.string()),
    businessNumber: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const partner = await findPartnerByToken(ctx, args.partnerToken);
    if (!partner) {
      throw new Error("제휴사 인증이 필요합니다.");
    }
    const nextLoginId = args.loginId.trim();
    if (nextLoginId.length < 3) {
      throw new Error("아이디는 3자 이상 입력해 주세요.");
    }
    if (nextLoginId !== partner.loginId) {
      const dup = await ctx.db
        .query("partners")
        .withIndex("by_loginId", (q) => q.eq("loginId", nextLoginId))
        .first();
      if (dup && dup._id !== partner._id) {
        throw new Error("이미 사용 중인 제휴사 아이디입니다.");
      }
    }

    const patch: Record<string, any> = {
      loginId: nextLoginId,
      contactName: args.contactName?.trim() || "",
      phone: args.phone?.trim() || "",
      email: args.email?.trim() || "",
      address: args.address?.trim() || "",
      businessNumber: args.businessNumber?.trim() || "",
      updatedAt: Date.now(),
    };
    if (args.newPassword && args.newPassword.trim().length > 0) {
      if (args.newPassword.trim().length < 4) {
        throw new Error("비밀번호는 4자 이상 입력해 주세요.");
      }
      patch.password = args.newPassword.trim();
    }
    await ctx.db.patch(partner._id, patch);
    const updated = await ctx.db.get(partner._id);
    return { partner: sanitizePartner(updated) };
  },
});

// ── 3. Admin Unified Hub: Partner Management ──

export const listPartners = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await assertAdmin(ctx, args.token);
    const [partners, members] = await Promise.all([
      ctx.db.query("partners").order("desc").collect(),
      ctx.db.query("membershipMembers").collect(),
    ]);

    return partners.map((p) => {
      const pMembers = members.filter((m) => m.partnerId === p._id || m.partnerName === p.name);
      return {
        ...sanitizePartner(p),
        careplusCount: pMembers.filter((m) => m.serviceType === "careplus").length,
        lifecareCount: pMembers.filter((m) => m.serviceType === "lifecare").length,
        totalMembers: pMembers.length,
      };
    });
  },
});

export const savePartner = mutation({
  args: {
    token: v.string(),
    id: v.optional(v.id("partners")),
    name: v.string(),
    code: v.string(),
    loginId: v.string(),
    password: v.optional(v.string()),
    businessNumber: v.optional(v.string()),
    contactName: v.optional(v.string()),
    phone: v.optional(v.string()),
    email: v.optional(v.string()),
    address: v.optional(v.string()),
    allowedServices: v.array(v.string()),
    status: v.string(),
    memo: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await assertAdmin(ctx, args.token);
    const now = Date.now();
    const loginId = args.loginId.trim();
    if (loginId.length < 3) throw new Error("제휴사 아이디는 3자 이상 입력해 주세요.");

    const dup = await ctx.db
      .query("partners")
      .withIndex("by_loginId", (q) => q.eq("loginId", loginId))
      .first();
    if (dup && dup._id !== args.id) {
      throw new Error("이미 존재하는 제휴사 아이디입니다.");
    }

    if (args.id) {
      const existing = await ctx.db.get(args.id);
      if (!existing) throw new Error("제휴사를 찾을 수 없습니다.");
      const patch: Record<string, any> = {
        name: args.name.trim(),
        code: args.code.trim().toUpperCase(),
        loginId,
        businessNumber: args.businessNumber?.trim() || "",
        contactName: args.contactName?.trim() || "",
        phone: args.phone?.trim() || "",
        email: args.email?.trim() || "",
        address: args.address?.trim() || "",
        allowedServices: args.allowedServices,
        status: args.status,
        memo: args.memo?.trim() || "",
        updatedAt: now,
      };
      if (args.password && args.password.trim().length > 0) {
        patch.password = args.password.trim();
      }
      await ctx.db.patch(args.id, patch);
      if (existing.name !== patch.name) {
        await syncPartnerNameRelatedRecords(ctx, args.id, patch.name, now);
      }
      return { id: args.id };
    } else {
      const pwd = (args.password || "").trim() || "partner1234";
      const id = await ctx.db.insert("partners", {
        name: args.name.trim(),
        code: args.code.trim().toUpperCase(),
        loginId,
        password: pwd,
        businessNumber: args.businessNumber?.trim() || "",
        contactName: args.contactName?.trim() || "",
        phone: args.phone?.trim() || "",
        email: args.email?.trim() || "",
        address: args.address?.trim() || "",
        allowedServices: args.allowedServices,
        status: args.status || "active",
        memo: args.memo?.trim() || "",
        sessions: [],
        createdAt: now,
        updatedAt: now,
      });
      return { id };
    }
  },
});

export const deletePartner = mutation({
  args: { token: v.string(), id: v.id("partners") },
  handler: async (ctx, args) => {
    await assertAdmin(ctx, args.token);
    await ctx.db.delete(args.id);
    return { ok: true };
  },
});

export const adminImpersonatePartner = mutation({
  args: { token: v.string(), partnerId: v.id("partners") },
  handler: async (ctx, args) => {
    await assertAdmin(ctx, args.token);
    const partner = await ctx.db.get(args.partnerId);
    if (!partner) throw new Error("제휴사를 찾을 수 없습니다.");
    const now = Date.now();
    const ptrToken = makeSessionToken("ptr");
    const expiresAt = now + 7 * 24 * 60 * 60 * 1000;
    const sessions = (partner.sessions || []).filter((s) => s.expiresAt > now).slice(-9);
    sessions.push({ token: ptrToken, expiresAt });
    await ctx.db.patch(partner._id, { sessions, updatedAt: now });
    return { partnerToken: ptrToken, partner: sanitizePartner(partner) };
  },
});

function normalizePhoneDigits(phone?: string): string {
  return String(phone || "").replace(/\D/g, "");
}

function makePersonKey(name?: string, phone?: string, fallbackId?: string): string {
  const n = String(name || "").trim().replace(/\s+/g, "").toLowerCase();
  const p = normalizePhoneDigits(phone);
  if (n && p) return `${n}|${p}`;
  if (p) return `phone:${p}`;
  if (n) return `name:${n}`;
  return `id:${fallbackId || "unknown"}`;
}

function isCareServiceName(serviceName?: string, category?: string): boolean {
  return `${serviceName || ""} ${category || ""}`.includes("간병");
}

type ServiceBucketKey = "care" | "normal" | "family";
type ServiceBucketState = "applying" | "in_progress" | "completed" | "cancelled" | "empty";

function classifyServiceBucket(serviceName?: string, category?: string): ServiceBucketKey {
  const s = `${serviceName || ""} ${category || ""}`;
  if (s.includes("간병")) return "care";
  if (s.includes("가족")) return "family";
  return "normal";
}

function bucketStateLabel(state: ServiceBucketState): string {
  switch (state) {
    case "completed": return "완료";
    case "in_progress": return "진행중";
    case "applying": return "신청중";
    case "cancelled": return "취소";
    default: return "비어있음";
  }
}

function bucketStatePriority(state: ServiceBucketState): number {
  switch (state) {
    case "completed": return 4;
    case "in_progress": return 3;
    case "applying": return 2;
    case "cancelled": return 1;
    default: return 0;
  }
}

function mapAppStatusToBucketState(status?: string): ServiceBucketState {
  if (status === "완료") return "completed";
  if (status === "진행중" || status === "확인중" || status === "보류") return "in_progress";
  if (status === "취소") return "cancelled";
  return "applying"; // "신청중", "접수" 및 기본값
}

function normalizeAppStatusKo(status?: string): string {
  if (status === "완료") return "완료";
  if (status === "진행중" || status === "확인중" || status === "보류") return "진행중";
  if (status === "취소") return "취소";
  return "신청중";
}

function buildMemberEnrichment(
  members: any[],
  apps: any[],
  usages: any[],
  catalog: any[]
) {
  const catByName = new Map<string, any>();
  for (const c of catalog) {
    if (c.name) catByName.set(String(c.name).trim(), c);
  }

  const memberById = new Map<string, any>();
  const memberByLoginId = new Map<string, any>();
  for (const m of members) {
    memberById.set(String(m._id), m);
    if (m.loginId) memberByLoginId.set(String(m.loginId).trim(), m);
  }

  const resolveMemberForApp = (a: any) => {
    if (a.memberId && memberById.has(String(a.memberId))) {
      return memberById.get(String(a.memberId));
    }
    const snapLoginId = String(a.memberSnapshot?.loginId || "").trim();
    if (snapLoginId && memberByLoginId.has(snapLoginId)) {
      return memberByLoginId.get(snapLoginId);
    }
    return null;
  };

  const serviceApps = apps.filter((a) => a.kind === "service");

  // Group apps and usages by member _id
  const appsByMemberId = new Map<string, any[]>();
  for (const a of serviceApps) {
    const m = resolveMemberForApp(a);
    if (!m) continue;
    const key = String(m._id);
    if (!appsByMemberId.has(key)) appsByMemberId.set(key, []);
    appsByMemberId.get(key)!.push(a);
  }
  for (const list of appsByMemberId.values()) {
    list.sort((a, b) => b.createdAt - a.createdAt);
  }

  const usagesByMemberId = new Map<string, any[]>();
  for (const u of usages) {
    const key = String(u.memberId);
    if (!usagesByMemberId.has(key)) usagesByMemberId.set(key, []);
    usagesByMemberId.get(key)!.push(u);
  }
  for (const list of usagesByMemberId.values()) {
    list.sort(
      (a, b) =>
        String(b.usageDate || "").localeCompare(String(a.usageDate || "")) ||
        b.createdAt - a.createdAt
    );
  }

  const accountSummaryById = new Map<string, any>();
  const membersByPersonKey = new Map<string, any[]>();

  for (const m of members) {
    const mid = String(m._id);
    const mApps = appsByMemberId.get(mid) || [];
    const mUsages = usagesByMemberId.get(mid) || [];

    let appPending = 0;
    let appCompleted = 0;
    let appCancelled = 0;
    let careAppTotal = 0;
    let careAppPending = 0;
    let careAppCompleted = 0;
    let otherAppTotal = 0;
    let otherAppPending = 0;
    let otherAppCompleted = 0;

    const buckets: Record<
      ServiceBucketKey,
      {
        state: ServiceBucketState;
        label: string;
        count: number;
        usageCount: number;
        serviceName: string;
      }
    > = {
      care: { state: "empty", label: "비어있음", count: 0, usageCount: 0, serviceName: "" },
      normal: { state: "empty", label: "비어있음", count: 0, usageCount: 0, serviceName: "" },
      family: { state: "empty", label: "비어있음", count: 0, usageCount: 0, serviceName: "" },
    };

    const promoteBucketState = (
      key: ServiceBucketKey,
      nextState: ServiceBucketState,
      svcName: string
    ) => {
      const b = buckets[key];
      if (bucketStatePriority(nextState) > bucketStatePriority(b.state)) {
        b.state = nextState;
        b.label = bucketStateLabel(nextState);
        if (svcName) b.serviceName = svcName;
      } else if (!b.serviceName && svcName) {
        b.serviceName = svcName;
      }
    };

    for (const a of mApps) {
      const cat = catByName.get(String(a.serviceName || "").trim());
      const isCare = isCareServiceName(a.serviceName, cat?.category);
      const bKey = classifyServiceBucket(a.serviceName, cat?.category);
      const normSt = normalizeAppStatusKo(a.status);
      buckets[bKey].count++;
      promoteBucketState(bKey, mapAppStatusToBucketState(normSt), a.serviceName || a.title || "");

      if (normSt === "완료") appCompleted++;
      else if (normSt === "취소") appCancelled++;
      else appPending++;

      if (isCare) {
        careAppTotal++;
        if (normSt === "완료") careAppCompleted++;
        else if (normSt !== "취소") careAppPending++;
      } else {
        otherAppTotal++;
        if (normSt === "완료") otherAppCompleted++;
        else if (normSt !== "취소") otherAppPending++;
      }
    }

    let usageCount = 0;
    let careUsageCount = 0;
    let otherUsageCount = 0;
    for (const u of mUsages) {
      const cnt = Number(u.usageCount || 1);
      usageCount += cnt;
      const cat = catByName.get(String(u.serviceName || "").trim());
      const bKey = classifyServiceBucket(u.serviceName, cat?.category);
      buckets[bKey].usageCount += cnt;
      // Only promote to completed from usage if there are NO applications in this bucket.
      // When applications exist, the toggle strictly mirrors the application's status value.
      if (cnt > 0 && buckets[bKey].count === 0) {
        promoteBucketState(bKey, "completed", u.serviceName || "");
      }
      if (isCareServiceName(u.serviceName, cat?.category)) {
        careUsageCount += cnt;
      } else {
        otherUsageCount += cnt;
      }
    }

    let overallState: ServiceBucketState = "empty";
    for (const k of ["care", "normal", "family"] as ServiceBucketKey[]) {
      if (bucketStatePriority(buckets[k].state) > bucketStatePriority(overallState)) {
        overallState = buckets[k].state;
      }
    }

    const appTotal = mApps.length;
    const isUsed = usageCount > 0 || appCompleted > 0;
    const isApplying = !isUsed && appPending > 0;
    const isOnlyCancelled = !isUsed && !isApplying && appTotal > 0;

    const serviceState = isUsed
      ? "used"
      : isApplying
        ? "applying"
        : isOnlyCancelled
          ? "cancelled"
          : "none";
    const serviceStateLabel = isUsed
      ? "사용·완료"
      : isApplying
        ? "신청중"
        : isOnlyCancelled
          ? "취소"
          : "미신청";

    const careState =
      careUsageCount > 0 || careAppCompleted > 0
        ? "used"
        : careAppPending > 0
          ? "applying"
          : careAppTotal > 0
            ? "cancelled"
            : "none";
    const otherState =
      otherUsageCount > 0 || otherAppCompleted > 0
        ? "used"
        : otherAppPending > 0
          ? "applying"
          : otherAppTotal > 0
            ? "cancelled"
            : "none";

    const summary = {
      appTotal,
      appPending,
      appCompleted,
      appCancelled,
      usageRecords: mUsages.length,
      usageCount,
      careAppTotal,
      careAppPending,
      careAppCompleted,
      careUsageCount,
      careState,
      otherAppTotal,
      otherAppPending,
      otherAppCompleted,
      otherUsageCount,
      otherState,
      serviceState,
      serviceStateLabel,
      overallState,
      overallStateLabel: bucketStateLabel(overallState),
      buckets,
      recentApps: mApps.slice(0, 30).map((a) => {
        const cat = catByName.get(String(a.serviceName || "").trim());
        return {
          _id: a._id,
          serviceName: a.serviceName || a.title || "-",
          category: cat?.category || "",
          isCareService: isCareServiceName(a.serviceName, cat?.category),
          bucket: classifyServiceBucket(a.serviceName, cat?.category),
          preferredDate: a.preferredDate || "",
          status: a.status || "접수",
          message: a.message || "",
          adminReply: a.adminReply || "",
          createdAt: a.createdAt,
        };
      }),
      recentUsages: mUsages.slice(0, 30).map((u) => {
        const cat = catByName.get(String(u.serviceName || "").trim());
        return {
          _id: u._id,
          serviceName: u.serviceName || "-",
          isCareService: isCareServiceName(u.serviceName, cat?.category),
          bucket: classifyServiceBucket(u.serviceName, cat?.category),
          usageDate: u.usageDate || "",
          usageCount: Number(u.usageCount || 1),
          note: u.note || "",
          createdAt: u.createdAt,
        };
      }),
    };

    accountSummaryById.set(mid, summary);

    const pKey = makePersonKey(m.name, m.phone, m.loginId);
    if (!membersByPersonKey.has(pKey)) membersByPersonKey.set(pKey, []);
    membersByPersonKey.get(pKey)!.push(m);
  }

  const personSummaryByKey = new Map<string, any>();
  for (const [pKey, pMembers] of membersByPersonKey.entries()) {
    const sorted = [...pMembers].sort((a, b) =>
      String(a.loginId || "").localeCompare(String(b.loginId || ""), "ko")
    );
    let validAccounts = 0;
    let pausedAccounts = 0;
    let endedAccounts = 0;
    let usedAccounts = 0;
    let applyingAccounts = 0;
    let cancelledAccounts = 0;
    let noneAccounts = 0;
    let totalApps = 0;
    let totalUsageCount = 0;
    let totalPendingApps = 0;
    let totalCompletedApps = 0;

    const accounts = sorted.map((m) => {
      if (m.status === "유효") validAccounts++;
      else if (m.status === "중지") pausedAccounts++;
      else endedAccounts++;

      const sum = accountSummaryById.get(String(m._id));
      if (sum.serviceState === "used") usedAccounts++;
      else if (sum.serviceState === "applying") applyingAccounts++;
      else if (sum.serviceState === "cancelled") cancelledAccounts++;
      else noneAccounts++;

      totalApps += sum.appTotal;
      totalUsageCount += sum.usageCount;
      totalPendingApps += sum.appPending;
      totalCompletedApps += sum.appCompleted;

      return {
        _id: m._id,
        loginId: m.loginId,
        name: m.name,
        phone: m.phone,
        partnerName: m.partnerName || "-",
        productName: m.productName || "-",
        enrolledAt: m.enrolledAt || "",
        serviceStartDate: m.serviceStartDate || "",
        serviceEndDate: m.serviceEndDate || "",
        status: m.status || "유효",
        careTargetType: m.careTargetType || "본인",
        careTargetRelation: m.careTargetRelation || "",
        careTargetName: m.careTargetName || m.name || "",
        careTargetPhone: m.careTargetPhone || m.phone || "",
        serviceState: sum.serviceState,
        serviceStateLabel: sum.serviceStateLabel,
        overallState: sum.overallState,
        overallStateLabel: sum.overallStateLabel,
        buckets: sum.buckets,
        careState: sum.careState,
        otherState: sum.otherState,
        appTotal: sum.appTotal,
        appPending: sum.appPending,
        appCompleted: sum.appCompleted,
        usageCount: sum.usageCount,
        recentApps: sum.recentApps,
        recentUsages: sum.recentUsages,
      };
    });

    personSummaryByKey.set(pKey, {
      personKey: pKey,
      name: sorted[0]?.name || "",
      phone: sorted[0]?.phone || "",
      totalAccounts: sorted.length,
      validAccounts,
      pausedAccounts,
      endedAccounts,
      usedAccounts,
      applyingAccounts,
      cancelledAccounts,
      noneAccounts,
      totalApps,
      totalPendingApps,
      totalCompletedApps,
      totalUsageCount,
      accounts,
    });
  }

  return {
    catByName,
    resolveMemberForApp,
    accountSummaryById,
    personSummaryByKey,
  };
}

// ── 4. Membership Members (Admin & Partner) ──

export const listMembers = query({
  args: {
    token: v.optional(v.string()),
    partnerToken: v.optional(v.string()),
    serviceType: v.string(),
    partnerId: v.optional(v.string()),
    status: v.optional(v.string()),
    search: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const actor = await assertActor(ctx, args, args.serviceType);

    const [allTypeMembers, allApps, allUsages, catalogDocs] = await Promise.all([
      ctx.db
        .query("membershipMembers")
        .withIndex("by_serviceType", (q) => q.eq("serviceType", args.serviceType))
        .collect(),
      ctx.db.query("membershipApplications").collect(),
      ctx.db
        .query("membershipServiceUsages")
        .withIndex("by_serviceType", (q) => q.eq("serviceType", args.serviceType))
        .collect(),
      ctx.db
        .query("membershipServiceCatalog")
        .withIndex("by_serviceType", (q) => q.eq("serviceType", args.serviceType))
        .collect(),
    ]);

    let scopedMembers = allTypeMembers;
    let scopedApps = allApps.filter((a) => a.serviceType === args.serviceType);
    let scopedUsages = allUsages;

    if (actor.role === "partner") {
      scopedMembers = scopedMembers.filter(
        (m) => m.partnerId === actor.partner._id || m.partnerName === actor.partner.name
      );
      scopedApps = scopedApps.filter(
        (a) =>
          a.kind !== "partner" &&
          (a.partnerId === actor.partner._id || a.partnerName === actor.partner.name)
      );
      scopedUsages = scopedUsages.filter(
        (u) => u.partnerId === actor.partner._id || u.partnerName === actor.partner.name
      );
    }

    const enrichment = buildMemberEnrichment(
      scopedMembers,
      scopedApps,
      scopedUsages,
      catalogDocs
    );

    const productNames = Array.from(
      new Set(scopedMembers.map((m) => String(m.productName || "").trim()).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b, "ko"));

    let members = scopedMembers;
    if (actor.role === "admin" && args.partnerId && args.partnerId !== "all") {
      members = members.filter((m) => String(m.partnerId || "") === args.partnerId);
    }

    if (args.status && args.status !== "all") {
      members = members.filter((m) => m.status === args.status);
    }

    const q = (args.search || "").trim().toLowerCase();
    if (q) {
      members = members.filter((m) =>
        `${m.name} ${m.loginId} ${m.phone} ${m.partnerName} ${m.productName} ${m.careTargetName || ""} ${m.careTargetPhone || ""} ${m.familyName || ""} ${m.familyPhone || ""}`
          .toLowerCase()
          .includes(q)
      );
    }

    members.sort((a, b) => b.createdAt - a.createdAt);

    const partners =
      actor.role === "admin"
        ? (await ctx.db.query("partners").collect())
            .filter((p) => p.allowedServices.includes(args.serviceType))
            .map((p) => ({ _id: p._id, name: p.name, code: p.code }))
        : [{ _id: actor.partner._id, name: actor.partner.name, code: actor.partner.code }];

    return {
      members: members.map((m) => {
        const pKey = makePersonKey(m.name, m.phone, m.loginId);
        return {
          ...sanitizeMember(m),
          personKey: pKey,
          accountSummary: enrichment.accountSummaryById.get(String(m._id)),
          personSummary: enrichment.personSummaryByKey.get(pKey),
        };
      }),
      partners,
      productNames,
    };
  },
});

export const saveMember = mutation({
  args: {
    token: v.optional(v.string()),
    partnerToken: v.optional(v.string()),
    id: v.optional(v.id("membershipMembers")),
    serviceType: v.string(),
    partnerId: v.optional(v.id("partners")),
    partnerName: v.optional(v.string()),
    loginId: v.string(),
    password: v.optional(v.string()),
    name: v.string(),
    phone: v.string(),
    email: v.optional(v.string()),
    address: v.optional(v.string()),
    productName: v.string(),
    enrolledAt: v.string(),
    serviceScope: v.string(),
    serviceStartDate: v.string(),
    serviceEndDate: v.string(),
    status: v.string(),
    careTargetType: v.optional(v.string()),
    careTargetRelation: v.optional(v.string()),
    careTargetName: v.optional(v.string()),
    careTargetPhone: v.optional(v.string()),
    familyRelation: v.optional(v.string()),
    familyName: v.optional(v.string()),
    familyPhone: v.optional(v.string()),
    memo: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const actor = await assertActor(ctx, args, args.serviceType);
    const now = Date.now();
    const loginId = args.loginId.trim();
    if (loginId.length < 2) throw new Error("회원번호를 입력해 주세요.");

    let resolvedPartnerId = args.partnerId;
    let resolvedPartnerName = (args.partnerName || "").trim();

    if (actor.role === "partner") {
      resolvedPartnerId = actor.partner._id;
      resolvedPartnerName = actor.partner.name;
    } else if (resolvedPartnerId) {
      const p = await ctx.db.get(resolvedPartnerId);
      if (p) resolvedPartnerName = p.name;
    }
    if (!resolvedPartnerName) resolvedPartnerName = "미지정 제휴사";

    const dup = await ctx.db
      .query("membershipMembers")
      .withIndex("by_loginId", (q) => q.eq("loginId", loginId))
      .first();
    if (dup && dup._id !== args.id) {
      throw new Error(`이미 등록된 회원번호입니다: ${loginId}`);
    }

    if (args.id) {
      const existing = await ctx.db.get(args.id);
      if (!existing) throw new Error("회원을 찾을 수 없습니다.");
      if (
        actor.role === "partner" &&
        existing.partnerId !== actor.partner._id &&
        existing.partnerName !== actor.partner.name
      ) {
        throw new Error("타 제휴사 회원은 수정할 수 없습니다.");
      }

      const patch: Record<string, any> = {
        partnerId: resolvedPartnerId,
        partnerName: resolvedPartnerName,
        loginId,
        name: args.name.trim(),
        phone: args.phone.trim(),
        email: args.email?.trim() || "",
        address: args.address?.trim() || "",
        productName: args.productName.trim(),
        enrolledAt: args.enrolledAt.trim(),
        serviceScope: args.serviceScope.trim(),
        serviceStartDate: args.serviceStartDate.trim(),
        serviceEndDate: args.serviceEndDate.trim(),
        status: args.status,
        careTargetType: args.careTargetType?.trim() || "본인",
        careTargetRelation: args.careTargetRelation?.trim() || "",
        careTargetName: args.careTargetName?.trim() || "",
        careTargetPhone: args.careTargetPhone?.trim() || "",
        familyRelation: args.familyRelation?.trim() || "",
        familyName: args.familyName?.trim() || "",
        familyPhone: args.familyPhone?.trim() || "",
        memo: args.memo?.trim() || "",
        updatedAt: now,
      };
      if (args.password && args.password.trim().length > 0) {
        patch.password = args.password.trim();
      }
      await ctx.db.patch(args.id, patch);
      const updatedMember = await ctx.db.get(args.id);
      if (updatedMember) {
        await syncMemberRelatedRecords(ctx, updatedMember, existing.loginId, now);
      }
      await logMemberHistory(ctx, actor, {
        serviceType: args.serviceType,
        action: "수정",
        memberId: args.id,
        loginId,
        memberName: patch.name,
        partnerId: resolvedPartnerId,
        partnerName: resolvedPartnerName,
        summary: buildMemberDiffSummary(existing, patch, Boolean(patch.password)),
        createdAt: now,
      });
      return { id: args.id };
    } else {
      const pwd = (args.password || "").trim() || args.phone.replace(/\D/g, "").slice(-4) || "1234";
      const id = await ctx.db.insert("membershipMembers", {
        serviceType: args.serviceType,
        partnerId: resolvedPartnerId,
        partnerName: resolvedPartnerName,
        loginId,
        password: pwd,
        name: args.name.trim(),
        phone: args.phone.trim(),
        email: args.email?.trim() || "",
        address: args.address?.trim() || "",
        productName: args.productName.trim(),
        enrolledAt: args.enrolledAt.trim() || todayKst(),
        serviceScope: args.serviceScope.trim(),
        serviceStartDate: args.serviceStartDate.trim() || todayKst(),
        serviceEndDate: args.serviceEndDate.trim() || addDaysKst(365),
        status: args.status || "유효",
        careTargetType: args.careTargetType?.trim() || "본인",
        careTargetRelation: args.careTargetRelation?.trim() || "",
        careTargetName: args.careTargetName?.trim() || "",
        careTargetPhone: args.careTargetPhone?.trim() || "",
        familyRelation: args.familyRelation?.trim() || "",
        familyName: args.familyName?.trim() || "",
        familyPhone: args.familyPhone?.trim() || "",
        memo: args.memo?.trim() || "",
        sessions: [],
        createdAt: now,
        updatedAt: now,
      });
      await logMemberHistory(ctx, actor, {
        serviceType: args.serviceType,
        action: "등록",
        memberId: id,
        loginId,
        memberName: args.name.trim(),
        partnerId: resolvedPartnerId,
        partnerName: resolvedPartnerName,
        summary: `개별 회원 등록 (${args.productName.trim()}, ${args.status || "유효"})`,
        createdAt: now,
      });
      return { id };
    }
  },
});

export const bulkImportMembers = mutation({
  args: {
    token: v.optional(v.string()),
    partnerToken: v.optional(v.string()),
    serviceType: v.string(),
    defaultPartnerId: v.optional(v.id("partners")),
    rows: v.array(
      v.object({
        partnerName: v.optional(v.string()),
        loginId: v.string(),
        password: v.optional(v.string()),
        name: v.string(),
        phone: v.string(),
        email: v.optional(v.string()),
        productName: v.string(),
        enrolledAt: v.optional(v.string()),
        serviceScope: v.optional(v.string()),
        serviceStartDate: v.optional(v.string()),
        serviceEndDate: v.optional(v.string()),
        status: v.optional(v.string()),
        careTargetType: v.optional(v.string()),
        careTargetRelation: v.optional(v.string()),
        careTargetName: v.optional(v.string()),
        careTargetPhone: v.optional(v.string()),
        familyRelation: v.optional(v.string()),
        familyName: v.optional(v.string()),
        familyPhone: v.optional(v.string()),
        memo: v.optional(v.string()),
      })
    ),
  },
  handler: async (ctx, args) => {
    const actor = await assertActor(ctx, args, args.serviceType);
    const allPartners = await ctx.db.query("partners").collect();
    const defaultPartner = args.defaultPartnerId
      ? allPartners.find((p) => p._id === args.defaultPartnerId)
      : null;

    let inserted = 0;
    let updated = 0;
    let skipped = 0;
    const now = Date.now();
    const today = todayKst();
    const nextYear = addDaysKst(365);

    for (const row of args.rows) {
      const loginId = row.loginId.trim();
      const name = row.name.trim();
      if (!loginId || !name) {
        skipped++;
        continue;
      }

      let partnerId: Id<"partners"> | undefined = undefined;
      let partnerName = (row.partnerName || "").trim();

      if (actor.role === "partner") {
        partnerId = actor.partner._id;
        partnerName = actor.partner.name;
      } else {
        const matched = allPartners.find(
          (p) =>
            (partnerName && (p.name === partnerName || p.code.toLowerCase() === partnerName.toLowerCase()))
        );
        if (matched) {
          partnerId = matched._id;
          partnerName = matched.name;
        } else if (defaultPartner) {
          partnerId = defaultPartner._id;
          partnerName = defaultPartner.name;
        } else if (!partnerName) {
          partnerName = "미지정 제휴사";
        }
      }

      const validStatus = ["유효", "중지", "종료"].includes(row.status || "")
        ? (row.status as string)
        : "유효";

      const existing = await ctx.db
        .query("membershipMembers")
        .withIndex("by_loginId", (q) => q.eq("loginId", loginId))
        .first();

      if (existing) {
        if (
          actor.role === "partner" &&
          existing.partnerId !== actor.partner._id &&
          existing.partnerName !== actor.partner.name
        ) {
          skipped++;
          continue;
        }
        const patch: Record<string, any> = {
          partnerId,
          partnerName,
          name,
          phone: row.phone.trim(),
          email: row.email?.trim() || existing.email || "",
          productName: row.productName.trim() || existing.productName,
          enrolledAt: row.enrolledAt?.trim() || existing.enrolledAt,
          serviceScope: row.serviceScope?.trim() || existing.serviceScope,
          serviceStartDate: row.serviceStartDate?.trim() || existing.serviceStartDate,
          serviceEndDate: row.serviceEndDate?.trim() || existing.serviceEndDate,
          status: validStatus,
          careTargetType: row.careTargetType?.trim() || existing.careTargetType || "본인",
          careTargetRelation: row.careTargetRelation?.trim() || existing.careTargetRelation || "",
          careTargetName: row.careTargetName?.trim() || existing.careTargetName || "",
          careTargetPhone: row.careTargetPhone?.trim() || existing.careTargetPhone || "",
          familyRelation: row.familyRelation?.trim() || existing.familyRelation || "",
          familyName: row.familyName?.trim() || existing.familyName || "",
          familyPhone: row.familyPhone?.trim() || existing.familyPhone || "",
          memo: row.memo?.trim() || existing.memo || "",
          updatedAt: now,
        };
        if (row.password && row.password.trim()) {
          patch.password = row.password.trim();
        }
        await ctx.db.patch(existing._id, patch);
        const updatedMember = await ctx.db.get(existing._id);
        if (updatedMember) {
          await syncMemberRelatedRecords(ctx, updatedMember, existing.loginId, now);
        }
        await logMemberHistory(ctx, actor, {
          serviceType: args.serviceType,
          action: "수정",
          memberId: existing._id,
          loginId,
          memberName: name,
          partnerId,
          partnerName,
          summary: `엑셀 일괄 업데이트 · ${buildMemberDiffSummary(existing, patch, Boolean(patch.password))}`,
          createdAt: now,
        });
        updated++;
      } else {
        const fallbackPwd = row.phone.replace(/\D/g, "").slice(-4) || "1234";
        const defaultProduct =
          args.serviceType === "careplus" ? "케어PLUS 3 (LITE)" : "라이프케어 160";
        const defaultScope =
          args.serviceType === "careplus"
            ? "전문 간병인 지원 + 건강관리 2종"
            : "간병·병원 동행·가사 지원·스마트 홈케어";
        const resolvedProduct =
          row.productName && row.productName.trim() && row.productName.trim() !== "제휴 멤버십"
            ? args.serviceType === "careplus"
              ? "케어PLUS 3 (LITE)"
              : row.productName.trim()
            : defaultProduct;
        const resolvedScope = row.serviceScope?.trim() || defaultScope;
        const newId = await ctx.db.insert("membershipMembers", {
          serviceType: args.serviceType,
          partnerId,
          partnerName,
          loginId,
          password: row.password?.trim() || fallbackPwd,
          name,
          phone: row.phone.trim(),
          email: row.email?.trim() || "",
          address: "",
          productName: resolvedProduct,
          enrolledAt: row.enrolledAt?.trim() || today,
          serviceScope: resolvedScope,
          serviceStartDate: row.serviceStartDate?.trim() || today,
          serviceEndDate: row.serviceEndDate?.trim() || nextYear,
          status: validStatus,
          careTargetType: row.careTargetType?.trim() || "본인",
          careTargetRelation: row.careTargetRelation?.trim() || "",
          careTargetName: row.careTargetName?.trim() || "",
          careTargetPhone: row.careTargetPhone?.trim() || "",
          familyRelation: row.familyRelation?.trim() || "",
          familyName: row.familyName?.trim() || "",
          familyPhone: row.familyPhone?.trim() || "",
          memo: row.memo?.trim() || "엑셀 일괄 등록",
          sessions: [],
          createdAt: now,
          updatedAt: now,
        });
        await logMemberHistory(ctx, actor, {
          serviceType: args.serviceType,
          action: "일괄등록",
          memberId: newId,
          loginId,
          memberName: name,
          partnerId,
          partnerName,
          summary: `엑셀 일괄 등록 (${resolvedProduct}, ${validStatus})`,
          createdAt: now,
        });
        inserted++;
      }
    }

    return { inserted, updated, skipped };
  },
});

export const deleteMembers = mutation({
  args: {
    token: v.optional(v.string()),
    partnerToken: v.optional(v.string()),
    serviceType: v.string(),
    ids: v.array(v.id("membershipMembers")),
  },
  handler: async (ctx, args) => {
    const actor = await assertActor(ctx, args, args.serviceType);
    let deleted = 0;
    for (const id of args.ids) {
      const m = await ctx.db.get(id);
      if (!m) continue;
      if (
        actor.role === "partner" &&
        m.partnerId !== actor.partner._id &&
        m.partnerName !== actor.partner.name
      ) {
        continue;
      }
      const usages = await ctx.db
        .query("membershipServiceUsages")
        .withIndex("by_memberId", (q) => q.eq("memberId", id))
        .collect();
      for (const u of usages) {
        await ctx.db.delete(u._id);
      }
      await logMemberHistory(ctx, actor, {
        serviceType: args.serviceType,
        action: args.ids.length > 1 ? "선택삭제" : "삭제",
        memberId: m._id,
        loginId: m.loginId,
        memberName: m.name,
        partnerId: m.partnerId,
        partnerName: m.partnerName,
        summary: `회원 삭제 (${m.productName}, ${m.status}, 연락처: ${m.phone})`,
        createdAt: Date.now(),
      });
      await ctx.db.delete(id);
      deleted++;
    }
    return { deleted };
  },
});

export const listMemberHistory = query({
  args: {
    token: v.optional(v.string()),
    partnerToken: v.optional(v.string()),
    serviceType: v.string(),
    action: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const actor = await assertActor(ctx, args, args.serviceType);
    let logs = await ctx.db
      .query("membershipMemberHistory")
      .withIndex("by_serviceType", (q) => q.eq("serviceType", args.serviceType))
      .collect();

    if (actor.role === "partner") {
      logs = logs.filter(
        (l) => l.partnerId === actor.partner._id || l.partnerName === actor.partner.name
      );
    }
    if (args.action && args.action !== "all") {
      logs = logs.filter((l) => {
        if (args.action === "등록") return l.action === "등록" || l.action === "일괄등록";
        if (args.action === "삭제") return l.action === "삭제" || l.action === "선택삭제";
        return l.action === args.action;
      });
    }
    logs.sort((a, b) => b.createdAt - a.createdAt);
    return logs.slice(0, 200);
  },
});

// ── 5. Service Catalog & Service Usage Management ──

export const getServiceManagementData = query({
  args: {
    token: v.optional(v.string()),
    partnerToken: v.optional(v.string()),
    serviceType: v.string(),
  },
  handler: async (ctx, args) => {
    const actor = await assertActor(ctx, args, args.serviceType);

    const catalogDocs = await ctx.db
      .query("membershipServiceCatalog")
      .withIndex("by_serviceType", (q) => q.eq("serviceType", args.serviceType))
      .collect();
    catalogDocs.sort((a, b) => a.order - b.order);

    let usages = await ctx.db
      .query("membershipServiceUsages")
      .withIndex("by_serviceType", (q) => q.eq("serviceType", args.serviceType))
      .collect();

    let members = await ctx.db
      .query("membershipMembers")
      .withIndex("by_serviceType", (q) => q.eq("serviceType", args.serviceType))
      .collect();

    if (actor.role === "partner") {
      usages = usages.filter(
        (u) => u.partnerId === actor.partner._id || u.partnerName === actor.partner.name
      );
      members = members.filter(
        (m) => m.partnerId === actor.partner._id || m.partnerName === actor.partner.name
      );
    }

    usages.sort((a, b) => (b.usageDate || "").localeCompare(a.usageDate || "") || b.createdAt - a.createdAt);

    return {
      catalog: catalogDocs,
      usages,
      members: members.map((m) => ({
        _id: m._id,
        name: m.name,
        loginId: m.loginId,
        phone: m.phone,
        partnerId: m.partnerId,
        partnerName: m.partnerName,
        productName: m.productName,
      })),
    };
  },
});

export const seedServiceCatalog = mutation({
  args: {
    token: v.string(),
    serviceType: v.string(),
  },
  handler: async (ctx, args) => {
    await assertAdmin(ctx, args.token);
    const existing = await ctx.db
      .query("membershipServiceCatalog")
      .withIndex("by_serviceType", (q) => q.eq("serviceType", args.serviceType))
      .collect();
    if (existing.length > 0) return { inserted: 0 };

    const items = DEFAULT_CATALOG[args.serviceType] || [];
    const now = Date.now();
    for (const item of items) {
      await ctx.db.insert("membershipServiceCatalog", {
        serviceType: args.serviceType,
        ...item,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
    }
    return { inserted: items.length };
  },
});

export const saveServiceCatalogItem = mutation({
  args: {
    token: v.string(),
    id: v.optional(v.id("membershipServiceCatalog")),
    serviceType: v.string(),
    name: v.string(),
    category: v.string(),
    description: v.optional(v.string()),
    defaultLimit: v.optional(v.string()),
    isActive: v.boolean(),
    order: v.number(),
  },
  handler: async (ctx, args) => {
    await assertAdmin(ctx, args.token);
    const now = Date.now();
    if (args.id) {
      await ctx.db.patch(args.id, {
        name: args.name.trim(),
        category: args.category.trim(),
        description: args.description?.trim() || "",
        defaultLimit: args.defaultLimit?.trim() || "",
        isActive: args.isActive,
        order: args.order,
        updatedAt: now,
      });
      return { id: args.id };
    } else {
      const id = await ctx.db.insert("membershipServiceCatalog", {
        serviceType: args.serviceType,
        name: args.name.trim(),
        category: args.category.trim(),
        description: args.description?.trim() || "",
        defaultLimit: args.defaultLimit?.trim() || "",
        isActive: args.isActive,
        order: args.order,
        createdAt: now,
        updatedAt: now,
      });
      return { id };
    }
  },
});

export const deleteServiceCatalogItem = mutation({
  args: { token: v.string(), id: v.id("membershipServiceCatalog") },
  handler: async (ctx, args) => {
    await assertAdmin(ctx, args.token);
    await ctx.db.delete(args.id);
    return { ok: true };
  },
});

export const saveServiceUsage = mutation({
  args: {
    token: v.optional(v.string()),
    partnerToken: v.optional(v.string()),
    id: v.optional(v.id("membershipServiceUsages")),
    serviceType: v.string(),
    memberId: v.id("membershipMembers"),
    serviceName: v.string(),
    usageDate: v.string(),
    usageCount: v.number(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const actor = await assertActor(ctx, args, args.serviceType);
    const member = await ctx.db.get(args.memberId);
    if (!member) throw new Error("회원을 찾을 수 없습니다.");
    if (
      actor.role === "partner" &&
      member.partnerId !== actor.partner._id &&
      member.partnerName !== actor.partner.name
    ) {
      throw new Error("타 제휴사 회원의 이용 내역은 등록/수정할 수 없습니다.");
    }

    const now = Date.now();
    if (args.id) {
      await ctx.db.patch(args.id, {
        memberId: member._id,
        memberName: member.name,
        memberPhone: member.phone,
        partnerId: member.partnerId,
        partnerName: member.partnerName,
        serviceName: args.serviceName.trim(),
        usageDate: args.usageDate.trim(),
        usageCount: args.usageCount,
        note: args.note?.trim() || "",
        updatedAt: now,
      });
      return { id: args.id };
    } else {
      const id = await ctx.db.insert("membershipServiceUsages", {
        serviceType: args.serviceType,
        memberId: member._id,
        memberName: member.name,
        memberPhone: member.phone,
        partnerId: member.partnerId,
        partnerName: member.partnerName,
        serviceName: args.serviceName.trim(),
        usageDate: args.usageDate.trim() || todayKst(),
        usageCount: args.usageCount,
        note: args.note?.trim() || "",
        createdAt: now,
        updatedAt: now,
      });
      return { id };
    }
  },
});

export const deleteServiceUsage = mutation({
  args: {
    token: v.optional(v.string()),
    partnerToken: v.optional(v.string()),
    serviceType: v.string(),
    id: v.id("membershipServiceUsages"),
  },
  handler: async (ctx, args) => {
    const actor = await assertActor(ctx, args, args.serviceType);
    const u = await ctx.db.get(args.id);
    if (!u) return { ok: true };
    if (
      actor.role === "partner" &&
      u.partnerId !== actor.partner._id &&
      u.partnerName !== actor.partner.name
    ) {
      throw new Error("권한이 없습니다.");
    }
    await ctx.db.delete(args.id);
    return { ok: true };
  },
});

// ── 6. Applications (Service / Partner / 1:1 Inquiry) ──

export const listApplications = query({
  args: {
    token: v.optional(v.string()),
    partnerToken: v.optional(v.string()),
    serviceType: v.string(),
    kind: v.optional(v.string()), // "service" | "partner" | "inquiry" | "all"
    status: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const actor = await assertActor(ctx, args, args.serviceType);
    const [allApps, allMembers, allUsages, catalogDocs] = await Promise.all([
      ctx.db.query("membershipApplications").collect(),
      ctx.db
        .query("membershipMembers")
        .withIndex("by_serviceType", (q) => q.eq("serviceType", args.serviceType))
        .collect(),
      ctx.db
        .query("membershipServiceUsages")
        .withIndex("by_serviceType", (q) => q.eq("serviceType", args.serviceType))
        .collect(),
      ctx.db
        .query("membershipServiceCatalog")
        .withIndex("by_serviceType", (q) => q.eq("serviceType", args.serviceType))
        .collect(),
    ]);

    let items = allApps.filter((i) => i.serviceType === args.serviceType);
    let scopedMembers = allMembers;
    let scopedUsages = allUsages;

    if (actor.role === "partner") {
      // Partners only see their own members' service requests & 1:1 inquiries (not other partners' proposals)
      items = items.filter(
        (i) =>
          i.kind !== "partner" &&
          (i.partnerId === actor.partner._id || i.partnerName === actor.partner.name)
      );
      scopedMembers = scopedMembers.filter(
        (m) => m.partnerId === actor.partner._id || m.partnerName === actor.partner.name
      );
      scopedUsages = scopedUsages.filter(
        (u) => u.partnerId === actor.partner._id || u.partnerName === actor.partner.name
      );
    }

    const enrichment = buildMemberEnrichment(
      scopedMembers,
      items,
      scopedUsages,
      catalogDocs
    );

    const counts = {
      service: items.filter((i) => i.kind === "service").length,
      partner: items.filter((i) => i.kind === "partner").length,
      inquiry: items.filter((i) => i.kind === "inquiry").length,
    };
    const pendingCounts = {
      service: items.filter((i) => i.kind === "service" && normalizeAppStatusKo(i.status) === "신청중").length,
      partner: items.filter((i) => i.kind === "partner" && normalizeAppStatusKo(i.status) === "신청중").length,
      inquiry: items.filter((i) => i.kind === "inquiry" && normalizeAppStatusKo(i.status) === "신청중").length,
    };

    const serviceOptionMap = new Map<
      string,
      { name: string; category: string; isCare: boolean }
    >();
    const activeCatalog =
      catalogDocs.length > 0
        ? [...catalogDocs].sort((a, b) => a.order - b.order)
        : DEFAULT_CATALOG[args.serviceType] || [];
    for (const c of activeCatalog) {
      const name = String(c.name || "").trim();
      if (!name) continue;
      const category = String(c.category || "").trim();
      serviceOptionMap.set(name, {
        name,
        category,
        isCare: isCareServiceName(name, category),
      });
    }
    for (const i of items) {
      if (i.kind !== "service") continue;
      const name = String(i.serviceName || i.title || "").trim();
      if (!name || serviceOptionMap.has(name)) continue;
      serviceOptionMap.set(name, {
        name,
        category: isCareServiceName(name) ? "간병 서비스" : "건강·기타 서비스",
        isCare: isCareServiceName(name),
      });
    }
    const serviceOptions = Array.from(serviceOptionMap.values());

    if (args.kind && args.kind !== "all") {
      items = items.filter((i) => i.kind === args.kind);
    }
    if (args.status && args.status !== "all") {
      items = items.filter((i) => i.status === args.status || normalizeAppStatusKo(i.status) === args.status);
    }

    items.sort((a, b) => b.createdAt - a.createdAt);

    const enrichedItems = items.map((a) => {
      const linkedMember = enrichment.resolveMemberForApp(a);
      const snap = a.memberSnapshot || {};
      const loginId = linkedMember?.loginId || snap.loginId || "";
      const pKey = linkedMember
        ? makePersonKey(linkedMember.name, linkedMember.phone, linkedMember.loginId)
        : makePersonKey(a.applicantName, a.phone, loginId || String(a._id));
      const cat = enrichment.catByName.get(String(a.serviceName || "").trim());
      const isCare = isCareServiceName(a.serviceName || a.title, cat?.category);
      const accountSummary = linkedMember
        ? enrichment.accountSummaryById.get(String(linkedMember._id)) || null
        : null;
      const personSummary = enrichment.personSummaryByKey.get(pKey) || null;

      return {
        ...a,
        partnerId: linkedMember ? linkedMember.partnerId : a.partnerId,
        partnerName: linkedMember?.partnerName || a.partnerName || snap.partnerName || "",
        applicantName: linkedMember?.name || a.applicantName,
        phone: linkedMember?.phone || a.phone,
        email: linkedMember ? linkedMember.email || "" : a.email,
        memberSnapshot: linkedMember ? buildMemberSnapshot(linkedMember) : a.memberSnapshot,
        memberLoginId: loginId,
        personKey: pKey,
        isCareService: isCare,
        serviceCategory: cat?.category || (isCare ? "간병 서비스" : "기타 서비스"),
        memberCareTargetType: linkedMember?.careTargetType || snap.careTargetType || "본인",
        memberCareTargetRelation: linkedMember?.careTargetRelation || snap.careTargetRelation || "",
        memberCareTargetName:
          linkedMember?.careTargetName || snap.careTargetName || a.applicantName || "",
        memberCareTargetPhone:
          linkedMember?.careTargetPhone || snap.careTargetPhone || a.phone || "",
        memberProductName: linkedMember?.productName || snap.productName || "",
        memberUsageCount: accountSummary?.usageCount || 0,
        accountSummary,
        personSummary,
      };
    });

    return { items: enrichedItems, counts, pendingCounts, serviceOptions };
  },
});

export const createServiceApplicationByActor = mutation({
  args: {
    token: v.optional(v.string()),
    partnerToken: v.optional(v.string()),
    serviceType: v.string(),
    memberId: v.id("membershipMembers"),
    serviceName: v.string(),
    preferredDate: v.optional(v.string()),
    message: v.string(),
    status: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const actor = await assertActor(ctx, args, args.serviceType);
    const member = await ctx.db.get(args.memberId);
    if (!member) throw new Error("선택한 회원을 찾을 수 없습니다.");
    if (member.serviceType !== args.serviceType) {
      throw new Error("해당 멤버십 서비스에 등록된 회원이 아닙니다.");
    }
    if (
      actor.role === "partner" &&
      member.partnerId !== actor.partner._id &&
      member.partnerName !== actor.partner.name
    ) {
      throw new Error("타 제휴사 회원의 신청은 등록할 수 없습니다.");
    }

    const now = Date.now();
    const memberSnapshot = {
      loginId: member.loginId,
      name: member.name,
      phone: member.phone,
      email: member.email || "",
      partnerName: member.partnerName,
      productName: member.productName,
      enrolledAt: member.enrolledAt,
      serviceScope: member.serviceScope,
      serviceStartDate: member.serviceStartDate,
      serviceEndDate: member.serviceEndDate,
      status: member.status,
      careTargetType: member.careTargetType || "",
      careTargetRelation: member.careTargetRelation || "",
      careTargetName: member.careTargetName || "",
      careTargetPhone: member.careTargetPhone || "",
      familyRelation: member.familyRelation || "",
      familyName: member.familyName || "",
      familyPhone: member.familyPhone || "",
    };

    const id = await ctx.db.insert("membershipApplications", {
      serviceType: args.serviceType,
      kind: "service",
      memberId: member._id,
      partnerId: member.partnerId,
      partnerName: member.partnerName,
      applicantName: member.name,
      phone: member.phone,
      serviceName: args.serviceName.trim(),
      preferredDate: args.preferredDate?.trim() || "",
      title: args.serviceName.trim(),
      message: args.message.trim(),
      status: args.status || "신청중",
      memberSnapshot,
      createdAt: now,
      updatedAt: now,
    });
    return { id };
  },
});

export const updateApplication = mutation({
  args: {
    token: v.optional(v.string()),
    partnerToken: v.optional(v.string()),
    serviceType: v.string(),
    id: v.id("membershipApplications"),
    status: v.string(),
    adminReply: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const actor = await assertActor(ctx, args, args.serviceType);
    const app = await ctx.db.get(args.id);
    if (!app) throw new Error("신청 내역을 찾을 수 없습니다.");
    if (
      actor.role === "partner" &&
      app.partnerId !== actor.partner._id &&
      app.partnerName !== actor.partner.name
    ) {
      throw new Error("권한이 없습니다.");
    }
    const now = Date.now();
    await ctx.db.patch(args.id, {
      status: args.status,
      adminReply: args.adminReply !== undefined ? args.adminReply.trim() : app.adminReply,
      repliedAt: args.adminReply && args.adminReply.trim() ? now : app.repliedAt,
      updatedAt: now,
    });
    return { ok: true };
  },
});

export const deleteApplication = mutation({
  args: {
    token: v.string(),
    id: v.id("membershipApplications"),
  },
  handler: async (ctx, args) => {
    await assertAdmin(ctx, args.token);
    await ctx.db.delete(args.id);
    return { ok: true };
  },
});

export const deleteCustomerApplications = mutation({
  args: {
    token: v.string(),
    serviceType: v.string(),
    applicationIds: v.array(v.id("membershipApplications")),
    alsoDeleteMembers: v.optional(v.boolean()),
    memberIds: v.optional(v.array(v.id("membershipMembers"))),
  },
  handler: async (ctx, args) => {
    await assertAdmin(ctx, args.token);
    const actor = await assertActor(ctx, { token: args.token }, args.serviceType);
    let deletedApps = 0;
    let deletedMembers = 0;
    const deletedAppSet = new Set<string>();

    for (const appId of args.applicationIds) {
      const app = await ctx.db.get(appId);
      if (!app) continue;
      await ctx.db.delete(appId);
      deletedAppSet.add(String(appId));
      deletedApps++;
    }

    if (args.alsoDeleteMembers && args.memberIds && args.memberIds.length > 0) {
      const now = Date.now();
      for (const mId of args.memberIds) {
        const m = await ctx.db.get(mId);
        if (!m) continue;
        const usages = await ctx.db
          .query("membershipServiceUsages")
          .withIndex("by_memberId", (q) => q.eq("memberId", mId))
          .collect();
        for (const u of usages) {
          await ctx.db.delete(u._id);
        }
        const linkedApps = await ctx.db
          .query("membershipApplications")
          .withIndex("by_memberId", (q) => q.eq("memberId", mId))
          .collect();
        for (const a of linkedApps) {
          if (!deletedAppSet.has(String(a._id))) {
            await ctx.db.delete(a._id);
            deletedAppSet.add(String(a._id));
            deletedApps++;
          }
        }
        await logMemberHistory(ctx, actor, {
          serviceType: args.serviceType,
          action: "삭제",
          memberId: m._id,
          loginId: m.loginId,
          memberName: m.name,
          partnerId: m.partnerId,
          partnerName: m.partnerName,
          summary: `신청관리 고객 삭제 (회원·신청·이용 내역 일괄 삭제 · 연락처: ${m.phone})`,
          createdAt: now,
        });
        await ctx.db.delete(mId);
        deletedMembers++;
      }
    }

    return { deletedApps, deletedMembers };
  },
});

// ── 7. Stats & Settings ──

export const getMembershipStats = query({
  args: {
    token: v.optional(v.string()),
    partnerToken: v.optional(v.string()),
    serviceType: v.string(),
  },
  handler: async (ctx, args) => {
    const actor = await assertActor(ctx, args, args.serviceType);

    let members = await ctx.db
      .query("membershipMembers")
      .withIndex("by_serviceType", (q) => q.eq("serviceType", args.serviceType))
      .collect();
    let usages = await ctx.db
      .query("membershipServiceUsages")
      .withIndex("by_serviceType", (q) => q.eq("serviceType", args.serviceType))
      .collect();
    let apps = (await ctx.db.query("membershipApplications").collect()).filter(
      (a) => a.serviceType === args.serviceType
    );

    if (actor.role === "partner") {
      members = members.filter(
        (m) => m.partnerId === actor.partner._id || m.partnerName === actor.partner.name
      );
      usages = usages.filter(
        (u) => u.partnerId === actor.partner._id || u.partnerName === actor.partner.name
      );
      apps = apps.filter(
        (a) =>
          a.kind !== "partner" &&
          (a.partnerId === actor.partner._id || a.partnerName === actor.partner.name)
      );
    }

    const statusBreakdown = {
      valid: members.filter((m) => m.status === "유효").length,
      paused: members.filter((m) => m.status === "중지").length,
      ended: members.filter((m) => m.status === "종료").length,
    };

    const partnerMap: Record<string, number> = {};
    for (const m of members) {
      const key = m.partnerName || "미지정";
      partnerMap[key] = (partnerMap[key] || 0) + 1;
    }
    const byPartner = Object.entries(partnerMap)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    const serviceMap: Record<string, number> = {};
    let totalUsageCount = 0;
    for (const u of usages) {
      const cnt = Number(u.usageCount || 1);
      totalUsageCount += cnt;
      serviceMap[u.serviceName] = (serviceMap[u.serviceName] || 0) + cnt;
    }
    const byService = Object.entries(serviceMap)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    const appSummary = {
      serviceTotal: apps.filter((a) => a.kind === "service").length,
      servicePending: apps.filter((a) => a.kind === "service" && normalizeAppStatusKo(a.status) === "신청중").length,
      partnerTotal: apps.filter((a) => a.kind === "partner").length,
      partnerPending: apps.filter((a) => a.kind === "partner" && normalizeAppStatusKo(a.status) === "신청중").length,
      inquiryTotal: apps.filter((a) => a.kind === "inquiry").length,
      inquiryPending: apps.filter((a) => a.kind === "inquiry" && normalizeAppStatusKo(a.status) === "신청중").length,
    };

    return {
      totalMembers: members.length,
      statusBreakdown,
      totalUsageRecords: usages.length,
      totalUsageCount,
      byPartner,
      byService,
      appSummary,
    };
  },
});

export const getServiceSettings = query({
  args: {
    token: v.optional(v.string()),
    partnerToken: v.optional(v.string()),
    serviceType: v.string(),
  },
  handler: async (ctx, args) => {
    await assertActor(ctx, args, args.serviceType);
    const doc = await ctx.db
      .query("membershipServiceSettings")
      .withIndex("by_serviceType", (q) => q.eq("serviceType", args.serviceType))
      .first();
    return (
      doc || {
        serviceType: args.serviceType,
        displayName: args.serviceType === "careplus" ? "케어PLUS 3/6/9" : "라이프케어 160/320",
        noticeText: "",
        contactPhone: "1522-9478",
        contactEmail: "care@livoncare.co.kr",
        defaultValidDays: 365,
        allowSelfSignup: true,
      }
    );
  },
});

export const saveServiceSettings = mutation({
  args: {
    token: v.string(),
    serviceType: v.string(),
    displayName: v.string(),
    noticeText: v.optional(v.string()),
    contactPhone: v.optional(v.string()),
    contactEmail: v.optional(v.string()),
    defaultValidDays: v.optional(v.number()),
    allowSelfSignup: v.boolean(),
  },
  handler: async (ctx, args) => {
    await assertAdmin(ctx, args.token);
    const existing = await ctx.db
      .query("membershipServiceSettings")
      .withIndex("by_serviceType", (q) => q.eq("serviceType", args.serviceType))
      .first();
    const now = Date.now();
    const data = {
      serviceType: args.serviceType,
      displayName: args.displayName.trim(),
      noticeText: args.noticeText?.trim() || "",
      contactPhone: args.contactPhone?.trim() || "",
      contactEmail: args.contactEmail?.trim() || "",
      defaultValidDays: args.defaultValidDays || 365,
      allowSelfSignup: args.allowSelfSignup,
      updatedAt: now,
    };
    if (existing) {
      await ctx.db.patch(existing._id, data);
      return { id: existing._id };
    } else {
      const id = await ctx.db.insert("membershipServiceSettings", data);
      return { id };
    }
  },
});

export const seedCareplusTestMembers = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const today = todayKst();
    const nextYear = addDaysKst(365);

    const partnerSeeds = [
      { name: "교보다솜케어", code: "KYOBO", loginId: "kyobo_partner", allowedServices: ["careplus", "lifecare"] },
      { name: "한화생명 케어", code: "HANWHA", loginId: "hanwha_partner", allowedServices: ["careplus"] },
      { name: "삼성화재 라이프", code: "SAMSUNG", loginId: "samsung_partner", allowedServices: ["careplus", "lifecare"] },
    ];

    const partnerDocs: Record<string, any> = {};
    for (const ps of partnerSeeds) {
      let existing = await ctx.db
        .query("partners")
        .withIndex("by_loginId", (q) => q.eq("loginId", ps.loginId))
        .first();
      if (!existing) {
        const pid = await ctx.db.insert("partners", {
          name: ps.name,
          code: ps.code,
          loginId: ps.loginId,
          password: "partner1234",
          contactName: "제휴 담당자",
          phone: "02-1588-0000",
          email: `${ps.code.toLowerCase()}@example.com`,
          address: "서울시 강남구 테헤란로 100",
          allowedServices: ps.allowedServices,
          status: "active",
          memo: "테스트 제휴사",
          sessions: [],
          createdAt: now,
          updatedAt: now,
        });
        existing = await ctx.db.get(pid);
      }
      partnerDocs[ps.name] = existing;
    }

    const testCustomers = [
      { name: "김민준", phone: "010-2101-1001", partner: "교보다솜케어", product: "케어PLUS 3 (LITE)", scope: "전문 간병인 지원 + 건강관리 2종", status: "유효", daysOffset: -30 },
      { name: "이서연", phone: "010-2101-1002", partner: "교보다솜케어", product: "케어PLUS 3 (LITE)", scope: "전문 간병인 지원 + 건강관리 2종", status: "유효", daysOffset: -15 },
      { name: "박지훈", phone: "010-2101-1003", partner: "한화생명 케어", product: "케어PLUS 3 (LITE)", scope: "전문 간병인 지원 + 건강관리 2종", status: "유효", daysOffset: -45 },
      { name: "최수빈", phone: "010-2101-1004", partner: "삼성화재 라이프", product: "케어PLUS 3 (LITE)", scope: "전문 간병인 지원 + 건강관리 2종", status: "유효", daysOffset: -20 },
      { name: "정우성", phone: "010-2101-1005", partner: "교보다솜케어", product: "케어PLUS 3 (LITE)", scope: "전문 간병인 지원 + 건강관리 2종", status: "중지", daysOffset: -90 },
      { name: "강하은", phone: "010-2101-1006", partner: "한화생명 케어", product: "케어PLUS 3 (LITE)", scope: "전문 간병인 지원 + 건강관리 2종", status: "유효", daysOffset: -10 },
      { name: "조현우", phone: "010-2101-1007", partner: "삼성화재 라이프", product: "케어PLUS 3 (LITE)", scope: "전문 간병인 지원 + 건강관리 2종", status: "유효", daysOffset: -5 },
      { name: "윤지민", phone: "010-2101-1008", partner: "교보다솜케어", product: "케어PLUS 3 (LITE)", scope: "전문 간병인 지원 + 건강관리 2종", status: "종료", daysOffset: -400 },
      { name: "장동건", phone: "010-2101-1009", partner: "한화생명 케어", product: "케어PLUS 3 (LITE)", scope: "전문 간병인 지원 + 건강관리 2종", status: "유효", daysOffset: -12 },
      { name: "한소희", phone: "010-2101-1010", partner: "삼성화재 라이프", product: "케어PLUS 3 (LITE)", scope: "전문 간병인 지원 + 건강관리 2종", status: "중지", daysOffset: -60 },
    ];

    let inserted = 0;
    for (let i = 0; i < testCustomers.length; i++) {
      const c = testCustomers[i];
      const loginId = `test_cp_${String(i + 1).padStart(2, "0")}`;
      const existing = await ctx.db
        .query("membershipMembers")
        .withIndex("by_loginId", (q) => q.eq("loginId", loginId))
        .first();
      if (existing) continue;

      const pDoc = partnerDocs[c.partner];
      const enrolledAt = addDaysKst(c.daysOffset);
      const endDate = c.status === "종료" ? addDaysKst(-35) : nextYear;

      const memberId = await ctx.db.insert("membershipMembers", {
        serviceType: "careplus",
        partnerId: pDoc?._id,
        partnerName: c.partner,
        loginId,
        password: c.phone.slice(-4),
        name: c.name,
        phone: c.phone,
        email: `${loginId}@example.com`,
        address: "서울시 강남구",
        productName: c.product,
        enrolledAt,
        serviceScope: c.scope,
        serviceStartDate: enrolledAt,
        serviceEndDate: endDate,
        status: c.status,
        memo: "테스트 고객 데이터",
        sessions: [],
        createdAt: now - i * 1000,
        updatedAt: now,
      });

      if (i < 4) {
        await ctx.db.insert("membershipServiceUsages", {
          serviceType: "careplus",
          memberId,
          memberName: c.name,
          memberPhone: c.phone,
          partnerId: pDoc?._id,
          partnerName: c.partner,
          serviceName: i % 2 === 0 ? "전문 간병인 지원" : "평상시 건강관리",
          usageDate: today,
          usageCount: i % 2 === 0 ? 3 : 1,
          note: i % 2 === 0 ? "병원 간병 3일 배정 완료" : "전담 의료진 건강상담 완료",
          createdAt: now,
          updatedAt: now,
        });
      }
      inserted++;
    }

    return { inserted };
  },
});

export const normalizeAndSeedCareplusMultiAccounts = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const DAY = 86400000;
    const PRODUCT = "케어PLUS 3 (LITE)";
    const SCOPE = "전문 간병인 지원 + 건강관리 2종";

    // 1. Ensure partners exist
    const partnerSeeds = [
      { name: "교보다솜케어", code: "KYOBO", loginId: "kyobo_partner", allowedServices: ["careplus", "lifecare"] },
      { name: "한화생명 케어", code: "HANWHA", loginId: "hanwha_partner", allowedServices: ["careplus"] },
      { name: "삼성화재 라이프", code: "SAMSUNG", loginId: "samsung_partner", allowedServices: ["careplus", "lifecare"] },
    ];
    const partnerDocs: Record<string, any> = {};
    for (const ps of partnerSeeds) {
      let existing = await ctx.db
        .query("partners")
        .withIndex("by_loginId", (q) => q.eq("loginId", ps.loginId))
        .first();
      if (!existing) {
        const pid = await ctx.db.insert("partners", {
          name: ps.name,
          code: ps.code,
          loginId: ps.loginId,
          password: "partner1234",
          contactName: "제휴 담당자",
          phone: "02-1588-0000",
          email: `${ps.code.toLowerCase()}@example.com`,
          address: "서울시 강남구 테헤란로 100",
          allowedServices: ps.allowedServices,
          status: "active",
          memo: "테스트 제휴사",
          sessions: [],
          createdAt: now,
          updatedAt: now,
        });
        existing = await ctx.db.get(pid);
      }
      partnerDocs[ps.name] = existing;
    }

    // 2. Normalize existing CarePLUS members & application snapshots to 케어PLUS 3 (LITE) / 건강관리 2종
    let normalizedMembers = 0;
    const existingMembers = await ctx.db
      .query("membershipMembers")
      .withIndex("by_serviceType", (q) => q.eq("serviceType", "careplus"))
      .collect();
    for (const m of existingMembers) {
      if (m.productName !== PRODUCT || m.serviceScope !== SCOPE) {
        await ctx.db.patch(m._id, {
          productName: PRODUCT,
          serviceScope: SCOPE,
          updatedAt: now,
        });
        normalizedMembers++;
      }
    }

    let normalizedApps = 0;
    const existingApps = (await ctx.db.query("membershipApplications").collect()).filter(
      (a) => a.serviceType === "careplus"
    );
    for (const a of existingApps) {
      if (a.memberSnapshot && (a.memberSnapshot.productName !== PRODUCT || a.memberSnapshot.serviceScope !== SCOPE)) {
        await ctx.db.patch(a._id, {
          memberSnapshot: {
            ...a.memberSnapshot,
            productName: PRODUCT,
            serviceScope: SCOPE,
          },
          updatedAt: now,
        });
        normalizedApps++;
      }
    }

    // 3. Seed diverse 1-, 2-, and 3-account sample members
    const sampleAccounts: Array<{
      loginId: string;
      name: string;
      phone: string;
      partner: string;
      status: string;
      createdDaysAgo: number;
      enrolledDaysAgo: number;
      startDaysOffset: number;
      endDaysOffset: number;
      careTargetType: "본인" | "직계가족";
      careTargetRelation: string;
      careTargetName: string;
      careTargetPhone: string;
      familyRelation: string;
      familyName: string;
      familyPhone: string;
      memo: string;
      app?: {
        serviceName: string;
        preferredDaysOffset: number;
        status: string;
        message: string;
        reply?: string;
        createdDaysAgo: number;
      };
      usage?: {
        serviceName: string;
        usageDaysAgo: number;
        usageCount: number;
        note: string;
      };
    }> = [
      // ── 3구좌 회원 1: 김서연 (사용·완료 1 / 신청중 1 / 미신청 1) ──
      {
        loginId: "CP-2601-01", name: "김서연", phone: "010-3101-1101", partner: "교보다솜케어", status: "유효",
        createdDaysAgo: 0, enrolledDaysAgo: 180, startDaysOffset: 0, endDaysOffset: 730,
        careTargetType: "본인", careTargetRelation: "본인", careTargetName: "김서연", careTargetPhone: "010-3101-1101",
        familyRelation: "배우자", familyName: "이준서", familyPhone: "010-3101-9901",
        memo: "3구좌 가입 고객 (1구좌 - 본인)",
        app: { serviceName: "전문 간병인 지원", preferredDaysOffset: -2, status: "완료", message: "삼성서울병원 정형외과 입원 중 3일 간병 지원 요청", reply: "전담 간병인 3일 배정 및 돌봄 완료되었습니다.", createdDaysAgo: 0 },
        usage: { serviceName: "전문 간병인 지원", usageDaysAgo: 0, usageCount: 3, note: "병원 입원 간병 3일 완료" },
      },
      {
        loginId: "CP-2601-02", name: "김서연", phone: "010-3101-1101", partner: "교보다솜케어", status: "유효",
        createdDaysAgo: 0, enrolledDaysAgo: 180, startDaysOffset: 0, endDaysOffset: 730,
        careTargetType: "직계가족", careTargetRelation: "모", careTargetName: "박영숙", careTargetPhone: "010-3101-2201",
        familyRelation: "배우자", familyName: "이준서", familyPhone: "010-3101-9901",
        memo: "3구좌 가입 고객 (2구좌 - 모친)",
        app: { serviceName: "평상시 건강관리", preferredDaysOffset: 3, status: "접수", message: "어머님 고혈압·관절염 관련 의료진 건강상담 신청합니다.", createdDaysAgo: 0 },
      },
      {
        loginId: "CP-2601-03", name: "김서연", phone: "010-3101-1101", partner: "교보다솜케어", status: "유효",
        createdDaysAgo: 0, enrolledDaysAgo: 180, startDaysOffset: 0, endDaysOffset: 730,
        careTargetType: "직계가족", careTargetRelation: "부", careTargetName: "김철수", careTargetPhone: "010-3101-3301",
        familyRelation: "배우자", familyName: "이준서", familyPhone: "010-3101-9901",
        memo: "3구좌 가입 고객 (3구좌 - 부친, 미신청)",
      },

      // ── 3구좌 회원 2: 이도현 (사용·완료 1 / 신청중 1 / 미신청 1) ──
      {
        loginId: "CP-2602-01", name: "이도현", phone: "010-3202-1202", partner: "한화생명 케어", status: "유효",
        createdDaysAgo: 1, enrolledDaysAgo: 210, startDaysOffset: -30, endDaysOffset: 700,
        careTargetType: "본인", careTargetRelation: "본인", careTargetName: "이도현", careTargetPhone: "010-3202-1202",
        familyRelation: "배우자", familyName: "정미나", familyPhone: "010-3202-2202",
        memo: "3구좌 가입 고객 (1구좌 - 본인)",
        app: { serviceName: "주요질병 치료지원", preferredDaysOffset: -5, status: "완료", message: "외래 진료 동행 및 치료 안내 지원 신청", reply: "서울대병원 외래 동행 지원 완료되었습니다.", createdDaysAgo: 1 },
        usage: { serviceName: "주요질병 치료지원", usageDaysAgo: 1, usageCount: 1, note: "진료 동행 1회 완료" },
      },
      {
        loginId: "CP-2602-02", name: "이도현", phone: "010-3202-1202", partner: "한화생명 케어", status: "유효",
        createdDaysAgo: 1, enrolledDaysAgo: 210, startDaysOffset: -30, endDaysOffset: 700,
        careTargetType: "직계가족", careTargetRelation: "배우자", careTargetName: "정미나", careTargetPhone: "010-3202-2202",
        familyRelation: "자녀", familyName: "이수아", familyPhone: "010-3202-9902",
        memo: "3구좌 가입 고객 (2구좌 - 배우자)",
        app: { serviceName: "전문 간병인 지원", preferredDaysOffset: 5, status: "확인중", message: "배우자 갑상선 수술 후 3일 간병인 배정 문의", reply: "병원 및 일정 확인 중입니다.", createdDaysAgo: 1 },
      },
      {
        loginId: "CP-2602-03", name: "이도현", phone: "010-3202-1202", partner: "한화생명 케어", status: "유효",
        createdDaysAgo: 1, enrolledDaysAgo: 185, startDaysOffset: -5, endDaysOffset: 725,
        careTargetType: "직계가족", careTargetRelation: "모", careTargetName: "최순자", careTargetPhone: "010-3202-3302",
        familyRelation: "배우자", familyName: "정미나", familyPhone: "010-3202-2202",
        memo: "3구좌 가입 고객 (3구좌 - 모친, 미신청)",
      },

      // ── 2구좌 회원 1: 박지우 (사용·완료 1 / 신청중 1) ──
      {
        loginId: "CP-2603-01", name: "박지우", phone: "010-3303-1303", partner: "삼성화재 라이프", status: "유효",
        createdDaysAgo: 5, enrolledDaysAgo: 190, startDaysOffset: -10, endDaysOffset: 720,
        careTargetType: "본인", careTargetRelation: "본인", careTargetName: "박지우", careTargetPhone: "010-3303-1303",
        familyRelation: "부", familyName: "박상철", familyPhone: "010-3303-2303",
        memo: "2구좌 가입 고객 (1구좌 - 본인)",
        app: { serviceName: "가족 건강관리", preferredDaysOffset: -3, status: "완료", message: "종합건강검진 우대 예약 요청드립니다.", reply: "강남 연계 센터 검진 예약 완료 안내드렸습니다.", createdDaysAgo: 5 },
        usage: { serviceName: "가족 건강관리", usageDaysAgo: 4, usageCount: 1, note: "검진 우대 예약 완료" },
      },
      {
        loginId: "CP-2603-02", name: "박지우", phone: "010-3303-1303", partner: "삼성화재 라이프", status: "유효",
        createdDaysAgo: 5, enrolledDaysAgo: 190, startDaysOffset: -10, endDaysOffset: 720,
        careTargetType: "직계가족", careTargetRelation: "부", careTargetName: "박상철", careTargetPhone: "010-3303-2303",
        familyRelation: "모", familyName: "김정희", familyPhone: "010-3303-9903",
        memo: "2구좌 가입 고객 (2구좌 - 부친)",
        app: { serviceName: "전문 간병인 지원", preferredDaysOffset: 4, status: "접수", message: "부친 고관절 시술 예정으로 3일 간병 신청합니다.", createdDaysAgo: 3 },
      },

      // ── 2구좌 회원 2: 최민재 (미신청 1 / 취소 1) ──
      {
        loginId: "CP-2604-01", name: "최민재", phone: "010-3404-1404", partner: "교보다솜케어", status: "유효",
        createdDaysAgo: 35, enrolledDaysAgo: 215, startDaysOffset: -35, endDaysOffset: 695,
        careTargetType: "직계가족", careTargetRelation: "모", careTargetName: "윤옥희", careTargetPhone: "010-3404-2404",
        familyRelation: "배우자", familyName: "오세린", familyPhone: "010-3404-9904",
        memo: "2구좌 가입 고객 (1구좌 - 모친, 미신청)",
      },
      {
        loginId: "CP-2604-02", name: "최민재", phone: "010-3404-1404", partner: "교보다솜케어", status: "중지",
        createdDaysAgo: 35, enrolledDaysAgo: 215, startDaysOffset: -35, endDaysOffset: 695,
        careTargetType: "직계가족", careTargetRelation: "부", careTargetName: "최병호", careTargetPhone: "010-3404-3404",
        familyRelation: "배우자", familyName: "오세린", familyPhone: "010-3404-9904",
        memo: "2구좌 가입 고객 (2구좌 - 부친, 중지)",
        app: { serviceName: "전문 간병인 지원", preferredDaysOffset: -20, status: "취소", message: "입원 일정 연기로 간병 요청 취소합니다.", reply: "취소 처리 완료되었습니다.", createdDaysAgo: 25 },
      },

      // ── 2구좌 회원 3: 한예슬 (사용·완료 1 / 미신청 1) ──
      {
        loginId: "CP-2605-01", name: "한예슬", phone: "010-3505-1505", partner: "한화생명 케어", status: "유효",
        createdDaysAgo: 62, enrolledDaysAgo: 242, startDaysOffset: -62, endDaysOffset: 668,
        careTargetType: "본인", careTargetRelation: "본인", careTargetName: "한예슬", careTargetPhone: "010-3505-1505",
        familyRelation: "자녀", familyName: "한민서", familyPhone: "010-3505-2505",
        memo: "2구좌 가입 고객 (1구좌 - 본인)",
        app: { serviceName: "전문 간병인 지원", preferredDaysOffset: -45, status: "완료", message: "분당서울대병원 입원 간병 3일 신청", reply: "간병 지원 정상 종료되었습니다.", createdDaysAgo: 48 },
        usage: { serviceName: "전문 간병인 지원", usageDaysAgo: 45, usageCount: 3, note: "입원 간병 3일 완료" },
      },
      {
        loginId: "CP-2605-02", name: "한예슬", phone: "010-3505-1505", partner: "한화생명 케어", status: "유효",
        createdDaysAgo: 62, enrolledDaysAgo: 242, startDaysOffset: -62, endDaysOffset: 668,
        careTargetType: "직계가족", careTargetRelation: "자녀", careTargetName: "한민서", careTargetPhone: "010-3505-2505",
        familyRelation: "배우자", familyName: "김도윤", familyPhone: "010-3505-9905",
        memo: "2구좌 가입 고객 (2구좌 - 자녀, 미신청)",
      },

      // ── 1구좌 회원 1: 정태훈 (미신청, 유효) ──
      {
        loginId: "CP-2606-01", name: "정태훈", phone: "010-3606-1606", partner: "삼성화재 라이프", status: "유효",
        createdDaysAgo: 120, enrolledDaysAgo: 300, startDaysOffset: -120, endDaysOffset: 610,
        careTargetType: "본인", careTargetRelation: "본인", careTargetName: "정태훈", careTargetPhone: "010-3606-1606",
        familyRelation: "배우자", familyName: "서지혜", familyPhone: "010-3606-9906",
        memo: "1구좌 가입 고객 (미신청)",
      },

      // ── 1구좌 회원 2: 윤소라 (신청중 보류, 유효) ──
      {
        loginId: "CP-2607-01", name: "윤소라", phone: "010-3707-1707", partner: "교보다솜케어", status: "유효",
        createdDaysAgo: 210, enrolledDaysAgo: 390, startDaysOffset: -210, endDaysOffset: 520,
        careTargetType: "본인", careTargetRelation: "본인", careTargetName: "윤소라", careTargetPhone: "010-3707-1707",
        familyRelation: "모", familyName: "이미숙", familyPhone: "010-3707-9907",
        memo: "1구좌 가입 고객 (상담 보류)",
        app: { serviceName: "평상시 건강관리", preferredDaysOffset: 10, status: "보류", message: "해외 체류 후 귀국 일정 확정되면 상담 재요청 예정입니다.", reply: "귀국 일정 확인 후 재연락드리겠습니다.", createdDaysAgo: 18 },
      },

      // ── 1구좌 회원 3: 강민호 (미신청, 종료) ──
      {
        loginId: "CP-2608-01", name: "강민호", phone: "010-3808-1808", partner: "한화생명 케어", status: "종료",
        createdDaysAgo: 330, enrolledDaysAgo: 510, startDaysOffset: -330, endDaysOffset: -10,
        careTargetType: "직계가족", careTargetRelation: "모", careTargetName: "송영자", careTargetPhone: "010-3808-2808",
        familyRelation: "자녀", familyName: "강지민", familyPhone: "010-3808-9908",
        memo: "1구좌 가입 고객 (만기 종료)",
      },
    ];

    let insertedMembers = 0;
    let insertedApps = 0;
    let insertedUsages = 0;

    for (const s of sampleAccounts) {
      const existing = await ctx.db
        .query("membershipMembers")
        .withIndex("by_loginId", (q) => q.eq("loginId", s.loginId))
        .first();
      if (existing) continue;

      const pDoc = partnerDocs[s.partner];
      const enrolledAt = addDaysKst(-s.enrolledDaysAgo);
      const serviceStartDate = addDaysKst(s.startDaysOffset);
      const serviceEndDate = addDaysKst(s.endDaysOffset);
      const createdAt = now - s.createdDaysAgo * DAY;

      const memberId = await ctx.db.insert("membershipMembers", {
        serviceType: "careplus",
        partnerId: pDoc?._id,
        partnerName: s.partner,
        loginId: s.loginId,
        password: s.phone.replace(/\D/g, "").slice(-4) || "1234",
        name: s.name,
        phone: s.phone,
        email: "",
        address: "서울시 강남구",
        productName: PRODUCT,
        enrolledAt,
        serviceScope: SCOPE,
        serviceStartDate,
        serviceEndDate,
        status: s.status,
        careTargetType: s.careTargetType,
        careTargetRelation: s.careTargetRelation,
        careTargetName: s.careTargetName,
        careTargetPhone: s.careTargetPhone,
        familyRelation: s.familyRelation,
        familyName: s.familyName,
        familyPhone: s.familyPhone,
        memo: s.memo,
        sessions: [],
        createdAt,
        updatedAt: createdAt,
      });
      insertedMembers++;

      if (s.app) {
        const appCreated = now - s.app.createdDaysAgo * DAY;
        await ctx.db.insert("membershipApplications", {
          serviceType: "careplus",
          kind: "service",
          memberId,
          partnerId: pDoc?._id,
          partnerName: s.partner,
          applicantName: s.name,
          phone: s.phone,
          serviceName: s.app.serviceName,
          preferredDate: addDaysKst(s.app.preferredDaysOffset),
          title: s.app.serviceName,
          message: s.app.message,
          status: s.app.status,
          memberSnapshot: {
            loginId: s.loginId,
            name: s.name,
            phone: s.phone,
            email: "",
            partnerName: s.partner,
            productName: PRODUCT,
            enrolledAt,
            serviceScope: SCOPE,
            serviceStartDate,
            serviceEndDate,
            status: s.status,
            careTargetType: s.careTargetType,
            careTargetRelation: s.careTargetRelation,
            careTargetName: s.careTargetName,
            careTargetPhone: s.careTargetPhone,
            familyRelation: s.familyRelation,
            familyName: s.familyName,
            familyPhone: s.familyPhone,
          },
          adminReply: s.app.reply || undefined,
          repliedAt: s.app.reply ? appCreated + 3600000 : undefined,
          createdAt: appCreated,
          updatedAt: appCreated,
        });
        insertedApps++;
      }

      if (s.usage) {
        const usageTs = now - s.usage.usageDaysAgo * DAY;
        await ctx.db.insert("membershipServiceUsages", {
          serviceType: "careplus",
          memberId,
          memberName: s.name,
          memberPhone: s.phone,
          partnerId: pDoc?._id,
          partnerName: s.partner,
          serviceName: s.usage.serviceName,
          usageDate: addDaysKst(-s.usage.usageDaysAgo),
          usageCount: s.usage.usageCount,
          note: s.usage.note,
          createdAt: usageTs,
          updatedAt: usageTs,
        });
        insertedUsages++;
      }
    }

    return {
      normalizedMembers,
      normalizedApps,
      insertedMembers,
      insertedApps,
      insertedUsages,
    };
  },
});

export const seedCareplusSampleApplications = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const existing = (await ctx.db.query("membershipApplications").collect()).filter(
      (a) => a.serviceType === "careplus"
    );
    const members = await ctx.db
      .query("membershipMembers")
      .withIndex("by_serviceType", (q) => q.eq("serviceType", "careplus"))
      .collect();

    let insertedService = 0;
    let insertedPartner = 0;
    let insertedInquiry = 0;

    if (existing.filter((a) => a.kind === "service").length === 0) {
      const serviceSamples = [
        { idx: 0, serviceName: "전문 간병인 지원", preferredDate: addDaysKst(2), message: "서울 아산병원 입원 중이며 5일간 전문 간병인 배정 요청드립니다.", status: "접수", reply: "" },
        { idx: 1, serviceName: "평상시 건강관리", preferredDate: addDaysKst(3), message: "부모님 고혈압·당뇨 관리 관련 전문 의료진 1:1 건강상담 신청합니다.", status: "확인중", reply: "담당 간호사가 전화 안내 예정입니다." },
        { idx: 2, serviceName: "가족 건강관리", preferredDate: addDaysKst(7), message: "배우자 종합건강검진 우대 예약 및 병원 추천 부탁드립니다.", status: "완료", reply: "강남 연계 검진센터 예약 확정 안내드렸습니다." },
        { idx: 3, serviceName: "주요질병 치료지원", preferredDate: addDaysKst(1), message: "외래 항암 치료 일정에 맞춰 진료 동행 지원 가능 여부 확인 부탁드립니다.", status: "확인중", reply: "" },
        { idx: 5, serviceName: "전문 간병인 지원", preferredDate: addDaysKst(5), message: "모친 무릎 수술 후 회복기 7일 간병 지원 신청합니다.", status: "보류", reply: "수술 확정일 확인 후 재연락 예정입니다." },
      ];
      for (let i = 0; i < serviceSamples.length; i++) {
        const s = serviceSamples[i];
        const m = members[s.idx % Math.max(1, members.length)];
        await ctx.db.insert("membershipApplications", {
          serviceType: "careplus",
          kind: "service",
          memberId: m?._id,
          partnerId: m?.partnerId,
          partnerName: m?.partnerName || "교보다솜케어",
          applicantName: m?.name || `테스트회원${i + 1}`,
          phone: m?.phone || `010-2101-100${i + 1}`,
          serviceName: s.serviceName,
          preferredDate: s.preferredDate,
          title: s.serviceName,
          message: s.message,
          status: s.status,
          memberSnapshot: m
            ? {
                loginId: m.loginId,
                name: m.name,
                phone: m.phone,
                email: m.email || "",
                partnerName: m.partnerName,
                productName: m.productName,
                enrolledAt: m.enrolledAt,
                serviceScope: m.serviceScope,
                serviceStartDate: m.serviceStartDate,
                serviceEndDate: m.serviceEndDate,
                status: m.status,
              }
            : undefined,
          adminReply: s.reply || undefined,
          repliedAt: s.reply ? now : undefined,
          createdAt: now - (i + 1) * 3600 * 1000,
          updatedAt: now,
        });
        insertedService++;
      }
    }

    if (existing.filter((a) => a.kind === "partner").length === 0) {
      const partnerSamples = [
        { company: "한빛생명보험", name: "김도윤 팀장", phone: "02-3456-1101", email: "dy.kim@hanbitlife.co.kr", title: "보험사·상조사 제휴", message: "신규 건강보험 상품 부가서비스로 케어PLUS 6 도입을 검토 중입니다.", status: "접수" },
        { company: "다온라이프상조", name: "박서현 매니저", phone: "02-5678-2202", email: "sh.park@daonlife.co.kr", title: "보험사·상조사 제휴", message: "상조 전환 서비스로 간병인 지원 멤버십 제휴 제안드립니다.", status: "확인중" },
        { company: "케어플러스 복지몰", name: "이준호 대표", phone: "010-4411-3303", email: "jh.lee@caremall.kr", title: "기업 임직원 복지 제휴", message: "제휴 기업 임직원 부모님 돌봄 복지 패키지로 연 500명 규모 도입 문의합니다.", status: "완료" },
        { company: "메디원 종합병원", name: "정수진 과장", phone: "02-8899-4404", email: "sj.jung@medione.or.kr", title: "병원·의료기관 협력", message: "퇴원 환자 연계 케어 프로그램 제휴 미팅 요청드립니다.", status: "접수" },
        { company: "넥스트카드", name: "최민재 과장", phone: "02-7722-5505", email: "mj.choi@nextcard.co.kr", title: "금융·카드사 고객 혜택 제휴", message: "VIP 카드 고객 전용 헬스케어·간병 멤버십 탑재 협의 희망합니다.", status: "보류" },
      ];
      for (let i = 0; i < partnerSamples.length; i++) {
        const p = partnerSamples[i];
        await ctx.db.insert("membershipApplications", {
          serviceType: "careplus",
          kind: "partner",
          company: p.company,
          applicantName: p.name,
          phone: p.phone,
          email: p.email,
          title: p.title,
          message: p.message,
          status: p.status,
          createdAt: now - (i + 1) * 7200 * 1000,
          updatedAt: now,
        });
        insertedPartner++;
      }
    }

    if (existing.filter((a) => a.kind === "inquiry").length === 0) {
      const inquirySamples = [
        { idx: 0, title: "간병인 배정 신청 가능 지역 문의", message: "경기도 성남시 분당구 소재 병원도 LivOn Care 직영 간병인 배정이 가능한가요?", status: "완료", reply: "네, 서울·경기·인천 전 지역 및 주요 광역시 모두 LivOn Care 직영 간병인 배정이 가능합니다." },
        { idx: 1, title: "가족 건강관리 혜택 대상 범위 확인", message: "가입자 본인 외에 부모님도 건강검진 우대 예약을 이용할 수 있는지 궁금합니다.", status: "완료", reply: "케어PLUS 9 (PREMIUM) 상품은 본인 및 직계존비속(부모·배우자·자녀)까지 가족 건강관리 혜택을 이용하실 수 있습니다." },
        { idx: 2, title: "간병인 연장 이용 시 비용 안내", message: "기본 제공 일수(7일) 이후 추가로 간병을 연장하고 싶을 때 비용 기준을 알고 싶습니다.", status: "확인중", reply: "" },
        { idx: 3, title: "주요질병 치료지원 서류 제출 방법", message: "진단서 등 증빙 서류는 마이페이지에서 업로드하나요, 아니면 담당자 이메일로 보내야 하나요?", status: "접수", reply: "" },
        { idx: 5, title: "멤버십 유효기간 및 갱신 여부", message: "제휴상품을 통해 가입한 케어PLUS 6의 종료일 이후 연장 절차가 있는지 문의드립니다.", status: "접수", reply: "" },
      ];
      for (let i = 0; i < inquirySamples.length; i++) {
        const q = inquirySamples[i];
        const m = members[q.idx % Math.max(1, members.length)];
        await ctx.db.insert("membershipApplications", {
          serviceType: "careplus",
          kind: "inquiry",
          memberId: m?._id,
          partnerId: m?.partnerId,
          partnerName: m?.partnerName || "교보다솜케어",
          applicantName: m?.name || `테스트회원${i + 1}`,
          phone: m?.phone || `010-2101-100${i + 1}`,
          email: m?.email || "",
          title: q.title,
          message: q.message,
          status: q.status,
          adminReply: q.reply || undefined,
          repliedAt: q.reply ? now : undefined,
          createdAt: now - (i + 1) * 5400 * 1000,
          updatedAt: now,
        });
        insertedInquiry++;
      }
    }

    return { insertedService, insertedPartner, insertedInquiry };
  },
});

export const fixCareplusCatalogText = internalMutation({
  args: {},
  handler: async (ctx) => {
    const catalog = await ctx.db
      .query("membershipServiceCatalog")
      .withIndex("by_serviceType", (q) => q.eq("serviceType", "careplus"))
      .collect();
    let updatedCatalog = 0;
    for (const c of catalog) {
      if (c.name === "전문 간병인 지원") {
        await ctx.db.patch(c._id, {
          description: "LivOn Care 직영 전문 간병인 배정 및 돌봄 지원 (최장 3·6·9일)",
          defaultLimit: "상품별 최장 3~9일",
          updatedAt: Date.now(),
        });
        updatedCatalog++;
      }
    }

    const members = await ctx.db
      .query("membershipMembers")
      .withIndex("by_serviceType", (q) => q.eq("serviceType", "careplus"))
      .collect();
    let updatedMembers = 0;
    for (const m of members) {
      let nextScope = m.serviceScope;
      if (nextScope.includes("7일")) nextScope = nextScope.replace("7일", "3일");
      if (nextScope.includes("15일")) nextScope = nextScope.replace("15일", "6일");
      if (nextScope.includes("30일")) nextScope = nextScope.replace("30일", "9일");
      if (nextScope !== m.serviceScope) {
        await ctx.db.patch(m._id, { serviceScope: nextScope, updatedAt: Date.now() });
        updatedMembers++;
      }
    }
    return { updatedCatalog, updatedMembers };
  },
});

export const getNavBadges = query({
  args: {
    token: v.optional(v.string()),
    partnerToken: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const actor = await assertActor(ctx, args);
    const [allMembers, allApps] = await Promise.all([
      ctx.db.query("membershipMembers").collect(),
      ctx.db.query("membershipApplications").collect(),
    ]);

    const cutoff24h = Date.now() - 24 * 60 * 60 * 1000;

    const summarize = (svc: string) => {
      let mems = allMembers.filter((m) => m.serviceType === svc);
      let apps = allApps.filter((a) => a.serviceType === svc);
      if (actor.role === "partner") {
        mems = mems.filter(
          (m) => m.partnerId === actor.partner._id || m.partnerName === actor.partner.name
        );
        apps = apps.filter(
          (a) =>
            a.kind !== "partner" &&
            (a.partnerId === actor.partner._id || a.partnerName === actor.partner.name)
        );
      }
      const pendingService = apps.filter(
        (a) =>
          a.kind === "service" &&
          normalizeAppStatusKo(a.status) === "신청중" &&
          a.createdAt >= cutoff24h
      ).length;
      const pendingPartner = apps.filter(
        (a) =>
          a.kind === "partner" &&
          normalizeAppStatusKo(a.status) === "신청중" &&
          a.createdAt >= cutoff24h
      ).length;
      const pendingInquiry = apps.filter(
        (a) =>
          a.kind === "inquiry" &&
          normalizeAppStatusKo(a.status) === "신청중" &&
          a.createdAt >= cutoff24h
      ).length;
      return {
        newMembers: mems.filter((m) => m.createdAt >= cutoff24h).length,
        pendingTotal: pendingService + pendingPartner + pendingInquiry,
        pendingService,
        pendingPartner,
        pendingInquiry,
      };
    };

    return {
      careplus: summarize("careplus"),
      lifecare: summarize("lifecare"),
    };
  },
});

export const seedCareplusDiverseSampleMembers = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const DAY = 86400000;
    const PRODUCT = "케어PLUS 3 (LITE)";
    const SCOPE = "전문 간병인 지원 + 건강관리 2종";

    // Look up existing CarePlus partners by name
    const allPartners = await ctx.db.query("partners").collect();
    const partnerByName = new Map<string, any>();
    for (const p of allPartners) {
      partnerByName.set(p.name, p);
    }

    type SampleApp = {
      serviceName: "전문 간병인 지원" | "평상시 건강관리" | "가족 건강관리";
      preferredDaysOffset: number;
      status: "신청중" | "진행중" | "확인중" | "보류" | "완료" | "취소";
      message: string;
      reply?: string;
      createdDaysAgo: number;
    };
    type SampleUsage = {
      serviceName: "전문 간병인 지원" | "평상시 건강관리" | "가족 건강관리";
      usageDaysAgo: number;
      usageCount: number;
      note: string;
    };
    type SampleInquiry = {
      title: string;
      message: string;
      status: "접수" | "진행중" | "완료";
      reply?: string;
      createdDaysAgo: number;
    };
    type SampleAccount = {
      loginId: string;
      name: string;
      phone: string;
      email: string;
      address: string;
      partner: string;
      status: "유효" | "중지" | "종료";
      createdDaysAgo: number;
      enrolledDaysAgo: number;
      startDaysOffset: number;
      endDaysOffset: number;
      careTargetType: "본인" | "직계가족";
      careTargetRelation: string;
      careTargetName: string;
      careTargetPhone: string;
      familyRelation: string;
      familyName: string;
      familyPhone: string;
      memo: string;
      apps?: SampleApp[];
      usages?: SampleUsage[];
      inquiry?: SampleInquiry;
    };

    const sampleAccounts: SampleAccount[] = [
      // 1. 송지민 — 3구좌 (유효/유효/유효) · 교보다솜케어 · 당일 · 3슬롯 풀채움(완료+진행중+신청중) + 미신청 구좌 + 1:1문의(접수)
      {
        loginId: "CP-2610-01", name: "송지민", phone: "010-5101-1001", email: "jm.song@example.com",
        address: "서울시 송파구 올림픽로 300", partner: "교보다솜케어", status: "유효",
        createdDaysAgo: 0, enrolledDaysAgo: 120, startDaysOffset: -60, endDaysOffset: 670,
        careTargetType: "본인", careTargetRelation: "본인", careTargetName: "송지민", careTargetPhone: "010-5101-1001",
        familyRelation: "배우자", familyName: "김태호", familyPhone: "010-5101-9001",
        memo: "샘플#1 · 3구좌(1/3 본인) · 간병완료·평상시진행중·가족신청중 3슬롯 전환 테스트",
        apps: [
          {
            serviceName: "전문 간병인 지원", preferredDaysOffset: -5, status: "완료",
            message: "서울아산병원 정형외과 입원 중 3일간 전문 간병인 지원 요청드립니다.",
            reply: "전담 간병인 배정 및 3일 돌봄 정상 종료되었습니다.", createdDaysAgo: 6,
          },
          {
            serviceName: "평상시 건강관리", preferredDaysOffset: 1, status: "진행중",
            message: "퇴원 후 재활운동 및 혈압 관리 관련 의료진 1:1 상담 진행 중입니다.",
            reply: "담당 간호사 1차 상담 완료, 재활병원 추천 리스트 정리 중입니다.", createdDaysAgo: 2,
          },
          {
            serviceName: "가족 건강관리", preferredDaysOffset: 7, status: "신청중",
            message: "배우자 종합건강검진 우대 예약 및 수면내시경 포함 패키지 문의합니다.",
            createdDaysAgo: 0,
          },
        ],
        usages: [
          { serviceName: "전문 간병인 지원", usageDaysAgo: 2, usageCount: 3, note: "서울아산병원 입원 간병 3일 완료" },
        ],
        inquiry: {
          title: "추가 간병 연장 시 제휴 할인 적용 여부 문의",
          message: "기본 3일 이용 후 자택 회복기에도 추가 간병을 신청하면 우대 단가가 적용되나요?",
          status: "접수",
          createdDaysAgo: 0,
        },
      },
      {
        loginId: "CP-2610-02", name: "송지민", phone: "010-5101-1001", email: "jm.song@example.com",
        address: "서울시 송파구 올림픽로 300", partner: "교보다솜케어", status: "유효",
        createdDaysAgo: 0, enrolledDaysAgo: 120, startDaysOffset: -60, endDaysOffset: 670,
        careTargetType: "직계가족", careTargetRelation: "모", careTargetName: "이정숙", careTargetPhone: "010-5101-2001",
        familyRelation: "배우자", familyName: "김태호", familyPhone: "010-5101-9001",
        memo: "샘플#1 · 3구좌(2/3 모친) · 간병 신청중",
        apps: [
          {
            serviceName: "전문 간병인 지원", preferredDaysOffset: 5, status: "신청중",
            message: "어머님 백내장 및 무릎 시술 입원 예정으로 3일 간병인 지원 신청합니다.",
            createdDaysAgo: 0,
          },
        ],
      },
      {
        loginId: "CP-2610-03", name: "송지민", phone: "010-5101-1001", email: "jm.song@example.com",
        address: "서울시 송파구 올림픽로 300", partner: "교보다솜케어", status: "유효",
        createdDaysAgo: 0, enrolledDaysAgo: 120, startDaysOffset: -60, endDaysOffset: 670,
        careTargetType: "직계가족", careTargetRelation: "부", careTargetName: "송병철", careTargetPhone: "010-5101-3001",
        familyRelation: "배우자", familyName: "김태호", familyPhone: "010-5101-9001",
        memo: "샘플#1 · 3구좌(3/3 부친) · 미신청(비어있음)",
      },

      // 2. 오준혁 — 2구좌 (유효/유효) · 효원상조 · 당일 · 진행중+완료 혼합 + 1:1문의(완료)
      {
        loginId: "CP-2611-01", name: "오준혁", phone: "010-5102-1002", email: "jh.oh@example.com",
        address: "경기도 성남시 분당구 판교역로 160", partner: "효원상조", status: "유효",
        createdDaysAgo: 0, enrolledDaysAgo: 95, startDaysOffset: -45, endDaysOffset: 685,
        careTargetType: "본인", careTargetRelation: "본인", careTargetName: "오준혁", careTargetPhone: "010-5102-1002",
        familyRelation: "배우자", familyName: "최지은", familyPhone: "010-5102-2002",
        memo: "샘플#2 · 2구좌(1/2 본인) · 효원상조 · 간병진행중·평상시완료",
        apps: [
          {
            serviceName: "전문 간병인 지원", preferredDaysOffset: 2, status: "진행중",
            message: "분당서울대병원 척추 시술 입원 예정, 야간 포함 3일 간병인 배정 요청합니다.",
            reply: "전담 간병인 2명 후보 확인 완료, 최종 시간 조율 중입니다.", createdDaysAgo: 1,
          },
          {
            serviceName: "평상시 건강관리", preferredDaysOffset: -8, status: "완료",
            message: "만성 허리통증 관련 전문의 명의 안내 및 예약 대행 신청합니다.",
            reply: "분당서울대병원 척추센터 진료 예약 확정 안내드렸습니다.", createdDaysAgo: 9,
          },
        ],
        usages: [
          { serviceName: "평상시 건강관리", usageDaysAgo: 8, usageCount: 1, note: "명의 안내 및 진료 예약 대행 완료" },
        ],
        inquiry: {
          title: "효원상조 제휴 회원 가족 등록 변경 문의",
          message: "간병 대상자를 본인에서 부모님으로 변경하는 절차를 알고 싶습니다.",
          status: "완료",
          reply: "효원상조 고객센터 또는 본사 어드민을 통해 직계가족 관계 증빙 확인 후 변경 가능합니다.",
          createdDaysAgo: 3,
        },
      },
      {
        loginId: "CP-2611-02", name: "오준혁", phone: "010-5102-1002", email: "jh.oh@example.com",
        address: "경기도 성남시 분당구 판교역로 160", partner: "효원상조", status: "유효",
        createdDaysAgo: 0, enrolledDaysAgo: 95, startDaysOffset: -45, endDaysOffset: 685,
        careTargetType: "직계가족", careTargetRelation: "배우자", careTargetName: "최지은", careTargetPhone: "010-5102-2002",
        familyRelation: "자녀", familyName: "오민서", familyPhone: "010-5102-9002",
        memo: "샘플#2 · 2구좌(2/2 배우자) · 효원상조 · 가족건강 신청중",
        apps: [
          {
            serviceName: "가족 건강관리", preferredDaysOffset: 10, status: "신청중",
            message: "배우자 여성 정밀 건강검진 우대 예약 및 영양 상담 신청합니다.",
            createdDaysAgo: 0,
          },
        ],
      },

      // 3. 배수아 — 2구좌 (유효/중지) · 한화생명 케어 · 전일 · 유효+중지 혼합 & 완료+취소 + 1:1문의(진행중)
      {
        loginId: "CP-2612-01", name: "배수아", phone: "010-5103-1003", email: "sa.bae@example.com",
        address: "인천시 연수구 송도과학로 32", partner: "한화생명 케어", status: "유효",
        createdDaysAgo: 1, enrolledDaysAgo: 150, startDaysOffset: -90, endDaysOffset: 640,
        careTargetType: "직계가족", careTargetRelation: "모", careTargetName: "정미경", careTargetPhone: "010-5103-2003",
        familyRelation: "부", familyName: "배성호", familyPhone: "010-5103-3003",
        memo: "샘플#3 · 2구좌(1/2 모친, 유효) · 간병·가족 완료",
        apps: [
          {
            serviceName: "전문 간병인 지원", preferredDaysOffset: -12, status: "완료",
            message: "인하대병원 입원 중 모친 간병 3일 지원 요청드립니다.",
            reply: "전담 간병인 3일 배정 완료 및 보호자 일일 리포트 발송되었습니다.", createdDaysAgo: 15,
          },
          {
            serviceName: "가족 건강관리", preferredDaysOffset: -4, status: "완료",
            message: "모친 퇴원 후 심리·영양 회복 상담 신청합니다.",
            reply: "임상영양사 1:1 전화 상담 및 식단 가이드 발송 완료되었습니다.", createdDaysAgo: 6,
          },
        ],
        usages: [
          { serviceName: "전문 간병인 지원", usageDaysAgo: 10, usageCount: 3, note: "인하대병원 입원 간병 3일 완료" },
          { serviceName: "가족 건강관리", usageDaysAgo: 4, usageCount: 1, note: "영양·회복 상담 1회 완료" },
        ],
        inquiry: {
          title: "AI 간병일지 리포트 이전 내역 재발송 요청",
          message: "지난달 모친 입원 당시 수신한 간병일지 링크가 만료되어 재발송 부탁드립니다.",
          status: "진행중",
          reply: "담당 팀에서 이전 리포트 내역 확인 중이며 당일 중 문자 재발송 예정입니다.",
          createdDaysAgo: 1,
        },
      },
      {
        loginId: "CP-2612-02", name: "배수아", phone: "010-5103-1003", email: "sa.bae@example.com",
        address: "인천시 연수구 송도과학로 32", partner: "한화생명 케어", status: "중지",
        createdDaysAgo: 1, enrolledDaysAgo: 150, startDaysOffset: -90, endDaysOffset: 640,
        careTargetType: "직계가족", careTargetRelation: "부", careTargetName: "배성호", careTargetPhone: "010-5103-3003",
        familyRelation: "배우자", familyName: "김도영", familyPhone: "010-5103-9003",
        memo: "샘플#3 · 2구좌(2/2 부친, 중지) · 간병 취소",
        apps: [
          {
            serviceName: "전문 간병인 지원", preferredDaysOffset: -18, status: "취소",
            message: "부친 시술 일정이 다음 분기로 연기되어 신청 취소 요청합니다.",
            reply: "수술 연기 사유 확인 후 취소 처리 완료되었습니다.", createdDaysAgo: 20,
          },
        ],
      },

      // 4. 임도윤 — 1구좌 (유효) · 삼성화재 라이프 · 당월(3일전) · 3슬롯 모두 신청중
      {
        loginId: "CP-2613-01", name: "임도윤", phone: "010-5104-1004", email: "dy.lim@example.com",
        address: "부산시 해운대구 센텀중앙로 97", partner: "삼성화재 라이프", status: "유효",
        createdDaysAgo: 3, enrolledDaysAgo: 40, startDaysOffset: -20, endDaysOffset: 710,
        careTargetType: "본인", careTargetRelation: "본인", careTargetName: "임도윤", careTargetPhone: "010-5104-1004",
        familyRelation: "배우자", familyName: "서하린", familyPhone: "010-5104-9004",
        memo: "샘플#4 · 1구좌(본인) · 3개 서비스 모두 신청중(신규 접수)",
        apps: [
          {
            serviceName: "전문 간병인 지원", preferredDaysOffset: 6, status: "신청중",
            message: "해운대백병원 담석 수술 예정으로 3일 간병인 배정 신청합니다.",
            createdDaysAgo: 1,
          },
          {
            serviceName: "평상시 건강관리", preferredDaysOffset: 3, status: "신청중",
            message: "수술 전 복용약 중단 여부 등 의료진 사전 상담 희망합니다.",
            createdDaysAgo: 2,
          },
          {
            serviceName: "가족 건강관리", preferredDaysOffset: 14, status: "신청중",
            message: "부모님(부산 거주) 동반 건강검진 우대 예약 문의합니다.",
            createdDaysAgo: 3,
          },
        ],
      },

      // 5. 신예린 — 1구좌 (유효) · 효원상조 · 당월(10일전) · 3슬롯 모두 진행중(원본상태 진행중/확인중/보류 혼합)
      {
        loginId: "CP-2614-01", name: "신예린", phone: "010-5105-1005", email: "yr.shin@example.com",
        address: "대전시 유성구 대학로 99", partner: "효원상조", status: "유효",
        createdDaysAgo: 10, enrolledDaysAgo: 75, startDaysOffset: -50, endDaysOffset: 680,
        careTargetType: "직계가족", careTargetRelation: "자녀", careTargetName: "신하준", careTargetPhone: "010-5105-2005",
        familyRelation: "배우자", familyName: "박준영", familyPhone: "010-5105-9005",
        memo: "샘플#5 · 1구좌(자녀) · 효원상조 · 진행중/확인중/보류 원본상태 혼합",
        apps: [
          {
            serviceName: "전문 간병인 지원", preferredDaysOffset: 4, status: "진행중",
            message: "충남대병원 소아 입원 돌봄 지원 가능 여부 확인 및 배정 요청합니다.",
            reply: "소아 전담 경험 간병인 일정 매칭 진행 중입니다.", createdDaysAgo: 2,
          },
          {
            serviceName: "평상시 건강관리", preferredDaysOffset: 2, status: "확인중",
            message: "소아 알레르기·호흡기 전문의 상담 및 예약 대행 문의드립니다.",
            reply: "전문 의료진 확인 후 회신 예정입니다.", createdDaysAgo: 4,
          },
          {
            serviceName: "가족 건강관리", preferredDaysOffset: 21, status: "보류",
            message: "자녀 퇴원 후 가족 심리상담 일정 잡으려 합니다.",
            reply: "입퇴원 일정 확정 시 재연락하기로 보류 처리되었습니다.", createdDaysAgo: 8,
          },
        ],
      },

      // 6. 권태우 — 1구좌 (유효) · 교보다솜케어 · 전월(35일전) · 3슬롯 모두 완료 + 이용내역 3건
      {
        loginId: "CP-2615-01", name: "권태우", phone: "010-5106-1006", email: "tw.kwon@example.com",
        address: "대구시 수성구 달구벌대로 2450", partner: "교보다솜케어", status: "유효",
        createdDaysAgo: 35, enrolledDaysAgo: 220, startDaysOffset: -180, endDaysOffset: 550,
        careTargetType: "본인", careTargetRelation: "본인", careTargetName: "권태우", careTargetPhone: "010-5106-1006",
        familyRelation: "자녀", familyName: "권수진", familyPhone: "010-5106-9006",
        memo: "샘플#6 · 1구좌(본인) · 전 서비스 완료 + 이용내역 3건",
        apps: [
          {
            serviceName: "전문 간병인 지원", preferredDaysOffset: -30, status: "완료",
            message: "경북대병원 입원 간병 3일 신청합니다.",
            reply: "3일 간병 배정 및 돌봄 종료 확인되었습니다.", createdDaysAgo: 32,
          },
          {
            serviceName: "평상시 건강관리", preferredDaysOffset: -22, status: "완료",
            message: "당뇨·고지혈증 복약 상담 및 영양 가이드 요청합니다.",
            reply: "전담 간호사 상담 및 관리 가이드 전달 완료되었습니다.", createdDaysAgo: 24,
          },
          {
            serviceName: "가족 건강관리", preferredDaysOffset: -14, status: "완료",
            message: "딸과 함께 종합건강검진 우대 예약 신청했습니다.",
            reply: "수성구 협약 검진센터 2인 예약 완료되었습니다.", createdDaysAgo: 18,
          },
        ],
        usages: [
          { serviceName: "전문 간병인 지원", usageDaysAgo: 28, usageCount: 3, note: "경북대병원 입원 간병 3일 완료" },
          { serviceName: "평상시 건강관리", usageDaysAgo: 21, usageCount: 2, note: "복약·만성질환 상담 2회 완료" },
          { serviceName: "가족 건강관리", usageDaysAgo: 14, usageCount: 1, note: "협약 검진센터 2인 예약 완료" },
        ],
      },

      // 7. 황서영 — 1구좌 (유효) · 한화생명 케어 · 3개월 내(70일전) · 순수 미신청(비어있음)
      {
        loginId: "CP-2616-01", name: "황서영", phone: "010-5107-1007", email: "sy.hwang@example.com",
        address: "광주시 서구 상무중앙로 7", partner: "한화생명 케어", status: "유효",
        createdDaysAgo: 70, enrolledDaysAgo: 110, startDaysOffset: -70, endDaysOffset: 660,
        careTargetType: "직계가족", careTargetRelation: "모", careTargetName: "오금자", careTargetPhone: "010-5107-2007",
        familyRelation: "배우자", familyName: "이민기", familyPhone: "010-5107-9007",
        memo: "샘플#7 · 1구좌(모친) · 순수 미신청(비어있음) 대기 회원",
      },

      // 8. 문현준 — 2구좌 (유효/종료) · 삼성화재 라이프 · 6개월 내(130일전) · 신청서 없이 이용내역만 존재(자동 완료 승격 검증!) + 종료구좌 취소
      {
        loginId: "CP-2617-01", name: "문현준", phone: "010-5108-1008", email: "hj.moon@example.com",
        address: "경기도 수원시 영통구 광교중앙로 140", partner: "삼성화재 라이프", status: "유효",
        createdDaysAgo: 130, enrolledDaysAgo: 260, startDaysOffset: -130, endDaysOffset: 600,
        careTargetType: "본인", careTargetRelation: "본인", careTargetName: "문현준", careTargetPhone: "010-5108-1008",
        familyRelation: "배우자", familyName: "강지연", familyPhone: "010-5108-2008",
        memo: "샘플#8 · 2구좌(1/2 본인, 유효) · 신청서 없이 이용내역만 존재(자동 완료 승격 케이스)",
        usages: [
          { serviceName: "평상시 건강관리", usageDaysAgo: 55, usageCount: 1, note: "전화 콜센터 접수 · 건강상담 1회 완료" },
        ],
      },
      {
        loginId: "CP-2617-02", name: "문현준", phone: "010-5108-1008", email: "hj.moon@example.com",
        address: "경기도 수원시 영통구 광교중앙로 140", partner: "삼성화재 라이프", status: "종료",
        createdDaysAgo: 130, enrolledDaysAgo: 450, startDaysOffset: -395, endDaysOffset: -30,
        careTargetType: "직계가족", careTargetRelation: "배우자", careTargetName: "강지연", careTargetPhone: "010-5108-2008",
        familyRelation: "자녀", familyName: "문도훈", familyPhone: "010-5108-9008",
        memo: "샘플#8 · 2구좌(2/2 배우자, 만기 종료) · 과거 간병 취소",
        apps: [
          {
            serviceName: "전문 간병인 지원", preferredDaysOffset: -95, status: "취소",
            message: "가족 직접 간병으로 전환하여 배정 요청 취소합니다.",
            reply: "취소 확인 완료되었습니다.", createdDaysAgo: 100,
          },
        ],
      },

      // 9. 조은비 — 1구좌 (중지) · 효원상조 · 6개월 내(160일전) · 중지 + 전체 취소
      {
        loginId: "CP-2618-01", name: "조은비", phone: "010-5109-1009", email: "eb.cho@example.com",
        address: "서울시 마포구 월드컵북로 396", partner: "효원상조", status: "중지",
        createdDaysAgo: 160, enrolledDaysAgo: 200, startDaysOffset: -160, endDaysOffset: 570,
        careTargetType: "직계가족", careTargetRelation: "부", careTargetName: "조영철", careTargetPhone: "010-5109-2009",
        familyRelation: "모", familyName: "한순옥", familyPhone: "010-5109-9009",
        memo: "샘플#9 · 1구좌(부친, 중지) · 효원상조 · 간병·평상시 전체 취소",
        apps: [
          {
            serviceName: "전문 간병인 지원", preferredDaysOffset: -60, status: "취소",
            message: "해외 출장 일정 변경으로 입원 및 간병 일정 취소합니다.",
            reply: "취소 처리 완료되었습니다.", createdDaysAgo: 65,
          },
          {
            serviceName: "평상시 건강관리", preferredDaysOffset: -45, status: "취소",
            message: "납입 일시중지 기간 중으로 상담 예약 취소합니다.",
            reply: "계약 재개 후 재신청 안내드렸습니다.", createdDaysAgo: 48,
          },
        ],
      },

      // 10. 노성민 — 1구좌 (종료) · 교보다솜케어 · 1년 내(280일전) · 만기 종료 + 과거 완료 이력
      {
        loginId: "CP-2619-01", name: "노성민", phone: "010-5110-1010", email: "sm.roh@example.com",
        address: "서울시 강서구 마곡중앙6로 63", partner: "교보다솜케어", status: "종료",
        createdDaysAgo: 280, enrolledDaysAgo: 420, startDaysOffset: -385, endDaysOffset: -20,
        careTargetType: "본인", careTargetRelation: "본인", careTargetName: "노성민", careTargetPhone: "010-5110-1010",
        familyRelation: "배우자", familyName: "유지혜", familyPhone: "010-5110-9010",
        memo: "샘플#10 · 1구좌(본인, 만기 종료) · 과거 간병·가족 완료 이력 보유",
        apps: [
          {
            serviceName: "전문 간병인 지원", preferredDaysOffset: -210, status: "완료",
            message: "이대서울병원 입원 간병 3일 신청합니다.",
            reply: "전문 간병인 3일 지원 완료되었습니다.", createdDaysAgo: 215,
          },
          {
            serviceName: "가족 건강관리", preferredDaysOffset: -150, status: "완료",
            message: "배우자 검진 우대 예약 요청드립니다.",
            reply: "협약 센터 예약 및 안내 완료되었습니다.", createdDaysAgo: 155,
          },
        ],
        usages: [
          { serviceName: "전문 간병인 지원", usageDaysAgo: 207, usageCount: 3, note: "이대서울병원 입원 간병 3일 완료" },
          { serviceName: "가족 건강관리", usageDaysAgo: 150, usageCount: 1, note: "검진 우대 예약 1회 완료" },
        ],
      },
    ];

    let insertedMembers = 0;
    let skippedMembers = 0;
    let insertedApps = 0;
    let insertedInquiries = 0;
    let insertedUsages = 0;

    for (const s of sampleAccounts) {
      const existing = await ctx.db
        .query("membershipMembers")
        .withIndex("by_loginId", (q) => q.eq("loginId", s.loginId))
        .first();
      if (existing) {
        skippedMembers++;
        continue;
      }

      const pDoc = partnerByName.get(s.partner);
      const enrolledAt = addDaysKst(-s.enrolledDaysAgo);
      const serviceStartDate = addDaysKst(s.startDaysOffset);
      const serviceEndDate = addDaysKst(s.endDaysOffset);
      const createdAt = now - s.createdDaysAgo * DAY;

      const memberId = await ctx.db.insert("membershipMembers", {
        serviceType: "careplus",
        partnerId: pDoc?._id,
        partnerName: s.partner,
        loginId: s.loginId,
        password: s.phone.replace(/\D/g, "").slice(-4) || "1234",
        name: s.name,
        phone: s.phone,
        email: s.email,
        address: s.address,
        productName: PRODUCT,
        enrolledAt,
        serviceScope: SCOPE,
        serviceStartDate,
        serviceEndDate,
        status: s.status,
        careTargetType: s.careTargetType,
        careTargetRelation: s.careTargetRelation,
        careTargetName: s.careTargetName,
        careTargetPhone: s.careTargetPhone,
        familyRelation: s.familyRelation,
        familyName: s.familyName,
        familyPhone: s.familyPhone,
        memo: s.memo,
        sessions: [],
        createdAt,
        updatedAt: createdAt,
      });
      insertedMembers++;

      await ctx.db.insert("membershipMemberHistory", {
        serviceType: "careplus",
        action: "등록",
        memberId,
        loginId: s.loginId,
        memberName: s.name,
        partnerId: pDoc?._id,
        partnerName: s.partner,
        actorRole: "admin",
        actorName: "본사 관리자",
        summary: `샘플 회원 등록 (${PRODUCT}, ${s.status})`,
        createdAt,
      });

      const snapshot = {
        loginId: s.loginId,
        name: s.name,
        phone: s.phone,
        email: s.email,
        partnerName: s.partner,
        productName: PRODUCT,
        enrolledAt,
        serviceScope: SCOPE,
        serviceStartDate,
        serviceEndDate,
        status: s.status,
        careTargetType: s.careTargetType,
        careTargetRelation: s.careTargetRelation,
        careTargetName: s.careTargetName,
        careTargetPhone: s.careTargetPhone,
        familyRelation: s.familyRelation,
        familyName: s.familyName,
        familyPhone: s.familyPhone,
      };

      for (const app of s.apps || []) {
        const appCreated = now - app.createdDaysAgo * DAY;
        await ctx.db.insert("membershipApplications", {
          serviceType: "careplus",
          kind: "service",
          memberId,
          partnerId: pDoc?._id,
          partnerName: s.partner,
          applicantName: s.name,
          phone: s.phone,
          email: s.email,
          serviceName: app.serviceName,
          preferredDate: addDaysKst(app.preferredDaysOffset),
          title: app.serviceName,
          message: app.message,
          status: app.status,
          memberSnapshot: snapshot,
          adminReply: app.reply,
          repliedAt: app.reply ? appCreated + 3600000 : undefined,
          createdAt: appCreated,
          updatedAt: appCreated,
        });
        insertedApps++;
      }

      for (const usage of s.usages || []) {
        const usageTs = now - usage.usageDaysAgo * DAY;
        await ctx.db.insert("membershipServiceUsages", {
          serviceType: "careplus",
          memberId,
          memberName: s.name,
          memberPhone: s.phone,
          partnerId: pDoc?._id,
          partnerName: s.partner,
          serviceName: usage.serviceName,
          usageDate: addDaysKst(-usage.usageDaysAgo),
          usageCount: usage.usageCount,
          note: usage.note,
          createdAt: usageTs,
          updatedAt: usageTs,
        });
        insertedUsages++;
      }

      if (s.inquiry) {
        const inqCreated = now - s.inquiry.createdDaysAgo * DAY;
        await ctx.db.insert("membershipApplications", {
          serviceType: "careplus",
          kind: "inquiry",
          memberId,
          partnerId: pDoc?._id,
          partnerName: s.partner,
          applicantName: s.name,
          phone: s.phone,
          email: s.email,
          title: s.inquiry.title,
          message: s.inquiry.message,
          status: s.inquiry.status,
          memberSnapshot: snapshot,
          adminReply: s.inquiry.reply,
          repliedAt: s.inquiry.reply ? inqCreated + 3600000 : undefined,
          createdAt: inqCreated,
          updatedAt: inqCreated,
        });
        insertedInquiries++;
      }
    }

    return {
      insertedMembers,
      skippedMembers,
      insertedApps,
      insertedInquiries,
      insertedUsages,
    };
  },
});

export const syncAllMemberRecords = internalMutation({
  args: {},
  handler: async (ctx) => {
    const members = await ctx.db.query("membershipMembers").collect();
    let totalApps = 0;
    let totalUsages = 0;
    const now = Date.now();
    for (const member of members) {
      const res = await syncMemberRelatedRecords(ctx, member, undefined, now);
      totalApps += res.syncedApps;
      totalUsages += res.syncedUsages;
    }
    return {
      membersChecked: members.length,
      syncedApps: totalApps,
      syncedUsages: totalUsages,
    };
  },
});
