import { internalMutation, mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { Id } from "./_generated/dataModel";
import {
  DEFAULT_FOOTER_SETTINGS,
  DEFAULT_HERO_SETTINGS,
  DEFAULT_SECTION_VISIBILITY,
  DEFAULT_SMARTCARE_SETTINGS,
  DEFAULT_TOP_BANNER,
  getKstDateParts,
} from "./defaults";

function isWithinSchedule(todayKey: string, startDate?: string, endDate?: string) {
  if (startDate && startDate.trim() && todayKey < startDate.trim()) return false;
  if (endDate && endDate.trim() && todayKey > endDate.trim()) return false;
  return true;
}

export const getSiteContent = query({
  args: {
    landingSlug: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const slug = args.landingSlug?.trim() || "main";
    const { dateKey: todayKey } = getKstDateParts();

    const [
      products,
      articles,
      faqs,
      news,
      videos,
      heroDoc,
      bannerDoc,
      footerDoc,
      allPopups,
      landingDoc,
    ] = await Promise.all([
      ctx.db.query("membershipProducts").withIndex("by_order").collect(),
      ctx.db.query("careArticles").withIndex("by_order").collect(),
      ctx.db.query("faqItems").withIndex("by_order").collect(),
      ctx.db.query("newsItems").withIndex("by_order").collect(),
      ctx.db.query("videoItems").withIndex("by_order").collect(),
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
      ctx.db.query("popups").withIndex("by_order").collect(),
      slug !== "main"
        ? ctx.db
            .query("landingPages")
            .withIndex("by_slug", (q) => q.eq("slug", slug))
            .first()
        : Promise.resolve(null),
    ]);

    let heroSettings = {
      ...DEFAULT_HERO_SETTINGS,
      ...(heroDoc?.data || {}),
    };

    if (heroSettings.bgStorageId) {
      const storageUrl = await ctx.storage.getUrl(
        heroSettings.bgStorageId as Id<"_storage">
      );
      if (storageUrl) {
        heroSettings.bgImageUrl = storageUrl;
      }
    }

    let topBanner = {
      ...DEFAULT_TOP_BANNER,
      ...(bannerDoc?.data || {}),
    };

    const footerSettings = {
      ...DEFAULT_FOOTER_SETTINGS,
      ...(footerDoc?.data || {}),
    };

    let landingPageInfo: any = null;

    if (landingDoc && landingDoc.isActive) {
      landingPageInfo = {
        slug: landingDoc.slug,
        name: landingDoc.name,
        metaTitle: landingDoc.metaTitle || "",
        metaDescription: landingDoc.metaDescription || "",
        sectionVisibility: {
          ...DEFAULT_SECTION_VISIBILITY,
          ...(landingDoc.sectionVisibility || {}),
        },
      };

      if (landingDoc.heroOverride?.enabled) {
        const ov = landingDoc.heroOverride;
        heroSettings = {
          ...heroSettings,
          ...(ov.bgType ? { bgType: ov.bgType } : {}),
          ...(ov.bgImageUrl ? { bgImageUrl: ov.bgImageUrl } : {}),
          ...(ov.bgVideoUrl !== undefined ? { bgVideoUrl: ov.bgVideoUrl } : {}),
          ...(ov.bgColor ? { bgColor: ov.bgColor } : {}),
          ...(ov.bgPositionX !== undefined ? { bgPositionX: ov.bgPositionX } : {}),
          ...(ov.bgPositionY !== undefined ? { bgPositionY: ov.bgPositionY } : {}),
          ...(ov.overlayOpacity !== undefined ? { overlayOpacity: ov.overlayOpacity } : {}),
          ...(ov.enableMotion !== undefined ? { enableMotion: ov.enableMotion } : {}),
          ...(ov.eyebrow !== undefined ? { eyebrow: ov.eyebrow } : {}),
          ...(ov.titleHtml ? { titleHtml: ov.titleHtml } : {}),
          ...(ov.descriptionHtml ? { descriptionHtml: ov.descriptionHtml } : {}),
          ...(ov.primaryBtnText ? { primaryBtnText: ov.primaryBtnText } : {}),
          ...(ov.primaryBtnTarget ? { primaryBtnTarget: ov.primaryBtnTarget } : {}),
          ...(ov.secondaryBtnText ? { secondaryBtnText: ov.secondaryBtnText } : {}),
          ...(ov.secondaryBtnTarget ? { secondaryBtnTarget: ov.secondaryBtnTarget } : {}),
        };
        if (ov.bgStorageId) {
          const ovUrl = await ctx.storage.getUrl(ov.bgStorageId);
          if (ovUrl) heroSettings.bgImageUrl = ovUrl;
        }
      }

      if (landingDoc.topBannerOverride?.enabled) {
        const bov = landingDoc.topBannerOverride;
        topBanner = {
          ...topBanner,
          isActive: bov.isActive,
          badgeText: bov.badgeText ?? topBanner.badgeText,
          message: bov.message || topBanner.message,
          linkText: bov.linkText ?? topBanner.linkText,
          linkTarget: bov.linkTarget ?? topBanner.linkTarget,
          bgColor: bov.bgColor || topBanner.bgColor,
          textColor: bov.textColor || topBanner.textColor,
          dismissible: bov.dismissible ?? topBanner.dismissible,
          startDate: "",
          endDate: "",
        };
      }
    } else if (slug !== "main" && landingDoc && !landingDoc.isActive) {
      landingPageInfo = {
        slug,
        inactive: true,
      };
    } else if (slug !== "main" && !landingDoc) {
      landingPageInfo = {
        slug,
        notFound: true,
      };
    }

    const topBannerVisible =
      Boolean(topBanner.isActive) &&
      isWithinSchedule(todayKey, topBanner.startDate, topBanner.endDate);

    const activePopupsRaw = allPopups.filter((p) => {
      if (!p.isActive) return false;
      if (p.targetLanding !== "all" && p.targetLanding !== slug) return false;
      return isWithinSchedule(todayKey, p.startDate, p.endDate);
    });

    const activePopups = await Promise.all(
      activePopupsRaw.map(async (p) => {
        let resolvedImg = p.imageUrl || "";
        if (p.imageStorageId) {
          const url = await ctx.storage.getUrl(p.imageStorageId);
          if (url) resolvedImg = url;
        }
        return {
          ...p,
          imageUrl: resolvedImg,
        };
      })
    );

    return {
      membershipProducts: products.filter((p) => p.isActive),
      careArticles: articles.filter((a) => a.isPublished),
      faqItems: faqs.filter((f) => f.isPublished),
      newsItems: news.filter((n) => n.isPublished),
      videoItems: videos.filter((vItem) => vItem.isPublished),
      heroSettings,
      topBanner: {
        ...topBanner,
        isVisibleNow: topBannerVisible,
      },
      footerSettings,
      popups: activePopups,
      landingPage: landingPageInfo,
    };
  },
});

export const getMobileCareDiary = query({
  args: {
    patientKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const key = args.patientKey?.trim() || "demo-ko";
    const doc = await ctx.db
      .query("mobileCareDiaries")
      .withIndex("by_patientKey", (q) => q.eq("patientKey", key))
      .first();
    return doc;
  },
});

export const seedSiteContent = mutation({
  args: {},
  handler: async (ctx) => {
    let inserted = 0;

    const existingProducts = await ctx.db.query("membershipProducts").take(1);
    if (existingProducts.length === 0) {
      const products = [
        {
          order: 1,
          code: "01",
          categoryLabel: "LIFE CARE MEMBERSHIP",
          title: "LivOn Care 멤버십 라이프케어 160/320",
          description:
            "간병, 병원 동행, 가사 지원, 스마트 홈케어. 필요한 돌봄을 가족에 맞춰 조합하는 LivOn Care 멤버십입니다.",
          image: "assets/membership-premium.jpg",
          imageAlt: "LivOn Care 멤버십 라이프케어 160/320",
          badgeText: "이용 가능",
          isLive: true,
          href: "/lifecare",
          tags: ["간병", "병원 동행", "가사 지원", "스마트 홈케어"],
          footLabel: "상품 자세히 보기",
          footIcon: "↗",
          isActive: true,
        },
        {
          order: 2,
          code: "02",
          categoryLabel: "CARE PLUS MEMBERSHIP",
          title: "LivOn Care 멤버십 케어PLUS 3/6/9",
          description:
            "최장 3·6·9일 전문 간병인 지원과 평상시·가족·주요질병 건강관리 3종 혜택을 결합한 멤버십입니다.",
          image: "assets/care.webp",
          imageAlt: "LivOn Care 멤버십 케어PLUS 3/6/9",
          badgeText: "제휴전용",
          isLive: true,
          href: "/care-plus",
          tags: ["간병인 지원", "건강관리 3종", "LITE·SPECIAL·PREMIUM"],
          footLabel: "상품 자세히 보기",
          footIcon: "↗",
          isActive: true,
        },
        {
          order: 3,
          code: "03",
          categoryLabel: "SMART CARE MEMBERSHIP",
          title: "LivOn Care 스마트케어",
          description:
            "부모님 댁 생활 알림부터 말벗 통화·119 연결까지, 시니어 안심 돌봄 서비스입니다.",
          image: "https://res.cloudinary.com/lyjyvy54/image/upload/v1796616732/%EB%A6%AC%EB%B3%B8_%EC%8A%A4%EB%A7%88%ED%8A%B8_%EC%BC%80%EC%96%B4_%EA%B8%B0%EA%B8%B0%EC%99%80_%EC%84%BC%EC%84%9C_qiu9kp.png",
          imageAlt: "LivOn Care 스마트케어",
          badgeText: "이용 가능",
          isLive: true,
          href: "https://livonsmartcare.vercel.app/",
          tags: ["생활 알림", "말벗 통화", "119 연결", "시니어 안심케어"],
          footLabel: "상품 자세히 보기",
          footIcon: "↗",
          isActive: true,
        },
      ];
      for (const p of products) {
        await ctx.db.insert("membershipProducts", p);
        inserted++;
      }
    }

    const existingArticles = await ctx.db.query("careArticles").take(1);
    if (existingArticles.length === 0) {
      const articles = [
        {
          order: 1,
          category: "돌봄 가이드",
          title: "간병이 처음일 때, 어디서부터 준비하면 좋을까요?",
          bodyHtml:
            "<h3>필요한 일정과 장소부터 정리하세요.</h3><p>간병이 필요한 장소, 시작 희망일, 예상 기간을 먼저 정리하면 상담을 시작하기 수월합니다. 아직 일정이 정해지지 않았다면 현재 상황부터 이야기해도 괜찮습니다.</p><h3>일상에서 필요한 도움을 알려주세요.</h3><p>식사, 이동, 위생 등 어떤 부분에서 도움이 필요한지 보호자가 알고 있는 내용을 정리해 두세요. 자세한 사항은 상담 과정에서 확인합니다.</p><h3>비용과 제공 범위를 확인하세요.</h3><p>신청 단계에서 배정 가능 여부, 비용, 제공 범위와 일정 변경 방법을 함께 확인하면 이후의 혼선을 줄일 수 있습니다.</p>",
          theme: "sage",
          kind: "hands",
          tag: "CARE JOURNAL",
          visualTitle: "처음이라<br>막막한 당신에게.",
          visualIcon: "heart",
          visualCode: "CARE GUIDE — 01",
          visualClass: "story-one",
          isPublished: true,
        },
        {
          order: 2,
          category: "AI 간병일지",
          title: "가족에게 전하는 돌봄의 하루, 간병일지에서 확인할 것들",
          bodyHtml:
            "<h3>하루를 한눈에 이해하는 기록.</h3><p>식사와 수면, 활동 등 기록된 돌봄 내용을 확인하면 보호자가 함께하지 못한 시간을 이해하는 데 도움이 됩니다.</p><h3>요약과 세부 기록을 함께 보세요.</h3><p>하루 요약으로 큰 흐름을 보고, 궁금한 내용은 세부 기록과 담당자의 설명으로 확인하는 방식이 좋습니다. 기록의 제공 항목과 열람 방식은 이용 서비스에 따라 달라집니다.</p><h3>기록은 소통의 시작입니다.</h3><p>궁금한 점이나 전달할 내용은 담당자에게 확인하세요. AI 간병일지는 입력된 기록을 정리하는 기능으로, 의료적 진단을 제공하지 않습니다.</p>",
          theme: "sage",
          kind: "hands",
          tag: "CARE JOURNAL",
          visualTitle: "기록 속에 담긴<br>하루의 안심.",
          visualIcon: "document",
          visualCode: "CARE TECHNOLOGY — 02",
          visualClass: "story-two",
          isPublished: true,
        },
        {
          order: 3,
          category: "멤버십 안내",
          title: "제휴 멤버십 서비스, 이용 전 이것부터 확인하세요.",
          bodyHtml:
            "<h3>내가 가입한 상품을 확인하세요.</h3><p>같은 제휴사 상품이어도 가입 시점과 상품 종류에 따라 제공되는 혜택이 다를 수 있습니다. 가입계약에 연결된 서비스를 기준으로 확인합니다.</p><h3>대상자와 이용 가능 기간을 살펴보세요.</h3><p>가입자와 실제 이용 대상자가 다를 수 있습니다. 사전에 지정된 대상자, 서비스별 이용 시작일과 종료일을 확인하세요.</p><h3>횟수와 일수는 다르게 적용될 수 있어요.</h3><p>총 이용 횟수, 최장 지원 일수, 1회 이용 후 남은 일수의 처리 등은 상품 조건에 따라 달라집니다. 신청 전에 해당 조건을 확인하면 필요한 시점에 혜택을 이해하고 사용할 수 있습니다.</p>",
          theme: "rose",
          kind: "mascot",
          tag: "MEMBERSHIP GUIDE",
          visualTitle: "내 혜택을<br>가장 쉽게 찾는 법.",
          visualIcon: "card",
          visualCode: "MEMBERSHIP GUIDE — 03",
          visualClass: "story-three",
          isPublished: true,
        },
      ];
      for (const a of articles) {
        await ctx.db.insert("careArticles", a);
        inserted++;
      }
    }

    const existingFaqs = await ctx.db.query("faqItems").take(1);
    if (existingFaqs.length === 0) {
      const faqs = [
        {
          order: 1,
          question: "간병 신청은 어떻게 하나요?",
          answer:
            "간병 신청 화면에서 연락처, 필요한 지역과 희망 시작일을 입력해 접수하실 수 있습니다. 접수 후 담당자가 상담을 통해 환자 상황과 일정, 비용을 확인한 뒤 배정을 진행합니다.",
          isPublished: true,
        },
        {
          order: 2,
          question: "제휴상품으로 가입한 멤버십은 어디서 이용하나요?",
          answer:
            "상단 ‘멤버십 안내’ 또는 ‘내 멤버십 혜택 확인’에서 가입내역과 상품별 제공 서비스를 확인하실 수 있습니다. 실제 서비스의 대상자, 이용 가능 기간과 횟수는 가입 상품에 따라 달라집니다.",
          isPublished: true,
        },
        {
          order: 3,
          question: "AI 간병일지는 누구나 볼 수 있나요?",
          answer:
            "서비스 제공 대상과 열람 권한이 확인된 이용자에게 제공합니다. 안내 화면의 간병일지는 이해를 돕기 위한 비식별 샘플 예시입니다.",
          isPublished: true,
        },
        {
          order: 4,
          question: "간병인으로 함께하려면 어떻게 해야 하나요?",
          answer:
            "‘간병인 지원’에서 활동 지역과 경력 등 기본 정보를 남겨주시면 담당자가 확인 후 등록 절차를 안내해 드립니다.",
          isPublished: true,
        },
      ];
      for (const f of faqs) {
        await ctx.db.insert("faqItems", f);
        inserted++;
      }
    }

    const existingMobileDiary = await ctx.db
      .query("mobileCareDiaries")
      .withIndex("by_patientKey", (q) => q.eq("patientKey", "demo-ko"))
      .first();

    if (!existingMobileDiary) {
      await ctx.db.insert("mobileCareDiaries", {
        patientKey: "demo-ko",
        patientInfo: {
          name: "고○○",
          age: "60대",
          gender: "여성",
          carerName: "권○○",
          startDate: "09.17",
          endDate: "10.02",
          totalDays: 16,
        },
        records: [
          {
            date: "09.17",
            overall: "식사 부진 상태",
            states: ["식사 부진", "거동 무리 없음", "확인 필요", "팔골절 후 통증"],
            scores: [1, 2, null, 2],
            care: [
              "식사량이 적음",
              "특이사항 없음",
              "거동에 문제 없음",
              "배변 약 복용, 활력징후 오늘 미측정",
              "특이사항 없음",
            ],
            family: [
              "환자분이 식사를 잘 못 하는 상황입니다. 특별히 신경 써 주세요.",
              "수면 상태는 확인되지 않았습니다.",
              "거동은 괜찮으신 상태입니다.",
              "팔골절 수술 후 어깨 통증을 호소하셨습니다.",
              "소량씩 배변을 보고 계십니다. 배변 약을 복용 중입니다.",
              "특이사항 없습니다.",
            ],
          },
          {
            date: "09.18",
            overall: "팔골절 회복 중",
            states: ["식사량 부족", "혼자 보행 가능", "확인 필요", "특별한 통증 없음"],
            scores: [1, 2, null, 0],
            care: [
              "식사량이 적음, 배변을 위해 약 복용 중",
              "특이사항 없음",
              "혼자 걷기가 가능함",
              "오늘 활력징후 측정 안 함",
              "특이사항 없음",
            ],
            family: [
              "식사량이 부족하여 걱정되실 수 있지만, 꾸준히 지켜보며 관리하겠습니다.",
              "수면 상태에 대한 정보가 부족하여 확인이 필요합니다.",
              "팔골절에도 불구하고 거동에는 문제가 없습니다.",
              "현재 특별한 통증은 없으니 안심하세요.",
              "배변이 어려워 약을 복용 중입니다.",
              "정서적 지지는 잘 되고 있습니다.",
            ],
          },
          {
            date: "10.02",
            overall: "일부 주의 필요",
            states: ["식사 잘 하심", "다리 불편으로 거동 어려움", "수면 불량", "특별한 통증 없음"],
            scores: [2, 0, 0, 0],
            care: [
              "식사 잘 하심",
              "특이사항 없음",
              "다리 불편하여 거동 어려움",
              "혈압과 당뇨 있어 관리 필요",
              "환자가 스스로 괜찮다고 함",
            ],
            family: [
              "식사를 잘 하셨습니다.",
              "수면의 질이 좋지 않아서 밤에 자주 깨셨습니다.",
              "다리 불편으로 혼자 거동이 어렵습니다.",
              "환자가 특별히 아픈 곳은 없다고 하셨습니다.",
              "배변과 배뇨가 정상적이라고 확신할 수 없습니다.",
              "환자가 스스로 괜찮다고 하시지만 지병 관리 필요합니다.",
            ],
          },
        ],
        updatedAt: Date.now(),
      });
      inserted++;
    }

    // Seed default site settings if missing
    const settingsSeeds: Array<[string, any]> = [
      ["hero", DEFAULT_HERO_SETTINGS],
      ["topBanner", DEFAULT_TOP_BANNER],
      ["footer", DEFAULT_FOOTER_SETTINGS],
    ];
    for (const [key, data] of settingsSeeds) {
      const existing = await ctx.db
        .query("siteSettings")
        .withIndex("by_key", (q) => q.eq("key", key))
        .first();
      if (!existing) {
        await ctx.db.insert("siteSettings", {
          key,
          data,
          updatedAt: Date.now(),
        });
        inserted++;
      }
    }

    return { inserted };
  },
});

export const syncIntegratedMembershipProducts = internalMutation({
  args: {},
  handler: async (ctx) => {
    const existing = await ctx.db
      .query("membershipProducts")
      .withIndex("by_order")
      .collect();

    const target01 = {
      order: 1,
      code: "01",
      categoryLabel: "LIFE CARE MEMBERSHIP",
      title: "LivOn Care 멤버십 라이프케어 160/320",
      description:
        "간병, 병원 동행, 가사 지원, 스마트 홈케어. 필요한 돌봄을 가족에 맞춰 조합하는 LivOn Care 멤버십입니다.",
      image: "assets/membership-premium.jpg",
      imageAlt: "LivOn Care 멤버십 라이프케어 160/320",
      badgeText: "이용 가능",
      isLive: true,
      href: "/lifecare",
      tags: ["간병", "병원 동행", "가사 지원", "스마트 홈케어"],
      footLabel: "상품 자세히 보기",
      footIcon: "↗",
      isActive: true,
    };

    const target02 = {
      order: 2,
      code: "02",
      categoryLabel: "CARE PLUS MEMBERSHIP",
      title: "LivOn Care 멤버십 케어PLUS 3/6/9",
      description:
        "최장 3·6·9일 전문 간병인 지원과 평상시·가족·주요질병 건강관리 3종 혜택을 결합한 멤버십입니다.",
      image: "assets/care.webp",
      imageAlt: "LivOn Care 멤버십 케어PLUS 3/6/9",
      badgeText: "제휴전용",
      isLive: true,
      href: "/care-plus",
      tags: ["간병인 지원", "건강관리 3종", "LITE·SPECIAL·PREMIUM"],
      footLabel: "상품 자세히 보기",
      footIcon: "↗",
      isActive: true,
    };

    const target03 = {
      order: 3,
      code: "03",
      categoryLabel: "SMART CARE MEMBERSHIP",
      title: "LivOn Care 스마트케어",
      description:
        "부모님 댁 생활 알림부터 말벗 통화·119 연결까지, 시니어 안심 돌봄 서비스입니다.",
      image: "https://res.cloudinary.com/lyjyvy54/image/upload/v1796616732/%EB%A6%AC%EB%B3%B8_%EC%8A%A4%EB%A7%88%ED%8A%B8_%EC%BC%80%EC%96%B4_%EA%B8%B0%EA%B8%B0%EC%99%80_%EC%84%BC%EC%84%9C_qiu9kp.png",
      imageAlt: "LivOn Care 스마트케어",
      badgeText: "이용 가능",
      isLive: true,
      href: "https://livonsmartcare.vercel.app/",
      tags: ["생활 알림", "말벗 통화", "119 연결", "시니어 안심케어"],
      footLabel: "상품 자세히 보기",
      footIcon: "↗",
      isActive: true,
    };

    const row01 = existing.find((p) => p.code === "01");
    if (row01) await ctx.db.patch(row01._id, target01);
    else await ctx.db.insert("membershipProducts", target01);

    const row02 = existing.find((p) => p.code === "02");
    if (row02) await ctx.db.patch(row02._id, target02);
    else await ctx.db.insert("membershipProducts", target02);

    const row03 = existing.find((p) => p.code === "03");
    if (row03) await ctx.db.patch(row03._id, target03);
    else await ctx.db.insert("membershipProducts", target03);

    return { updated: true };
  },
});


export const getSmartCareSettings = query({
  args: {},
  handler: async (ctx) => {
    const doc = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "smartcare"))
      .first();
    return {
      ...DEFAULT_SMARTCARE_SETTINGS,
      ...(doc?.data || {}),
    };
  },
});

