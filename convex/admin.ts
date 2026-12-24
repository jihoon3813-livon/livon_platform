import { action, internalMutation, internalQuery, mutation, MutationCtx, query, QueryCtx } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import {
  classifyChannel,
  DEFAULT_FOOTER_SETTINGS,
  DEFAULT_HERO_SETTINGS,
  DEFAULT_SECTION_VISIBILITY,
  DEFAULT_SMARTCARE_SETTINGS,
  DEFAULT_TOP_BANNER,
  getKstDateParts,
  parseUserAgent,
} from "./defaults";

const DEFAULT_ADMIN_PASSWORD = "admin1234";

async function getAuthData(ctx: QueryCtx | MutationCtx) {
  const doc = await ctx.db
    .query("siteSettings")
    .withIndex("by_key", (q) => q.eq("key", "adminAuth"))
    .first();
  return {
    doc,
    password: (doc?.data?.password as string) || DEFAULT_ADMIN_PASSWORD,
    tokens: (doc?.data?.tokens as Array<{ token: string; expiresAt: number }>) || [],
  };
}

async function assertAdminToken(ctx: QueryCtx | MutationCtx, token: string) {
  if (!token) {
    throw new Error("관리자 인증이 필요합니다. 다시 로그인해 주세요.");
  }
  const { tokens } = await getAuthData(ctx);
  const now = Date.now();
  const valid = tokens.some((t) => t.token === token && t.expiresAt > now);
  if (!valid) {
    throw new Error("세션이 만료되었거나 유효하지 않습니다. 다시 로그인해 주세요.");
  }
}

function makeToken() {
  const p1 = Math.random().toString(36).slice(2);
  const p2 = Math.random().toString(36).slice(2);
  const p3 = Date.now().toString(36);
  return `adm_${p3}_${p1}${p2}`;
}

async function upsertSetting(ctx: MutationCtx, key: string, data: any) {
  const existing = await ctx.db
    .query("siteSettings")
    .withIndex("by_key", (q) => q.eq("key", key))
    .first();
  if (existing) {
    await ctx.db.patch(existing._id, { data, updatedAt: Date.now() });
    return existing._id;
  }
  return await ctx.db.insert("siteSettings", {
    key,
    data,
    updatedAt: Date.now(),
  });
}

// ── 1. Admin Authentication ──

export const loginAdmin = mutation({
  args: {
    password: v.string(),
  },
  handler: async (ctx, args) => {
    const { password, tokens } = await getAuthData(ctx);
    if (args.password !== password) {
      throw new Error("비밀번호가 올바르지 않습니다.");
    }
    const now = Date.now();
    const token = makeToken();
    const expiresAt = now + 7 * 24 * 60 * 60 * 1000; // 7 days
    const cleaned = tokens.filter((t) => t.expiresAt > now).slice(-19);
    cleaned.push({ token, expiresAt });

    await upsertSetting(ctx, "adminAuth", {
      password,
      tokens: cleaned,
    });

    return {
      ok: true,
      token,
      expiresAt,
      isDefaultPassword: password === DEFAULT_ADMIN_PASSWORD,
    };
  },
});

export const verifyAdminSession = query({
  args: {
    token: v.string(),
  },
  handler: async (ctx, args) => {
    if (!args.token) return { valid: false };
    const { tokens, password } = await getAuthData(ctx);
    const now = Date.now();
    const valid = tokens.some((t) => t.token === args.token && t.expiresAt > now);
    return {
      valid,
      isDefaultPassword: valid ? password === DEFAULT_ADMIN_PASSWORD : false,
    };
  },
});

export const changeAdminPassword = mutation({
  args: {
    token: v.string(),
    currentPassword: v.string(),
    newPassword: v.string(),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const { password, tokens } = await getAuthData(ctx);
    if (args.currentPassword !== password) {
      throw new Error("현재 비밀번호가 일치하지 않습니다.");
    }
    const trimmed = args.newPassword.trim();
    if (trimmed.length < 4) {
      throw new Error("새 비밀번호는 4자 이상으로 설정해 주세요.");
    }
    await upsertSetting(ctx, "adminAuth", {
      password: trimmed,
      tokens,
    });
    return { ok: true };
  },
});

// ── 2. File Storage (Hero BG / Popup Image Upload) ──

export const generateUploadUrl = mutation({
  args: {
    token: v.string(),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    return await ctx.storage.generateUploadUrl();
  },
});

export const getStorageUrl = query({
  args: {
    token: v.string(),
    storageId: v.id("_storage"),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    return await ctx.storage.getUrl(args.storageId);
  },
});

// ── 3. Site Settings (Hero, Top Banner, Footer) ──

export const getAdminSiteSettings = query({
  args: {
    token: v.string(),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const [heroDoc, bannerDoc, footerDoc] = await Promise.all([
      ctx.db
        .query("siteSettings")
        .withIndex("by_key", (q) => q.eq("key", "hero"))
        .first(),
      ctx.db
        .query("siteSettings")
        .withIndex("by_key", (q) => q.eq("key", "topBanner"))
        .first(),
      ctx.db
        .query("siteSettings")
        .withIndex("by_key", (q) => q.eq("key", "footer"))
        .first(),
    ]);

    const hero = {
      ...DEFAULT_HERO_SETTINGS,
      ...(heroDoc?.data || {}),
    };
    let resolvedStorageUrl = "";
    if (hero.bgStorageId) {
      resolvedStorageUrl =
        (await ctx.storage.getUrl(hero.bgStorageId as Id<"_storage">)) || "";
    }

    return {
      hero: {
        ...hero,
        resolvedStorageUrl,
      },
      topBanner: {
        ...DEFAULT_TOP_BANNER,
        ...(bannerDoc?.data || {}),
      },
      footer: {
        ...DEFAULT_FOOTER_SETTINGS,
        ...(footerDoc?.data || {}),
      },
    };
  },
});

export const saveHeroSettings = mutation({
  args: {
    token: v.string(),
    hero: v.any(),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const merged = {
      ...DEFAULT_HERO_SETTINGS,
      ...args.hero,
    };
    await upsertSetting(ctx, "hero", merged);
    return { ok: true };
  },
});

export const saveTopBanner = mutation({
  args: {
    token: v.string(),
    topBanner: v.any(),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const merged = {
      ...DEFAULT_TOP_BANNER,
      ...args.topBanner,
    };
    await upsertSetting(ctx, "topBanner", merged);
    return { ok: true };
  },
});

export const saveFooterSettings = mutation({
  args: {
    token: v.string(),
    footer: v.any(),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const merged = {
      ...DEFAULT_FOOTER_SETTINGS,
      ...args.footer,
    };
    await upsertSetting(ctx, "footer", merged);
    return { ok: true };
  },
});

export const saveSmartCareSettings = mutation({
  args: {
    token: v.string(),
    smartcare: v.any(),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const merged = {
      ...DEFAULT_SMARTCARE_SETTINGS,
      ...args.smartcare,
    };
    await upsertSetting(ctx, "smartcare", merged);
    return { ok: true };
  },
});

export const assertAdminTokenInternal = internalQuery({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    return { ok: true };
  },
});

export const saveSmartCare60Products = mutation({
  args: {
    token: v.string(),
    config: v.any(),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const columns = args.config?.columns === 4 ? 4 : 3;
    const rawProducts = Array.isArray(args.config?.products) ? args.config.products : [];
    const products = rawProducts.map((p: any, idx: number) => ({
      id: String(p?.id || `prod_${Date.now()}_${idx}`),
      model: String(p?.model || "").trim(),
      name: String(p?.name || "").trim(),
      summary: String(p?.summary || "").trim(),
      thumbnails: Array.isArray(p?.thumbnails)
        ? p.thumbnails.map((u: any) => String(u || "").trim()).filter(Boolean)
        : [],
      selectedThumbnail: String(p?.selectedThumbnail || "").trim(),
      fallbackArt: p?.fallbackArt ? String(p.fallbackArt) : "",
      specs: Array.isArray(p?.specs)
        ? p.specs
            .map((s: any) => ({
              label: String(s?.label || "").trim(),
              value: String(s?.value || "").trim(),
            }))
            .filter((s: { label: string; value: string }) => s.label && s.value)
        : [],
      visible: p?.visible !== false,
      order: typeof p?.order === "number" ? p.order : idx,
    }));
    await upsertSetting(ctx, "smartcare60_products", { columns, products });
    return { ok: true, count: products.length, columns };
  },
});

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
}

