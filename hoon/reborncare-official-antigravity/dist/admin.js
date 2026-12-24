/* LivOn Care Integrated Admin Console */
(() => {
  const CONVEX_URL = (window.LIVON_CONVEX_URL || "").replace(/\/+$/, "");
  const TOKEN_KEY = "livon_admin_token";

  let adminToken = localStorage.getItem(TOKEN_KEY) || "";
  let currentView = "overview";
  let popupSubTab = "banner"; // "banner" | "popups"
  let analyticsLogTab = "logs"; // "logs" | "ips"

  // Cached state for interactive filtering
  let consultationsCache = { items: [], statusCounts: {}, categoryCounts: {} };
  let consultFilter = { status: "all", category: "all", landing: "all", search: "", adLinkCode: "", adLinkLabel: "" };

  let analyticsState = (() => {
    const end = getKstDateStr(0);
    const start = getKstDateStr(-13);
    return {
      startDate: start,
      endDate: end,
      landingSlug: "all",
      channelFilter: "all",
      ipSearch: "",
      lastData: null,
    };
  })();

  let landingsCache = { mainStats: { pv: 0, uv: 0, conversions: 0 }, pages: [] };

  const STATUS_META = {
    pending: { label: "신규 접수", cls: "status-pending" },
    consulting: { label: "상담 진행중", cls: "status-consulting" },
    hold: { label: "보류 · 재연락", cls: "status-hold" },
    matched: { label: "배정 · 계약진행", cls: "status-matched" },
    completed: { label: "처리 완료", cls: "status-completed" },
    cancelled: { label: "취소 · 종결", cls: "status-cancelled" },
  };

  const PRIORITY_META = {
    normal: { label: "보통", cls: "prio-normal" },
    high: { label: "중요", cls: "prio-high" },
    urgent: { label: "긴급", cls: "prio-urgent" },
  };

  const CHANNEL_META = {
    naver: { label: "네이버", cls: "ch-naver" },
    google: { label: "구글", cls: "ch-google" },
    kakao: { label: "카카오", cls: "ch-kakao" },
    social: { label: "인스타·SNS", cls: "ch-social" },
    youtube: { label: "유튜브", cls: "ch-youtube" },
    daum: { label: "다음·줌", cls: "ch-daum" },
    daangn: { label: "당근", cls: "ch-daangn" },
    campaign: { label: "UTM 캠페인", cls: "ch-campaign" },
    referral: { label: "외부링크", cls: "ch-referral" },
    direct: { label: "직접 유입", cls: "ch-direct" },
  };

  const VIEW_META = {
    overview: [
      "대시보드 요약",
      "LivOn Care 실시간 상담 현황, 오늘 방문자 통계 및 사이트 운영 상태를 확인합니다.",
    ],
    consultations: [
      "상담 관리",
      "간병 신청·멤버십 문의·간병인 지원·제휴 문의를 상태값별로 구분하여 체계적으로 관리합니다.",
    ],
    careRegistrations: [
      "간병등록관리",
      "하단 <간병 등록>으로 접수된 간병 등록 신청서를 별도로 조회하고 배정·상태를 관리합니다.",
    ],
    analytics: [
      "통계 분석 (유입경로 · IP)",
      "일자별 트래픽 추이, 검색·SNS 유입경로, UTM 성과 및 방문자 IP 상세 기록을 분석합니다.",
    ],
    hero: [
      "히어로 섹션 관리",
      "메인 홈페이지 첫 화면의 배경 이미지·영상·어두움 오버레이 및 문구를 실시간으로 수정합니다.",
    ],
    popups: [
      "팝업 · 상단배너 관리",
      "홈페이지 최상단 얇은 가로 바 배너와 레이어 팝업의 디자인·일정·노출 대상을 제어합니다.",
    ],
    landings: [
      "랜딩 · 광고채널 관리",
      "기본 랜딩페이지를 등록·복제해 광고채널별 추적 링크(?ch=)를 발급하고 채널별 유입·전환 효율을 비교 분석합니다.",
    ],
    "carechat:kb": [
      "케어챗 지식관리 (FAQ · 피드백 · 슬랙 연동)",
      "AI 간병 상담(/care-chat/)의 승인 지식베이스를 관리하고, 익명 답변 피드백 및 슬랙 상담 전사 검수 파이프라인을 운영합니다.",
    ],
    footer: [
      "푸터 관리",
      "홈페이지 하단 고객케어센터, 사업자 법적 정보, 푸터 메뉴, 약관 및 어드민 바로가기를 관리합니다.",
    ],
    smartcare: [
      "리본 AI홈케어 · 사이트 관리",
      "리본 AI홈케어(/smartcare) 프로모션 배너, 히어로 문구, 구독 요금 띠 배너 및 상담 연락처를 통합 관리합니다.",
    ],
    "smartcare:applications": [
      "리본 AI홈케어 · 신청관리",
      "리본 AI홈케어(/smartcare) 상담 및 설치 신청 내역을 조회하고 상태를 관리합니다.",
    ],
    "smartcare:stats": [
      "리본 AI홈케어 · 통계관리",
      "리본 AI홈케어(/smartcare) 일자별 방문 추이, 유입경로 및 IP 통계를 확인합니다.",
    ],
    "smartcare60:products": [
      "리본 AI홈케어 60 · 제품관리",
      "랜딩(/smartcare60) 제품 영역의 열 수(3열/4열), 노출 제품, 대표 썸네일 및 모델 스펙을 관리합니다.",
    ],
    "smartcare60:applications": [
      "리본 AI홈케어 60 · 신청관리",
      "리본 AI홈케어 60(/smartcare60) 상담 및 설치 신청 내역을 조회하고 상태를 관리합니다.",
    ],
    "smartcare60:stats": [
      "리본 AI홈케어 60 · 통계관리",
      "리본 AI홈케어 60(/smartcare60) 일자별 방문 추이, 유입경로 및 IP 통계를 확인합니다.",
    ],
    "hyodo:applications": [
      "효도한팩 · 신청관리",
      "효도한팩(/hyodo) 상담 및 상품 신청 내역을 조회하고 상태를 관리합니다.",
    ],
    "hyodo:stats": [
      "효도한팩 · 통계관리",
      "효도한팩(/hyodo) 일자별 방문 추이, 유입경로 및 IP 통계를 확인합니다.",
    ],
    security: [
      "보안 · 비밀번호 설정",
      "관리자 콘솔 접속 비밀번호를 안전하게 변경합니다.",
    ],
    partners: [
      "통합 허브 · 제휴사 관리",
      "제휴사 계정을 관리하고 제휴사별 접근 가능한 멤버십 서비스(케어플러스/라이프케어)를 설정합니다.",
    ],
    "careplus:members": ["케어플러스 · 회원관리", "케어플러스 제휴 회원의 개별/엑셀 일괄 등록 및 수정·삭제를 관리합니다."],
    "careplus:services": ["케어플러스 · 서비스관리", "케어플러스 제공 서비스 항목 및 회원별 서비스 이용 현황을 관리합니다."],
    "careplus:applications": ["케어플러스 · 신청관리", "케어플러스 서비스 신청, 제휴사 신청, 1:1 문의를 처리합니다."],
    "careplus:stats": ["케어플러스 · 통계관리", "케어플러스 회원·제휴사·서비스 이용 및 신청 통계를 확인합니다."],
    "careplus:settings": ["케어플러스 · 설정", "케어플러스 멤버십 서비스의 기본 운영 설정을 관리합니다."],
    "lifecare:members": ["라이프케어 · 회원관리", "라이프케어 제휴 회원의 개별/엑셀 일괄 등록 및 수정·삭제를 관리합니다."],
    "lifecare:services": ["라이프케어 · 서비스관리", "라이프케어 제공 서비스 항목 및 회원별 서비스 이용 현황을 관리합니다."],
    "lifecare:applications": ["라이프케어 · 신청관리", "라이프케어 서비스 신청, 제휴사 신청, 1:1 문의를 처리합니다."],
    "lifecare:stats": ["라이프케어 · 통계관리", "라이프케어 회원·제휴사·서비스 이용 및 신청 통계를 확인합니다."],
    "lifecare:settings": ["라이프케어 · 설정", "라이프케어 멤버십 서비스의 기본 운영 설정을 관리합니다."],
  };

  // ── Utilities ──

  function getKstDateStr(offsetDays = 0) {
    const d = new Date(Date.now() + 9 * 60 * 60 * 1000 + offsetDays * 86400000);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, "0");
    const day = String(d.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function escapeHtml(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normalizeAssetUrl(url) {
    const s = String(url || "").trim();
    if (!s) return "";
    if (
      s.startsWith("http://") ||
      s.startsWith("https://") ||
      s.startsWith("/") ||
      s.startsWith("data:")
    ) {
      return s;
    }
    return "/" + s.replace(/^\.?\//, "");
  }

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

  function formatPhone(raw) {
    const d = String(raw || "").replace(/\D/g, "");
    if (d.length === 11) return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
    if (d.length === 10) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
    return raw || "-";
  }

  function showToast(msg, type = "info") {
    const stack = document.getElementById("toastStack");
    if (!stack) return;
    const el = document.createElement("div");
    el.className = `toast ${type === "error" ? "is-error" : type === "success" ? "is-success" : ""}`;
    el.textContent = msg;
    stack.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  function downloadCsv(filename, headers, rows) {
    const escapeCell = (v) => {
      const s = String(v ?? "").replace(/"/g, '""');
      return `"${s}"`;
    };
    const csvLines = [
      headers.map(escapeCell).join(","),
      ...rows.map((r) => r.map(escapeCell).join(",")),
    ];
    const blob = new Blob(["\uFEFF" + csvLines.join("\r\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function callConvex(kind, path, args = {}) {
    const res = await fetch(`${CONVEX_URL}/api/${kind}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path, args, format: "json" }),
    });
    const payload = await res.json().catch(() => null);
    if (!res.ok || !payload || payload.status !== "success") {
      const msg = payload?.errorMessage || `오류가 발생했습니다 (${res.status})`;
      if (msg.includes("인증이 필요") || msg.includes("세션이 만료")) {
        handleLogout(false);
      }
      throw new Error(msg);
    }
    return payload.value;
  }

  const cq = (path, args = {}) => callConvex("query", path, args);
  const cm = (path, args = {}) => callConvex("mutation", path, args);
  const ca = (path, args = {}) => callConvex("action", path, args);

  async function uploadFileToConvex(file) {
    const uploadUrl = await cm("admin:generateUploadUrl", { token: adminToken });
    const res = await fetch(uploadUrl, {
      method: "POST",
      headers: { "Content-Type": file.type || "application/octet-stream" },
      body: file,
    });
    if (!res.ok) throw new Error("파일 업로드에 실패했습니다.");
    const json = await res.json();
    const storageId = json.storageId;
    const publicUrl = await cq("admin:getStorageUrl", {
      token: adminToken,
      storageId,
    });
    return { storageId, publicUrl };
  }

  // ── Modal Helpers ──
  const modalEl = document.getElementById("adminModal");
  const modalTitleEl = document.getElementById("adminModalTitle");
  const modalBodyEl = document.getElementById("adminModalBody");

  function openModal(title, bodyHtml) {
    modalTitleEl.textContent = title;
    modalBodyEl.innerHTML = bodyHtml;
    if (!modalEl.open) modalEl.showModal();
  }

  function closeModal() {
    if (modalEl.open) modalEl.close();
  }

  document.getElementById("adminModalClose")?.addEventListener("click", closeModal);
  modalEl?.addEventListener("click", (e) => {
    if (e.target === modalEl) closeModal();
  });

  // ── Auth & App Bootstrap ──

  async function initAdminApp() {
    const envBadge = document.getElementById("sidebarEnvBadge");
    if (envBadge) {
      const env = window.LIVON_CONVEX_ENV || "unknown";
      envBadge.textContent =
        env === "development" ? "● 개발 서버 (Development)" : "● 운영 서버 (Production)";
    }

    if (adminToken) {
      try {
        const session = await cq("admin:verifyAdminSession", { token: adminToken });
        if (session && session.valid) {
          showAdminShell();
          return;
        }
      } catch {
        // fall through to login
      }
    }
    showLoginScreen();
  }

  function showLoginScreen() {
    document.getElementById("loginView").hidden = false;
    document.getElementById("adminApp").hidden = true;
  }

  function showAdminShell() {
    document.getElementById("loginView").hidden = true;
    document.getElementById("adminApp").hidden = false;
    switchView(currentView);
  }

  function handleLogout(notify = true) {
    adminToken = "";
    localStorage.removeItem(TOKEN_KEY);
    showLoginScreen();
    if (notify) showToast("로그아웃되었습니다.");
  }

  document.getElementById("loginForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const pwInput = document.getElementById("loginPassword");
    const errEl = document.getElementById("loginError");
    const btn = document.getElementById("loginSubmitBtn");
    errEl.hidden = true;
    btn.disabled = true;
    btn.textContent = "인증 중...";

    try {
      const res = await cm("admin:loginAdmin", { password: pwInput.value });
      adminToken = res.token;
      localStorage.setItem(TOKEN_KEY, adminToken);
      pwInput.value = "";
      showToast("관리자 콘솔에 로그인했습니다.", "success");
      showAdminShell();
    } catch (err) {
      errEl.textContent = err.message || "로그인에 실패했습니다.";
      errEl.hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = "관리자 로그인";
    }
  });

  document.getElementById("logoutBtn")?.addEventListener("click", () => handleLogout(true));

  // Collapsible sidebar product groups
  const OPEN_GROUPS_KEY = "livon_admin_open_groups";
  function saveOpenGroups() {
    try {
      const open = Array.from(document.querySelectorAll(".nav-group.is-collapsible.is-open")).map((g) => g.dataset.group);
      localStorage.setItem(OPEN_GROUPS_KEY, JSON.stringify(open));
    } catch {}
  }
  function restoreOpenGroups() {
    let saved = [];
    try {
      saved = JSON.parse(localStorage.getItem(OPEN_GROUPS_KEY) || "[]");
      if (!Array.isArray(saved)) saved = [];
    } catch {
      saved = [];
    }
    document.querySelectorAll(".nav-group.is-collapsible").forEach((g) => {
      const isOpen = saved.includes(g.dataset.group);
      g.classList.toggle("is-open", isOpen);
      g.querySelector(".nav-group-toggle")?.setAttribute("aria-expanded", String(isOpen));
    });
  }
  restoreOpenGroups();
  document.querySelectorAll(".nav-group-toggle").forEach((toggle) => {
    toggle.addEventListener("click", () => {
      const group = toggle.closest(".nav-group");
      if (!group) return;
      const willOpen = !group.classList.contains("is-open");
      group.classList.toggle("is-open", willOpen);
      toggle.setAttribute("aria-expanded", String(willOpen));
      saveOpenGroups();
    });
  });

  // Sidebar navigation
  document.querySelectorAll("[data-nav]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.getElementById("adminSidebar")?.classList.remove("is-open");
      switchView(btn.dataset.nav);
    });
  });

  document.getElementById("openSidebarMobile")?.addEventListener("click", () => {
    document.getElementById("adminSidebar")?.classList.add("is-open");
  });
  document.getElementById("closeSidebarMobile")?.addEventListener("click", () => {
    document.getElementById("adminSidebar")?.classList.remove("is-open");
  });
  document.getElementById("adminLogoLink")?.addEventListener("click", (e) => {
    e.preventDefault();
    document.getElementById("adminSidebar")?.classList.remove("is-open");
    switchView("overview");
  });

  document.getElementById("refreshCurrentBtn")?.addEventListener("click", () => {
    switchView(currentView);
  });

  async function switchView(view) {
    currentView = view;
    document.querySelectorAll("[data-nav]").forEach((b) => {
      const active = b.dataset.nav === view;
      b.classList.toggle("is-active", active);
      if (active) {
        const group = b.closest(".nav-group.is-collapsible");
        if (group && !group.classList.contains("is-open")) {
          group.classList.add("is-open");
          group.querySelector(".nav-group-toggle")?.setAttribute("aria-expanded", "true");
          saveOpenGroups();
        }
      }
    });
    const [title, sub] = VIEW_META[view] || ["관리자 콘솔", ""];
    document.getElementById("pageTitle").textContent = title;
    document.getElementById("pageSubtitle").textContent = sub;

    const main = document.getElementById("adminMainContent");
    main.innerHTML = `<div class="card"><p style="color:var(--muted);margin:0">데이터를 불러오는 중입니다...</p></div>`;

    try {
      if (view === "overview") await renderOverview(main);
      else if (view === "consultations") {
        consultFilter = { status: "all", category: "all", landing: "all", search: "", adLinkCode: "", adLinkLabel: "" };
        await renderConsultations(main);
      }
      else if (view === "careRegistrations") await renderCareRegistrations(main);
      else if (view === "analytics") {
        analyticsState.landingSlug = "all";
        await renderAnalytics(main);
      }
      else if (view === "smartcare60:products") await renderSmartCare60Products(main);
      else if (view === "smartcare:applications" || view === "smartcare60:applications" || view === "hyodo:applications") {
        const slug = view.split(":")[0];
        consultFilter = { status: "all", category: "all", landing: slug, search: "", adLinkCode: "", adLinkLabel: "" };
        await renderConsultations(main);
      }
      else if (view === "smartcare:stats" || view === "smartcare60:stats" || view === "hyodo:stats") {
        const slug = view.split(":")[0];
        analyticsState.landingSlug = slug;
        await renderAnalytics(main);
      }
      else if (view === "hero") await renderHeroManager(main);
      else if (view === "popups") await renderPopupsAndBanner(main);
      else if (view === "landings") await renderLandingsManager(main);
      else if (view === "carechat:kb") await renderCareChatKnowledgeManager(main);
      else if (view === "footer") await renderFooterManager(main);
      else if (view === "smartcare") await renderSmartCareManager(main);
      else if (view === "security") renderSecurityManager(main);
      else if (view === "partners" || view.startsWith("careplus:") || view.startsWith("lifecare:")) {
        const ctx = {
          role: "admin",
          token: adminToken,
          authArgs: () => ({ token: adminToken }),
          cq,
          cm,
          openModal,
          closeModal,
          showToast,
          refreshBadges: refreshMembershipNavBadges,
        };
        if (view === "partners") {
          await window.AdminMembership.renderPartnersHub(main, ctx);
        } else {
          const [svc, sec] = view.split(":");
          await window.AdminMembership.renderServiceView(main, ctx, svc, sec);
        }
      }
      refreshMembershipNavBadges();
    } catch (err) {
      main.innerHTML = `<div class="card"><h3 style="margin-top:0;color:var(--danger)">데이터 로드 오류</h3><p>${escapeHtml(
        err.message
      )}</p></div>`;
    }
  }

  const RECENT_24H_MS = 24 * 60 * 60 * 1000;
  const BASE_DOC_TITLE = document.title || "LivOn Care 통합 관리자";
  const faviconLinkEl = document.querySelector('link[rel~="icon"]');
  const ORIGINAL_FAVICON_URL = faviconLinkEl ? faviconLinkEl.getAttribute("href") || "" : "";
  let faviconBaseImg = null;
  let faviconBaseReady = false;
  let badgePollTimer = null;

  if (ORIGINAL_FAVICON_URL) {
    try {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        faviconBaseImg = img;
        faviconBaseReady = true;
      };
      img.src = ORIGINAL_FAVICON_URL;
    } catch {}
  }

  function isWithin24h(ts, now = Date.now()) {
    const n = Number(ts || 0);
    return n > 0 && now - n <= RECENT_24H_MS;
  }

  function getRowActivity(item, now = Date.now()) {
    const created = Number(item?.createdAt || 0);
    const updated = Number(item?.updatedAt || 0);
    const isModified = updated > 0 && updated > created + 1000 && now - updated <= RECENT_24H_MS;
    const isNew = created > 0 && now - created <= RECENT_24H_MS;
    const kind = isModified ? "updated" : isNew ? "new" : "";
    const rank = kind ? 1 : 0;
    const activityAt = Math.max(created, updated || 0);
    return { kind, rank, activityAt, isNew, isModified };
  }

  function rowActivityClass(item, now = Date.now()) {
    const act = getRowActivity(item, now);
    if (act.kind === "new") return "is-recent-new";
    if (act.kind === "updated") return "is-recent-updated";
    return "";
  }

  function rowActivityTitle(item, now = Date.now()) {
    const act = getRowActivity(item, now);
    if (act.kind === "new") return "신규 등록 (24시간 이내)";
    if (act.kind === "updated") return "수정됨 (24시간 이내)";
    return "";
  }

  function compareRecentActivity(a, b, now = Date.now()) {
    const aa = getRowActivity(a, now);
    const bb = getRowActivity(b, now);
    if (bb.rank !== aa.rank) return bb.rank - aa.rank;
    if (bb.rank === 1 && bb.activityAt !== aa.activityAt) return bb.activityAt - aa.activityAt;
    return 0;
  }

  window.LivonAdminActivity = {
    RECENT_24H_MS,
    isWithin24h,
    getRowActivity,
    rowActivityClass,
    rowActivityTitle,
    compareRecentActivity,
  };

  function updateBrowserTabBadge(count) {
    const n = Math.max(0, Math.floor(Number(count) || 0));
    const label = n > 99 ? "99+" : String(n);
    document.title = n > 0 ? `(${label}) ${BASE_DOC_TITLE}` : BASE_DOC_TITLE;
    if (!faviconLinkEl) return;
    if (n <= 0) {
      if (ORIGINAL_FAVICON_URL) faviconLinkEl.href = ORIGINAL_FAVICON_URL;
      return;
    }
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 64;
      canvas.height = 64;
      const ctx2d = canvas.getContext("2d");
      if (!ctx2d) return;

      let drewBase = false;
      if (faviconBaseReady && faviconBaseImg) {
        try {
          ctx2d.drawImage(faviconBaseImg, 0, 0, 64, 64);
          // Probe CORS taint before drawing badge
          canvas.toDataURL("image/png");
          drewBase = true;
        } catch {
          ctx2d.clearRect(0, 0, 64, 64);
        }
      }
      if (!drewBase) {
        ctx2d.fillStyle = "#004650";
        ctx2d.beginPath();
        ctx2d.roundRect(4, 4, 56, 56, 14);
        ctx2d.fill();
        ctx2d.fillStyle = "#ffffff";
        ctx2d.font = "bold 36px system-ui, sans-serif";
        ctx2d.textAlign = "center";
        ctx2d.textBaseline = "middle";
        ctx2d.fillText("L", 32, 34);
      }

      const fontSize = label.length >= 3 ? 21 : label.length === 2 ? 25 : 28;
      ctx2d.font = `800 ${fontSize}px system-ui, -apple-system, sans-serif`;
      const pillW = Math.max(34, label.length * 15 + 14);
      const pillH = 34;
      const x = Math.max(0, 64 - pillW);
      const y = 0;

      ctx2d.fillStyle = "#e53935";
      ctx2d.strokeStyle = "#ffffff";
      ctx2d.lineWidth = 4;
      ctx2d.beginPath();
      ctx2d.roundRect(x, y + 2, pillW - 2, pillH - 2, 16);
      ctx2d.fill();
      ctx2d.stroke();

      ctx2d.fillStyle = "#ffffff";
      ctx2d.textAlign = "center";
      ctx2d.textBaseline = "middle";
      ctx2d.fillText(label, x + (pillW - 2) / 2, y + 2 + (pillH - 2) / 2 + 1);

      faviconLinkEl.href = canvas.toDataURL("image/png");
    } catch {}
  }

  function syncNavGroupBadges() {
    let grandTotal = 0;
    document.querySelectorAll(".nav-group.is-collapsible").forEach((group) => {
      const groupBadge = group.querySelector(".nav-group-badge");
      let total = 0;
      group.querySelectorAll(".nav-group-items .nav-badge").forEach((b) => {
        if (!b.hidden) {
          const n = parseInt(b.textContent || "0", 10);
          if (Number.isFinite(n) && n > 0) total += n;
        }
      });
      grandTotal += total;
      if (groupBadge) {
        if (total > 0) {
          groupBadge.textContent = String(total);
          groupBadge.hidden = false;
        } else {
          groupBadge.hidden = true;
        }
      }
    });
    updateBrowserTabBadge(grandTotal);
  }

  async function refreshMembershipNavBadges() {
    if (!adminToken) return;
    if (!badgePollTimer) {
      badgePollTimer = setInterval(() => {
        if (adminToken) refreshMembershipNavBadges();
      }, 60 * 1000);
    }
    const setBadge = (id, count) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (count > 0) {
        el.textContent = String(count);
        el.hidden = false;
      } else {
        el.hidden = true;
      }
    };
    const now = Date.now();
    try {
      const [b, consultData, careRegData] = await Promise.all([
        cq("memberships:getNavBadges", { token: adminToken }).catch(() => null),
        cq("admin:listConsultations", { token: adminToken }).catch(() => null),
        cq("admin:listCareRegistrations", { token: adminToken }).catch(() => null),
      ]);
      if (b) {
        setBadge("badge-careplus:members", b?.careplus?.newMembers || 0);
        setBadge("badge-careplus:applications", b?.careplus?.pendingTotal || 0);
        setBadge("badge-lifecare:members", b?.lifecare?.newMembers || 0);
        setBadge("badge-lifecare:applications", b?.lifecare?.pendingTotal || 0);
      }
      if (consultData) {
        const items = consultData.items || [];
        const dedicated = new Set(["smartcare", "smartcare60", "hyodo"]);
        setBadge(
          "navPendingBadge",
          items.filter((i) => !dedicated.has(i.landingSlug) && i.status === "pending" && isWithin24h(i.createdAt, now)).length
        );
        setBadge(
          "badge-smartcare:applications",
          items.filter((i) => i.landingSlug === "smartcare" && i.status === "pending" && isWithin24h(i.createdAt, now)).length
        );
        setBadge(
          "badge-smartcare60:applications",
          items.filter((i) => i.landingSlug === "smartcare60" && i.status === "pending" && isWithin24h(i.createdAt, now)).length
        );
        setBadge(
          "badge-hyodo:applications",
          items.filter((i) => i.landingSlug === "hyodo" && i.status === "pending" && isWithin24h(i.createdAt, now)).length
        );
      }
      if (careRegData) {
        const careReg24h = (careRegData.items || []).filter(
          (r) => r.status === "pending" && isWithin24h(r.createdAt, now)
        ).length;
        setBadge("navCareRegBadge", careReg24h);
      }
      syncNavGroupBadges();
    } catch {}
  }

  function updatePendingNavBadge(count) {
    const badge = document.getElementById("navPendingBadge");
    if (!badge) return;
    if (count > 0) {
      badge.textContent = String(count);
      badge.hidden = false;
    } else {
      badge.hidden = true;
    }
    syncNavGroupBadges();
  }

  function renderStatusBadge(status) {
    const m = STATUS_META[status] || { label: status, cls: "status-cancelled" };
    return `<span class="badge ${m.cls}">${escapeHtml(m.label)}</span>`;
  }

  function renderChannelBadge(ch) {
    const m = CHANNEL_META[ch] || { label: ch || "기타", cls: "ch-direct" };
    return `<span class="ch-badge ${m.cls}">${escapeHtml(m.label)}</span>`;
  }

  // ═══════════════════════════════════════════════════════
  // 1. OVERVIEW DASHBOARD
  // ═══════════════════════════════════════════════════════
  async function renderOverview(container) {
    const data = await cq("admin:getAdminOverview", { token: adminToken });

    container.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card highlight">
          <small>신규 상담 대기</small>
          <strong>${data.pendingCount}건</strong>
          <span>진행·보류 ${data.consultingCount}건 / 누적 ${data.totalConsultations}건</span>
        </div>
        <div class="kpi-card">
          <small>오늘 페이지뷰 (PV)</small>
          <strong>${data.todayPv.toLocaleString()}</strong>
          <span>기준일: ${escapeHtml(data.todayKey)} (KST)</span>
        </div>
        <div class="kpi-card">
          <small>오늘 순방문자 / 고유 IP</small>
          <strong>${data.todayUv.toLocaleString()}명</strong>
          <span>고유 IP ${data.todayIps.toLocaleString()}개</span>
        </div>
        <div class="kpi-card">
          <small>팝업 · 상단 띠배너</small>
          <strong>${data.activePopupsCount}개 활성</strong>
          <span>상단 가로 배너: ${data.topBannerActive ? "노출 중" : "비활성"}</span>
        </div>
        <div class="kpi-card">
          <small>복제 랜딩페이지</small>
          <strong>${data.activeLandingsCount}개 운영</strong>
          <span>전체 생성 ${data.totalLandingsCount}개</span>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3>빠른 관리 바로가기</h3>
            <p>자주 사용하는 사이트 운영 메뉴로 즉시 이동합니다.</p>
          </div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:10px">
          <button class="btn btn-primary" data-jump="consultations">✉ 미처리 상담 확인 (${data.pendingCount})</button>
          <button class="btn btn-secondary" data-jump="hero">🖼 히어로 배경 변경</button>
          <button class="btn btn-secondary" data-jump="popups">❐ 상단 배너 · 팝업 설정</button>
          <button class="btn btn-secondary" data-jump="landings">⧉ 새 랜딩페이지 복제</button>
          <button class="btn btn-secondary" data-jump="footer">☰ 하단 푸터 정보 수정</button>
          <button class="btn btn-secondary" data-jump="analytics">📊 유입경로 · IP 분석</button>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-head">
            <div>
              <h3>최근 접수된 상담</h3>
              <p>가장 최근 접수된 신청 6건입니다.</p>
            </div>
            <button class="btn btn-secondary btn-sm" data-jump="consultations">전체보기 →</button>
          </div>
          ${
            data.recentConsultations.length
              ? `<div class="table-wrap">
                  <table class="data-table">
                    <thead><tr><th>구분</th><th>신청자</th><th>연락처</th><th>상태</th><th>일시</th></tr></thead>
                    <tbody>
                      ${data.recentConsultations
                        .map(
                          (c) => `
                        <tr>
                          <td><b>${escapeHtml(c.category)}</b><br><small style="color:var(--muted)">${escapeHtml(
                            c.landingSlug === "main"
                              ? "메인"
                              : c.landingSlug === "smartcare" || c.landingSlug === "smartcare60"
                              ? `/${c.landingSlug}`
                              : `/l/${c.landingSlug}`
                          )}</small></td>
                          <td>${escapeHtml(c.name)}</td>
                          <td class="mono">${escapeHtml(formatPhone(c.phone))}</td>
                          <td>${renderStatusBadge(c.status)}</td>
                          <td style="font-size:11.5px;color:var(--muted)">${formatDateTime(
                            c.createdAt
                          )}</td>
                        </tr>`
                        )
                        .join("")}
                    </tbody>
                  </table>
                </div>`
              : `<div class="empty-box">접수된 상담 내역이 없습니다.</div>`
          }
        </div>

        <div class="card">
          <div class="card-head">
            <div>
              <h3>오늘 실시간 방문 유입 · IP</h3>
              <p>오늘 접속한 방문자의 IP와 유입 채널입니다.</p>
            </div>
            <button class="btn btn-secondary btn-sm" data-jump="analytics">상세 통계 →</button>
          </div>
          ${
            data.recentVisits.length
              ? `<div class="table-wrap">
                  <table class="data-table">
                    <thead><tr><th>시간</th><th>접속 IP</th><th>유입채널</th><th>랜딩</th><th>기기</th></tr></thead>
                    <tbody>
                      ${data.recentVisits
                        .map(
                          (v) => `
                        <tr>
                          <td style="font-size:11.5px;color:var(--muted)">${formatDateTime(
                            v.timestamp
                          ).slice(11)}</td>
                          <td class="mono">${escapeHtml(v.ip)}</td>
                          <td>${renderChannelBadge(v.channel)} <small style="color:var(--muted)">${escapeHtml(
                            v.referrerDomain
                          )}</small></td>
                          <td>${escapeHtml(
                            v.landingSlug === "main"
                              ? "메인"
                              : v.landingSlug === "smartcare" || v.landingSlug === "smartcare60"
                              ? `/${v.landingSlug}`
                              : `/l/${v.landingSlug}`
                          )}</td>
                          <td>${escapeHtml(v.deviceType)}</td>
                        </tr>`
                        )
                        .join("")}
                    </tbody>
                  </table>
                </div>`
              : `<div class="empty-box">오늘 기록된 방문 로그가 아직 없습니다.<br><small>홈페이지를 열면 실시간으로 IP와 유입경로가 자동 집계됩니다.</small></div>`
          }
        </div>
      </div>
    `;

    container.querySelectorAll("[data-jump]").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.jump));
    });
  }

  // ═══════════════════════════════════════════════════════
  // 2. CONSULTATION CRM MANAGEMENT
  // ═══════════════════════════════════════════════════════
  async function renderConsultations(container) {
    const data = await cq("admin:listConsultations", { token: adminToken });
    consultationsCache = data;
    const dedicated = new Set(["smartcare", "smartcare60", "hyodo"]);
    const now = Date.now();
    const rebornPending = (data.items || []).filter(
      (i) => !dedicated.has(i.landingSlug) && i.status === "pending" && isWithin24h(i.createdAt, now)
    ).length;
    updatePendingNavBadge(rebornPending);
    paintConsultationView(container);
  }

  let careRegCache = { items: [], statusCounts: {} };
  let careRegFilter = { status: "all", search: "" };
  const CARE_REG_STATUS = {
    pending: { label: "신규 등록", cls: "badge-pending" },
    consulting: { label: "확인 중", cls: "badge-consulting" },
    assigned: { label: "배정 완료", cls: "badge-matched" },
    completed: { label: "처리 완료", cls: "badge-completed" },
    cancelled: { label: "취소", cls: "badge-cancelled" },
  };

  async function renderCareRegistrations(container) {
    const data = await cq("admin:listCareRegistrations", { token: adminToken });
    careRegCache = data || { items: [], statusCounts: {} };
    const badge = document.getElementById("navCareRegBadge");
    if (badge) {
      const n = (careRegCache.items || []).filter(
        (r) => r.status === "pending" && isWithin24h(r.createdAt)
      ).length;
      badge.textContent = String(n);
      badge.hidden = n <= 0;
      syncNavGroupBadges();
    }
    paintCareRegView(container);
  }

  function paintCareRegView(container) {
    const items = careRegCache.items || [];
    const sc = careRegCache.statusCounts || {};
    const filtered = items
      .filter((r) => {
        if (careRegFilter.status !== "all" && r.status !== careRegFilter.status) return false;
        if (careRegFilter.search) {
          const q = careRegFilter.search.toLowerCase();
          const hay = `${r.registrationCode} ${r.receiverName} ${r.receiverPhone} ${r.patientName} ${r.patientPhone} ${r.hospitalName || ""} ${r.detailAddress} ${r.accidentDetail}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => compareRecentActivity(a, b) || (b.createdAt || 0) - (a.createdAt || 0));

    const tabs = [
      ["all", "전체", items.length],
      ["pending", "신규 등록", sc.pending || 0],
      ["consulting", "확인 중", sc.consulting || 0],
      ["assigned", "배정 완료", sc.assigned || 0],
      ["completed", "처리 완료", sc.completed || 0],
      ["cancelled", "취소", sc.cancelled || 0],
    ];

    container.innerHTML = `
      <div class="status-pills">
        ${tabs
          .map(
            ([k, lbl, cnt]) => `
          <button type="button" class="status-pill ${careRegFilter.status === k ? "is-active" : ""}" data-cr-status="${k}">
            <span>${lbl}</span><b>${cnt}</b>
          </button>`
          )
          .join("")}
      </div>
      <div class="card">
        <div class="toolbar">
          <input type="search" id="crSearchInput" class="input" placeholder="등록번호, 접수자, 간병대상자, 연락처, 병원명 검색..." value="${escapeHtml(careRegFilter.search)}" style="max-width:340px">
          <button type="button" class="btn btn-secondary btn-sm" id="crRefreshBtn">↻ 새로고침</button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>등록번호 / 일시</th>
                <th>접수자</th>
                <th>간병대상자 (관계)</th>
                <th>신청 내역</th>
                <th>장소 · 주소</th>
                <th>상태</th>
                <th>관리</th>
              </tr>
            </thead>
            <tbody>
              ${
                filtered.length
                  ? filtered
                      .map((r) => {
                        const st = CARE_REG_STATUS[r.status] || CARE_REG_STATUS.pending;
                        const loc = [r.hospitalName, r.hospitalRoom].filter(Boolean).join(" ") || r.baseAddress || "";
                        return `
                      <tr class="is-clickable ${rowActivityClass(r)}" title="${escapeHtml(rowActivityTitle(r))}" data-cr-row="${escapeHtml(r._id)}">
                        <td>
                          <strong>${escapeHtml(r.registrationCode)}</strong>
                          <div style="font-size:11px;color:var(--muted)">${formatDateTime(r.createdAt)}</div>
                        </td>
                        <td>
                          <strong>${escapeHtml(r.receiverName)}</strong> (${escapeHtml(r.receiverGender)})
                          <div style="font-size:12px;color:var(--muted)">${escapeHtml(r.receiverPhone)}</div>
                        </td>
                        <td>
                          <strong>${escapeHtml(r.patientName)}</strong>
                          <div style="font-size:12px;color:var(--muted)">${escapeHtml(r.patientPhone)} · ${escapeHtml(r.relation)}</div>
                        </td>
                        <td>
                          <span>${escapeHtml(r.accidentType)} · ${escapeHtml(r.applyType)}</span>
                          <div style="font-size:12px;color:var(--muted)">시작 ${escapeHtml(r.startDate)} · ${escapeHtml(r.expectedDays)}일 · 거동 ${escapeHtml(r.mobility)}</div>
                        </td>
                        <td>
                          <div>${escapeHtml(loc || "-")}</div>
                          <div style="font-size:12px;color:var(--muted)">${escapeHtml(r.detailAddress)}</div>
                        </td>
                        <td><span class="badge ${st.cls}">${st.label}</span></td>
                        <td>
                          <button type="button" class="btn btn-secondary btn-sm" data-cr-detail="${escapeHtml(r._id)}">상세</button>
                        </td>
                      </tr>`;
                      })
                      .join("")
                  : `<tr><td colspan="7" style="text-align:center;padding:32px;color:var(--muted)">접수된 간병 등록 내역이 없습니다.</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.querySelectorAll("[data-cr-status]").forEach((btn) => {
      btn.addEventListener("click", () => {
        careRegFilter.status = btn.dataset.crStatus;
        paintCareRegView(container);
      });
    });
    const searchEl = container.querySelector("#crSearchInput");
    if (searchEl) {
      searchEl.addEventListener("input", () => {
        careRegFilter.search = searchEl.value.trim();
        paintCareRegView(container);
      });
    }
    container.querySelector("#crRefreshBtn")?.addEventListener("click", () => renderCareRegistrations(container));
    container.querySelectorAll("tr[data-cr-row]").forEach((row) => {
      row.addEventListener("click", () => {
        const item = items.find((x) => x._id === row.dataset.crRow);
        if (item) openCareRegDetailModal(item, container);
      });
    });
    container.querySelectorAll("[data-cr-detail]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const item = items.find((x) => x._id === btn.dataset.crDetail);
        if (item) openCareRegDetailModal(item, container);
      });
    });
  }

  function openCareRegDetailModal(item, container) {
    const st = CARE_REG_STATUS[item.status] || CARE_REG_STATUS.pending;
    const addressText = [item.hospitalName, item.hospitalRoom, item.baseAddress, item.detailAddress]
      .filter(Boolean)
      .join(" ");
    const bodyHtml = `
      <div class="cr-detail-hero">
        <div>
          <div class="cr-detail-code">${escapeHtml(item.registrationCode)}</div>
          <div class="cr-detail-date">접수일시 · ${formatDateTime(item.createdAt)}</div>
        </div>
        <span class="badge ${st.cls}">${st.label}</span>
      </div>

      <div class="modal-section-card">
        <div class="modal-section-title"><span class="modal-section-num">1</span>접수자 · 간병대상자 정보</div>
        <div class="cr-info-grid">
          <div class="cr-info-item">
            <small>접수자</small>
            <strong>${escapeHtml(item.receiverName)} <span>(${escapeHtml(item.receiverGender)})</span></strong>
            <div class="cr-info-sub mono">${escapeHtml(formatPhone(item.receiverPhone))}</div>
          </div>
          <div class="cr-info-item">
            <small>간병대상자 · 관계 <em class="cr-rel-pill">${escapeHtml(item.relation)}</em></small>
            <strong>${escapeHtml(item.patientName)}</strong>
            <div class="cr-info-sub mono">${escapeHtml(formatPhone(item.patientPhone))}</div>
          </div>
        </div>
      </div>

      <div class="modal-section-card">
        <div class="modal-section-title"><span class="modal-section-num">2</span>서비스 신청 및 장소 내역</div>
        <div class="cr-tag-row">
          <span class="cr-tag">사고유형: <b>${escapeHtml(item.accidentType)}</b></span>
          <span class="cr-tag">신청유형: <b>${escapeHtml(item.applyType)}</b></span>
          <span class="cr-tag">거동 가능: <b>${escapeHtml(item.mobility)}</b></span>
        </div>
        <div class="cr-info-grid" style="margin-top:12px">
          <div class="cr-info-item">
            <small>간병시작 희망일 / 예상 기간</small>
            <strong>${escapeHtml(item.startDate)} · ${escapeHtml(item.expectedDays)}일</strong>
          </div>
          <div class="cr-info-item">
            <small>사고일자</small>
            <strong>${item.accidentDate ? escapeHtml(item.accidentDate) : "-"}</strong>
          </div>
          <div class="cr-info-item cr-span-2">
            <small>장소 · 주소</small>
            <div class="cr-info-text">${escapeHtml(addressText || "-")}</div>
          </div>
        </div>
        <div class="cr-detail-box" style="margin-top:12px">
          <small>사고(발병) 경위</small>
          <p>${escapeHtml(item.accidentDetail)}</p>
        </div>
        ${
          item.customerNotes
            ? `<div class="cr-detail-box is-note" style="margin-top:10px">
                <small>고객 확인사항</small>
                <p>${escapeHtml(item.customerNotes)}</p>
              </div>`
            : ""
        }
      </div>

      <div class="modal-section-card">
        <div class="modal-section-title"><span class="modal-section-num">3</span>진행 상태 및 관리자 메모</div>
        <label class="field">
          <span>진행 상태</span>
          <select id="crModalStatus" class="input">
            ${Object.entries(CARE_REG_STATUS)
              .map(([k, v]) => `<option value="${k}" ${item.status === k ? "selected" : ""}>${v.label}</option>`)
              .join("")}
          </select>
        </label>
        <label class="field" style="margin-bottom:0">
          <span>관리자 메모</span>
          <textarea id="crModalMemo" class="input" rows="3" placeholder="배정 간병인, 진행 메모 등을 입력하세요">${escapeHtml(item.adminMemo || "")}</textarea>
        </label>
      </div>

      <div class="cr-modal-footer">
        <button type="button" class="btn btn-secondary" id="crModalDeleteBtn" style="color:#c92a2a;border-color:#f3d0d0;background:#fff5f5">삭제</button>
        <div style="display:flex;gap:8px">
          <button type="button" class="btn btn-secondary" id="crModalCancelBtn">닫기</button>
          <button type="button" class="btn btn-primary" id="crModalSaveBtn">저장하기</button>
        </div>
      </div>
    `;
    openModal(`간병 등록 상세 (${escapeHtml(item.registrationCode)})`, bodyHtml);
    document.getElementById("crModalCancelBtn")?.addEventListener("click", closeModal);
    document.getElementById("crModalSaveBtn")?.addEventListener("click", async () => {
      const status = document.getElementById("crModalStatus")?.value;
      const adminMemo = document.getElementById("crModalMemo")?.value || "";
      await cm("admin:updateCareRegistration", { token: adminToken, id: item._id, status, adminMemo });
      closeModal();
      showToast("간병 등록 상태가 저장되었습니다.");
      await renderCareRegistrations(container);
    });
    document.getElementById("crModalDeleteBtn")?.addEventListener("click", async () => {
      if (!confirm("해당 간병 등록 내역을 삭제하시겠습니까?")) return;
      await cm("admin:deleteCareRegistration", { token: adminToken, id: item._id });
      closeModal();
      showToast("간병 등록 내역이 삭제되었습니다.");
      await renderCareRegistrations(container);
    });
  }

  const DEDICATED_PRODUCT_SLUGS = new Set(["smartcare", "smartcare60", "hyodo"]);

  function getScopedConsultationBaseItems() {
    const items = consultationsCache.items || [];
    if (consultFilter.adLinkCode) {
      return items;
    }
    if (currentView === "consultations") {
      return items.filter((item) => !DEDICATED_PRODUCT_SLUGS.has(item.landingSlug));
    }
    if (
      currentView === "smartcare:applications" ||
      currentView === "smartcare60:applications" ||
      currentView === "hyodo:applications"
    ) {
      const slug = currentView.split(":")[0];
      return items.filter((item) => item.landingSlug === slug);
    }
    return items;
  }

  function getFilteredConsultations() {
    return getScopedConsultationBaseItems().filter((item) => {
      if (consultFilter.adLinkCode) {
        if ((item.adLinkCode || "").toLowerCase() !== consultFilter.adLinkCode.toLowerCase()) {
          return false;
        }
      }
      if (consultFilter.status !== "all" && item.status !== consultFilter.status)
        return false;
      if (consultFilter.category !== "all" && item.category !== consultFilter.category)
        return false;
      if (
        consultFilter.landing !== "all" &&
        item.landingSlug !== consultFilter.landing
      )
        return false;
      if (consultFilter.search) {
        const q = consultFilter.search.toLowerCase();
        const hay = `${item.requestCode} ${item.name} ${item.phone} ${item.summary} ${item.productCode || ""} ${item.productName || ""} ${item.selectedOption || ""} ${item.adChannel || ""} ${item.adCampaign || ""} ${item.adLinkCode || ""} ${item.assignee} ${item.adminMemo} ${item.ip}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function paintConsultationView(container) {
    const baseItems = getScopedConsultationBaseItems();
    const sc = { all: baseItems.length };
    const cc = { all: baseItems.length };
    for (const item of baseItems) {
      sc[item.status] = (sc[item.status] || 0) + 1;
      cc[item.category] = (cc[item.category] || 0) + 1;
    }
    const filtered = getFilteredConsultations().sort(
      (a, b) => compareRecentActivity(a, b) || (b.createdAt || 0) - (a.createdAt || 0)
    );

    const landingSet = new Map([["main", "공식 메인 홈페이지"]]);
    if (currentView !== "consultations") {
      landingSet.set("smartcare", "리본 AI홈케어");
      landingSet.set("smartcare60", "리본 AI홈케어 60");
      landingSet.set("hyodo", "효도한팩");
    }
    for (const i of baseItems) {
      if (i.landingSlug) landingSet.set(i.landingSlug, i.landingName || landingSet.get(i.landingSlug) || i.landingSlug);
    }

    const statusOrder = [
      ["all", "전체"],
      ["pending", "신규 접수"],
      ["consulting", "상담 진행중"],
      ["hold", "보류 · 재연락"],
      ["matched", "배정 · 계약진행"],
      ["completed", "처리 완료"],
      ["cancelled", "취소 · 종결"],
    ];

    container.innerHTML = `
      ${
        consultFilter.adLinkCode
          ? `<div class="lp-drill-banner">
              <div>선택된 광고링크 유입 고객만 보는 중: <b>${escapeHtml(
                consultFilter.adLinkLabel || consultFilter.adLinkCode
              )}</b> <code class="mono" style="margin-left:6px;font-size:12px">?ch=${escapeHtml(
              consultFilter.adLinkCode
            )}</code> · 총 <b>${filtered.length}건</b></div>
              <button type="button" class="btn btn-secondary btn-sm" id="clearAdLinkFilterBtn">필터 해제 (전체 보기)</button>
            </div>`
          : ""
      }
      <div class="status-pills">
        ${statusOrder
          .map(
            ([key, label]) => `
          <button type="button" class="status-pill ${
            consultFilter.status === key ? "is-active" : ""
          }" data-status-tab="${key}">
            <span>${label}</span>
            <b>${sc[key] || 0}</b>
          </button>`
          )
          .join("")}
      </div>

      <div class="card">
        <div class="toolbar">
          <select id="consultCategoryFilter">
            <option value="all" ${consultFilter.category === "all" ? "selected" : ""}>모든 상담 유형 (${cc.all || 0})</option>
            <option value="care" ${consultFilter.category === "care" ? "selected" : ""}>간병 신청 (${cc.care || 0})</option>
            <option value="membership" ${consultFilter.category === "membership" ? "selected" : ""}>멤버십 문의 (${cc.membership || 0})</option>
            <option value="caregiver" ${consultFilter.category === "caregiver" ? "selected" : ""}>간병인 지원 (${cc.caregiver || 0})</option>
            <option value="partner" ${consultFilter.category === "partner" ? "selected" : ""}>기업·제휴 문의 (${cc.partner || 0})</option>
          </select>

          <select id="consultLandingFilter">
            <option value="all">모든 랜딩페이지</option>
            ${Array.from(landingSet.entries())
              .map(
                ([slug, name]) =>
                  `<option value="${escapeHtml(slug)}" ${
                    consultFilter.landing === slug ? "selected" : ""
                  }>${escapeHtml(name)} (${escapeHtml(slug)})</option>`
              )
              .join("")}
          </select>

          <input type="search" id="consultSearchInput" class="search-input" placeholder="이름, 연락처, 접수번호, 지역, 메모, IP 검색..." value="${escapeHtml(
            consultFilter.search
          )}">

          <button type="button" class="btn btn-secondary btn-sm" id="exportConsultCsvBtn">엑셀(CSV) 다운로드 ⬇</button>
        </div>

        ${
          filtered.length
            ? `<div class="table-wrap">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>접수번호 · 일시</th>
                      <th>유형</th>
                      <th>신청자 · 연락처</th>
                      <th>주요 신청내용</th>
                      <th>유입 랜딩 · 경로</th>
                      <th>담당자 · 우선순위</th>
                      <th>상태값 구분 (즉시변경)</th>
                      <th>상세</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${filtered
                      .map((item) => {
                        const pMeta =
                          PRIORITY_META[item.priority] || PRIORITY_META.normal;
                        return `
                      <tr class="${rowActivityClass(item)}" title="${escapeHtml(rowActivityTitle(item))}" data-consult-row="${escapeHtml(item.id)}" data-consult-cat="${escapeHtml(
                          item.category
                        )}">
                        <td>
                          <b class="mono">${escapeHtml(item.requestCode)}</b><br>
                          <small style="color:var(--muted)">${formatDateTime(
                            item.createdAt
                          )}</small>
                        </td>
                        <td><b>${escapeHtml(item.categoryLabel)}</b></td>
                        <td>
                          <b>${escapeHtml(item.name)}</b><br>
                          <a href="tel:${escapeHtml(
                            item.phone
                          )}" class="mono" style="color:var(--blue)">${escapeHtml(
                          formatPhone(item.phone)
                        )}</a>
                        </td>
                        <td style="max-width:250px">
                          <div>${escapeHtml(item.summary)}</div>
                          ${
                            item.adminMemo
                              ? `<small style="color:var(--rose);display:block;margin-top:3px">📝 ${escapeHtml(
                                  item.adminMemo.slice(0, 42)
                                )}</small>`
                              : ""
                          }
                        </td>
                        <td>
                          <div style="font-size:12px;font-weight:600">${escapeHtml(
                            item.landingSlug === "main"
                              ? "메인 홈페이지"
                              : item.landingName
                          )}</div>
                          ${
                            item.adChannel || item.adLinkCode
                              ? `<div style="margin-top:3px;display:flex;flex-wrap:wrap;gap:4px;align-items:center">
                                  <span class="lp-ad-channel-badge" style="padding:1px 6px;font-size:10.5px">${escapeHtml(
                                    item.adChannel || "광고링크"
                                  )}</span>
                                  ${
                                    item.adCampaign
                                      ? `<small style="color:var(--ink);font-weight:600">${escapeHtml(
                                          item.adCampaign
                                        )}</small>`
                                      : ""
                                  }
                                </div>`
                              : ""
                          }
                          <div style="margin-top:3px">${renderChannelBadge(
                            item.channel
                          )} ${
                          item.ip
                            ? `<small class="mono" style="color:var(--muted)">${escapeHtml(
                                item.ip
                              )}</small>`
                            : ""
                        }</div>
                        </td>
                        <td>
                          <span class="badge ${pMeta.cls}">${pMeta.label}</span>
                          <div style="font-size:12px;color:var(--muted);margin-top:3px">${escapeHtml(
                            item.assignee || "미배정"
                          )}</div>
                        </td>
                        <td>
                          <select class="inline-select" data-quick-status="${escapeHtml(
                            item.id
                          )}" data-quick-cat="${escapeHtml(item.category)}">
                            ${Object.entries(STATUS_META)
                              .map(
                                ([stKey, stVal]) =>
                                  `<option value="${stKey}" ${
                                    item.status === stKey ? "selected" : ""
                                  }>${stVal.label}</option>`
                              )
                              .join("")}
                          </select>
                        </td>
                        <td>
                          <button type="button" class="btn btn-secondary btn-sm" data-open-consult="${escapeHtml(
                            item.id
                          )}">상세/메모</button>
                        </td>
                      </tr>`;
                      })
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : `<div class="empty-box">조건에 해당하는 상담 내역이 없습니다.</div>`
        }
      </div>
    `;

    // Event bindings
    container.querySelector("#clearAdLinkFilterBtn")?.addEventListener("click", () => {
      consultFilter.adLinkCode = "";
      consultFilter.adLinkLabel = "";
      paintConsultationView(container);
    });

    container.querySelectorAll("[data-status-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        consultFilter.status = btn.dataset.statusTab;
        paintConsultationView(container);
      });
    });

    container.querySelector("#consultCategoryFilter")?.addEventListener("change", (e) => {
      consultFilter.category = e.target.value;
      paintConsultationView(container);
    });

    container.querySelector("#consultLandingFilter")?.addEventListener("change", (e) => {
      consultFilter.landing = e.target.value;
      paintConsultationView(container);
    });

    const searchEl = container.querySelector("#consultSearchInput");
    searchEl?.addEventListener("input", (e) => {
      consultFilter.search = e.target.value;
      paintConsultationView(container);
      const nextInput = container.querySelector("#consultSearchInput");
      if (nextInput) {
        nextInput.focus();
        nextInput.setSelectionRange(nextInput.value.length, nextInput.value.length);
      }
    });

    container.querySelectorAll("[data-quick-status]").forEach((sel) => {
      sel.addEventListener("change", async (e) => {
        const newStatus = e.target.value;
        const id = sel.dataset.quickStatus;
        const category = sel.dataset.quickCat;
        try {
          await cm("admin:updateConsultation", {
            token: adminToken,
            category,
            id,
            status: newStatus,
            historyNote: "목록에서 상태 즉시 변경",
          });
          showToast(
            `상담 상태가 [${STATUS_META[newStatus]?.label || newStatus}](으)로 변경되었습니다.`,
            "success"
          );
          await renderConsultations(container);
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    });

    container.querySelectorAll("tr[data-consult-row]").forEach((row) => {
      row.addEventListener("click", (e) => {
        if (e.target.closest("button, a, select, input, textarea, label")) return;
        const item = (consultationsCache.items || []).find(
          (x) => x.id === row.dataset.consultRow
        );
        if (item) openConsultationModal(item, container);
      });
    });

    container.querySelectorAll("[data-open-consult]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const item = (consultationsCache.items || []).find(
          (x) => x.id === btn.dataset.openConsult
        );
        if (item) openConsultationModal(item, container);
      });
    });

    container.querySelector("#exportConsultCsvBtn")?.addEventListener("click", () => {
      const rows = filtered.map((i) => [
        i.requestCode,
        formatDateTime(i.createdAt),
        i.categoryLabel,
        STATUS_META[i.status]?.label || i.status,
        PRIORITY_META[i.priority]?.label || i.priority,
        i.name,
        formatPhone(i.phone),
        i.summary,
        i.assignee || "",
        i.adminMemo || "",
        i.landingName,
        i.adChannel || "",
        i.adCampaign || "",
        i.adLinkCode || "",
        i.channel,
        i.ip || "",
      ]);
      downloadCsv(
        `LivOn Care_상담내역_${getKstDateStr(0)}.csv`,
        [
          "접수번호",
          "접수일시",
          "상담유형",
          "상태",
          "우선순위",
          "신청자",
          "연락처",
          "신청내용",
          "담당자",
          "상담메모",
          "유입랜딩",
          "광고채널",
          "광고캠페인",
          "추적코드",
          "유입채널",
          "접속IP",
        ],
        rows
      );
    });
  }

  function openConsultationModal(item, parentContainer) {
    const historyHtml =
      item.statusHistory && item.statusHistory.length
        ? `<ul class="history-list">
            ${[...item.statusHistory]
              .reverse()
              .map(
                (h) => `
              <li>
                ${renderStatusBadge(h.status)}
                <b style="margin-left:6px">${escapeHtml(h.changedBy || "관리자")}</b>
                <span style="color:var(--muted);float:right">${formatDateTime(
                  h.changedAt
                )}</span>
                ${
                  h.note
                    ? `<div style="margin-top:4px;color:#46524c">${escapeHtml(
                        h.note
                      )}</div>`
                    : ""
                }
              </li>`
              )
              .join("")}
          </ul>`
        : `<p style="color:var(--muted);font-size:12.5px">기록된 상태 변경 이력이 없습니다.</p>`;

    openModal(
      `[${item.categoryLabel}] 상담 상세 관리`,
      `
      <div class="card" style="background:#fafbf9;margin-bottom:16px">
        <div class="field-row" style="gap:10px">
          ${item.details
            .map(
              (d) => `
            <div style="grid-column:${
              d.value && d.value.length > 30 ? "1 / -1" : "auto"
            }">
              <small style="color:var(--muted);display:block">${escapeHtml(
                d.label
              )}</small>
              <strong style="font-size:14px;white-space:pre-wrap">${escapeHtml(
                d.label.includes("연락처") ? formatPhone(d.value) : d.value
              )}</strong>
            </div>`
            )
            .join("")}
        </div>
        <hr style="border:0;border-top:1px solid var(--line);margin:14px 0">
        <div style="font-size:12px;color:var(--muted);display:flex;flex-wrap:wrap;gap:14px">
          <span><b>유입 랜딩:</b> ${escapeHtml(item.landingName)} (${escapeHtml(
        item.landingSlug
      )})</span>
          <span><b>유입 채널:</b> ${renderChannelBadge(item.channel)}</span>
          <span><b>신청 IP:</b> <code class="mono">${escapeHtml(
            item.ip || "미기록"
          )}</code></span>
          ${
            item.adChannel || item.adLinkCode
              ? `<span><b>광고링크:</b> <span class="lp-ad-channel-badge" style="padding:1px 6px;font-size:11px">${escapeHtml(
                  item.adChannel || "광고"
                )}</span> ${escapeHtml(item.adCampaign || "")} <code class="mono">?ch=${escapeHtml(
                  item.adLinkCode || "-"
                )}</code> (${escapeHtml(item.adPartnerName || "직영")})</span>`
              : ""
          }
          ${
            item.utmSource || item.utmCampaign
              ? `<span><b>UTM:</b> ${escapeHtml(item.utmSource)} / ${escapeHtml(
                  item.utmMedium
                )} / ${escapeHtml(item.utmCampaign)}</span>`
              : ""
          }
          ${
            item.referrer
              ? `<span style="width:100%"><b>상세 Referrer:</b> ${escapeHtml(
                  item.referrer
                )}</span>`
              : ""
          }
        </div>
      </div>

      <form id="consultDetailForm">
        <div class="field-row-3">
          <label class="field">
            <span>진행 상태값</span>
            <select name="status">
              ${Object.entries(STATUS_META)
                .map(
                  ([k, v]) =>
                    `<option value="${k}" ${item.status === k ? "selected" : ""}>${
                      v.label
                    }</option>`
                )
                .join("")}
            </select>
          </label>
          <label class="field">
            <span>우선순위</span>
            <select name="priority">
              <option value="normal" ${item.priority === "normal" ? "selected" : ""}>보통</option>
              <option value="high" ${item.priority === "high" ? "selected" : ""}>중요</option>
              <option value="urgent" ${item.priority === "urgent" ? "selected" : ""}>긴급</option>
            </select>
          </label>
          <label class="field">
            <span>담당 상담사</span>
            <input type="text" name="assignee" value="${escapeHtml(
              item.assignee
            )}" placeholder="예: 김상담 매니저">
          </label>
        </div>

        <label class="field">
          <span>관리자 상담 메모 (내부 공유용)</span>
          <textarea name="adminMemo" rows="4" placeholder="환자 상태, 통화 결과, 예상 비용 안내 내역 등을 기록하세요.">${escapeHtml(
            item.adminMemo
          )}</textarea>
        </label>

        <label class="field">
          <span>상태 변경 코멘트 (이력 타임라인 추가용 · 선택)</span>
          <input type="text" name="historyNote" placeholder="예: 1차 통화 완료, 내일 오전 10시 재통화 요청">
        </label>

        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:18px">
          <button type="button" class="btn btn-danger btn-sm" id="deleteConsultBtn">상담 내역 삭제</button>
          <div style="display:flex;gap:8px">
            <button type="button" class="btn btn-secondary" id="cancelConsultModal">닫기</button>
            <button type="submit" class="btn btn-primary">저장하기</button>
          </div>
        </div>
      </form>

      <div style="margin-top:22px;padding-top:16px;border-top:1px solid var(--line)">
        <h4 style="margin:0 0 10px;font-size:13.5px">상태 변경 · 처리 히스토리</h4>
        ${historyHtml}
      </div>
      `
    );

    modalBodyEl.querySelector("#cancelConsultModal")?.addEventListener("click", closeModal);

    modalBodyEl
      .querySelector("#deleteConsultBtn")
      ?.addEventListener("click", async () => {
        if (!confirm("이 상담 접수 내역을 영구 삭제하시겠습니까?")) return;
        try {
          await cm("admin:deleteConsultation", {
            token: adminToken,
            category: item.category,
            id: item.id,
          });
          closeModal();
          showToast("상담 내역이 삭제되었습니다.");
          await renderConsultations(parentContainer);
        } catch (err) {
          showToast(err.message, "error");
        }
      });

    modalBodyEl
      .querySelector("#consultDetailForm")
      ?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        try {
          await cm("admin:updateConsultation", {
            token: adminToken,
            category: item.category,
            id: item.id,
            status: String(fd.get("status")),
            priority: String(fd.get("priority")),
            assignee: String(fd.get("assignee") || ""),
            adminMemo: String(fd.get("adminMemo") || ""),
            historyNote: String(fd.get("historyNote") || ""),
          });
          closeModal();
          showToast("상담 상세 정보 및 상태가 저장되었습니다.", "success");
          await renderConsultations(parentContainer);
        } catch (err) {
          showToast(err.message, "error");
        }
      });
  }

  // ═══════════════════════════════════════════════════════
  // 3. DETAILED ANALYTICS (DAILY, REFERRER, UTM, IP LOGS)
  // ═══════════════════════════════════════════════════════
  async function renderAnalytics(container) {
    const data = await cq("admin:getAnalyticsDashboard", {
      token: adminToken,
      startDate: analyticsState.startDate,
      endDate: analyticsState.endDate,
      landingSlug: analyticsState.landingSlug,
      channelFilter: analyticsState.channelFilter,
      ipSearch: analyticsState.ipSearch,
    });
    analyticsState.lastData = data;
    paintAnalyticsView(container, data);
  }

  function paintAnalyticsView(container, data) {
    const { kpi, dailySeries, channelBreakdown, referrerBreakdown, utmBreakdown, ipBreakdown, landingBreakdown, deviceStats, recentLogs, landingOptions } = data;
    const mergedLandingOptions = [...(landingOptions || [])];
    for (const [slug, name] of [["smartcare", "리본 AI홈케어"], ["smartcare60", "리본 AI홈케어 60"], ["hyodo", "효도한팩"]]) {
      if (!mergedLandingOptions.some((o) => o.slug === slug)) {
        mergedLandingOptions.push({ slug, name });
      }
    }
    const maxPv = Math.max(1, ...dailySeries.map((d) => d.pv));
    const maxHour = Math.max(1, ...(deviceStats.hourly || [1]));

    container.innerHTML = `
      <div class="card">
        <div class="toolbar" style="margin-bottom:0">
          <div style="display:flex;gap:5px">
            <button type="button" class="btn btn-secondary btn-sm" data-range="0">오늘</button>
            <button type="button" class="btn btn-secondary btn-sm" data-range="-6">7일</button>
            <button type="button" class="btn btn-secondary btn-sm" data-range="-13">14일</button>
            <button type="button" class="btn btn-secondary btn-sm" data-range="-29">30일</button>
          </div>
          <input type="date" id="anaStart" value="${escapeHtml(analyticsState.startDate)}">
          <span>~</span>
          <input type="date" id="anaEnd" value="${escapeHtml(analyticsState.endDate)}">

          <select id="anaLanding">
            <option value="all" ${analyticsState.landingSlug === "all" ? "selected" : ""}>전체 페이지 통합</option>
            ${mergedLandingOptions
              .map(
                (o) =>
                  `<option value="${escapeHtml(o.slug)}" ${
                    analyticsState.landingSlug === o.slug ? "selected" : ""
                  }>${escapeHtml(o.name)} (${escapeHtml(o.slug)})</option>`
              )
              .join("")}
          </select>

          <select id="anaChannel">
            <option value="all" ${analyticsState.channelFilter === "all" ? "selected" : ""}>모든 유입채널</option>
            ${Object.entries(CHANNEL_META)
              .map(
                ([k, v]) =>
                  `<option value="${k}" ${
                    analyticsState.channelFilter === k ? "selected" : ""
                  }>${v.label}</option>`
              )
              .join("")}
          </select>

          <input type="search" id="anaIpSearch" class="search-input" placeholder="IP 주소 또는 유입 도메인 검색..." value="${escapeHtml(
            analyticsState.ipSearch
          )}">

          <button type="button" class="btn btn-primary btn-sm" id="anaApplyBtn">조회하기</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <small>총 페이지뷰 (PV)</small>
          <strong>${kpi.totalPv.toLocaleString()}</strong>
          <span>총 세션 ${kpi.uniqueSessions.toLocaleString()}회</span>
        </div>
        <div class="kpi-card">
          <small>순방문자 수 (UV)</small>
          <strong>${kpi.totalUv.toLocaleString()}명</strong>
          <span>고유 브라우저 기준</span>
        </div>
        <div class="kpi-card">
          <small>고유 접속 IP 수</small>
          <strong>${kpi.uniqueIps.toLocaleString()}개</strong>
          <span>실제 네트워크 IP 기준</span>
        </div>
        <div class="kpi-card highlight">
          <small>상담 신청 전환수</small>
          <strong>${kpi.totalConversions.toLocaleString()}건</strong>
          <span>전환율(CVR) ${kpi.conversionRate}%</span>
        </div>
        <div class="kpi-card">
          <small>모바일 접속 비중</small>
          <strong>${kpi.mobileRatio}%</strong>
          <span>PC ${(100 - kpi.mobileRatio).toFixed(1).replace(/\.0$/, "")}%</span>
        </div>
      </div>

      <!-- Daily Chart & Daily Table -->
      <div class="card">
        <div class="card-head">
          <div>
            <h3>일자별 방문 추이 및 채널별 유입 분석</h3>
            <p>선택 기간(${escapeHtml(analyticsState.startDate)} ~ ${escapeHtml(
      analyticsState.endDate
    )}) 동안의 일자별 PV(진녹색) · UV(로즈) 추이와 유입경로 상세 수치입니다.</p>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="exportDailyCsvBtn">일자별 통계 CSV ⬇</button>
        </div>

        <div class="daily-chart">
          ${dailySeries
            .map((d) => {
              const pvH = Math.max(3, Math.round((d.pv / maxPv) * 140));
              const uvH = Math.max(3, Math.round((d.uv / maxPv) * 140));
              return `
              <div class="chart-col" title="${d.date}: PV ${d.pv} / UV ${d.uv} / IP ${d.uniqueIps} / 상담 ${d.conversions}">
                <span class="chart-val">${d.pv || ""}</span>
                <div class="chart-bars">
                  <div class="bar-pv" style="height:${d.pv ? pvH : 2}px"></div>
                  <div class="bar-uv" style="height:${d.uv ? uvH : 2}px"></div>
                </div>
                <span class="chart-lbl">${escapeHtml(d.date.slice(5))}</span>
              </div>`;
            })
            .join("")}
        </div>

        <div class="table-wrap" style="margin-top:18px;max-height:310px;overflow-y:auto">
          <table class="data-table">
            <thead>
              <tr>
                <th>일자</th>
                <th>페이지뷰(PV)</th>
                <th>순방문자(UV)</th>
                <th>고유 IP</th>
                <th>상담 전환</th>
                <th>네이버</th>
                <th>구글</th>
                <th>카카오</th>
                <th>SNS·유튜브</th>
                <th>직접 유입</th>
                <th>기타 외부</th>
              </tr>
            </thead>
            <tbody>
              ${[...dailySeries]
                .reverse()
                .map(
                  (d) => `
                <tr>
                  <td class="mono"><b>${escapeHtml(d.date)}</b></td>
                  <td><b>${d.pv.toLocaleString()}</b></td>
                  <td>${d.uv.toLocaleString()}</td>
                  <td>${d.uniqueIps.toLocaleString()}</td>
                  <td><b style="color:${d.conversions ? "var(--rose)" : "inherit"}">${
                    d.conversions
                  }건</b></td>
                  <td>${d.naver}</td>
                  <td>${d.google}</td>
                  <td>${d.kakao}</td>
                  <td>${d.social}</td>
                  <td>${d.direct}</td>
                  <td>${d.other}</td>
                </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Channel & Referrer & Landing Breakdown -->
      <div class="grid-2">
        <div class="card">
          <div class="card-head">
            <div>
              <h3>유입 채널 비중 · 상세 도메인 순위</h3>
              <p>어느 검색엔진·SNS·외부 사이트에서 유입되었는지 분석합니다.</p>
            </div>
          </div>
          ${
            channelBreakdown.length
              ? `<div class="horiz-bar-list" style="margin-bottom:22px">
                  ${channelBreakdown
                    .map(
                      (c) => `
                    <div class="horiz-bar-item">
                      <div class="horiz-bar-meta">
                        <span>${renderChannelBadge(c.channel)} <small style="color:var(--muted);margin-left:6px">UV ${
                        c.uv
                      }명 · 전환 ${c.conversions}건</small></span>
                        <b>${c.pv}회 (${c.share}%)</b>
                      </div>
                      <div class="horiz-bar-track"><div class="horiz-bar-fill" style="width:${Math.max(
                        2,
                        c.share
                      )}%"></div></div>
                    </div>`
                    )
                    .join("")}
                </div>`
              : `<div class="empty-box">유입 데이터가 없습니다.</div>`
          }

          <h4 style="margin:16px 0 8px;font-size:13px;color:var(--muted)">상위 유입 도메인 (Referrer Host)</h4>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>유입 도메인</th><th>PV</th><th>순방문자(UV)</th></tr></thead>
              <tbody>
                ${
                  referrerBreakdown.length
                    ? referrerBreakdown
                        .map(
                          (r) =>
                            `<tr><td class="mono">${escapeHtml(r.domain)}</td><td><b>${
                              r.pv
                            }</b></td><td>${r.uv}</td></tr>`
                        )
                        .join("")
                    : `<tr><td colspan="3" style="color:var(--muted);text-align:center">기록 없음</td></tr>`
                }
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-head">
            <div>
              <h3>랜딩페이지별 성과 · 기기/환경 분포</h3>
              <p>메인 홈페이지와 복제 랜딩페이지 각각의 유입 및 상담 전환율을 비교합니다.</p>
            </div>
          </div>
          <div class="table-wrap" style="margin-bottom:20px">
            <table class="data-table">
              <thead><tr><th>랜딩페이지</th><th>PV</th><th>UV</th><th>고유 IP</th><th>상담전환</th><th>전환율</th></tr></thead>
              <tbody>
                ${landingBreakdown
                  .map(
                    (lp) => `
                  <tr>
                    <td>
                      <b>${escapeHtml(lp.name)}</b><br>
                      <a href="${
                        lp.slug === "main" ? "/" : `/l/${encodeURIComponent(lp.slug)}`
                      }" target="_blank" class="mono" style="font-size:11px;color:var(--blue)">${
                      lp.slug === "main" ? "/" : `/l/${escapeHtml(lp.slug)}`
                    } ↗</a>
                    </td>
                    <td><b>${lp.pv}</b></td>
                    <td>${lp.uv}</td>
                    <td>${lp.uniqueIps}</td>
                    <td><b style="color:var(--rose)">${lp.conversions}건</b></td>
                    <td>${lp.conversionRate}%</td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>

          <h4 style="margin:14px 0 8px;font-size:13px;color:var(--muted)">시간대별 접속 분포 (00시 ~ 23시)</h4>
          <div style="display:grid;grid-template-columns:repeat(24,1fr);gap:3px;height:74px;align-items:end;padding-top:8px">
            ${(deviceStats.hourly || [])
              .map((cnt, hr) => {
                const hPx = Math.max(3, Math.round((cnt / maxHour) * 52));
                return `<div style="display:flex;flex-direction:column;align-items:center;gap:3px" title="${hr}시: ${cnt}회">
                  <div style="width:100%;height:${cnt ? hPx : 2}px;background:${
                  cnt ? "#3b594d" : "#e5e8e3"
                };border-radius:2px"></div>
                  <span style="font-size:9px;color:var(--muted)">${hr}</span>
                </div>`;
              })
              .join("")}
          </div>

          <div class="field-row-3" style="margin-top:16px">
            <div style="background:#f8f9f7;padding:10px 12px;border-radius:8px;font-size:12px">
              <b style="display:block;margin-bottom:5px">디바이스</b>
              ${(Array.isArray(deviceStats.devices)
                ? deviceStats.devices.map((item) => [item.name, item.count])
                : Object.entries(deviceStats.devices || {})
              )
                .map(([k, v]) => `<div>${escapeHtml(k)}: <b>${v}</b></div>`)
                .join("") || "-"}
            </div>
            <div style="background:#f8f9f7;padding:10px 12px;border-radius:8px;font-size:12px">
              <b style="display:block;margin-bottom:5px">운영체제 (OS)</b>
              ${(Array.isArray(deviceStats.os)
                ? deviceStats.os.map((item) => [item.name, item.count])
                : Object.entries(deviceStats.os || {})
              )
                .map(([k, v]) => `<div>${escapeHtml(k)}: <b>${v}</b></div>`)
                .join("") || "-"}
            </div>
            <div style="background:#f8f9f7;padding:10px 12px;border-radius:8px;font-size:12px">
              <b style="display:block;margin-bottom:5px">브라우저</b>
              ${(Array.isArray(deviceStats.browsers)
                ? deviceStats.browsers.map((item) => [item.name, item.count])
                : Object.entries(deviceStats.browsers || {})
              )
                .map(([k, v]) => `<div>${escapeHtml(k)}: <b>${v}</b></div>`)
                .join("") || "-"}
            </div>
          </div>

          ${
            utmBreakdown.length
              ? `<h4 style="margin:18px 0 8px;font-size:13px;color:var(--muted)">UTM 광고 파라미터 상세</h4>
                 <div class="table-wrap">
                   <table class="data-table">
                     <thead><tr><th>Source</th><th>Medium</th><th>Campaign</th><th>PV</th><th>전환</th></tr></thead>
                     <tbody>
                       ${utmBreakdown
                         .map(
                           (u) =>
                             `<tr><td>${escapeHtml(u.source)}</td><td>${escapeHtml(
                               u.medium
                             )}</td><td>${escapeHtml(u.campaign)}</td><td><b>${
                               u.pv
                             }</b></td><td>${u.conversions}건</td></tr>`
                         )
                         .join("")}
                     </tbody>
                   </table>
                 </div>`
              : ""
          }
        </div>
      </div>

      <!-- Detailed IP Summary & Raw Access Logs -->
      ${
        Array.isArray(analyticsState.lastData?.adLinkBreakdown) &&
        analyticsState.lastData.adLinkBreakdown.length
          ? `<div class="card">
              <div class="card-head">
                <div>
                  <h3>복제 광고링크(캠페인)별 전환 성과</h3>
                  <p>발급한 광고채널 링크(?ch=)별 방문·상담·진행·완료 현황 및 전환율입니다.</p>
                </div>
                <button type="button" class="btn btn-secondary btn-sm" id="analyticsGoLandingsBtn">링크 관리로 이동 →</button>
              </div>
              <div class="table-wrap">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>광고채널</th>
                      <th>캠페인 / 복제 링크명</th>
                      <th>원본 랜딩 · 귀속</th>
                      <th>방문 수</th>
                      <th>상담 접수</th>
                      <th>진행중/배정</th>
                      <th>완료</th>
                      <th>상담 전환율</th>
                      <th>관리</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${analyticsState.lastData.adLinkBreakdown
                      .map(
                        (a) => `
                      <tr>
                        <td><span class="lp-ad-channel-badge">${escapeHtml(a.adChannel)}</span></td>
                        <td>
                          <b>${escapeHtml(a.adCampaign)}</b><br>
                          <small class="mono" style="color:var(--muted)">?ch=${escapeHtml(a.code)}</small>
                        </td>
                        <td>
                          <span class="lp-cat-pill">${escapeHtml(a.category)}</span>
                          <div style="font-size:12px;margin-top:3px">${escapeHtml(a.baseName)} · <span style="color:var(--muted)">귀속: ${escapeHtml(a.partnerName)}</span></div>
                        </td>
                        <td><b>${a.pv.toLocaleString()}</b> <small style="color:var(--muted)">(UV ${a.uv})</small></td>
                        <td><b style="color:var(--rose)">${a.consults}건</b></td>
                        <td>${a.matched}건</td>
                        <td>${a.completed}건</td>
                        <td><span class="lp-conv-rate ${a.convRate === null ? "is-zero" : ""}">${a.convRate === null ? "—" : `${a.convRate}%`}</span></td>
                        <td>
                          <button type="button" class="btn btn-secondary btn-sm" data-analytics-drill-ad="${escapeHtml(a.code)}" data-analytics-drill-label="${escapeHtml(`${a.adChannel} · ${a.adCampaign}`)}">유입 고객</button>
                        </td>
                      </tr>`
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>
            </div>`
          : ""
      }

      <div class="card">
        <div class="card-head">
          <div>
            <h3>IP별 접속 요약 및 개별 유입 상세 로그</h3>
            <p>접속자 IP를 클릭하면 해당 IP의 전체 방문 경로만 필터링하여 추적할 수 있습니다.</p>
          </div>
          <div style="display:flex;gap:8px;align-items:center">
            ${
              analyticsState.ipSearch
                ? `<button type="button" class="btn btn-secondary btn-sm" id="clearIpFilterBtn">필터 해제 (${escapeHtml(
                    analyticsState.ipSearch
                  )} ×)</button>`
                : ""
            }
            <button type="button" class="btn btn-secondary btn-sm" id="exportIpLogsCsvBtn">상세 접속로그 CSV ⬇</button>
          </div>
        </div>

        <div class="subtabs">
          <button type="button" class="subtab ${
            analyticsLogTab === "logs" ? "is-active" : ""
          }" data-log-tab="logs">실시간 개별 방문 로그 (${recentLogs.length})</button>
          <button type="button" class="subtab ${
            analyticsLogTab === "ips" ? "is-active" : ""
          }" data-log-tab="ips">접속 IP별 누적 분석 (${ipBreakdown.length})</button>
        </div>

        ${
          analyticsLogTab === "logs"
            ? recentLogs.length
              ? `<div class="table-wrap" style="max-height:480px;overflow-y:auto">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>접속 일시</th>
                        <th>접속자 IP</th>
                        <th>유입 채널 · 상세 경로(Referrer / UTM)</th>
                        <th>접속 랜딩페이지</th>
                        <th>기기 · OS · 브라우저</th>
                        <th>상담전환</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${recentLogs
                        .map(
                          (l) => `
                        <tr>
                          <td class="mono" style="white-space:nowrap">${formatDateTime(
                            l.timestamp
                          )}</td>
                          <td>
                            <button type="button" class="mono" style="color:var(--blue);font-weight:700;text-decoration:underline" data-filter-ip="${escapeHtml(
                              l.ip
                            )}" title="이 IP만 필터링">${escapeHtml(l.ip)}</button>
                          </td>
                          <td style="max-width:340px">
                            <div>${renderChannelBadge(l.channel)} <b>${escapeHtml(
                            l.referrerDomain
                          )}</b></div>
                            ${
                              l.referrer
                                ? `<small style="color:var(--muted);display:block;word-break:break-all">${escapeHtml(
                                    l.referrer.slice(0, 95)
                                  )}</small>`
                                : ""
                            }
                            ${
                              l.utmSource || l.utmCampaign
                                ? `<small style="color:var(--rose);display:block">UTM: ${escapeHtml(
                                    l.utmSource
                                  )} / ${escapeHtml(l.utmMedium)} / ${escapeHtml(
                                    l.utmCampaign
                                  )}</small>`
                                : ""
                            }
                          </td>
                          <td>
                            <b>${escapeHtml(l.landingName)}</b><br>
                            <small class="mono" style="color:var(--muted)">${escapeHtml(
                              l.path
                            )}</small>
                          </td>
                          <td style="font-size:12px">
                            ${escapeHtml(l.deviceType)} · ${escapeHtml(l.os)}<br>
                            <small style="color:var(--muted)">${escapeHtml(
                              l.browser
                            )} ${l.screenSize ? `(${escapeHtml(l.screenSize)})` : ""}</small>
                          </td>
                          <td>
                            ${
                              l.converted
                                ? `<span class="badge status-completed">전환 완료 (${escapeHtml(
                                    l.conversionCode
                                  )})</span>`
                                : `<span style="color:var(--muted);font-size:12px">-</span>`
                            }
                          </td>
                        </tr>`
                        )
                        .join("")}
                    </tbody>
                  </table>
                </div>`
              : `<div class="empty-box">조건에 맞는 상세 방문 로그가 없습니다.</div>`
            : ipBreakdown.length
            ? `<div class="table-wrap" style="max-height:480px;overflow-y:auto">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>접속자 IP</th>
                      <th>누적 PV</th>
                      <th>세션 수</th>
                      <th>유입 채널</th>
                      <th>방문 랜딩페이지</th>
                      <th>주요 기기 환경</th>
                      <th>최근 접속 일시</th>
                      <th>전환 여부</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${ipBreakdown
                      .map(
                        (ipRow) => `
                      <tr>
                        <td>
                          <button type="button" class="mono" style="color:var(--blue);font-weight:700;text-decoration:underline" data-filter-ip="${escapeHtml(
                            ipRow.ip
                          )}">${escapeHtml(ipRow.ip)}</button>
                        </td>
                        <td><b>${ipRow.pv}회</b></td>
                        <td>${ipRow.sessions}회</td>
                        <td>${ipRow.channels.map(renderChannelBadge).join(" ")}</td>
                        <td style="font-size:12px">${escapeHtml(
                          ipRow.landings.join(", ")
                        )}</td>
                        <td style="font-size:12px">${escapeHtml(
                          `${ipRow.device} · ${ipRow.os} · ${ipRow.browser}`
                        )}</td>
                        <td class="mono">${formatDateTime(ipRow.lastSeen)}</td>
                        <td>${
                          ipRow.converted
                            ? `<span class="badge status-completed">상담 전환</span>`
                            : `-`
                        }</td>
                      </tr>`
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : `<div class="empty-box">집계된 IP 데이터가 없습니다.</div>`
        }
      </div>
    `;

    // Bind analytics events
    container.querySelectorAll("[data-range]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const offset = Number(btn.dataset.range);
        analyticsState.endDate = getKstDateStr(0);
        analyticsState.startDate = getKstDateStr(offset);
        renderAnalytics(container);
      });
    });

    const applyFilters = () => {
      analyticsState.startDate =
        container.querySelector("#anaStart")?.value || analyticsState.startDate;
      analyticsState.endDate =
        container.querySelector("#anaEnd")?.value || analyticsState.endDate;
      analyticsState.landingSlug =
        container.querySelector("#anaLanding")?.value || "all";
      analyticsState.channelFilter =
        container.querySelector("#anaChannel")?.value || "all";
      analyticsState.ipSearch =
        container.querySelector("#anaIpSearch")?.value.trim() || "";
      renderAnalytics(container);
    };

    container.querySelector("#anaApplyBtn")?.addEventListener("click", applyFilters);
    container.querySelector("#anaLanding")?.addEventListener("change", applyFilters);
    container.querySelector("#anaChannel")?.addEventListener("change", applyFilters);

    container.querySelector("#analyticsGoLandingsBtn")?.addEventListener("click", () => {
      switchView("landings");
    });

    container.querySelectorAll("[data-analytics-drill-ad]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const code = btn.dataset.analyticsDrillAd;
        const label = btn.dataset.analyticsDrillLabel;
        await openConsultationsByAdCode(code, label);
      });
    });

    container.querySelector("#clearIpFilterBtn")?.addEventListener("click", () => {
      analyticsState.ipSearch = "";
      renderAnalytics(container);
    });

    container.querySelectorAll("[data-log-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        analyticsLogTab = btn.dataset.logTab;
        paintAnalyticsView(container, data);
      });
    });

    container.querySelectorAll("[data-filter-ip]").forEach((btn) => {
      btn.addEventListener("click", () => {
        analyticsState.ipSearch = btn.dataset.filterIp;
        analyticsLogTab = "logs";
        renderAnalytics(container);
      });
    });

    container.querySelector("#exportDailyCsvBtn")?.addEventListener("click", () => {
      downloadCsv(
        `LivOn Care_일자별통계_${analyticsState.startDate}_${analyticsState.endDate}.csv`,
        ["일자", "PV", "UV", "고유IP", "상담전환", "네이버", "구글", "카카오", "SNS_유튜브", "직접유입", "기타"],
        dailySeries.map((d) => [
          d.date,
          d.pv,
          d.uv,
          d.uniqueIps,
          d.conversions,
          d.naver,
          d.google,
          d.kakao,
          d.social,
          d.direct,
          d.other,
        ])
      );
    });

    container.querySelector("#exportIpLogsCsvBtn")?.addEventListener("click", () => {
      downloadCsv(
        `LivOn Care_방문상세로그_${analyticsState.startDate}_${analyticsState.endDate}.csv`,
        [
          "접속일시",
          "IP주소",
          "유입채널",
          "유입도메인",
          "상세Referrer",
          "UTM_Source",
          "UTM_Medium",
          "UTM_Campaign",
          "접속랜딩",
          "접속경로",
          "기기",
          "OS",
          "브라우저",
          "상담전환코드",
        ],
        recentLogs.map((l) => [
          formatDateTime(l.timestamp),
          l.ip,
          CHANNEL_META[l.channel]?.label || l.channel,
          l.referrerDomain,
          l.referrer,
          l.utmSource,
          l.utmMedium,
          l.utmCampaign,
          l.landingName,
          l.path,
          l.deviceType,
          l.os,
          l.browser,
          l.conversionCode || "",
        ])
      );
    });
  }

  // ═══════════════════════════════════════════════════════
  // 4. HERO SECTION MANAGER
  // ═══════════════════════════════════════════════════════
  async function renderHeroManager(container) {
    const settings = await cq("admin:getAdminSiteSettings", { token: adminToken });
    const hero = { ...settings.hero };
    if (hero.resolvedStorageUrl) {
      hero.bgImageUrl = hero.resolvedStorageUrl;
    }

    const presets = [
      { label: "기본 메인 히어로", url: "/assets/hero.webp" },
      { label: "따뜻한 돌봄의 손길", url: "/assets/care.webp" },
      { label: "케어 커넥션", url: "/assets/care-connection.webp" },
      { label: "케어 컴패니언", url: "/assets/care-companion.webp" },
    ];

    container.innerHTML = `
      <div class="grid-editor">
        <form id="heroSettingsForm" class="card">
          <div class="card-head">
            <div>
              <h3>메인 히어로 섹션 배경 · 문구 설정</h3>
              <p>이미지 직접 업로드, 배경 영상(MP4), 초점 위치, 오버레이 어두움 농도를 자유롭게 조정할 수 있습니다.</p>
            </div>
          </div>

          <label class="field">
            <span>배경 미디어 유형</span>
            <select name="bgType" id="heroBgTypeSelect">
              <option value="image" ${hero.bgType === "image" ? "selected" : ""}>고해상도 이미지 배경 (권장)</option>
              <option value="video" ${hero.bgType === "video" ? "selected" : ""}>배경 비디오 (MP4 자동재생)</option>
              <option value="color" ${hero.bgType === "color" ? "selected" : ""}>단색 · 브랜드 컬러 배경</option>
            </select>
          </label>

          <div id="heroImageGroup">
            <div class="upload-zone">
              <div>
                <b style="font-size:13px">내 PC에서 새 배경 이미지 업로드</b>
                <div style="font-size:11.5px;color:var(--muted)">JPG, PNG, WEBP 파일 즉시 업로드 (Convex 클라우드 저장)</div>
              </div>
              <label class="btn btn-secondary btn-sm" style="cursor:pointer">
                파일 선택 업로드
                <input type="file" id="heroFileUpload" accept="image/*" hidden>
              </label>
            </div>

            <label class="field">
              <span>배경 이미지 URL (또는 업로드된 이미지 경로)</span>
              <input type="text" name="bgImageUrl" id="heroBgImageUrlInput" value="${escapeHtml(
                hero.bgImageUrl
              )}" placeholder="/assets/hero.webp 또는 https://...">
              <small class="hint">기본 제공 프리셋을 클릭하여 바로 변경할 수도 있습니다:</small>
              <div class="preset-thumbs">
                ${presets
                  .map(
                    (p) => `
                  <button type="button" class="preset-thumb ${
                    normalizeAssetUrl(hero.bgImageUrl) === p.url ? "is-selected" : ""
                  }" data-preset-img="${p.url}" title="${p.label}">
                    <img src="${p.url}" alt="${p.label}">
                  </button>`
                  )
                  .join("")}
              </div>
            </label>
          </div>

          <div id="heroVideoGroup" hidden>
            <div class="upload-zone">
              <div>
                <b style="font-size:13px">배경 MP4 비디오 파일 업로드</b>
                <div style="font-size:11.5px;color:var(--muted)">음소거 루프 재생될 MP4 배경 영상을 업로드합니다.</div>
              </div>
              <label class="btn btn-secondary btn-sm" style="cursor:pointer">
                MP4 업로드
                <input type="file" id="heroVideoUpload" accept="video/mp4,video/webm" hidden>
              </label>
            </div>
            <label class="field">
              <span>배경 비디오 URL (MP4)</span>
              <input type="text" name="bgVideoUrl" id="heroBgVideoUrlInput" value="${escapeHtml(
                hero.bgVideoUrl || ""
              )}" placeholder="https://.../hero-video.mp4">
            </label>
          </div>

          <div id="heroColorGroup" hidden>
            <label class="field">
              <span>배경 컬러 선택</span>
              <div style="display:flex;gap:10px;align-items:center">
                <input type="color" id="heroBgColorPicker" value="${escapeHtml(
                  hero.bgColor || "#3f4739"
                )}" style="width:52px;height:38px;border:1px solid var(--line);border-radius:6px">
                <input type="text" name="bgColor" id="heroBgColorText" value="${escapeHtml(
                  hero.bgColor || "#3f4739"
                )}">
              </div>
            </label>
          </div>

          <div class="field-row-3">
            <label class="field">
              <span>가로 초점 위치 (<b id="posXVal">${hero.bgPositionX}</b>%)</span>
              <input type="range" name="bgPositionX" id="heroPosX" min="0" max="100" value="${
                hero.bgPositionX ?? 68
              }" style="width:100%;accent-color:var(--rose)">
            </label>
            <label class="field">
              <span>세로 초점 위치 (<b id="posYVal">${hero.bgPositionY}</b>%)</span>
              <input type="range" name="bgPositionY" id="heroPosY" min="0" max="100" value="${
                hero.bgPositionY ?? 52
              }" style="width:100%;accent-color:var(--rose)">
            </label>
            <label class="field">
              <span>어두움 오버레이 (<b id="overlayVal">${hero.overlayOpacity}</b>%)</span>
              <input type="range" name="overlayOpacity" id="heroOverlay" min="0" max="90" value="${
                hero.overlayOpacity ?? 55
              }" style="width:100%;accent-color:var(--rose)">
            </label>
          </div>

          <div class="switch-row">
            <div>
              <b>배경 미세 줌/팬 모션 효과 활성화</b>
              <small>히어로 배경 이미지가 부드럽게 살아 움직이는 연출을 적용합니다.</small>
            </div>
            <input type="checkbox" class="toggle-input" name="enableMotion" id="heroMotionToggle" ${
              hero.enableMotion !== false ? "checked" : ""
            }>
          </div>

          <hr style="border:0;border-top:1px solid var(--line);margin:20px 0">

          <label class="field">
            <span>상단 영문 라벨 (Eyebrow)</span>
            <input type="text" name="eyebrow" id="heroEyebrowInput" value="${escapeHtml(
              hero.eyebrow
            )}">
          </label>

          <label class="field">
            <span>메인 헤드라인 타이틀 (줄바꿈은 &lt;br&gt; 입력)</span>
            <input type="text" name="titleHtml" id="heroTitleInput" value="${escapeHtml(
              hero.titleHtml
            )}">
          </label>

          <label class="field">
            <span>서브 설명 문구 (줄바꿈은 &lt;br&gt; 입력)</span>
            <textarea name="descriptionHtml" id="heroDescInput" rows="2">${escapeHtml(
              hero.descriptionHtml
            )}</textarea>
          </label>

          <div class="field-row">
            <label class="field">
              <span>메인 버튼 문구</span>
              <input type="text" name="primaryBtnText" id="heroPriBtnInput" value="${escapeHtml(
                hero.primaryBtnText
              )}">
            </label>
            <label class="field">
              <span>메인 버튼 클릭 동작</span>
              <select name="primaryBtnTarget">
                ${renderTargetOptions(hero.primaryBtnTarget || "apply")}
              </select>
            </label>
          </div>

          <div class="field-row">
            <label class="field">
              <span>보조 버튼 문구</span>
              <input type="text" name="secondaryBtnText" id="heroSecBtnInput" value="${escapeHtml(
                hero.secondaryBtnText
              )}">
            </label>
            <label class="field">
              <span>보조 버튼 클릭 동작</span>
              <select name="secondaryBtnTarget">
                ${renderTargetOptions(hero.secondaryBtnTarget || "membership")}
              </select>
            </label>
          </div>

          <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:12px">
            <button type="submit" class="btn btn-primary btn-lg">히어로 섹션 변경사항 저장</button>
          </div>
        </form>

        <!-- Live Preview -->
        <div>
          <div style="font-size:12.5px;font-weight:700;color:var(--muted);margin-bottom:8px">실시간 히어로 미리보기</div>
          <div class="hero-preview-box" id="heroPreviewBox">
            <div class="hero-preview-bg" id="heroPreviewBg"></div>
            <div class="hero-preview-shade" id="heroPreviewShade"></div>
            <div class="hero-preview-content">
              <div class="hero-preview-eyebrow" id="prevEyebrow"></div>
              <h4 id="prevTitle"></h4>
              <p id="prevDesc"></p>
              <div class="hero-preview-btns">
                <span id="prevPriBtn"></span>
                <span id="prevSecBtn"></span>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    let uploadedStorageId = hero.bgStorageId || null;
    const form = container.querySelector("#heroSettingsForm");
    const typeSel = container.querySelector("#heroBgTypeSelect");
    const imgGroup = container.querySelector("#heroImageGroup");
    const vidGroup = container.querySelector("#heroVideoGroup");
    const colGroup = container.querySelector("#heroColorGroup");

    const syncTypeVisibility = () => {
      const t = typeSel.value;
      imgGroup.hidden = t !== "image";
      vidGroup.hidden = t !== "video";
      colGroup.hidden = t !== "color";
      updatePreview();
    };

    const updatePreview = () => {
      const t = typeSel.value;
      const imgUrl = normalizeAssetUrl(
        container.querySelector("#heroBgImageUrlInput").value || "/assets/hero.webp"
      );
      const col = container.querySelector("#heroBgColorText").value || "#3f4739";
      const posX = container.querySelector("#heroPosX").value;
      const posY = container.querySelector("#heroPosY").value;
      const ov = Number(container.querySelector("#heroOverlay").value);

      container.querySelector("#posXVal").textContent = posX;
      container.querySelector("#posYVal").textContent = posY;
      container.querySelector("#overlayVal").textContent = String(ov);

      const bgEl = container.querySelector("#heroPreviewBg");
      const shadeEl = container.querySelector("#heroPreviewShade");
      if (t === "color") {
        bgEl.style.backgroundImage = "none";
        bgEl.style.backgroundColor = col;
      } else {
        bgEl.style.backgroundImage = `url('${imgUrl.replace(/'/g, "\\'")}')`;
        bgEl.style.backgroundPosition = `${posX}% ${posY}%`;
      }
      const a = (ov / 100).toFixed(2);
      shadeEl.style.background = `linear-gradient(90deg, rgba(13,25,18,${a}) 0%, rgba(18,29,21,${(
        (ov / 100) *
        0.6
      ).toFixed(2)}) 50%, rgba(15,25,20,0.08) 100%)`;

      container.querySelector("#prevEyebrow").textContent =
        "● " + container.querySelector("#heroEyebrowInput").value;
      container.querySelector("#prevTitle").innerHTML =
        container.querySelector("#heroTitleInput").value;
      container.querySelector("#prevDesc").innerHTML =
        container.querySelector("#heroDescInput").value;
      container.querySelector("#prevPriBtn").textContent =
        container.querySelector("#heroPriBtnInput").value + " ↗";
      container.querySelector("#prevSecBtn").textContent =
        container.querySelector("#heroSecBtnInput").value + " ↗";
    };

    typeSel.addEventListener("change", syncTypeVisibility);
    form.addEventListener("input", updatePreview);

    container.querySelector("#heroBgColorPicker")?.addEventListener("input", (e) => {
      container.querySelector("#heroBgColorText").value = e.target.value;
      updatePreview();
    });

    container.querySelectorAll("[data-preset-img]").forEach((btn) => {
      btn.addEventListener("click", () => {
        uploadedStorageId = null;
        container.querySelector("#heroBgImageUrlInput").value = btn.dataset.presetImg;
        container.querySelectorAll("[data-preset-img]").forEach((b) =>
          b.classList.toggle("is-selected", b === btn)
        );
        updatePreview();
      });
    });

    container.querySelector("#heroBgImageUrlInput")?.addEventListener("input", () => {
      uploadedStorageId = null;
    });

    container.querySelector("#heroFileUpload")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      showToast("배경 이미지를 업로드하는 중입니다...");
      try {
        const { storageId, publicUrl } = await uploadFileToConvex(file);
        uploadedStorageId = storageId;
        container.querySelector("#heroBgImageUrlInput").value = publicUrl || "";
        showToast("이미지가 업로드되었습니다. [저장]을 눌러 반영하세요.", "success");
        updatePreview();
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    container.querySelector("#heroVideoUpload")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      showToast("배경 비디오를 업로드하는 중입니다...");
      try {
        const { publicUrl } = await uploadFileToConvex(file);
        container.querySelector("#heroBgVideoUrlInput").value = publicUrl || "";
        showToast("비디오 업로드가 완료되었습니다.", "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      try {
        await cm("admin:saveHeroSettings", {
          token: adminToken,
          hero: {
            bgType: String(fd.get("bgType")),
            bgImageUrl: String(fd.get("bgImageUrl") || "/assets/hero.webp").trim(),
            bgStorageId: uploadedStorageId,
            bgVideoUrl: String(fd.get("bgVideoUrl") || "").trim(),
            bgColor: String(fd.get("bgColor") || "#3f4739").trim(),
            bgPositionX: Number(fd.get("bgPositionX") || 68),
            bgPositionY: Number(fd.get("bgPositionY") || 52),
            overlayOpacity: Number(fd.get("overlayOpacity") || 55),
            enableMotion: container.querySelector("#heroMotionToggle").checked,
            eyebrow: String(fd.get("eyebrow") || "").trim(),
            titleHtml: String(fd.get("titleHtml") || "").trim(),
            descriptionHtml: String(fd.get("descriptionHtml") || "").trim(),
            primaryBtnText: String(fd.get("primaryBtnText") || "").trim(),
            primaryBtnTarget: String(fd.get("primaryBtnTarget") || "apply"),
            secondaryBtnText: String(fd.get("secondaryBtnText") || "").trim(),
            secondaryBtnTarget: String(fd.get("secondaryBtnTarget") || "membership"),
          },
        });
        showToast("메인 히어로 섹션 설정이 즉시 반영되었습니다.", "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    syncTypeVisibility();
  }

  function renderTargetOptions(currentVal) {
    const options = [
      ["apply", "간병 신청 모달 열기"],
      ["membership", "멤버십 혜택 확인 모달 열기"],
      ["membershipproducts", "멤버십 상품 목록 모달 열기"],
      ["mycare", "나의 케어 조회 모달 열기"],
      ["caregiver", "간병인 지원 모달 열기"],
      ["partner", "기업·제휴 문의 모달 열기"],
      ["diary", "AI 간병일지 체험 모달 열기"],
      ["service", "간병 서비스 안내 모달 열기"],
    ];
    return options
      .map(
        ([k, lbl]) =>
          `<option value="${k}" ${
            currentVal === k || currentVal === `open:${k}` ? "selected" : ""
          }>${lbl}</option>`
      )
      .join("");
  }

  // ═══════════════════════════════════════════════════════
  // 5. POPUPS & TOP THIN HORIZONTAL BANNER MANAGER
  // ═══════════════════════════════════════════════════════
  async function renderPopupsAndBanner(container) {
    const [settings, popups, landingsRes] = await Promise.all([
      cq("admin:getAdminSiteSettings", { token: adminToken }),
      cq("admin:listPopups", { token: adminToken }),
      cq("admin:listLandingPages", { token: adminToken }),
    ]);

    landingsCache = landingsRes;
    paintPopupsAndBanner(container, settings.topBanner, popups, landingsRes.pages || []);
  }

  function paintPopupsAndBanner(container, topBanner, popups, landingPages) {
    const bannerThemes = [
      { name: "딥 포레스트 그린", bg: "#253930", text: "#f7f6f2" },
      { name: "리본 로즈 와인", bg: "#8f4959", text: "#ffffff" },
      { name: "에디토리얼 차콜", bg: "#1f2523", text: "#f3f5f2" },
      { name: "웜 아이보리 크림", bg: "#f4ebe8", text: "#3a292d" },
    ];

    container.innerHTML = `
      <div class="subtabs">
        <button type="button" class="subtab ${
          popupSubTab === "banner" ? "is-active" : ""
        }" data-psub="banner">상단 얇은 가로 바 배너 (Top Bar)</button>
        <button type="button" class="subtab ${
          popupSubTab === "popups" ? "is-active" : ""
        }" data-psub="popups">레이어 팝업 관리 (${popups.length})</button>
      </div>

      ${
        popupSubTab === "banner"
          ? `
        <div class="card">
          <div class="card-head">
            <div>
              <h3>상단 얇은 가로 바 배너 실시간 미리보기</h3>
              <p>홈페이지 최상단 헤더 위에 슬림한 가로 바 형태로 노출됩니다.</p>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="resetBannerHideBtn" title="내 브라우저에서 오늘 하루 보지 않기 기록 초기화">내 브라우저 숨김 해제</button>
          </div>

          <div id="liveRibbonPreview" style="border-radius:8px;overflow:hidden;padding:10px 18px;display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:22px;background:${escapeHtml(
            topBanner.bgColor || "#253930"
          )};color:${escapeHtml(topBanner.textColor || "#f7f6f2")}">
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:auto">
              <span id="rbPrevBadge" style="padding:2px 8px;border-radius:999px;font-size:10px;font-weight:700;background:rgba(255,255,255,.16)">${escapeHtml(
                topBanner.badgeText || ""
              )}</span>
              <span id="rbPrevMsg" style="font-size:13px">${escapeHtml(
                topBanner.message || ""
              )}</span>
              <u id="rbPrevLink" style="font-size:12px;font-weight:600">${escapeHtml(
                topBanner.linkText || ""
              )} ↗</u>
            </div>
            <span style="font-size:12px;opacity:.75">오늘 하루 열지 않기 ×</span>
          </div>

          <form id="topBannerForm">
            <div class="switch-row">
              <div>
                <b>상단 가로 바 배너 활성화</b>
                <small>비활성화하면 홈페이지 상단에서 즉시 숨겨집니다.</small>
              </div>
              <input type="checkbox" class="toggle-input" id="rbIsActive" ${
                topBanner.isActive ? "checked" : ""
              }>
            </div>

            <div class="field-row">
              <label class="field">
                <span>강조 배지 라벨 (선택)</span>
                <input type="text" id="rbBadgeText" value="${escapeHtml(
                  topBanner.badgeText || ""
                )}" placeholder="예: NEW BENEFIT / 공지 / EVENT">
              </label>
              <label class="field">
                <span>배너 컬러 프리셋 빠른 선택</span>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                  ${bannerThemes
                    .map(
                      (th) =>
                        `<button type="button" class="btn btn-secondary btn-sm" data-rb-bg="${th.bg}" data-rb-txt="${th.text}">
                          <span style="width:12px;height:12px;border-radius:50%;background:${th.bg};border:1px solid #ccc"></span>
                          ${th.name}
                        </button>`
                    )
                    .join("")}
                </div>
              </label>
            </div>

            <label class="field">
              <span>배너 안내 문구</span>
              <input type="text" id="rbMessage" required value="${escapeHtml(
                topBanner.message || ""
              )}" placeholder="상단 가로 바에 표시할 한 줄 메시지를 입력하세요">
            </label>

            <div class="field-row">
              <label class="field">
                <span>우측 바로가기 버튼 문구 (선택)</span>
                <input type="text" id="rbLinkText" value="${escapeHtml(
                  topBanner.linkText || ""
                )}" placeholder="예: 자세히 보기">
              </label>
              <label class="field">
                <span>클릭 시 연결 타겟 (모달 또는 URL)</span>
                <input type="text" id="rbLinkTarget" list="targetSuggestions" value="${escapeHtml(
                  topBanner.linkTarget || ""
                )}" placeholder="예: open:apply, open:membershipproducts, https://...">
                <datalist id="targetSuggestions">
                  <option value="open:apply">간병 신청 모달</option>
                  <option value="open:membershipproducts">멤버십 상품 목록 모달</option>
                  <option value="open:membership">멤버십 혜택 조회 모달</option>
                  <option value="open:partner">기업 제휴문의 모달</option>
                  <option value="open:diary">AI 간병일지 모달</option>
                  <option value="#membership-products">멤버십 상품 섹션 스크롤</option>
                </datalist>
              </label>
            </div>

            <div class="field-row-3">
              <label class="field">
                <span>배경색</span>
                <div style="display:flex;gap:8px">
                  <input type="color" id="rbBgPicker" value="${escapeHtml(
                    topBanner.bgColor || "#253930"
                  )}" style="width:44px;height:38px;border:1px solid var(--line);border-radius:6px">
                  <input type="text" id="rbBgColor" value="${escapeHtml(
                    topBanner.bgColor || "#253930"
                  )}">
                </div>
              </label>
              <label class="field">
                <span>글자색</span>
                <div style="display:flex;gap:8px">
                  <input type="color" id="rbTxtPicker" value="${escapeHtml(
                    topBanner.textColor || "#f7f6f2"
                  )}" style="width:44px;height:38px;border:1px solid var(--line);border-radius:6px">
                  <input type="text" id="rbTextColor" value="${escapeHtml(
                    topBanner.textColor || "#f7f6f2"
                  )}">
                </div>
              </label>
              <label class="field">
                <span>닫기(오늘 하루 숨김) 버튼 허용</span>
                <select id="rbDismissible">
                  <option value="true" ${topBanner.dismissible !== false ? "selected" : ""}>닫기 버튼 표시</option>
                  <option value="false" ${topBanner.dismissible === false ? "selected" : ""}>고정 노출 (닫기 숨김)</option>
                </select>
              </label>
            </div>

            <div class="field-row">
              <label class="field">
                <span>노출 시작일 (비워두면 즉시 노출)</span>
                <input type="date" id="rbStartDate" value="${escapeHtml(
                  topBanner.startDate || ""
                )}">
              </label>
              <label class="field">
                <span>노출 종료일 (비워두면 상시 노출)</span>
                <input type="date" id="rbEndDate" value="${escapeHtml(
                  topBanner.endDate || ""
                )}">
              </label>
            </div>

            <div style="display:flex;justify-content:flex-end;margin-top:10px">
              <button type="submit" class="btn btn-primary btn-lg">상단 가로 바 배너 저장</button>
            </div>
          </form>
        </div>`
          : `
        <div class="card">
          <div class="card-head">
            <div>
              <h3>레이어 팝업 목록</h3>
              <p>이미지형·텍스트형 공지 및 이벤트 팝업을 여러 개 등록하고 노출 위치·기간·대상 랜딩을 관리합니다.</p>
            </div>
            <div style="display:flex;gap:8px">
              <button type="button" class="btn btn-secondary btn-sm" id="resetAllPopupHideBtn">내 브라우저 팝업 숨김 초기화</button>
              <button type="button" class="btn btn-primary" id="newPopupBtn">+ 새 팝업 만들기</button>
            </div>
          </div>

          ${
            popups.length
              ? `<div class="item-cards">
                  ${popups
                    .map(
                      (p) => `
                    <div class="item-card">
                      ${
                        p.resolvedImageUrl
                          ? `<div class="item-card-thumb"><img src="${escapeHtml(
                              normalizeAssetUrl(p.resolvedImageUrl)
                            )}" alt="${escapeHtml(p.title)}"></div>`
                          : `<div class="item-card-thumb" style="display:grid;place-items:center;color:var(--muted);font-size:12px">텍스트 전용 팝업</div>`
                      }
                      <div class="item-card-body">
                        <div style="display:flex;justify-content:space-between;align-items:center">
                          <span class="badge ${
                            p.isActive ? "status-completed" : "status-cancelled"
                          }">${p.isActive ? "노출 중" : "비활성"}</span>
                          <small style="color:var(--muted)">순서 #${p.order} · ${escapeHtml(
                        p.position
                      )}</small>
                        </div>
                        <h4>${escapeHtml(p.title)}</h4>
                        <div style="font-size:12px;color:var(--muted)">
                          대상: <b>${
                            p.targetLanding === "all"
                              ? "전체 페이지"
                              : p.targetLanding === "main"
                              ? "공식 메인만"
                              : `/l/${escapeHtml(p.targetLanding)}`
                          }</b><br>
                          기간: ${escapeHtml(p.startDate || "상시")} ~ ${escapeHtml(
                        p.endDate || "상시"
                      )}
                        </div>
                      </div>
                      <div class="item-card-foot">
                        <label style="display:flex;align-items:center;gap:6px;font-size:12px;cursor:pointer">
                          <input type="checkbox" data-toggle-popup="${escapeHtml(
                            p._id
                          )}" ${p.isActive ? "checked" : ""} style="accent-color:var(--rose)">
                          노출 ON
                        </label>
                        <div style="display:flex;gap:6px">
                          <button type="button" class="btn btn-secondary btn-sm" data-edit-popup="${escapeHtml(
                            p._id
                          )}">수정</button>
                          <button type="button" class="btn btn-danger btn-sm" data-del-popup="${escapeHtml(
                            p._id
                          )}">삭제</button>
                        </div>
                      </div>
                    </div>`
                    )
                    .join("")}
                </div>`
              : `<div class="empty-box">등록된 레이어 팝업이 없습니다.<br><br><button type="button" class="btn btn-primary" id="newPopupEmptyBtn">+ 첫 팝업 등록하기</button></div>`
          }
        </div>`
      }
    `;

    container.querySelectorAll("[data-psub]").forEach((btn) => {
      btn.addEventListener("click", () => {
        popupSubTab = btn.dataset.psub;
        paintPopupsAndBanner(container, topBanner, popups, landingPages);
      });
    });

    if (popupSubTab === "banner") {
      const syncBannerPrev = () => {
        const box = container.querySelector("#liveRibbonPreview");
        const bg = container.querySelector("#rbBgColor").value;
        const txt = container.querySelector("#rbTextColor").value;
        box.style.background = bg;
        box.style.color = txt;
        const badgeEl = container.querySelector("#rbPrevBadge");
        const bVal = container.querySelector("#rbBadgeText").value;
        badgeEl.textContent = bVal;
        badgeEl.hidden = !bVal;
        container.querySelector("#rbPrevMsg").textContent =
          container.querySelector("#rbMessage").value;
        const lVal = container.querySelector("#rbLinkText").value;
        const linkEl = container.querySelector("#rbPrevLink");
        linkEl.textContent = lVal ? `${lVal} ↗` : "";
        linkEl.hidden = !lVal;
      };

      container.querySelectorAll("[data-rb-bg]").forEach((btn) => {
        btn.addEventListener("click", () => {
          container.querySelector("#rbBgColor").value = btn.dataset.rbBg;
          container.querySelector("#rbBgPicker").value = btn.dataset.rbBg;
          container.querySelector("#rbTextColor").value = btn.dataset.rbTxt;
          container.querySelector("#rbTxtPicker").value = btn.dataset.rbTxt;
          syncBannerPrev();
        });
      });

      container.querySelector("#rbBgPicker")?.addEventListener("input", (e) => {
        container.querySelector("#rbBgColor").value = e.target.value;
        syncBannerPrev();
      });
      container.querySelector("#rbTxtPicker")?.addEventListener("input", (e) => {
        container.querySelector("#rbTextColor").value = e.target.value;
        syncBannerPrev();
      });
      container.querySelector("#topBannerForm")?.addEventListener("input", syncBannerPrev);

      container.querySelector("#resetBannerHideBtn")?.addEventListener("click", () => {
        Object.keys(localStorage).forEach((k) => {
          if (k.startsWith("livon_hide_banner_")) localStorage.removeItem(k);
        });
        showToast("이 브라우저의 상단 배너 숨김 기록이 초기화되었습니다.", "success");
      });

      container.querySelector("#topBannerForm")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const updated = {
          isActive: container.querySelector("#rbIsActive").checked,
          badgeText: container.querySelector("#rbBadgeText").value.trim(),
          message: container.querySelector("#rbMessage").value.trim(),
          linkText: container.querySelector("#rbLinkText").value.trim(),
          linkTarget: container.querySelector("#rbLinkTarget").value.trim(),
          bgColor: container.querySelector("#rbBgColor").value.trim(),
          textColor: container.querySelector("#rbTextColor").value.trim(),
          dismissible: container.querySelector("#rbDismissible").value === "true",
          startDate: container.querySelector("#rbStartDate").value,
          endDate: container.querySelector("#rbEndDate").value,
        };
        try {
          await cm("admin:saveTopBanner", { token: adminToken, topBanner: updated });
          showToast("상단 얇은 가로 바 배너 설정이 저장되었습니다.", "success");
          await renderPopupsAndBanner(container);
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    } else {
      const openCreate = () => openPopupEditorModal(null, popups.length + 1, landingPages, container);
      container.querySelector("#newPopupBtn")?.addEventListener("click", openCreate);
      container.querySelector("#newPopupEmptyBtn")?.addEventListener("click", openCreate);

      container.querySelector("#resetAllPopupHideBtn")?.addEventListener("click", () => {
        Object.keys(localStorage).forEach((k) => {
          if (k.startsWith("livon_popup_hide_")) localStorage.removeItem(k);
        });
        showToast("이 브라우저의 팝업 '보지 않기' 기록이 모두 해제되었습니다.", "success");
      });

      container.querySelectorAll("[data-toggle-popup]").forEach((chk) => {
        chk.addEventListener("change", async () => {
          try {
            await cm("admin:togglePopup", {
              token: adminToken,
              id: chk.dataset.togglePopup,
              isActive: chk.checked,
            });
            showToast(chk.checked ? "팝업 노출이 켜졌습니다." : "팝업이 비활성화되었습니다.");
            await renderPopupsAndBanner(container);
          } catch (err) {
            showToast(err.message, "error");
          }
        });
      });

      container.querySelectorAll("[data-edit-popup]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const p = popups.find((x) => x._id === btn.dataset.editPopup);
          if (p) openPopupEditorModal(p, p.order, landingPages, container);
        });
      });

      container.querySelectorAll("[data-del-popup]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          if (!confirm("선택한 팝업을 삭제하시겠습니까?")) return;
          try {
            await cm("admin:deletePopup", {
              token: adminToken,
              id: btn.dataset.delPopup,
            });
            showToast("팝업이 삭제되었습니다.");
            await renderPopupsAndBanner(container);
          } catch (err) {
            showToast(err.message, "error");
          }
        });
      });
    }
  }

  function openPopupEditorModal(popup, defaultOrder, landingPages, parentContainer) {
    const p = popup || {
      order: defaultOrder,
      title: "",
      subtitle: "NOTICE",
      bodyHtml: "",
      imageUrl: "",
      imageStorageId: null,
      linkUrl: "open:apply",
      linkLabel: "간병 상담 신청하기",
      position: "bottom-left",
      width: 380,
      isActive: true,
      targetLanding: "all",
      startDate: "",
      endDate: "",
      dismissHours: 24,
      theme: "light",
    };

    let popupStorageId = p.imageStorageId || null;

    openModal(
      popup ? "레이어 팝업 수정" : "새 레이어 팝업 등록",
      `
      <form id="popupModalForm">
        <div class="switch-row">
          <div>
            <b>팝업 즉시 노출 활성화</b>
            <small>지정한 기간과 대상 페이지에 맞춰 팝업을 표시합니다.</small>
          </div>
          <input type="checkbox" class="toggle-input" id="pmIsActive" ${
            p.isActive ? "checked" : ""
          }>
        </div>

        <div class="field-row">
          <label class="field">
            <span>상단 소제목 라벨 (선택)</span>
            <input type="text" name="subtitle" value="${escapeHtml(
              p.subtitle || ""
            )}" placeholder="예: SPECIAL EVENT / 공지사항">
          </label>
          <label class="field">
            <span>노출 대상 페이지</span>
            <select name="targetLanding">
              <option value="all" ${p.targetLanding === "all" ? "selected" : ""}>전체 페이지 (메인 + 모든 복제 랜딩)</option>
              <option value="main" ${p.targetLanding === "main" ? "selected" : ""}>공식 메인 홈페이지만</option>
              ${landingPages
                .map(
                  (lp) =>
                    `<option value="${escapeHtml(lp.slug)}" ${
                      p.targetLanding === lp.slug ? "selected" : ""
                    }>복제 랜딩: ${escapeHtml(lp.name)} (/l/${escapeHtml(
                      lp.slug
                    )})</option>`
                )
                .join("")}
            </select>
          </label>
        </div>

        <label class="field">
          <span>팝업 메인 제목</span>
          <input type="text" name="title" required value="${escapeHtml(
            p.title
          )}" placeholder="팝업 제목을 입력하세요">
        </label>

        <div class="upload-zone">
          <div>
            <b style="font-size:13px">팝업 이미지 파일 업로드 (선택)</b>
            <div style="font-size:11.5px;color:var(--muted)">배너 포스터나 안내 이미지를 PC에서 바로 업로드합니다.</div>
          </div>
          <label class="btn btn-secondary btn-sm" style="cursor:pointer">
            이미지 업로드
            <input type="file" id="pmImageFile" accept="image/*" hidden>
          </label>
        </div>

        <label class="field">
          <span>팝업 이미지 URL (비워두면 텍스트형 팝업으로 노출)</span>
          <input type="text" name="imageUrl" id="pmImageUrl" value="${escapeHtml(
            p.resolvedImageUrl || p.imageUrl || ""
          )}" placeholder="/assets/membership-premium.jpg 또는 https://...">
        </label>

        <label class="field">
          <span>팝업 본문 내용 (HTML 태그 · 줄바꿈 가능)</span>
          <textarea name="bodyHtml" rows="3" placeholder="안내하실 내용을 입력하세요. 예: <p>전문 상담사가 맞춤형 돌봄 플랜을 안내해 드립니다.</p>">${escapeHtml(
            p.bodyHtml || ""
          )}</textarea>
        </label>

        <div class="field-row">
          <label class="field">
            <span>하단 액션 버튼명 (선택)</span>
            <input type="text" name="linkLabel" value="${escapeHtml(
              p.linkLabel || ""
            )}" placeholder="예: 자세히 보기">
          </label>
          <label class="field">
            <span>버튼 클릭 시 이동 타겟 (비워두면 버튼 숨김)</span>
            <input type="text" name="linkUrl" value="${escapeHtml(
              p.linkUrl || ""
            )}" placeholder="예: open:apply, open:membership, https://...">
          </label>
        </div>

        <div class="field-row-3">
          <label class="field">
            <span>화면 노출 위치</span>
            <select name="position">
              <option value="bottom-left" ${p.position === "bottom-left" ? "selected" : ""}>좌측 하단 플로팅</option>
              <option value="bottom-right" ${p.position === "bottom-right" ? "selected" : ""}>우측 하단 플로팅</option>
              <option value="center" ${p.position === "center" ? "selected" : ""}>화면 정중앙 (배경 암전)</option>
              <option value="top-left" ${p.position === "top-left" ? "selected" : ""}>좌측 상단</option>
            </select>
          </label>
          <label class="field">
            <span>팝업 가로 폭 (px)</span>
            <input type="number" name="width" min="280" max="620" value="${
              p.width || 380
            }">
          </label>
          <label class="field">
            <span>팝업 색상 테마</span>
            <select name="theme">
              <option value="light" ${p.theme !== "dark" ? "selected" : ""}>화이트 (밝은 테마)</option>
              <option value="dark" ${p.theme === "dark" ? "selected" : ""}>포레스트 다크 테마</option>
            </select>
          </label>
        </div>

        <div class="field-row-3">
          <label class="field">
            <span>노출 시작일</span>
            <input type="date" name="startDate" value="${escapeHtml(p.startDate || "")}">
          </label>
          <label class="field">
            <span>노출 종료일</span>
            <input type="date" name="endDate" value="${escapeHtml(p.endDate || "")}">
          </label>
          <label class="field">
            <span>노출 순서</span>
            <input type="number" name="order" value="${p.order || 1}">
          </label>
        </div>

        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px">
          <button type="button" class="btn btn-secondary" id="pmCancelBtn">취소</button>
          <button type="submit" class="btn btn-primary">팝업 저장하기</button>
        </div>
      </form>
      `
    );

    modalBodyEl.querySelector("#pmCancelBtn")?.addEventListener("click", closeModal);

    modalBodyEl.querySelector("#pmImageUrl")?.addEventListener("input", () => {
      popupStorageId = null;
    });

    modalBodyEl.querySelector("#pmImageFile")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      showToast("팝업 이미지를 업로드하는 중입니다...");
      try {
        const { storageId, publicUrl } = await uploadFileToConvex(file);
        popupStorageId = storageId;
        modalBodyEl.querySelector("#pmImageUrl").value = publicUrl || "";
        showToast("이미지가 업로드되었습니다.", "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    modalBodyEl.querySelector("#popupModalForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await cm("admin:savePopup", {
          token: adminToken,
          ...(popup ? { id: popup._id } : {}),
          order: Number(fd.get("order") || 1),
          title: String(fd.get("title") || "").trim(),
          subtitle: String(fd.get("subtitle") || "").trim(),
          bodyHtml: String(fd.get("bodyHtml") || ""),
          imageUrl: String(fd.get("imageUrl") || "").trim(),
          imageStorageId: popupStorageId,
          linkUrl: String(fd.get("linkUrl") || "").trim(),
          linkLabel: String(fd.get("linkLabel") || "").trim(),
          position: String(fd.get("position") || "bottom-left"),
          width: Number(fd.get("width") || 380),
          isActive: modalBodyEl.querySelector("#pmIsActive").checked,
          targetLanding: String(fd.get("targetLanding") || "all"),
          startDate: String(fd.get("startDate") || ""),
          endDate: String(fd.get("endDate") || ""),
          dismissHours: 24,
          theme: String(fd.get("theme") || "light"),
        });
        closeModal();
        showToast("팝업이 저장되었습니다.", "success");
        await renderPopupsAndBanner(parentContainer);
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  }

  // ═══════════════════════════════════════════════════════
  // 6. KCC-STYLE LANDING & AD-CHANNEL LINK MANAGEMENT
  // ═══════════════════════════════════════════════════════
  const AD_CHANNEL_PRESETS = [
    "네이버 검색광고",
    "네이버 브랜드검색",
    "네이버 블로그·카페",
    "당근마켓",
    "인스타그램",
    "카카오 광고",
    "페이스북(메타)",
    "유튜브",
    "구글 검색/GDN",
    "현수막·전단 QR",
    "파트너 전용링크",
  ];

  const AD_TYPES = [
    "검색광고",
    "배너·피드",
    "릴스·숏폼",
    "지역타겟 광고",
    "콘텐츠·리뷰",
    "오프라인·QR",
    "파트너추천",
    "기타",
  ];

  const LANDING_CATEGORIES = [
    "리본케어",
    "AI홈케어 60",
    "리본 AI홈케어",
    "라이프케어",
    "케어플러스",
    "효도한팩",
    "기타",
  ];

  let landingFilterState = { category: "all", search: "" };
  let baseLandingsSeededOnce = false;

  async function openConsultationsByAdCode(code, label) {
    consultFilter = {
      status: "all",
      category: "all",
      landing: "all",
      search: "",
      adLinkCode: String(code || "").trim().toLowerCase(),
      adLinkLabel: label || code,
    };
    currentView = "consultations";
    document.querySelectorAll("[data-nav]").forEach((b) => {
      const active = b.dataset.nav === "consultations";
      b.classList.toggle("is-active", active);
      if (active) {
        const group = b.closest(".nav-group.is-collapsible");
        if (group && !group.classList.contains("is-open")) {
          group.classList.add("is-open");
          group.querySelector(".nav-group-toggle")?.setAttribute("aria-expanded", "true");
          saveOpenGroups();
        }
      }
    });
    const [title, sub] = VIEW_META.consultations || ["상담 관리", ""];
    document.getElementById("pageTitle").textContent = title;
    document.getElementById("pageSubtitle").textContent = sub;
    const main = document.getElementById("adminMainContent");
    await renderConsultations(main);
  }

  function fullUrlFromPath(path) {
    const p = String(path || "/").trim();
    if (p.startsWith("http://") || p.startsWith("https://")) return p;
    return `${window.location.origin}${p.startsWith("/") ? p : "/" + p}`;
  }

  function categoryIcon(cat) {
    if (cat === "AI홈케어 60") return "📦";
    if (cat === "리본 AI홈케어") return "🏠";
    if (cat === "라이프케어") return "🌿";
    if (cat === "케어플러스") return "🩺";
    if (cat === "효도한팩") return "🎁";
    if (cat === "리본케어") return "◎";
    return "⧉";
  }

  function paintLandingsView(container) {
    const res = landingsCache || {
      basePages: [],
      adLinks: [],
      customClones: [],
      partners: [],
      summary: { totalBase: 0, totalAdLinks: 0, totalAdPv: 0, totalAdConsults: 0, avgConvRate: null },
    };
    const basePages = res.basePages || [];
    const adLinks = res.adLinks || [];
    const customClones = res.customClones || [];
    const partners = res.partners || [];
    const sum = res.summary || {};

    const catOptions = Array.from(
      new Set([
        ...basePages.map((b) => b.category || "기타"),
        ...adLinks.map((a) => a.parentCategory || a.category || "기타"),
      ])
    ).filter(Boolean);

    const filteredAdLinks = adLinks.filter((a) => {
      if (landingFilterState.category !== "all") {
        const cat = a.parentCategory || a.category || "기타";
        if (cat !== landingFilterState.category) return false;
      }
      if (landingFilterState.search.trim()) {
        const q = landingFilterState.search.trim().toLowerCase();
        const hay = `${a.adChannel || ""} ${a.adCampaign || ""} ${a.adCode || ""} ${a.adType || ""} ${a.partnerName || ""} ${a.parentName || ""} ${a.memo || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const todayStr = new Date().toLocaleDateString("ko-KR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
    });

    container.innerHTML = `
      <div class="lp-hero-head">
        <div>
          <div class="lp-eyebrow">LANDING &amp; AD CHANNEL</div>
          <h3>랜딩 · 광고채널 관리</h3>
          <p>기본 랜딩페이지를 등록·복제해 광고채널별 추적 링크(?ch=)를 발급하고 유입·전환 효율을 분석하세요. · ${escapeHtml(todayStr)}</p>
        </div>
        <div class="lp-head-actions">
          <button type="button" class="btn btn-secondary" id="lpRegisterBaseBtn">+ 랜딩페이지 등록</button>
          <button type="button" class="btn btn-primary" id="lpOpenCloneAdBtn">광고채널 링크 복제·생성</button>
        </div>
      </div>

      <div class="lp-info-banner">
        <span class="lp-info-icon">↗</span>
        <div>
          <b>기본 랜딩페이지를 광고 매체별로 복제해 유입 채널과 전환 효율을 정확히 구분합니다.</b><br>
          발급된 <code class="mono">?ch=코드</code> 전용 링크로 고객이 방문·상담을 신청하면 <b>상담 관리</b>와 <b>통계 분석</b>에 네이버 검색광고, 당근마켓, 인스타그램 등 정확한 유입 채널과 캠페인명이 자동 기록됩니다.
        </div>
      </div>

      <div class="lp-kpi-grid">
        <div class="lp-kpi-card">
          <small>등록 기본 랜딩</small>
          <strong class="is-teal">${sum.totalBase || 0}개</strong>
        </div>
        <div class="lp-kpi-card">
          <small>발급 광고채널 링크</small>
          <strong>${sum.totalAdLinks || 0}개</strong>
        </div>
        <div class="lp-kpi-card">
          <small>광고링크 누적 방문</small>
          <strong>${(sum.totalAdPv || 0).toLocaleString()}</strong>
        </div>
        <div class="lp-kpi-card">
          <small>광고링크 상담 접수</small>
          <strong class="is-accent">${(sum.totalAdConsults || 0).toLocaleString()}건</strong>
        </div>
        <div class="lp-kpi-card">
          <small>평균 상담 전환율</small>
          <strong class="is-teal">${sum.avgConvRate === null || sum.avgConvRate === undefined ? "—" : `${sum.avgConvRate}%`}</strong>
        </div>
      </div>

      <!-- Section 1: Base Landing Pages -->
      <div class="card">
        <div class="card-head">
          <div>
            <h3>기본 상품 · 랜딩페이지 (${basePages.length}개)</h3>
            <p>상품별 기본 랜딩 주소와 유입·접수 현황을 한눈에 확인하고 광고링크를 복제합니다.</p>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="lpSeedDefaultsBtn">기본 랜딩 동기화</button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>상품 · 랜딩명</th>
                <th>기본 랜딩 URL</th>
                <th>방문 / 접수 / 진행·완료</th>
                <th style="width:270px">관리</th>
              </tr>
            </thead>
            <tbody>
              ${
                basePages.length
                  ? basePages
                      .map((b) => {
                        const fullUrl = fullUrlFromPath(b.baseUrl);
                        return `
                    <tr>
                      <td>
                        <div class="lp-base-cell">
                          <span class="lp-base-icon">${categoryIcon(b.category)}</span>
                          <div>
                            <div class="lp-base-title">
                              <b>${escapeHtml(b.name)}</b>
                              <span class="badge ${b.isActive ? "status-completed" : "status-cancelled"}">${b.isActive ? "운영중" : "비활성"}</span>
                              <span class="lp-cat-pill">${escapeHtml(b.category || "기타")} · ${escapeHtml(b.baseUrl)}</span>
                              <span class="lp-clone-pill">복제 ${b.cloneCount || 0}개</span>
                            </div>
                            <p class="lp-base-desc">${escapeHtml(b.description || b.memo || "등록된 소개 문구가 없습니다.")}</p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div class="lp-url-box">
                          <code class="mono" title="${escapeHtml(fullUrl)}">${escapeHtml(fullUrl)}</code>
                          <button type="button" class="lp-url-copy-btn" data-copy-url="${escapeHtml(fullUrl)}">복사</button>
                        </div>
                      </td>
                      <td style="white-space:nowrap">
                        방문 <b>${(b.stats?.pv || 0).toLocaleString()}</b> · 접수 <b style="color:var(--rose)">${b.stats?.consults || 0}</b> · 완료 <b>${b.stats?.completed || 0}</b>
                      </td>
                      <td>
                        <div class="lp-action-stack">
                          <button type="button" class="btn btn-primary btn-sm" data-clone-base="${escapeHtml(b._id)}">광고링크 복제</button>
                          <button type="button" class="btn btn-secondary btn-sm" data-preview-url="${escapeHtml(fullUrl)}" data-preview-title="${escapeHtml(b.name)}" data-preview-badge="실시간 연동">미리보기</button>
                          <button type="button" class="btn btn-secondary btn-sm" data-edit-base="${escapeHtml(b._id)}">수정</button>
                          <button type="button" class="btn btn-danger btn-sm" data-del-base="${escapeHtml(b._id)}">삭제</button>
                          <a href="${escapeHtml(fullUrl)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">새창 ↗</a>
                        </div>
                      </td>
                    </tr>`;
                      })
                      .join("")
                  : `<tr><td colspan="4"><div class="empty-box">등록된 기본 랜딩페이지가 없습니다. 우측 상단 <b>+ 랜딩페이지 등록</b> 또는 <b>기본 랜딩 동기화</b>를 눌러주세요.</div></td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- Section 2: Cloned Ad Channel Links -->
      <div class="card">
        <div class="card-head">
          <div>
            <h3>광고채널별 복제 랜딩링크 및 유입 성과</h3>
            <p>기본 랜딩을 복사해 네이버·당근마켓·인스타·카카오 등 광고 위치별로 발급한 전용 추적 링크입니다. (총 <b>${adLinks.length}개</b> 링크 · 방문 <b>${(sum.totalAdPv || 0).toLocaleString()}</b> · 상담접수 <b style="color:var(--rose)">${sum.totalAdConsults || 0}건</b>)</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="lpOpenCloneAdBtn2">새 광고채널 링크 복제</button>
        </div>

        <div class="lp-filter-bar">
          <div class="lp-cat-tabs">
            <button type="button" class="lp-cat-tab ${landingFilterState.category === "all" ? "is-active" : ""}" data-lp-cat="all">전체 상품</button>
            ${catOptions
              .map(
                (c) =>
                  `<button type="button" class="lp-cat-tab ${landingFilterState.category === c ? "is-active" : ""}" data-lp-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`
              )
              .join("")}
          </div>
          <input type="search" id="lpAdSearchInput" class="search-input" style="min-width:260px" placeholder="광고채널, 캠페인명, 링크코드, 파트너 검색" value="${escapeHtml(landingFilterState.search)}">
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>광고채널 · 캠페인명</th>
                <th>원본 랜딩 · 귀속</th>
                <th>복제된 광고 배포 링크</th>
                <th>방문 / 상담 / 진행 / 완료</th>
                <th>전환율</th>
                <th style="width:180px">관리</th>
              </tr>
            </thead>
            <tbody>
              ${
                filteredAdLinks.length
                  ? filteredAdLinks
                      .map((a) => {
                        const fullUrl = fullUrlFromPath(a.trackingPath);
                        return `
                    <tr>
                      <td>
                        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                          <span class="lp-ad-channel-badge">${escapeHtml(a.adChannel || "광고")}</span>
                          ${a.isActive ? "" : `<span class="badge status-cancelled">중지</span>`}
                          ${a.adType ? `<small style="color:var(--muted)">${escapeHtml(a.adType)}</small>` : ""}
                        </div>
                        <div style="margin-top:4px;font-weight:700;color:var(--ink)">${escapeHtml(a.adCampaign || a.name)}</div>
                        ${a.memo ? `<small style="color:var(--muted);display:block;margin-top:2px">${escapeHtml(a.memo)}</small>` : ""}
                      </td>
                      <td>
                        <span class="lp-cat-pill">${escapeHtml(a.parentCategory || a.category || "기타")}</span>
                        <div style="font-size:12.5px;font-weight:600;margin-top:3px">${escapeHtml(a.parentName)}</div>
                        <small style="color:var(--muted)">귀속: ${escapeHtml(a.partnerName || "직영")}</small>
                      </td>
                      <td>
                        <div class="lp-url-box">
                          <code class="mono" title="${escapeHtml(fullUrl)}">${escapeHtml(a.trackingPath)}</code>
                          <button type="button" class="lp-url-copy-btn" data-copy-url="${escapeHtml(fullUrl)}">복사</button>
                        </div>
                        <div style="margin-top:5px;display:flex;gap:6px">
                          <button type="button" class="lp-url-copy-btn" data-preview-url="${escapeHtml(fullUrl)}" data-preview-title="${escapeHtml(`${a.adChannel} · ${a.adCampaign}`)}" data-preview-badge="${escapeHtml(a.adChannel || "광고링크")}">미리보기</button>
                          <a href="${escapeHtml(fullUrl)}" target="_blank" rel="noopener" class="lp-url-copy-btn">새창 ↗</a>
                        </div>
                      </td>
                      <td>
                        <div class="lp-funnel-inline">
                          <span>방문 <b>${(a.stats?.pv || 0).toLocaleString()}</b></span>
                          <span>상담 <button type="button" class="lp-drill-link" data-drill-ad="${escapeHtml(a.adCode)}" data-drill-label="${escapeHtml(`${a.adChannel} · ${a.adCampaign}`)}">${a.stats?.consults || 0}건</button></span>
                          <span>진행 <b>${a.stats?.matched || 0}건</b></span>
                          <span>완료 <b>${a.stats?.completed || 0}건</b></span>
                        </div>
                      </td>
                      <td>
                        <span class="lp-conv-rate ${a.stats?.convRate === null ? "is-zero" : ""}">${a.stats?.convRate === null ? "—" : `${a.stats.convRate}%`}</span>
                      </td>
                      <td>
                        <div class="lp-action-stack">
                          <button type="button" class="btn btn-secondary btn-sm" data-utm-full="${escapeHtml(fullUrl)}" data-utm-camp="${escapeHtml(a.adCode)}">UTM</button>
                          <button type="button" class="btn btn-secondary btn-sm" data-edit-ad="${escapeHtml(a._id)}">수정</button>
                          <button type="button" class="btn btn-danger btn-sm" data-del-ad="${escapeHtml(a._id)}">삭제</button>
                        </div>
                      </td>
                    </tr>`;
                      })
                      .join("")
                  : `<tr><td colspan="6"><div class="empty-box">${
                      adLinks.length
                        ? "검색 또는 필터 조건에 맞는 광고링크가 없습니다."
                        : "아직 발급된 광고채널 링크가 없습니다. 우측 상단 <b>새 광고채널 링크 복제</b>를 눌러 첫 링크를 생성해 보세요."
                    }</div></td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- Section 3: Legacy Custom-Hero Cloned Pages (/l/:slug) -->
      <div class="card">
        <div class="card-head">
          <div>
            <h3>커스텀 복제 페이지 (/l/슬러그 · 디자인/문구 개별 변경)</h3>
            <p>메인 홈페이지의 히어로 배경·문구·노출 섹션을 별도로 수정해서 독립 주소로 운영하는 복제 페이지입니다. (${customClones.length}개)</p>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="lpToggleCustomCloneBtn">+ 커스텀 페이지 복제 생성</button>
        </div>
        <form id="cloneLandingForm" class="field-row-3" style="align-items:end;margin-bottom:14px;display:none">
          <label class="field" style="margin:0">
            <span>복제할 원본 선택</span>
            <select name="sourceSlug">
              <option value="main">공식 메인 홈페이지 (현재 설정 기준)</option>
              ${customClones
                .map(
                  (p) =>
                    `<option value="${escapeHtml(p.slug)}">복제본: ${escapeHtml(p.name)} (/l/${escapeHtml(p.slug)})</option>`
                )
                .join("")}
            </select>
          </label>
          <label class="field" style="margin:0">
            <span>캠페인 · 랜딩페이지 이름</span>
            <input type="text" name="name" id="cloneNameInput" required placeholder="예: 네이버 검색광고 봄 캠페인">
          </label>
          <div style="display:flex;gap:10px;align-items:flex-end">
            <label class="field" style="margin:0;flex:1">
              <span>접속 슬러그 (/l/슬러그)</span>
              <input type="text" name="slug" id="cloneSlugInput" required placeholder="예: naver-spring">
            </label>
            <button type="submit" class="btn btn-primary" style="height:40px">복제 생성</button>
          </div>
        </form>
        ${
          customClones.length
            ? `<div class="table-wrap">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>상태</th>
                      <th>랜딩페이지명 · 메모</th>
                      <th>전용 주소 (/l/슬러그)</th>
                      <th>누적 성과</th>
                      <th>관리</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${customClones
                      .map((p) => {
                        const cleanUrl = `${window.location.origin}/l/${p.slug}`;
                        return `
                      <tr>
                        <td><span class="badge ${p.isActive ? "status-completed" : "status-cancelled"}">${p.isActive ? "운영 중" : "비활성"}</span></td>
                        <td><b>${escapeHtml(p.name)}</b><br><small style="color:var(--muted)">${escapeHtml(p.memo || `원본: ${p.sourceSlug || "main"}`)}</small></td>
                        <td>
                          <div class="lp-url-box">
                            <code class="mono">${escapeHtml(cleanUrl)}</code>
                            <button type="button" class="lp-url-copy-btn" data-copy-url="${escapeHtml(cleanUrl)}">복사</button>
                          </div>
                        </td>
                        <td><b>PV ${p.stats?.pv || 0}</b> · UV ${p.stats?.uv || 0} · <b style="color:var(--rose)">상담 ${p.stats?.conversions || 0}건</b></td>
                        <td>
                          <div class="lp-action-stack">
                            <button type="button" class="btn btn-secondary btn-sm" data-preview-url="${escapeHtml(cleanUrl)}" data-preview-title="${escapeHtml(p.name)}" data-preview-badge="커스텀 복제">미리보기</button>
                            <button type="button" class="btn btn-primary btn-sm" data-edit-lp="${escapeHtml(p._id)}">커스텀 편집</button>
                            <button type="button" class="btn btn-danger btn-sm" data-del-lp="${escapeHtml(p._id)}">삭제</button>
                          </div>
                        </td>
                      </tr>`;
                      })
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : `<p style="margin:0;font-size:12.5px;color:var(--muted)">디자인·문구 자체를 바꿔야 할 때만 사용하세요. 일반적인 광고채널별 성과 추적은 위의 <b>광고채널별 복제 랜딩링크</b>를 권장합니다.</p>`
        }
      </div>
    `;

    // Events
    container.querySelector("#lpRegisterBaseBtn")?.addEventListener("click", () => {
      openBaseLandingModal(null, container);
    });
    const openCloneDefault = () => openAdLinkModal(null, basePages[0]?._id || null, container);
    container.querySelector("#lpOpenCloneAdBtn")?.addEventListener("click", openCloneDefault);
    container.querySelector("#lpOpenCloneAdBtn2")?.addEventListener("click", openCloneDefault);

    container.querySelector("#lpSeedDefaultsBtn")?.addEventListener("click", async () => {
      try {
        const out = await cm("admin:ensureDefaultBaseLandings", { token: adminToken });
        showToast(
          out.inserted > 0
            ? `기본 랜딩페이지 ${out.inserted}개를 등록했습니다.`
            : "모든 기본 랜딩페이지가 이미 등록되어 있습니다.",
          "success"
        );
        await renderLandingsManager(container);
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    container.querySelectorAll("[data-clone-base]").forEach((btn) => {
      btn.addEventListener("click", () => {
        openAdLinkModal(null, btn.dataset.cloneBase, container);
      });
    });

    container.querySelectorAll("[data-edit-base]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const b = basePages.find((x) => x._id === btn.dataset.editBase);
        if (b) openBaseLandingModal(b, container);
      });
    });

    container.querySelectorAll("[data-del-base]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const b = basePages.find((x) => x._id === btn.dataset.delBase);
        const warn = b?.cloneCount
          ? `이 랜딩에 연결된 복제 광고링크 ${b.cloneCount}개가 있습니다. 그래도 기본 랜딩을 삭제하시겠습니까?`
          : `"${b?.name || "랜딩페이지"}"을(를) 삭제하시겠습니까?`;
        if (!confirm(warn)) return;
        try {
          await cm("admin:deleteLandingPage", { token: adminToken, id: btn.dataset.delBase });
          showToast("기본 랜딩페이지가 삭제되었습니다.");
          await renderLandingsManager(container);
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    });

    container.querySelectorAll("[data-edit-ad]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const a = adLinks.find((x) => x._id === btn.dataset.editAd);
        if (a) openAdLinkModal(a, a.baseLandingId, container);
      });
    });

    container.querySelectorAll("[data-del-ad]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!confirm("이 복제 광고링크를 삭제하시겠습니까? 기존 방문·상담 로그는 유지됩니다.")) return;
        try {
          await cm("admin:deleteLandingPage", { token: adminToken, id: btn.dataset.delAd });
          showToast("광고채널 링크가 삭제되었습니다.");
          await renderLandingsManager(container);
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    });

    container.querySelectorAll("[data-drill-ad]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await openConsultationsByAdCode(btn.dataset.drillAd, btn.dataset.drillLabel);
      });
    });

    container.querySelectorAll("[data-lp-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        landingFilterState.category = btn.dataset.lpCat;
        paintLandingsView(container);
      });
    });

    const adSearchEl = container.querySelector("#lpAdSearchInput");
    adSearchEl?.addEventListener("input", (e) => {
      landingFilterState.search = e.target.value;
      paintLandingsView(container);
      const next = container.querySelector("#lpAdSearchInput");
      if (next) {
        next.focus();
        next.setSelectionRange(next.value.length, next.value.length);
      }
    });

    container.querySelectorAll("[data-copy-url]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const url = btn.dataset.copyUrl;
        try {
          await navigator.clipboard.writeText(url);
          showToast("링크가 클립보드에 복사되었습니다.", "success");
        } catch {
          prompt("아래 주소를 복사하세요:", url);
        }
      });
    });

    container.querySelectorAll("[data-preview-url]").forEach((btn) => {
      btn.addEventListener("click", () => {
        openLandingPreviewModal(
          btn.dataset.previewUrl,
          btn.dataset.previewTitle,
          btn.dataset.previewBadge
        );
      });
    });

    container.querySelectorAll("[data-utm-full]").forEach((btn) => {
      btn.addEventListener("click", () => {
        openUtmBuilderModal(btn.dataset.utmCamp || "campaign", btn.dataset.utmFull);
      });
    });

    container.querySelector("#lpToggleCustomCloneBtn")?.addEventListener("click", () => {
      const f = container.querySelector("#cloneLandingForm");
      if (f) f.style.display = f.style.display === "none" ? "grid" : "none";
    });

    container.querySelector("#cloneSlugInput")?.addEventListener("input", (e) => {
      e.target.value = e.target.value
        .toLowerCase()
        .replace(/[^a-z0-9-_]/g, "-")
        .replace(/-+/g, "-");
    });

    container.querySelector("#cloneLandingForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        const out = await cm("admin:cloneLandingPage", {
          token: adminToken,
          sourceSlug: String(fd.get("sourceSlug") || "main"),
          name: String(fd.get("name") || "").trim(),
          slug: String(fd.get("slug") || "").trim(),
        });
        showToast(`새 커스텀 랜딩페이지(/l/${out.slug})가 생성되었습니다.`, "success");
        await renderLandingsManager(container);
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    container.querySelectorAll("[data-edit-lp]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const lp = customClones.find((x) => x._id === btn.dataset.editLp);
        if (lp) openLandingEditorModal(lp, container);
      });
    });

    container.querySelectorAll("[data-del-lp]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!confirm("이 복제 랜딩페이지를 삭제하시겠습니까?")) return;
        try {
          await cm("admin:deleteLandingPage", { token: adminToken, id: btn.dataset.delLp });
          showToast("랜딩페이지가 삭제되었습니다.");
          await renderLandingsManager(container);
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    });
  }

  async function renderLandingsManager(container) {
    let res = await cq("admin:listLandingPages", { token: adminToken });
    if (!baseLandingsSeededOnce) {
      baseLandingsSeededOnce = true;
      try {
        const seedOut = await cm("admin:ensureDefaultBaseLandings", { token: adminToken });
        if (seedOut?.inserted > 0) {
          res = await cq("admin:listLandingPages", { token: adminToken });
        }
      } catch {
        // ignore and show current state with manual sync button
      }
    }
    landingsCache = res;
    paintLandingsView(container);
  }

  function openBaseLandingModal(existing, parentContainer) {
    const isEdit = Boolean(existing);
    openModal(
      isEdit ? "랜딩페이지 수정" : "랜딩페이지 등록",
      `
      <p style="margin-top:0;color:var(--muted);font-size:13px">상품·캠페인별 기본 랜딩페이지의 주소와 정보를 관리합니다.</p>
      <form id="lpBaseForm">
        <label class="field">
          <span>상품 · 랜딩명 *</span>
          <input type="text" id="lpBaseName" required value="${escapeHtml(existing?.name || "")}" placeholder="예: 리본 시니어 방문간병 캠페인">
        </label>
        <div class="field-row">
          <label class="field">
            <span>상품군 / 카테고리</span>
            <select id="lpBaseCat">
              ${LANDING_CATEGORIES.map(
                (c) => `<option value="${escapeHtml(c)}" ${(existing?.category || "리본케어") === c ? "selected" : ""}>${escapeHtml(c)}</option>`
              ).join("")}
            </select>
          </label>
          <label class="field">
            <span>운영 상태</span>
            <select id="lpBaseActive">
              <option value="true" ${existing?.isActive !== false ? "selected" : ""}>운영중</option>
              <option value="false" ${existing?.isActive === false ? "selected" : ""}>비활성</option>
            </select>
          </label>
        </div>
        <label class="field">
          <span>랜딩페이지 URL *</span>
          <input type="text" id="lpBaseUrl" required value="${escapeHtml(existing?.baseUrl || "")}" placeholder="예: /smartcare60 또는 https://...">
        </label>
        <label class="field">
          <span>간단 소개</span>
          <input type="text" id="lpBaseDesc" value="${escapeHtml(existing?.description || "")}" placeholder="목록에 표시될 짧은 설명을 입력하세요">
        </label>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:18px">
          <button type="button" class="btn btn-secondary" id="lpBaseCancelBtn">취소</button>
          <button type="submit" class="btn btn-primary">저장하기</button>
        </div>
      </form>
      `
    );
    modalBodyEl.querySelector("#lpBaseCancelBtn")?.addEventListener("click", closeModal);
    modalBodyEl.querySelector("#lpBaseForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await cm("admin:saveBaseLandingPage", {
          token: adminToken,
          id: existing?._id || undefined,
          name: modalBodyEl.querySelector("#lpBaseName").value.trim(),
          category: modalBodyEl.querySelector("#lpBaseCat").value,
          baseUrl: modalBodyEl.querySelector("#lpBaseUrl").value.trim(),
          description: modalBodyEl.querySelector("#lpBaseDesc").value.trim(),
          isActive: modalBodyEl.querySelector("#lpBaseActive").value === "true",
        });
        closeModal();
        showToast(isEdit ? "랜딩페이지 정보가 수정되었습니다." : "새 기본 랜딩페이지가 등록되었습니다.", "success");
        await renderLandingsManager(parentContainer);
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  }

  function openAdLinkModal(existing, preselectedBaseId, parentContainer) {
    const basePages = landingsCache.basePages || [];
    const partners = landingsCache.partners || [];
    if (!basePages.length) {
      showToast("먼저 기본 랜딩페이지를 등록해 주세요.", "error");
      return;
    }
    const isEdit = Boolean(existing);
    const selectedBaseId = preselectedBaseId || existing?.baseLandingId || basePages[0]?._id;

    openModal(
      isEdit ? "복제 광고링크 수정" : "기본 랜딩페이지 복제 · 광고채널 링크 생성",
      `
      <p style="margin-top:0;color:var(--muted);font-size:13px">생성된 링크를 광고 매체에 등록하면 유입 채널과 성과가 자동 분석됩니다.</p>
      <div class="lp-info-banner" style="margin-bottom:14px">
        <span class="lp-info-icon" style="background:var(--rose)">i</span>
        <div>원본 기본 랜딩페이지는 변경되지 않으며, <code class="mono">?ch=코드</code> 단축 추적 파라미터가 부여된 배포용 링크가 발급됩니다. 공개 URL에는 채널·캠페인명이 노출되지 않습니다.</div>
      </div>

      <form id="lpAdLinkForm">
        <label class="field">
          <span>1. 복사할 원본 기본 랜딩페이지 *</span>
          <select id="lpAdBaseSelect" required>
            ${basePages
              .map(
                (b) =>
                  `<option value="${escapeHtml(b._id)}" data-url="${escapeHtml(b.baseUrl)}" ${String(b._id) === String(selectedBaseId) ? "selected" : ""}>${escapeHtml(b.name)} (${escapeHtml(b.category || "기타")} · ${escapeHtml(b.baseUrl)})</option>`
              )
              .join("")}
          </select>
        </label>

        <label class="field">
          <span>2. 어디에 광고를 넣으시나요? (광고채널 선택 또는 직접입력) *</span>
          <input type="text" id="lpAdChannelInput" required value="${escapeHtml(existing?.adChannel || "")}" placeholder="예: 인스타그램, 네이버 검색광고, 당근마켓">
          <div class="lp-preset-grid">
            ${AD_CHANNEL_PRESETS.map(
              (ch) =>
                `<button type="button" class="lp-preset-chip ${existing?.adChannel === ch ? "is-selected" : ""}" data-ch-preset="${escapeHtml(ch)}">${escapeHtml(ch)}</button>`
            ).join("")}
          </div>
        </label>

        <label class="field">
          <span>3. 광고 캠페인 / 링크 구분명 *</span>
          <input type="text" id="lpAdCampaignInput" required value="${escapeHtml(existing?.adCampaign || "")}" placeholder="예: 12월 시니어 리드 | 릴스 A안">
        </label>

        <div class="field-row">
          <label class="field">
            <span>광고 유형 / 지면</span>
            <select id="lpAdTypeSelect">
              <option value="">선택 (선택사항)</option>
              ${AD_TYPES.map(
                (t) => `<option value="${escapeHtml(t)}" ${existing?.adType === t ? "selected" : ""}>${escapeHtml(t)}</option>`
              ).join("")}
            </select>
          </label>
          <label class="field">
            <span>귀속 파트너</span>
            <select id="lpAdPartnerSelect">
              <option value="">직영</option>
              ${partners
                .map(
                  (p) => `<option value="${escapeHtml(p.id)}" ${String(existing?.partnerId || "") === String(p.id) ? "selected" : ""}>${escapeHtml(p.name)}</option>`
                )
                .join("")}
            </select>
          </label>
        </div>

        <label class="field">
          <span>추적 식별 코드 (선택)</span>
          <input type="text" id="lpAdCodeInput" value="${escapeHtml(existing?.adCode || "")}" placeholder="비워두면 5자리 영문·숫자 코드 자동 생성">
        </label>

        <div class="lp-preview-box">
          <small>생성될 광고 배포 링크 미리보기</small>
          <div class="lp-preview-url-row">
            <input type="text" id="lpAdPreviewUrl" readonly class="mono">
            <button type="button" class="btn btn-secondary btn-sm" id="lpAdCopyPreviewBtn">복사</button>
          </div>
        </div>

        <label class="field">
          <span>운영 메모 (선택)</span>
          <input type="text" id="lpAdMemoInput" value="${escapeHtml(existing?.memo || "")}" placeholder="예: 일 예산 5만원, 4060 타겟, 소재 v2">
        </label>

        ${
          isEdit
            ? `<div class="switch-row" style="margin-bottom:14px">
                <div>
                  <b>링크 활성화 (운영중)</b>
                  <small>비활성화해도 기존 유입·상담 데이터는 보존됩니다.</small>
                </div>
                <input type="checkbox" class="toggle-input" id="lpAdIsActive" ${existing.isActive !== false ? "checked" : ""}>
              </div>`
            : ""
        }

        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:18px">
          <button type="button" class="btn btn-secondary" id="lpAdCancelBtn">취소</button>
          <button type="submit" class="btn btn-primary">${isEdit ? "복제 링크 수정 저장" : "광고링크 복제·생성 및 복사"}</button>
        </div>
      </form>
      `
    );

    const updatePreview = () => {
      const sel = modalBodyEl.querySelector("#lpAdBaseSelect");
      const opt = sel?.options[sel.selectedIndex];
      const basePath = opt?.dataset.url || "/";
      const codeVal = (modalBodyEl.querySelector("#lpAdCodeInput")?.value || "").trim().toLowerCase() || "자동생성5자리";
      const full = fullUrlFromPath(basePath);
      const sep = full.includes("?") ? "&" : "?";
      modalBodyEl.querySelector("#lpAdPreviewUrl").value = `${full}${sep}ch=${codeVal}`;
    };
    updatePreview();

    modalBodyEl.querySelector("#lpAdBaseSelect")?.addEventListener("change", updatePreview);
    modalBodyEl.querySelector("#lpAdCodeInput")?.addEventListener("input", (e) => {
      e.target.value = e.target.value.toLowerCase().replace(/[^a-z0-9-_]/g, "");
      updatePreview();
    });
    modalBodyEl.querySelectorAll("[data-ch-preset]").forEach((chip) => {
      chip.addEventListener("click", () => {
        const val = chip.dataset.chPreset;
        modalBodyEl.querySelector("#lpAdChannelInput").value = val;
        modalBodyEl.querySelectorAll("[data-ch-preset]").forEach((c) => c.classList.toggle("is-selected", c === chip));
      });
    });
    modalBodyEl.querySelector("#lpAdCopyPreviewBtn")?.addEventListener("click", async () => {
      const val = modalBodyEl.querySelector("#lpAdPreviewUrl").value;
      try {
        await navigator.clipboard.writeText(val);
        showToast("미리보기 URL이 복사되었습니다.", "success");
      } catch {}
    });
    modalBodyEl.querySelector("#lpAdCancelBtn")?.addEventListener("click", closeModal);

    modalBodyEl.querySelector("#lpAdLinkForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const partnerVal = modalBodyEl.querySelector("#lpAdPartnerSelect").value;
      try {
        const out = await cm("admin:saveAdChannelLink", {
          token: adminToken,
          id: existing?._id || undefined,
          baseLandingId: modalBodyEl.querySelector("#lpAdBaseSelect").value,
          adChannel: modalBodyEl.querySelector("#lpAdChannelInput").value.trim(),
          adCampaign: modalBodyEl.querySelector("#lpAdCampaignInput").value.trim(),
          adType: modalBodyEl.querySelector("#lpAdTypeSelect").value || undefined,
          partnerId: partnerVal || null,
          adCode: modalBodyEl.querySelector("#lpAdCodeInput").value.trim() || undefined,
          memo: modalBodyEl.querySelector("#lpAdMemoInput").value.trim() || undefined,
          isActive: isEdit ? modalBodyEl.querySelector("#lpAdIsActive").checked : true,
        });
        const finalUrl = fullUrlFromPath(out.trackingUrl);
        try {
          await navigator.clipboard.writeText(finalUrl);
          showToast(
            isEdit
              ? "광고링크 수정 저장 및 주소 복사 완료!"
              : `광고링크(?ch=${out.adCode})가 생성되고 복사되었습니다!`,
            "success"
          );
        } catch {
          showToast(`광고링크(?ch=${out.adCode})가 저장되었습니다.`, "success");
        }
        closeModal();
        await renderLandingsManager(parentContainer);
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  }

  function openLandingPreviewModal(url, title, badgeText) {
    modalEl.classList.add("is-wide-preview");
    const previewUrl = url + (url.includes("?") ? "&" : "?") + "preview=1";
    openModal(
      `${title || "랜딩페이지"} 미리보기`,
      `
      <div class="lp-iframe-toolbar">
        <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1">
          <span class="lp-ad-channel-badge">${escapeHtml(badgeText || "미리보기")}</span>
          <code class="mono" style="font-size:12px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(url)}</code>
        </div>
        <div style="display:flex;align-items:center;gap:6px">
          <button type="button" class="btn btn-secondary btn-sm is-active-vp" id="lpVpMobileBtn">모바일 390px</button>
          <button type="button" class="btn btn-primary btn-sm" id="lpVpPcBtn">PC 너비</button>
          <a href="${escapeHtml(url)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">새 탭에서 열기 ↗</a>
        </div>
      </div>
      <div class="lp-iframe-stage" id="lpIframeStage">
        <iframe src="${escapeHtml(previewUrl)}" title="랜딩페이지 미리보기"></iframe>
      </div>
      `
    );
    const stage = modalBodyEl.querySelector("#lpIframeStage");
    const mobBtn = modalBodyEl.querySelector("#lpVpMobileBtn");
    const pcBtn = modalBodyEl.querySelector("#lpVpPcBtn");
    mobBtn?.addEventListener("click", () => {
      stage?.classList.add("is-mobile");
      mobBtn.className = "btn btn-primary btn-sm";
      pcBtn.className = "btn btn-secondary btn-sm";
    });
    pcBtn?.addEventListener("click", () => {
      stage?.classList.remove("is-mobile");
      pcBtn.className = "btn btn-primary btn-sm";
      mobBtn.className = "btn btn-secondary btn-sm";
    });
    const onCloseCleanup = () => {
      modalEl.classList.remove("is-wide-preview");
      modalEl.removeEventListener("close", onCloseCleanup);
    };
    modalEl.addEventListener("close", onCloseCleanup);
  }

  function openUtmBuilderModal(slug, overrideBaseUrl) {
    const baseUrl =
      overrideBaseUrl ||
      (slug === "main" ? `${window.location.origin}/` : `${window.location.origin}/l/${slug}`);
    openModal(
      "마케팅 유입 추적(UTM) 링크 생성기",
      `
      <p style="margin-top:0;color:var(--muted);font-size:13px">생성된 링크로 광고·블로그·카카오 메시지를 집행하면 [통계 분석] 및 [상담 관리]에 유입 채널과 캠페인명이 자동 기록됩니다.</p>
      <div class="field-row-3">
        <label class="field">
          <span>utm_source (매체)</span>
          <input type="text" id="utmSrc" value="naver" placeholder="naver, google, kakao">
        </label>
        <label class="field">
          <span>utm_medium (방식)</span>
          <input type="text" id="utmMed" value="cpc" placeholder="cpc, blog, banner, alimtalk">
        </label>
        <label class="field">
          <span>utm_campaign (캠페인명)</span>
          <input type="text" id="utmCamp" value="${escapeHtml(
            slug === "main" ? "brand_main" : slug
          )}">
        </label>
      </div>
      <label class="field">
        <span>완성된 추적 URL</span>
        <input type="text" id="utmResultUrl" readonly class="mono">
      </label>
      <div style="display:flex;justify-content:flex-end;gap:8px">
        <button type="button" class="btn btn-secondary" id="utmCloseBtn">닫기</button>
        <button type="button" class="btn btn-primary" id="utmCopyBtn">추적 URL 복사하기</button>
      </div>
      `
    );

    const buildUrl = () => {
      const u = new URL(baseUrl);
      const s = modalBodyEl.querySelector("#utmSrc").value.trim();
      const m = modalBodyEl.querySelector("#utmMed").value.trim();
      const c = modalBodyEl.querySelector("#utmCamp").value.trim();
      if (s) u.searchParams.set("utm_source", s);
      if (m) u.searchParams.set("utm_medium", m);
      if (c) u.searchParams.set("utm_campaign", c);
      modalBodyEl.querySelector("#utmResultUrl").value = u.toString();
    };
    buildUrl();
    ["#utmSrc", "#utmMed", "#utmCamp"].forEach((id) =>
      modalBodyEl.querySelector(id)?.addEventListener("input", buildUrl)
    );
    modalBodyEl.querySelector("#utmCloseBtn")?.addEventListener("click", closeModal);
    modalBodyEl.querySelector("#utmCopyBtn")?.addEventListener("click", async () => {
      const val = modalBodyEl.querySelector("#utmResultUrl").value;
      await navigator.clipboard.writeText(val);
      showToast("UTM 추적 링크가 복사되었습니다.", "success");
    });
  }

  function openLandingEditorModal(lp, parentContainer) {
    const hv = lp.heroOverride || {
      enabled: true,
      bgType: "image",
      bgImageUrl: "/assets/hero.webp",
      bgPositionX: 68,
      bgPositionY: 52,
      overlayOpacity: 55,
      enableMotion: true,
      eyebrow: "LIFE, CONNECTED BY CARE",
      titleHtml: "돌봄을 잇다.<br>안심을 더하다.",
      descriptionHtml: "",
      primaryBtnText: "간병 신청하기",
      primaryBtnTarget: "apply",
      secondaryBtnText: "멤버십 혜택 이용하기",
      secondaryBtnTarget: "membership",
    };
    const bv = lp.topBannerOverride || {
      enabled: false,
      isActive: true,
      badgeText: "SPECIAL",
      message: "",
      linkText: "자세히 보기",
      linkTarget: "open:apply",
      bgColor: "#253930",
      textColor: "#ffffff",
      dismissible: true,
    };
    const sv = lp.sectionVisibility || {};
    let lpHeroStorageId = hv.bgStorageId || null;

    const sectionLabels = [
      ["quickPaths", "목적별 빠른 바로가기 4단 바"],
      ["services", "서비스 소개 (01~03)"],
      ["aiDiary", "AI 간병일지 섹션"],
      ["membership", "제휴 멤버십 혜택 안내"],
      ["membershipProducts", "LivOn Care 멤버십 상품 카드"],
      ["quality", "LivOn Care 4가지 품질 약속"],
      ["partners", "기업·기관 제휴 배너"],
      ["stories", "돌봄 저널 (콘텐츠 카드)"],
      ["faq", "자주 묻는 질문 (FAQ)"],
      ["closing", "하단 클로징 간병 신청 바"],
    ];

    openModal(
      `복제 랜딩페이지 상세 편집 — ${lp.name}`,
      `
      <form id="lpEditForm">
        <div class="switch-row">
          <div>
            <b>이 랜딩페이지 운영 활성화</b>
            <small>접속 주소: <code>/l/${escapeHtml(lp.slug)}</code></small>
          </div>
          <input type="checkbox" class="toggle-input" id="lpIsActive" ${
            lp.isActive ? "checked" : ""
          }>
        </div>

        <div class="field-row">
          <label class="field">
            <span>캠페인 · 랜딩 이름</span>
            <input type="text" name="name" required value="${escapeHtml(lp.name)}">
          </label>
          <label class="field">
            <span>슬러그 (/l/슬러그)</span>
            <input type="text" name="slug" required value="${escapeHtml(lp.slug)}">
          </label>
        </div>

        <div class="field-row">
          <label class="field">
            <span>브라우저 탭 제목 (SEO Title)</span>
            <input type="text" name="metaTitle" value="${escapeHtml(
              lp.metaTitle || ""
            )}">
          </label>
          <label class="field">
            <span>내부 관리 메모</span>
            <input type="text" name="memo" value="${escapeHtml(lp.memo || "")}">
          </label>
        </div>

        <hr style="border:0;border-top:1px solid var(--line);margin:18px 0">

        <div class="switch-row">
          <div>
            <b>전용 히어로 섹션(배경·문구) 커스텀 사용</b>
            <small>메인 홈페이지와 다른 전용 배경 이미지나 캠페인 카피를 적용합니다.</small>
          </div>
          <input type="checkbox" class="toggle-input" id="lpHeroEnabled" ${
            hv.enabled ? "checked" : ""
          }>
        </div>

        <div id="lpHeroFields">
          <div class="upload-zone">
            <div>
              <b style="font-size:12.5px">이 랜딩 전용 히어로 배경 이미지 업로드</b>
            </div>
            <label class="btn btn-secondary btn-sm" style="cursor:pointer">
              이미지 업로드
              <input type="file" id="lpHeroUpload" accept="image/*" hidden>
            </label>
          </div>
          <div class="field-row">
            <label class="field">
              <span>히어로 배경 이미지 URL</span>
              <input type="text" id="lpHeroImg" value="${escapeHtml(
                lp.resolvedHeroStorageUrl || hv.bgImageUrl || "/assets/hero.webp"
              )}">
            </label>
            <label class="field">
              <span>배경 어두움 오버레이 (%)</span>
              <input type="number" id="lpHeroOverlay" min="0" max="90" value="${
                hv.overlayOpacity ?? 55
              }">
            </label>
          </div>
          <label class="field">
            <span>전용 메인 헤드라인 (&lt;br&gt; 줄바꿈 가능)</span>
            <input type="text" id="lpHeroTitle" value="${escapeHtml(
              hv.titleHtml || ""
            )}">
          </label>
          <label class="field">
            <span>전용 서브 설명 문구</span>
            <textarea id="lpHeroDesc" rows="2">${escapeHtml(
              hv.descriptionHtml || ""
            )}</textarea>
          </label>
          <div class="field-row">
            <label class="field">
              <span>메인 버튼명</span>
              <input type="text" id="lpHeroPriText" value="${escapeHtml(
                hv.primaryBtnText || "간병 신청하기"
              )}">
            </label>
            <label class="field">
              <span>보조 버튼명</span>
              <input type="text" id="lpHeroSecText" value="${escapeHtml(
                hv.secondaryBtnText || "멤버십 혜택 이용하기"
              )}">
            </label>
          </div>
        </div>

        <hr style="border:0;border-top:1px solid var(--line);margin:18px 0">

        <div class="switch-row">
          <div>
            <b>이 랜딩 전용 상단 가로 바 배너 개별 적용</b>
            <small>켜면 메인 상단 배너 대신 아래 전용 띠배너 문구가 노출됩니다.</small>
          </div>
          <input type="checkbox" class="toggle-input" id="lpBannerEnabled" ${
            bv.enabled ? "checked" : ""
          }>
        </div>

        <div class="field-row">
          <label class="field">
            <span>전용 배지 문구</span>
            <input type="text" id="lpBannerBadge" value="${escapeHtml(
              bv.badgeText || "CAMPAIGN"
            )}">
          </label>
          <label class="field">
            <span>전용 상단 배너 메시지</span>
            <input type="text" id="lpBannerMsg" value="${escapeHtml(
              bv.message || ""
            )}" placeholder="이 캠페인 방문자에게만 보여줄 상단 안내 문구">
          </label>
        </div>

        <hr style="border:0;border-top:1px solid var(--line);margin:18px 0">

        <div style="margin-bottom:10px">
          <b style="font-size:13.5px">섹션별 노출 선택 (압축형 랜딩페이지 구성 가능)</b>
          <div style="font-size:12px;color:var(--muted);margin-bottom:10px">체크 해제한 섹션은 이 복제 랜딩페이지에서 숨겨집니다.</div>
          <div class="section-checks">
            ${sectionLabels
              .map(
                ([key, lbl]) => `
              <label class="check-card">
                <input type="checkbox" data-lp-sec="${key}" ${
                  sv[key] !== false ? "checked" : ""
                }>
                <span>${escapeHtml(lbl)}</span>
              </label>`
              )
              .join("")}
          </div>
        </div>

        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:20px">
          <button type="button" class="btn btn-secondary" id="lpCancelBtn">취소</button>
          <button type="submit" class="btn btn-primary">랜딩페이지 설정 저장</button>
        </div>
      </form>
      `
    );

    modalBodyEl.querySelector("#lpCancelBtn")?.addEventListener("click", closeModal);
    modalBodyEl.querySelector("#lpHeroImg")?.addEventListener("input", () => {
      lpHeroStorageId = null;
    });

    modalBodyEl.querySelector("#lpHeroUpload")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      showToast("전용 히어로 이미지를 업로드 중입니다...");
      try {
        const { storageId, publicUrl } = await uploadFileToConvex(file);
        lpHeroStorageId = storageId;
        modalBodyEl.querySelector("#lpHeroImg").value = publicUrl || "";
        showToast("이미지가 업로드되었습니다.", "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    modalBodyEl.querySelector("#lpEditForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const nextSecVis = {};
      modalBodyEl.querySelectorAll("[data-lp-sec]").forEach((chk) => {
        nextSecVis[chk.dataset.lpSec] = chk.checked;
      });

      try {
        await cm("admin:saveLandingPage", {
          token: adminToken,
          id: lp._id,
          name: String(fd.get("name") || "").trim(),
          slug: String(fd.get("slug") || "").trim(),
          memo: String(fd.get("memo") || "").trim(),
          isActive: modalBodyEl.querySelector("#lpIsActive").checked,
          metaTitle: String(fd.get("metaTitle") || "").trim(),
          metaDescription: lp.metaDescription || "",
          heroOverride: {
            ...hv,
            enabled: modalBodyEl.querySelector("#lpHeroEnabled").checked,
            bgType: "image",
            bgImageUrl: modalBodyEl.querySelector("#lpHeroImg").value.trim(),
            bgStorageId: lpHeroStorageId,
            overlayOpacity: Number(
              modalBodyEl.querySelector("#lpHeroOverlay").value || 55
            ),
            titleHtml: modalBodyEl.querySelector("#lpHeroTitle").value.trim(),
            descriptionHtml: modalBodyEl.querySelector("#lpHeroDesc").value.trim(),
            primaryBtnText: modalBodyEl.querySelector("#lpHeroPriText").value.trim(),
            secondaryBtnText: modalBodyEl.querySelector("#lpHeroSecText").value.trim(),
          },
          topBannerOverride: {
            ...bv,
            enabled: modalBodyEl.querySelector("#lpBannerEnabled").checked,
            isActive: true,
            badgeText: modalBodyEl.querySelector("#lpBannerBadge").value.trim(),
            message: modalBodyEl.querySelector("#lpBannerMsg").value.trim(),
          },
          sectionVisibility: nextSecVis,
        });
        closeModal();
        showToast("복제 랜딩페이지 설정이 저장되었습니다.", "success");
        await renderLandingsManager(parentContainer);
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  }

  // ═══════════════════════════════════════════════════════
  // 6.5. CARE-CHAT KNOWLEDGE BASE, FEEDBACK & SLACK CURATION
  // ═══════════════════════════════════════════════════════
  let careChatTab = "kb"; // "kb" | "feedback" | "slack" | "ai"
  let careChatKbCat = "all";
  let careChatKbSearch = "";
  let careChatSeededOnce = false;
  const CARECHAT_CATS = ["비용/견적", "보험/특약", "배정/일정", "병원/재택", "간병인/교육", "AI간병일지", "정책/금지"];

  async function renderCareChatKnowledgeManager(container) {
    let [kbItems, fbStats, slackRes, aiRes] = await Promise.all([
      cq("careChat:listKnowledge", { token: adminToken }),
      cq("careChat:getFeedbackStats", { token: adminToken }),
      cq("careChat:listSlackCandidates", { token: adminToken }),
      cq("careChat:getAiConfigAndUsage", { token: adminToken }).catch(() => null),
    ]);

    if (kbItems.length === 0 && !careChatSeededOnce) {
      careChatSeededOnce = true;
      try {
        await cm("careChat:seedDefaultKnowledge", { token: adminToken });
        kbItems = await cq("careChat:listKnowledge", { token: adminToken });
      } catch {}
    }

    const activeCount = kbItems.filter((x) => x.isActive).length;
    const slackCount = kbItems.filter((x) => x.sourceType === "slack_curated").length;
    const pendingSlack = slackRes.counts?.pending || 0;

    container.innerHTML = `
      <div class="lp-kpi-grid" style="grid-template-columns:repeat(4,minmax(0,1fr))">
        <div class="lp-kpi-card">
          <small>승인 지식베이스</small>
          <strong class="is-teal">${activeCount} / ${kbItems.length}건</strong>
        </div>
        <div class="lp-kpi-card">
          <small>슬랙 검수 반영 지식</small>
          <strong>${slackCount}건</strong>
        </div>
        <div class="lp-kpi-card">
          <small>익명 답변 만족도</small>
          <strong class="is-accent">${fbStats.satisfactionRate === null ? "—" : `${fbStats.satisfactionRate}%`}</strong>
        </div>
        <div class="lp-kpi-card">
          <small>슬랙 검수 대기</small>
          <strong style="color:${pendingSlack ? "var(--amber)" : "var(--ink)"}">${pendingSlack}건</strong>
        </div>
      </div>

      <div class="status-pills" style="margin-bottom:16px">
        <button type="button" class="status-pill ${careChatTab === "kb" ? "is-active" : ""}" data-cc-tab="kb">
          <span>승인 지식베이스 (FAQ·정책)</span><b>${kbItems.length}</b>
        </button>
        <button type="button" class="status-pill ${careChatTab === "feedback" ? "is-active" : ""}" data-cc-tab="feedback">
          <span>익명 답변 피드백 (👍/👎)</span><b>${fbStats.total}</b>
        </button>
        <button type="button" class="status-pill ${careChatTab === "slack" ? "is-active" : ""}" data-cc-tab="slack">
          <span>슬랙 상담 전사 연동 (검수 대기)</span><b>${pendingSlack}</b>
        </button>
        <button type="button" class="status-pill ${careChatTab === "ai" ? "is-active" : ""}" data-cc-tab="ai">
          <span>AI 설정 · 사용량</span><b>${aiRes?.config?.hasStoredKey ? "연결됨" : "미설정"}</b>
        </button>
      </div>

      <div id="careChatTabBody"></div>
    `;

    container.querySelectorAll("[data-cc-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        careChatTab = btn.dataset.ccTab;
        renderCareChatKnowledgeManager(container);
      });
    });

    const body = container.querySelector("#careChatTabBody");
    if (careChatTab === "kb") paintCareChatKbTab(body, kbItems, container);
    else if (careChatTab === "feedback") paintCareChatFeedbackTab(body, fbStats);
    else if (careChatTab === "slack") paintCareChatSlackTab(body, slackRes, container);
    else paintCareChatAiTab(body, aiRes, container);
  }

  function paintCareChatKbTab(body, kbItems, rootContainer) {
    const filtered = kbItems.filter((k) => {
      if (careChatKbCat !== "all" && k.category !== careChatKbCat) return false;
      if (careChatKbSearch.trim()) {
        const q = careChatKbSearch.trim().toLowerCase();
        const hay = `${k.title} ${k.questionPatterns} ${k.approvedAnswer} ${k.category} ${k.sourceLabel || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    body.innerHTML = `
      <div class="card" style="background:linear-gradient(145deg,#ffffff 0%,#f5fafb 100%);border-color:#cfe2e6">
        <div class="card-head" style="margin-bottom:10px">
          <div>
            <h3>편한 글로 새 지식 추가 → FAQ 자동 정리</h3>
            <p>운영 변경사항이나 안내할 내용을 편하게 적으면 <b>카테고리·제목·질문 키워드·표준 답변</b>으로 자동 정리해 드립니다. (서버 AI 연결 시 AI 정리, 미연결 시 로컬 자동 정리)</p>
          </div>
        </div>
        <textarea id="ccQuickNoteInput" rows="3" style="width:100%;padding:10px 12px;border:1px solid var(--line);border-radius:10px;font-size:13.5px;resize:vertical" placeholder="예: 이번 달 설 연휴에도 주말처럼 온라인 접수는 24시간 받고, 전화는 평일 9~6시만 연결돼요. 배정은 연휴 끝나고 순차 확인합니다."></textarea>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:10px;flex-wrap:wrap">
          <small id="ccQuickNoteHint" style="color:var(--muted)">개인정보(연락처·성명·병실·주소)는 저장 전 자동 검사됩니다.</small>
          <button type="button" class="btn btn-primary btn-sm" id="ccQuickConvertBtn">FAQ로 자동 정리 ✨</button>
        </div>
        <div id="ccQuickDraftBox" hidden style="margin-top:14px;padding-top:14px;border-top:1px dashed #b9d1d6"></div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3>승인된 케어챗 지식베이스</h3>
            <p>활성화된 항목은 <code>/api/chat</code> 응답 생성 시 참고 지식으로 주입되며, 기존 금지·확약 차단 필터(<code>safeReply</code>)는 항상 최우선으로 적용됩니다.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn btn-secondary btn-sm" id="ccSeedKbBtn">기본 정책 불러오기</button>
            <button type="button" class="btn btn-secondary btn-sm" id="ccActivateAllKbBtn" ${kbItems.some((x) => !x.isActive) ? "" : "disabled"}>전체 활성 (${kbItems.filter((x) => !x.isActive).length})</button>
            <button type="button" class="btn btn-secondary btn-sm" id="ccBulkKbBtn">일반 FAQ 일괄 등록</button>
            <button type="button" class="btn btn-primary btn-sm" id="ccAddKbBtn">+ 지식 항목 등록</button>
          </div>
        </div>

        <div class="lp-filter-bar">
          <div class="lp-cat-tabs">
            <button type="button" class="lp-cat-tab ${careChatKbCat === "all" ? "is-active" : ""}" data-cc-cat="all">전체</button>
            ${CARECHAT_CATS.map(
              (c) => `<button type="button" class="lp-cat-tab ${careChatKbCat === c ? "is-active" : ""}" data-cc-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`
            ).join("")}
          </div>
          <input type="search" id="ccKbSearch" class="search-input" placeholder="제목, 키워드, 답변 내용 검색" value="${escapeHtml(careChatKbSearch)}">
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th style="width:90px">상태</th>
                <th>카테고리 · 제목 · 출처</th>
                <th>대표 질문 키워드</th>
                <th>승인 답변 가이드</th>
                <th style="width:140px">관리</th>
              </tr>
            </thead>
            <tbody>
              ${
                filtered.length
                  ? filtered
                      .map(
                        (k) => `
                  <tr>
                    <td>
                      <button type="button" class="badge ${k.isActive ? "status-completed" : "status-cancelled"}" style="cursor:pointer" data-cc-toggle="${escapeHtml(k._id)}" data-cc-next="${!k.isActive}">${k.isActive ? "활성" : "중지"}</button>
                    </td>
                    <td>
                      <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center">
                        <span class="lp-cat-pill">${escapeHtml(k.category)}</span>
                        ${k.sourceType === "slack_curated" ? `<span class="lp-clone-pill">슬랙검수</span>` : ""}
                      </div>
                      <b style="display:block;margin-top:4px">${escapeHtml(k.title)}</b>
                      <small style="color:var(--muted)">우선순위 ${k.priority}${k.sourceLabel ? ` · ${escapeHtml(k.sourceLabel)}` : ""}</small>
                    </td>
                    <td style="max-width:200px;font-size:12px;color:var(--muted)">${escapeHtml(k.questionPatterns || "-")}</td>
                    <td style="max-width:360px;font-size:12.5px;line-height:1.5">${escapeHtml(k.approvedAnswer)}</td>
                    <td>
                      <div class="lp-action-stack">
                        <button type="button" class="btn btn-secondary btn-sm" data-cc-edit="${escapeHtml(k._id)}">수정</button>
                        <button type="button" class="btn btn-danger btn-sm" data-cc-del="${escapeHtml(k._id)}">삭제</button>
                      </div>
                    </td>
                  </tr>`
                      )
                      .join("")
                  : `<tr><td colspan="5"><div class="empty-box">조건에 맞는 지식 항목이 없습니다.</div></td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>
    `;

    body.querySelector("#ccSeedKbBtn")?.addEventListener("click", async () => {
      try {
        const out = await cm("careChat:seedDefaultKnowledge", { token: adminToken });
        showToast(out.inserted ? `기본 정책 ${out.inserted}건을 추가했습니다.` : "모든 기본 정책이 이미 등록되어 있습니다.", "success");
        await renderCareChatKnowledgeManager(rootContainer);
      } catch (err) {
        showToast(err.message, "error");
      }
    });
    body.querySelector("#ccActivateAllKbBtn")?.addEventListener("click", async () => {
      const inactiveCount = kbItems.filter((x) => !x.isActive).length;
      if (!inactiveCount) return;
      if (!confirm(`현재 중지 상태인 지식 ${inactiveCount}건을 모두 활성으로 전환하시겠습니까?`)) return;
      try {
        const out = await cm("careChat:setAllKnowledgeActive", { token: adminToken, isActive: true });
        showToast(`지식 ${out.updated}건을 활성으로 전환했습니다.`, "success");
        await renderCareChatKnowledgeManager(rootContainer);
      } catch (err) {
        showToast(err.message, "error");
      }
    });
    body.querySelector("#ccAddKbBtn")?.addEventListener("click", () => openCareChatKbModal(null, rootContainer));
    body.querySelector("#ccBulkKbBtn")?.addEventListener("click", () => openCareChatBulkKbModal(rootContainer));

    const buildLocalFaqDraft = (raw) => {
      const text = String(raw || "").normalize("NFKC").trim();
      const s = text.replace(/\s+/g, "");
      let category = "배정/일정";
      if (/보험|특약|삼성화재|현대해상|청구|입원일당/.test(s)) category = "보험/특약";
      else if (/간병비|비용|얼마|요금|가격|할인|프로모션|특가|정찰|정상가|감면|추가|할증|결제|견적|%/.test(s)) category = "비용/견적";
      else if (/주말|공휴일|연휴|설|추석|야간|주간|시간|배정|연장|취소|일정|접수/.test(s)) category = "배정/일정";
      else if (/간병일지|리포트|모바일|기록/.test(s)) category = "AI간병일지";
      else if (/요양보호사|교육|한국어|소통|등록|구직|협회/.test(s)) category = "간병인/교육";
      else if (/재택|가정|퇴원|병원|중증|휠체어|격리|감염/.test(s)) category = "병원/재택";
      else if (/금지|개인정보|주민번호|연락처입력|독점|확약|보장금지/.test(s)) category = "정책/금지";

      const dict = [
        "보험", "특약", "청구", "서류", "현대해상", "삼성화재", "간병비", "비용", "요금", "가격",
        "할인", "프로모션", "특가", "정찰제", "정상가", "기간", "추가비용", "할증",
        "주말", "공휴일", "연휴", "설", "추석", "야간", "주간", "24시간", "온라인", "접수", "배정",
        "일정", "취소", "연장", "병원", "재택", "퇴원", "중증", "격리", "간병인", "요양보호사",
        "한국어", "교육", "등록", "간병일지", "모바일", "가족", "전화", "고객센터",
      ];
      const kws = dict.filter((k) => text.includes(k)).slice(0, 7);
      const firstSent = text.split(/[.!?\n]/).map((x) => x.trim()).filter(Boolean)[0] || text;
      const title = firstSent.length > 34 ? firstSent.slice(0, 33) + "…" : firstSent;
      const polite = text
        .replace(/해주고\s*있어(?=[.\s]|$)/g, "해 드리고 있습니다")
        .replace(/적용해주고\s*있어(?=[.\s]|$)/g, "적용해 드리고 있습니다")
        .replace(/하고\s*있어(?=[.\s]|$)/g, "적용하고 있습니다")
        .replace(/있어(?=[.\s]|$)/g, "있습니다")
        .replace(/없어(?=[.\s]|$)/g, "없습니다")
        .replace(/돼요?(?=[.\s]|$)/g, "됩니다")
        .replace(/받아요(?=[.\s]|$)/g, "받습니다")
        .replace(/있어요(?=[.\s]|$)/g, "있습니다")
        .replace(/없어요(?=[.\s]|$)/g, "없습니다")
        .replace(/해요(?=[.\s]|$)/g, "합니다")
        .replace(/드려요(?=[.\s]|$)/g, "드립니다")
        .replace(/주세요(?=[.\s]|$)/g, "주시기 바랍니다")
        .replace(/([가-힣])요(?=[.\s]|$)/g, "$1니다");
      const approvedAnswer = /[.!?]$/.test(polite) ? polite : polite + ".";
      return {
        category,
        title,
        questionPatterns: kws.join(", ") || title.slice(0, 20),
        approvedAnswer,
        priority: 80,
      };
    };

    const quickConvertBtn = body.querySelector("#ccQuickConvertBtn");
    const quickDraftBox = body.querySelector("#ccQuickDraftBox");
    quickConvertBtn?.addEventListener("click", async () => {
      const note = (body.querySelector("#ccQuickNoteInput")?.value || "").trim();
      if (note.length < 6) {
        showToast("조금 더 구체적으로 6자 이상 적어 주세요.", "error");
        return;
      }
      const preFlags = detectClientPiiAndRisk(note);
      const hasPrePii = preFlags.some((f) => ["연락처", "주민번호", "이메일", "주소·병실", "이름"].includes(f));
      if (hasPrePii) {
        showToast(`개인정보 의심 항목(${preFlags.join(", ")})이 포함되어 있습니다. 지운 뒤 다시 시도해 주세요.`, "error");
        return;
      }

      quickConvertBtn.disabled = true;
      quickConvertBtn.textContent = "정리 중…";
      let draft = null;
      let mode = "local";
      try {
        const resp = await fetch("/api/kb-draft", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ note }),
        });
        const data = await resp.json().catch(() => null);
        if (resp.ok && data?.ok && data.draft) {
          draft = data.draft;
          mode = "ai";
        } else if (resp.status === 422 && data?.error === "personal_info_detected") {
          quickConvertBtn.disabled = false;
          quickConvertBtn.textContent = "FAQ로 자동 정리 ✨";
          showToast("개인정보(연락처·주민번호·이메일·주소·병실·이름)가 감지되었습니다. 지운 뒤 다시 시도해 주세요.", "error");
          return;
        }
      } catch {}
      if (!draft) {
        draft = buildLocalFaqDraft(note);
        mode = "local";
      }
      quickConvertBtn.disabled = false;
      quickConvertBtn.textContent = "FAQ로 자동 정리 ✨";

      const riskFlags = detectClientPiiAndRisk(`${draft.title} ${draft.questionPatterns} ${draft.approvedAnswer}`);
      quickDraftBox.hidden = false;
      quickDraftBox.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;flex-wrap:wrap">
          <div style="display:flex;align-items:center;gap:6px">
            <span class="badge status-completed">${mode === "ai" ? "AI 자동 정리 완료" : "로컬 자동 정리 완료"}</span>
            ${riskFlags.length ? `<span class="badge status-hold">검수 주의: ${escapeHtml(riskFlags.join(", "))}</span>` : `<span class="lp-cat-pill">PII 없음</span>`}
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="ccQuickCloseDraft">닫기</button>
        </div>
        <div class="field-row">
          <label class="field"><span>카테고리</span>
            <select id="ccQdCat">${CARECHAT_CATS.map((c) => `<option value="${escapeHtml(c)}" ${draft.category === c ? "selected" : ""}>${escapeHtml(c)}</option>`).join("")}</select>
          </label>
          <label class="field"><span>우선순위</span>
            <input type="number" id="ccQdPrio" min="1" max="100" value="${draft.priority}">
          </label>
        </div>
        <label class="field"><span>FAQ 제목</span><input type="text" id="ccQdTitle" value="${escapeHtml(draft.title)}"></label>
        <label class="field"><span>질문 키워드 (쉼표 구분)</span><input type="text" id="ccQdPatterns" value="${escapeHtml(draft.questionPatterns)}"></label>
        <label class="field"><span>표준 답변 (자유롭게 다듬을 수 있어요)</span><textarea id="ccQdAnswer" rows="3">${escapeHtml(draft.approvedAnswer)}</textarea></label>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <label style="display:inline-flex;align-items:center;gap:6px;font-size:12.5px;cursor:pointer">
            <input type="checkbox" id="ccQdActive" checked>
            <span>저장 즉시 <b>활성</b> (챗봇에 바로 반영)</span>
          </label>
          <button type="button" class="btn btn-primary btn-sm" id="ccQdSaveBtn">지식베이스에 반영하기</button>
        </div>
      `;

      quickDraftBox.querySelector("#ccQuickCloseDraft")?.addEventListener("click", () => {
        quickDraftBox.hidden = true;
      });
      quickDraftBox.querySelector("#ccQdSaveBtn")?.addEventListener("click", async () => {
        const title = quickDraftBox.querySelector("#ccQdTitle").value.trim();
        const patterns = quickDraftBox.querySelector("#ccQdPatterns").value.trim();
        const answer = quickDraftBox.querySelector("#ccQdAnswer").value.trim();
        const flags = detectClientPiiAndRisk(`${title} ${patterns} ${answer}`);
        const hasPii = flags.some((f) => ["연락처", "주민번호", "이메일", "주소·병실", "이름"].includes(f));
        if (hasPii) {
          showToast(`개인정보 의심 항목(${flags.join(", ")})을 먼저 수정해 주세요.`, "error");
          return;
        }
        try {
          await cm("careChat:saveKnowledge", {
            token: adminToken,
            category: quickDraftBox.querySelector("#ccQdCat").value,
            priority: Number(quickDraftBox.querySelector("#ccQdPrio").value || 80),
            title,
            questionPatterns: patterns,
            approvedAnswer: answer,
            sourceType: "manual",
            sourceLabel: mode === "ai" ? "빠른 메모(AI 정리)" : "빠른 메모(자동 정리)",
            isActive: quickDraftBox.querySelector("#ccQdActive").checked,
          });
          showToast("새 지식이 FAQ에 반영되었습니다!", "success");
          await renderCareChatKnowledgeManager(rootContainer);
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    });
    body.querySelectorAll("[data-cc-cat]").forEach((b) => b.addEventListener("click", () => {
      careChatKbCat = b.dataset.ccCat;
      paintCareChatKbTab(body, kbItems, rootContainer);
    }));
    const sEl = body.querySelector("#ccKbSearch");
    sEl?.addEventListener("input", (e) => {
      careChatKbSearch = e.target.value;
      paintCareChatKbTab(body, kbItems, rootContainer);
      const next = body.querySelector("#ccKbSearch");
      if (next) { next.focus(); next.setSelectionRange(next.value.length, next.value.length); }
    });
    body.querySelectorAll("[data-cc-toggle]").forEach((b) => b.addEventListener("click", async () => {
      try {
        await cm("careChat:toggleKnowledge", { token: adminToken, id: b.dataset.ccToggle, isActive: b.dataset.ccNext === "true" });
        await renderCareChatKnowledgeManager(rootContainer);
      } catch (err) { showToast(err.message, "error"); }
    }));
    body.querySelectorAll("[data-cc-edit]").forEach((b) => b.addEventListener("click", () => {
      const item = kbItems.find((x) => x._id === b.dataset.ccEdit);
      if (item) openCareChatKbModal(item, rootContainer);
    }));
    body.querySelectorAll("[data-cc-del]").forEach((b) => b.addEventListener("click", async () => {
      if (!confirm("이 지식 항목을 삭제하시겠습니까?")) return;
      try {
        await cm("careChat:deleteKnowledge", { token: adminToken, id: b.dataset.ccDel });
        showToast("지식 항목이 삭제되었습니다.");
        await renderCareChatKnowledgeManager(rootContainer);
      } catch (err) { showToast(err.message, "error"); }
    }));
  }

  function openCareChatKbModal(existing, rootContainer) {
    const isEdit = Boolean(existing);
    openModal(
      isEdit ? "케어챗 지식 수정" : "새 케어챗 지식 등록",
      `
      <p style="margin-top:0;color:var(--muted);font-size:12.5px">개인정보(이름·연락처·병명·병실·주소)는 저장 시 자동 제거됩니다. 확정 배정·보험금 보장·일률 가격 문구는 쓰지 마세요.</p>
      <form id="ccKbForm">
        <div class="field-row">
          <label class="field">
            <span>카테고리</span>
            <select id="ccKbCat">
              ${CARECHAT_CATS.map((c) => `<option value="${escapeHtml(c)}" ${(existing?.category || "비용/견적") === c ? "selected" : ""}>${escapeHtml(c)}</option>`).join("")}
            </select>
          </label>
          <label class="field">
            <span>우선순위 (1~100)</span>
            <input type="number" id="ccKbPrio" min="1" max="100" value="${existing?.priority ?? 70}">
          </label>
        </div>
        <label class="field">
          <span>제목 *</span>
          <input type="text" id="ccKbTitle" required value="${escapeHtml(existing?.title || "")}" placeholder="예: 야간·휴일 교대 간병 기준">
        </label>
        <label class="field">
          <span>대표 질문 키워드 (쉼표 구분)</span>
          <input type="text" id="ccKbPatterns" value="${escapeHtml(existing?.questionPatterns || "")}" placeholder="예: 야간 간병, 교대, 12시간, 휴일 할증">
        </label>
        <label class="field">
          <span>승인 답변 가이드 *</span>
          <textarea id="ccKbAnswer" rows="5" required placeholder="상담원이 실제 사용하는 정확하고 안전한 표준 안내 문구를 작성하세요.">${escapeHtml(existing?.approvedAnswer || "")}</textarea>
        </label>
        <div class="switch-row" style="margin-bottom:14px">
          <div><b>지식 활성화</b><small>활성 시 챗봇 참고 지식으로 즉시 포함됩니다.</small></div>
          <input type="checkbox" class="toggle-input" id="ccKbActive" ${existing?.isActive !== false ? "checked" : ""}>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px">
          <button type="button" class="btn btn-secondary" id="ccKbCancel">취소</button>
          <button type="submit" class="btn btn-primary">저장하기</button>
        </div>
      </form>
      `
    );
    modalBodyEl.querySelector("#ccKbCancel")?.addEventListener("click", closeModal);
    modalBodyEl.querySelector("#ccKbForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await cm("careChat:saveKnowledge", {
          token: adminToken,
          id: existing?._id || undefined,
          category: modalBodyEl.querySelector("#ccKbCat").value,
          priority: Number(modalBodyEl.querySelector("#ccKbPrio").value || 70),
          title: modalBodyEl.querySelector("#ccKbTitle").value.trim(),
          questionPatterns: modalBodyEl.querySelector("#ccKbPatterns").value.trim(),
          approvedAnswer: modalBodyEl.querySelector("#ccKbAnswer").value.trim(),
          sourceType: existing?.sourceType || "manual",
          sourceLabel: existing?.sourceLabel || "관리자 직접 등록",
          isActive: modalBodyEl.querySelector("#ccKbActive").checked,
        });
        closeModal();
        showToast(isEdit ? "지식 항목이 수정되었습니다." : "새 지식 항목이 등록되었습니다.", "success");
        await renderCareChatKnowledgeManager(rootContainer);
      } catch (err) { showToast(err.message, "error"); }
    });
  }

  function detectClientPiiAndRisk(text) {
    const s = String(text || "").normalize("NFKC");
    const flags = [];
    if (/(?:\+?82[-.\s]?|0)(?:1[016789]|2|[3-6][1-5])[-.\s)]?\d{3,4}[-.\s]?\d{4}|01[016789]\d{7,8}/.test(s)) flags.push("연락처");
    if (/\d{6}[-.\s]?\d{7}/.test(s)) flags.push("주민번호");
    if (/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(s)) flags.push("이메일");
    if (/\d+\s*(?:병동|호실|동\s*\d+\s*호)|[가-힣]{2,10}(?:대로|로|길)\s*\d+/.test(s)) flags.push("주소·병실");
    if (/(?:환자명|보호자명|성함|이름)\s*[:：]?\s*[가-힣]{2,4}/.test(s)) flags.push("이름");
    if (/(?:무조건|100%|확정\s*배정|지급\s*보장|독점)/.test(s)) flags.push("확약·독점");
    if (/(?:하루|1일|일당)\s*[0-9.,]+\s*(?:만|천)?\s*원|[0-9]+\s*만원/.test(s)) flags.push("숫자가격");
    return flags;
  }

  function parseBulkFaqText(raw) {
    const txt = String(raw || "").replace(/^\uFEFF/, "").trim();
    if (!txt) return [];
    if (txt.startsWith("[") || txt.startsWith("{")) {
      const json = JSON.parse(txt);
      const list = Array.isArray(json) ? json : Array.isArray(json.items) ? json.items : [json];
      return list.map((it) => ({
        category: String(it.category || "정책/금지").trim(),
        title: String(it.title || it.suggestedTitle || "").trim(),
        questionPatterns: String(it.questionPatterns || it.keywords || it.suggestedQuestion || "").trim(),
        approvedAnswer: String(it.approvedAnswer || it.answer || it.suggestedAnswer || "").trim(),
        priority: Number(it.priority || 70),
      }));
    }
    // Simple RFC-4180 CSV / TSV line parser
    const sep = txt.includes("\t") && !txt.includes(",") ? "\t" : ",";
    const parseLine = (line) => {
      const out = [];
      let cur = "", q = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i], nx = line[i + 1];
        if (q) {
          if (ch === '"' && nx === '"') { cur += '"'; i++; }
          else if (ch === '"') q = false;
          else cur += ch;
        } else if (ch === '"') q = true;
        else if (ch === sep) { out.push(cur.trim()); cur = ""; }
        else cur += ch;
      }
      out.push(cur.trim());
      return out;
    };
    const lines = txt.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return [];
    const first = parseLine(lines[0]);
    const isHeader = /카테고리|제목|답변|category|title/i.test(first.join(" "));
    const startIdx = isHeader ? 1 : 0;
    return lines.slice(startIdx).map((l) => {
      const cols = parseLine(l);
      return {
        category: cols[0] || "정책/금지",
        title: cols[1] || "",
        questionPatterns: cols[2] || "",
        approvedAnswer: cols[3] || "",
        priority: Number(cols[4] || 70),
      };
    });
  }

  function openCareChatBulkKbModal(rootContainer) {
    let parsedRows = [];
    openModal(
      "일반 FAQ 일괄 등록 (개인정보 자동 검사)",
      `
      <div class="lp-info-banner" style="margin-bottom:12px">
        <span class="lp-info-icon" style="background:var(--blue)">i</span>
        <div><b>통화로그 원문이 아닌, 일반화된 표준 FAQ만 등록하세요.</b><br>연락처·주민번호·이메일·주소·병실·이름 패턴이 감지된 행은 서버에서 자동 차단되며, 기본값은 <b>비활성(검토 대기)</b>으로 저장됩니다.</div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
        <span style="font-size:12px;color:var(--muted)">JSON 배열 또는 CSV(<code>카테고리,제목,질문키워드,승인답변,우선순위</code>)</span>
        <label class="btn btn-secondary btn-sm" style="cursor:pointer">
          .json / .csv 파일 불러오기
          <input type="file" id="ccBulkFile" accept=".json,.csv,.tsv,.txt" hidden>
        </label>
      </div>
      <textarea id="ccBulkRaw" rows="6" style="width:100%;font-family:monospace;font-size:12px" placeholder='[&#10;  {&#10;    "category": "보험/특약",&#10;    "title": "간병인지원 vs 간병인사용 보험 차이",&#10;    "questionPatterns": "지원보험, 사용보험, 청구 차이",&#10;    "approvedAnswer": "가입하신 보험이 간병인 지원형인지 사용형인지에 따라 신청·청구 절차가 달라지므로 해당 보험사 고객센터에서 먼저 확인해 주세요.",&#10;    "priority": 85&#10;  }&#10;]'></textarea>
      <div style="display:flex;gap:8px;align-items:center;justify-content:space-between;margin:10px 0;flex-wrap:wrap">
        <label style="display:inline-flex;align-items:center;gap:6px;font-size:12.5px;cursor:pointer">
          <input type="checkbox" id="ccBulkInactive" checked>
          <span>등록 시 <b>비활성(검토 대기)</b> 상태로 저장</span>
        </label>
        <button type="button" class="btn btn-secondary btn-sm" id="ccBulkPreviewBtn">미리보기 · 개인정보 검사</button>
      </div>
      <div id="ccBulkPreviewBox" style="margin-bottom:14px"></div>
      <div style="display:flex;justify-content:flex-end;gap:8px">
        <button type="button" class="btn btn-secondary" id="ccBulkCancel">취소</button>
        <button type="button" class="btn btn-primary" id="ccBulkSubmit" disabled>검사 통과 항목 일괄 등록</button>
      </div>
      `
    );

    const previewBox = modalBodyEl.querySelector("#ccBulkPreviewBox");
    const submitBtn = modalBodyEl.querySelector("#ccBulkSubmit");

    const runPreview = () => {
      try {
        parsedRows = parseBulkFaqText(modalBodyEl.querySelector("#ccBulkRaw").value);
      } catch (err) {
        parsedRows = [];
        submitBtn.disabled = true;
        previewBox.innerHTML = `<div class="empty-box" style="color:var(--danger)">형식 오류: JSON 또는 CSV 문법을 확인해 주세요.</div>`;
        return;
      }
      if (!parsedRows.length) {
        submitBtn.disabled = true;
        previewBox.innerHTML = `<div class="empty-box">인식된 FAQ 항목이 없습니다.</div>`;
        return;
      }
      let safeCount = 0;
      let piiBlockedCount = 0;
      const rowsHtml = parsedRows.slice(0, 100).map((r, i) => {
        const flags = detectClientPiiAndRisk(`${r.title} ${r.questionPatterns} ${r.approvedAnswer}`);
        const hasPii = flags.some((f) => ["연락처", "주민번호", "이메일", "주소·병실", "이름"].includes(f));
        const missing = !r.title || !r.approvedAnswer;
        if (hasPii || missing) piiBlockedCount++;
        else safeCount++;
        const statusBadge = missing
          ? `<span class="badge status-cancelled">필수누락</span>`
          : hasPii
          ? `<span class="badge status-cancelled">PII차단:${escapeHtml(flags.join(","))}</span>`
          : flags.length
          ? `<span class="badge status-hold">주의:${escapeHtml(flags.join(","))}</span>`
          : `<span class="badge status-completed">통과</span>`;
        return `<tr><td>${i + 1}</td><td>${statusBadge}</td><td><span class="lp-cat-pill">${escapeHtml(r.category)}</span></td><td><b>${escapeHtml(r.title || "-")}</b></td><td style="font-size:11.5px;max-width:260px">${escapeHtml((r.approvedAnswer || "-").slice(0, 90))}</td></tr>`;
      }).join("");

      previewBox.innerHTML = `
        <p style="font-size:12.5px;margin:0 0 8px">총 <b>${parsedRows.length}건</b> 중 등록 가능 <b>${safeCount}건</b> · 차단(PII/누락) <b style="color:var(--danger)">${piiBlockedCount}건</b></p>
        <div class="table-wrap" style="max-height:240px;overflow:auto">
          <table class="data-table"><thead><tr><th>#</th><th>검사</th><th>카테고리</th><th>제목</th><th>답변 미리보기</th></tr></thead><tbody>${rowsHtml}</tbody></table>
        </div>`;
      submitBtn.disabled = safeCount === 0;
    };

    modalBodyEl.querySelector("#ccBulkFile")?.addEventListener("change", async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      modalBodyEl.querySelector("#ccBulkRaw").value = (await f.text()).slice(0, 120000);
      runPreview();
    });
    modalBodyEl.querySelector("#ccBulkPreviewBtn")?.addEventListener("click", runPreview);
    modalBodyEl.querySelector("#ccBulkCancel")?.addEventListener("click", closeModal);
    submitBtn?.addEventListener("click", async () => {
      submitBtn.disabled = true;
      try {
        const res = await cm("careChat:bulkSaveKnowledge", {
          token: adminToken,
          sourceLabel: "일반 FAQ 일괄 등록",
          defaultInactive: modalBodyEl.querySelector("#ccBulkInactive").checked,
          items: parsedRows.slice(0, 100),
        });
        closeModal();
        showToast(
          `등록 ${res.inserted}건 · 중복스킵 ${res.skippedDuplicates}건 · PII차단 ${res.blockedPiiCount}건 (${res.savedInactive ? "비활성 대기" : "즉시 활성"})`,
          "success"
        );
        await renderCareChatKnowledgeManager(rootContainer);
      } catch (err) {
        submitBtn.disabled = false;
        showToast(err.message, "error");
      }
    });
  }

  function paintCareChatFeedbackTab(body, fbStats) {
    const maxReason = Math.max(1, ...(fbStats.byReason || []).map((r) => r.count));
    body.innerHTML = `
      <div class="lp-info-banner">
        <span class="lp-info-icon" style="background:var(--green)">✓</span>
        <div><b>개인정보 없는 익명 품질 평가만 수집합니다.</b><br>질문 원문·전화번호·환자명은 일절 저장하지 않으며, 답변의 <code>도움이 됐어요 / 아쉬워요</code> 및 선택 사유 태그·의도(intent)·광고 소재 구분만 집계합니다.</div>
      </div>
      <div class="field-row">
        <div class="card">
          <div class="card-head"><div><h3>아쉬워요(👎) 사유 태그 분포</h3><p>총 ${fbStats.down}건의 개선 의견</p></div></div>
          ${
            fbStats.byReason.length
              ? fbStats.byReason
                  .map(
                    (r) => `
                <div style="margin-bottom:10px">
                  <div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:4px"><span>${escapeHtml(r.tag)}</span><b>${r.count}건</b></div>
                  <div style="height:8px;border-radius:999px;background:#eef3f4;overflow:hidden"><div style="height:100%;width:${Math.round((r.count / maxReason) * 100)}%;background:var(--rose)"></div></div>
                </div>`
                  )
                  .join("")
              : `<div class="empty-box">아직 수집된 개선 사유가 없습니다.</div>`
          }
        </div>
        <div class="card">
          <div class="card-head"><div><h3>의도(Intent)별 · 응답모드별 만족도</h3><p>총 ${fbStats.total}건 (👍 ${fbStats.up} / 👎 ${fbStats.down})</p></div></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>의도</th><th>👍</th><th>👎</th><th>만족률</th></tr></thead>
              <tbody>
                ${
                  fbStats.byIntent.length
                    ? fbStats.byIntent
                        .map((i) => {
                          const tot = i.up + i.down;
                          return `<tr><td><b>${escapeHtml(i.intent)}</b></td><td>${i.up}</td><td style="color:var(--rose)">${i.down}</td><td><b>${tot ? Math.round((i.up / tot) * 100) : 0}%</b></td></tr>`;
                        })
                        .join("")
                    : `<tr><td colspan="4"><div class="empty-box">아직 수집된 피드백이 없습니다.</div></td></tr>`
                }
              </tbody>
            </table>
          </div>
          ${
            fbStats.byCreative.length
              ? `<h4 style="margin:16px 0 8px;font-size:12.5px;color:var(--muted)">광고 소재별 피드백</h4>
                 <div style="display:flex;flex-wrap:wrap;gap:6px">
                   ${fbStats.byCreative.map((c) => `<span class="lp-cat-pill">${escapeHtml(c.creative)}: 👍${c.up} / 👎${c.down}</span>`).join("")}
                 </div>`
              : ""
          }
        </div>
      </div>
    `;
  }

  function paintCareChatSlackTab(body, slackRes, rootContainer) {
    const items = slackRes.items || [];
    body.innerHTML = `
      <div class="lp-info-banner">
        <span class="lp-info-icon">↗</span>
        <div>
          <b>슬랙(Slack) 상담 전사 연동 3단계 안전 파이프라인</b><br>
          ① 슬랙 채널 JSON/텍스트 업로드 또는 실시간 봇 웹훅(<code>POST /api/internal/slack-ingest</code>) → ② <b>전화번호·주민번호·이메일·병실·주소·이름 자동 마스킹</b> → ③ 아래 <b>검수 대기함</b>에서 관리자 승인 시에만 지식베이스에 반영됩니다. (원본 전사본은 챗봇에 직접 노출되지 않습니다.)
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3>슬랙 상담 전사 가져오기 (즉시 사용 가능 · 자동 PII 마스킹)</h3>
            <p>슬랙에서 Export한 JSON 배열 또는 <code>질문: ... / 답변: ...</code> 형식 텍스트를 붙여넣거나 파일로 올리세요.</p>
          </div>
          <label class="btn btn-secondary btn-sm" style="cursor:pointer">
            JSON/TXT 파일 불러오기
            <input type="file" id="ccSlackFileInput" accept=".json,.txt" hidden>
          </label>
        </div>
        <form id="ccSlackImportForm">
          <label class="field">
            <span>출처 메모 (예: #cs-상담전사 · 2026년 12월)</span>
            <input type="text" id="ccSlackSource" value="#cs-상담전사" placeholder="#채널명 또는 내보내기 일자">
          </label>
          <label class="field">
            <span>슬랙 전사 텍스트 또는 JSON 붙여넣기</span>
            <textarea id="ccSlackRaw" rows="6" placeholder="예시)&#10;질문: 야간에만 간병인을 쓸 수 있나요?&#10;답변: 지역과 일정에 따라 주간·야간·24시간 선택 여부를 상담에서 확인해 드립니다.&#10;&#10;(빈 줄로 여러 건 구분 가능 · 전화번호·이름·병실·주소는 서버에서 자동 삭제됩니다)"></textarea>
          </label>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
            <small style="color:var(--muted)">실시간 자동 연동용 엔드포인트: <code class="mono">POST /api/internal/slack-ingest</code> (환경변수 <code class="mono">LIVON_SLACK_INGEST_TOKEN</code> · 슬랙 스코프 <code class="mono">channels:history</code>, <code class="mono">groups:history</code>)</small>
            <button type="submit" class="btn btn-primary">마스킹 후 검수 대기함으로 보내기</button>
          </div>
        </form>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3>슬랙 추출 지식 검수 대기함 (대기 ${slackRes.counts?.pending || 0}건 · 승인 ${slackRes.counts?.approved || 0}건 · 제외 ${slackRes.counts?.rejected || 0}건)</h3>
            <p>내용을 확인·다듬은 뒤 <b>승인 → 지식베이스 반영</b>을 누르면 즉시 챗봇 참고 지식으로 승격됩니다.</p>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th style="width:90px">상태</th>
                <th>카테고리 · 제목 · 마스킹</th>
                <th>추출 질문</th>
                <th>추출 답변 (마스킹 완료)</th>
                <th style="width:200px">검수 액션</th>
              </tr>
            </thead>
            <tbody>
              ${
                items.length
                  ? items
                      .map(
                        (c) => `
                  <tr>
                    <td>
                      <span class="badge ${c.status === "approved" ? "status-completed" : c.status === "rejected" ? "status-cancelled" : "status-pending"}">${c.status === "approved" ? "승인됨" : c.status === "rejected" ? "제외됨" : "검수대기"}</span>
                    </td>
                    <td>
                      <span class="lp-cat-pill">${escapeHtml(c.category)}</span>
                      <b style="display:block;margin-top:4px">${escapeHtml(c.suggestedTitle)}</b>
                      <small style="color:var(--muted)">${escapeHtml(c.sourceLabel)} · PII 삭제 ${c.redactedCount}건</small>
                    </td>
                    <td style="max-width:220px;font-size:12px">${escapeHtml(c.suggestedQuestion)}</td>
                    <td style="max-width:320px;font-size:12px;line-height:1.45">${escapeHtml(c.suggestedAnswer)}</td>
                    <td>
                      <div class="lp-action-stack">
                        ${
                          c.status === "pending"
                            ? `<button type="button" class="btn btn-primary btn-sm" data-slack-review="${escapeHtml(c._id)}">검토·승인</button>
                               <button type="button" class="btn btn-secondary btn-sm" data-slack-reject="${escapeHtml(c._id)}">제외</button>`
                            : ""
                        }
                        <button type="button" class="btn btn-danger btn-sm" data-slack-del="${escapeHtml(c._id)}">삭제</button>
                      </div>
                    </td>
                  </tr>`
                      )
                      .join("")
                  : `<tr><td colspan="5"><div class="empty-box">아직 가져온 슬랙 상담 후보가 없습니다. 위 입력창이나 파일 업로드로 전사 내용을 등록해 보세요.</div></td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>
    `;

    body.querySelector("#ccSlackFileInput")?.addEventListener("change", async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const txt = await f.text();
      body.querySelector("#ccSlackRaw").value = txt.slice(0, 120000);
      body.querySelector("#ccSlackSource").value = f.name;
      showToast(`${f.name} 내용을 불러왔습니다. 등록 버튼을 눌러 마스킹 후 저장하세요.`);
    });

    body.querySelector("#ccSlackImportForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const out = await cm("careChat:importSlackTranscriptBatch", {
          token: adminToken,
          sourceLabel: body.querySelector("#ccSlackSource").value.trim(),
          rawText: body.querySelector("#ccSlackRaw").value,
        });
        showToast(`검수 대기함 ${out.inserted}건 등록 완료! (개인정보 ${out.totalRedacted}건 자동 마스킹)`, "success");
        await renderCareChatKnowledgeManager(rootContainer);
      } catch (err) { showToast(err.message, "error"); }
    });

    body.querySelectorAll("[data-slack-review]").forEach((b) => b.addEventListener("click", () => {
      const c = items.find((x) => x._id === b.dataset.slackReview);
      if (!c) return;
      openModal(
        "슬랙 후보 검토 및 지식베이스 승인",
        `
        <form id="ccSlackApproveForm">
          <label class="field"><span>카테고리</span>
            <select id="slCat">${CARECHAT_CATS.map((cat) => `<option value="${escapeHtml(cat)}" ${c.category === cat ? "selected" : ""}>${escapeHtml(cat)}</option>`).join("")}</select>
          </label>
          <label class="field"><span>지식 제목 *</span><input type="text" id="slTitle" required value="${escapeHtml(c.suggestedTitle)}"></label>
          <label class="field"><span>대표 질문 키워드</span><input type="text" id="slPatterns" value="${escapeHtml(c.suggestedQuestion)}"></label>
          <label class="field"><span>승인 답변 가이드 * (최종 개인정보/확약 점검)</span><textarea id="slAnswer" rows="5" required>${escapeHtml(c.suggestedAnswer)}</textarea></label>
          <div style="display:flex;justify-content:flex-end;gap:8px">
            <button type="button" class="btn btn-secondary" id="slCancel">취소</button>
            <button type="submit" class="btn btn-primary">승인 → 지식베이스 반영</button>
          </div>
        </form>
        `
      );
      modalBodyEl.querySelector("#slCancel")?.addEventListener("click", closeModal);
      modalBodyEl.querySelector("#ccSlackApproveForm")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        try {
          await cm("careChat:reviewSlackCandidate", {
            token: adminToken,
            id: c._id,
            decision: "approve",
            category: modalBodyEl.querySelector("#slCat").value,
            title: modalBodyEl.querySelector("#slTitle").value.trim(),
            questionPatterns: modalBodyEl.querySelector("#slPatterns").value.trim(),
            approvedAnswer: modalBodyEl.querySelector("#slAnswer").value.trim(),
          });
          closeModal();
          showToast("지식베이스에 정식 반영되었습니다!", "success");
          await renderCareChatKnowledgeManager(rootContainer);
        } catch (err) { showToast(err.message, "error"); }
      });
    }));

    body.querySelectorAll("[data-slack-reject]").forEach((b) => b.addEventListener("click", async () => {
      try {
        await cm("careChat:reviewSlackCandidate", { token: adminToken, id: b.dataset.slackReject, decision: "reject" });
        showToast("후보를 제외했습니다.");
        await renderCareChatKnowledgeManager(rootContainer);
      } catch (err) { showToast(err.message, "error"); }
    }));

    body.querySelectorAll("[data-slack-del]").forEach((b) => b.addEventListener("click", async () => {
      if (!confirm("이 검수 항목을 삭제하시겠습니까?")) return;
      try {
        await cm("careChat:deleteSlackCandidate", { token: adminToken, id: b.dataset.slackDel });
        await renderCareChatKnowledgeManager(rootContainer);
      } catch (err) { showToast(err.message, "error"); }
    }));
  }

  function paintCareChatAiTab(body, aiRes, rootContainer) {
    if (!aiRes || !aiRes.config || !aiRes.usage) {
      body.innerHTML = `
        <div class="lp-info-banner">
          <span class="lp-info-icon" style="background:var(--amber)">!</span>
          <div>
            <b>AI 설정·사용량 API를 불러오지 못했습니다.</b><br>
            개발 서버(Convex DEV)에 최신 스키마·함수가 반영되었는지 확인한 뒤 다시 새로고침해 주세요.
          </div>
        </div>
        <div class="card" style="text-align:center;padding:32px">
          <button type="button" class="btn btn-primary" id="ccAiRetryBtn">다시 불러오기</button>
        </div>
      `;
      body.querySelector("#ccAiRetryBtn")?.addEventListener("click", () => {
        renderCareChatKnowledgeManager(rootContainer);
      });
      return;
    }

    const cfg = aiRes.config;
    const u = aiRes.usage;
    const models = Array.isArray(cfg.allowedModels) && cfg.allowedModels.length
      ? cfg.allowedModels
      : ["gpt-4.1-mini", "gpt-4.1-nano", "gpt-4.1", "gpt-4o-mini"];
    const fmtNum = (n) => Number(n || 0).toLocaleString("ko-KR");
    const fmtUsd = (n) => `$${Number(n || 0).toFixed(4)}`;
    const budgetBarWidth = Math.min(100, Math.max(0, Number(u.budgetPct || 0)));
    const budgetBarColor = u.budgetPct >= 90 ? "var(--rose)" : u.budgetPct >= 70 ? "var(--amber)" : "var(--teal, #0f766e)";
    const dailySeries = Array.isArray(u.dailySeries) ? u.dailySeries : [];
    const maxDailyTokens = Math.max(1, ...dailySeries.map((d) => Number(d.tokens || 0)));
    const srcLabels = { chat: "케어챗 응답", kb_draft: "FAQ 자동 정리", test: "연결 테스트" };
    const statusLabels = { ok: "정상", rate_limited: "한도초과(429)", timeout: "시간초과", error: "오류" };
    const updatedLabel = cfg.updatedAt
      ? new Date(cfg.updatedAt).toLocaleString("ko-KR")
      : "저장 이력 없음";

    body.innerHTML = `
      <div class="lp-info-banner">
        <span class="lp-info-icon" style="background:${cfg.hasStoredKey ? "var(--green)" : "var(--amber)"}">${cfg.hasStoredKey ? "✓" : "!"}</span>
        <div>
          <b>OpenAI API 키 보안 및 연결 안내</b><br>
          저장된 키는 Convex 서버에만 보관되며 <b>브라우저로 원문이 절대 다시 전송되지 않습니다</b>(마스킹 미리보기만 표시).
          아래 <b>연결 테스트</b>는 저장된 키를 서버 측(Convex Action)에서 1회 호출해 확인하고 토큰 사용량을 기록합니다.
          운영/Vercel 실시간 <code>/api/chat</code> · <code>/api/kb-draft</code> 응답에는 보안을 위해 서버 환경변수(<code>OPENAI_API_KEY</code>) 사용을 권장합니다.
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3>OpenAI API 설정</h3>
            <p>마지막 저장: ${escapeHtml(updatedLabel)}</p>
          </div>
          <span class="badge ${cfg.hasStoredKey ? "status-completed" : "status-pending"}">
            ${cfg.hasStoredKey ? `어드민 키 저장됨 (${escapeHtml(cfg.keyPreview)})` : "어드민 키 미설정"}
          </span>
        </div>

        <form id="ccAiConfigForm">
          <div class="field-row">
            <label class="field" style="flex:2">
              <span>OpenAI API 키 ${cfg.hasStoredKey ? "(변경할 때만 새로 입력 · 빈 칸이면 기존 키 유지)" : "(sk- 로 시작)"}</span>
              <input type="password" id="ccAiKeyInput" autocomplete="off" spellcheck="false" placeholder="${cfg.hasStoredKey ? `현재 저장됨: ${escapeHtml(cfg.keyPreview)} (변경 시에만 입력)` : "sk-proj-..."}">
            </label>
            <label class="field" style="flex:1">
              <span>사용 모델</span>
              <select id="ccAiModelSelect">
                ${models.map((m) => `<option value="${escapeHtml(m)}" ${cfg.model === m ? "selected" : ""}>${escapeHtml(m)}</option>`).join("")}
              </select>
            </label>
          </div>

          <div class="field-row">
            <label class="field" style="flex:1">
              <span>월간 토큰 예산 (알림 기준)</span>
              <input type="number" id="ccAiBudgetInput" min="10000" max="100000000" step="10000" value="${Number(cfg.monthlyTokenBudget || 2000000)}">
            </label>
            <div class="field" style="flex:2;justify-content:center">
              <span>기능별 AI 사용 스위치</span>
              <div style="display:flex;gap:18px;flex-wrap:wrap;padding-top:8px">
                <label style="display:flex;align-items:center;gap:6px;font-size:13px;cursor:pointer">
                  <input type="checkbox" id="ccAiChatEnabled" ${cfg.chatEnabled ? "checked" : ""}>
                  케어챗 AI 응답 활성화
                </label>
                <label style="display:flex;align-items:center;gap:6px;font-size:13px;cursor:pointer">
                  <input type="checkbox" id="ccAiKbDraftEnabled" ${cfg.kbDraftEnabled ? "checked" : ""}>
                  편한 글 → FAQ AI 정리 활성화
                </label>
              </div>
            </div>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:12px">
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              ${cfg.hasStoredKey ? `<button type="button" class="btn btn-danger btn-sm" id="ccAiClearKeyBtn">저장된 키 삭제</button>` : ""}
              <button type="button" class="btn btn-secondary" id="ccAiTestBtn">연결 테스트</button>
            </div>
            <button type="submit" class="btn btn-primary" id="ccAiSaveBtn">설정 저장</button>
          </div>
          <div id="ccAiTestResult" style="margin-top:10px;font-size:12.5px"></div>
        </form>
      </div>

      <div class="lp-kpi-grid" style="grid-template-columns:repeat(4,minmax(0,1fr));margin-top:16px">
        <div class="lp-kpi-card">
          <small>오늘 호출 (${escapeHtml(u.todayKey)})</small>
          <strong>${fmtNum(u.todayCalls)}회</strong>
        </div>
        <div class="lp-kpi-card">
          <small>오늘 토큰</small>
          <strong class="is-teal">${fmtNum(u.todayTokens)}</strong>
        </div>
        <div class="lp-kpi-card">
          <small>이번 달 누적 토큰 (${escapeHtml(u.monthKey)})</small>
          <strong>${fmtNum(u.monthTokens)}</strong>
        </div>
        <div class="lp-kpi-card">
          <small>이번 달 예상 비용 (참고)</small>
          <strong class="is-accent">${fmtUsd(u.monthCostUsd)}</strong>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3>월간 토큰 예산 현황</h3>
            <p>${fmtNum(u.monthTokens)} / ${fmtNum(cfg.monthlyTokenBudget)} 토큰 사용 (${u.budgetPct}%) · 입력 ${fmtNum(u.monthInputTokens)} / 출력 ${fmtNum(u.monthOutputTokens)}</p>
          </div>
          <a class="btn btn-secondary btn-sm" href="https://platform.openai.com/usage" target="_blank" rel="noopener noreferrer">OpenAI 공식 사용량 ↗</a>
        </div>
        <div style="height:12px;border-radius:999px;background:#eef3f4;overflow:hidden">
          <div style="height:100%;width:${budgetBarWidth}%;background:${budgetBarColor};transition:width .25s ease"></div>
        </div>
        <small style="display:block;color:var(--muted);margin-top:8px">
          ※ 예상 비용은 모델 단가 기준 참고치이며, 실제 청구는 OpenAI 공식 대시보드에서 확인하세요. 사용량 로그에는 질문·답변 원문이나 개인정보 없이 수치만 저장됩니다.
        </small>
      </div>

      <div class="field-row">
        <div class="card" style="flex:1">
          <div class="card-head"><div><h3>기능별 이번 달 사용량</h3><p>총 ${fmtNum(u.monthCalls)}회 호출</p></div></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>기능</th><th>호출</th><th>토큰</th><th>예상 비용</th></tr></thead>
              <tbody>
                ${["chat", "kb_draft", "test"]
                  .map((k) => {
                    const row = u.bySource?.[k] || { calls: 0, tokens: 0, costUsd: 0 };
                    return `<tr><td><b>${escapeHtml(srcLabels[k])}</b></td><td>${fmtNum(row.calls)}회</td><td>${fmtNum(row.tokens)}</td><td>${fmtUsd(row.costUsd)}</td></tr>`;
                  })
                  .join("")}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card" style="flex:1">
          <div class="card-head"><div><h3>응답 상태 분포</h3><p>이번 달 호출 결과</p></div></div>
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">
            ${["ok", "rate_limited", "timeout", "error"]
              .map((st) => {
                const cnt = Number(u.byStatus?.[st] || 0);
                const color = st === "ok" ? "var(--teal, #0f766e)" : cnt > 0 ? "var(--rose)" : "var(--muted)";
                return `<div style="padding:12px;border:1px solid var(--line,#e2e8f0);border-radius:10px;background:#fafcfc">
                  <small style="color:var(--muted);display:block">${escapeHtml(statusLabels[st])}</small>
                  <b style="font-size:18px;color:${color}">${fmtNum(cnt)}건</b>
                </div>`;
              })
              .join("")}
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3>최근 14일 일별 토큰 사용량</h3>
            <p>일별 합산 토큰 추이 (최대 ${fmtNum(maxDailyTokens === 1 && dailySeries.every((d) => !d.tokens) ? 0 : maxDailyTokens)} 토큰)</p>
          </div>
        </div>
        <div style="display:flex;align-items:flex-end;gap:6px;height:140px;padding:8px 4px 2px;border-bottom:1px solid var(--line,#e2e8f0)">
          ${dailySeries
            .map((d) => {
              const tok = Number(d.tokens || 0);
              const pct = tok > 0 ? Math.max(4, Math.round((tok / maxDailyTokens) * 100)) : 0;
              const shortDate = String(d.date || "").slice(5);
              return `<div title="${escapeHtml(d.date)}: ${fmtNum(tok)} 토큰 / ${fmtNum(d.calls)}회 / ${fmtUsd(d.costUsd)}" style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:4px">
                <div style="width:100%;max-width:34px;height:${pct}%;min-height:${tok > 0 ? 4 : 2}px;border-radius:6px 6px 0 0;background:${tok > 0 ? "var(--teal, #0f766e)" : "#e9eff0"}"></div>
              </div>`;
            })
            .join("")}
        </div>
        <div style="display:flex;gap:6px;padding:6px 4px 0">
          ${dailySeries
            .map((d) => `<div style="flex:1;text-align:center;font-size:10px;color:var(--muted)">${escapeHtml(String(d.date || "").slice(8))}</div>`)
            .join("")}
        </div>
      </div>
    `;

    const form = body.querySelector("#ccAiConfigForm");
    const resultEl = body.querySelector("#ccAiTestResult");
    const saveBtn = body.querySelector("#ccAiSaveBtn");
    const testBtn = body.querySelector("#ccAiTestBtn");
    const clearBtn = body.querySelector("#ccAiClearKeyBtn");

    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const rawKey = body.querySelector("#ccAiKeyInput").value.trim();
      if (rawKey && !/^sk-[A-Za-z0-9_-]{12,}$/.test(rawKey)) {
        showToast("올바른 OpenAI API 키 형식이 아닙니다. (sk- 로 시작)", "error");
        return;
      }
      saveBtn.disabled = true;
      try {
        const res = await cm("careChat:saveAiConfig", {
          token: adminToken,
          ...(rawKey ? { apiKey: rawKey } : {}),
          model: body.querySelector("#ccAiModelSelect").value,
          chatEnabled: body.querySelector("#ccAiChatEnabled").checked,
          kbDraftEnabled: body.querySelector("#ccAiKbDraftEnabled").checked,
          monthlyTokenBudget: Number(body.querySelector("#ccAiBudgetInput").value || 2000000),
        });
        body.querySelector("#ccAiKeyInput").value = "";
        showToast(`AI 설정이 저장되었습니다. (${res.model})`, "success");
        await renderCareChatKnowledgeManager(rootContainer);
      } catch (err) {
        saveBtn.disabled = false;
        showToast(err.message || "설정 저장 중 오류가 발생했습니다.", "error");
      }
    });

    clearBtn?.addEventListener("click", async () => {
      if (!confirm("저장된 OpenAI API 키를 삭제하시겠습니까?")) return;
      clearBtn.disabled = true;
      try {
        await cm("careChat:saveAiConfig", {
          token: adminToken,
          clearApiKey: true,
          model: body.querySelector("#ccAiModelSelect").value,
          chatEnabled: body.querySelector("#ccAiChatEnabled").checked,
          kbDraftEnabled: body.querySelector("#ccAiKbDraftEnabled").checked,
          monthlyTokenBudget: Number(body.querySelector("#ccAiBudgetInput").value || 2000000),
        });
        showToast("저장된 OpenAI API 키를 삭제했습니다.");
        await renderCareChatKnowledgeManager(rootContainer);
      } catch (err) {
        clearBtn.disabled = false;
        showToast(err.message || "키 삭제 중 오류가 발생했습니다.", "error");
      }
    });

    testBtn?.addEventListener("click", async () => {
      testBtn.disabled = true;
      resultEl.style.color = "var(--muted)";
      resultEl.textContent = "서버에서 OpenAI API 연결을 테스트하고 있습니다…";
      try {
        const out = await ca("careChat:testSavedAiKey", { token: adminToken });
        const srcText = out.usedSource === "admin" ? "어드민 저장 키" : "서버 환경변수";
        showToast(`OpenAI 연결 성공 (${out.model}, ${out.totalTokens} 토큰)`, "success");
        await renderCareChatKnowledgeManager(rootContainer);
        const freshResult = rootContainer.querySelector("#ccAiTestResult");
        if (freshResult) {
          freshResult.style.color = "var(--teal, #0f766e)";
          freshResult.textContent = `✓ 연결 성공 — ${srcText} · 모델: ${out.model} · 테스트 토큰: ${out.totalTokens} (사용량 대시보드 반영 완료)`;
        }
      } catch (err) {
        testBtn.disabled = false;
        resultEl.style.color = "var(--rose)";
        resultEl.textContent = `✗ ${err.message || "연결 테스트에 실패했습니다."}`;
        showToast(err.message || "연결 테스트 실패", "error");
      }
    });
  }

  // ═══════════════════════════════════════════════════════
  // 7. FOOTER MANAGER
  // ═══════════════════════════════════════════════════════
  async function renderFooterManager(container) {
    const settings = await cq("admin:getAdminSiteSettings", { token: adminToken });
    const f = JSON.parse(JSON.stringify(settings.footer || {}));
    if (!Array.isArray(f.columns) || f.columns.length === 0) {
      f.columns = [
        { title: "서비스 안내", links: [] },
        { title: "멤버십 · 케어", links: [] },
        { title: "파트너 · 회사소개", links: [] },
      ];
    }
    if (!Array.isArray(f.socialLinks)) {
      f.socialLinks = [
        { type: "kakao", label: "카카오톡 상담", url: "", isActive: false },
        { type: "blog", label: "공식 블로그", url: "", isActive: false },
        { type: "instagram", label: "인스타그램", url: "", isActive: false },
        { type: "youtube", label: "유튜브", url: "", isActive: false },
      ];
    }

    const paint = () => {
      container.innerHTML = `
        <form id="footerSettingsForm">
          <div class="grid-2">
            <div class="card">
              <div class="card-head">
                <div>
                  <h3>브랜드 소개 · 고객케어센터 설정</h3>
                  <p>푸터 좌측 브랜드 영역과 고객센터 전화번호·운영시간 카드를 관리합니다.</p>
                </div>
              </div>
              <label class="field">
                <span>브랜드 슬로건</span>
                <input type="text" id="ftSlogan" value="${escapeHtml(f.slogan || "")}">
              </label>
              <label class="field">
                <span>브랜드 소개 문구</span>
                <textarea id="ftBrandDesc" rows="2">${escapeHtml(
                  f.brandDescription || ""
                )}</textarea>
              </label>
              <div class="field-row">
                <label class="field">
                  <span>고객센터 타이틀</span>
                  <input type="text" id="ftCsTitle" value="${escapeHtml(
                    f.csTitle || ""
                  )}">
                </label>
                <label class="field">
                  <span>고객센터 대표 전화번호</span>
                  <input type="text" id="ftCsPhone" value="${escapeHtml(
                    f.csPhone || ""
                  )}">
                </label>
              </div>
              <label class="field">
                <span>운영시간 안내</span>
                <input type="text" id="ftCsHours" value="${escapeHtml(
                  f.csHours || ""
                )}">
              </label>
              <label class="field">
                <span>휴무 · 온라인 상시접수 안내</span>
                <input type="text" id="ftCsNote" value="${escapeHtml(
                  f.csHolidayNote || ""
                )}">
              </label>
              <div class="field-row">
                <label class="field">
                  <span>고객센터 버튼 문구</span>
                  <input type="text" id="ftCsCtaText" value="${escapeHtml(
                    f.csCtaText || "온라인 상담 신청"
                  )}">
                </label>
                <label class="field">
                  <span>고객센터 버튼 연결 타겟</span>
                  <input type="text" id="ftCsCtaTarget" value="${escapeHtml(
                    f.csCtaTarget || "open:apply"
                  )}">
                </label>
              </div>
            </div>

            <div class="card">
              <div class="card-head">
                <div>
                  <h3>법적 사업자 정보 · 어드민 바로가기</h3>
                  <p>푸터 하단 공정위/사업자 필수 표기 정보와 어드민 콘솔 바로가기 버튼을 설정합니다.</p>
                </div>
              </div>
              <div class="field-row-3">
                <label class="field">
                  <span>상호명</span>
                  <input type="text" id="ftCompany" value="${escapeHtml(
                    f.companyName || ""
                  )}">
                </label>
                <label class="field">
                  <span>대표자명</span>
                  <input type="text" id="ftCeo" value="${escapeHtml(f.ceoName || "")}">
                </label>
                <label class="field">
                  <span>사업자등록번호</span>
                  <input type="text" id="ftBizNo" value="${escapeHtml(
                    f.bizRegNo || ""
                  )}">
                </label>
              </div>
              <div class="field-row">
                <label class="field">
                  <span>통신판매업신고번호 (선택)</span>
                  <input type="text" id="ftTelecom" value="${escapeHtml(
                    f.telecomSalesNo || ""
                  )}" placeholder="입력 시 푸터에 함께 표기됩니다">
                </label>
                <label class="field">
                  <span>개인정보보호책임자 표기</span>
                  <input type="text" id="ftPrivacyOfficer" value="${escapeHtml(
                    f.privacyOfficer || ""
                  )}">
                </label>
              </div>
              <label class="field">
                <span>사업장 주소</span>
                <input type="text" id="ftAddress" value="${escapeHtml(
                  f.address || ""
                )}">
              </label>
              <div class="field-row-3">
                <label class="field">
                  <span>대표번호</span>
                  <input type="text" id="ftTel" value="${escapeHtml(f.tel || "")}">
                </label>
                <label class="field">
                  <span>FAX 번호</span>
                  <input type="text" id="ftFax" value="${escapeHtml(f.fax || "")}">
                </label>
                <label class="field">
                  <span>대표 이메일</span>
                  <input type="text" id="ftEmail" value="${escapeHtml(f.email || "")}">
                </label>
              </div>
              <label class="field">
                <span>카피라이트(Copyright) 문구</span>
                <input type="text" id="ftCopyright" value="${escapeHtml(
                  f.copyright || ""
                )}">
              </label>

              <div class="switch-row" style="margin-top:8px">
                <div>
                  <b>푸터 하단 [관리자 콘솔] 바로가기 표시</b>
                  <small>홈페이지 푸터 우측 하단에 어드민 바로가기 버튼을 노출합니다.</small>
                </div>
                <input type="checkbox" class="toggle-input" id="ftShowAdmin" ${
                  f.showAdminLink !== false ? "checked" : ""
                }>
              </div>
              <label class="field" style="margin-bottom:0">
                <span>어드민 바로가기 버튼 텍스트</span>
                <input type="text" id="ftAdminLabel" value="${escapeHtml(
                  f.adminLinkLabel || "관리자 콘솔"
                )}">
              </label>
            </div>
          </div>

          <!-- 3-Column Navigation Menu Editor -->
          <div class="card">
            <div class="card-head">
              <div>
                <h3>푸터 사이트맵 메뉴 컬럼 관리</h3>
                <p>연결 타겟에는 <code>open:apply</code>(모달 열기), <code>#ai-diary</code>(섹션 스크롤), 또는 <code>https://...</code>(외부 링크)를 입력할 수 있습니다.</p>
              </div>
            </div>
            <div class="field-row-3">
              ${f.columns
                .map(
                  (col, colIdx) => `
                <div style="border:1px solid var(--line);border-radius:10px;padding:14px;background:#fafbf9">
                  <label class="field">
                    <span>컬럼 #${colIdx + 1} 제목</span>
                    <input type="text" data-col-title="${colIdx}" value="${escapeHtml(
                    col.title
                  )}">
                  </label>
                  <div style="display:grid;gap:8px;margin-bottom:10px">
                    ${(col.links || [])
                      .map(
                        (lnk, lIdx) => `
                      <div style="display:grid;grid-template-columns:1fr 1fr auto;gap:5px;align-items:center">
                        <input type="text" data-lnk-lbl="${colIdx}-${lIdx}" value="${escapeHtml(
                          lnk.label
                        )}" placeholder="메뉴명" style="padding:6px 8px;border:1px solid #cfd6cd;border-radius:6px;font-size:12px">
                        <input type="text" data-lnk-tgt="${colIdx}-${lIdx}" value="${escapeHtml(
                          lnk.target
                        )}" placeholder="open:..." style="padding:6px 8px;border:1px solid #cfd6cd;border-radius:6px;font-size:12px">
                        <button type="button" class="btn btn-danger btn-sm" data-del-lnk="${colIdx}-${lIdx}" style="padding:5px 8px">×</button>
                      </div>`
                      )
                      .join("")}
                  </div>
                  <button type="button" class="btn btn-secondary btn-sm btn-full" data-add-lnk="${colIdx}">+ 메뉴 항목 추가</button>
                </div>`
                )
                .join("")}
            </div>
          </div>

          <!-- SNS & Legal Modals -->
          <div class="grid-2">
            <div class="card">
              <div class="card-head">
                <div>
                  <h3>SNS · 외부 공식 채널 버튼</h3>
                  <p>체크하여 활성화하고 URL을 입력하면 푸터 브랜드 영역 하단에 버튼이 생성됩니다.</p>
                </div>
              </div>
              ${f.socialLinks
                .map(
                  (s, sIdx) => `
                <div style="display:grid;grid-template-columns:auto 120px 1fr;gap:10px;align-items:center;margin-bottom:10px">
                  <input type="checkbox" data-soc-act="${sIdx}" ${
                    s.isActive ? "checked" : ""
                  } style="accent-color:var(--rose);width:17px;height:17px">
                  <input type="text" data-soc-lbl="${sIdx}" value="${escapeHtml(
                    s.label
                  )}" style="padding:8px;border:1px solid #cfd6cd;border-radius:7px;font-size:12.5px">
                  <input type="text" data-soc-url="${sIdx}" value="${escapeHtml(
                    s.url
                  )}" placeholder="https://..." style="padding:8px;border:1px solid #cfd6cd;border-radius:7px;font-size:12.5px">
                </div>`
                )
                .join("")}
            </div>

            <div class="card">
              <div class="card-head">
                <div>
                  <h3>개인정보처리방침 · 이용약관 본문</h3>
                  <p>푸터에서 클릭 시 열리는 약관 모달 본문(HTML 지원)을 수정합니다.</p>
                </div>
              </div>
              <label class="field">
                <span>개인정보처리방침 본문</span>
                <textarea id="ftPrivacyHtml" rows="4">${escapeHtml(
                  f.privacyHtml || ""
                )}</textarea>
              </label>
              <label class="field" style="margin-bottom:0">
                <span>서비스 이용약관 본문</span>
                <textarea id="ftTermsHtml" rows="4">${escapeHtml(
                  f.termsHtml || ""
                )}</textarea>
              </label>
            </div>
          </div>

          <div style="display:flex;justify-content:flex-end;margin-bottom:30px">
            <button type="submit" class="btn btn-primary btn-lg">푸터 전체 설정 저장하기</button>
          </div>
        </form>
      `;

      const syncCurrentDraft = () => {
        f.slogan = container.querySelector("#ftSlogan").value;
        f.brandDescription = container.querySelector("#ftBrandDesc").value;
        f.csTitle = container.querySelector("#ftCsTitle").value;
        f.csPhone = container.querySelector("#ftCsPhone").value;
        f.csHours = container.querySelector("#ftCsHours").value;
        f.csHolidayNote = container.querySelector("#ftCsNote").value;
        f.csCtaText = container.querySelector("#ftCsCtaText").value;
        f.csCtaTarget = container.querySelector("#ftCsCtaTarget").value;
        f.companyName = container.querySelector("#ftCompany").value;
        f.ceoName = container.querySelector("#ftCeo").value;
        f.bizRegNo = container.querySelector("#ftBizNo").value;
        f.telecomSalesNo = container.querySelector("#ftTelecom").value;
        f.privacyOfficer = container.querySelector("#ftPrivacyOfficer").value;
        f.address = container.querySelector("#ftAddress").value;
        f.tel = container.querySelector("#ftTel").value;
        f.fax = container.querySelector("#ftFax").value;
        f.email = container.querySelector("#ftEmail").value;
        f.copyright = container.querySelector("#ftCopyright").value;
        f.showAdminLink = container.querySelector("#ftShowAdmin").checked;
        f.adminLinkLabel = container.querySelector("#ftAdminLabel").value;
        f.privacyHtml = container.querySelector("#ftPrivacyHtml").value;
        f.termsHtml = container.querySelector("#ftTermsHtml").value;

        f.columns.forEach((col, cIdx) => {
          const titleEl = container.querySelector(`[data-col-title="${cIdx}"]`);
          if (titleEl) col.title = titleEl.value;
          col.links.forEach((lnk, lIdx) => {
            const lblEl = container.querySelector(`[data-lnk-lbl="${cIdx}-${lIdx}"]`);
            const tgtEl = container.querySelector(`[data-lnk-tgt="${cIdx}-${lIdx}"]`);
            if (lblEl) lnk.label = lblEl.value;
            if (tgtEl) lnk.target = tgtEl.value;
          });
        });

        f.socialLinks.forEach((s, sIdx) => {
          s.isActive = container.querySelector(`[data-soc-act="${sIdx}"]`).checked;
          s.label = container.querySelector(`[data-soc-lbl="${sIdx}"]`).value;
          s.url = container.querySelector(`[data-soc-url="${sIdx}"]`).value;
        });
      };

      container.querySelectorAll("[data-add-lnk]").forEach((btn) => {
        btn.addEventListener("click", () => {
          syncCurrentDraft();
          const cIdx = Number(btn.dataset.addLnk);
          f.columns[cIdx].links.push({ label: "새 메뉴", target: "open:apply" });
          paint();
        });
      });

      container.querySelectorAll("[data-del-lnk]").forEach((btn) => {
        btn.addEventListener("click", () => {
          syncCurrentDraft();
          const [cIdx, lIdx] = btn.dataset.delLnk.split("-").map(Number);
          f.columns[cIdx].links.splice(lIdx, 1);
          paint();
        });
      });

      container
        .querySelector("#footerSettingsForm")
        ?.addEventListener("submit", async (e) => {
          e.preventDefault();
          syncCurrentDraft();
          try {
            await cm("admin:saveFooterSettings", {
              token: adminToken,
              footer: f,
            });
            showToast("홈페이지 푸터 설정이 저장되어 즉시 반영되었습니다.", "success");
          } catch (err) {
            showToast(err.message, "error");
          }
        });
    };

    paint();
  }

  // ═══════════════════════════════════════════════════════
  // 8. SECURITY / PASSWORD SETTINGS
  // ═══════════════════════════════════════════════════════
  function renderSecurityManager(container) {
    container.innerHTML = `
      <div class="card">
        <div class="card-head">
          <div>
            <h3>관리자 비밀번호 변경</h3>
            <p>보안을 위해 주기적으로 안전한 비밀번호로 변경해 주세요.</p>
          </div>
        </div>
        <form id="changePwForm">
          <label class="field">
            <span>현재 비밀번호</span>
            <input type="password" name="currentPassword" required autocomplete="current-password">
          </label>
          <label class="field">
            <span>새 비밀번호 (4자 이상)</span>
            <input type="password" name="newPassword" required minlength="4" autocomplete="new-password">
          </label>
          <label class="field">
            <span>새 비밀번호 확인</span>
            <input type="password" name="confirmPassword" required minlength="4" autocomplete="new-password">
          </label>
          <button type="submit" class="btn btn-primary">비밀번호 변경 저장</button>
        </form>
      </div>
    `;

    container.querySelector("#changePwForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const cur = String(fd.get("currentPassword") || "");
      const nw = String(fd.get("newPassword") || "");
      const cf = String(fd.get("confirmPassword") || "");
      if (nw !== cf) {
        showToast("새 비밀번호와 확인 비밀번호가 일치하지 않습니다.", "error");
        return;
      }
      try {
        await cm("admin:changeAdminPassword", {
          token: adminToken,
          currentPassword: cur,
          newPassword: nw,
        });
        e.target.reset();
        showToast("관리자 비밀번호가 안전하게 변경되었습니다.", "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  }

  async function renderSmartCareManager(container) {
    const s = (await cq("site:getSmartCareSettings", {})) || {};
    container.innerHTML = `
      <div class="card" style="margin-bottom:18px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px">
        <div>
          <h3 style="margin:0 0 4px">리본 AI홈케어 통합 관리</h3>
          <p style="margin:0;color:var(--muted);font-size:13px">설치 상담 접수는 <b>상담 관리</b>에, 방문 통계는 <b>통계 분석</b>에 자동으로 통합 집계됩니다.</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <a href="/smartcare" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">AI홈케어 페이지 열기 ↗</a>
        </div>
      </div>

      <form id="smartcareForm" class="card">
        <h3 style="margin-top:0">상단 프로모션 배너</h3>
        <label class="check-row" style="margin-bottom:14px;display:flex;align-items:center;gap:8px">
          <input type="checkbox" name="topBarEnabled" ${s.topBarEnabled !== false ? "checked" : ""}>
          <span>상단 프로모션 배너 노출</span>
        </label>
        <div class="form-grid" style="display:grid;grid-template-columns:1fr 2fr;gap:14px">
          <label class="field">
            <span>배지 문구</span>
            <input type="text" name="topBarBadge" value="${escapeHtml(s.topBarBadge || "")}">
          </label>
          <label class="field">
            <span>배너 안내 문구</span>
            <input type="text" name="topBarText" value="${escapeHtml(s.topBarText || "")}">
          </label>
          <label class="field">
            <span>버튼 문구</span>
            <input type="text" name="topBarCtaText" value="${escapeHtml(s.topBarCtaText || "")}">
          </label>
          <label class="field">
            <span>이동 대상 (#plans, modal:consult 등)</span>
            <input type="text" name="topBarCtaAction" value="${escapeHtml(s.topBarCtaAction || "#plans")}">
          </label>
        </div>

        <hr style="margin:22px 0;border:0;border-top:1px solid var(--line)">
        <h3>히어로 섹션</h3>
        <div class="form-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <label class="field">
            <span>상단 작은 문구 (Eyebrow)</span>
            <input type="text" name="heroEyebrow" value="${escapeHtml(s.heroEyebrow || "")}">
          </label>
          <label class="field">
            <span>주 버튼 문구</span>
            <input type="text" name="heroCtaText" value="${escapeHtml(s.heroCtaText || "")}">
          </label>
        </div>
        <label class="field" style="margin-top:12px">
          <span>히어로 메인 타이틀 (HTML 허용: &lt;em&gt;, &lt;br&gt;)</span>
          <input type="text" name="heroTitle" value="${escapeHtml(s.heroTitle || "")}">
        </label>

        <hr style="margin:22px 0;border:0;border-top:1px solid var(--line)">
        <h3>구독 요금 띠 배너 &amp; 상담 연락처</h3>
        <div class="form-grid" style="display:grid;grid-template-columns:2fr 1fr 1fr;gap:14px">
          <label class="field">
            <span>요금 띠 안내 문구</span>
            <input type="text" name="stripText" value="${escapeHtml(s.stripText || "")}">
          </label>
          <label class="field">
            <span>강조 요금</span>
            <input type="text" name="stripPrice" value="${escapeHtml(s.stripPrice || "")}">
          </label>
          <label class="field">
            <span>부가 안내</span>
            <input type="text" name="stripNote" value="${escapeHtml(s.stripNote || "")}">
          </label>
        </div>
        <div class="form-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:12px">
          <label class="field">
            <span>상담 대표전화</span>
            <input type="text" name="consultPhone" value="${escapeHtml(s.consultPhone || "1600-7835")}">
          </label>
          <label class="field">
            <span>문의 이메일</span>
            <input type="email" name="footerEmail" value="${escapeHtml(s.footerEmail || "care@livonsmartcare.co.kr")}">
          </label>
        </div>

        <div style="margin-top:20px;display:flex;justify-content:flex-end">
          <button type="submit" class="btn btn-primary">스마트케어 설정 저장</button>
        </div>
      </form>
    `;

    container.querySelector("#smartcareForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const smartcare = {
        topBarEnabled: e.target.querySelector('input[name="topBarEnabled"]').checked,
        topBarBadge: String(fd.get("topBarBadge") || "").trim(),
        topBarText: String(fd.get("topBarText") || "").trim(),
        topBarCtaText: String(fd.get("topBarCtaText") || "").trim(),
        topBarCtaAction: String(fd.get("topBarCtaAction") || "#plans").trim(),
        heroEyebrow: String(fd.get("heroEyebrow") || "").trim(),
        heroTitle: String(fd.get("heroTitle") || "").trim(),
        heroCtaText: String(fd.get("heroCtaText") || "").trim(),
        stripText: String(fd.get("stripText") || "").trim(),
        stripPrice: String(fd.get("stripPrice") || "").trim(),
        stripNote: String(fd.get("stripNote") || "").trim(),
        consultPhone: String(fd.get("consultPhone") || "").trim(),
        footerEmail: String(fd.get("footerEmail") || "").trim(),
      };
      try {
        await cm("admin:saveSmartCareSettings", { token: adminToken, smartcare });
        showToast("리본 AI홈케어 설정이 저장되었습니다.", "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  }

  async function renderSmartCare60Products(container) {
    const initial = (await cq("site:getSmartCare60Products", {})) || { columns: 3, products: [] };
    let state = {
      columns: initial.columns === 4 ? 4 : 3,
      products: Array.isArray(initial.products) ? JSON.parse(JSON.stringify(initial.products)) : [],
    };
    let editingId = null;
    let sourceMode = "lge"; // "lge" | "web" | "manual"
    let draft = {
      model: "",
      name: "",
      summary: "",
      thumbnails: [],
      selectedThumbnail: "",
      specs: [],
      visible: true,
      sourceUrl: "",
    };

    const maxVisible = () => (state.columns === 4 ? 8 : 9);

    function resetDraft() {
      editingId = null;
      draft = {
        model: "",
        name: "",
        summary: "",
        thumbnails: [],
        selectedThumbnail: "",
        specs: [],
        visible: true,
        sourceUrl: "",
      };
    }

    async function saveConfig(msg = "제품 설정이 저장되었습니다.") {
      const payload = {
        columns: state.columns,
        products: state.products.map((p, idx) => ({ ...p, order: idx })),
      };
      await cm("admin:saveSmartCare60Products", { token: adminToken, config: payload });
      showToast(msg, "success");
    }

    function paint() {
      const visibleList = state.products.filter((p) => p.visible !== false);
      const limit = maxVisible();

      container.innerHTML = `
        <div class="card sc60-top-bar">
          <div>
            <h3 style="margin:0 0 4px">랜딩 제품 영역 레이아웃</h3>
            <p style="margin:0;color:var(--muted);font-size:13px">
              <b>${state.columns}열</b> 기준 최대 <b>${state.columns === 4 ? "2행 (8개)" : "3행 (9개)"}</b> 노출 · 현재 노출 <b>${Math.min(visibleList.length, limit)}개</b> / 전체 ${state.products.length}개
            </p>
          </div>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
            <div class="sc60-seg" role="group" aria-label="그리드 열 수 선택">
              <button type="button" class="sc60-seg-btn ${state.columns === 3 ? "is-active" : ""}" data-sc60-cols="3">3열 (최대 9개)</button>
              <button type="button" class="sc60-seg-btn ${state.columns === 4 ? "is-active" : ""}" data-sc60-cols="4">4열 (최대 8개)</button>
            </div>
            <a href="/smartcare60#choice" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">랜딩 확인 ↗</a>
            <button type="button" class="btn btn-primary btn-sm" id="sc60SaveAllBtn">전체 설정 저장</button>
          </div>
        </div>

        <div class="sc60-workspace">
          <div class="card sc60-editor-card">
            <div class="card-head" style="margin-bottom:12px">
              <div>
                <h3 style="margin:0 0 3px">${editingId ? "제품 정보 수정" : "모델명 조회 · 제품 추가"}</h3>
                <p style="margin:0;font-size:12.5px;color:var(--muted)">모델명으로 썸네일·제품명·스펙을 자동 불러옵니다.</p>
              </div>
              ${editingId ? `<button type="button" class="btn btn-secondary btn-sm" id="sc60CancelEditBtn">수정 취소</button>` : ""}
            </div>

            <div class="sc60-seg" role="group" aria-label="제품 등록 방식" style="width:100%;display:grid;grid-template-columns:repeat(3,1fr);margin-bottom:12px">
              <button type="button" class="sc60-seg-btn ${sourceMode === "lge" ? "is-active" : ""}" data-sc60-src="lge">LG전자</button>
              <button type="button" class="sc60-seg-btn ${sourceMode === "web" ? "is-active" : ""}" data-sc60-src="web">기타(웹검색)</button>
              <button type="button" class="sc60-seg-btn ${sourceMode === "manual" ? "is-active" : ""}" data-sc60-src="manual">직접 등록</button>
            </div>

            ${
              sourceMode === "manual"
                ? `<div style="display:grid;gap:10px;margin-bottom:12px">
                    <label class="sc60-field">
                      <span>모델명 (선택)</span>
                      <input type="text" id="sc60ModelInput" class="sc60-input" placeholder="모델명 직접 입력 (예: K135LW123)" value="${escapeHtml(draft.model)}">
                    </label>
                    <label class="sc60-field">
                      <span>상품 URL (선택)</span>
                      <input type="url" id="sc60SourceUrlInput" class="sc60-input" placeholder="https://..." value="${escapeHtml(draft.sourceUrl)}">
                    </label>
                  </div>`
                : `<div class="sc60-lookup-row">
                    <input type="text" id="sc60ModelInput" class="sc60-input" placeholder="${
                      sourceMode === "lge"
                        ? "LG 모델명 또는 lge.co.kr URL 입력"
                        : "모델명 또는 상품 페이지 URL 입력 (https://...)"
                    }" value="${escapeHtml(draft.model)}">
                    <button type="button" class="btn btn-primary btn-sm" id="sc60LookupBtn">${sourceMode === "lge" ? "LG 조회" : "조회"}</button>
                  </div>`
            }

            <div id="sc60DraftBox" style="display:grid;gap:14px">
              <label class="sc60-field">
                <span>제품명 *</span>
                <input type="text" id="sc60NameInput" class="sc60-input" value="${escapeHtml(draft.name)}" placeholder="예: LG전자 올레드 evo">
              </label>
              <label class="sc60-field">
                <span>한줄 설명 (카드 하단)</span>
                <input type="text" id="sc60SummaryInput" class="sc60-input" value="${escapeHtml(draft.summary)}" placeholder="예: 선명한 화질의 프리미엄 TV">
              </label>

              <div>
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;gap:6px">
                  <strong style="font-size:12.5px;color:#2f423c">썸네일 (${draft.thumbnails.length}개) · 대표 선택</strong>
                </div>
                <div style="display:flex;gap:6px;margin-bottom:8px">
                  <input type="url" id="sc60CustomThumbInput" class="sc60-input is-sm" placeholder="이미지 URL 직접 추가 (https://...)">
                  <button type="button" class="btn btn-secondary btn-sm" id="sc60AddThumbBtn" style="white-space:nowrap">추가</button>
                </div>
                ${
                  draft.thumbnails.length
                    ? `<div class="sc60-thumb-grid">
                        ${draft.thumbnails
                          .map(
                            (url, idx) => `
                          <div class="sc60-thumb-tile ${draft.selectedThumbnail === url ? "is-selected" : ""}" data-pick-thumb="${idx}">
                            <img src="${escapeHtml(url)}" alt="">
                            ${draft.selectedThumbnail === url ? `<span class="sc60-thumb-tag">노출</span>` : ""}
                            <button type="button" class="sc60-thumb-del" data-del-thumb="${idx}" aria-label="썸네일 삭제">×</button>
                          </div>`
                          )
                          .join("")}
                      </div>`
                    : `<div style="font-size:12px;color:var(--muted);padding:12px;background:#f7faf9;border:1px dashed #d5e0dc;border-radius:10px;text-align:center">모델 조회 또는 URL 추가로 썸네일을 불러오세요.</div>`
                }
              </div>

              <div>
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
                  <strong style="font-size:12.5px;color:#2f423c">제품 스펙 (${draft.specs.length}개)</strong>
                  <button type="button" class="btn btn-secondary btn-sm" id="sc60AddSpecBtn">+ 스펙 추가</button>
                </div>
                <div id="sc60SpecsList" style="display:grid;gap:6px;max-height:220px;overflow:auto">
                  ${
                    draft.specs.length
                      ? draft.specs
                          .map(
                            (sp, idx) => `
                        <div style="display:grid;grid-template-columns:110px 1fr auto;gap:6px;align-items:center">
                          <input type="text" class="sc60-input is-sm sc60-spec-label" data-idx="${idx}" value="${escapeHtml(sp.label)}" placeholder="항목">
                          <input type="text" class="sc60-input is-sm sc60-spec-value" data-idx="${idx}" value="${escapeHtml(sp.value)}" placeholder="내용">
                          <button type="button" class="btn btn-secondary btn-sm" data-del-spec="${idx}" style="padding:4px 8px">×</button>
                        </div>`
                          )
                          .join("")
                      : `<div style="font-size:12px;color:var(--muted);padding:10px;background:#f7faf9;border-radius:8px">등록된 스펙이 없습니다.</div>`
                  }
                </div>
              </div>

              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding-top:10px;border-top:1px solid #eef2f0">
                <label style="display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;cursor:pointer">
                  <input type="checkbox" id="sc60VisibleCheck" ${draft.visible ? "checked" : ""}>
                  <span>랜딩 페이지 노출</span>
                </label>
                <button type="button" class="btn btn-primary btn-sm" id="sc60CommitDraftBtn">${editingId ? "수정 반영 & 저장" : "목록에 추가 & 저장"}</button>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-head" style="margin-bottom:14px">
              <div>
                <h3 style="margin:0 0 3px">등록된 제품 목록 (${state.products.length}개)</h3>
                <p style="margin:0;font-size:12.5px;color:var(--muted)">노출 순서대로 ${state.columns}열 · 최대 ${limit}개까지 랜딩에 표시됩니다.</p>
              </div>
            </div>
            ${
              state.products.length
                ? `<div class="sc60-product-grid">
                    ${state.products
                      .map((p, idx) => {
                        const visibleRank = p.visible !== false ? visibleList.indexOf(p) + 1 : 0;
                        const overLimit = visibleRank > limit;
                        const thumb = p.selectedThumbnail || (p.thumbnails && p.thumbnails[0]) || "";
                        const statusCls = p.visible === false ? "is-off" : overLimit ? "is-over" : "is-on";
                        const statusTxt = p.visible === false ? "숨김" : overLimit ? `순서 초과 (#${visibleRank})` : `노출 #${visibleRank}`;
                        return `
                        <div class="sc60-prod-card ${p.visible === false ? "is-hidden" : ""}">
                          <div class="sc60-prod-media">
                            <span class="sc60-prod-status ${statusCls}">${statusTxt}</span>
                            ${
                              thumb
                                ? `<img src="${escapeHtml(thumb)}" alt="">`
                                : `<div style="text-align:center;color:var(--muted);font-size:12px">📦<br>기본 아이콘</div>`
                            }
                          </div>
                          <div>
                            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:3px">
                              <strong style="font-size:14.5px;color:var(--ink)">${escapeHtml(p.name || p.model)}</strong>
                              ${p.model && p.model !== p.name ? `<span class="badge" style="font-size:10.5px">${escapeHtml(p.model)}</span>` : ""}
                            </div>
                            <div style="font-size:12px;color:var(--muted);line-height:1.45;min-height:18px">${escapeHtml(p.summary || "한줄 설명 없음")}</div>
                            <div style="font-size:11px;color:#6c7f78;margin-top:4px">스펙 ${(p.specs || []).length}개</div>
                          </div>
                          ${
                            p.thumbnails && p.thumbnails.length > 1
                              ? `<div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap">
                                  ${p.thumbnails
                                    .slice(0, 6)
                                    .map(
                                      (u) => `
                                    <button type="button" data-item-thumb="${idx}" data-thumb-url="${escapeHtml(u)}" style="padding:2px;border-radius:5px;border:2px solid ${
                                        (p.selectedThumbnail || p.thumbnails[0]) === u ? "var(--rose)" : "#e1e8e5"
                                      };background:#fff;cursor:pointer">
                                      <img src="${escapeHtml(u)}" alt="" style="width:26px;height:26px;object-fit:contain;display:block">
                                    </button>`
                                    )
                                    .join("")}
                                </div>`
                              : ""
                          }
                          <div class="sc60-prod-actions">
                            <div style="display:flex;gap:4px">
                              <button type="button" class="btn btn-secondary btn-sm" data-move="${idx}" data-dir="-1" ${idx === 0 ? "disabled" : ""} style="padding:4px 7px">◀</button>
                              <button type="button" class="btn btn-secondary btn-sm" data-move="${idx}" data-dir="1" ${idx === state.products.length - 1 ? "disabled" : ""} style="padding:4px 7px">▶</button>
                              <button type="button" class="btn btn-secondary btn-sm" data-toggle-vis="${idx}">${p.visible === false ? "노출" : "숨김"}</button>
                            </div>
                            <div style="display:flex;gap:4px">
                              <button type="button" class="btn btn-secondary btn-sm" data-edit-prod="${idx}">수정</button>
                              <button type="button" class="btn btn-secondary btn-sm" data-del-prod="${idx}" style="color:var(--danger)">삭제</button>
                            </div>
                          </div>
                        </div>`;
                      })
                      .join("")}
                  </div>`
                : `<div class="empty-box">등록된 제품이 없습니다. 왼쪽에서 모델명을 입력해 추가해 주세요.</div>`
            }
          </div>
        </div>
      `;

      function syncDraftInputs() {
        draft.model = container.querySelector("#sc60ModelInput")?.value.trim() || "";
        draft.name = container.querySelector("#sc60NameInput")?.value.trim() || "";
        draft.summary = container.querySelector("#sc60SummaryInput")?.value.trim() || "";
        const srcUrlEl = container.querySelector("#sc60SourceUrlInput");
        if (srcUrlEl) draft.sourceUrl = srcUrlEl.value.trim();
        draft.visible = !!container.querySelector("#sc60VisibleCheck")?.checked;
        container.querySelectorAll(".sc60-spec-label").forEach((el) => {
          const i = Number(el.dataset.idx);
          if (draft.specs[i]) draft.specs[i].label = el.value;
        });
        container.querySelectorAll(".sc60-spec-value").forEach((el) => {
          const i = Number(el.dataset.idx);
          if (draft.specs[i]) draft.specs[i].value = el.value;
        });
      }

      container.querySelectorAll("[data-sc60-cols]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.columns = Number(btn.dataset.sc60Cols) === 4 ? 4 : 3;
          paint();
        });
      });

      container.querySelector("#sc60SaveAllBtn")?.addEventListener("click", async () => {
        try {
          await saveConfig();
          paint();
        } catch (err) {
          showToast(err.message, "error");
        }
      });

      container.querySelector("#sc60CancelEditBtn")?.addEventListener("click", () => {
        resetDraft();
        paint();
      });

      container.querySelectorAll("[data-sc60-src]").forEach((btn) => {
        btn.addEventListener("click", () => {
          syncDraftInputs();
          sourceMode = btn.dataset.sc60Src || "lge";
          paint();
        });
      });

      container.querySelector("#sc60LookupBtn")?.addEventListener("click", async () => {
        syncDraftInputs();
        if (!draft.model) {
          showToast("모델명을 입력해 주세요.", "error");
          return;
        }
        const btn = container.querySelector("#sc60LookupBtn");
        btn.disabled = true;
        btn.textContent = "불러오는 중...";
        try {
          let res = null;
          try {
            const apiRes = await fetch(`/api/lookup-product?model=${encodeURIComponent(draft.model)}&source=${encodeURIComponent(sourceMode)}`);
            if (apiRes.ok) {
              res = await apiRes.json();
            }
          } catch {}
          if (!res) {
            res = await ca("admin:lookupProductByModel", { token: adminToken, model: draft.model });
          }
          draft.model = res.model || draft.model;
          draft.name = res.name || draft.model;
          draft.summary = res.summary || draft.summary || "";
          draft.thumbnails = Array.isArray(res.thumbnails) ? res.thumbnails : [];
          draft.selectedThumbnail = res.selectedThumbnail || draft.thumbnails[0] || "";
          draft.specs = Array.isArray(res.specs) ? res.specs : [];
          draft.sourceUrl = res.sourceUrl || "";
          showToast(`"${draft.name}" 정보(썸네일 ${draft.thumbnails.length}개, 스펙 ${draft.specs.length}개)를 불러왔습니다.`, "success");
          paint();
        } catch (err) {
          showToast(err.message || "모델 정보를 불러오지 못했습니다.", "error");
          btn.disabled = false;
          btn.textContent = "모델 정보 불러오기";
        }
      });

      container.querySelector("#sc60AddThumbBtn")?.addEventListener("click", () => {
        syncDraftInputs();
        const url = container.querySelector("#sc60CustomThumbInput")?.value.trim();
        if (!url) return;
        if (!draft.thumbnails.includes(url)) draft.thumbnails.push(url);
        if (!draft.selectedThumbnail) draft.selectedThumbnail = url;
        paint();
      });

      container.querySelectorAll("[data-pick-thumb]").forEach((el) => {
        el.addEventListener("click", (e) => {
          if (e.target.closest("[data-del-thumb]")) return;
          syncDraftInputs();
          const idx = Number(el.dataset.pickThumb);
          if (draft.thumbnails[idx]) {
            draft.selectedThumbnail = draft.thumbnails[idx];
            paint();
          }
        });
      });

      container.querySelectorAll("[data-del-thumb]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          syncDraftInputs();
          const idx = Number(btn.dataset.delThumb);
          const removed = draft.thumbnails[idx];
          draft.thumbnails.splice(idx, 1);
          if (draft.selectedThumbnail === removed) {
            draft.selectedThumbnail = draft.thumbnails[0] || "";
          }
          paint();
        });
      });

      container.querySelector("#sc60AddSpecBtn")?.addEventListener("click", () => {
        syncDraftInputs();
        draft.specs.push({ label: "", value: "" });
        paint();
      });

      container.querySelectorAll("[data-del-spec]").forEach((btn) => {
        btn.addEventListener("click", () => {
          syncDraftInputs();
          draft.specs.splice(Number(btn.dataset.delSpec), 1);
          paint();
        });
      });

      container.querySelector("#sc60CommitDraftBtn")?.addEventListener("click", async () => {
        syncDraftInputs();
        if (!draft.name && !draft.model) {
          showToast("제품명 또는 모델명을 입력해 주세요.", "error");
          return;
        }
        const item = {
          id: editingId || `prod_${Date.now()}`,
          model: draft.model || draft.name,
          name: draft.name || draft.model,
          summary: draft.summary,
          thumbnails: draft.thumbnails,
          selectedThumbnail: draft.selectedThumbnail || draft.thumbnails[0] || "",
          specs: draft.specs.filter((s) => s.label.trim() && s.value.trim()),
          visible: draft.visible,
          sourceUrl: draft.sourceUrl || "",
        };
        if (editingId) {
          const idx = state.products.findIndex((p) => p.id === editingId);
          if (idx > -1) state.products[idx] = { ...state.products[idx], ...item };
        } else {
          state.products.push(item);
        }
        try {
          await saveConfig(editingId ? "제품 정보가 수정되었습니다." : "새 제품이 추가되었습니다.");
          resetDraft();
          paint();
        } catch (err) {
          showToast(err.message, "error");
        }
      });

      container.querySelectorAll("[data-item-thumb]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const idx = Number(btn.dataset.itemThumb);
          const url = btn.dataset.thumbUrl;
          if (state.products[idx]) {
            state.products[idx].selectedThumbnail = url;
            try {
              await saveConfig("대표 썸네일이 변경되었습니다.");
              paint();
            } catch (err) {
              showToast(err.message, "error");
            }
          }
        });
      });

      container.querySelectorAll("[data-move]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const idx = Number(btn.dataset.move);
          const dir = Number(btn.dataset.dir);
          const target = idx + dir;
          if (target < 0 || target >= state.products.length) return;
          const [moved] = state.products.splice(idx, 1);
          state.products.splice(target, 0, moved);
          try {
            await saveConfig("노출 순서가 변경되었습니다.");
            paint();
          } catch (err) {
            showToast(err.message, "error");
          }
        });
      });

      container.querySelectorAll("[data-toggle-vis]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const idx = Number(btn.dataset.toggleVis);
          if (state.products[idx]) {
            state.products[idx].visible = state.products[idx].visible === false;
            try {
              await saveConfig(state.products[idx].visible ? "제품이 노출 상태로 변경되었습니다." : "제품이 숨김 상태로 변경되었습니다.");
              paint();
            } catch (err) {
              showToast(err.message, "error");
            }
          }
        });
      });

      container.querySelectorAll("[data-edit-prod]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const p = state.products[Number(btn.dataset.editProd)];
          if (!p) return;
          editingId = p.id;
          draft = {
            model: p.model || "",
            name: p.name || "",
            summary: p.summary || "",
            thumbnails: Array.isArray(p.thumbnails) ? [...p.thumbnails] : [],
            selectedThumbnail: p.selectedThumbnail || "",
            specs: Array.isArray(p.specs) ? p.specs.map((s) => ({ ...s })) : [],
            visible: p.visible !== false,
            sourceUrl: p.sourceUrl || "",
          };
          paint();
          container.querySelector("#sc60DraftBox")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
      });

      container.querySelectorAll("[data-del-prod]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const idx = Number(btn.dataset.delProd);
          const p = state.products[idx];
          if (!p || !confirm(`"${p.name || p.model}" 제품을 삭제하시겠습니까?`)) return;
          state.products.splice(idx, 1);
          if (editingId === p.id) resetDraft();
          try {
            await saveConfig("제품이 삭제되었습니다.");
            paint();
          } catch (err) {
            showToast(err.message, "error");
          }
        });
      });
    }

    paint();
  }

  // Initialize
  initAdminApp();
})();
