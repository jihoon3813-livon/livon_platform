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
        ? "LivOn Care 멤버십 케어PLUS (제휴)"
        : "LivOn Care 멤버십 라이프케어 (제휴)";
    const defaultScope =
      args.serviceType === "careplus"
        ? "전문 간병인 지원 + 건강관리 3종 (평상시·가족·주요질병)"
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
            ? "LivOn Care 멤버십 케어PLUS 6 (SPECIAL)"
            : "LivOn Care 멤버십 라이프케어 160",
        enrolledAt: today,
        serviceScope:
          args.serviceType === "careplus"
            ? "전문 간병인 지원(최장 15일) + 건강관리 3종"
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

    const usages = await ctx.db
      .query("membershipServiceUsages")
      .withIndex("by_memberId", (q) => q.eq("memberId", member._id))
      .collect();
    usages.sort((a, b) => (b.usageDate || "").localeCompare(a.usageDate || "") || b.createdAt - a.createdAt);

    const allApps = await ctx.db
      .query("membershipApplications")
      .withIndex("by_memberId", (q) => q.eq("memberId", member._id))
      .collect();
    allApps.sort((a, b) => b.createdAt - a.createdAt);

    const applications = allApps.filter((a) => a.kind === "service");
    const inquiries = allApps.filter((a) => a.kind === "inquiry");

    const catalogDocs = await ctx.db
      .query("membershipServiceCatalog")
      .withIndex("by_serviceType", (q) => q.eq("serviceType", member.serviceType))
      .collect();
    const catalog =
      catalogDocs.length > 0
        ? catalogDocs.filter((c) => c.isActive).sort((a, b) => a.order - b.order)
        : (DEFAULT_CATALOG[member.serviceType] || []).map((c, idx) => ({ _id: `default_${idx}`, ...c }));

    return {
      authenticated: true,
      member: sanitizeMember(member),
      usages,
      applications,
      inquiries,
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
    applicantName: v.string(),
    phone: v.string(),
    partnerName: v.optional(v.string()),
    serviceName: v.string(),
    preferredDate: v.optional(v.string()),
    message: v.string(),
  },
  handler: async (ctx, args) => {
    const member = args.memberToken ? await findMemberByToken(ctx, args.memberToken) : null;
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
      status: "접수",
      memberSnapshot,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.scheduler.runAfter(0, internal.submissions.notifyDiscordWebhook, {
      category: `${args.serviceType === "lifecare" ? "라이프케어" : "케어플러스"} · 서비스 신청`,
      code: String(id).slice(-8).toUpperCase(),
      name: args.applicantName.trim() || member?.name || "-",
      phone: args.phone.trim() || member?.phone || "-",
      source: member?.partnerName || args.partnerName?.trim() || args.serviceType,
      option: args.serviceName.trim(),
      message: args.message.trim(),
    });
    return { id, ok: true };
  },
});

