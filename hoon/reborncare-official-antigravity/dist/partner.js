/* LivOn Partner Console */
(() => {
  const CONVEX_URL = (window.LIVON_CONVEX_URL || "").replace(/\/+$/, "");
  const TOKEN_KEY = "livon_partner_token";

  let partnerToken = localStorage.getItem(TOKEN_KEY) || "";
  let currentPartner = null;
  let currentView = "";

  function showToast(message, type = "info") {
    const stack = document.getElementById("toastStack");
    if (!stack) return;
    const el = document.createElement("div");
    el.className = `toast toast-${type}`;
    el.textContent = message;
    stack.appendChild(el);
    setTimeout(() => el.remove(), 3400);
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
      if (msg.includes("세션이 만료") || msg.includes("인증이 필요")) {
        handleLogout(false);
      }
      throw new Error(msg);
    }
    return payload.value;
  }

  const cq = (path, args = {}) => callConvex("query", path, args);
  const cm = (path, args = {}) => callConvex("mutation", path, args);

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

  function setSidebarOpen(open) {
    document.getElementById("partnerSidebar")?.classList.toggle("is-open", open);
    document.getElementById("sidebarBackdrop")?.classList.toggle("is-open", open);
    document.body.classList.toggle("is-sidebar-open", open);
  }

  function buildSidebar() {
    const nav = document.getElementById("partnerSidebarNav");
    const allowed = currentPartner?.allowedServices || [];
    let html = "";

    const renderGroup = (svc, title) => `
      <span class="nav-group-label">${title}</span>
      <button type="button" class="nav-item" data-nav="${svc}:members"><span class="nav-icon">👤</span><span>회원관리</span><b class="nav-badge" id="badge-${svc}:members" hidden>0</b></button>
      <button type="button" class="nav-item" data-nav="${svc}:applications"><span class="nav-icon">📋</span><span>신청관리</span><b class="nav-badge" id="badge-${svc}:applications" hidden>0</b></button>
    `;

    if (allowed.includes("careplus")) html += renderGroup("careplus", "케어플러스 (CarePLUS)");
    if (allowed.includes("lifecare")) html += renderGroup("lifecare", "라이프케어 (LifeCare)");

    html += `
      <span class="nav-group-label">제휴사 계정</span>
      <button type="button" class="nav-item" data-nav="partner:settings"><span class="nav-icon">⚙</span><span>설정 (계정·주소)</span></button>
    `;

    nav.innerHTML = html;
    nav.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setSidebarOpen(false);
        switchView(btn.dataset.nav);
      });
    });
  }

  async function switchView(view) {
    currentView = view;
    document.querySelectorAll("#partnerSidebarNav [data-nav]").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.nav === view);
    });

    const main = document.getElementById("partnerMainContent");
    main.innerHTML = `<div class="card"><p style="color:var(--muted);margin:0">데이터를 불러오는 중입니다...</p></div>`;

    const ctx = {
      role: "partner",
      partnerToken,
      partner: currentPartner,
      authArgs: () => ({ partnerToken }),
      cq,
      cm,
      openModal,
      closeModal,
      showToast,
      refreshBadges: refreshPartnerNavBadges,
      onPartnerUpdated: (updated) => {
        currentPartner = updated;
        document.getElementById("partnerBadgeName").textContent = `${updated.name} (${updated.code})`;
      },
    };

    try {
      if (view === "partner:settings") {
        document.getElementById("pageTitle").textContent = "제휴사 계정 · 정보 설정";
        document.getElementById("pageSubtitle").textContent = "아이디, 비밀번호, 주소 및 담당자 정보를 직접 수정합니다.";
        await window.AdminMembership.renderPartnerSelfSettings(main, ctx);
      } else {
        const [svc, sec] = view.split(":");
        const svcName = svc === "careplus" ? "케어플러스" : "라이프케어";
        const secMap = {
          members: "회원관리",
          services: "서비스관리",
          applications: "신청관리",
          stats: "통계관리",
        };
        document.getElementById("pageTitle").textContent = `${svcName} · ${secMap[sec] || ""}`;
        document.getElementById("pageSubtitle").textContent = `${currentPartner.name} 소속 ${svcName} 데이터를 관리합니다.`;
        await window.AdminMembership.renderServiceView(main, ctx, svc, sec);
      }
      refreshPartnerNavBadges();
    } catch (err) {
      main.innerHTML = `<div class="card"><h3 style="margin-top:0;color:var(--danger)">오류</h3><p>${err.message}</p></div>`;
    }
  }

  async function refreshPartnerNavBadges() {
    if (!partnerToken) return;
    try {
      const b = await cq("memberships:getNavBadges", { partnerToken });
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
      setBadge("badge-careplus:members", b?.careplus?.newMembers || 0);
      setBadge("badge-careplus:applications", b?.careplus?.pendingTotal || 0);
      setBadge("badge-lifecare:members", b?.lifecare?.newMembers || 0);
      setBadge("badge-lifecare:applications", b?.lifecare?.pendingTotal || 0);
    } catch {}
  }

  function showPartnerShell() {
    document.getElementById("partnerLoginView").hidden = true;
    document.getElementById("partnerApp").hidden = false;
    document.getElementById("partnerBadgeName").textContent = `${currentPartner.name} (${currentPartner.code})`;
    buildSidebar();
    const firstAllowed = currentPartner.allowedServices?.[0];
    switchView(firstAllowed ? `${firstAllowed}:members` : "partner:settings");
  }

  function handleLogout(notify = true) {
    const old = partnerToken;
    partnerToken = "";
    currentPartner = null;
    localStorage.removeItem(TOKEN_KEY);
    document.getElementById("partnerApp").hidden = true;
    document.getElementById("partnerLoginView").hidden = false;
    if (old) cm("memberships:logoutPartner", { partnerToken: old }).catch(() => {});
    if (notify) showToast("로그아웃되었습니다.", "info");
  }

  document.getElementById("partnerLoginForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const idEl = document.getElementById("partnerLoginId");
    const pwEl = document.getElementById("partnerLoginPw");
    const errEl = document.getElementById("partnerLoginError");
    const btn = document.getElementById("partnerLoginBtn");
    errEl.hidden = true;
    btn.disabled = true;
    btn.textContent = "로그인 중...";
    try {
      const res = await cm("memberships:loginPartner", {
        loginId: idEl.value,
        password: pwEl.value,
      });
      partnerToken = res.token;
      currentPartner = res.partner;
      localStorage.setItem(TOKEN_KEY, partnerToken);
      pwEl.value = "";
      showToast(`${currentPartner.name} 콘솔에 로그인했습니다.`, "success");
      showPartnerShell();
    } catch (err) {
      errEl.textContent = err.message;
      errEl.hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = "제휴사 로그인";
    }
  });

  document.getElementById("partnerLogoutBtn")?.addEventListener("click", () => handleLogout(true));
  document.getElementById("openSidebarMobile")?.addEventListener("click", () => {
    setSidebarOpen(true);
  });
  document.getElementById("closeSidebarMobile")?.addEventListener("click", () => {
    setSidebarOpen(false);
  });
  document.getElementById("sidebarBackdrop")?.addEventListener("click", () => {
    setSidebarOpen(false);
  });
  document.getElementById("partnerLogoLink")?.addEventListener("click", (e) => {
    e.preventDefault();
    setSidebarOpen(false);
    const firstAllowed = currentPartner?.allowedServices?.[0];
    switchView(firstAllowed ? `${firstAllowed}:members` : "partner:settings");
  });
  document.getElementById("refreshCurrentBtn")?.addEventListener("click", () => {
    if (currentView) switchView(currentView);
  });

  async function init() {
    if (window.location.hash.startsWith("#impersonate=")) {
      const impToken = decodeURIComponent(window.location.hash.slice("#impersonate=".length)).trim();
      if (impToken) {
        partnerToken = impToken;
        localStorage.setItem(TOKEN_KEY, partnerToken);
      }
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    if (!partnerToken) return;
    try {
      const res = await cq("memberships:verifyPartnerSession", { partnerToken });
      if (res?.valid && res.partner) {
        currentPartner = res.partner;
        showPartnerShell();
      } else {
        handleLogout(false);
      }
    } catch {
      handleLogout(false);
    }
  }

  init();
})();
