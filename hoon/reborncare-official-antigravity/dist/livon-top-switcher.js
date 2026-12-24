(() => {
  const path = (window.location.pathname || "/").toLowerCase();
  // Hide top navigation switcher on partner-sharing /s routes (e.g. /care/s, /smartcare/s) or modal embeds
  if (/\/s\/?$/.test(path)) return;
  try {
    if (new URLSearchParams(window.location.search).get("embed") === "modal") return;
  } catch {}
  if (document.getElementById("livonTopSwitcher")) return;
  const isLifeCare = path === "/lifecare" || path === "/membership-lifecare.html" || path.startsWith("/lp/lifecare");
  const isCarePlus = path === "/care-plus" || path === "/membership-careplus.html" || path.startsWith("/lp/care-plus");
  const isHyodo = path === "/hyodo" || path === "/hyodo/" || path === "/hyodo/index.html";
  const isCare152 =
    path === "/care-152" ||
    path === "/care-152/" ||
    path.startsWith("/care-152/");
  const isSmartCare60 =
    path === "/smartcare60" ||
    path === "/smartcare60/" ||
    path === "/smartcare60/index.html";
  const isSmartCare = path === "/smartcare" || path === "/smartcare/" || path === "/smartcare.html";
  const isCare =
    (path === "/care" || path === "/membership" || path === "/membership.html" || path.startsWith("/l/") || path.startsWith("/lp/")) &&
    !isLifeCare &&
    !isCarePlus &&
    !isCare152;
  const isMembershipMain = isCarePlus;
  const isMembershipChild = isLifeCare || isHyodo;

  const bar = document.createElement("nav");
  bar.id = "livonTopSwitcher";
  bar.className = "livon-top-switcher";
  bar.setAttribute("aria-label", "LivOn Care 서비스 바로가기");

  bar.innerHTML = `
    <div class="livon-switcher-inner">
      <a href="/" class="livon-slant-tab is-home">메인 홈</a>
      <div class="livon-tab-dropdown" id="livonCareDropdown">
        <a href="/care" class="livon-slant-tab ${isCare ? "is-active" : isCare152 ? "is-parent-active" : ""}" id="livonCareTab" aria-haspopup="true" aria-expanded="false">
          <span>리본케어</span>
          <span class="livon-tab-caret" aria-hidden="true">▾</span>
        </a>
        <div class="livon-dropdown-menu" role="menu" aria-label="리본케어 상품">
          <a href="/care" class="livon-dropdown-item ${isCare ? "is-active" : ""}" role="menuitem">
            <span>리본케어</span>
            <small>↗</small>
          </a>
          <a href="/care-152/" class="livon-dropdown-item ${isCare152 ? "is-active" : ""}" role="menuitem">
            <span>리본케어-특가</span>
            <small>↗</small>
          </a>
        </div>
      </div>
      <div class="livon-tab-dropdown" id="livonSmartCareDropdown">
        <a href="/smartcare" class="livon-slant-tab ${isSmartCare ? "is-active" : isSmartCare60 ? "is-parent-active" : ""}" id="livonSmartCareTab" aria-haspopup="true" aria-expanded="false">
          <span>리본 AI홈케어</span>
          <span class="livon-tab-caret" aria-hidden="true">▾</span>
        </a>
        <div class="livon-dropdown-menu" role="menu" aria-label="리본 AI홈케어 상품">
          <a href="/smartcare" class="livon-dropdown-item ${isSmartCare ? "is-active" : ""}" role="menuitem">
            <span>리본 AI홈케어</span>
            <small>↗</small>
          </a>
          <a href="/smartcare60" class="livon-dropdown-item ${isSmartCare60 ? "is-active" : ""}" role="menuitem">
            <span>리본 AI홈케어 60</span>
            <small>↗</small>
          </a>
        </div>
      </div>
      <div class="livon-tab-dropdown" id="livonMembershipDropdown">
        <a href="/care-plus" class="livon-slant-tab ${isMembershipMain ? "is-active" : isMembershipChild ? "is-parent-active" : ""}" id="livonMembershipTab" aria-haspopup="true" aria-expanded="false">
          <span>리본케어 멤버십</span>
          <span class="livon-tab-caret" aria-hidden="true">▾</span>
        </a>
        <div class="livon-dropdown-menu" role="menu" aria-label="리본케어 멤버십 상품">
          <a href="/care-plus" class="livon-dropdown-item ${isCarePlus ? "is-active" : ""}" role="menuitem">
            <span>케어PLUS 3/6/9</span>
            <small>↗</small>
          </a>
          <a href="/lifecare" class="livon-dropdown-item ${isLifeCare ? "is-active" : ""}" role="menuitem">
            <span>라이프케어 160/320</span>
            <small>↗</small>
          </a>
        </div>
      </div>
      <span class="livon-switcher-meta">CARE IN ADVANCE · 1600-7835</span>
    </div>
  `;

  document.body.classList.add("has-livon-switcher");
  document.body.insertBefore(bar, document.body.firstChild);

  const dropdowns = Array.from(bar.querySelectorAll(".livon-tab-dropdown"));
  if (dropdowns.length) {
    const isTouchOrSmall = () =>
      window.matchMedia("(hover: none), (pointer: coarse)").matches || window.innerWidth <= 960;

    dropdowns.forEach((dropdown) => {
      const tabLink = dropdown.querySelector(".livon-slant-tab");
      if (!tabLink) return;
      tabLink.addEventListener("click", (e) => {
        const clickedCaret = e.target.closest(".livon-tab-caret");
        if (clickedCaret || isTouchOrSmall()) {
          e.preventDefault();
          const willOpen = !dropdown.classList.contains("is-open");
          dropdowns.forEach((other) => {
            other.classList.remove("is-open");
            other.querySelector(".livon-slant-tab")?.setAttribute("aria-expanded", "false");
          });
          if (willOpen) {
            dropdown.classList.add("is-open");
            tabLink.setAttribute("aria-expanded", "true");
          }
        }
      });
    });

    document.addEventListener("click", (e) => {
      dropdowns.forEach((dropdown) => {
        if (!dropdown.contains(e.target)) {
          dropdown.classList.remove("is-open");
          dropdown.querySelector(".livon-slant-tab")?.setAttribute("aria-expanded", "false");
        }
      });
    });
  }
})();