export const submitMemberInquiry = mutation({
  args: {
    memberToken: v.string(),
    title: v.string(),
    message: v.string(),
  },
  handler: async (ctx, args) => {
    const member = await findMemberByToken(ctx, args.memberToken);
    if (!member) {
      throw new Error("로그인이 필요합니다.");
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

    let members = await ctx.db
      .query("membershipMembers")
      .withIndex("by_serviceType", (q) => q.eq("serviceType", args.serviceType))
      .collect();

    if (actor.role === "partner") {
      members = members.filter(
        (m) => m.partnerId === actor.partner._id || m.partnerName === actor.partner.name
      );
    } else if (args.partnerId && args.partnerId !== "all") {
      members = members.filter((m) => String(m.partnerId || "") === args.partnerId);
    }

    if (args.status && args.status !== "all") {
      members = members.filter((m) => m.status === args.status);
    }

    const q = (args.search || "").trim().toLowerCase();
    if (q) {
      members = members.filter((m) =>
        `${m.name} ${m.loginId} ${m.phone} ${m.partnerName} ${m.productName}`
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
      members: members.map(sanitizeMember),
      partners,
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
          productName: row.productName.trim() || "제휴 멤버십 상품",
          enrolledAt: row.enrolledAt?.trim() || today,
          serviceScope: row.serviceScope?.trim() || "계약 상품 기준 제공",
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
          summary: `엑셀 일괄 등록 (${row.productName.trim() || "제휴 멤버십 상품"}, ${validStatus})`,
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
    let items = await ctx.db.query("membershipApplications").collect();
    items = items.filter((i) => i.serviceType === args.serviceType);

    if (actor.role === "partner") {
      // Partners only see their own members' service requests & 1:1 inquiries (not other partners' proposals)
      items = items.filter(
        (i) =>
          i.kind !== "partner" &&
          (i.partnerId === actor.partner._id || i.partnerName === actor.partner.name)
      );
    }

    const counts = {
      service: items.filter((i) => i.kind === "service").length,
      partner: items.filter((i) => i.kind === "partner").length,
      inquiry: items.filter((i) => i.kind === "inquiry").length,
    };
    const pendingCounts = {
      service: items.filter((i) => i.kind === "service" && i.status === "접수").length,
      partner: items.filter((i) => i.kind === "partner" && i.status === "접수").length,
      inquiry: items.filter((i) => i.kind === "inquiry" && i.status === "접수").length,
    };

    if (args.kind && args.kind !== "all") {
      items = items.filter((i) => i.kind === args.kind);
    }
    if (args.status && args.status !== "all") {
      items = items.filter((i) => i.status === args.status);
    }

    items.sort((a, b) => b.createdAt - a.createdAt);
    return { items, counts, pendingCounts };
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
      status: args.status || "접수",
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
      servicePending: apps.filter((a) => a.kind === "service" && a.status === "접수").length,
      partnerTotal: apps.filter((a) => a.kind === "partner").length,
      partnerPending: apps.filter((a) => a.kind === "partner" && a.status === "접수").length,
      inquiryTotal: apps.filter((a) => a.kind === "inquiry").length,
      inquiryPending: apps.filter((a) => a.kind === "inquiry" && a.status === "접수").length,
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
      { name: "김민준", phone: "010-2101-1001", partner: "교보다솜케어", product: "케어PLUS 6 (SPECIAL)", scope: "간병인 지원 최장 15일 + 건강관리 3종", status: "유효", daysOffset: -30 },
      { name: "이서연", phone: "010-2101-1002", partner: "교보다솜케어", product: "케어PLUS 9 (PREMIUM)", scope: "간병인 지원 최장 30일 + 건강관리 3종", status: "유효", daysOffset: -15 },
      { name: "박지훈", phone: "010-2101-1003", partner: "한화생명 케어", product: "케어PLUS 3 (LITE)", scope: "간병인 지원 최장 7일 + 건강관리 3종", status: "유효", daysOffset: -45 },
      { name: "최수빈", phone: "010-2101-1004", partner: "삼성화재 라이프", product: "케어PLUS 6 (SPECIAL)", scope: "간병인 지원 최장 15일 + 건강관리 3종", status: "유효", daysOffset: -20 },
      { name: "정우성", phone: "010-2101-1005", partner: "교보다솜케어", product: "케어PLUS 9 (PREMIUM)", scope: "간병인 지원 최장 30일 + 건강관리 3종", status: "중지", daysOffset: -90 },
      { name: "강하은", phone: "010-2101-1006", partner: "한화생명 케어", product: "케어PLUS 6 (SPECIAL)", scope: "간병인 지원 최장 15일 + 건강관리 3종", status: "유효", daysOffset: -10 },
      { name: "조현우", phone: "010-2101-1007", partner: "삼성화재 라이프", product: "케어PLUS 3 (LITE)", scope: "간병인 지원 최장 7일 + 건강관리 3종", status: "유효", daysOffset: -5 },
      { name: "윤지민", phone: "010-2101-1008", partner: "교보다솜케어", product: "케어PLUS 6 (SPECIAL)", scope: "간병인 지원 최장 15일 + 건강관리 3종", status: "종료", daysOffset: -400 },
      { name: "장동건", phone: "010-2101-1009", partner: "한화생명 케어", product: "케어PLUS 9 (PREMIUM)", scope: "간병인 지원 최장 30일 + 건강관리 3종", status: "유효", daysOffset: -12 },
      { name: "한소희", phone: "010-2101-1010", partner: "삼성화재 라이프", product: "케어PLUS 6 (SPECIAL)", scope: "간병인 지원 최장 15일 + 건강관리 3종", status: "중지", daysOffset: -60 },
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
      const pendingService = apps.filter((a) => a.kind === "service" && a.status === "접수").length;
      const pendingPartner = apps.filter((a) => a.kind === "partner" && a.status === "접수").length;
      const pendingInquiry = apps.filter((a) => a.kind === "inquiry" && a.status === "접수").length;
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
