/* Convex integration bridge for LivOn Care static frontend */
(() => {
  const CONVEX_URL = (window.LIVON_CONVEX_URL || "").replace(/\/+$/, "");
  const CONVEX_SITE_URL = (
    window.LIVON_CONVEX_SITE_URL ||
    CONVEX_URL.replace(".convex.cloud", ".convex.site")
  ).replace(/\/+$/, "");

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normalizeAssetUrl(url) {
    const str = String(url || "").trim();
    if (!str) return "";
    if (
      str.startsWith("http://") ||
      str.startsWith("https://") ||
      str.startsWith("/") ||
      str.startsWith("data:")
    ) {
      return str;
    }
    return "/" + str.replace(/^\.?\//, "");
  }

  // Detect active landing page slug (/l/:slug, /lp/:slug, or ?lp=:slug)
  function detectLandingSlug() {
    const path = window.location.pathname || "/";
    const match = path.match(/^\/(?:l|lp)\/([^/?#]+)/i);
    if (match && match[1]) {
      return decodeURIComponent(match[1]).trim().toLowerCase();
    }
    const params = new URLSearchParams(window.location.search);
    const lp = params.get("lp");
    if (lp && lp.trim()) {
      return lp.trim().toLowerCase();
    }
    return "main";
  }

  const ACTIVE_LANDING_SLUG = detectLandingSlug();

  // Persistent Visitor & Session Tracking State
  function getOrCreateStorageId(storage, key, prefix) {
    try {
      let existing = storage.getItem(key);
      if (!existing) {
        existing = `${prefix}_${Date.now().toString(36)}_${Math.random()
          .toString(36)
          .slice(2, 9)}`;
        storage.setItem(key, existing);
      }
      return existing;
    } catch {
      return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
    }
  }

  const trackingState = (() => {
    const visitorId = getOrCreateStorageId(localStorage, "livon_vid", "v");
    const sessionId = getOrCreateStorageId(sessionStorage, "livon_sid", "s");
    const params = new URLSearchParams(window.location.search);

    let savedMeta = {};
    try {
      savedMeta = JSON.parse(sessionStorage.getItem("livon_utm_meta") || "{}");
    } catch {
      savedMeta = {};
    }

    let extReferrer = document.referrer || "";
    if (extReferrer) {
      try {
        const refHost = new URL(extReferrer).hostname;
        if (refHost === window.location.hostname) {
          extReferrer = "";
        }
      } catch {
        // keep as is
      }
    }

    const meta = {
      referrer: extReferrer || savedMeta.referrer || "",
      utmSource: params.get("utm_source") || savedMeta.utmSource || "",
      utmMedium: params.get("utm_medium") || savedMeta.utmMedium || "",
      utmCampaign: params.get("utm_campaign") || savedMeta.utmCampaign || "",
      utmTerm: params.get("utm_term") || savedMeta.utmTerm || "",
      utmContent: params.get("utm_content") || savedMeta.utmContent || "",
      adCode: (params.get("ch") || savedMeta.adCode || "").trim().toLowerCase(),
    };

    try {
      sessionStorage.setItem("livon_utm_meta", JSON.stringify(meta));
    } catch {
      // ignore
    }

    return {
      visitorId,
      sessionId,
      landingSlug: ACTIVE_LANDING_SLUG,
      ip: "",
      ...meta,
    };
  })();

  async function callConvex(kind, path, args = {}) {
    if (!CONVEX_URL) {
      throw new Error("Convex 배포 URL이 설정되지 않았습니다.");
    }
    const response = await fetch(`${CONVEX_URL}/api/${kind}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path, args, format: "json" }),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload || payload.status !== "success") {
      throw new Error(
        payload?.errorMessage || `요청 처리 중 오류가 발생했습니다. (${response.status})`
      );
    }
    return payload.value;
  }

  const convexQuery = (path, args) => callConvex("query", path, args);
  const convexMutation = (path, args) => callConvex("mutation", path, args);

  // Track Page Visit & Client IP
  async function trackPageVisit() {
    const guardKey = `livon_tracked_${ACTIVE_LANDING_SLUG}_${window.location.pathname}`;
    try {
      const lastTs = Number(sessionStorage.getItem(guardKey) || "0");
      // Avoid duplicate rapid reload spam within 4 seconds
      if (Date.now() - lastTs < 4000) return;
      sessionStorage.setItem(guardKey, String(Date.now()));
    } catch {
      // ignore
    }

    let fallbackIp = "";
    const isLocal =
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1";
    if (isLocal) {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 1500);
        const ipRes = await fetch("https://api.ipify.org?format=json", {
          signal: ctrl.signal,
        });
        clearTimeout(timer);
        const ipJson = await ipRes.json();
        if (ipJson && ipJson.ip) fallbackIp = ipJson.ip;
      } catch {
        fallbackIp = "127.0.0.1";
      }
    }

    const payload = {
      sessionId: trackingState.sessionId,
      visitorId: trackingState.visitorId,
      clientIp: fallbackIp || undefined,
      path: window.location.pathname + window.location.search,
      landingSlug: ACTIVE_LANDING_SLUG,
      referrer: trackingState.referrer,
      utmSource: trackingState.utmSource || undefined,
      utmMedium: trackingState.utmMedium || undefined,
      utmCampaign: trackingState.utmCampaign || undefined,
      utmTerm: trackingState.utmTerm || undefined,
      utmContent: trackingState.utmContent || undefined,
      adCode: trackingState.adCode || undefined,
      userAgent: navigator.userAgent || "",
      screenSize: `${window.screen?.width || 0}x${window.screen?.height || 0}`,
      language: navigator.language || "",
    };

    try {
      if (CONVEX_SITE_URL) {
        const res = await fetch(`${CONVEX_SITE_URL}/api/track`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => null);
        if (data && data.ok) {
          if (data.ip) trackingState.ip = data.ip;
          return;
        }
      }
    } catch {
      // Fallback to direct Convex mutation below
    }

    try {
      const res = await convexMutation("admin:recordVisit", {
        sessionId: payload.sessionId,
        visitorId: payload.visitorId,
        ip: fallbackIp || "알수없음",
        path: payload.path,
        landingSlug: payload.landingSlug,
        referrer: payload.referrer,
        utmSource: payload.utmSource,
        utmMedium: payload.utmMedium,
        utmCampaign: payload.utmCampaign,
        utmTerm: payload.utmTerm,
        utmContent: payload.utmContent,
        adCode: payload.adCode,
        userAgent: payload.userAgent,
        screenSize: payload.screenSize,
        language: payload.language,
      });
      if (res && res.ip) trackingState.ip = res.ip;
    } catch (err) {
      console.warn("[analytics track warning]", err);
    }
  }

  const STATUS_LABEL = {
    pending: "신규 접수 · 상담 대기",
    consulting: "상담 진행 중",
    hold: "보류 · 재연락 예정",
    matched: "배정 · 계약 진행",
    completed: "처리 완료",
    cancelled: "취소 · 종결",
    active: "이용 가능",
    expired: "기간 만료",
    used: "이용 완료",
  };

  function upgradeBadge(html) {
    return html.replace(
      /<div class="preview-badge">[\s\S]*?<\/div>/,
      '<div class="preview-badge">Convex 실시간 연동 · 입력하신 신청·조회 내역이 안전하게 접수됩니다.</div>'
    );
  }

  ["apply", "membership", "membershiphelp", "caregiver", "partner"].forEach((key) => {
    const prev = panels[key];
    if (typeof prev === "function") {
      panels[key] = () => upgradeBadge(prev());
    }
  });

  panels.mycare = () =>
    heading(
      "MY CARE",
      "나의 돌봄을<br>한눈에 확인하세요.",
      "진행 중인 간병 신청, 돌봄 기록, 연결된 멤버십을 확인하는 나의 케어 공간입니다."
    ) +
    '<div class="preview-badge">Convex 실시간 연동 · 신청 시 입력한 이름과 연락처로 내역을 조회합니다.</div>' +
    '<form class="panel-form" data-convex-mode="mycare">' +
    field("이름", "name", "신청자 또는 가입자 이름") +
    field("휴대폰 번호", "phone", "010-0000-0000", "tel") +
    '<button class="button" type="submit">나의 케어 조회하기 <span>↗</span></button>' +
    "</form>" +
    '<div class="form-result" role="status" hidden></div>' +
    box(
      "테스트용 샘플 데이터 안내",
      "이름 <b>김리본</b>, 휴대폰 번호 <b>010-1234-5678</b>로 조회하면 샘플 멤버십 계약과 AI 간병일지를 바로 확인할 수 있습니다."
    ) +
    '<div class="panel-actions"><button class="button button-dark" data-open="membership">멤버십 혜택 확인 ↗</button><button class="button" data-open="diary">간병일지 예시 ↗</button></div>';

  const prevDiary = panels.diary;
  if (typeof prevDiary === "function") {
    panels.diary = () =>
      prevDiary() +
      '<div id="convexDiaryFeed" class="panel-box"><h3>최근 공유된 AI 간병일지 (Convex 연동)</h3><p>불러오는 중...</p></div>';
  }

  async function hydrateDiaryFeed() {
    const container = drawerContent.querySelector("#convexDiaryFeed");
    if (!container) return;
    try {
      const records = await convexQuery("care:getPublicDiaryDemo", { patientKey: "demo-ko" });
      if (!Array.isArray(records) || records.length === 0) {
        container.innerHTML =
          "<h3>최근 공유된 AI 간병일지</h3><p>등록된 공개 샘플 일지가 없습니다.</p>";
        return;
      }
      const latest = records[0];
      const timelineHtml = (latest.timeline || [])
        .map(
          (item) =>
            `<li><strong>${escapeHtml(item.time)}</strong> · ${escapeHtml(item.note)}</li>`
        )
        .join("");
      container.innerHTML = `
        <h3>${escapeHtml(latest.dateLabel)} · ${escapeHtml(latest.patientDisplayName)}</h3>
        <p><strong>${escapeHtml(latest.statusLabel)}</strong> — ${escapeHtml(latest.summary)}</p>
        <p>식사: ${escapeHtml(latest.mealStatus)} · 수면: ${escapeHtml(latest.sleepStatus)} · 활동: ${escapeHtml(latest.activityStatus)}</p>
        ${timelineHtml ? `<ul>${timelineHtml}</ul>` : ""}
      `;
    } catch (error) {
      container.innerHTML = `<h3>AI 간병일지 조회 오류</h3><p>${escapeHtml(error.message)}</p>`;
    }
  }

  if (typeof openPanel === "function") {
    const origOpenPanel = openPanel;
    window.openPanel = function (key, fromHistory = false) {
      origOpenPanel(key, fromHistory);
      if (key === "diary") {
        hydrateDiaryFeed();
      }
    };
  }

  function renderContractsHtml(contracts) {
    if (!contracts.length) {
      return `
        <strong>일치하는 멤버십 가입내역을 찾지 못했습니다.</strong><br>
        입력하신 이름과 휴대폰 번호를 다시 확인하시거나, 가입내역 확인 도움을 요청해 주세요.
        <div style="margin-top:10px"><button type="button" class="text-link" data-open="membershiphelp">가입내역 확인 도움받기 <span>↗</span></button></div>
      `;
    }
    return contracts
      .map(
        (c) => `
      <div style="padding:10px 0;border-bottom:1px solid rgba(0,0,0,.08)">
        <strong>${escapeHtml(c.productName)}</strong> (${escapeHtml(c.partnerName)})<br>
        <span>상태: ${escapeHtml(STATUS_LABEL[c.status] || c.status)} · 대상자: ${escapeHtml(c.beneficiaryName)}</span><br>
        <span>유효기간: ${escapeHtml(c.validFrom)} ~ ${escapeHtml(c.validUntil)} · 잔여 ${escapeHtml(c.remainingUses)}회 (1회 최대 ${escapeHtml(c.maxDaysPerUse)}일)</span><br>
        <span>포함 혜택: ${escapeHtml((c.benefits || []).join(", "))}</span>
      </div>`
      )
      .join("");
  }

  function renderMyCareHtml(data) {
    const reqs = data.careRequests || [];
    const contracts = data.contracts || [];
    const diaries = data.diaries || [];

    if (!reqs.length && !contracts.length && !diaries.length) {
      return "<strong>조회된 케어 내역이 없습니다.</strong><br>간병 신청을 먼저 진행하시거나, 샘플 데이터(김리본 / 010-1234-5678)로 테스트해 보세요.";
    }

    const parts = [];
    if (reqs.length) {
      parts.push(
        `<strong>간병 신청 내역 (${reqs.length}건)</strong>` +
          reqs
            .map(
              (r) =>
                `<div style="margin-top:6px">• [${escapeHtml(r.requestCode)}] ${escapeHtml(r.region)} · 희망일 ${escapeHtml(r.preferredStartDate)} (${escapeHtml(STATUS_LABEL[r.status] || r.status)})</div>`
            )
            .join("")
      );
    }
    if (contracts.length) {
      parts.push(
        `<div style="margin-top:12px"><strong>연결된 멤버십 (${contracts.length}건)</strong>${renderContractsHtml(contracts)}</div>`
      );
    }
    if (diaries.length) {
      parts.push(
        `<div style="margin-top:12px"><strong>AI 간병일지 (${diaries.length}건)</strong>` +
          diaries
            .map(
              (d) =>
                `<div style="margin-top:6px">• ${escapeHtml(d.dateLabel)} (${escapeHtml(d.patientDisplayName)}): ${escapeHtml(d.summary)}</div>`
            )
            .join("") +
          `</div>`
      );
    }
    return parts.join("");
  }

  function buildSubmissionTrackingArgs() {
    return {
      landingSlug: trackingState.landingSlug || "main",
      referrer: trackingState.referrer || undefined,
      utmSource: trackingState.utmSource || undefined,
      utmMedium: trackingState.utmMedium || undefined,
      utmCampaign: trackingState.utmCampaign || undefined,
      adCode: trackingState.adCode || undefined,
      ip: trackingState.ip || undefined,
      sessionId: trackingState.sessionId || undefined,
    };
  }

  // Intercept .panel-form submit in capture phase
  document.addEventListener(
    "submit",
    async (e) => {
      const formEl = e.target;
      if (!formEl.matches(".panel-form")) return;
      e.preventDefault();
      e.stopImmediatePropagation();

      const panelKey = drawer?.dataset?.panel || formEl.dataset.convexMode;
      const result = drawerContent.querySelector(".form-result");
      const submitBtn = formEl.querySelector('button[type="submit"]');
      const originalBtnHtml = submitBtn ? submitBtn.innerHTML : "";
      const fd = new FormData(formEl);
      const val = (k) => String(fd.get(k) || "").trim();
      const metaArgs = buildSubmissionTrackingArgs();

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "처리 중...";
      }
      if (result) {
        result.hidden = false;
        result.textContent = "서버와 통신하고 있습니다...";
      }

      try {
        let html = "";
        if (panelKey === "apply") {
          const res = await convexMutation("submissions:submitCareRequest", {
            name: val("name"),
            phone: val("phone"),
            region: val("region"),
            preferredStartDate: val("date"),
            message: val("message") || undefined,
            ...metaArgs,
          });
          html = `<strong>간병 신청이 정상 접수되었습니다.</strong><br>접수번호: <b>${escapeHtml(res.requestCode)}</b> (${escapeHtml(STATUS_LABEL[res.status] || res.status)})<br>담당자가 확인 후 입력하신 연락처로 상담 안내를 드립니다.`;
          formEl.reset();
        } else if (panelKey === "careregister") {
          const relation =
            val("relation") === "기타"
              ? `기타(${val("relationOther")})`
              : val("relation");
          const res = await convexMutation("submissions:submitCareRegistration", {
            receiverName: val("receiverName"),
            receiverGender: val("receiverGender") || "남",
            receiverPhone: val("receiverPhone"),
            patientName: val("patientName"),
            patientPhone: val("patientPhone"),
            relation,
            accidentType: val("accidentType") || "질병",
            applyType: val("applyType") || "재택",
            hospitalName: val("hospitalName") || undefined,
            hospitalRoom: val("hospitalRoom") || undefined,
            baseAddress: val("baseAddress") || undefined,
            detailAddress: val("detailAddress") || "",
            startDate: val("startDate"),
            expectedDays: val("expectedDays"),
            accidentDetail: val("accidentDetail"),
            mobility: val("mobility") || "예",
            accidentDate: val("accidentDate") || undefined,
            customerNotes: val("customerNotes") || undefined,
            privacyAgreed: Boolean(formEl.querySelector("#crPrivacyAgree")?.checked),
          });
          html = `<strong>간병 등록이 정상 접수되었습니다.</strong><br>등록번호: <b>${escapeHtml(res.registrationCode)}</b> (${escapeHtml(STATUS_LABEL[res.status] || res.status)})<br>관리자 콘솔의 ‘간병등록관리’에서 확인·관리하실 수 있습니다.`;
          formEl.reset();
          const otherWrap = document.getElementById("crRelationOtherWrap");
          if (otherWrap) otherWrap.hidden = true;
          const crDetail = formEl.querySelector("#crDetailAddress");
          if (crDetail) {
            crDetail.hidden = false;
            crDetail.required = true;
          }
          const crHospWrap = formEl.querySelector("#crHospitalWrap");
          if (crHospWrap) crHospWrap.hidden = true;
          const crHospRoom = formEl.querySelector("#crHospitalRoom");
          if (crHospRoom) crHospRoom.required = false;
          if (result) {
            result.innerHTML = html;
            result.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }
          alert(`간병 등록이 정상 접수되었습니다.\n등록번호: ${res.registrationCode}`);
          return;
        } else if (panelKey === "membership") {
          const name = val("name");
          const phone = val("phone");
          let loggedIn = null;
          try {
            const loginRes = await convexMutation("memberships:loginMember", {
              name,
              phone,
            });
            if (loginRes && loginRes.token) {
              loggedIn = loginRes;
            }
          } catch (_) {
            loggedIn = null;
          }

          if (loggedIn && window.LivonPortal?.openMyPageWithToken) {
            if (typeof window.closePanel === "function") {
              window.closePanel();
            } else if (drawer && drawer.open) {
              drawer.close();
            }
            await window.LivonPortal.openMyPageWithToken(
              loggedIn.token,
              loggedIn.member?.serviceType
            );
            return;
          }

          const contracts = await convexQuery("care:lookupMembership", {
            name,
            phone,
          });
          html = renderContractsHtml(contracts || []);
        } else if (panelKey === "membershiphelp") {
          const res = await convexMutation("submissions:submitMembershipHelp", {
            name: val("name"),
            phone: val("phone"),
            message: val("message"),
            ...metaArgs,
          });
          html = `<strong>가입내역 확인 요청이 접수되었습니다.</strong><br>접수번호: <b>${escapeHtml(res.requestCode)}</b><br>확인 후 연락드리겠습니다.`;
          formEl.reset();
        } else if (panelKey === "caregiver") {
          const res = await convexMutation("submissions:submitCaregiverApplication", {
            name: val("name"),
            phone: val("phone"),
            region: val("region"),
            experience: val("experience"),
            availableStart: val("start"),
            ...metaArgs,
          });
          html = `<strong>간병인 지원이 정상 접수되었습니다.</strong><br>접수번호: <b>${escapeHtml(res.requestCode)}</b><br>심사 및 등록 안내를 위해 담당자가 연락드리겠습니다.`;
          formEl.reset();
        } else if (panelKey === "partner") {
          const res = await convexMutation("submissions:submitPartnerInquiry", {
            company: val("company"),
            contactName: val("name"),
            phone: val("phone"),
            email: val("email"),
            partnershipType: val("type"),
            message: val("message"),
            ...metaArgs,
          });
          html = `<strong>기업·기관 제휴문의가 정상 접수되었습니다.</strong><br>접수번호: <b>${escapeHtml(res.requestCode)}</b><br>분야별 담당자가 검토 후 회신드리겠습니다.`;
          formEl.reset();
        } else if (panelKey === "mycare") {
          const data = await convexQuery("care:lookupMyCare", {
            name: val("name") || undefined,
            phone: val("phone"),
          });
          html = renderMyCareHtml(data || {});
        } else {
          html = "<strong>처리가 완료되었습니다.</strong>";
        }

        if (result) {
          result.innerHTML = html;
          result.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      } catch (error) {
        if (result) {
          result.innerHTML = `<strong>요청을 처리하지 못했습니다.</strong><br>${escapeHtml(error.message)}`;
          result.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = originalBtnHtml;
        }
      }
    },
    true
  );

  // Helper to execute target link/action ("open:apply", "#services", "https://...")
  function executeTargetAction(targetRaw) {
    const target = String(targetRaw || "").trim();
    if (!target) return;
    if (target.startsWith("open:")) {
      const panelKey = target.slice(5).trim();
      if (panelKey && typeof window.openPanel === "function") {
        window.openPanel(panelKey);
      }
      return;
    }
    if (target.startsWith("#")) {
      document.querySelector(target)?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    if (panels && typeof panels[target] === "function" && !target.includes("/") && !target.includes(".")) {
      window.openPanel(target);
      return;
    }
    window.open(target, "_blank", "noopener,noreferrer");
  }

  // ── Apply Top Thin Horizontal Ribbon Banner ──
  function applyTopRibbonBanner(banner) {
    const el = document.getElementById("topRibbonBanner");
    if (!el) return;

    const hideKey = `livon_hide_banner_${ACTIVE_LANDING_SLUG}`;
    try {
      const hideUntil = Number(localStorage.getItem(hideKey) || "0");
      if (hideUntil > Date.now()) {
        el.hidden = true;
        document.body.classList.remove("has-top-banner");
        document.documentElement.style.setProperty("--top-banner-h", "0px");
        return;
      }
    } catch {
      // ignore
    }

    if (!banner || !banner.isVisibleNow || !banner.message) {
      el.hidden = true;
      document.body.classList.remove("has-top-banner");
      document.documentElement.style.setProperty("--top-banner-h", "0px");
      return;
    }

    el.style.background = banner.bgColor || "#253930";
    el.style.color = banner.textColor || "#f7f6f2";

    const badgeHtml = banner.badgeText
      ? `<span class="top-ribbon-badge">${escapeHtml(banner.badgeText)}</span>`
      : "";
    const ctaHtml =
      banner.linkText && banner.linkTarget
        ? `<button type="button" class="top-ribbon-cta" data-ribbon-target="${escapeHtml(
            banner.linkTarget
          )}">${escapeHtml(banner.linkText)} <span>↗</span></button>`
        : "";
    const dismissHtml =
      banner.dismissible !== false
        ? `<div class="top-ribbon-actions">
             <button type="button" class="top-ribbon-hide-day" data-ribbon-hide="day">오늘 하루 열지 않기</button>
             <button type="button" class="top-ribbon-close" data-ribbon-hide="once" aria-label="상단 배너 닫기">×</button>
           </div>`
        : "";

    el.innerHTML = `
      <div class="top-ribbon-inner">
        <div class="top-ribbon-main">
          ${badgeHtml}
          <span class="top-ribbon-msg">${escapeHtml(banner.message)}</span>
          ${ctaHtml}
        </div>
        ${dismissHtml}
      </div>
    `;
    el.hidden = false;
    document.body.classList.add("has-top-banner");

    const syncBannerHeight = () => {
      if (el.hidden) {
        document.documentElement.style.setProperty("--top-banner-h", "0px");
      } else {
        document.documentElement.style.setProperty("--top-banner-h", `${el.offsetHeight}px`);
      }
    };
    syncBannerHeight();
    window.addEventListener("resize", syncBannerHeight, { passive: true });

    el.onclick = (e) => {
      const ctaBtn = e.target.closest("[data-ribbon-target]");
      if (ctaBtn) {
        executeTargetAction(ctaBtn.dataset.ribbonTarget);
        return;
      }
      const hideBtn = e.target.closest("[data-ribbon-hide]");
      if (hideBtn) {
        if (hideBtn.dataset.ribbonHide === "day") {
          try {
            localStorage.setItem(hideKey, String(Date.now() + 24 * 60 * 60 * 1000));
          } catch {
            // ignore
          }
        }
        el.hidden = true;
        document.body.classList.remove("has-top-banner");
        document.documentElement.style.setProperty("--top-banner-h", "0px");
      }
    };
  }

  // ── Apply Hero Section Settings ──
  function applyHeroSettings(hero) {
    if (!hero) return;
    const heroSection = document.getElementById("home");
    const bgImgEl = document.getElementById("heroBgImage");
    const bgVidEl = document.getElementById("heroBgVideo");
    const shadeEl = document.getElementById("heroShade");
    const eyebrowEl = document.getElementById("heroEyebrowText");
    const titleEl = document.getElementById("heroTitle");
    const descEl = document.getElementById("heroDesc");
    const priBtn = document.getElementById("heroPrimaryBtn");
    const priBtnLabel = document.getElementById("heroPrimaryBtnLabel");
    const secBtn = document.getElementById("heroSecondaryBtn");
    const secBtnLabel = document.getElementById("heroSecondaryBtnLabel");
    const motionBtn = document.getElementById("motionToggle");

    if (!heroSection) return;

    const posX = Number.isFinite(Number(hero.bgPositionX)) ? Number(hero.bgPositionX) : 68;
    const posY = Number.isFinite(Number(hero.bgPositionY)) ? Number(hero.bgPositionY) : 52;

    if (hero.bgType === "video" && hero.bgVideoUrl) {
      if (bgImgEl) bgImgEl.style.display = "none";
      if (bgVidEl) {
        const videoSrc = normalizeAssetUrl(hero.bgVideoUrl);
        if (bgVidEl.src !== videoSrc) bgVidEl.src = videoSrc;
        bgVidEl.style.objectPosition = `${posX}% ${posY}%`;
        bgVidEl.hidden = false;
        if (hero.enableMotion === false) {
          bgVidEl.pause();
        } else {
          bgVidEl.play().catch(() => {});
        }
      }
    } else if (hero.bgType === "color") {
      if (bgVidEl) {
        bgVidEl.pause();
        bgVidEl.hidden = true;
      }
      if (bgImgEl) {
        bgImgEl.style.display = "block";
        bgImgEl.style.background = hero.bgColor || "#3f4739";
      }
    } else {
      if (bgVidEl) {
        bgVidEl.pause();
        bgVidEl.hidden = true;
      }
      if (bgImgEl) {
        const imgUrl = normalizeAssetUrl(hero.bgImageUrl || "/assets/hero.webp");
        bgImgEl.style.display = "block";
        bgImgEl.style.backgroundImage = `url('${imgUrl.replace(/'/g, "\\'")}')`;
        bgImgEl.style.backgroundPosition = `${posX}% ${posY}%`;
        bgImgEl.style.backgroundSize = "cover";
        bgImgEl.style.transformOrigin = `${posX}% ${posY}%`;
      }
    }

    if (shadeEl && hero.overlayOpacity !== undefined) {
      const alpha = Math.min(0.92, Math.max(0, Number(hero.overlayOpacity) / 100));
      const midAlpha = (alpha * 0.62).toFixed(2);
      const edgeAlpha = (alpha * 0.14).toFixed(2);
      shadeEl.style.background = `linear-gradient(90deg, rgba(13,25,18,${alpha.toFixed(
        2
      )}) 0%, rgba(18,29,21,${midAlpha}) 45%, rgba(15,25,20,${edgeAlpha}) 100%), linear-gradient(0deg, rgba(23,36,28,${(
        alpha * 0.72
      ).toFixed(2)}), transparent 32%, transparent 70%, rgba(19,32,24,0.22))`;
    }

    const paused = hero.enableMotion === false;
    heroSection.classList.toggle("paused", paused);
    if (motionBtn && motionBtn.firstElementChild) {
      motionBtn.firstElementChild.textContent = paused ? "▷" : "Ⅱ";
      motionBtn.setAttribute(
        "aria-label",
        paused ? "배경 움직임 재생" : "배경 움직임 일시정지"
      );
    }

    if (eyebrowEl && hero.eyebrow !== undefined) eyebrowEl.textContent = hero.eyebrow;
    if (titleEl && hero.titleHtml) titleEl.innerHTML = hero.titleHtml;
    if (descEl && hero.descriptionHtml) descEl.innerHTML = hero.descriptionHtml;

    if (priBtn && priBtnLabel) {
      if (hero.primaryBtnText) priBtnLabel.textContent = hero.primaryBtnText;
      if (hero.primaryBtnTarget) {
        const t = hero.primaryBtnTarget.replace(/^open:/, "");
        priBtn.setAttribute("data-open", t);
      }
    }
    if (secBtn && secBtnLabel) {
      if (hero.secondaryBtnText && !String(hero.secondaryBtnText).includes("멤버십")) {
        secBtnLabel.textContent = hero.secondaryBtnText;
        if (hero.secondaryBtnTarget) {
          const t = hero.secondaryBtnTarget.replace(/^open:/, "");
          secBtn.setAttribute("data-open", t);
        }
      }
    }
  }

  // Sync video pause/play when motionToggle is clicked
  document.getElementById("motionToggle")?.addEventListener("click", () => {
    const heroSection = document.getElementById("home");
    const vid = document.getElementById("heroBgVideo");
    if (vid && !vid.hidden) {
      if (heroSection?.classList.contains("paused")) vid.pause();
      else vid.play().catch(() => {});
    }
  });

  // ── Apply Layer Popups ──
  function applyPopups(popups) {
    const container = document.getElementById("sitePopupLayer");
    if (!container) return;

    const visibleList = (popups || []).filter((p) => {
      try {
        const until = Number(localStorage.getItem(`livon_popup_hide_${p._id}`) || "0");
        if (until > Date.now()) return false;
      } catch {
        // ignore
      }
      return true;
    });

    if (!visibleList.length) {
      container.innerHTML = "";
      return;
    }

    const groups = {
      center: [],
      "bottom-left": [],
      "bottom-right": [],
      "top-left": [],
    };

    for (const p of visibleList) {
      const pos = groups[p.position] ? p.position : "bottom-left";
      groups[pos].push(p);
    }

    const renderPopupCard = (p) => {
      const imgUrl = p.imageUrl ? normalizeAssetUrl(p.imageUrl) : "";
      const dismissHours = Number(p.dismissHours) || 24;
      const dismissLabel =
        dismissHours === 24 ? "오늘 하루 보지 않기" : `${dismissHours}시간 동안 보지 않기`;
      return `
        <article class="site-popup-card ${
          p.theme === "dark" ? "theme-dark" : ""
        }" data-popup-id="${escapeHtml(p._id)}" data-dismiss-hours="${dismissHours}" style="width:${
        p.width || 380
      }px">
          ${
            imgUrl
              ? `<div class="site-popup-media"><img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(
                  p.title
                )}"></div>`
              : ""
          }
          <div class="site-popup-body">
            ${
              p.subtitle
                ? `<span class="site-popup-sub">${escapeHtml(p.subtitle)}</span>`
                : ""
            }
            <h3 class="site-popup-title">${escapeHtml(p.title)}</h3>
            ${p.bodyHtml ? `<div class="site-popup-content">${p.bodyHtml}</div>` : ""}
            ${
              p.linkUrl
                ? `<button type="button" class="site-popup-cta" data-popup-target="${escapeHtml(
                    p.linkUrl
                  )}">${escapeHtml(p.linkLabel || "자세히 보기")} <span>↗</span></button>`
                : ""
            }
          </div>
          <div class="site-popup-foot">
            <button type="button" data-popup-dismiss="timed">${escapeHtml(
              dismissLabel
            )}</button>
            <button type="button" data-popup-dismiss="close">닫기 ×</button>
          </div>
        </article>
      `;
    };

    let html = "";
    if (groups.center.length > 0) {
      html += `<div class="site-popup-backdrop" data-popup-backdrop></div>`;
    }
    for (const [pos, items] of Object.entries(groups)) {
      if (!items.length) continue;
      html += `<div class="site-popup-stack pos-${pos}">${items
        .map(renderPopupCard)
        .join("")}</div>`;
    }
    container.innerHTML = html;

    const refreshBackdrop = () => {
      const centerCards = container.querySelectorAll(".pos-center .site-popup-card");
      if (centerCards.length === 0) {
        container.querySelector("[data-popup-backdrop]")?.remove();
      }
    };

    container.onclick = (e) => {
      if (e.target.matches("[data-popup-backdrop]")) {
        container.querySelector(".pos-center")?.remove();
        e.target.remove();
        return;
      }
      const cta = e.target.closest("[data-popup-target]");
      if (cta) {
        const card = cta.closest(".site-popup-card");
        executeTargetAction(cta.dataset.popupTarget);
        card?.remove();
        refreshBackdrop();
        return;
      }
      const dismissBtn = e.target.closest("[data-popup-dismiss]");
      if (dismissBtn) {
        const card = dismissBtn.closest(".site-popup-card");
        if (!card) return;
        if (dismissBtn.dataset.popupDismiss === "timed") {
          const hrs = Number(card.dataset.dismissHours || "24");
          try {
            localStorage.setItem(
              `livon_popup_hide_${card.dataset.popupId}`,
              String(Date.now() + hrs * 60 * 60 * 1000)
            );
          } catch {
            // ignore
          }
        }
        card.remove();
        refreshBackdrop();
      }
    };
  }

  // ── Apply Footer Settings ──
  function applyFooterSettings(footer) {
    if (!footer) return;

    const logoEl = document.getElementById("footerBrandLogo");
    const sloganEl = document.getElementById("footerSlogan");
    const descEl = document.getElementById("footerBrandDesc");
    const socialsEl = document.getElementById("footerSocials");
    const csTitleEl = document.getElementById("footerCsTitle");
    const csPhoneEl = document.getElementById("footerCsPhone");
    const csHoursEl = document.getElementById("footerCsHours");
    const csNoteEl = document.getElementById("footerCsNote");
    const csCtaEl = document.getElementById("footerCsCta");
    const navColsEl = document.getElementById("footerNavColumns");
    const legalMetaEl = document.getElementById("footerLegalMeta");
    const adminShortcutEl = document.getElementById("footerAdminShortcut");
    const adminLabelEl = document.getElementById("footerAdminLabel");

    if (logoEl && footer.brandLogoUrl) logoEl.src = normalizeAssetUrl(footer.brandLogoUrl);
    if (sloganEl && footer.slogan !== undefined) sloganEl.textContent = footer.slogan;
    if (descEl && footer.brandDescription !== undefined)
      descEl.textContent = footer.brandDescription;

    if (socialsEl && Array.isArray(footer.socialLinks)) {
      const activeSocials = footer.socialLinks.filter((s) => s.isActive && s.url);
      if (activeSocials.length) {
        socialsEl.innerHTML = activeSocials
          .map(
            (s) =>
              `<a class="footer-social-pill" href="${escapeHtml(
                s.url
              )}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.label)} <span>↗</span></a>`
          )
          .join("");
        socialsEl.hidden = false;
      } else {
        socialsEl.hidden = true;
      }
    }

    if (csTitleEl && footer.csTitle) {
      csTitleEl.textContent = `CUSTOMER CARE CENTER · ${footer.csTitle}`;
    }
    if (csPhoneEl && footer.csPhone) {
      csPhoneEl.textContent = footer.csPhone;
      csPhoneEl.href = `tel:${footer.csPhone.replace(/[^0-9+]/g, "")}`;
    }
    if (csHoursEl && footer.csHours !== undefined) csHoursEl.textContent = footer.csHours;
    if (csNoteEl && footer.csHolidayNote !== undefined)
      csNoteEl.textContent = footer.csHolidayNote;

    if (csCtaEl) {
      if (footer.csCtaText) {
        csCtaEl.innerHTML = `${escapeHtml(footer.csCtaText)} <span>↗</span>`;
      }
      if (footer.csCtaTarget) {
        const raw = String(footer.csCtaTarget);
        if (raw.startsWith("open:")) {
          csCtaEl.setAttribute("data-open", raw.slice(5));
          csCtaEl.onclick = null;
        } else if (!raw.includes("/") && !raw.startsWith("#")) {
          csCtaEl.setAttribute("data-open", raw);
          csCtaEl.onclick = null;
        } else {
          csCtaEl.removeAttribute("data-open");
          csCtaEl.onclick = () => executeTargetAction(raw);
        }
      }
    }

    if (navColsEl && Array.isArray(footer.columns) && footer.columns.length) {
      navColsEl.innerHTML = footer.columns
        .map((col) => {
          const colTitle = String(col.title || "").replace(/멤버십\s*·\s*케어/, "돌봄 · 나의 케어").replace(/멤버십/g, "돌봄");
          const filteredLinks = (col.links || []).filter((lnk) => !String(lnk.label || "").includes("멤버십"));
          const itemsHtml = filteredLinks
            .map((lnk) => {
              const t = String(lnk.target || "").trim();
              if (t.startsWith("open:")) {
                return `<li><button type="button" data-open="${escapeHtml(
                  t.slice(5)
                )}">${escapeHtml(lnk.label)}</button></li>`;
              }
              if (t.startsWith("#")) {
                return `<li><a href="${escapeHtml(t)}">${escapeHtml(lnk.label)}</a></li>`;
              }
              if (t && !t.includes("/") && !t.includes(".")) {
                return `<li><button type="button" data-open="${escapeHtml(t)}">${escapeHtml(
                  lnk.label
                )}</button></li>`;
              }
              return `<li><a href="${escapeHtml(
                t || "#"
              )}" target="_blank" rel="noopener noreferrer">${escapeHtml(lnk.label)}</a></li>`;
            })
            .join("");
          return `<div class="footer-nav-col"><h4>${escapeHtml(
            colTitle
          )}</h4><ul>${itemsHtml}</ul></div>`;
        })
        .join("");
    }

    if (legalMetaEl) {
      const row1Parts = [];
      if (footer.companyName)
        row1Parts.push(`<span><b>상호명</b> ${escapeHtml(footer.companyName)}</span>`);
      if (footer.ceoName)
        row1Parts.push(`<span><b>대표자</b> ${escapeHtml(footer.ceoName)}</span>`);
      if (footer.bizRegNo)
        row1Parts.push(`<span><b>사업자등록번호</b> ${escapeHtml(footer.bizRegNo)}</span>`);
      if (footer.telecomSalesNo)
        row1Parts.push(
          `<span><b>통신판매업신고</b> ${escapeHtml(footer.telecomSalesNo)}</span>`
        );

      const row3Parts = [];
      if (footer.tel) row3Parts.push(`<span><b>대표번호</b> ${escapeHtml(footer.tel)}</span>`);
      if (footer.fax) row3Parts.push(`<span><b>FAX</b> ${escapeHtml(footer.fax)}</span>`);
      if (footer.email)
        row3Parts.push(`<span><b>E-mail</b> ${escapeHtml(footer.email)}</span>`);
      if (footer.privacyOfficer)
        row3Parts.push(
          `<span><b>개인정보보호책임자</b> ${escapeHtml(footer.privacyOfficer)}</span>`
        );

      legalMetaEl.innerHTML = `
        ${
          row1Parts.length
            ? `<div class="footer-meta-row">${row1Parts.join(
                '<i class="meta-sep"></i>'
              )}</div>`
            : ""
        }
        ${
          footer.address
            ? `<div class="footer-meta-row"><span><b>주소</b> ${escapeHtml(
                footer.address
              )}</span></div>`
            : ""
        }
        ${
          row3Parts.length
            ? `<div class="footer-meta-row">${row3Parts.join(
                '<i class="meta-sep"></i>'
              )}</div>`
            : ""
        }
        <small class="footer-copyright">${escapeHtml(
          footer.copyright || "© LivOn Care. All rights reserved."
        )}</small>
      `;
    }

    if (adminShortcutEl) {
      adminShortcutEl.hidden = footer.showAdminLink === false;
      if (adminLabelEl && footer.adminLinkLabel) {
        adminLabelEl.textContent = footer.adminLinkLabel;
      }
    }

    if (footer.privacyHtml && typeof panels === "object") {
      panels.privacy = () =>
        heading(
          "PRIVACY POLICY",
          "개인정보처리방침",
          "LivOn Care는 이용자의 개인정보를 소중히 보호합니다."
        ) + `<div class="article-body">${footer.privacyHtml}</div>`;
    }
    if (footer.termsHtml && typeof panels === "object") {
      panels.terms = () =>
        heading(
          "TERMS OF SERVICE",
          "서비스 이용약관",
          "LivOn Care 공식 웹사이트 및 케어 서비스 이용 안내입니다."
        ) + `<div class="article-body">${footer.termsHtml}</div>`;
    }
  }

  // ── Apply Cloned Landing Page Visibility & SEO ──
  function applyLandingPageInfo(lp) {
    if (!lp) return;
    if (lp.metaTitle) {
      document.title = lp.metaTitle;
    }
    if (lp.metaDescription) {
      const descMeta = document.querySelector('meta[name="description"]');
      if (descMeta) descMeta.setAttribute("content", lp.metaDescription);
    }
    if (lp.sectionVisibility && typeof lp.sectionVisibility === "object") {
      document.querySelectorAll("[data-section-key]").forEach((sec) => {
        const key = sec.getAttribute("data-section-key");
        if (key && lp.sectionVisibility[key] === false) {
          sec.hidden = true;
        } else {
          sec.hidden = false;
        }
      });
    }
  }

  // Hydrate all site content from Convex
  async function hydrateSiteContentFromConvex() {
    try {
      const content = await convexQuery("site:getSiteContent", {
        landingSlug: ACTIVE_LANDING_SLUG,
      });
      if (!content) return;

      applyLandingPageInfo(content.landingPage);
      applyTopRibbonBanner(content.topBanner);
      applyHeroSettings(content.heroSettings);
      applyFooterSettings(content.footerSettings);
      applyPopups(content.popups);

      // 1. Membership Products
      if (Array.isArray(content.membershipProducts)) {
        const products = content.membershipProducts
          .filter((p) => p && p.code !== "03")
          .map((p) => {
          if (
            p.code === "01" &&
            (p.href === "https://livon-members.vercel.app/" ||
              p.href === "https://livon-members.vercel.app" ||
              p.href === "/members/lifecare")
          ) {
            return {
              ...p,
              title: "LivOn Care 멤버십 라이프케어 160/320",
              href: "/lifecare",
            };
          }
          if (p.code === "02" && p.href === "/members/care-plus") {
            return {
              ...p,
              href: "/care-plus",
            };
          }
          if (p.code === "02" && !p.isLive && p.title === "커밍 순") {
            return {
              ...p,
              categoryLabel: "CARE PLUS MEMBERSHIP",
              title: "LivOn Care 멤버십 케어PLUS 3/6/9",
              description:
                "최장 7·15·30일 전문 간병인 지원과 평상시·가족·주요질병 건강관리 3종 혜택을 결합한 멤버십입니다.",
              imageAlt: "LivOn Care 멤버십 케어PLUS 3/6/9",
              badgeText: "제휴전용",
              isLive: true,
              href: "/care-plus",
              tags: ["간병인 지원", "건강관리 3종", "LITE·SPECIAL·PREMIUM"],
              footLabel: "상품 자세히 보기",
              footIcon: "↗",
            };
          }
          if (p.code === "03") {
            return {
              ...p,
              categoryLabel: "SMART CARE MEMBERSHIP",
              title: "LivOn Care 스마트케어",
              description:
                "부모님 댁 생활 알림부터 말벗 통화·119 연결까지, 시니어 안심 돌봄 서비스입니다.",
              image:
                "https://res.cloudinary.com/lyjyvy54/image/upload/v1796616732/%EB%A6%AC%EB%B3%B8_%EC%8A%A4%EB%A7%88%ED%8A%B8_%EC%BC%80%EC%96%B4_%EA%B8%B0%EA%B8%B0%EC%99%80_%EC%84%BC%EC%84%9C_qiu9kp.png",
              imageAlt: "LivOn Care 스마트케어",
              badgeText: "이용 가능",
              isLive: true,
              href: "https://livonsmartcare.vercel.app/",
              tags: ["생활 알림", "말벗 통화", "119 연결", "시니어 안심케어"],
              footLabel: "상품 자세히 보기",
              footIcon: "↗",
            };
          }
          if (p.code === "02") {
            return {
              ...p,
              badgeText: "제휴전용",
              title: typeof p.title === "string" ? p.title.replace(/간병PLUS/g, "케어PLUS") : p.title,
              imageAlt: (p.imageAlt || "").replace(/간병PLUS/g, "케어PLUS"),
            };
          }
          return p;
        });
        const grid = document.querySelector("#membership-products .product-grid");
        if (grid) {
          grid.innerHTML = products.length
            ? products
                .map((p) => {
                  const tagHtml = (p.tags || [])
                    .map((t) => `<span>${escapeHtml(t)}</span>`)
                    .join("");
                  const imgSrc = normalizeAssetUrl(p.image);
                  const inner = `
                    <div class="product-card-media">
                      <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(p.imageAlt)}" loading="lazy">
                      <span class="product-index">${escapeHtml(p.code)}</span>
                      <span class="product-badge ${p.isLive ? "is-live" : ""}">${escapeHtml(p.badgeText)}</span>
                    </div>
                    <div class="product-card-body">
                      <small>${escapeHtml(p.categoryLabel)}</small>
                      <h4>${escapeHtml(p.title)}</h4>
                      <p>${escapeHtml(p.description)}</p>
                      ${tagHtml ? `<div class="product-tags">${tagHtml}</div>` : ""}
                    </div>
                    <div class="product-card-foot">
                      <span>${escapeHtml(p.footLabel)}</span><b>${escapeHtml(p.footIcon)}</b>
                    </div>`;
                  const targetHref =
                    p.href === "https://livon-members.vercel.app/" ||
                    p.href === "https://livon-members.vercel.app" ||
                    p.href === "/members/lifecare"
                      ? "/lifecare"
                      : p.href === "https://livon-members.vercel.app/2" ||
                          p.href === "/members/care-plus"
                        ? "/care-plus"
                        : p.href;
                  return p.isLive && targetHref
                    ? `<a class="product-card is-active" href="${escapeHtml(targetHref)}" target="_blank" rel="noopener noreferrer">${inner}</a>`
                    : `<div class="product-card is-soon" aria-disabled="true">${inner}</div>`;
                })
                .join("")
            : '<div class="empty-state"><h3>등록된 멤버십 상품이 없습니다.</h3><p>Convex 서버에서 상품을 등록하면 이곳에 표시됩니다.</p></div>';
        }

        panels.membershipproducts = () =>
          heading(
            "MEMBERSHIP PRODUCTS",
            "일상에 맞춰 선택하는<br><em>LivOn Care 멤버십.</em>",
            "필요한 돌봄과 라이프케어 혜택을 담은 멤버십 상품 라인업입니다."
          ) +
          `<div class="modal-product-list">${
            products.length
              ? products
                  .map((p) => {
                    const tagHtml = (p.tags || [])
                      .map((t) => `<span>${escapeHtml(t)}</span>`)
                      .join("");
                    const imgSrc = normalizeAssetUrl(p.image);
                    const inner = `
                      <div class="modal-product-media">
                        <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(p.imageAlt)}">
                        <span class="modal-product-badge ${p.isLive ? "is-live" : ""}">${escapeHtml(p.badgeText)}</span>
                      </div>
                      <div class="modal-product-info">
                        <small>${escapeHtml(p.code)} · ${escapeHtml(p.categoryLabel)}</small>
                        <h3>${escapeHtml(p.title)}</h3>
                        <p>${escapeHtml(p.description)}</p>
                        ${tagHtml ? `<div class="modal-product-tags">${tagHtml}</div>` : ""}
                        <div class="modal-product-foot"><span>${escapeHtml(p.footLabel)}</span><b>${escapeHtml(p.footIcon)}</b></div>
                      </div>`;
                    const targetHref =
                      p.href === "https://livon-members.vercel.app/" ||
                      p.href === "https://livon-members.vercel.app" ||
                      p.href === "/members/lifecare"
                        ? "/lifecare"
                        : p.href === "https://livon-members.vercel.app/2" ||
                            p.href === "/members/care-plus"
                          ? "/care-plus"
                          : p.href;
                    return p.isLive && targetHref
                      ? `<a class="modal-product-card is-active" href="${escapeHtml(targetHref)}" target="_blank" rel="noopener noreferrer">${inner}</a>`
                      : `<div class="modal-product-card is-soon" aria-disabled="true">${inner}</div>`;
                  })
                  .join("")
              : '<div class="empty-state"><h3>등록된 멤버십 상품이 없습니다.</h3></div>'
          }</div>`;
      }

      // 2. Care Journal Articles
      if (Array.isArray(content.careArticles)) {
        const list = content.careArticles.map((a) => {
          const hasMembership =
            String(a.category || "").includes("멤버십") ||
            String(a.title || "").includes("멤버십") ||
            String(a.visualCode || "").toUpperCase().includes("MEMBERSHIP");
          if (!hasMembership) return a;
          return {
            ...a,
            isProcessCard: true,
            visualTitle: "간병 비용과 절차,<br>미리 확인하세요.",
            visualCode: "CARE PROCESS — 03",
            category: "이용 안내",
            title: "간병 신청 전, 이용 절차와 비용 기준을 확인하세요."
          };
        });
        const storyGrid = document.querySelector("#stories .story-grid");
        if (storyGrid) {
          storyGrid.innerHTML = list.length
            ? list
                .map(
                  (a, i) => `
              <button class="story" ${a.isProcessCard ? 'data-open="process"' : `data-story="${i}"`}>
                <div class="story-visual ${escapeHtml(a.visualClass)}">
                  <span>${a.visualTitle}</span>
                  <i data-icon="${escapeHtml(a.visualIcon)}"></i>
                  <small>${escapeHtml(a.visualCode)}</small>
                </div>
                <div class="story-content">
                  <small>${escapeHtml(a.category)}</small>
                  <h3>${escapeHtml(a.title)}</h3>
                  <span>${a.isProcessCard ? "살펴보기 ↗" : "읽어보기 ↗"}</span>
                </div>
              </button>`
                )
                .join("")
            : '<div class="empty-state"><h3>등록된 돌봄 이야기가 없습니다.</h3></div>';
          if (typeof paintIcons === "function") paintIcons(storyGrid);
        }

        panels.journal = () =>
          heading(
            "CARE JOURNAL",
            "돌봄을 이해하는<br>작은 시작.",
            "LivOn Care가 전하는 서비스 안내와 돌봄 이야기입니다."
          ) +
          (list.length
            ? list
                .map(
                  (a, i) =>
                    `<button class="panel-box" style="text-align:left;width:100%" data-story="${i}"><small>${escapeHtml(a.category)}</small><h3>${escapeHtml(a.title)}</h3><p>읽어보기 ↗</p></button>`
                )
                .join("")
            : '<div class="empty-state"><h3>등록된 콘텐츠가 없습니다.</h3></div>');

        list.forEach((a, i) => {
          panels["article-" + i] = () =>
            heading(
              escapeHtml(a.category),
              escapeHtml(a.title),
              "LivOn Care가 전하는 일상의 돌봄 이야기"
            ) + `<div class="article-body">${a.bodyHtml}</div>`;
          if (typeof coverConfig === "object" && coverConfig) {
            coverConfig["article-" + i] = {
              theme: a.theme || "sage",
              kind: a.kind || "hands",
              caption: "A little story for better care.",
              tag: a.tag || "CARE JOURNAL",
            };
          }
        });
      }

      // 3. FAQ Items
      if (Array.isArray(content.faqItems)) {
        const faqList = document.querySelector("#faq .faq-list");
        if (faqList) {
          const filteredFaqs = content.faqItems.filter(
            (f) =>
              !String(f.question || "").includes("멤버십") &&
              !String(f.answer || "").includes("멤버십")
          );
          faqList.innerHTML = filteredFaqs.length
            ? filteredFaqs
                .map(
                  (f) =>
                    `<details><summary>${escapeHtml(f.question)}<span>+</span></summary><p>${escapeHtml(f.answer)}</p></details>`
                )
                .join("")
            : '<div class="empty-state"><h3>등록된 FAQ가 없습니다.</h3></div>';
        }
      }

      // 4. Press & Video Panels
      if (Array.isArray(content.newsItems)) {
        const news = content.newsItems;
        panels.press = () =>
          heading("NEWSROOM", "LivOn Care의 새로운 소식.", "언론보도와 공식 소식을 전하는 공간입니다.") +
          (news.length
            ? news
                .map(
                  (n) =>
                    `<div class="panel-box"><small>${escapeHtml(n.publishedDate)}</small><h3>${escapeHtml(n.title)}</h3><p>${escapeHtml(n.summary)}</p>${n.url ? `<a class="text-link" href="${escapeHtml(n.url)}" target="_blank" rel="noopener noreferrer">기사 보기 ↗</a>` : ""}</div>`
                )
                .join("")
            : '<div class="empty-state"><h3>등록된 보도자료가 없습니다.</h3><p>확인된 공식 자료부터 순차적으로 소개하겠습니다.</p></div>');
      }

      if (Array.isArray(content.videoItems)) {
        const videos = content.videoItems;
        panels.video = () =>
          heading("CARE VIDEO", "영상으로 만나는 돌봄.", "LivOn Care 소개와 간병인 교육 콘텐츠를 담을 공간입니다.") +
          (videos.length
            ? videos
                .map(
                  (v) =>
                    `<div class="panel-box"><h3>${escapeHtml(v.title)}</h3><p>${escapeHtml(v.description)}</p><a class="text-link" href="${escapeHtml(v.url)}" target="_blank" rel="noopener noreferrer">영상 보기 ↗</a></div>`
                )
                .join("")
            : '<div class="empty-state"><h3>영상 콘텐츠를 준비하고 있습니다.</h3><p>공개 가능한 콘텐츠가 준비되면 이곳에서 확인할 수 있습니다.</p></div>');
      }
    } catch (err) {
      console.warn("[convex site content load error]", err);
    }
  }

  hydrateSiteContentFromConvex();
  trackPageVisit();

  window.livonConvex = {
    env: window.LIVON_CONVEX_ENV || "unknown",
    landingSlug: ACTIVE_LANDING_SLUG,
    query: convexQuery,
    mutation: convexMutation,
    url: CONVEX_URL,
    siteUrl: CONVEX_SITE_URL,
  };
})();
