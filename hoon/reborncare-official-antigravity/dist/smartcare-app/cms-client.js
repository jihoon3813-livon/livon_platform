(function () {
  const SS_SESSION_KEY = "livon_visitor_session";

  function getLandingSlug() {
    const pathMatch = location.pathname.match(/^\/l\/([a-zA-Z0-9-_]+)/);
    if (pathMatch && pathMatch[1]) return pathMatch[1].toLowerCase();
    const params = new URLSearchParams(location.search);
    const lp = (params.get("lp") || "").trim().toLowerCase();
    return lp || "main";
  }

  function getSessionId() {
    try {
      let sid = sessionStorage.getItem(SS_SESSION_KEY);
      if (!sid) {
        sid = "sess-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8);
        sessionStorage.setItem(SS_SESSION_KEY, sid);
      }
      return sid;
    } catch {
      return "sess-" + Date.now();
    }
  }

  function isHiddenToday(storageKey) {
    try {
      const until = Number(localStorage.getItem(storageKey) || 0);
      return until > Date.now();
    } catch {
      return false;
    }
  }

  function hideForToday(storageKey) {
    try {
      const tomorrow = Date.now() + 24 * 60 * 60 * 1000;
      localStorage.setItem(storageKey, String(tomorrow));
    } catch {
      // Ignore
    }
  }

  // Smooth anchor navigation that works cleanly even with <base href="/"> on /l/:slug
  document.addEventListener("click", event => {
    const anchor = event.target.closest('a[href^="#"]');
    if (!anchor) return;
    const hash = anchor.getAttribute("href");
    if (!hash || hash === "#") return;
    const targetEl = document.querySelector(hash);
    if (targetEl) {
      event.preventDefault();
      targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  function triggerAction(actionStr, triggerEl) {
    if (!actionStr) return;
    if (actionStr.startsWith("modal:")) {
      const dialogId = actionStr.slice("modal:".length).trim();
      if (typeof window.openDialog === "function") {
        window.openDialog(dialogId, triggerEl || document.body);
      } else {
        const d = document.getElementById(dialogId);
        if (d && !d.open) d.showModal();
      }
      return;
    }
    if (actionStr.startsWith("#")) {
      const target = document.querySelector(actionStr);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      return;
    }
    if (/^https?:\/\//i.test(actionStr)) {
      window.open(actionStr, "_blank", "noopener");
      return;
    }
    window.location.href = actionStr;
  }

  function isEmbedModal() {
    try {
      return new URLSearchParams(location.search).get("embed") === "modal";
    } catch {
      return false;
    }
  }

  function applyTopBar(topBar, slug) {
    const barEl = document.getElementById("top-promo-bar");
    if (!barEl || !topBar) return;

    if (isEmbedModal()) {
      barEl.hidden = true;
      return;
    }

    const hideKey = "livon_hide_topbar_" + slug;
    if (!topBar.enabled || isHiddenToday(hideKey)) {
      barEl.hidden = true;
      return;
    }
    barEl.hidden = false;
    barEl.style.setProperty("--topbar-bg", topBar.bgColor || "#3e2723");
    barEl.style.setProperty("--topbar-fg", topBar.textColor || "#fff8f4");
    barEl.style.setProperty("--topbar-badge-bg", topBar.badgeBgColor || "#e85e85");
    barEl.style.setProperty("--topbar-badge-fg", topBar.badgeTextColor || "#ffffff");

    const badgeEl = document.getElementById("top-bar-badge");
    const textEl = document.getElementById("top-bar-text");
    const ctaEl = document.getElementById("top-bar-cta");
    const todayBtn = document.getElementById("top-bar-hide-today");
    const closeBtn = document.getElementById("top-bar-close");

    if (badgeEl) {
      badgeEl.textContent = topBar.badge || "";
      badgeEl.hidden = !topBar.badge;
    }
    if (textEl) textEl.textContent = topBar.text || "";

    if (ctaEl) {
      if (topBar.ctaText) {
        ctaEl.hidden = false;
        ctaEl.textContent = topBar.ctaText;
        ctaEl.href = topBar.ctaAction && topBar.ctaAction.startsWith("#") ? topBar.ctaAction : "#";
        ctaEl.onclick = e => {
          e.preventDefault();
          triggerAction(topBar.ctaAction || "#plans", ctaEl);
        };
      } else {
        ctaEl.hidden = true;
      }
    }

    const actionsWrap = barEl.querySelector(".top-promo-actions");
    if (actionsWrap) {
      actionsWrap.hidden = topBar.dismissible === false;
    }
    if (todayBtn) {
      todayBtn.onclick = () => {
        hideForToday(hideKey);
        barEl.hidden = true;
      };
    }
    if (closeBtn) {
      closeBtn.onclick = () => {
        barEl.hidden = true;
      };
    }
  }

  let heroTimer = null;

  function applyHero(hero) {
    if (!hero) return;
    const coverEl = document.getElementById("hero-cover");
    const eyebrowEl = document.getElementById("hero-eyebrow");
    const titleEl = document.getElementById("hero-title");
    const ctaBtn = document.getElementById("hero-cta-btn");
    const deviceImg = document.getElementById("hero-device-img");
    const personImg = document.getElementById("hero-person-img");
    const captionEl = document.getElementById("hero-caption");
    const controlsEl = document.getElementById("hero-slider-controls");
    const dotsEl = document.getElementById("hero-dots");
    const prevBtn = document.getElementById("hero-prev");
    const nextBtn = document.getElementById("hero-next");

    const rawSlides = Array.isArray(hero.slides) ? hero.slides : [];
    const activeSlides = rawSlides.filter(s => s && s.enabled !== false);
    const slides = activeSlides.length > 0 ? activeSlides : rawSlides.slice(0, 1);

    let currentIdx = 0;

    function renderSlide(index, animate) {
      const slide = slides[index];
      if (!slide || !coverEl) return;
      currentIdx = index;

      const updateDom = () => {
        if (slide.bgGradient) coverEl.style.background = slide.bgGradient;
        if (eyebrowEl) eyebrowEl.textContent = slide.eyebrow || "";
        if (titleEl) titleEl.innerHTML = slide.title || "";
        if (ctaBtn) {
          ctaBtn.textContent = slide.ctaText || "설치 상담";
          ctaBtn.removeAttribute("data-open");
          ctaBtn.onclick = e => {
            e.preventDefault();
            triggerAction(slide.ctaAction || "modal:consult", ctaBtn);
          };
        }
        if (deviceImg && slide.deviceImg) {
          deviceImg.src = slide.deviceImg;
          deviceImg.hidden = false;
        } else if (deviceImg && slide.deviceImg === "") {
          deviceImg.hidden = true;
        }
        if (personImg && slide.personImg) {
          personImg.src = slide.personImg;
          personImg.hidden = false;
        } else if (personImg && slide.personImg === "") {
          personImg.hidden = true;
        }
        if (captionEl) {
          captionEl.textContent = slide.caption || "";
          captionEl.hidden = !slide.caption;
        }
        if (dotsEl) {
          [...dotsEl.children].forEach((dot, dIdx) => {
            dot.setAttribute("aria-selected", String(dIdx === index));
          });
        }
      };

      if (animate) {
        coverEl.classList.add("is-switching");
        setTimeout(() => {
          updateDom();
          coverEl.classList.remove("is-switching");
        }, 140);
      } else {
        updateDom();
      }
    }

    if (heroTimer) {
      clearInterval(heroTimer);
      heroTimer = null;
    }

    if (controlsEl && dotsEl) {
      if (slides.length <= 1) {
        controlsEl.hidden = true;
      } else {
        controlsEl.hidden = false;
        dotsEl.replaceChildren();
        slides.forEach((s, idx) => {
          const dot = document.createElement("button");
          dot.type = "button";
          dot.className = "hero-dot";
          dot.setAttribute("role", "tab");
          dot.setAttribute("aria-label", `${idx + 1}번 배너 보기`);
          dot.setAttribute("aria-selected", String(idx === 0));
          dot.addEventListener("click", () => {
            renderSlide(idx, true);
            restartAutoplay();
          });
          dotsEl.appendChild(dot);
        });

        if (prevBtn) {
          prevBtn.onclick = () => {
            const next = (currentIdx - 1 + slides.length) % slides.length;
            renderSlide(next, true);
            restartAutoplay();
          };
        }
        if (nextBtn) {
          nextBtn.onclick = () => {
            const next = (currentIdx + 1) % slides.length;
            renderSlide(next, true);
            restartAutoplay();
          };
        }
      }
    }

    function restartAutoplay() {
      if (heroTimer) clearInterval(heroTimer);
      if (hero.autoplay !== false && slides.length > 1) {
        const sec = Math.max(3, Number(hero.intervalSec) || 6);
        heroTimer = setInterval(() => {
          const next = (currentIdx + 1) % slides.length;
          renderSlide(next, true);
        }, sec * 1000);
      }
    }

    if (coverEl && slides.length > 1) {
      coverEl.onmouseenter = () => {
        if (heroTimer) clearInterval(heroTimer);
      };
      coverEl.onmouseleave = () => {
        restartAutoplay();
      };
    }

    renderSlide(0, false);
    restartAutoplay();

    // Apply right-side 2 cards
    if (Array.isArray(hero.sideCards)) {
      hero.sideCards.slice(0, 2).forEach((card, idx) => {
        const el = document.getElementById("hero-side-" + (idx + 1));
        if (!el || !card) return;
        if (card.bgColor) el.style.background = card.bgColor;
        if (card.textColor) el.style.color = card.textColor;
        const label = el.querySelector(".scene-label");
        const strong = el.querySelector("strong");
        const img = el.querySelector("img");
        const linkSpan = el.querySelector(".side-link");
        if (label) label.textContent = card.label || "";
        if (strong) strong.innerHTML = card.title || "";
        if (img && card.img) img.src = card.img;
        if (linkSpan) linkSpan.textContent = card.linkText || "";
        if (card.href && card.href.startsWith("modal:")) {
          el.href = "#";
          el.onclick = e => {
            e.preventDefault();
            triggerAction(card.href, el);
          };
        } else {
          el.href = card.href || "#";
          el.onclick = null;
        }
      });
    }

    // Apply bottom promo strip
    const stripEl = document.getElementById("hero-strip");
    if (stripEl && hero.strip) {
      stripEl.hidden = hero.strip.enabled === false;
      const mainSpan = document.getElementById("hero-strip-main");
      const priceSpan = document.getElementById("hero-strip-price");
      const subSmall = document.getElementById("hero-strip-sub");
      if (mainSpan) mainSpan.innerHTML = hero.strip.mainText || "";
      if (priceSpan) priceSpan.textContent = hero.strip.priceBadge || "";
      if (subSmall) subSmall.textContent = hero.strip.subText || "";
      if (hero.strip.href) {
        if (hero.strip.href.startsWith("modal:")) {
          stripEl.href = "#";
          stripEl.onclick = e => {
            e.preventDefault();
            triggerAction(hero.strip.href, stripEl);
          };
        } else {
          stripEl.href = hero.strip.href;
          stripEl.onclick = null;
        }
      }
    }
  }

  function applyPopups(popups) {
    const root = document.getElementById("popup-layer-root");
    if (!root || !Array.isArray(popups)) return;
    root.replaceChildren();

    function syncPopupBackdrop() {
      const hasCards = root.querySelectorAll(".layer-popup-card").length > 0;
      root.classList.toggle("has-backdrop", hasCards);
    }

    root.onclick = null;

    const kstNow = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);

    popups.forEach((popup, index) => {
      if (!popup || !popup.enabled) return;
      if (popup.startDate && kstNow < popup.startDate) return;
      if (popup.endDate && kstNow > popup.endDate) return;
      const hideKey = "livon_hide_popup_" + popup.id;
      if (isHiddenToday(hideKey)) return;

      const card = document.createElement("aside");
      const pos = popup.position || "center";
      card.className = `layer-popup-card pos-${pos}`;
      card.style.setProperty("--popup-w", (Number(popup.width) || 400) + "px");
      if (pos !== "center" && index > 0) {
        card.style.top = (86 + index * 28) + "px";
      }

      if (popup.imageUrl) {
        const media = document.createElement("div");
        media.className = "layer-popup-media";
        const img = document.createElement("img");
        img.src = popup.imageUrl;
        img.alt = popup.title || "프로모션 안내 이미지";
        media.appendChild(img);
        card.appendChild(media);
      }

      const body = document.createElement("div");
      body.className = "layer-popup-body";

      if (popup.badge) {
        const badge = document.createElement("span");
        badge.className = "layer-popup-badge";
        badge.textContent = popup.badge;
        body.appendChild(badge);
      }

      if (popup.title) {
        const h3 = document.createElement("h3");
        h3.className = "layer-popup-title";
        h3.textContent = popup.title;
        body.appendChild(h3);
      }

      if (popup.body) {
        const desc = document.createElement("p");
        desc.className = "layer-popup-desc";
        desc.textContent = popup.body;
        body.appendChild(desc);
      }

      if (popup.ctaText) {
        const cta = document.createElement("button");
        cta.type = "button";
        cta.className = "layer-popup-cta";
        cta.textContent = popup.ctaText;
        cta.addEventListener("click", () => {
          card.remove();
          syncPopupBackdrop();
          triggerAction(popup.ctaAction || "modal:consult", cta);
        });
        body.appendChild(cta);
      }

      card.appendChild(body);

      const foot = document.createElement("div");
      foot.className = "layer-popup-foot";

      if (popup.showOncePerDay !== false) {
        const todayBtn = document.createElement("button");
        todayBtn.type = "button";
        todayBtn.textContent = "오늘 하루 보지 않기";
        todayBtn.addEventListener("click", () => {
          hideForToday(hideKey);
          card.remove();
          syncPopupBackdrop();
        });
        foot.appendChild(todayBtn);
      } else {
        foot.appendChild(document.createElement("span"));
      }

      const closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className = "layer-popup-close-strong";
      closeBtn.textContent = "닫기 ✕";
      closeBtn.addEventListener("click", () => {
        card.remove();
        syncPopupBackdrop();
      });
      foot.appendChild(closeBtn);

      card.appendChild(foot);
      root.appendChild(card);
    });
    syncPopupBackdrop();
  }

  function applyFooter(footer, phoneOverride) {
    if (!footer) return;
    const effectivePhone = phoneOverride || footer.phone || "1600-7835";
    const cleanTel = effectivePhone.replace(/[^\d+]/g, "");

    document.querySelectorAll("[data-foot]").forEach(el => {
      const key = el.getAttribute("data-foot");
      if (key === "phone") {
        el.textContent = effectivePhone;
      } else if (footer[key] !== undefined) {
        el.textContent = footer[key];
      }
    });

    document.querySelectorAll("[data-brand-name]").forEach(el => {
      if (footer.brandName) el.textContent = footer.brandName;
    });

    const footPhoneLink = document.getElementById("foot-phone-link");
    if (footPhoneLink) footPhoneLink.href = "tel:" + cleanTel;

    const consultTelLink = document.getElementById("consult-tel-link");
    if (consultTelLink) {
      consultTelLink.href = "tel:" + cleanTel;
      consultTelLink.textContent = "전화 상담 " + effectivePhone;
    }

    const emailLink = document.getElementById("foot-email-link");
    if (emailLink && footer.email) {
      emailLink.href = "mailto:" + footer.email;
    }

    const certList = document.getElementById("foot-cert-list");
    if (certList && Array.isArray(footer.certBadges)) {
      certList.replaceChildren();
      footer.certBadges.filter(Boolean).forEach(text => {
        const li = document.createElement("li");
        li.textContent = text;
        certList.appendChild(li);
      });
    }

    const snsList = document.getElementById("foot-sns-list");
    if (snsList && Array.isArray(footer.snsLinks)) {
      snsList.replaceChildren();
      footer.snsLinks.filter(item => item && item.enabled !== false && item.label).forEach(item => {
        const a = document.createElement("a");
        a.textContent = item.label;
        a.href = item.url || "#";
        if (/^https?:\/\//i.test(item.url || "")) {
          a.target = "_blank";
          a.rel = "noopener";
        }
        snsList.appendChild(a);
      });
    }

    const adminShortcut = document.getElementById("foot-admin-shortcut");
    if (adminShortcut) {
      adminShortcut.hidden = footer.showAdminShortcut === false;
    }

    const termsBody = document.getElementById("terms-dialog-body");
    if (termsBody && footer.termsText) termsBody.textContent = footer.termsText;

    const privacyBody = document.getElementById("privacy-dialog-body");
    if (privacyBody && footer.privacyText) privacyBody.textContent = footer.privacyText;
  }

  function applyLandingOverrides(landing) {
    if (!landing || !landing.overrides) return;
    const ov = landing.overrides;
    if (ov.pageTitle) document.title = ov.pageTitle;
    const headCta = document.getElementById("head-cta-btn");
    if (headCta && ov.headCtaText) headCta.textContent = ov.headCtaText;

    const consultEndTitle = document.getElementById("consult-end-title");
    if (consultEndTitle && ov.consultHeadline) {
      consultEndTitle.innerHTML = ov.consultHeadline.replace(/\n/g, "<br>");
    }
  }

  function detectClientEnv() {
    const ua = navigator.userAgent || "";
    let device = "Desktop";
    if (/ipad|tablet/i.test(ua)) device = "Tablet";
    else if (/mobi|iphone|android/i.test(ua)) device = "Mobile";

    let os = "기타";
    if (/windows/i.test(ua)) os = "Windows";
    else if (/iphone|ipad/i.test(ua)) os = "iOS";
    else if (/android/i.test(ua)) os = "Android";
    else if (/mac/i.test(ua)) os = "macOS";

    let browser = "기타";
    if (/kakaotalk/i.test(ua)) browser = "KakaoTalk";
    else if (/naver/i.test(ua)) browser = "Naver App";
    else if (/edg\//i.test(ua)) browser = "Edge";
    else if (/chrome\//i.test(ua)) browser = "Chrome";
    else if (/safari\//i.test(ua)) browser = "Safari";

    return { device, os, browser };
  }

  function classifyChannelLocal(ref, utmSource, utmMedium) {
    const s = (utmSource || "").toLowerCase();
    const m = (utmMedium || "").toLowerCase();
    const r = (ref || "").toLowerCase();
    if (s.includes("naver") || r.includes("naver.com")) return "naver";
    if (s.includes("google") || r.includes("google.")) return "google";
    if (s.includes("kakao") || s.includes("daum") || r.includes("kakao.com") || r.includes("daum.net")) return "kakao";
    if (s.includes("instagram") || s.includes("facebook") || s.includes("youtube") || m.includes("social") || r.includes("instagram.com") || r.includes("facebook.com") || r.includes("youtube.com")) return "social";
    if (!r && !s) return "direct";
    return "referral";
  }

  function getConvexHttpBase() {
    return (window.LIVON_CONVEX_URL || "").replace(/\/+$/, "");
  }
  function getConvexSiteBase() {
    return (window.LIVON_CONVEX_SITE_URL || "").replace(/\/+$/, "");
  }

  async function recordPageVisit(slug) {
    const siteUrl = getConvexSiteBase();
    if (!siteUrl) return;
    const sessionId = getSessionId();
    const params = new URLSearchParams(location.search);
    const chParam = (params.get("ch") || "").trim().toLowerCase();
    if (chParam) try { sessionStorage.setItem("livon_ad_code", chParam); } catch {}
    let savedCh = "";
    try { savedCh = sessionStorage.getItem("livon_ad_code") || ""; } catch {}
    const adCode = chParam || savedCh || undefined;
    const payload = {
      sessionId,
      visitorId: localStorage.getItem("livon_vid") || sessionId,
      landingSlug: slug === "main" ? "smartcare" : slug,
      path: location.pathname + location.search,
      referrer: document.referrer || "",
      utmSource: params.get("utm_source") || undefined,
      utmMedium: params.get("utm_medium") || undefined,
      utmCampaign: params.get("utm_campaign") || undefined,
      adCode,
      userAgent: navigator.userAgent || "",
      screenSize: `${window.screen.width}x${window.screen.height}`,
      language: navigator.language || ""
    };

    try {
      await fetch(siteUrl + "/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
    } catch {
      // Ignore network errors for analytics tracking
    }
  }

  // Expose consultation submission handler for app.js -> Integrated Convex Admin
  window.livonSubmitConsult = async function ({ name, phone, region, memo }) {
    const base = getConvexHttpBase();
    if (!base) throw new Error("서버 연결 설정을 찾을 수 없습니다.");
    const slug = getLandingSlug();
    const sessionId = getSessionId();
    const params = new URLSearchParams(location.search);

    const resp = await fetch(base + "/api/mutation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        path: "submissions:submitCareRequest",
        args: {
          name: String(name || "").trim(),
          phone: String(phone || "").trim(),
          region: String(region || "리본 AI홈케어").trim(),
          preferredStartDate: "리본 AI홈케어 설치 상담",
          message: memo ? `[리본 AI홈케어] ${memo}` : "[리본 AI홈케어] 설치 상담 신청",
          landingSlug: slug === "main" ? "smartcare" : slug,
          sessionId,
          referrer: document.referrer || "",
          utmSource: params.get("utm_source") || undefined,
          utmMedium: params.get("utm_medium") || undefined,
          utmCampaign: params.get("utm_campaign") || undefined,
          adCode: (params.get("ch") || (function(){try{return sessionStorage.getItem("livon_ad_code")||"";}catch{return "";}})()).trim().toLowerCase() || undefined,
        },
        format: "json",
      }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || data.status === "error") {
      throw new Error(data.errorMessage || "상담 접수에 실패했습니다. 잠시 후 다시 시도해 주세요.");
    }
    return { ok: true, consult: data.value };
  };

  function applyIntegratedSmartCareSettings(s) {
    if (!s) return;
    const isLegacyPriceOrKit = (val) => typeof val === "string" && (val.includes("55,000") || val.includes("8종 11대") || val.includes("8종11대"));

    applyTopBar({
      enabled: s.topBarEnabled !== false,
      badge: s.topBarBadge,
      text: isLegacyPriceOrKit(s.topBarText) ? undefined : s.topBarText,
      ctaText: s.topBarCtaText,
      ctaAction: s.topBarCtaAction || "#plans",
    }, "smartcare");

    const eyebrow = document.getElementById("hero-eyebrow");
    const title = document.getElementById("hero-title");
    const cta = document.getElementById("hero-cta-btn");
    if (eyebrow && s.heroEyebrow) eyebrow.textContent = s.heroEyebrow;
    if (title && s.heroTitle) title.innerHTML = s.heroTitle;
    if (cta && s.heroCtaText) cta.textContent = s.heroCtaText;

    const strip = document.querySelector(".launch-strip");
    if (strip && (s.stripText || s.stripPrice)) {
      const b = strip.querySelector("b");
      const price = strip.querySelector(".strip-price");
      const note = strip.querySelector("small");
      if (b && s.stripText && !isLegacyPriceOrKit(s.stripText)) b.textContent = s.stripText;
      if (price && s.stripPrice && !isLegacyPriceOrKit(s.stripPrice)) price.textContent = s.stripPrice;
      if (note && s.stripNote && !s.stripNote.includes("약정 없음")) note.textContent = s.stripNote;
    }

    if (s.consultPhone) {
      const telDigits = s.consultPhone.replace(/\D/g, "");
      document.querySelectorAll('a[href^="tel:"]').forEach((a) => {
        a.href = "tel:" + telDigits;
        if (/\d{3,4}-\d{4}/.test(a.textContent)) a.textContent = s.consultPhone;
      });
    }
    if (s.footerEmail) {
      document.querySelectorAll('a[href^="mailto:"]').forEach((a) => {
        a.href = "mailto:" + s.footerEmail;
        a.textContent = s.footerEmail;
      });
    }
  }

  async function initCmsClient() {
    const slug = getLandingSlug();
    const base = getConvexHttpBase();
    if (base) {
      try {
        const resp = await fetch(base + "/api/query", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ path: "site:getSmartCareSettings", args: {}, format: "json" }),
        });
        if (resp.ok) {
          const data = await resp.json();
          if (data.status === "success" && data.value) {
            applyIntegratedSmartCareSettings(data.value);
          }
        }
      } catch {
        // Keep built-in HTML defaults if offline
      }
    }
    if (!isEmbedModal()) {
      recordPageVisit(slug);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initCmsClient);
  } else {
    initCmsClient();
  }
})();