function stripTags(str: string): string {
  return decodeHtmlEntities(str.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

export const lookupProductByModel = action({
  args: {
    token: v.string(),
    model: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.runQuery(internal.admin.assertAdminTokenInternal, { token: args.token });
    const model = args.model.trim();
    if (!model) {
      throw new Error("제품 모델명을 입력해 주세요.");
    }

    const mobileHeaders = {
      "User-Agent":
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "ko-KR,ko;q=0.9,en;q=0.8",
    };

    const desktopHeaders = {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "ko-KR,ko;q=0.9,en;q=0.8",
    };

    const normalizedModel = model.toLowerCase().replace(/\s+/g, "");

    // 1. Primary: Naver Mobile Search (reliable from cloud servers, returns shopping card + images + dt/dd specs)
    try {
      const naverRes = await fetch(
        `https://m.search.naver.com/search.naver?query=${encodeURIComponent(model)}`,
        { headers: mobileHeaders }
      );
      if (naverRes.ok) {
        const html = await naverRes.text();

        // Extract shopping-phinf images & alt titles
        const imgMatches = Array.from(
          html.matchAll(/<img[^>]+>/gi)
        );
        const candidates: Array<{ url: string; alt: string }> = [];
        for (const tagMatch of imgMatches) {
          const tag = tagMatch[0];
          const srcM = tag.match(/src="(https:\/\/shopping-phinf\.pstatic\.net\/[^"]+)"/i)
            || tag.match(/data-lazysrc="(https:\/\/shopping-phinf\.pstatic\.net\/[^"]+)"/i);
          if (!srcM) continue;
          const url = srcM[1].split("?")[0];
          const altM = tag.match(/alt="([^"]*)"/i);
          const alt = decodeHtmlEntities(altM?.[1] || "").trim();
          candidates.push({ url, alt });
        }

        const rawPhinfUrls = Array.from(
          html.matchAll(/https:\/\/shopping-phinf\.pstatic\.net\/[^"'\s<>)]+/gi)
        ).map((m) => m[0].split("?")[0]);

        const matchingCandidate = candidates.find((c) =>
          c.alt.toLowerCase().replace(/\s+/g, "").includes(normalizedModel)
        );
        const firstAlt = matchingCandidate?.alt || candidates.find((c) => c.alt)?.alt || "";

        const thumbnails = Array.from(
          new Set([...candidates.map((c) => c.url), ...rawPhinfUrls])
        ).slice(0, 16);

        const skipLabels = new Set(["판매처", "리뷰", "선호도", "배송", "최저가"]);
        const specs: Array<{ label: string; value: string }> = [];
        const seenLabels = new Set<string>();
        for (const m of html.matchAll(/<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/gi)) {
          const label = stripTags(m[1]);
          const value = stripTags(m[2]);
          if (!label || !value || skipLabels.has(label)) continue;
          if (label.length > 30 || value.length > 140) continue;
          if (seenLabels.has(label)) continue;
          seenLabels.add(label);
          specs.push({ label, value });
          if (specs.length >= 20) break;
        }

        if (thumbnails.length > 0 || specs.length > 0 || firstAlt) {
          return {
            model,
            name: firstAlt || model,
            thumbnails,
            selectedThumbnail: matchingCandidate?.url || thumbnails[0] || "",
            specs,
            sourceUrl: `https://m.search.naver.com/search.naver?query=${encodeURIComponent(model)}`,
          };
        }
      }
    } catch {
      // Fall through to Danawa fallback
    }

    // 2. Fallback: Danawa search
    const searchRes = await fetch(
      `https://search.danawa.com/dsearch.php?k1=${encodeURIComponent(model)}`,
      { headers: desktopHeaders }
    );
    if (!searchRes.ok) {
      throw new Error(`제품 정보를 불러오지 못했습니다. (HTTP ${searchRes.status})`);
    }
    const searchHtml = await searchRes.text();
    const pcodes = Array.from(
      new Set(Array.from(searchHtml.matchAll(/pcode=(\d+)/g)).map((m) => m[1]))
    );
    if (!pcodes.length) {
      throw new Error(`"${model}"에 해당하는 제품을 찾지 못했습니다. 모델명을 확인해 주세요.`);
    }

    let best: {
      pcode: string;
      name: string;
      thumbnails: string[];
      specs: Array<{ label: string; value: string }>;
    } | null = null;

    for (const pcode of pcodes.slice(0, 3)) {
      const prodRes = await fetch(`https://prod.danawa.com/info/?pcode=${pcode}`, { headers: desktopHeaders });
      if (!prodRes.ok) continue;
      const html = await prodRes.text();

      const ogTitleMatch = html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i);
      const titleTagMatch = html.match(/<title>([^<]+)<\/title>/i);
      const name = decodeHtmlEntities(
        (ogTitleMatch?.[1] || titleTagMatch?.[1] || model)
          .replace(/^\[다나와\]\s*/, "")
          .replace(/\s*:\s*다나와 가격비교\s*$/, "")
          .trim()
      );

      const danuriMatches = Array.from(
        html.matchAll(/https?:\/\/img\.danuri\.io\/catalog-image\/[^"'\s<>)]+/gi)
      ).map((m) => m[0].split("?")[0]);
      const danawaMatches = Array.from(
        html.matchAll(/(?:https?:)?\/\/img\.danawa\.com\/prod_img\/[^"'\s<>)]+\.(?:jpg|jpeg|png|webp)/gi)
      ).map((m) => (m[0].startsWith("//") ? `https:${m[0]}` : m[0]));

      const ogImageMatch = html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i);
      const ogImg = ogImageMatch?.[1]?.split("?")[0];

      const thumbnails = Array.from(
        new Set([...(ogImg ? [ogImg] : []), ...danuriMatches, ...danawaMatches])
      ).slice(0, 16);

      const specs: Array<{ label: string; value: string }> = [];
      const seenLabels = new Set<string>();
      for (const m of html.matchAll(/<th[^>]*>([\s\S]*?)<\/th>\s*<td[^>]*>([\s\S]*?)<\/td>/gi)) {
        const label = stripTags(m[1]);
        const value = stripTags(m[2]).replace(/\s*\(제조사 웹사이트 바로가기\)\s*/g, "").trim();
        if (!label || !value) continue;
        if (label.length > 35 || value.length > 160) continue;
        if (seenLabels.has(label)) continue;
        seenLabels.add(label);
        specs.push({ label, value });
        if (specs.length >= 20) break;
      }

      const candidate = { pcode, name, thumbnails, specs };
      if (!best) best = candidate;
      if (name.toLowerCase().replace(/\s+/g, "").includes(normalizedModel)) {
        best = candidate;
        break;
      }
    }

    if (!best) {
      throw new Error(`"${model}" 상세 정보를 불러오지 못했습니다.`);
    }

    return {
      model,
      name: best.name,
      thumbnails: best.thumbnails,
      selectedThumbnail: best.thumbnails[0] || "",
      specs: best.specs,
      sourceUrl: `https://prod.danawa.com/info/?pcode=${best.pcode}`,
    };
  },
});

// ── 4. Popups Management ──

export const listPopups = query({
  args: {
    token: v.string(),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const popups = await ctx.db.query("popups").withIndex("by_order").collect();
    return await Promise.all(
      popups.map(async (p) => {
        let resolvedImageUrl = p.imageUrl || "";
        if (p.imageStorageId) {
          const url = await ctx.storage.getUrl(p.imageStorageId);
          if (url) resolvedImageUrl = url;
        }
        return {
          ...p,
          resolvedImageUrl,
        };
      })
    );
  },
});

export const savePopup = mutation({
  args: {
    token: v.string(),
    id: v.optional(v.id("popups")),
    order: v.number(),
    title: v.string(),
    subtitle: v.optional(v.string()),
    bodyHtml: v.optional(v.string()),
    imageUrl: v.optional(v.string()),
    imageStorageId: v.optional(v.union(v.id("_storage"), v.null())),
    linkUrl: v.optional(v.string()),
    linkLabel: v.optional(v.string()),
    position: v.string(),
    width: v.number(),
    isActive: v.boolean(),
    targetLanding: v.string(),
    startDate: v.optional(v.string()),
    endDate: v.optional(v.string()),
    dismissHours: v.optional(v.number()),
    theme: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const now = Date.now();
    const payload = {
      order: args.order,
      title: args.title.trim(),
      subtitle: args.subtitle?.trim() || undefined,
      bodyHtml: args.bodyHtml || undefined,
      imageUrl: args.imageUrl?.trim() || undefined,
      imageStorageId: args.imageStorageId || undefined,
      linkUrl: args.linkUrl?.trim() || undefined,
      linkLabel: args.linkLabel?.trim() || undefined,
      position: args.position || "bottom-left",
      width: Math.min(640, Math.max(260, args.width || 380)),
      isActive: args.isActive,
      targetLanding: args.targetLanding || "all",
      startDate: args.startDate || undefined,
      endDate: args.endDate || undefined,
      dismissHours: args.dismissHours || 24,
      theme: args.theme || "light",
      updatedAt: now,
    };

    if (args.id) {
      await ctx.db.patch(args.id, payload);
      return { id: args.id };
    }
    const newId = await ctx.db.insert("popups", {
      ...payload,
      createdAt: now,
    });
    return { id: newId };
  },
});

export const togglePopup = mutation({
  args: {
    token: v.string(),
    id: v.id("popups"),
    isActive: v.boolean(),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    await ctx.db.patch(args.id, {
      isActive: args.isActive,
      updatedAt: Date.now(),
    });
    return { ok: true };
  },
});

export const deletePopup = mutation({
  args: {
    token: v.string(),
    id: v.id("popups"),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    await ctx.db.delete(args.id);
    return { ok: true };
  },
});

// ── 5. Landing Page Duplication & Management ──

function sanitizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function generateShortAdCode(): string {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < 5; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function extractChFromPath(path?: string): string {
  if (!path) return "";
  try {
    const qIdx = path.indexOf("?");
    if (qIdx === -1) return "";
    const qs = path.slice(qIdx + 1).split("#")[0];
    const params = new URLSearchParams(qs);
    return (params.get("ch") || "").trim().toLowerCase();
  } catch {
    return "";
  }
}

const DEFAULT_BASE_LANDINGS = [
  {
    slug: "main",
    name: "공식 메인 홈페이지",
    category: "리본케어",
    baseUrl: "/",
    description: "간병 신청·AI 간병일지·멤버십을 통합 안내하는 LivOn Care 기본 메인 랜딩페이지입니다.",
  },
  {
    slug: "care-chat",
    name: "리본케어 AI 간병 상담",
    category: "리본케어",
    baseUrl: "/care-chat/",
    description: "보호자가 자유롭게 질문하고 원할 때만 전화 상담을 남기는 AI 간병 상담 랜딩페이지입니다.",
  },
  {
    slug: "care-152",
    name: "전국 간병비 정찰제 (152,000원)",
    category: "리본케어",
    baseUrl: "/care-152/",
    description: "전국 병원(입원) 간병 동일가 하루 152,000원 한시 특가 프로모션 랜딩페이지입니다.",
  },
  {
    slug: "smartcare60",
    name: "리본 AI홈케어 60",
    category: "AI홈케어 60",
    baseUrl: "/smartcare60",
    description: "60개월 렌탈·헬스케어 제품 결합 부모님 안심 돌봄 전용 랜딩페이지입니다.",
  },
  {
    slug: "smartcare",
    name: "리본 AI홈케어",
    category: "리본 AI홈케어",
    baseUrl: "/smartcare",
    description: "부모님 댁 생활 알림·말벗 통화·119 연결 시니어 안심 돌봄 랜딩페이지입니다.",
  },
  {
    slug: "lifecare",
    name: "라이프케어 160/320",
    category: "라이프케어",
    baseUrl: "/lifecare",
    description: "간병·병원 동행·가사 지원·스마트 홈케어 통합 멤버십 상품 랜딩페이지입니다.",
  },
  {
    slug: "care-plus",
    name: "케어PLUS 3/6/9",
    category: "케어플러스",
    baseUrl: "/care-plus",
    description: "최장 3·6·9일 전문 간병인 지원 및 건강관리 3종 혜택 제휴 전용 랜딩페이지입니다.",
  },
  {
    slug: "hyodo",
    name: "효도한팩",
    category: "효도한팩",
    baseUrl: "/hyodo",
    description: "부모님 맞춤 건강·효도 패키지 전용 랜딩페이지입니다.",
  },
];

function normalizeBaseUrl(raw?: string, slug?: string): string {
  const s = (raw || "").trim();
  if (!s) {
    if (!slug || slug === "main") return "/";
    return `/${slug.replace(/^\/+/, "")}`;
  }
  if (s.startsWith("http://") || s.startsWith("https://")) return s;
  return "/" + s.replace(/^\/+/, "");
}

function appendChQuery(url: string, code: string): string {
  if (!code) return url;
  const [base, hash] = url.split("#");
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}ch=${encodeURIComponent(code)}${hash ? `#${hash}` : ""}`;
}

export const ensureDefaultBaseLandings = mutation({
  args: {
    token: v.string(),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const existing = await ctx.db.query("landingPages").collect();
    const existingBaseSlugs = new Set(
      existing
        .filter((p) => p.pageKind === "base")
        .map((p) => p.slug.toLowerCase())
    );
    const existingSlugs = new Set(existing.map((p) => p.slug.toLowerCase()));
    const now = Date.now();
    let inserted = 0;

    for (const seed of DEFAULT_BASE_LANDINGS) {
      if (existingBaseSlugs.has(seed.slug) || existingSlugs.has(seed.slug)) continue;
      await ctx.db.insert("landingPages", {
        slug: seed.slug,
        name: seed.name,
        category: seed.category,
        baseUrl: seed.baseUrl,
        description: seed.description,
        pageKind: "base",
        isActive: true,
        sourceSlug: seed.slug,
        createdAt: now - (DEFAULT_BASE_LANDINGS.length - inserted) * 1000,
        updatedAt: now,
      });
      inserted++;
    }
    return { ok: true, inserted };
  },
});

export const saveBaseLandingPage = mutation({
  args: {
    token: v.string(),
    id: v.optional(v.id("landingPages")),
    name: v.string(),
    category: v.string(),
    baseUrl: v.string(),
    description: v.optional(v.string()),
    memo: v.optional(v.string()),
    isActive: v.boolean(),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const name = args.name.trim();
    if (!name) throw new Error("랜딩·상품명을 입력해 주세요.");
    const rawUrl = args.baseUrl.trim();
    if (!rawUrl) throw new Error("랜딩페이지 URL을 입력해 주세요.");

    let derivedSlug = "main";
    try {
      const pathPart = rawUrl.startsWith("http") ? new URL(rawUrl).pathname : rawUrl.split("?")[0];
      const cleaned = pathPart.replace(/^\/+|\/+$/g, "");
      derivedSlug = cleaned ? sanitizeSlug(cleaned.replace(/\//g, "-")) : "main";
    } catch {
      derivedSlug = sanitizeSlug(rawUrl) || `base-${Date.now().toString(36)}`;
    }
    if (!derivedSlug) derivedSlug = "main";

    const normalizedUrl = normalizeBaseUrl(rawUrl, derivedSlug);
    const now = Date.now();

    if (args.id) {
      const existing = await ctx.db.get(args.id);
      if (!existing) throw new Error("수정할 랜딩페이지를 찾을 수 없습니다.");
      const slugToUse = existing.pageKind === "base" ? existing.slug : derivedSlug;
      await ctx.db.patch(args.id, {
        slug: slugToUse,
        name,
        category: args.category.trim() || "기타",
        baseUrl: normalizedUrl,
        description: args.description?.trim() || undefined,
        memo: args.memo?.trim() || undefined,
        isActive: args.isActive,
        pageKind: "base",
        updatedAt: now,
      });
      return { ok: true, id: args.id, slug: slugToUse };
    }

    let finalSlug = derivedSlug;
    const dup = await ctx.db
      .query("landingPages")
      .withIndex("by_slug", (q) => q.eq("slug", finalSlug))
      .first();
    if (dup) {
      finalSlug = `${derivedSlug}-${generateShortAdCode().slice(0, 3)}`;
    }

    const id = await ctx.db.insert("landingPages", {
      slug: finalSlug,
      name,
      category: args.category.trim() || "기타",
      baseUrl: normalizedUrl,
      description: args.description?.trim() || undefined,
      memo: args.memo?.trim() || undefined,
      isActive: args.isActive,
      pageKind: "base",
      sourceSlug: finalSlug,
      createdAt: now,
      updatedAt: now,
    });
    return { ok: true, id, slug: finalSlug };
  },
});

export const saveAdChannelLink = mutation({
  args: {
    token: v.string(),
    id: v.optional(v.id("landingPages")),
    baseLandingId: v.id("landingPages"),
    adChannel: v.string(),
    adCampaign: v.string(),
    adType: v.optional(v.string()),
    partnerId: v.optional(v.union(v.id("partners"), v.null())),
    adCode: v.optional(v.string()),
    memo: v.optional(v.string()),
    isActive: v.boolean(),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const base = await ctx.db.get(args.baseLandingId);
    if (!base) throw new Error("복제할 원본 기본 랜딩페이지를 찾을 수 없습니다.");

    const adChannel = args.adChannel.trim();
    const adCampaign = args.adCampaign.trim();
    if (!adChannel) throw new Error("광고채널을 선택하거나 입력해 주세요.");
    if (!adCampaign) throw new Error("광고 캠페인 / 링크 구분명을 입력해 주세요.");

    let code = sanitizeSlug(args.adCode || "");
    if (!code) {
      code = generateShortAdCode();
    }
    // Check uniqueness
    let dup = await ctx.db
      .query("landingPages")
      .withIndex("by_adCode", (q) => q.eq("adCode", code))
      .first();
    if (dup && (!args.id || dup._id !== args.id)) {
      if (args.adCode?.trim()) {
        throw new Error(`이미 사용 중인 추적 식별 코드(${code})입니다. 다른 코드를 입력해 주세요.`);
      }
      for (let i = 0; i < 6; i++) {
        code = generateShortAdCode();
        dup = await ctx.db
          .query("landingPages")
          .withIndex("by_adCode", (q) => q.eq("adCode", code))
          .first();
        if (!dup) break;
      }
    }

    let partnerName = "직영";
    let partnerId: Id<"partners"> | undefined = undefined;
    if (args.partnerId) {
      const p = await ctx.db.get(args.partnerId);
      if (p) {
        partnerId = p._id;
        partnerName = p.name;
      }
    }

    const baseUrl = normalizeBaseUrl(base.baseUrl, base.slug);
    const now = Date.now();
    const payload = {
      name: `${adChannel} · ${adCampaign}`,
      slug: `ad-${code}`,
      pageKind: "ad_link",
      category: base.category || "기타",
      baseUrl,
      baseLandingId: base._id,
      baseLandingSlug: base.slug,
      sourceSlug: base.slug,
      adCode: code,
      adChannel,
      adCampaign,
      adType: args.adType?.trim() || undefined,
      partnerId,
      partnerName,
      memo: args.memo?.trim() || undefined,
      isActive: args.isActive,
      updatedAt: now,
    };

    if (args.id) {
      await ctx.db.patch(args.id, payload);
      return { ok: true, id: args.id, adCode: code, trackingUrl: appendChQuery(baseUrl, code) };
    }

    const id = await ctx.db.insert("landingPages", {
      ...payload,
      createdAt: now,
    });
    return { ok: true, id, adCode: code, trackingUrl: appendChQuery(baseUrl, code) };
  },
});

export const listLandingPages = query({
  args: {
    token: v.string(),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const [pages, logs, careReqs, memInqs, cgApps, partInqs, partners] = await Promise.all([
      ctx.db.query("landingPages").order("desc").collect(),
      ctx.db.query("visitorLogs").order("desc").take(10000),
      ctx.db.query("careRequests").collect(),
      ctx.db.query("membershipInquiries").collect(),
      ctx.db.query("caregiverApplications").collect(),
      ctx.db.query("partnerInquiries").collect(),
      ctx.db.query("partners").order("desc").collect(),
    ]);

    const allConsults = [...careReqs, ...memInqs, ...cgApps, ...partInqs];

    // Legacy slug-based stats
    const pvBySlug: Record<string, number> = {};
    const uvSetBySlug: Record<string, Set<string>> = {};
    // Ad-code (?ch=) based stats
    const pvByAdCode: Record<string, number> = {};
    const uvSetByAdCode: Record<string, Set<string>> = {};

    for (const l of logs) {
      const s = l.landingSlug || "main";
      pvBySlug[s] = (pvBySlug[s] || 0) + 1;
      if (!uvSetBySlug[s]) uvSetBySlug[s] = new Set();
      uvSetBySlug[s].add(l.visitorId || l.sessionId);

      const code = (l.adLinkCode || extractChFromPath(l.path) || "").trim().toLowerCase();
      if (code) {
        pvByAdCode[code] = (pvByAdCode[code] || 0) + 1;
        if (!uvSetByAdCode[code]) uvSetByAdCode[code] = new Set();
        uvSetByAdCode[code].add(l.visitorId || l.sessionId);
      }
    }

    const convBySlug: Record<string, number> = {};
    const matchedBySlug: Record<string, number> = {};
    const completedBySlug: Record<string, number> = {};

    const convByAdCode: Record<string, number> = {};
    const matchedByAdCode: Record<string, number> = {};
    const completedByAdCode: Record<string, number> = {};

    for (const doc of allConsults) {
      const s = doc.landingSlug || "main";
      convBySlug[s] = (convBySlug[s] || 0) + 1;
      if (doc.status === "matched" || doc.status === "consulting") {
        matchedBySlug[s] = (matchedBySlug[s] || 0) + 1;
      }
      if (doc.status === "completed") {
        completedBySlug[s] = (completedBySlug[s] || 0) + 1;
      }

      const code = (doc.adLinkCode || "").trim().toLowerCase();
      if (code) {
        convByAdCode[code] = (convByAdCode[code] || 0) + 1;
        if (doc.status === "matched" || doc.status === "consulting") {
          matchedByAdCode[code] = (matchedByAdCode[code] || 0) + 1;
        }
        if (doc.status === "completed") {
          completedByAdCode[code] = (completedByAdCode[code] || 0) + 1;
        }
      }
    }

    const baseDocs = pages.filter((p) => p.pageKind === "base").sort((a, b) => a.createdAt - b.createdAt);
    const adLinkDocs = pages.filter((p) => p.pageKind === "ad_link").sort((a, b) => b.createdAt - a.createdAt);
    const customCloneDocs = pages.filter((p) => p.pageKind !== "base" && p.pageKind !== "ad_link");

    const baseById = new Map<string, any>();
    const baseBySlug = new Map<string, any>();
    for (const b of baseDocs) {
      baseById.set(String(b._id), b);
      baseBySlug.set(b.slug, b);
    }

    const cloneCountByBaseId: Record<string, number> = {};
    for (const ad of adLinkDocs) {
      const bid = ad.baseLandingId ? String(ad.baseLandingId) : "";
      if (bid) cloneCountByBaseId[bid] = (cloneCountByBaseId[bid] || 0) + 1;
    }

    const basePages = baseDocs.map((b) => {
      const url = normalizeBaseUrl(b.baseUrl, b.slug);
      return {
        ...b,
        baseUrl: url,
        category: b.category || "기타",
        cloneCount: cloneCountByBaseId[String(b._id)] || 0,
        stats: {
          pv: pvBySlug[b.slug] || 0,
          uv: uvSetBySlug[b.slug]?.size || 0,
          consults: convBySlug[b.slug] || 0,
          matched: matchedBySlug[b.slug] || 0,
          completed: completedBySlug[b.slug] || 0,
          conversions: convBySlug[b.slug] || 0,
        },
      };
    });

    const adLinks = adLinkDocs.map((ad) => {
      const parent =
        (ad.baseLandingId ? baseById.get(String(ad.baseLandingId)) : null) ||
        (ad.baseLandingSlug ? baseBySlug.get(ad.baseLandingSlug) : null);
      const parentUrl = normalizeBaseUrl(parent?.baseUrl || ad.baseUrl, parent?.slug || ad.baseLandingSlug);
      const code = (ad.adCode || "").toLowerCase();
      const pv = pvByAdCode[code] || 0;
      const uv = uvSetByAdCode[code]?.size || 0;
      const consults = convByAdCode[code] || 0;
      const matched = matchedByAdCode[code] || 0;
      const completed = completedByAdCode[code] || 0;
      return {
        ...ad,
        parentName: parent?.name || ad.baseLandingSlug || "-",
        parentCategory: parent?.category || ad.category || "기타",
        parentUrl,
        trackingPath: appendChQuery(parentUrl, code),
        stats: {
          pv,
          uv,
          consults,
          matched,
          completed,
          convRate: pv > 0 ? Math.round((consults / pv) * 1000) / 10 : null,
        },
      };
    });

    const customClones = await Promise.all(
      customCloneDocs.map(async (p) => {
        let resolvedHeroStorageUrl = "";
        if (p.heroOverride?.bgStorageId) {
          resolvedHeroStorageUrl =
            (await ctx.storage.getUrl(p.heroOverride.bgStorageId)) || "";
        }
        return {
          ...p,
          resolvedHeroStorageUrl,
          stats: {
            pv: pvBySlug[p.slug] || 0,
            uv: uvSetBySlug[p.slug]?.size || 0,
            conversions: convBySlug[p.slug] || 0,
          },
        };
      })
    );

    const totalAdPv = adLinks.reduce((s, x) => s + x.stats.pv, 0);
    const totalAdConsults = adLinks.reduce((s, x) => s + x.stats.consults, 0);

    return {
      mainStats: {
        pv: pvBySlug["main"] || 0,
        uv: uvSetBySlug["main"]?.size || 0,
        conversions: convBySlug["main"] || 0,
      },
      basePages,
      adLinks,
      customClones,
      pages: customClones, // backward compat
      partners: partners
        .filter((p) => p.status !== "suspended")
        .map((p) => ({ id: p._id, name: p.name, code: p.code })),
      summary: {
        totalBase: basePages.length,
        totalAdLinks: adLinks.length,
        totalAdPv,
        totalAdConsults,
        avgConvRate:
          totalAdPv > 0 ? Math.round((totalAdConsults / totalAdPv) * 1000) / 10 : null,
      },
    };
  },
});

export const cloneLandingPage = mutation({
  args: {
    token: v.string(),
    sourceSlug: v.string(), // "main" or existing landing slug
    name: v.string(),
    slug: v.string(),
    memo: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);

    let cleanSlug = sanitizeSlug(args.slug);
    if (!cleanSlug || cleanSlug === "main" || cleanSlug === "admin") {
      cleanSlug = `lp-${Math.random().toString(36).slice(2, 7)}`;
    }

    const duplicate = await ctx.db
      .query("landingPages")
      .withIndex("by_slug", (q) => q.eq("slug", cleanSlug))
      .first();
    if (duplicate) {
      throw new Error(`이미 사용 중인 슬러그(${cleanSlug})입니다. 다른 슬러그를 입력해 주세요.`);
    }

    const now = Date.now();

    if (args.sourceSlug !== "main") {
      const srcPage = await ctx.db
        .query("landingPages")
        .withIndex("by_slug", (q) => q.eq("slug", args.sourceSlug))
        .first();
      if (!srcPage) {
        throw new Error("복제할 원본 랜딩페이지를 찾을 수 없습니다.");
      }
      const id = await ctx.db.insert("landingPages", {
        slug: cleanSlug,
        name: args.name.trim() || `${srcPage.name} (복제본)`,
        memo: args.memo?.trim() || srcPage.memo,
        isActive: true,
        sourceSlug: srcPage.slug,
        metaTitle: srcPage.metaTitle,
        metaDescription: srcPage.metaDescription,
        heroOverride: srcPage.heroOverride,
        topBannerOverride: srcPage.topBannerOverride,
        sectionVisibility: srcPage.sectionVisibility || DEFAULT_SECTION_VISIBILITY,
        createdAt: now,
        updatedAt: now,
      });
      return { id, slug: cleanSlug };
    }

    // Clone from Main Homepage current configuration
    const [heroDoc, bannerDoc] = await Promise.all([
      ctx.db
        .query("siteSettings")
        .withIndex("by_key", (q) => q.eq("key", "hero"))
        .first(),
      ctx.db
        .query("siteSettings")
        .withIndex("by_key", (q) => q.eq("key", "topBanner"))
        .first(),
    ]);

    const mainHero = { ...DEFAULT_HERO_SETTINGS, ...(heroDoc?.data || {}) };
    const mainBanner = { ...DEFAULT_TOP_BANNER, ...(bannerDoc?.data || {}) };

    const id = await ctx.db.insert("landingPages", {
      slug: cleanSlug,
      name: args.name.trim() || `캠페인 랜딩 (${cleanSlug})`,
      memo: args.memo?.trim() || "메인 페이지 기반 복제 생성",
      isActive: true,
      sourceSlug: "main",
      metaTitle: `LivOn Care — ${args.name.trim() || "맞춤 돌봄 캠페인"}`,
      metaDescription:
        "간병 연결부터 AI 간병일지, 제휴 멤버십까지. 돌봄이 필요한 순간 LivOn Care가 함께합니다.",
      heroOverride: {
        enabled: true,
        bgType: mainHero.bgType,
        bgImageUrl: mainHero.bgImageUrl,
        bgStorageId: mainHero.bgStorageId || undefined,
        bgVideoUrl: mainHero.bgVideoUrl,
        bgColor: mainHero.bgColor,
        bgPositionX: mainHero.bgPositionX,
        bgPositionY: mainHero.bgPositionY,
        overlayOpacity: mainHero.overlayOpacity,
        enableMotion: mainHero.enableMotion,
        eyebrow: mainHero.eyebrow,
        titleHtml: mainHero.titleHtml,
        descriptionHtml: mainHero.descriptionHtml,
        primaryBtnText: mainHero.primaryBtnText,
        primaryBtnTarget: mainHero.primaryBtnTarget,
        secondaryBtnText: mainHero.secondaryBtnText,
        secondaryBtnTarget: mainHero.secondaryBtnTarget,
      },
      topBannerOverride: {
        enabled: false,
        isActive: mainBanner.isActive,
        badgeText: mainBanner.badgeText,
        message: mainBanner.message,
        linkText: mainBanner.linkText,
        linkTarget: mainBanner.linkTarget,
        bgColor: mainBanner.bgColor,
        textColor: mainBanner.textColor,
        dismissible: mainBanner.dismissible,
      },
      sectionVisibility: { ...DEFAULT_SECTION_VISIBILITY },
      createdAt: now,
      updatedAt: now,
    });

    return { id, slug: cleanSlug };
  },
});

export const saveLandingPage = mutation({
  args: {
    token: v.string(),
    id: v.id("landingPages"),
    slug: v.string(),
    name: v.string(),
    memo: v.optional(v.string()),
    isActive: v.boolean(),
    metaTitle: v.optional(v.string()),
    metaDescription: v.optional(v.string()),
    heroOverride: v.optional(v.any()),
    topBannerOverride: v.optional(v.any()),
    sectionVisibility: v.optional(v.any()),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const cleanSlug = sanitizeSlug(args.slug);
    if (!cleanSlug || cleanSlug === "main" || cleanSlug === "admin") {
      throw new Error("유효한 슬러그를 입력해 주세요. ('main', 'admin' 사용 불가)");
    }

    const dup = await ctx.db
      .query("landingPages")
      .withIndex("by_slug", (q) => q.eq("slug", cleanSlug))
      .first();
    if (dup && dup._id !== args.id) {
      throw new Error(`이미 다른 랜딩페이지에서 사용 중인 슬러그(${cleanSlug})입니다.`);
    }

    const heroOv = args.heroOverride
      ? {
          ...args.heroOverride,
          bgStorageId: args.heroOverride.bgStorageId || undefined,
        }
      : undefined;

    await ctx.db.patch(args.id, {
      slug: cleanSlug,
      name: args.name.trim(),
      memo: args.memo?.trim() || undefined,
      isActive: args.isActive,
      metaTitle: args.metaTitle?.trim() || undefined,
      metaDescription: args.metaDescription?.trim() || undefined,
      heroOverride: heroOv,
      topBannerOverride: args.topBannerOverride,
      sectionVisibility: args.sectionVisibility,
      updatedAt: Date.now(),
    });
    return { ok: true, slug: cleanSlug };
  },
});

export const deleteLandingPage = mutation({
  args: {
    token: v.string(),
    id: v.id("landingPages"),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    await ctx.db.delete(args.id);
    return { ok: true };
  },
});

// ── 6. Consultation CRM Management ──

type ConsultCategory = "care" | "membership" | "caregiver" | "partner";

function getTableNameByCategory(category: ConsultCategory) {
  switch (category) {
    case "care":
      return "careRequests" as const;
    case "membership":
      return "membershipInquiries" as const;
    case "caregiver":
      return "caregiverApplications" as const;
    case "partner":
      return "partnerInquiries" as const;
  }
}

export const listConsultations = query({
  args: {
    token: v.string(),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);

    const [careReqs, memInqs, cgApps, partInqs] = await Promise.all([
      ctx.db.query("careRequests").order("desc").collect(),
      ctx.db.query("membershipInquiries").order("desc").collect(),
      ctx.db.query("caregiverApplications").order("desc").collect(),
      ctx.db.query("partnerInquiries").order("desc").collect(),
    ]);

    const items: any[] = [];

    for (const r of careReqs) {
      const isSmartCare60 =
        r.productCode === "LIVON_CARE_60" || r.landingSlug === "smartcare60";
      const isSmartCare =
        !isSmartCare60 &&
        (r.productCode === "LIVON_CARE_36" || r.landingSlug === "smartcare");
      const isCallback = r.requestType === "care_callback";
      const categoryLabel = isSmartCare60
        ? "AI홈케어 60"
        : isSmartCare
        ? "AI홈케어"
        : isCallback
        ? "간병 전화 상담"
        : "간병 신청";
      const productName =
        r.productName ||
        (isSmartCare60
          ? "리본 안심케어 60 (60개월 · 월 59,800원)"
          : isSmartCare
          ? "리본 AI홈케어 (36개월)"
          : "");
      const displayName = r.name || (isCallback ? "(미입력 · 전화 상담)" : "-");
      const details = [
        { label: "신청자 이름", value: displayName },
        { label: "연락처", value: r.phone },
      ];
      if (isCallback) {
        details.push(
          { label: "희망 통화 시간", value: r.preferredStartDate },
          { label: "동의 버전", value: r.consentVersion || "-" },
          { label: "동의 시각", value: r.consentAcceptedAt || "-" },
          { label: "유입 채널 구분", value: r.channelSource || "-" },
          { label: "광고 소재", value: r.creative || "-" },
          { label: "외부 요청 ID", value: r.externalId || "-" }
        );
      }
      if (productName) {
        details.push({
          label: "신청 상품",
          value: r.productCode ? `${productName} [${r.productCode}]` : productName,
        });
      }
      if (r.selectedOption) {
        details.push({ label: "관심 헬스케어 제품", value: r.selectedOption });
      }
      details.push(
        { label: isSmartCare60 || isSmartCare ? "설치 희망 지역" : "간병 희망 지역", value: r.region },
        { label: isSmartCare60 || isSmartCare ? "문의 유형 / 일정" : "희망 시작일", value: r.preferredStartDate },
        { label: "상담 요청 내용", value: r.message || "(미입력)" }
      );

      items.push({
        id: r._id,
        category: "care",
        categoryLabel,
        productCode: r.productCode || "",
        productName,
        selectedOption: r.selectedOption || "",
        requestCode: r.requestCode,
        name: displayName,
        phone: r.phone,
        summary: isSmartCare60
          ? `${r.region} · ${r.selectedOption || "상담 후 결정"} · ${r.preferredStartDate}`
          : `${r.region} · 희망일 ${r.preferredStartDate}`,
        message: r.message || "",
        details,
        status: r.status || "pending",
        priority: r.priority || "normal",
        assignee: r.assignee || "",
        adminMemo: r.adminMemo || "",
        landingSlug: r.landingSlug || "main",
        landingName: r.landingName || "공식 메인 홈페이지",
        channel: r.channel || "direct",
        referrer: r.referrer || "",
        utmSource: r.utmSource || "",
        utmMedium: r.utmMedium || "",
        utmCampaign: r.utmCampaign || "",
        adLinkCode: r.adLinkCode || "",
        adChannel: r.adChannel || "",
        adCampaign: r.adCampaign || "",
        adType: r.adType || "",
        adPartnerName: r.adPartnerName || "",
        ip: r.ip || "",
        createdAt: r.createdAt,
        updatedAt: r.updatedAt || r.createdAt,
        statusHistory: r.statusHistory || [],
      });
    }

    for (const m of memInqs) {
      items.push({
        id: m._id,
        category: "membership",
        categoryLabel: "멤버십 문의",
        requestCode: m.requestCode,
        name: m.name,
        phone: m.phone,
        summary: m.message.slice(0, 60),
        message: m.message,
        details: [
          { label: "가입자 이름", value: m.name },
          { label: "연락처", value: m.phone },
          { label: "확인 요청 내용", value: m.message },
        ],
        status: m.status || "pending",
        priority: m.priority || "normal",
        assignee: m.assignee || "",
        adminMemo: m.adminMemo || "",
        landingSlug: m.landingSlug || "main",
        landingName: m.landingName || "공식 메인 홈페이지",
        channel: m.channel || "direct",
        referrer: m.referrer || "",
        utmSource: m.utmSource || "",
        utmMedium: m.utmMedium || "",
        utmCampaign: m.utmCampaign || "",
        adLinkCode: m.adLinkCode || "",
        adChannel: m.adChannel || "",
        adCampaign: m.adCampaign || "",
        adType: m.adType || "",
        adPartnerName: m.adPartnerName || "",
        ip: m.ip || "",
        createdAt: m.createdAt,
        updatedAt: m.updatedAt || m.createdAt,
        statusHistory: m.statusHistory || [],
      });
    }

    for (const c of cgApps) {
      items.push({
        id: c._id,
        category: "caregiver",
        categoryLabel: "간병인 지원",
        requestCode: c.requestCode,
        name: c.name,
        phone: c.phone,
        summary: `${c.region} · 경력 ${c.experience} · ${c.availableStart}`,
        message: `활동지역: ${c.region} / 경력: ${c.experience} / 가능시기: ${c.availableStart}`,
        details: [
          { label: "지원자 이름", value: c.name },
          { label: "연락처", value: c.phone },
          { label: "활동 희망 지역", value: c.region },
          { label: "간병 경력", value: c.experience },
          { label: "활동 가능 시기", value: c.availableStart },
        ],
        status: c.status || "pending",
        priority: c.priority || "normal",
        assignee: c.assignee || "",
        adminMemo: c.adminMemo || "",
        landingSlug: c.landingSlug || "main",
        landingName: c.landingName || "공식 메인 홈페이지",
        channel: c.channel || "direct",
        referrer: c.referrer || "",
        utmSource: c.utmSource || "",
        utmMedium: c.utmMedium || "",
        utmCampaign: c.utmCampaign || "",
        adLinkCode: c.adLinkCode || "",
        adChannel: c.adChannel || "",
        adCampaign: c.adCampaign || "",
        adType: c.adType || "",
        adPartnerName: c.adPartnerName || "",
        ip: c.ip || "",
        createdAt: c.createdAt,
        updatedAt: c.updatedAt || c.createdAt,
        statusHistory: c.statusHistory || [],
      });
    }

    for (const p of partInqs) {
      items.push({
        id: p._id,
        category: "partner",
        categoryLabel: "기업·제휴 문의",
        requestCode: p.requestCode,
        name: `${p.company} (${p.contactName})`,
        phone: p.phone,
        email: p.email,
        summary: `[${p.partnershipType}] ${p.message.slice(0, 50)}`,
        message: p.message,
        details: [
          { label: "회사·기관명", value: p.company },
          { label: "담당자명", value: p.contactName },
          { label: "연락처", value: p.phone },
          { label: "이메일", value: p.email },
          { label: "제휴 분야", value: p.partnershipType },
          { label: "제휴 제안 내용", value: p.message },
        ],
        status: p.status || "pending",
        priority: p.priority || "normal",
        assignee: p.assignee || "",
        adminMemo: p.adminMemo || "",
        landingSlug: p.landingSlug || "main",
        landingName: p.landingName || "공식 메인 홈페이지",
        channel: p.channel || "direct",
        referrer: p.referrer || "",
        utmSource: p.utmSource || "",
        utmMedium: p.utmMedium || "",
        utmCampaign: p.utmCampaign || "",
        adLinkCode: p.adLinkCode || "",
        adChannel: p.adChannel || "",
        adCampaign: p.adCampaign || "",
        adType: p.adType || "",
        adPartnerName: p.adPartnerName || "",
        ip: p.ip || "",
        createdAt: p.createdAt,
        updatedAt: p.updatedAt || p.createdAt,
        statusHistory: p.statusHistory || [],
      });
    }

    items.sort((a, b) => b.createdAt - a.createdAt);

    const statusCounts: Record<string, number> = {
      all: items.length,
      pending: 0,
      consulting: 0,
      hold: 0,
      matched: 0,
      completed: 0,
      cancelled: 0,
    };
    const categoryCounts: Record<string, number> = {
      all: items.length,
      care: careReqs.length,
      membership: memInqs.length,
      caregiver: cgApps.length,
      partner: partInqs.length,
    };

    for (const item of items) {
      statusCounts[item.status] = (statusCounts[item.status] || 0) + 1;
    }

    return {
      items,
      statusCounts,
      categoryCounts,
    };
  },
});

export const updateConsultation = mutation({
  args: {
    token: v.string(),
    category: v.union(
      v.literal("care"),
      v.literal("membership"),
      v.literal("caregiver"),
      v.literal("partner")
    ),
    id: v.string(),
    status: v.optional(v.string()),
    priority: v.optional(v.string()),
    assignee: v.optional(v.string()),
    adminMemo: v.optional(v.string()),
    historyNote: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const tableName = getTableNameByCategory(args.category);
    const docId = ctx.db.normalizeId(tableName, args.id);
    if (!docId) {
      throw new Error("유효하지 않은 상담 ID입니다.");
    }

    const existing: any = await ctx.db.get(docId);
    if (!existing) {
      throw new Error("상담 내역을 찾을 수 없습니다.");
    }

    const now = Date.now();
    const patch: any = {
      updatedAt: now,
    };

    if (args.priority !== undefined) patch.priority = args.priority;
    if (args.assignee !== undefined) patch.assignee = args.assignee.trim();
    if (args.adminMemo !== undefined) patch.adminMemo = args.adminMemo;

    if (args.status && args.status !== existing.status) {
      patch.status = args.status;
      const history = Array.isArray(existing.statusHistory)
        ? [...existing.statusHistory]
        : [];
      history.push({
        status: args.status,
        note: args.historyNote?.trim() || undefined,
        changedBy: args.assignee?.trim() || existing.assignee || "관리자",
        changedAt: now,
      });
      patch.statusHistory = history;
    } else if (args.historyNote?.trim()) {
      const history = Array.isArray(existing.statusHistory)
        ? [...existing.statusHistory]
        : [];
      history.push({
        status: existing.status,
        note: args.historyNote.trim(),
        changedBy: args.assignee?.trim() || existing.assignee || "관리자",
        changedAt: now,
      });
      patch.statusHistory = history;
    }

    await ctx.db.patch(docId, patch);
    return { ok: true };
  },
});

export const deleteConsultation = mutation({
  args: {
    token: v.string(),
    category: v.union(
      v.literal("care"),
      v.literal("membership"),
      v.literal("caregiver"),
      v.literal("partner")
    ),
    id: v.string(),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const tableName = getTableNameByCategory(args.category);
    const docId = ctx.db.normalizeId(tableName, args.id);
    if (!docId) throw new Error("유효하지 않은 상담 ID입니다.");
    await ctx.db.delete(docId);
    return { ok: true };
  },
});

// ── 7. Visitor Analytics & IP / Channel Tracking ──

const trackPayloadValidator = {
  sessionId: v.string(),
  visitorId: v.string(),
  ip: v.string(),
  path: v.string(),
  landingSlug: v.optional(v.string()),
  referrer: v.optional(v.string()),
  utmSource: v.optional(v.string()),
  utmMedium: v.optional(v.string()),
  utmCampaign: v.optional(v.string()),
  utmTerm: v.optional(v.string()),
  utmContent: v.optional(v.string()),
  adCode: v.optional(v.string()),
  userAgent: v.optional(v.string()),
  screenSize: v.optional(v.string()),
  language: v.optional(v.string()),
};

async function insertVisitRecord(ctx: MutationCtx, args: any) {
  const now = Date.now();
  const { dateKey, hourKey } = getKstDateParts(now);
  const referrer = (args.referrer || "").trim();
  const resolvedAdCode = (args.adCode || extractChFromPath(args.path) || "")
    .trim()
    .toLowerCase();

  let adChannel: string | undefined;
  let adCampaign: string | undefined;
  let adType: string | undefined;
  let adPartnerName: string | undefined;
  let resolvedLandingSlug = (args.landingSlug || "main").trim() || "main";

  if (resolvedAdCode) {
    const adDoc = await ctx.db
      .query("landingPages")
      .withIndex("by_adCode", (q) => q.eq("adCode", resolvedAdCode))
      .first();
    if (adDoc) {
      adChannel = adDoc.adChannel || undefined;
      adCampaign = adDoc.adCampaign || adDoc.name || undefined;
      adType = adDoc.adType || undefined;
      adPartnerName = adDoc.partnerName || "직영";
      if (adDoc.baseLandingSlug && resolvedLandingSlug === "main") {
        resolvedLandingSlug = adDoc.baseLandingSlug;
      }
    }
  }

  const { channel, referrerDomain } = classifyChannel(
    referrer,
    args.utmSource || adChannel,
    args.utmMedium || adType
  );
  const { deviceType, os, browser } = parseUserAgent(args.userAgent);

  const id = await ctx.db.insert("visitorLogs", {
    dateKey,
    hourKey,
    timestamp: now,
    sessionId: args.sessionId.slice(0, 80),
    visitorId: args.visitorId.slice(0, 80),
    ip: (args.ip || "알수없음").slice(0, 64),
    path: (args.path || "/").slice(0, 200),
    landingSlug: resolvedLandingSlug,
    referrer: referrer.slice(0, 500),
    referrerDomain,
    channel,
    utmSource: args.utmSource?.slice(0, 100) || undefined,
    utmMedium: args.utmMedium?.slice(0, 100) || undefined,
    utmCampaign: args.utmCampaign?.slice(0, 120) || undefined,
    utmTerm: args.utmTerm?.slice(0, 100) || undefined,
    utmContent: args.utmContent?.slice(0, 100) || undefined,
    adLinkCode: resolvedAdCode || undefined,
    adChannel,
    adCampaign,
    adType,
    adPartnerName,
    deviceType,
    os,
    browser,
    userAgent: args.userAgent?.slice(0, 300) || undefined,
    screenSize: args.screenSize?.slice(0, 32) || undefined,
    language: args.language?.slice(0, 32) || undefined,
    converted: false,
  });

  return { id, ip: args.ip || "", channel, adLinkCode: resolvedAdCode || undefined };
}

export const recordVisitInternal = internalMutation({
  args: trackPayloadValidator,
  handler: async (ctx, args) => {
    return await insertVisitRecord(ctx, args);
  },
});

export const recordVisit = mutation({
  args: trackPayloadValidator,
  handler: async (ctx, args) => {
    return await insertVisitRecord(ctx, args);
  },
});

function buildDateRangeList(startDate: string, endDate: string): string[] {
  const result: string[] = [];
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || start > end) {
    return [startDate];
  }
  const cur = new Date(start);
  let guard = 0;
  while (cur <= end && guard < 120) {
    const y = cur.getUTCFullYear();
    const m = String(cur.getUTCMonth() + 1).padStart(2, "0");
    const d = String(cur.getUTCDate()).padStart(2, "0");
    result.push(`${y}-${m}-${d}`);
    cur.setUTCDate(cur.getUTCDate() + 1);
    guard++;
  }
  return result;
}

export const getAnalyticsDashboard = query({
  args: {
    token: v.string(),
    startDate: v.string(),
    endDate: v.string(),
    landingSlug: v.optional(v.string()), // "all" | "main" | slug
    channelFilter: v.optional(v.string()),
    ipSearch: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);

    const startDate = args.startDate.trim();
    const endDate = args.endDate.trim();
    const landingFilter = args.landingSlug?.trim() || "all";
    const channelFilter = args.channelFilter?.trim() || "all";
    const ipQuery = (args.ipSearch || "").trim().toLowerCase();

    const [rawLogs, landingPages, careReqs, memInqs, cgApps, partInqs] =
      await Promise.all([
        ctx.db
          .query("visitorLogs")
          .withIndex("by_dateKey", (q) =>
            q.gte("dateKey", startDate).lte("dateKey", endDate)
          )
          .collect(),
        ctx.db.query("landingPages").collect(),
        ctx.db.query("careRequests").collect(),
        ctx.db.query("membershipInquiries").collect(),
        ctx.db.query("caregiverApplications").collect(),
        ctx.db.query("partnerInquiries").collect(),
      ]);

    const landingNameMap: Record<string, string> = {
      main: "공식 메인 홈페이지",
    };
    for (const lp of landingPages) {
      landingNameMap[lp.slug] = lp.name;
    }

    // Filter consultations in date range
    const allConsults = [...careReqs, ...memInqs, ...cgApps, ...partInqs].map(
      (c) => {
        const { dateKey } = getKstDateParts(c.createdAt);
        return {
          ...c,
          dateKey,
          slug: c.landingSlug || "main",
          channel: c.channel || "direct",
        };
      }
    );

    const consultsInRange = allConsults.filter((c) => {
      if (c.dateKey < startDate || c.dateKey > endDate) return false;
      if (landingFilter !== "all" && c.slug !== landingFilter) return false;
      if (channelFilter !== "all" && c.channel !== channelFilter) return false;
      if (ipQuery && !(c.ip || "").toLowerCase().includes(ipQuery)) return false;
      return true;
    });

    const filteredLogs = rawLogs.filter((l) => {
      if (landingFilter !== "all" && l.landingSlug !== landingFilter) return false;
      if (channelFilter !== "all" && l.channel !== channelFilter) return false;
      if (
        ipQuery &&
        !l.ip.toLowerCase().includes(ipQuery) &&
        !l.referrer.toLowerCase().includes(ipQuery) &&
        !l.path.toLowerCase().includes(ipQuery)
      ) {
        return false;
      }
      return true;
    });

    // KPI aggregations
    const visitorSet = new Set<string>();
    const sessionSet = new Set<string>();
    const ipSet = new Set<string>();
    let mobileCount = 0;

    const dateList = buildDateRangeList(startDate, endDate);
    const dailyMap: Record<
      string,
      {
        date: string;
        pv: number;
        visitors: Set<string>;
        ips: Set<string>;
        conversions: number;
        naver: number;
        google: number;
        kakao: number;
        social: number;
        direct: number;
        other: number;
      }
    > = {};

    for (const d of dateList) {
      dailyMap[d] = {
        date: d,
        pv: 0,
        visitors: new Set(),
        ips: new Set(),
        conversions: 0,
        naver: 0,
        google: 0,
        kakao: 0,
        social: 0,
        direct: 0,
        other: 0,
      };
    }

    for (const c of consultsInRange) {
      if (dailyMap[c.dateKey]) {
        dailyMap[c.dateKey].conversions++;
      }
    }

    const channelMap: Record<
      string,
      { channel: string; pv: number; visitors: Set<string>; conversions: number }
    > = {};
    const referrerMap: Record<
      string,
      { domain: string; pv: number; visitors: Set<string> }
    > = {};
    const utmMap: Record<
      string,
      {
        key: string;
        source: string;
        medium: string;
        campaign: string;
        pv: number;
        conversions: number;
      }
    > = {};
    const ipAggMap: Record<
      string,
      {
        ip: string;
        pv: number;
        sessions: Set<string>;
        lastSeen: number;
        firstSeen: number;
        channels: Set<string>;
        landings: Set<string>;
        device: string;
        os: string;
        browser: string;
        converted: boolean;
      }
    > = {};
    const landingAggMap: Record<
      string,
      {
        slug: string;
        name: string;
        pv: number;
        visitors: Set<string>;
        ips: Set<string>;
        conversions: number;
      }
    > = {};
    const deviceCount: Record<string, number> = {};
    const osCount: Record<string, number> = {};
    const browserCount: Record<string, number> = {};
    const hourly = new Array(24).fill(0);

    // Seed landingAggMap with main + existing cloned pages
    const adLinkAggMap: Record<
      string,
      {
        code: string;
        adChannel: string;
        adCampaign: string;
        baseName: string;
        category: string;
        partnerName: string;
        pv: number;
        visitors: Set<string>;
        consults: number;
        matched: number;
        completed: number;
      }
    > = {};
    const baseNameById = new Map<string, { name: string; category: string }>();
    for (const lp of landingPages) {
      if (lp.pageKind === "base") {
        baseNameById.set(String(lp._id), { name: lp.name, category: lp.category || "기타" });
      }
    }
    for (const lp of landingPages) {
      if (lp.pageKind === "ad_link" && lp.adCode) {
        const code = lp.adCode.toLowerCase();
        const base = lp.baseLandingId ? baseNameById.get(String(lp.baseLandingId)) : null;
        adLinkAggMap[code] = {
          code,
          adChannel: lp.adChannel || "기타",
          adCampaign: lp.adCampaign || lp.name,
          baseName: base?.name || landingNameMap[lp.baseLandingSlug || ""] || lp.baseLandingSlug || "-",
          category: base?.category || lp.category || "기타",
          partnerName: lp.partnerName || "직영",
          pv: 0,
          visitors: new Set(),
          consults: 0,
          matched: 0,
          completed: 0,
        };
      }
    }

    for (const [slug, name] of Object.entries(landingNameMap)) {
      if (landingFilter === "all" || landingFilter === slug) {
        landingAggMap[slug] = {
          slug,
          name,
          pv: 0,
          visitors: new Set(),
          ips: new Set(),
          conversions: 0,
        };
      }
    }
    for (const c of consultsInRange) {
      if (!landingAggMap[c.slug]) {
        landingAggMap[c.slug] = {
          slug: c.slug,
          name: landingNameMap[c.slug] || c.slug,
          pv: 0,
          visitors: new Set(),
          ips: new Set(),
          conversions: 0,
        };
      }
      landingAggMap[c.slug].conversions++;
      if (!channelMap[c.channel]) {
        channelMap[c.channel] = {
          channel: c.channel,
          pv: 0,
          visitors: new Set(),
          conversions: 0,
        };
      }
      channelMap[c.channel].conversions++;
      const cCode = (c.adLinkCode || "").trim().toLowerCase();
      if (cCode) {
        if (!adLinkAggMap[cCode]) {
          adLinkAggMap[cCode] = {
            code: cCode,
            adChannel: c.adChannel || c.channel || "기타",
            adCampaign: c.adCampaign || cCode,
            baseName: landingNameMap[c.slug] || c.slug,
            category: "기타",
            partnerName: c.adPartnerName || "직영",
            pv: 0,
            visitors: new Set(),
            consults: 0,
            matched: 0,
            completed: 0,
          };
        }
        adLinkAggMap[cCode].consults++;
        if (c.status === "matched" || c.status === "consulting") {
          adLinkAggMap[cCode].matched++;
        }
        if (c.status === "completed") {
          adLinkAggMap[cCode].completed++;
        }
      }
    }

    for (const l of filteredLogs) {
      visitorSet.add(l.visitorId);
      sessionSet.add(l.sessionId);
      if (l.ip && l.ip !== "알수없음") ipSet.add(l.ip);
      if (l.deviceType === "Mobile" || l.deviceType === "Tablet") mobileCount++;

      // Daily
      if (!dailyMap[l.dateKey]) {
        dailyMap[l.dateKey] = {
          date: l.dateKey,
          pv: 0,
          visitors: new Set(),
          ips: new Set(),
          conversions: 0,
          naver: 0,
          google: 0,
          kakao: 0,
          social: 0,
          direct: 0,
          other: 0,
        };
      }
      const dm = dailyMap[l.dateKey];
      dm.pv++;
      dm.visitors.add(l.visitorId);
      if (l.ip) dm.ips.add(l.ip);
      if (l.channel === "naver") dm.naver++;
      else if (l.channel === "google") dm.google++;
      else if (l.channel === "kakao") dm.kakao++;
      else if (l.channel === "social" || l.channel === "youtube") dm.social++;
      else if (l.channel === "direct") dm.direct++;
      else dm.other++;

      // Channel
      if (!channelMap[l.channel]) {
        channelMap[l.channel] = {
          channel: l.channel,
          pv: 0,
          visitors: new Set(),
          conversions: 0,
        };
      }
      channelMap[l.channel].pv++;
      channelMap[l.channel].visitors.add(l.visitorId);

      // Referrer domain
      const dom = l.referrerDomain || "직접 유입 (Direct)";
      if (!referrerMap[dom]) {
        referrerMap[dom] = { domain: dom, pv: 0, visitors: new Set() };
      }
      referrerMap[dom].pv++;
      referrerMap[dom].visitors.add(l.visitorId);

      // UTM
      if (l.utmSource || l.utmMedium || l.utmCampaign) {
        const uKey = `${l.utmSource || "-"}|${l.utmMedium || "-"}|${l.utmCampaign || "-"}`;
        if (!utmMap[uKey]) {
          utmMap[uKey] = {
            key: uKey,
            source: l.utmSource || "-",
            medium: l.utmMedium || "-",
            campaign: l.utmCampaign || "-",
            pv: 0,
            conversions: 0,
          };
        }
        utmMap[uKey].pv++;
        if (l.converted) utmMap[uKey].conversions++;
      }

      // IP Aggregation
      const ipKey = l.ip || "알수없음";
      if (!ipAggMap[ipKey]) {
        ipAggMap[ipKey] = {
          ip: ipKey,
          pv: 0,
          sessions: new Set(),
          lastSeen: l.timestamp,
          firstSeen: l.timestamp,
          channels: new Set(),
          landings: new Set(),
          device: l.deviceType,
          os: l.os,
          browser: l.browser,
          converted: false,
        };
      }
      const ipRec = ipAggMap[ipKey];
      ipRec.pv++;
      ipRec.sessions.add(l.sessionId);
      if (l.timestamp > ipRec.lastSeen) {
        ipRec.lastSeen = l.timestamp;
        ipRec.device = l.deviceType;
        ipRec.os = l.os;
        ipRec.browser = l.browser;
      }
      if (l.timestamp < ipRec.firstSeen) ipRec.firstSeen = l.timestamp;
      ipRec.channels.add(l.channel);
      ipRec.landings.add(l.landingSlug);
      if (l.converted) ipRec.converted = true;

      // Landing Page
      const slug = l.landingSlug || "main";
      if (!landingAggMap[slug]) {
        landingAggMap[slug] = {
          slug,
          name: landingNameMap[slug] || slug,
          pv: 0,
          visitors: new Set(),
          ips: new Set(),
          conversions: 0,
        };
      }
      landingAggMap[slug].pv++;
      landingAggMap[slug].visitors.add(l.visitorId);
      if (l.ip) landingAggMap[slug].ips.add(l.ip);

      const lCode = (l.adLinkCode || extractChFromPath(l.path) || "").trim().toLowerCase();
      if (lCode) {
        if (!adLinkAggMap[lCode]) {
          adLinkAggMap[lCode] = {
            code: lCode,
            adChannel: l.adChannel || l.channel || "기타",
            adCampaign: l.adCampaign || lCode,
            baseName: landingNameMap[slug] || slug,
            category: "기타",
            partnerName: l.adPartnerName || "직영",
            pv: 0,
            visitors: new Set(),
            consults: 0,
            matched: 0,
            completed: 0,
          };
        }
        adLinkAggMap[lCode].pv++;
        adLinkAggMap[lCode].visitors.add(l.visitorId);
      }

      // Device / OS / Browser / Hour
      deviceCount[l.deviceType] = (deviceCount[l.deviceType] || 0) + 1;
      osCount[l.os] = (osCount[l.os] || 0) + 1;
      browserCount[l.browser] = (browserCount[l.browser] || 0) + 1;
      if (l.hourKey >= 0 && l.hourKey < 24) {
        hourly[l.hourKey]++;
      }
    }

    const totalPv = filteredLogs.length;
    const totalUv = visitorSet.size;
    const totalConversions = consultsInRange.length;

    const dailySeries = Object.values(dailyMap)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((d) => ({
        date: d.date,
        pv: d.pv,
        uv: d.visitors.size,
        uniqueIps: d.ips.size,
        conversions: d.conversions,
        naver: d.naver,
        google: d.google,
        kakao: d.kakao,
        social: d.social,
        direct: d.direct,
        other: d.other,
      }));

    const channelBreakdown = Object.values(channelMap)
      .map((c) => ({
        channel: c.channel,
        pv: c.pv,
        uv: c.visitors.size,
        conversions: c.conversions,
        share: totalPv > 0 ? Math.round((c.pv / totalPv) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.pv - a.pv);

    const referrerBreakdown = Object.values(referrerMap)
      .map((r) => ({
        domain: r.domain,
        pv: r.pv,
        uv: r.visitors.size,
      }))
      .sort((a, b) => b.pv - a.pv)
      .slice(0, 20);

    const utmBreakdown = Object.values(utmMap)
      .sort((a, b) => b.pv - a.pv)
      .slice(0, 30);

    const ipBreakdown = Object.values(ipAggMap)
      .map((item) => ({
        ip: item.ip,
        pv: item.pv,
        sessions: item.sessions.size,
        lastSeen: item.lastSeen,
        firstSeen: item.firstSeen,
        channels: Array.from(item.channels),
        landings: Array.from(item.landings).map((s) => landingNameMap[s] || s),
        device: item.device,
        os: item.os,
        browser: item.browser,
        converted: item.converted,
      }))
      .sort((a, b) => b.lastSeen - a.lastSeen)
      .slice(0, 150);

    const landingBreakdown = Object.values(landingAggMap)
      .map((lp) => ({
        slug: lp.slug,
        name: lp.name,
        pv: lp.pv,
        uv: lp.visitors.size,
        uniqueIps: lp.ips.size,
        conversions: lp.conversions,
        conversionRate:
          lp.visitors.size > 0
            ? Math.round((lp.conversions / lp.visitors.size) * 1000) / 10
            : 0,
      }))
      .sort((a, b) => b.pv - a.pv);

    const recentLogs = [...filteredLogs]
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 250)
      .map((l) => ({
        id: l._id,
        timestamp: l.timestamp,
        dateKey: l.dateKey,
        ip: l.ip,
        path: l.path,
        landingSlug: l.landingSlug,
        landingName: landingNameMap[l.landingSlug] || l.landingSlug,
        channel: l.channel,
        referrer: l.referrer,
        referrerDomain: l.referrerDomain,
        utmSource: l.utmSource || "",
        utmMedium: l.utmMedium || "",
        utmCampaign: l.utmCampaign || "",
        deviceType: l.deviceType,
        os: l.os,
        browser: l.browser,
        screenSize: l.screenSize || "",
        converted: Boolean(l.converted),
        conversionCode: l.conversionCode || "",
      }));

    const toSortedCountList = (map: Record<string, number>) =>
      Object.entries(map)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count);

    return {
      kpi: {
        totalPv,
        totalUv,
        uniqueSessions: sessionSet.size,
        uniqueIps: ipSet.size,
        totalConversions,
        conversionRate:
          totalUv > 0 ? Math.round((totalConversions / totalUv) * 1000) / 10 : 0,
        mobileRatio:
          totalPv > 0 ? Math.round((mobileCount / totalPv) * 1000) / 10 : 0,
      },
      dailySeries,
      channelBreakdown,
      referrerBreakdown,
      utmBreakdown,
      adLinkBreakdown: Object.values(adLinkAggMap)
        .map((a) => ({
          code: a.code,
          adChannel: a.adChannel,
          adCampaign: a.adCampaign,
          baseName: a.baseName,
          category: a.category,
          partnerName: a.partnerName,
          pv: a.pv,
          uv: a.visitors.size,
          consults: a.consults,
          matched: a.matched,
          completed: a.completed,
          convRate: a.pv > 0 ? Math.round((a.consults / a.pv) * 1000) / 10 : null,
        }))
        .sort((a, b) => b.pv - a.pv || b.consults - a.consults),
      ipBreakdown,
      landingBreakdown,
      deviceStats: {
        devices: toSortedCountList(deviceCount),
        os: toSortedCountList(osCount),
        browsers: toSortedCountList(browserCount),
        hourly,
      },
      recentLogs,
      landingOptions: Object.entries(landingNameMap).map(([slug, name]) => ({
        slug,
        name,
      })),
    };
  },
});

// Dashboard overview quick query
export const getAdminOverview = query({
  args: {
    token: v.string(),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const { dateKey: todayKey } = getKstDateParts();

    const [
      todayLogs,
      careReqs,
      memInqs,
      cgApps,
      partInqs,
      popups,
      landingPages,
      bannerDoc,
    ] = await Promise.all([
      ctx.db
        .query("visitorLogs")
        .withIndex("by_dateKey", (q) => q.eq("dateKey", todayKey))
        .collect(),
      ctx.db.query("careRequests").order("desc").collect(),
      ctx.db.query("membershipInquiries").order("desc").collect(),
      ctx.db.query("caregiverApplications").order("desc").collect(),
      ctx.db.query("partnerInquiries").order("desc").collect(),
      ctx.db.query("popups").collect(),
      ctx.db.query("landingPages").collect(),
      ctx.db
        .query("siteSettings")
        .withIndex("by_key", (q) => q.eq("key", "topBanner"))
        .first(),
    ]);

    const todayUv = new Set(todayLogs.map((l) => l.visitorId)).size;
    const todayIps = new Set(todayLogs.map((l) => l.ip)).size;

    const allConsults = [
      ...careReqs.map((r) => ({
        ...r,
        category:
          r.productCode === "LIVON_CARE_60" || r.landingSlug === "smartcare60"
            ? "AI홈케어 60"
            : r.landingSlug === "smartcare"
            ? "AI홈케어"
            : "간병 신청",
        displayName: r.name,
      })),
      ...memInqs.map((m) => ({ ...m, category: "멤버십 문의", displayName: m.name })),
      ...cgApps.map((c) => ({ ...c, category: "간병인 지원", displayName: c.name })),
      ...partInqs.map((p) => ({
        ...p,
        category: "기업·제휴 문의",
        displayName: `${p.company} (${p.contactName})`,
      })),
    ].sort((a, b) => b.createdAt - a.createdAt);

    const pendingCount = allConsults.filter((c) => c.status === "pending").length;
    const consultingCount = allConsults.filter(
      (c) => c.status === "consulting" || c.status === "hold"
    ).length;

    const topBannerData = {
      ...DEFAULT_TOP_BANNER,
      ...(bannerDoc?.data || {}),
    };

    return {
      todayKey,
      todayPv: todayLogs.length,
      todayUv,
      todayIps,
      totalConsultations: allConsults.length,
      pendingCount,
      consultingCount,
      activePopupsCount: popups.filter((p) => p.isActive).length,
      totalPopupsCount: popups.length,
      activeLandingsCount: landingPages.filter((l) => l.isActive).length,
      totalLandingsCount: landingPages.length,
      topBannerActive: Boolean(topBannerData.isActive),
      recentConsultations: allConsults.slice(0, 6).map((c) => ({
        id: c._id,
        requestCode: c.requestCode,
        category: c.category,
        name: c.displayName,
        phone: c.phone,
        status: c.status,
        landingSlug: c.landingSlug || "main",
        createdAt: c.createdAt,
      })),
      recentVisits: [...todayLogs]
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, 6)
        .map((l) => ({
          timestamp: l.timestamp,
          ip: l.ip,
          channel: l.channel,
          referrerDomain: l.referrerDomain,
          landingSlug: l.landingSlug,
          deviceType: l.deviceType,
        })),
    };
  },
});

export const listCareRegistrations = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const rows = await ctx.db.query("careRegistrations").order("desc").collect();
    const statusCounts = { pending: 0, consulting: 0, assigned: 0, completed: 0, cancelled: 0 };
    for (const r of rows) {
      const s = (r.status || "pending") as keyof typeof statusCounts;
      if (s in statusCounts) statusCounts[s]++;
    }
    return { items: rows, statusCounts };
  },
});

export const updateCareRegistration = mutation({
  args: {
    token: v.string(),
    id: v.id("careRegistrations"),
    status: v.optional(v.string()),
    adminMemo: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    const patch: Record<string, any> = { updatedAt: Date.now() };
    if (args.status !== undefined) patch.status = args.status;
    if (args.adminMemo !== undefined) patch.adminMemo = args.adminMemo;
    await ctx.db.patch(args.id, patch);
    return { ok: true };
  },
});

export const deleteCareRegistration = mutation({
  args: {
    token: v.string(),
    id: v.id("careRegistrations"),
  },
  handler: async (ctx, args) => {
    await assertAdminToken(ctx, args.token);
    await ctx.db.delete(args.id);
    return { ok: true };
  },
});