export const DEFAULT_SMARTCARE60_PRODUCTS = {
  columns: 3,
  products: [
    {
      id: "default_lg",
      model: "LG가전",
      name: "LG가전",
      summary: "매일 쓰는 가전을 바꿀 때",
      thumbnails: [],
      selectedThumbnail: "",
      fallbackArt: "art0",
      specs: [
        { label: "구분", value: "LG전자 생활·주방·헬스케어 가전" },
        { label: "약정", value: "60개월 렌탈 · 만기 후 고객 소유" },
        { label: "설치", value: "전문 기사 방문 설치 및 안내" },
      ],
      visible: true,
      order: 0,
    },
    {
      id: "default_mattress",
      model: "매트리스",
      name: "매트리스",
      summary: "부모님 잠자리를 새로 준비할 때",
      thumbnails: [],
      selectedThumbnail: "",
      fallbackArt: "art1",
      specs: [
        { label: "구분", value: "시니어 맞춤 프리미엄 매트리스" },
        { label: "약정", value: "60개월 렌탈 · 만기 후 고객 소유" },
        { label: "설치", value: "전문 배송 및 설치 지원" },
      ],
      visible: true,
      order: 1,
    },
    {
      id: "default_fitness",
      model: "운동기구",
      name: "운동기구",
      summary: "집에서 꾸준히 운동하고 싶을 때",
      thumbnails: [],
      selectedThumbnail: "",
      fallbackArt: "art2",
      specs: [
        { label: "구분", value: "실내 유산소·근력 헬스케어 기구" },
        { label: "약정", value: "60개월 렌탈 · 만기 후 고객 소유" },
        { label: "설치", value: "가정 내 맞춤 배송 및 설치" },
      ],
      visible: true,
      order: 2,
    },
  ],
};

