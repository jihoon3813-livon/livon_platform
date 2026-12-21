/* CarePlus Portal Controller: Partner Proposal, Service Use, Member Auth & Rich MyPage */
(() => {
  const CONVEX_URL = (window.LIVON_CONVEX_URL || "").replace(/\/+$/, "");
  const SERVICE_TYPE = window.LIVON_SERVICE_TYPE || "careplus";
  const TOKEN_KEY = `livon_member_token_${SERVICE_TYPE}`;
  const IS_DEV_HOST = /^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/i.test(window.location.hostname);

  let memberToken = localStorage.getItem(TOKEN_KEY) || "";
  let portalInfo = { partners: [], catalog: [], settings: {} };
  let myPageData = null;
  let activeMyPageTab = "overview"; // "overview" | "usage" | "inquiry" | "profile"
  let activeUsageFilter = "all"; // "all" | "care" | "other"
  let selectedAccountId = ""; // Currently active membershipMembers._id
  let activeHistoryScope = "selected"; // "selected" | "all"

  function getAccountsList() {
    if (!myPageData?.authenticated) return [];
    if (Array.isArray(myPageData.accounts) && myPageData.accounts.length > 0) {
      return myPageData.accounts;
    }
    return [
      {
        member: myPageData.member,
        usages: myPageData.usages || [],
        applications: myPageData.applications || [],
        inquiries: myPageData.inquiries || [],
        totalUsageCount: (myPageData.usages || []).reduce((s, u) => s + Number(u.usageCount || 1), 0),
        buckets: null,
      },
    ];
  }

  function getActiveAccount() {
    const accounts = getAccountsList();
    if (!accounts.length) return null;
    const found = accounts.find((a) => String(a.member._id) === String(selectedAccountId));
    if (found) return found;
    selectedAccountId = String(accounts[0].member._id);
    return accounts[0];
  }

  function normalizePortalAppStatus(st) {
    if (st === "완료") return "완료";
    if (st === "진행중" || st === "확인중" || st === "보류") return "진행중";
    if (st === "취소") return "취소";
    return "신청중";
  }

  function portalAppStatusPill(st) {
    const norm = normalizePortalAppStatus(st);
    const cls =
      norm === "완료"
        ? "is-completed"
        : norm === "진행중"
          ? "is-in_progress"
          : norm === "취소"
            ? "is-cancelled"
            : "is-applying";
    return `<span class="lp-status-pill ${cls}">${esc(norm)}</span>`;
  }

  function targetLabelText(member) {
    const type = member?.careTargetType || "본인";
    const rel = type === "직계가족" ? member?.careTargetRelation || "가족" : "본인";
    const name = member?.careTargetName || member?.name || "-";
    return { rel, isFamily: type === "직계가족", name, phone: member?.careTargetPhone || member?.phone || "" };
  }

  function derivePortalBuckets(acc) {
    if (acc?.buckets && acc.buckets.care && acc.buckets.normal && acc.buckets.family) {
      return acc.buckets;
    }
    const labelMap = { applying: "신청중", in_progress: "진행중", completed: "완료", cancelled: "취소", empty: "비어있음" };
    const rank = { empty: 0, cancelled: 1, applying: 2, in_progress: 3, completed: 4 };
    const buckets = {
      care: { state: "empty", label: "비어있음", count: 0 },
      normal: { state: "empty", label: "비어있음", count: 0 },
      family: { state: "empty", label: "비어있음", count: 0 },
    };
    const classify = (n) => (String(n || "").includes("간병") ? "care" : String(n || "").includes("가족") ? "family" : "normal");
    const promote = (k, next) => {
      if (rank[next] > rank[buckets[k].state]) {
        buckets[k].state = next;
        buckets[k].label = labelMap[next];
      }
    };
    for (const a of acc?.applications || []) {
      const k = classify(a.serviceName || a.title);
      buckets[k].count++;
      const norm = normalizePortalAppStatus(a.status);
      promote(k, norm === "완료" ? "completed" : norm === "진행중" ? "in_progress" : norm === "취소" ? "cancelled" : "applying");
    }
    for (const u of acc?.usages || []) {
      const k = classify(u.serviceName);
      if (buckets[k].count === 0 && Number(u.usageCount || 1) > 0) promote(k, "completed");
    }
    return buckets;
  }

  function renderPortalSlotGrid(acc) {
    const b = derivePortalBuckets(acc);
    const meta = [
      { key: "care", label: "간병" },
      { key: "normal", label: "평상시" },
      { key: "family", label: "가족" },
    ];
    return `
      <div class="lp-mp-slot-grid">
        ${meta
          .map(({ key, label }) => {
            const info = b[key] || { state: "empty", label: "비어있음" };
            return `<div class="lp-mp-slot-pill is-${esc(info.state)}"><span class="slot-name">${esc(label)}</span><span class="slot-state">${esc(info.label)}</span></div>`;
          })
          .join("")}
      </div>
    `;
  }

  function isCareService(itemOrName) {
    const cat = typeof itemOrName === "object" ? String(itemOrName?.category || "") : "";
    const name = typeof itemOrName === "object" ? String(itemOrName?.name || "") : String(itemOrName || "");
    return cat.replace(/\s+/g, "").includes("간병") || name.replace(/\s+/g, "").includes("간병");
  }

  function getActiveCatalog() {
    const source = myPageData?.catalog?.length ? myPageData.catalog : portalInfo.catalog;
    if (source?.length) return source;
    return [
      { name: "전문 간병인 지원", category: "간병 지원", description: "LivOn Care 직영 전문 간병인 배정 및 돌봄 지원", defaultLimit: "" },
      { name: "평상시 건강관리", category: "건강관리", description: "전문 의료진 1:1 건강상담, 병원·명의 안내 및 예약 대행", defaultLimit: "" },
      { name: "가족 건강관리", category: "건강관리", description: "가족 건강검진 우대 예약 및 심리·영양 상담 지원", defaultLimit: "" },
    ];
  }

  function splitCatalogServices(catalog = getActiveCatalog()) {
    const careServices = [];
    const otherServices = [];
    for (const s of catalog) {
      if (isCareService(s)) careServices.push(s);
      else otherServices.push(s);
    }
    return { careServices, otherServices };
  }

  function serviceCategoryBadgeHtml(name) {
    return isCareService(name)
      ? `<span class="lp-svc-cat-badge is-care">간병</span>`
      : `<span class="lp-svc-cat-badge is-other">건강관리</span>`;
  }

  function esc(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function loadDaumPostcode() {
    if ((window.kakao && window.kakao.Postcode) || (window.daum && window.daum.Postcode)) {
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      const existing = document.querySelector("script[data-kakao-postcode]");
      if (existing) {
        existing.addEventListener("load", resolve, { once: true });
        existing.addEventListener("error", reject, { once: true });
        return;
      }
      const s = document.createElement("script");
      s.src = "https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";
      s.dataset.kakaoPostcode = "1";
      s.onload = resolve;
      s.onerror = () => reject(new Error("주소 검색 스크립트를 불러오지 못했습니다."));
      document.head.appendChild(s);
    });
  }

  async function openAddressSearch(onSelect) {
    await loadDaumPostcode();
    const PostcodeCtor = (window.kakao && window.kakao.Postcode) || (window.daum && window.daum.Postcode);
    new PostcodeCtor({
      oncomplete(data) {
        const roadAddr = data.roadAddress || data.autoRoadAddress || "";
        const extraParts = [];
        if (data.bname && /[동|로|가]$/.test(data.bname)) {
          extraParts.push(data.bname);
        }
        if (data.buildingName) {
          extraParts.push(data.buildingName);
        }
        const extraStr = extraParts.length ? ` (${extraParts.join(", ")})` : "";
        onSelect(`${roadAddr}${extraStr}`.trim());
      },
    }).open();
  }

  function formatPhoneInput(raw) {
    const digits = String(raw || "").replace(/\D/g, "").slice(0, 11);
    if (!digits) return "";
    if (digits.startsWith("02")) {
      if (digits.length <= 2) return digits;
      if (digits.length <= 5) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
      if (digits.length <= 9) return `${digits.slice(0, 2)}-${digits.slice(2, 5)}-${digits.slice(5)}`;
      return `${digits.slice(0, 2)}-${digits.slice(2, 6)}-${digits.slice(6, 10)}`;
    }
    if (/^(15|16|18)/.test(digits)) {
      if (digits.length <= 4) return digits;
      return `${digits.slice(0, 4)}-${digits.slice(4, 8)}`;
    }
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
    if (digits.length <= 10) return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7, 11)}`;
  }

  document.addEventListener("input", (e) => {
    const el = e.target;
    if (el && el.tagName === "INPUT" && (el.name === "phone" || el.type === "tel")) {
      const formatted = formatPhoneInput(el.value);
      if (el.value !== formatted) el.value = formatted;
    }
  });

  async function callConvex(kind, path, args = {}) {
    if (!CONVEX_URL) throw new Error("Convex 서버 URL이 설정되지 않았습니다.");
    const res = await fetch(`${CONVEX_URL}/api/${kind}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path, args, format: "json" }),
    });
    const payload = await res.json().catch(() => null);
    if (!res.ok || !payload || payload.status !== "success") {
      throw new Error(payload?.errorMessage || `요청 처리 중 오류가 발생했습니다 (${res.status})`);
    }
    return payload.value;
  }

  const cq = (path, args = {}) => callConvex("query", path, args);
  const cm = (path, args = {}) => callConvex("mutation", path, args);

  function formatDateTime(ts) {
    if (!ts) return "-";
    const d = new Date(ts);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return `${y}-${m}-${day} ${hh}:${mm}`;
  }

  // Mount root containers once
  const modalBackdrop = document.createElement("div");
  modalBackdrop.className = "lp-backdrop";
  modalBackdrop.hidden = true;
  modalBackdrop.innerHTML = `<div class="lp-modal" role="dialog" aria-modal="true" id="lpModalBox"></div>`;
  document.body.appendChild(modalBackdrop);

  const myPageOverlay = document.createElement("div");
  myPageOverlay.className = "lp-mypage-overlay";
  myPageOverlay.hidden = true;
  document.body.appendChild(myPageOverlay);

  modalBackdrop.addEventListener("click", (e) => {
    if (e.target === modalBackdrop) closeModal();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!modalBackdrop.hidden) closeModal();
      else if (!myPageOverlay.hidden) closeMyPage();
    }
  });

  function openModal(html) {
    const box = document.getElementById("lpModalBox");
    box.innerHTML = html;
    modalBackdrop.hidden = false;
    document.body.style.overflow = "hidden";
    box.querySelector(".lp-close")?.addEventListener("click", closeModal);
  }

  function closeModal() {
    modalBackdrop.hidden = true;
    if (myPageOverlay.hidden) document.body.style.overflow = "";
  }

  function closeMyPage() {
    myPageOverlay.hidden = true;
    if (modalBackdrop.hidden) document.body.style.overflow = "";
  }

  async function loadPortalInfo() {
    try {
      portalInfo = await cq("memberships:getPublicPortalInfo", { serviceType: SERVICE_TYPE });
    } catch {
      portalInfo = {
        partners: [],
        catalog: [
          { name: "전문 간병인 지원", category: "간병 지원" },
          { name: "평상시 건강관리", category: "건강관리" },
          { name: "가족 건강관리", category: "건강관리" },
          { name: "주요질병 치료지원", category: "치료지원" },
        ],
        settings: {},
      };
    }
  }

  function syncNavUI() {
    const loggedIn = Boolean(memberToken && myPageData?.authenticated);
    document.querySelectorAll("[data-portal-auth-only]").forEach((el) => {
      el.style.display = loggedIn ? "" : "none";
    });
    document.querySelectorAll("[data-portal-guest-only]").forEach((el) => {
      el.style.display = loggedIn ? "none" : "";
    });
    document.querySelectorAll("[data-portal-mypage-label]").forEach((el) => {
      el.textContent = loggedIn && myPageData?.member?.name
        ? `${myPageData.member.name}님 마이페이지`
        : "마이페이지";
    });
  }

  async function devInstantLogin() {
    const res = await cm("memberships:devQuickLoginMember", { serviceType: SERVICE_TYPE });
    memberToken = res.token;
    localStorage.setItem(TOKEN_KEY, memberToken);
    await refreshMyPageData();
  }

  async function refreshMyPageData() {
    if (!memberToken) {
      myPageData = null;
      syncNavUI();
      return null;
    }
    try {
      const res = await cq("memberships:getMyPageData", { memberToken });
      if (!res?.authenticated) {
        memberToken = "";
        localStorage.removeItem(TOKEN_KEY);
        myPageData = null;
      } else {
        myPageData = res;
      }
    } catch {
      myPageData = null;
    }
    syncNavUI();
    return myPageData;
  }

  // ── 1. 제휴 제안하기 팝업 ──
  function openPartnerProposal() {
    openModal(`
      <div class="lp-modal-head">
        <span class="lp-modal-eyebrow">PARTNERSHIP PROPOSAL</span>
        <h3>제휴 제안하기</h3>
        <p>LivOn Care 케어PLUS 제휴 도입을 희망하는 기업·보험사·기관 담당자 정보를 남겨주세요.</p>
        <button type="button" class="lp-close" aria-label="닫기">×</button>
      </div>
      <div class="lp-modal-body">
        <form id="lpPartnerProposalForm" class="lp-form">
          <div class="lp-field">
            <label>회사 / 기관명 *</label>
            <input name="company" required placeholder="예: ○○생명 / ○○상조 / 주식회사 ○○" />
          </div>
          <div class="lp-row-2">
            <div class="lp-field">
              <label>담당자 성함 *</label>
              <input name="contactName" required placeholder="담당자 이름" />
            </div>
            <div class="lp-field">
              <label>연락처 *</label>
              <input name="phone" type="tel" inputmode="numeric" maxlength="13" required placeholder="010-0000-0000" />
            </div>
          </div>
          <div class="lp-row-2">
            <div class="lp-field">
              <label>이메일</label>
              <input name="email" type="email" placeholder="name@company.com" />
            </div>
            <div class="lp-field">
              <label>제휴 희망 분야 *</label>
              <select name="title" required>
                <option value="보험사·상조사 제휴">보험사 · 상조사 제휴</option>
                <option value="기업 임직원 복지 제휴">기업 임직원 복지 제휴</option>
                <option value="금융·카드사 고객 혜택 제휴">금융 · 카드사 고객 혜택 제휴</option>
                <option value="병원·의료기관 협력">병원 · 의료기관 협력</option>
                <option value="기타 사업 제휴">기타 사업 제휴</option>
              </select>
            </div>
          </div>
          <div class="lp-field">
            <label>제휴 제안 내용 *</label>
            <textarea name="message" required placeholder="예상 대상 고객 규모, 희망 상품(LITE/SPECIAL/PREMIUM), 도입 시기 등을 자유롭게 입력해 주세요."></textarea>
          </div>
          <div id="lpPartnerProposalMsg"></div>
          <button type="submit" class="lp-btn-primary">제휴 제안 접수하기</button>
        </form>
      </div>
    `);

    const form = document.getElementById("lpPartnerProposalForm");
    const msgEl = document.getElementById("lpPartnerProposalMsg");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = form.querySelector("button[type=submit]");
      btn.disabled = true;
      msgEl.innerHTML = "";
      try {
        const fd = new FormData(form);
        await cm("memberships:submitPartnerProposal", {
          serviceType: SERVICE_TYPE,
          company: String(fd.get("company") || ""),
          contactName: String(fd.get("contactName") || ""),
          phone: String(fd.get("phone") || ""),
          email: String(fd.get("email") || ""),
          title: String(fd.get("title") || ""),
          message: String(fd.get("message") || ""),
        });
        msgEl.innerHTML = `<div class="lp-alert lp-alert-success">제휴 제안이 정상 접수되었습니다. 담당자가 확인 후 신속히 연락드리겠습니다.</div>`;
        form.reset();
      } catch (err) {
        msgEl.innerHTML = `<div class="lp-alert lp-alert-error">${esc(err.message)}</div>`;
      } finally {
        btn.disabled = false;
      }
    });
  }

  // ── 2. 서비스 이용안내 모달 ──
  async function openServiceGuide() {
    if (memberToken && !myPageData) await refreshMyPageData();
    const isLoggedIn = Boolean(memberToken && myPageData?.authenticated);

    openModal(`
      <div class="lp-modal-head">
        <span class="lp-modal-eyebrow">SERVICE GUIDE</span>
        <h3>서비스 이용안내</h3>
        <p>케어PLUS 제휴 멤버십 서비스는 제휴사에 등록된 이름·연락처로 로그인 후 마이페이지에서 간편하게 신청하실 수 있습니다.</p>
        <button type="button" class="lp-close" aria-label="닫기">×</button>
      </div>
      <div class="lp-modal-body" style="display:grid;gap:14px">
        <div style="display:grid;gap:10px">
          <div style="padding:14px 16px;border-radius:14px;background:#f5f8f4;border:1px solid #e1e9df;display:grid;gap:4px">
            <strong style="font-size:13.5px;color:#213e36">STEP 01 · 이름 · 연락처로 간편 로그인</strong>
            <span style="font-size:12.5px;color:#51655a;line-height:1.6">별도의 회원가입 없이, 제휴사에서 등록한 <b>이름과 연락처</b>만 입력하시면 자동으로 로그인됩니다. (정보가 일치하지 않는 경우 가입하신 제휴사에 문의해 주세요.)</span>
          </div>
          <div style="padding:14px 16px;border-radius:14px;background:#f5f8f4;border:1px solid #e1e9df;display:grid;gap:4px">
            <strong style="font-size:13.5px;color:#213e36">STEP 02 · 마이페이지에서 제휴상품 확인</strong>
            <span style="font-size:12.5px;color:#51655a;line-height:1.6">로그인 후 마이페이지에서 내 제휴상품명, 이용 범위, 적용·종료일, 현재 유효상태를 확인할 수 있습니다.</span>
          </div>
          <div style="padding:14px 16px;border-radius:14px;background:#f5f8f4;border:1px solid #e1e9df;display:grid;gap:4px">
            <strong style="font-size:13.5px;color:#213e36">STEP 03 · 마이페이지에서 서비스 신청</strong>
            <span style="font-size:12.5px;color:#51655a;line-height:1.6">마이페이지 내 <b>‘서비스 이용하기’</b> 버튼을 통해 필요한 케어 서비스를 신청하고, 이용 현황과 1:1 문의를 관리하세요.</span>
          </div>
        </div>
        ${
          isLoggedIn
            ? `<button type="button" class="lp-btn-primary" id="lpGuideGoMyPage">마이페이지에서 서비스 신청하기 ↗</button>`
            : `<button type="button" class="lp-btn-primary" id="lpGuideGoLogin">이름·연락처로 로그인하기</button>`
        }
      </div>
    `);

    document.getElementById("lpGuideGoMyPage")?.addEventListener("click", () => {
      closeModal();
      openMyPage("overview");
    });
    document.getElementById("lpGuideGoLogin")?.addEventListener("click", () => {
      openAuth("login");
    });
  }

  // ── 2-1. 서비스 이용하기 팝업 (간병 서비스 독립 / 나머지 서비스 분류) ──
  async function openServiceUse(preselectServiceName = "", preferredGroup = "", preselectMemberId = "") {
    await loadPortalInfo();
    if (memberToken && !myPageData) await refreshMyPageData();

    const accounts = getAccountsList();
    let chosenMemberId = preselectMemberId || selectedAccountId || (accounts[0]?.member?._id ? String(accounts[0].member._id) : "");
    let activeAcc =
      accounts.find((a) => String(a.member._id) === String(chosenMemberId)) || accounts[0] || null;
    if (activeAcc) chosenMemberId = String(activeAcc.member._id);
    const m = activeAcc?.member || null;
    const { careServices, otherServices } = splitCatalogServices();

    const hasCare = careServices.length > 0;
    const hasOther = otherServices.length > 0;

    let activeGroup = preferredGroup;
    if (!activeGroup && preselectServiceName) {
      if (careServices.some((s) => s.name === preselectServiceName)) activeGroup = "care";
      else if (otherServices.some((s) => s.name === preselectServiceName)) activeGroup = "other";
    }
    if (activeGroup === "care" && !hasCare) activeGroup = "other";
    if (activeGroup === "other" && !hasOther) activeGroup = "care";
    if (!activeGroup) activeGroup = hasCare ? "care" : "other";

    let selectedServiceName = preselectServiceName;
    const validInGroup = (group) => (group === "care" ? careServices : otherServices);
    if (!validInGroup(activeGroup).some((s) => s.name === selectedServiceName)) {
      selectedServiceName = validInGroup(activeGroup)[0]?.name || "";
    }

    const renderServiceOptionsHtml = (group, selectedName) => {
      const list = validInGroup(group);
      if (group === "care") {
        return `
          <div class="lp-svc-panel-care">
            ${list
              .map(
                (s) => `
                <button type="button" class="lp-svc-option is-care ${selectedName === s.name ? "is-selected" : ""}" data-svc-option="${esc(s.name)}">
                  <div class="lp-svc-option-main">
                    <strong>${esc(s.name)}</strong>
                    ${s.description ? `<small>${esc(s.description)}</small>` : `<small>LivOn Care 전문 간병인이 직접 배정되는 독립 핵심 서비스입니다.</small>`}
                  </div>
                  ${s.defaultLimit ? `<span class="lp-svc-limit-pill is-care">${esc(s.defaultLimit)}</span>` : ""}
                </button>`
              )
              .join("")}
          </div>
        `;
      }
      return `
        <div class="lp-svc-panel-other">
          ${list
            .map(
              (s) => `
              <button type="button" class="lp-svc-option ${selectedName === s.name ? "is-selected" : ""}" data-svc-option="${esc(s.name)}">
                <div class="lp-svc-option-main">
                  <strong>${esc(s.name)}</strong>
                  ${s.description ? `<small>${esc(s.description)}</small>` : ""}
                </div>
                ${s.defaultLimit ? `<span class="lp-svc-limit-pill">${esc(s.defaultLimit)}</span>` : ""}
              </button>`
            )
            .join("")}
        </div>
      `;
    };

    const otherPreviewText = otherServices.length
      ? otherServices.map((s) => s.name).join(" · ")
      : "등록된 항목 없음";

    openModal(`
      <div class="lp-modal-head">
        <span class="lp-modal-eyebrow">USE MEMBERSHIP SERVICE</span>
        <h3>서비스 이용하기</h3>
        <p>${m ? `${esc(m.name)}님 (${esc(m.partnerName)})의 멤버십으로 서비스를 신청합니다. 간병 서비스와 건강관리 서비스를 구분해 선택해 주세요.` : "제휴 멤버십 회원 정보를 입력해 서비스를 신청하거나, 로그인 후 마이페이지에서 이용 현황을 확인하세요."}</p>
        <button type="button" class="lp-close" aria-label="닫기">×</button>
      </div>
      <div class="lp-modal-body">
        ${
          !m
            ? `<div class="lp-alert lp-alert-info" style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
                <span>이미 회원이신가요? 로그인하면 마이페이지에서 상품·이용내역을 바로 볼 수 있어요.</span>
                <button type="button" class="lp-btn-secondary" id="lpSwitchToLoginBtn" style="padding:6px 12px;font-size:12px">회원 로그인</button>
              </div>`
            : ""
        }
        <form id="lpServiceUseForm" class="lp-form">
          <input type="hidden" name="memberId" id="lpSelectedMemberId" value="${esc(chosenMemberId)}" />
          ${
            m && accounts.length > 1
              ? `<div class="lp-field">
                  <label>신청할 가입 구좌(회원번호) 선택 * <small style="font-weight:500;color:#64766c">(총 ${accounts.length}구좌 보유)</small></label>
                  <div class="lp-modal-acc-list" id="lpModalAccountList">
                    ${accounts
                      .map((acc) => {
                        const accM = acc.member;
                        const t = targetLabelText(accM);
                        const isSel = String(accM._id) === String(chosenMemberId);
                        return `
                          <button type="button" class="lp-modal-acc-opt ${isSel ? "is-selected" : ""}" data-modal-acc-id="${esc(accM._id)}">
                            <div class="lp-mp-acc-top">
                              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                                <span class="lp-mp-acc-no">${esc(accM.loginId)}</span>
                                <span class="lp-mp-acc-rel ${t.isFamily ? "is-family" : ""}">${esc(t.rel)}</span>
                                <strong style="font-size:13px;color:#1c352d">${esc(t.name)}</strong>
                              </div>
                              ${statusBadgeHtml(accM.status)}
                            </div>
                            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
                              <small style="color:#63756c;font-size:11.5px">${esc(accM.partnerName)} · ${esc(accM.productName)}</small>
                            </div>
                            ${renderPortalSlotGrid(acc)}
                          </button>
                        `;
                      })
                      .join("")}
                  </div>
                </div>`
              : m
                ? `<div class="lp-modal-acc-banner">
                    <span>신청 구좌: <strong class="lp-mp-acc-no" style="margin-left:4px">${esc(m.loginId)}</strong></span>
                    <span>대상자: <strong>${esc(targetLabelText(m).rel)} · ${esc(targetLabelText(m).name)}</strong></span>
                  </div>`
                : ""
          }
          <div class="lp-row-2">
            <div class="lp-field">
              <label>신청자(회원) 이름 *</label>
              <input name="applicantName" required value="${esc(m?.name || "")}" placeholder="홍길동" />
            </div>
            <div class="lp-field">
              <label>연락처 *</label>
              <input name="phone" type="tel" inputmode="numeric" maxlength="13" required value="${esc(m?.phone || "")}" placeholder="010-0000-0000" />
            </div>
          </div>
          <div class="lp-row-2">
            <div class="lp-field">
              <label>소속 제휴사</label>
              <input name="partnerName" id="lpServicePartnerInput" value="${esc(m?.partnerName || "")}" placeholder="예: 교보다솜케어 / 보험사명" ${m ? "readonly" : ""} />
            </div>
            <div class="lp-field">
              <label>희망 이용일</label>
              <input name="preferredDate" type="date" />
            </div>
          </div>
          <div class="lp-field">
            <label>신청 서비스 분류 *</label>
            <input type="hidden" name="serviceName" id="lpSelectedServiceName" value="${esc(selectedServiceName)}" />
            ${
              hasCare && hasOther
                ? `<div class="lp-svc-group-tabs" role="tablist" aria-label="서비스 분류 선택">
                    <button type="button" role="tab" class="lp-svc-group-tab is-care ${activeGroup === "care" ? "is-active" : ""}" data-svc-group="care" aria-selected="${activeGroup === "care"}">
                      <span class="lp-svc-group-kicker">INDEPENDENT · 간병</span>
                      <strong>간병 서비스</strong>
                      <span>전문 간병인 지원 단독 신청</span>
                    </button>
                    <button type="button" role="tab" class="lp-svc-group-tab is-other ${activeGroup === "other" ? "is-active" : ""}" data-svc-group="other" aria-selected="${activeGroup === "other"}">
                      <span class="lp-svc-group-kicker">HEALTHCARE · 기타</span>
                      <strong>건강관리 서비스</strong>
                      <span>${esc(otherPreviewText)}</span>
                    </button>
                  </div>`
                : ""
            }
            <div id="lpServiceOptionsWrap" style="margin-top:6px">
              ${renderServiceOptionsHtml(activeGroup, selectedServiceName)}
            </div>
          </div>
          <div class="lp-field">
            <label>이용 요청 사항 *</label>
            <textarea name="message" required placeholder="${activeGroup === "care" ? "입원/재가 여부, 병원·지역, 희망 일정, 대상자 상태 등을 남겨주세요." : "대상자 상황, 희망 상담/예약 일정 등 요청 내용을 남겨주세요."}"></textarea>
          </div>
          <div id="lpServiceUseMsg"></div>
          <button type="submit" class="lp-btn-primary" id="lpServiceSubmitBtn" style="background:${activeGroup === "care" ? "#cf5486" : "#213e36"}">${activeGroup === "care" ? "간병 서비스 신청하기" : "건강관리 서비스 신청하기"}</button>
        </form>
      </div>
    `);

    const hiddenServiceInput = document.getElementById("lpSelectedServiceName");
    const hiddenMemberInput = document.getElementById("lpSelectedMemberId");
    const partnerInput = document.getElementById("lpServicePartnerInput");
    const optionsWrap = document.getElementById("lpServiceOptionsWrap");
    const submitBtn = document.getElementById("lpServiceSubmitBtn");
    const msgTextarea = document.querySelector("#lpServiceUseForm textarea[name='message']");

    const syncSubmitBtnLabel = () => {
      if (!submitBtn) return;
      const prefix = activeAcc?.member?.loginId ? `[${activeAcc.member.loginId}] ` : "";
      submitBtn.textContent = `${prefix}${activeGroup === "care" ? "간병 서비스 신청하기" : "건강관리 서비스 신청하기"}`;
      submitBtn.style.background = activeGroup === "care" ? "#cf5486" : "#213e36";
    };

    document.querySelectorAll("[data-modal-acc-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextId = btn.dataset.modalAccId;
        const found = accounts.find((a) => String(a.member._id) === String(nextId));
        if (!found) return;
        activeAcc = found;
        chosenMemberId = String(found.member._id);
        selectedAccountId = chosenMemberId;
        if (hiddenMemberInput) hiddenMemberInput.value = chosenMemberId;
        if (partnerInput) partnerInput.value = found.member.partnerName || "";
        document.querySelectorAll("[data-modal-acc-id]").forEach((el) => {
          el.classList.toggle("is-selected", el === btn);
        });
        syncSubmitBtnLabel();
      });
    });

    const bindOptionClicks = () => {
      optionsWrap?.querySelectorAll("[data-svc-option]").forEach((btn) => {
        btn.addEventListener("click", () => {
          selectedServiceName = btn.dataset.svcOption;
          if (hiddenServiceInput) hiddenServiceInput.value = selectedServiceName;
          optionsWrap.querySelectorAll("[data-svc-option]").forEach((el) => {
            el.classList.toggle("is-selected", el === btn);
          });
        });
      });
    };

    const syncGroupUI = () => {
      document.querySelectorAll("[data-svc-group]").forEach((tab) => {
        const isActive = tab.dataset.svcGroup === activeGroup;
        tab.classList.toggle("is-active", isActive);
        tab.setAttribute("aria-selected", String(isActive));
      });
      if (optionsWrap) {
        optionsWrap.innerHTML = renderServiceOptionsHtml(activeGroup, selectedServiceName);
      }
      if (hiddenServiceInput) hiddenServiceInput.value = selectedServiceName;
      syncSubmitBtnLabel();
      if (msgTextarea) {
        msgTextarea.placeholder =
          activeGroup === "care"
            ? "입원/재가 여부, 병원·지역, 희망 일정, 대상자 상태 등을 남겨주세요."
            : "대상자 상황, 희망 상담/예약 일정 등 요청 내용을 남겨주세요.";
      }
      bindOptionClicks();
    };

    document.querySelectorAll("[data-svc-group]").forEach((tab) => {
      tab.addEventListener("click", () => {
        const nextGroup = tab.dataset.svcGroup;
        if (nextGroup === activeGroup) return;
        activeGroup = nextGroup;
        selectedServiceName = validInGroup(activeGroup)[0]?.name || "";
        syncGroupUI();
      });
    });

    bindOptionClicks();
    syncSubmitBtnLabel();

    document.getElementById("lpSwitchToLoginBtn")?.addEventListener("click", () => {
      openAuth("login");
    });

    const form = document.getElementById("lpServiceUseForm");
    const msgEl = document.getElementById("lpServiceUseMsg");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = form.querySelector("button[type=submit]");
      btn.disabled = true;
      msgEl.innerHTML = "";
      try {
        const fd = new FormData(form);
        const submitMemberId = String(fd.get("memberId") || "").trim();
        await cm("memberships:submitServiceApplication", {
          serviceType: activeAcc?.member?.serviceType || myPageData?.member?.serviceType || SERVICE_TYPE,
          memberToken: memberToken || undefined,
          memberId: memberToken && submitMemberId ? submitMemberId : undefined,
          applicantName: String(fd.get("applicantName") || ""),
          phone: String(fd.get("phone") || ""),
          partnerName: String(fd.get("partnerName") || ""),
          serviceName: String(fd.get("serviceName") || ""),
          preferredDate: String(fd.get("preferredDate") || ""),
          message: String(fd.get("message") || ""),
        });
        msgEl.innerHTML = `<div class="lp-alert lp-alert-success">서비스 이용 신청이 접수되었습니다. 담당 매니저가 빠르게 안내해 드리겠습니다.</div>`;
        if (memberToken) {
          if (submitMemberId) selectedAccountId = submitMemberId;
          await refreshMyPageData();
          setTimeout(() => {
            closeModal();
            openMyPage("usage");
          }, 900);
        } else {
          form.reset();
        }
      } catch (err) {
        msgEl.innerHTML = `<div class="lp-alert lp-alert-error">${esc(err.message)}</div>`;
      } finally {
        btn.disabled = false;
      }
    });
  }

  // ── 3. 회원 로그인 팝업 (이름 · 연락처 간편 로그인) ──
  async function openAuth() {
    openModal(`
      <div class="lp-modal-head">
        <span class="lp-modal-eyebrow">MEMBER ACCESS</span>
        <h3>회원 로그인</h3>
        <p>제휴사에 등록된 이름과 연락처를 입력하시면 자동으로 로그인되어 마이페이지로 이동합니다.</p>
        <button type="button" class="lp-close" aria-label="닫기">×</button>
      </div>
      <div class="lp-modal-body">
        ${
          IS_DEV_HOST
            ? `<div style="margin-bottom:14px;padding:12px 14px;border-radius:12px;background:#eef6f0;border:1px solid #c3dfc9;display:grid;gap:8px">
                <span style="font-size:12px;color:#1e4d34;font-weight:650">개발 환경(localhost) 전용 간편 입장</span>
                <button type="button" class="lp-btn-primary" id="lpDevQuickLoginBtn" style="background:#cf5486">⚡ 바로 로그인 (테스트 회원)</button>
              </div>`
            : ""
        }
        <form id="lpLoginForm" class="lp-form">
          <div class="lp-field">
            <label>이름 *</label>
            <input name="name" required placeholder="홍길동" autocomplete="name" />
          </div>
          <div class="lp-field">
            <label>연락처 *</label>
            <input name="phone" type="tel" inputmode="numeric" maxlength="13" required placeholder="010-0000-0000" autocomplete="tel" />
          </div>
          <div id="lpAuthMsg"></div>
          <button type="submit" class="lp-btn-primary">로그인하고 마이페이지 보기</button>
        </form>
      </div>
    `);

    const loginForm = document.getElementById("lpLoginForm");
    document.getElementById("lpDevQuickLoginBtn")?.addEventListener("click", async () => {
      const btn = document.getElementById("lpDevQuickLoginBtn");
      btn.disabled = true;
      btn.textContent = "로그인 중...";
      await devInstantLogin();
      closeModal();
      openMyPage("overview");
    });

    loginForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = loginForm.querySelector("button[type=submit]");
      const msgEl = document.getElementById("lpAuthMsg");
      btn.disabled = true;
      msgEl.innerHTML = "";
      try {
        const fd = new FormData(loginForm);
        const res = await cm("memberships:loginMember", {
          name: String(fd.get("name") || ""),
          phone: String(fd.get("phone") || ""),
          serviceType: SERVICE_TYPE,
        });
        memberToken = res.token;
        selectedAccountId = "";
        activeHistoryScope = "selected";
        localStorage.setItem(TOKEN_KEY, memberToken);
        await refreshMyPageData();
        closeModal();
        openMyPage("overview");
      } catch (err) {
        msgEl.innerHTML = `<div class="lp-alert lp-alert-error">${esc(err.message)}</div>`;
      } finally {
        btn.disabled = false;
      }
    });
  }

  // ── 4. 회원별 마이페이지 (풍성한 이미지 포함) ──
  async function openMyPage(tab = "overview") {
    if (!memberToken) {
      if (IS_DEV_HOST) {
        await devInstantLogin();
      } else {
        openAuth("login");
        return;
      }
    }
    const data = await refreshMyPageData();
    if (!data?.authenticated) {
      if (IS_DEV_HOST) {
        await devInstantLogin();
      } else {
        openAuth("login");
        return;
      }
    }
    activeMyPageTab = tab || activeMyPageTab;
    renderMyPage();
    myPageOverlay.hidden = false;
    document.body.style.overflow = "hidden";
  }

  async function openMyPageWithToken(token, serviceType) {
    if (!token) return;
    memberToken = token;
    if (serviceType) {
      localStorage.setItem(`livon_member_token_${serviceType}`, token);
    }
    localStorage.setItem(TOKEN_KEY, token);
    const data = await refreshMyPageData();
    if (data?.authenticated) {
      activeMyPageTab = "overview";
      renderMyPage();
      myPageOverlay.hidden = false;
      document.body.style.overflow = "hidden";
    }
  }

  function statusBadgeHtml(status) {
    if (status === "유효") return `<span class="lp-badge lp-badge-valid">● 유효</span>`;
    if (status === "중지") return `<span class="lp-badge lp-badge-paused">● 중지</span>`;
    return `<span class="lp-badge lp-badge-ended">● 종료</span>`;
  }

  function renderMyPage() {
    if (!myPageData?.authenticated) return;
    const accounts = getAccountsList();
    const activeAcc = getActiveAccount();
    if (!activeAcc) return;
    const member = activeAcc.member;
    const usages = activeAcc.usages || [];
    const applications = activeAcc.applications || [];
    const inquiries = activeAcc.inquiries || [];
    const totalUsageCount = usages.reduce((sum, u) => sum + Number(u.usageCount || 1), 0);
    const allUsagesFlat = accounts
      .flatMap((acc) =>
        (acc.usages || []).map((u) => ({
          ...u,
          _loginId: acc.member.loginId,
          _targetText: `${targetLabelText(acc.member).rel} · ${targetLabelText(acc.member).name}`,
        }))
      )
      .sort((a, b) => (b.usageDate || "").localeCompare(a.usageDate || "") || b.createdAt - a.createdAt);
    const allAppsFlat = accounts
      .flatMap((acc) =>
        (acc.applications || []).map((a) => ({
          ...a,
          _loginId: acc.member.loginId,
          _targetText: `${targetLabelText(acc.member).rel} · ${targetLabelText(acc.member).name}`,
        }))
      )
      .sort((a, b) => b.createdAt - a.createdAt);
    const allInquiriesFlat = accounts
      .flatMap((acc) =>
        (acc.inquiries || []).map((q) => ({
          ...q,
          _loginId: acc.member.loginId,
          _targetText: `${targetLabelText(acc.member).rel} · ${targetLabelText(acc.member).name}`,
        }))
      )
      .sort((a, b) => b.createdAt - a.createdAt);

    const hasMultiAccounts = accounts.length > 1;
    const activeTarget = targetLabelText(member);
    const { careServices, otherServices } = splitCatalogServices();
    const primaryCare = careServices[0];

    const filterByGroup = (list, getName) => {
      if (activeUsageFilter === "care") return list.filter((item) => isCareService(getName(item)));
      if (activeUsageFilter === "other") return list.filter((item) => !isCareService(getName(item)));
      return list;
    };

    const showAllHistory = hasMultiAccounts && activeHistoryScope === "all";
    const usageSource = showAllHistory ? allUsagesFlat : usages;
    const appsSource = showAllHistory ? allAppsFlat : applications;
    const filteredUsages = filterByGroup(usageSource, (u) => u.serviceName);
    const filteredApps = filterByGroup(appsSource, (a) => a.serviceName || a.title);

    const accountSwitcherHtml =
      accounts.length > 0
        ? `<section class="lp-mp-accounts-bar" aria-label="가입 구좌 목록">
            <div class="lp-mp-accounts-head">
              <div>
                <h3>내 가입 구좌 <span class="lp-mp-accounts-count">총 ${accounts.length}구좌</span></h3>
                <small>${hasMultiAccounts ? "각 구좌(회원번호)를 클릭해 상품 정보, 대상자, 이용 현황을 확인하고 해당 구좌로 신청하세요." : "가입하신 구좌(회원번호)의 상세 정보와 서비스 신청 현황입니다."}</small>
              </div>
              ${
                hasMultiAccounts
                  ? `<span class="lp-mp-active-account-chip">현재 선택: <span class="mono">${esc(member.loginId)}</span> · ${esc(activeTarget.rel)} (${esc(activeTarget.name)})</span>`
                  : ""
              }
            </div>
            <div class="lp-mp-accounts-grid">
              ${accounts
                .map((acc) => {
                  const am = acc.member;
                  const t = targetLabelText(am);
                  const isAct = String(am._id) === String(member._id);
                  return `
                    <button type="button" class="lp-mp-acc-card ${isAct ? "is-active" : ""}" data-select-account="${esc(am._id)}">
                      <div class="lp-mp-acc-top">
                        <span class="lp-mp-acc-no">${esc(am.loginId)}</span>
                        <div style="display:flex;align-items:center;gap:6px">
                          ${isAct && hasMultiAccounts ? `<span class="lp-mp-acc-selected-tag">선택됨</span>` : ""}
                          ${statusBadgeHtml(am.status)}
                        </div>
                      </div>
                      <div class="lp-mp-acc-target">
                        <span class="lp-mp-acc-rel ${t.isFamily ? "is-family" : ""}">${esc(t.rel)}</span>
                        <span>${esc(t.name)}</span>
                      </div>
                      <div class="lp-mp-acc-meta">${esc(am.partnerName)} · ${esc(am.productName)}<br>적용기간: ${esc(am.serviceStartDate || "-")} ~ ${esc(am.serviceEndDate || "-")}</div>
                      ${renderPortalSlotGrid(acc)}
                    </button>
                  `;
                })
                .join("")}
            </div>
          </section>`
        : "";

    let tabBodyHtml = "";

    if (activeMyPageTab === "overview") {
      tabBodyHtml = `
        <div class="lp-mp-grid-split">
          <div style="display:grid;gap:24px">
            <section class="lp-panel">
              <div class="lp-panel-head">
                <h3>01 · 제휴상품 정보</h3>
                ${statusBadgeHtml(member.status)}
              </div>
              <dl class="lp-dl">
                <div class="lp-dl-row"><dt>소속 제휴사</dt><dd>${esc(member.partnerName)}</dd></div>
                <div class="lp-dl-row"><dt>상품명</dt><dd>${esc(member.productName)}</dd></div>
                <div class="lp-dl-row"><dt>가입일</dt><dd>${esc(member.enrolledAt || "-")}</dd></div>
                <div class="lp-dl-row"><dt>서비스 이용 범위</dt><dd>${esc(member.serviceScope || "-")}</dd></div>
                <div class="lp-dl-row"><dt>서비스 적용일</dt><dd>${esc(member.serviceStartDate || "-")}</dd></div>
                <div class="lp-dl-row"><dt>서비스 종료일</dt><dd>${esc(member.serviceEndDate || "-")}</dd></div>
                <div class="lp-dl-row"><dt>현재 유효상태</dt><dd>${statusBadgeHtml(member.status)}</dd></div>
              </dl>
            </section>

            <section class="lp-panel">
              <div class="lp-panel-head" style="flex-wrap:wrap;gap:8px">
                <div>
                  <h3>서비스 신청하기</h3>
                  <small>현재 선택된 구좌 기준으로 간병 서비스와 건강관리 서비스를 신청합니다.</small>
                </div>
                <span class="lp-mp-active-account-chip"><span class="mono">${esc(member.loginId)}</span> · ${esc(activeTarget.rel)} (${esc(activeTarget.name)})</span>
              </div>
              <div class="lp-mp-apply-grid">
                ${
                  careServices.length
                    ? `<div class="lp-mp-apply-card is-care">
                        <div>
                          <span class="lp-mp-apply-eyebrow">CAREGIVER · 독립 신청</span>
                          <h4>${esc(primaryCare?.name || "전문 간병인 지원")}</h4>
                          <p>${esc(primaryCare?.description || "LivOn Care 직영 전문 간병인 배정 및 돌봄 지원 서비스입니다.")}</p>
                          ${primaryCare?.defaultLimit ? `<div style="margin-top:10px"><span class="lp-svc-limit-pill is-care">${esc(primaryCare.defaultLimit)}</span></div>` : ""}
                        </div>
                        <button type="button" class="lp-btn-care" data-open-svc-group="care" data-open-svc-name="${esc(primaryCare?.name || "")}">간병 서비스 신청 ↗</button>
                      </div>`
                    : ""
                }
                ${
                  otherServices.length
                    ? `<div class="lp-mp-apply-card is-other">
                        <div>
                          <span class="lp-mp-apply-eyebrow">HEALTHCARE · 건강관리</span>
                          <h4>건강관리 서비스</h4>
                          <p>간병 외 멤버십 건강관리 혜택을 항목별로 선택해 신청하세요.</p>
                          <div class="lp-mp-other-list">
                            ${otherServices
                              .map(
                                (s) => `<button type="button" class="lp-mp-other-item" data-open-svc-group="other" data-open-svc-name="${esc(s.name)}">
                                  <strong>${esc(s.name)}</strong>
                                  <small>${esc(s.defaultLimit || "신청하기")} →</small>
                                </button>`
                              )
                              .join("")}
                          </div>
                        </div>
                        <button type="button" class="lp-btn-other" data-open-svc-group="other">건강관리 서비스 신청 →</button>
                      </div>`
                    : ""
                }
              </div>
            </section>

            <section class="lp-panel">
              <div class="lp-panel-head">
                <div>
                  <h3>03 · 서비스 이용 현황</h3>
                  <small>어드민에서 관리·승인된 회원님의 서비스 이용 내역입니다.</small>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                  ${careServices.length ? `<button type="button" class="lp-btn-care" style="padding:7px 13px;font-size:12px" data-open-svc-group="care">+ 간병 신청</button>` : ""}
                  ${otherServices.length ? `<button type="button" class="lp-btn-secondary" style="padding:7px 13px;font-size:12px" data-open-svc-group="other">+ 건강관리 신청</button>` : ""}
                </div>
              </div>
              ${renderUsageTable(usages)}
            </section>
          </div>

          <div style="display:grid;gap:24px">
            <section class="lp-panel">
              <div class="lp-panel-head">
                <h3>02 · 회원정보 및 돌봄 대상</h3>
                <button type="button" class="lp-btn-secondary" data-mp-goto="profile" style="padding:6px 12px;font-size:12px">정보 수정</button>
              </div>
              <dl class="lp-dl">
                <div class="lp-dl-row"><dt>회원 성함</dt><dd>${esc(member.name)}</dd></div>
                <div class="lp-dl-row"><dt>회원번호</dt><dd>${esc(member.loginId)}</dd></div>
                <div class="lp-dl-row"><dt>연락처</dt><dd>${esc(member.phone)}</dd></div>
                <div class="lp-dl-row"><dt>이메일</dt><dd>${esc(member.email || "미등록")}</dd></div>
                <div class="lp-dl-row"><dt>주소</dt><dd>${esc(member.address || "미등록")}</dd></div>
                ${member.careTargetName ? `<div class="lp-dl-row"><dt>간병 대상자</dt><dd>${esc(member.careTargetType || "본인")}${member.careTargetRelation && member.careTargetRelation !== "본인" ? ` (${esc(member.careTargetRelation)})` : ""} · ${esc(member.careTargetName)} (${esc(member.careTargetPhone || "-")})</dd></div>` : ""}
                ${member.familyName ? `<div class="lp-dl-row"><dt>가족 1인</dt><dd>${esc(member.familyRelation || "-")} · ${esc(member.familyName)} (${esc(member.familyPhone || "-")})</dd></div>` : ""}
              </dl>
            </section>

            <article class="lp-mp-photo-feature">
              <img src="/assets/care.webp" alt="LivOn Care 전담 케어 서비스" />
              <div class="lp-mp-photo-body">
                <small>LIVON CARE CONCIERGE</small>
                <h4>전담 매니저가 함께합니다</h4>
                <p>간병인 배정부터 건강상담, 치료지원 예약까지 필요한 순간마다 LivOn Care가 직접 연결해 드립니다.</p>
                <div style="margin-top:8px;display:flex;gap:10px;flex-wrap:wrap">
                  <button type="button" class="lp-btn-secondary" data-mp-goto="inquiry" style="padding:8px 14px;font-size:12px">1:1 문의하기 →</button>
                </div>
              </div>
            </article>
          </div>
        </div>
      `;
    } else if (activeMyPageTab === "usage") {
      tabBodyHtml = `
        <section class="lp-panel">
          <div class="lp-panel-head" style="flex-wrap:wrap">
            <div>
              <h3>서비스 이용 현황 (확정 이력)</h3>
              <small>${showAllHistory ? `보유 전체 ${accounts.length}구좌의 이용 내역입니다.` : `${esc(member.loginId)} (${esc(activeTarget.rel)} · ${esc(activeTarget.name)}) 구좌의 이용 내역입니다.`}</small>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
              ${
                hasMultiAccounts
                  ? `<div class="lp-mp-filter-pills" role="group" aria-label="구좌 조회 범위">
                      <button type="button" class="lp-mp-filter-pill ${activeHistoryScope === "selected" ? "is-active" : ""}" data-history-scope="selected">${esc(member.loginId)}만</button>
                      <button type="button" class="lp-mp-filter-pill ${activeHistoryScope === "all" ? "is-active" : ""}" data-history-scope="all">전체 구좌 (${accounts.length})</button>
                    </div>`
                  : ""
              }
              <div class="lp-mp-filter-pills" role="group" aria-label="이용 내역 분류 필터">
                <button type="button" class="lp-mp-filter-pill ${activeUsageFilter === "all" ? "is-active" : ""}" data-usage-filter="all">전체</button>
                <button type="button" class="lp-mp-filter-pill is-care ${activeUsageFilter === "care" ? "is-active" : ""}" data-usage-filter="care">간병 서비스</button>
                <button type="button" class="lp-mp-filter-pill ${activeUsageFilter === "other" ? "is-active" : ""}" data-usage-filter="other">건강관리 서비스</button>
              </div>
              ${careServices.length ? `<button type="button" class="lp-btn-care" style="padding:7px 13px;font-size:12px" data-open-svc-group="care">+ 간병 신청</button>` : ""}
              ${otherServices.length ? `<button type="button" class="lp-btn-secondary" style="padding:7px 13px;font-size:12px" data-open-svc-group="other">+ 건강관리 신청</button>` : ""}
            </div>
          </div>
          ${renderUsageTable(filteredUsages, showAllHistory)}
        </section>

        <section class="lp-panel">
          <div class="lp-panel-head">
            <h3>나의 서비스 신청 접수 내역 (${filteredApps.length}건)</h3>
          </div>
          ${
            filteredApps.length
              ? `<div class="lp-table-wrap"><table class="lp-table">
                  <thead><tr>${showAllHistory ? "<th>회원번호 / 대상자</th>" : ""}<th>신청 서비스명</th><th>희망 이용일</th><th>신청 내용</th><th>진행 상태</th><th>접수일</th></tr></thead>
                  <tbody>
                    ${filteredApps
                      .map(
                        (a) => `<tr>
                          ${showAllHistory ? `<td><span class="lp-mp-acc-scope-tag">${esc(a._loginId || member.loginId)}</span><div style="font-size:11.5px;color:#64766c;margin-top:2px">${esc(a._targetText || "")}</div></td>` : ""}
                          <td>${serviceCategoryBadgeHtml(a.serviceName || a.title)}<strong>${esc(a.serviceName || a.title)}</strong></td>
                          <td>${esc(a.preferredDate || "-")}</td>
                          <td>${esc(a.message)}</td>
                          <td>${portalAppStatusPill(a.status)}</td>
                          <td>${formatDateTime(a.createdAt)}</td>
                        </tr>`
                      )
                      .join("")}
                  </tbody>
                </table></div>`
              : `<div class="lp-empty">${activeUsageFilter === "all" ? "아직 신청하신 서비스 접수 내역이 없습니다." : "해당 분류의 신청 접수 내역이 없습니다."}</div>`
          }
        </section>
      `;
    } else if (activeMyPageTab === "inquiry") {
      const shownInquiries = hasMultiAccounts ? allInquiriesFlat : inquiries;
      tabBodyHtml = `
        <div class="lp-mp-grid-2">
          <section class="lp-panel">
            <div class="lp-panel-head" style="flex-wrap:wrap;gap:8px">
              <div>
                <h3>1:1 문의하기</h3>
                <small>선택된 구좌(${esc(member.loginId)}) 기준으로 문의가 접수됩니다.</small>
              </div>
              ${hasMultiAccounts ? `<span class="lp-mp-acc-scope-tag">${esc(member.loginId)}</span>` : ""}
            </div>
            <form id="lpInquiryForm" class="lp-form">
              <div class="lp-field">
                <label>문의 제목 *</label>
                <input name="title" required placeholder="예: 간병인 배정 일정 문의드립니다." />
              </div>
              <div class="lp-field">
                <label>문의 내용 *</label>
                <textarea name="message" required placeholder="궁금하신 내용을 자세히 적어주시면 담당자가 확인 후 답변드립니다."></textarea>
              </div>
              <div id="lpInquiryMsg"></div>
              <button type="submit" class="lp-btn-primary">1:1 문의 등록하기</button>
            </form>
          </section>

          <section class="lp-panel">
            <div class="lp-panel-head">
              <h3>나의 1:1 문의 내역 (${shownInquiries.length}건)</h3>
            </div>
            ${
              shownInquiries.length
                ? `<div class="lp-inquiry-list">
                    ${shownInquiries
                      .map(
                        (q) => `<div class="lp-inquiry-item">
                          <div class="lp-inquiry-top">
                            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                              ${hasMultiAccounts && q._loginId ? `<span class="lp-mp-acc-scope-tag">${esc(q._loginId)}</span>` : ""}
                              <strong>${esc(q.title || "1:1 문의")}</strong>
                            </div>
                            ${portalAppStatusPill(q.status)}
                          </div>
                          <p style="margin:0;font-size:13px;color:#3c5248;white-space:pre-line">${esc(q.message)}</p>
                          <small style="color:#819288;font-size:11px">접수: ${formatDateTime(q.createdAt)}</small>
                          ${
                            q.adminReply
                              ? `<div class="lp-inquiry-reply"><strong>LivOn Care 답변</strong><br>${esc(q.adminReply)}</div>`
                              : ""
                          }
                        </div>`
                      )
                      .join("")}
                  </div>`
                : `<div class="lp-empty">등록된 1:1 문의가 없습니다.</div>`
            }
          </section>
        </div>
      `;
    } else if (activeMyPageTab === "profile") {
      tabBodyHtml = `
        <section class="lp-panel" style="max-width:720px">
          <div class="lp-panel-head">
            <h3>회원정보 수정</h3>
            <small>연락처·이메일·주소 및 비밀번호를 변경할 수 있습니다.</small>
          </div>
          <form id="lpProfileForm" class="lp-form">
            <div class="lp-row-2">
              <div class="lp-field">
                <label>이름 (변경 불가)</label>
                <input value="${esc(member.name)}" disabled />
              </div>
              <div class="lp-field">
                <label>회원번호 (변경 불가)</label>
                <input value="${esc(member.loginId)}" disabled />
              </div>
            </div>
            <div class="lp-row-2">
              <div class="lp-field">
                <label>연락처</label>
                <input name="phone" type="tel" inputmode="numeric" maxlength="13" value="${esc(member.phone)}" required />
              </div>
              <div class="lp-field">
                <label>이메일</label>
                <input name="email" type="email" value="${esc(member.email || "")}" />
              </div>
            </div>
            <div class="lp-field">
              <label>주소</label>
              <div style="display:flex;gap:8px;align-items:center">
                <input name="address" id="lpProfileAddressInput" value="${esc(member.address || "")}" placeholder="주소 검색을 눌러 도로명 주소를 선택하세요" style="flex:1" />
                <button type="button" class="lp-btn-secondary" id="lpProfileAddrSearchBtn" style="white-space:nowrap;flex-shrink:0">주소 검색</button>
              </div>
            </div>
            <div class="lp-field">
              <label>상세주소</label>
              <input name="addressDetail" id="lpProfileAddressDetailInput" value="" placeholder="동, 호수, 층 등 상세주소를 입력하세요" />
            </div>
            <div class="lp-field">
              <label>새 비밀번호 (변경 시에만 입력)</label>
              <input name="newPassword" type="password" placeholder="변경하지 않으려면 비워두세요" />
            </div>
            <div id="lpProfileMsg"></div>
            <button type="submit" class="lp-btn-primary">회원정보 저장하기</button>
          </form>
        </section>
      `;
    }

    myPageOverlay.innerHTML = `
      <header class="lp-mp-topbar">
        <div class="lp-mp-brand">
          <img src="https://res.cloudinary.com/lyjyvy54/image/upload/v1792052606/LivOn_1_rptk5n.png" alt="LivOn Care" />
          <span>${member.serviceType === "lifecare" ? "라이프케어 마이페이지" : "케어PLUS 마이페이지"}</span>
        </div>
        <nav class="lp-mp-nav-inline" aria-label="마이페이지 메뉴">
          <button type="button" class="lp-mp-nav-tab ${activeMyPageTab === "overview" ? "is-active" : ""}" data-mp-tab="overview">멤버십 · 회원정보</button>
          <button type="button" class="lp-mp-nav-tab ${activeMyPageTab === "usage" ? "is-active" : ""}" data-mp-tab="usage">서비스 이용 현황 (${usages.length})</button>
          <button type="button" class="lp-mp-nav-tab ${activeMyPageTab === "inquiry" ? "is-active" : ""}" data-mp-tab="inquiry">1:1 문의하기 (${inquiries.length})</button>
          <button type="button" class="lp-mp-nav-tab ${activeMyPageTab === "profile" ? "is-active" : ""}" data-mp-tab="profile">회원정보 수정</button>
        </nav>
        <div class="lp-mp-top-actions">
          <button type="button" class="lp-btn-secondary" id="lpMpBackBtn">← 돌아가기</button>
          <button type="button" class="lp-btn-secondary" id="lpMpLogoutBtn">로그아웃</button>
        </div>
      </header>

      <section class="lp-mp-hero-band">
        <img src="/2/images/care-hero.webp" alt="LivOn Care 멤버십 케어" class="lp-mp-hero-bg" />
        <div class="lp-mp-hero-gradient"></div>
        <div class="lp-mp-hero-inner">
          <div class="lp-mp-hero-left">
            <div class="lp-mp-hero-badges">
              <span class="lp-badge lp-badge-partner">제휴사 · ${esc(member.partnerName)}</span>
              <span class="lp-badge lp-badge-partner">보유 구좌 총 ${accounts.length}개</span>
              ${statusBadgeHtml(member.status)}
            </div>
            <h2>${esc(member.name)}님, 평온한 일상을 함께합니다.</h2>
            <p>${hasMultiAccounts ? `총 ${accounts.length}개 가입 구좌를 각각 확인하고, 각 구좌(회원번호)별로 서비스를 신청·관리하실 수 있습니다.` : "가입하신 제휴 멤버십 혜택과 서비스 이용 내역, 1:1 전담 문의를 한곳에서 간편하게 관리하세요."}</p>
            <div class="lp-mp-hero-cta">
              ${careServices.length ? `<button type="button" class="lp-mp-cta-pink" data-open-svc-group="care">간병 서비스 신청 ↗</button>` : `<button type="button" class="lp-mp-cta-pink" id="lpHeroUseBtn">서비스 이용하기 ↗</button>`}
              ${otherServices.length ? `<button type="button" class="lp-mp-cta-glass" data-open-svc-group="other">건강관리 서비스 신청</button>` : ""}
              <button type="button" class="lp-mp-cta-glass" data-mp-goto="inquiry">1:1 문의하기</button>
            </div>
          </div>
          <div class="lp-mp-pass">
            <div class="lp-mp-pass-top">
              <span>MY PARTNERSHIP PASS</span>
              <span>${esc(member.loginId)}</span>
            </div>
            <div class="lp-mp-pass-title">${esc(member.productName)}</div>
            <div class="lp-mp-pass-scope">${esc(member.serviceScope)} · 대상자: ${esc(activeTarget.rel)} (${esc(activeTarget.name)})</div>
            <div class="lp-mp-pass-meta">
              <div><small>적용일</small><strong>${esc(member.serviceStartDate || "-")}</strong></div>
              <div><small>종료일</small><strong>${esc(member.serviceEndDate || "-")}</strong></div>
              <div><small>누적 이용</small><strong>${totalUsageCount}회</strong></div>
            </div>
          </div>
        </div>
      </section>

      <div class="lp-mp-workspace">
        ${accountSwitcherHtml}
        ${tabBodyHtml}
      </div>
    `;

    document.getElementById("lpMpBackBtn")?.addEventListener("click", closeMyPage);
    document.getElementById("lpMpLogoutBtn")?.addEventListener("click", logout);
    document.getElementById("lpHeroUseBtn")?.addEventListener("click", () => openServiceUse("", "", member._id));
    myPageOverlay.querySelectorAll("[data-select-account]").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedAccountId = btn.dataset.selectAccount || "";
        renderMyPage();
      });
    });
    myPageOverlay.querySelectorAll("[data-history-scope]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeHistoryScope = btn.dataset.historyScope || "selected";
        renderMyPage();
      });
    });
    myPageOverlay.querySelectorAll("[data-open-svc-group]").forEach((btn) => {
      btn.addEventListener("click", () => {
        openServiceUse(btn.dataset.openSvcName || "", btn.dataset.openSvcGroup || "", member._id);
      });
    });
    myPageOverlay.querySelectorAll("[data-usage-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeUsageFilter = btn.dataset.usageFilter || "all";
        renderMyPage();
      });
    });

    myPageOverlay.querySelectorAll("[data-mp-tab], [data-mp-goto]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeMyPageTab = btn.dataset.mpTab || btn.dataset.mpGoto;
        renderMyPage();
      });
    });

    const inqForm = document.getElementById("lpInquiryForm");
    if (inqForm) {
      inqForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const btn = inqForm.querySelector("button[type=submit]");
        const msgEl = document.getElementById("lpInquiryMsg");
        btn.disabled = true;
        msgEl.innerHTML = "";
        try {
          const fd = new FormData(inqForm);
          await cm("memberships:submitMemberInquiry", {
            memberToken,
            memberId: member._id,
            title: String(fd.get("title") || ""),
            message: String(fd.get("message") || ""),
          });
          await refreshMyPageData();
          renderMyPage();
        } catch (err) {
          msgEl.innerHTML = `<div class="lp-alert lp-alert-error">${esc(err.message)}</div>`;
          btn.disabled = false;
        }
      });
    }

    const profForm = document.getElementById("lpProfileForm");
    if (profForm) {
      document.getElementById("lpProfileAddrSearchBtn")?.addEventListener("click", async () => {
        const msgEl = document.getElementById("lpProfileMsg");
        try {
          await openAddressSearch((addr) => {
            const addrEl = document.getElementById("lpProfileAddressInput");
            const detailEl = document.getElementById("lpProfileAddressDetailInput");
            if (addrEl) addrEl.value = addr;
            detailEl?.focus();
          });
        } catch (err) {
          if (msgEl) msgEl.innerHTML = `<div class="lp-alert lp-alert-error">${esc(err.message)}</div>`;
        }
      });

      profForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const btn = profForm.querySelector("button[type=submit]");
        const msgEl = document.getElementById("lpProfileMsg");
        btn.disabled = true;
        msgEl.innerHTML = "";
        try {
          const fd = new FormData(profForm);
          const fullAddress = [
            String(fd.get("address") || "").trim(),
            String(fd.get("addressDetail") || "").trim(),
          ]
            .filter(Boolean)
            .join(" ");
          await cm("memberships:updateMyProfile", {
            memberToken,
            phone: String(fd.get("phone") || ""),
            email: String(fd.get("email") || ""),
            address: fullAddress,
            newPassword: String(fd.get("newPassword") || ""),
          });
          await refreshMyPageData();
          msgEl.innerHTML = `<div class="lp-alert lp-alert-success">회원정보가 저장되었습니다.</div>`;
        } catch (err) {
          msgEl.innerHTML = `<div class="lp-alert lp-alert-error">${esc(err.message)}</div>`;
        } finally {
          btn.disabled = false;
        }
      });
    }
  }

  function renderUsageTable(usages, showAccountCol = false) {
    if (!usages || usages.length === 0) {
      return `<div class="lp-empty">등록된 서비스 이용 현황이 아직 없습니다. 위 '간병 서비스 신청' 또는 '건강관리 서비스 신청' 버튼으로 서비스를 신청해 보세요.</div>`;
    }
    return `
      <div class="lp-table-wrap">
        <table class="lp-table">
          <thead>
            <tr>
              ${showAccountCol ? "<th>회원번호 / 대상자</th>" : ""}
              <th>신청 서비스명</th>
              <th>이용 일자</th>
              <th>이용 횟수</th>
              <th>비고</th>
            </tr>
          </thead>
          <tbody>
            ${usages
              .map(
                (u) => `<tr>
                  ${showAccountCol ? `<td><span class="lp-mp-acc-scope-tag">${esc(u._loginId || "-")}</span><div style="font-size:11.5px;color:#64766c;margin-top:2px">${esc(u._targetText || "")}</div></td>` : ""}
                  <td>${serviceCategoryBadgeHtml(u.serviceName)}<strong>${esc(u.serviceName)}</strong></td>
                  <td>${esc(u.usageDate || "-")}</td>
                  <td>${esc(u.usageCount ?? 1)}회</td>
                  <td>${esc(u.note || "-")}</td>
                </tr>`
              )
              .join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  async function logout() {
    const oldToken = memberToken;
    memberToken = "";
    selectedAccountId = "";
    activeHistoryScope = "selected";
    localStorage.removeItem(TOKEN_KEY);
    myPageData = null;
    closeMyPage();
    syncNavUI();
    if (oldToken) {
      cm("memberships:logoutMember", { memberToken: oldToken }).catch(() => {});
    }
  }

  window.LivonPortal = {
    openPartnerProposal,
    openServiceGuide,
    openServiceUse,
    openAuth,
    openMyPage,
    openMyPageWithToken,
    logout,
    syncNavUI,
  };

  // Init
  loadPortalInfo();
  refreshMyPageData().then(() => {
    setTimeout(syncNavUI, 300);
  });
})();
