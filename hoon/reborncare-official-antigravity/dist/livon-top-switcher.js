(() => {
  if (document.getElementById("livonTopSwitcher")) return;

  const path = (window.location.pathname || "/").toLowerCase();
  const isLifeCare = path === "/lifecare" || path === "/membership-lifecare.html" || path.startsWith("/lp/lifecare");
  const isCarePlus = path === "/care-plus" || path === "/membership-careplus.html" || path.startsWith("/lp/care-plus");
  const isSmartCare = path === "/smartcare" || path === "/smartcare.html";
  const isMembership =
    (path === "/membership" || path === "/membership.html" || path.startsWith("/l/") || path.startsWith("/lp/")) &&
    !isLifeCare &&
    !isCarePlus;
  const isMembershipChild = isLifeCare || isCarePlus;

  const bar = document.createElement("nav");
  bar.id = "livonTopSwitcher";
  bar.className = "livon-top-switcher";
  bar.setAttribute("aria-label", "LivOn Care 서비스 바로가기");

  bar.innerHTML = `
    <div class="livon-switcher-inner">
      <a href="/" class="livon-slant-tab is-home">메인 홈</a>
      <div class="livon-tab-dropdown">
        <a href="/membership" class="livon-slant-tab ${isMembership ? "is-active" : isMembershipChild ? "is-parent-active" : ""}">
          <span>리본케어 멤버십</span>
          <span class="livon-tab-caret" aria-hidden="true">▾</span>
        </a>
        <div class="livon-dropdown-menu" role="menu" aria-label="리본케어 멤버십 상품">
          <a href="/lifecare" class="livon-dropdown-item ${isLifeCare ? "is-active" : ""}" role="menuitem">
            <span>라이프케어 160/320</span>
            <small>↗</small>
          </a>
          <a href="/care-plus" class="livon-dropdown-item ${isCarePlus ? "is-active" : ""}" role="menuitem">
            <span>케어PLUS 3/6/9</span>
            <small>↗</small>
          </a>
        </div>
      </div>
      <a href="/smartcare" class="livon-slant-tab ${isSmartCare ? "is-active" : ""}">리본 AI 홈케어</a>
      <span class="livon-switcher-meta">CARE IN ADVANCE · 1600-7835</span>
    </div>
  `;

  document.body.classList.add("has-livon-switcher");
  document.body.insertBefore(bar, document.body.firstChild);
})();