export const getSmartCare60Products = query({
  args: {},
  handler: async (ctx) => {
    const doc = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "smartcare60_products"))
      .first();
    if (!doc?.data) return DEFAULT_SMARTCARE60_PRODUCTS;
    return {
      columns: doc.data.columns === 4 ? 4 : 3,
      products: Array.isArray(doc.data.products) ? doc.data.products : DEFAULT_SMARTCARE60_PRODUCTS.products,
    };
  },
});


export const disableTopBannerInDb = internalMutation({
  args: {},
  handler: async (ctx) => {
    const doc = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "topBanner"))
      .first();
    if (doc) {
      await ctx.db.patch(doc._id, {
        data: { ...(doc.data || {}), isActive: false },
        updatedAt: Date.now(),
      });
    }
    const scDoc = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "smartcare"))
      .first();
    if (scDoc) {
      await ctx.db.patch(scDoc._id, {
        data: { ...(scDoc.data || {}), topBarEnabled: false },
        updatedAt: Date.now(),
      });
    }
    return { ok: true, patchedTopBanner: !!doc, patchedSmartcare: !!scDoc };
  },
});


export const removeSmartCareMembershipProduct = internalMutation({
  args: {},
  handler: async (ctx) => {
    const existing = await ctx.db.query("membershipProducts").collect();
    const row03 = existing.find((p) => p.code === "03");
    if (row03) {
      await ctx.db.delete(row03._id);
      return { deleted: true };
    }
    return { deleted: false };
  },
});

export const updateCompanyFooterInfo = internalMutation({
  args: {},
  handler: async (ctx) => {
    const updatedPrivacyHtml =
      "<h3>1. 개인정보의 수집 및 이용 목적</h3><p>주식회사 리본케어는 간병 상담 신청, 제휴 멤버십 가입내역 조회 및 혜택 안내, 간병인 지원 접수, 기업·기관 제휴 문의 응대를 위해 최소한의 개인정보를 처리합니다.</p><h3>2. 수집하는 개인정보 항목</h3><p>• 필수항목: 성명(또는 담당자명), 연락처(휴대전화번호), 서비스 지역/희망일 또는 문의내용<br>• 자동수집항목: 접속 IP 정보, 접속 일시, 유입 경로(Referrer), 브라우저 및 기기 정보</p><h3>3. 보유 및 이용 기간</h3><p>수집된 개인정보는 상담 및 서비스 제공 목적 달성 후 관련 법령에 따라 일정 기간 보관 후 지체 없이 파기합니다. (소비자 불만 또는 분쟁처리에 관한 기록: 3년)</p><h3>4. 개인정보 보호책임자 안내</h3><p>성명: 이승엽 / 문의처: 1600-7835 / 이메일: lsy@livon.care</p>";

    const companyPatch = {
      companyName: "주식회사 리본케어",
      ceoName: "이승엽",
      bizRegNo: "105-86-21696",
      telecomSalesNo: "",
      privacyOfficer: "이승엽 (lsy@livon.care)",
      address: "서울특별시 금천구 가산디지털2로 34, 3층 325~328호(가산동, 지밸리 더리브스마트타워)",
      email: "lsy@livon.care",
      privacyHtml: updatedPrivacyHtml,
    };

    const footerDoc = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "footer"))
      .first();

    if (footerDoc) {
      await ctx.db.patch(footerDoc._id, {
        data: {
          ...DEFAULT_FOOTER_SETTINGS,
          ...(footerDoc.data || {}),
          ...companyPatch,
        },
        updatedAt: Date.now(),
      });
    } else {
      await ctx.db.insert("siteSettings", {
        key: "footer",
        data: {
          ...DEFAULT_FOOTER_SETTINGS,
          ...companyPatch,
        },
        updatedAt: Date.now(),
      });
    }

    const smartcareDoc = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "smartcare"))
      .first();

    if (smartcareDoc) {
      await ctx.db.patch(smartcareDoc._id, {
        data: {
          ...DEFAULT_SMARTCARE_SETTINGS,
          ...(smartcareDoc.data || {}),
          footerEmail: "lsy@livon.care",
        },
        updatedAt: Date.now(),
      });
    } else {
      await ctx.db.insert("siteSettings", {
        key: "smartcare",
        data: {
          ...DEFAULT_SMARTCARE_SETTINGS,
          footerEmail: "lsy@livon.care",
        },
        updatedAt: Date.now(),
      });
    }

    return { ok: true, patchedFooter: !!footerDoc, patchedSmartcare: !!smartcareDoc };
  },
});
