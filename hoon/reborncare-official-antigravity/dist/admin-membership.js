/* Shared Membership & Partner Management Module for Admin Console & Partner Console */
(() => {
  const RECENT_24H_MS = 24 * 60 * 60 * 1000;
  function getRowActivity(item, now = Date.now()) {
    if (window.LivonAdminActivity?.getRowActivity) {
      return window.LivonAdminActivity.getRowActivity(item, now);
    }
    const created = Number(item?.createdAt || 0);
    const updated = Number(item?.updatedAt || 0);
    const isModified = updated > 0 && updated > created + 1000 && now - updated <= RECENT_24H_MS;
    const isNew = created > 0 && now - created <= RECENT_24H_MS;
    const kind = isModified ? "updated" : isNew ? "new" : "";
    const rank = kind ? 1 : 0;
    const activityAt = Math.max(created, updated || 0);
    return { kind, rank, activityAt, isNew, isModified };
  }
  function getGroupActivity(items, now = Date.now()) {
    let best = { kind: "", rank: 0, activityAt: 0, isNew: false, isModified: false };
    for (const item of items || []) {
      const act = item?._activity || getRowActivity(item, now);
      if (act.rank > best.rank || (act.rank === best.rank && act.activityAt > best.activityAt)) {
        best = act;
      }
    }
    return best;
  }
  function activityClassFrom(act) {
    if (!act) return "";
    if (act.kind === "new") return "is-recent-new";
    if (act.kind === "updated") return "is-recent-updated";
    return "";
  }
  function activityTitleFrom(act) {
    if (!act) return "";
    if (act.kind === "new") return "신규 등록 (24시간 이내)";
    if (act.kind === "updated") return "수정됨 (24시간 이내)";
    return "";
  }
  function rowActivityClass(item, now = Date.now()) {
    return activityClassFrom(item?._activity || getRowActivity(item, now));
  }
  function rowActivityTitle(item, now = Date.now()) {
    return activityTitleFrom(item?._activity || getRowActivity(item, now));
  }
  function compareRecentActivity(a, b, now = Date.now()) {
    const aa = a?._activity || getRowActivity(a, now);
    const bb = b?._activity || getRowActivity(b, now);
    if (bb.rank !== aa.rank) return bb.rank - aa.rank;
    if (bb.rank === 1 && bb.activityAt !== aa.activityAt) return bb.activityAt - aa.activityAt;
    return 0;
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

  function todayStr() {
    const d = new Date(Date.now() + 9 * 60 * 60 * 1000);
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
  }

  function nextYearStr() {
    const d = new Date(Date.now() + 9 * 60 * 60 * 1000 + 365 * 86400000);
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
  }

  function fmtDate(ts) {
    if (!ts) return "-";
    const d = new Date(ts);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function fmtDateTime(ts) {
    if (!ts) return "-";
    const d = new Date(ts);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }

  function serviceLabel(st) {
    return st === "careplus" ? "케어플러스 (CarePLUS)" : "라이프케어 (LifeCare)";
  }

  function memberStatusBadge(st) {
    if (st === "유효") return `<span class="badge status-completed">유효</span>`;
    if (st === "중지") return `<span class="badge status-hold">중지</span>`;
    return `<span class="badge status-cancelled">종료</span>`;
  }

  const APP_STATUS_OPTIONS = ["신청중", "진행중", "완료", "취소"];

  function normalizeAppStatus(st) {
    if (st === "완료") return "완료";
    if (st === "진행중" || st === "확인중" || st === "보류") return "진행중";
    if (st === "취소") return "취소";
    return "신청중";
  }

  function appStatusBadge(st) {
    const norm = normalizeAppStatus(st);
    const titleAttr = st && st !== norm ? ` title="원본 상태: ${esc(st)}"` : "";
    if (norm === "완료") return `<span class="cp-legend-item is-completed"${titleAttr}>완료</span>`;
    if (norm === "진행중") return `<span class="cp-legend-item is-in_progress"${titleAttr}>진행중</span>`;
    if (norm === "취소") return `<span class="cp-legend-item is-cancelled"${titleAttr}>취소</span>`;
    return `<span class="cp-legend-item is-applying"${titleAttr}>신청중</span>`;
  }

  // ── Shared CarePlus / Membership Helpers (Date Filters, Sorting, Grouping, Badges) ──
  const DATE_PRESETS = [
    { key: "all", label: "전체" },
    { key: "today", label: "당일" },
    { key: "yesterday", label: "전일" },
    { key: "week", label: "이번주" },
    { key: "thisMonth", label: "당월" },
    { key: "lastMonth", label: "전월" },
    { key: "3m", label: "3개월" },
    { key: "6m", label: "6개월" },
    { key: "1y", label: "1년" },
    { key: "custom", label: "기간선택" },
  ];

  function toKstDateStr(ts) {
    if (!ts) return "";
    if (typeof ts === "string" && /^\d{4}-\d{2}-\d{2}/.test(ts)) return ts.slice(0, 10);
    const d = new Date(Number(ts) + 9 * 60 * 60 * 1000);
    if (isNaN(d.getTime())) return "";
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
  }

  function shiftDateStr(baseStr, deltaDays) {
    const [y, m, d] = baseStr.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
    return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
  }

  function shiftMonthsStr(baseStr, deltaMonths) {
    const [y, m, d] = baseStr.split("-").map(Number);
    const target = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
    const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
    const dd = Math.min(d, lastDay);
    return `${target.getUTCFullYear()}-${String(target.getUTCMonth() + 1).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
  }

  function getDateRangeBounds(preset, customStart, customEnd) {
    if (!preset || preset === "all") return null;
    const today = todayStr();
    if (preset === "today") return { start: today, end: today };
    if (preset === "yesterday") {
      const y = shiftDateStr(today, -1);
      return { start: y, end: y };
    }
    if (preset === "week") {
      const [y, m, d] = today.split("-").map(Number);
      const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
      const mondayOffset = dow === 0 ? -6 : 1 - dow;
      const start = shiftDateStr(today, mondayOffset);
      const end = shiftDateStr(start, 6);
      return { start, end };
    }
    if (preset === "thisMonth") {
      const [y, m] = today.split("-").map(Number);
      const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
      const mm = String(m).padStart(2, "0");
      return { start: `${y}-${mm}-01`, end: `${y}-${mm}-${String(lastDay).padStart(2, "0")}` };
    }
    if (preset === "lastMonth") {
      const [y, m] = today.split("-").map(Number);
      const prev = new Date(Date.UTC(y, m - 2, 1));
      const py = prev.getUTCFullYear();
      const pm = prev.getUTCMonth() + 1;
      const lastDay = new Date(Date.UTC(py, pm, 0)).getUTCDate();
      const mm = String(pm).padStart(2, "0");
      return { start: `${py}-${mm}-01`, end: `${py}-${mm}-${String(lastDay).padStart(2, "0")}` };
    }
    if (preset === "3m") return { start: shiftMonthsStr(today, -3), end: today };
    if (preset === "6m") return { start: shiftMonthsStr(today, -6), end: today };
    if (preset === "1y") return { start: shiftMonthsStr(today, -12), end: today };
    if (preset === "custom") {
      if (!customStart && !customEnd) return null;
      return { start: customStart || "0000-01-01", end: customEnd || "9999-12-31" };
    }
    return null;
  }

  function isDateInRange(dateStr, bounds) {
    if (!bounds) return true;
    const norm = toKstDateStr(dateStr);
    if (!norm) return false;
    return norm >= bounds.start && norm <= bounds.end;
  }

  function normalizePhoneDigits(phone) {
    return String(phone || "").replace(/\D/g, "");
  }

  function makePersonKeyClient(name, phone, fallbackId) {
    const n = String(name || "").trim().replace(/\s+/g, "").toLowerCase();
    const p = normalizePhoneDigits(phone);
    if (n && p) return `${n}|${p}`;
    if (p) return `phone:${p}`;
    if (n) return `name:${n}`;
    return `id:${fallbackId || "unknown"}`;
  }

  function isCareServiceName(name, category) {
    return `${name || ""} ${category || ""}`.includes("간병");
  }

  function serviceStateBadge(state, label) {
    if (state === "used" || state === "completed") return `<span class="cp-legend-item is-completed">${esc(label || "완료")}</span>`;
    if (state === "in_progress") return `<span class="cp-legend-item is-in_progress">${esc(label || "진행중")}</span>`;
    if (state === "applying") return `<span class="cp-legend-item is-applying">${esc(label || "신청중")}</span>`;
    if (state === "cancelled") return `<span class="cp-legend-item is-cancelled">${esc(label || "취소")}</span>`;
    return `<span class="cp-legend-item is-empty">${esc(label || "비어있음")}</span>`;
  }

  function serviceStateRank(state) {
    if (state === "completed" || state === "used") return 4;
    if (state === "in_progress") return 3;
    if (state === "applying") return 2;
    if (state === "cancelled") return 1;
    return 0;
  }

  const BUCKET_META = [
    { key: "care", label: "간병" },
    { key: "normal", label: "평상시" },
    { key: "family", label: "가족" },
  ];

  const BUCKET_STATE_LABEL = {
    applying: "신청중",
    in_progress: "진행중",
    completed: "완료",
    cancelled: "취소",
    empty: "비어있음",
  };

  function classifyBucketClient(serviceName, category) {
    const s = `${serviceName || ""} ${category || ""}`;
    if (s.includes("간병")) return "care";
    if (s.includes("가족")) return "family";
    return "normal";
  }

  function deriveBucketsClient(summaryOrAcc) {
    const src = summaryOrAcc || {};
    if (src.buckets && src.buckets.care && src.buckets.normal && src.buckets.family) {
      return src.buckets;
    }
    const buckets = {
      care: { state: "empty", label: "비어있음", count: 0, usageCount: 0, serviceName: "" },
      normal: { state: "empty", label: "비어있음", count: 0, usageCount: 0, serviceName: "" },
      family: { state: "empty", label: "비어있음", count: 0, usageCount: 0, serviceName: "" },
    };
    const promote = (k, nextState, svcName) => {
      const b = buckets[k];
      if (serviceStateRank(nextState) > serviceStateRank(b.state)) {
        b.state = nextState;
        b.label = BUCKET_STATE_LABEL[nextState] || "비어있음";
        if (svcName) b.serviceName = svcName;
      } else if (!b.serviceName && svcName) {
        b.serviceName = svcName;
      }
    };
    const mapSt = (st) => {
      if (st === "완료") return "completed";
      if (st === "진행중" || st === "확인중" || st === "보류") return "in_progress";
      if (st === "취소") return "cancelled";
      return "applying";
    };
    for (const a of src.recentApps || []) {
      const k = a.bucket || classifyBucketClient(a.serviceName, a.category);
      buckets[k].count++;
      promote(k, mapSt(a.status), a.serviceName || "");
    }
    for (const u of src.recentUsages || []) {
      const k = u.bucket || classifyBucketClient(u.serviceName, u.category);
      const cnt = Number(u.usageCount || 1);
      buckets[k].usageCount += cnt;
      if (cnt > 0 && buckets[k].count === 0) promote(k, "completed", u.serviceName || "");
    }
    return buckets;
  }

  function getOverallStateClient(summaryOrAcc) {
    const src = summaryOrAcc || {};
    if (src.overallState) return src.overallState;
    const buckets = deriveBucketsClient(src);
    let best = "empty";
    for (const { key } of BUCKET_META) {
      if (serviceStateRank(buckets[key].state) > serviceStateRank(best)) {
        best = buckets[key].state;
      }
    }
    return best;
  }

  function renderThreeSlotToggles(summaryOrAcc, isWide = false, clickable = false, activeSlotKey = "") {
    const buckets = deriveBucketsClient(summaryOrAcc);
    return `
      <div class="cp-slot-grid ${isWide ? "is-wide" : ""}">
        ${BUCKET_META.map(({ key, label }) => {
          const b = buckets[key] || { state: "empty", label: "비어있음", count: 0, usageCount: 0, serviceName: "" };
          const stateText = BUCKET_STATE_LABEL[b.state] || "비어있음";
          const isActive = Boolean(activeSlotKey) && activeSlotKey === key && b.state !== "empty";
          const tip = b.state === "empty"
            ? `${label}: 비어있음`
            : `${label} (${b.serviceName || label}): ${stateText}${b.usageCount > 0 ? ` · 사용 ${b.usageCount}일/회` : ""}${b.count > 0 ? ` · 신청 ${b.count}건` : ""}${clickable ? " (클릭하면 이 행의 내용 전환)" : ""}`;
          const openAttr = clickable && b.state !== "empty" ? ` data-slot-open="${esc(key)}"` : "";
          return `
            <div class="cp-slot-pill is-${esc(b.state)}${isActive ? " is-active-slot" : ""}"${openAttr} title="${esc(tip)}">
              <span class="slot-name">${esc(label)}</span>
              <span class="slot-state">${esc(stateText)}</span>
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  function renderMiniThreeSlots(summaryOrAcc) {
    const buckets = deriveBucketsClient(summaryOrAcc);
    return `
      <span class="cp-mini-slots">
        ${BUCKET_META.map(({ key, label }) => {
          const b = buckets[key] || { state: "empty" };
          const stTxt = b.state === "empty" ? "-" : BUCKET_STATE_LABEL[b.state];
          return `<span class="cp-mini-slot is-${esc(b.state)}" title="${esc(label)}: ${esc(BUCKET_STATE_LABEL[b.state] || "비어있음")}">${esc(label)}·${esc(stTxt)}</span>`;
        }).join("")}
      </span>
    `;
  }

  function renderSlotLegendHtml() {
    return `
      <div class="cp-legend-strip">
        <span style="font-weight:700;color:var(--ink)">구분:</span>
        <span class="cp-legend-item is-applying">신청중</span>
        <span class="cp-legend-item is-in_progress">진행중</span>
        <span class="cp-legend-item is-completed">완료</span>
        <span class="cp-legend-item is-cancelled">취소</span>
        <span class="cp-legend-item is-empty">비어있음</span>
      </div>
    `;
  }

  function serviceCategoryTag(isCare) {
    return isCare
      ? `<span class="cp-svc-tag is-care">간병</span>`
      : `<span class="cp-svc-tag is-other">기타</span>`;
  }

  function namePhoneHtml(name, phone) {
    return `<div class="cp-name-phone"><strong>${esc(name || "-")}</strong><small>${esc(phone || "-")}</small></div>`;
  }

  function targetCellHtml(type, relation, name, phone, ownerName) {
    const rel = type === "직계가족" ? relation || "가족" : "본인";
    const isFam = type === "직계가족" || (rel && rel !== "본인");
    const displayName = name || ownerName || "-";
    return `
      <div class="cp-target-cell">
        <div><span class="cp-target-rel ${isFam ? "is-family" : ""}">${esc(rel)}</span><strong>${esc(displayName)}</strong></div>
        ${phone ? `<small>${esc(phone)}</small>` : ""}
      </div>
    `;
  }

  function renderSortTh(label, key, sortKey, sortDir, extraStyle = "") {
    const isSorted = sortKey === key;
    const ind = isSorted ? (sortDir === "asc" ? "▲" : "▼") : "⇅";
    return `<th class="is-sortable ${isSorted ? "is-sorted" : ""}" data-sort-key="${esc(key)}" style="${extraStyle}" title="${esc(label)} 오름/내림차순 정렬">${esc(label)}<span class="sort-ind">${ind}</span></th>`;
  }

  function compareSortVals(a, b, dir = "asc") {
    const mult = dir === "asc" ? 1 : -1;
    if (a == null && b == null) return 0;
    if (a == null) return -1 * mult;
    if (b == null) return 1 * mult;
    if (typeof a === "number" && typeof b === "number") return (a - b) * mult;
    return String(a).localeCompare(String(b), "ko", { numeric: true }) * mult;
  }

  function renderDateFilterBarHtml(prefix, state, withBasis = false) {
    return `
      <div class="cp-filter-row">
        <span class="cp-filter-label">기간</span>
        ${
          withBasis
            ? `<select id="${prefix}DateBasis" class="filter-select" style="height:32px;font-size:12px;min-width:96px">
                <option value="createdAt" ${state.dateBasis === "createdAt" ? "selected" : ""}>등록일 기준</option>
                <option value="enrolledAt" ${state.dateBasis === "enrolledAt" ? "selected" : ""}>가입일 기준</option>
              </select>`
            : ""
        }
        <div class="cp-date-presets">
          ${DATE_PRESETS.map(
            (p) =>
              `<button type="button" class="cp-date-btn ${state.datePreset === p.key ? "is-active" : ""}" data-${prefix}-preset="${p.key}">${p.label}</button>`
          ).join("")}
        </div>
        ${
          state.datePreset === "custom"
            ? `<div class="cp-custom-dates">
                <input type="date" id="${prefix}StartDate" value="${esc(state.startDate || "")}" />
                <span style="color:var(--muted);font-size:12px">~</span>
                <input type="date" id="${prefix}EndDate" value="${esc(state.endDate || "")}" />
              </div>`
            : ""
        }
      </div>
    `;
  }

  function bindDateFilterBar(container, prefix, state, onChange) {
    container.querySelectorAll(`[data-${prefix}-preset]`).forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute(`data-${prefix}-preset`);
        state.datePreset = key;
        if (key === "custom" && !state.startDate && !state.endDate) {
          state.startDate = shiftMonthsStr(todayStr(), -1);
          state.endDate = todayStr();
        }
        state.page = 1;
        onChange();
      });
    });
    container.querySelector(`#${prefix}DateBasis`)?.addEventListener("change", (e) => {
      state.dateBasis = e.target.value;
      state.page = 1;
      onChange();
    });
    container.querySelector(`#${prefix}StartDate`)?.addEventListener("change", (e) => {
      state.startDate = e.target.value;
      state.page = 1;
      onChange();
    });
    container.querySelector(`#${prefix}EndDate`)?.addEventListener("change", (e) => {
      state.endDate = e.target.value;
      state.page = 1;
      onChange();
    });
  }

  function ensureMemberSummaries(members) {
    // Fallback if backend response does not include accountSummary/personSummary yet
    const byKey = new Map();
    for (const m of members) {
      if (!m.personKey) m.personKey = makePersonKeyClient(m.name, m.phone, m.loginId);
      if (!m.accountSummary) {
        m.accountSummary = {
          appTotal: 0,
          appPending: 0,
          appCompleted: 0,
          appCancelled: 0,
          usageRecords: 0,
          usageCount: 0,
          careAppTotal: 0,
          careAppPending: 0,
          careAppCompleted: 0,
          careUsageCount: 0,
          careState: "none",
          otherAppTotal: 0,
          otherAppPending: 0,
          otherAppCompleted: 0,
          otherUsageCount: 0,
          otherState: "none",
          serviceState: "none",
          serviceStateLabel: "미신청",
          recentApps: [],
          recentUsages: [],
        };
      }
      if (!byKey.has(m.personKey)) byKey.set(m.personKey, []);
      byKey.get(m.personKey).push(m);
    }
    for (const m of members) {
      if (!m.personSummary) {
        const list = byKey.get(m.personKey) || [m];
        let validAccounts = 0;
        let pausedAccounts = 0;
        let endedAccounts = 0;
        let usedAccounts = 0;
        let applyingAccounts = 0;
        let cancelledAccounts = 0;
        let noneAccounts = 0;
        const accounts = list.map((x) => {
          if (x.status === "유효") validAccounts++;
          else if (x.status === "중지") pausedAccounts++;
          else endedAccounts++;
          const st = x.accountSummary?.serviceState || "none";
          if (st === "used") usedAccounts++;
          else if (st === "applying") applyingAccounts++;
          else if (st === "cancelled") cancelledAccounts++;
          else noneAccounts++;
          return {
            _id: x._id,
            loginId: x.loginId,
            name: x.name,
            phone: x.phone,
            partnerName: x.partnerName || "-",
            productName: x.productName || "-",
            enrolledAt: x.enrolledAt || "",
            serviceStartDate: x.serviceStartDate || "",
            serviceEndDate: x.serviceEndDate || "",
            status: x.status || "유효",
            careTargetType: x.careTargetType || "본인",
            careTargetRelation: x.careTargetRelation || "",
            careTargetName: x.careTargetName || x.name || "",
            careTargetPhone: x.careTargetPhone || x.phone || "",
            serviceState: st,
            serviceStateLabel: x.accountSummary?.serviceStateLabel || "미신청",
            careState: x.accountSummary?.careState || "none",
            otherState: x.accountSummary?.otherState || "none",
            appTotal: x.accountSummary?.appTotal || 0,
            appPending: x.accountSummary?.appPending || 0,
            appCompleted: x.accountSummary?.appCompleted || 0,
            usageCount: x.accountSummary?.usageCount || 0,
            recentApps: x.accountSummary?.recentApps || [],
            recentUsages: x.accountSummary?.recentUsages || [],
          };
        });
        m.personSummary = {
          personKey: m.personKey,
          name: m.name,
          phone: m.phone,
          totalAccounts: list.length,
          validAccounts,
          pausedAccounts,
          endedAccounts,
          usedAccounts,
          applyingAccounts,
          cancelledAccounts,
          noneAccounts,
          totalApps: accounts.reduce((s, a) => s + a.appTotal, 0),
          totalPendingApps: accounts.reduce((s, a) => s + a.appPending, 0),
          totalCompletedApps: accounts.reduce((s, a) => s + a.appCompleted, 0),
          totalUsageCount: accounts.reduce((s, a) => s + a.usageCount, 0),
          accounts,
        };
      }
    }
  }

  // Fallback CSV parser when XLSX library is not loaded
  function parseCsvText(text) {
    const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
    if (lines.length < 2) return [];
    const splitLine = (line) => {
      const out = [];
      let cur = "";
      let inQ = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQ && line[i + 1] === '"') {
            cur += '"';
            i++;
          } else {
            inQ = !inQ;
          }
        } else if (ch === "," && !inQ) {
          out.push(cur.trim());
          cur = "";
        } else {
          cur += ch;
        }
      }
      out.push(cur.trim());
      return out;
    };
    const headers = splitLine(lines[0]);
    return lines.slice(1).map((line) => {
      const cols = splitLine(line);
      const obj = {};
      headers.forEach((h, idx) => {
        obj[h] = cols[idx] ?? "";
      });
      return obj;
    });
  }

  async function parseExcelOrCsvFile(file) {
    if (window.XLSX && !file.name.toLowerCase().endsWith(".csv")) {
      const buf = await file.arrayBuffer();
      const wb = window.XLSX.read(buf, { type: "array" });
      const firstSheet = wb.Sheets[wb.SheetNames[0]];
      return window.XLSX.utils.sheet_to_json(firstSheet, { defval: "", raw: false });
    }
    const text = await file.text();
    if (window.XLSX) {
      const wb = window.XLSX.read(text, { type: "string" });
      const firstSheet = wb.Sheets[wb.SheetNames[0]];
      return window.XLSX.utils.sheet_to_json(firstSheet, { defval: "", raw: false });
    }
    return parseCsvText(text);
  }

  function mapExcelRow(raw, serviceType = "careplus") {
    const pick = (...keys) => {
      for (const k of keys) {
        if (raw[k] !== undefined && String(raw[k]).trim() !== "") return String(raw[k]).trim();
      }
      return "";
    };
    const defaultProduct = serviceType === "careplus" ? "케어PLUS 3 (LITE)" : "라이프케어 160";
    const defaultScope =
      serviceType === "careplus"
        ? "전문 간병인 지원 + 건강관리 2종"
        : "간병·병원 동행·가사 지원·스마트 홈케어";
    return {
      partnerName: pick("제휴사", "제휴사명", "소속제휴사", "partnerName", "partner"),
      loginId: pick("회원번호", "회원아이디", "아이디", "loginId", "id", "ID"),
      password: pick("비밀번호", "패스워드", "password", "pw"),
      name: pick("회원명", "이름", "성함", "name"),
      phone: pick("연락처", "휴대폰", "전화번호", "phone"),
      email: pick("이메일", "email"),
      productName: pick("상품명", "제휴상품명", "productName", "product") || defaultProduct,
      enrolledAt: pick("가입일", "enrolledAt"),
      serviceScope: pick("서비스이용범위", "서비스 이용 범위", "이용범위", "serviceScope") || defaultScope,
      serviceStartDate: pick("서비스적용일", "서비스 적용일", "적용일", "serviceStartDate"),
      serviceEndDate: pick("서비스종료일", "서비스 종료일", "종료일", "serviceEndDate"),
      status: pick("유효상태", "현재유효상태", "상태", "status") || "유효",
      careTargetType: pick("간병대상자 구분", "간병대상자구분", "careTargetType") || "본인",
      careTargetRelation: pick("간병대상자 관계", "간병대상자관계", "careTargetRelation"),
      careTargetName: pick("간병대상자명", "간병대상자 성함", "careTargetName"),
      careTargetPhone: pick("간병대상자 연락처", "간병대상자연락처", "careTargetPhone"),
      familyRelation: pick("가족1인 관계", "가족관계", "familyRelation"),
      familyName: pick("가족1인 성함", "가족1인 대상자명", "가족명", "familyName"),
      familyPhone: pick("가족1인 연락처", "가족연락처", "familyPhone"),
      memo: pick("비고", "메모", "memo"),
    };
  }

  function exportStyledExcel({ filename, sheetName, headers, rows, centerCols = [] }) {
    if (!window.XLSX) {
      const csv =
        "\uFEFF" +
        [headers, ...rows]
          .map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(","))
          .join("\r\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename.replace(/\.xlsx$/i, ".csv");
      a.click();
      URL.revokeObjectURL(url);
      return;
    }

    const ws = window.XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const visualLen = (str) =>
      Array.from(String(str ?? "")).reduce((acc, ch) => acc + (/[\u3131-\uD79D]/.test(ch) ? 2.15 : 1.15), 0);

    ws["!cols"] = headers.map((h, i) => {
      let maxLen = visualLen(h);
      for (const r of rows) {
        const l = visualLen(r[i]);
        if (l > maxLen) maxLen = l;
      }
      return { wch: Math.min(54, Math.max(13, Math.ceil(maxLen) + 5)) };
    });

    ws["!rows"] = [{ hpt: 30 }, ...rows.map(() => ({ hpt: 24 }))];
    ws["!views"] = [{ state: "frozen", ySplit: 1 }];

    const borderThin = {
      top: { style: "thin", color: { rgb: "D5DDD5" } },
      bottom: { style: "thin", color: { rgb: "D5DDD5" } },
      left: { style: "thin", color: { rgb: "D5DDD5" } },
      right: { style: "thin", color: { rgb: "D5DDD5" } },
    };

    const range = window.XLSX.utils.decode_range(ws["!ref"]);
    for (let C = range.s.c; C <= range.e.c; C++) {
      const headerRef = window.XLSX.utils.encode_cell({ r: 0, c: C });
      if (ws[headerRef]) {
        ws[headerRef].s = {
          fill: { fgColor: { rgb: "1B312A" } },
          font: { name: "맑은 고딕", sz: 10.5, bold: true, color: { rgb: "FFFFFF" } },
          alignment: { horizontal: "center", vertical: "center" },
          border: {
            top: { style: "thin", color: { rgb: "1B312A" } },
            bottom: { style: "medium", color: { rgb: "CF5486" } },
            left: { style: "thin", color: { rgb: "2D4E43" } },
            right: { style: "thin", color: { rgb: "2D4E43" } },
          },
        };
      }
      for (let R = 1; R <= range.e.r; R++) {
        const cellRef = window.XLSX.utils.encode_cell({ r: R, c: C });
        if (ws[cellRef]) {
          const isEven = R % 2 === 1;
          ws[cellRef].s = {
            fill: { fgColor: { rgb: isEven ? "F7FAF7" : "FFFFFF" } },
            font: { name: "맑은 고딕", sz: 10, color: { rgb: "1F332C" } },
            alignment: {
              horizontal: centerCols.includes(C) ? "center" : "left",
              vertical: "center",
              wrapText: false,
            },
            border: borderThin,
          };
        }
      }
    }

    const wb = window.XLSX.utils.book_new();
    window.XLSX.utils.book_append_sheet(wb, ws, sheetName);
    window.XLSX.writeFile(wb, filename);
  }

  function downloadTemplateExcel(serviceType) {
    const headers = [
      "제휴사",
      "회원번호",
      "회원명",
      "연락처",
      "가입일",
      "서비스 적용일",
      "서비스 종료일",
      "유효상태",
      "간병대상자 구분",
      "간병대상자 관계",
      "간병대상자명",
      "간병대상자 연락처",
      "가족1인 관계",
      "가족1인 성함",
      "가족1인 연락처",
      "비고",
    ];
    const sample =
      serviceType === "careplus"
        ? [
            "교보다솜케어",
            "member001",
            "홍길동",
            "010-1234-5678",
            todayStr(),
            todayStr(),
            nextYearStr(),
            "유효",
            "직계가족",
            "모",
            "김영숙",
            "010-2222-3333",
            "배우자",
            "이영희",
            "010-4444-5555",
            "샘플 데이터",
          ]
        : [
            "LivOn Care 제휴",
            "life001",
            "김영희",
            "010-9876-5432",
            todayStr(),
            todayStr(),
            nextYearStr(),
            "유효",
            "본인",
            "본인",
            "김영희",
            "010-9876-5432",
            "자녀",
            "김민수",
            "010-5555-6666",
            "샘플 데이터",
          ];

    if (window.XLSX) {
      const ws = window.XLSX.utils.aoa_to_sheet([headers, sample]);

      // Auto-fitted generous column widths (accounting for Korean wide chars)
      const visualLen = (str) =>
        Array.from(String(str || "")).reduce((acc, ch) => acc + (/[\u3131-\uD79D]/.test(ch) ? 2.15 : 1.15), 0);
      ws["!cols"] = headers.map((h, i) => ({
        wch: Math.max(14, Math.ceil(Math.max(visualLen(h), visualLen(sample[i]))) + 5),
      }));
      ws["!rows"] = [{ hpt: 30 }, { hpt: 24 }];
      ws["!views"] = [{ state: "frozen", ySplit: 1 }];

      const borderThin = {
        top: { style: "thin", color: { rgb: "D5DDD5" } },
        bottom: { style: "thin", color: { rgb: "D5DDD5" } },
        left: { style: "thin", color: { rgb: "D5DDD5" } },
        right: { style: "thin", color: { rgb: "D5DDD5" } },
      };

      const range = window.XLSX.utils.decode_range(ws["!ref"]);
      for (let C = range.s.c; C <= range.e.c; C++) {
        const headerRef = window.XLSX.utils.encode_cell({ r: 0, c: C });
        if (ws[headerRef]) {
          ws[headerRef].s = {
            fill: { fgColor: { rgb: "1B312A" } },
            font: { name: "맑은 고딕", sz: 10.5, bold: true, color: { rgb: "FFFFFF" } },
            alignment: { horizontal: "center", vertical: "center" },
            border: {
              top: { style: "thin", color: { rgb: "1B312A" } },
              bottom: { style: "medium", color: { rgb: "CF5486" } },
              left: { style: "thin", color: { rgb: "2D4E43" } },
              right: { style: "thin", color: { rgb: "2D4E43" } },
            },
          };
        }
        const sampleRef = window.XLSX.utils.encode_cell({ r: 1, c: C });
        if (ws[sampleRef]) {
          const isCenterCol = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].includes(C);
          ws[sampleRef].s = {
            fill: { fgColor: { rgb: "F7FAF7" } },
            font: { name: "맑은 고딕", sz: 10, color: { rgb: "1F332C" } },
            alignment: { horizontal: isCenterCol ? "center" : "left", vertical: "center" },
            border: borderThin,
          };
        }
      }

      const wb = window.XLSX.utils.book_new();
      window.XLSX.utils.book_append_sheet(wb, ws, "회원일괄등록");
      window.XLSX.writeFile(wb, `회원일괄등록_양식_${serviceType}.xlsx`);
    } else {
      const csv = "\uFEFF" + [headers, sample].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\r\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `회원일괄등록_양식_${serviceType}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    }
  }

  // ═══════════════════════════════════════════════════════
  // 1. UNIFIED HUB: PARTNER MANAGEMENT (Admin Only)
  // ═══════════════════════════════════════════════════════
  async function renderPartnersHub(container, ctx) {
    const partners = await ctx.cq("memberships:listPartners", { token: ctx.token });

    container.innerHTML = `
      <div class="card">
        <div class="card-head">
          <div>
            <h3>통합 허브 · 제휴사 관리 (${partners.length}개)</h3>
            <p>제휴사 계정을 등록하고, 제휴사별로 접근 가능한 멤버십 서비스(케어플러스 / 라이프케어)를 설정합니다.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <a href="/partner.html" target="_blank" class="btn btn-secondary btn-sm">제휴사 콘솔 열기 ↗</a>
            <button type="button" class="btn btn-primary btn-sm" id="addPartnerBtn">+ 제휴사 등록</button>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>제휴사명 / 코드</th>
                <th>콘솔 아이디</th>
                <th>허용 멤버십 서비스</th>
                <th>등록 회원</th>
                <th>담당자 / 연락처</th>
                <th>상태</th>
                <th>관리</th>
              </tr>
            </thead>
            <tbody>
              ${
                partners.length
                  ? [...partners]
                      .sort((a, b) => compareRecentActivity(a, b) || (b.createdAt || 0) - (a.createdAt || 0))
                      .map((p) => {
                        const badges = (p.allowedServices || [])
                          .map((s) =>
                            s === "careplus"
                              ? `<span class="badge status-completed">케어플러스</span>`
                              : `<span class="badge status-consulting">라이프케어</span>`
                          )
                          .join(" ");
                        return `<tr class="${rowActivityClass(p)}" title="${esc(rowActivityTitle(p))}">
                          <td><strong>${esc(p.name)}</strong><br><small style="color:var(--muted)">${esc(p.code)}</small></td>
                          <td><code>${esc(p.loginId)}</code></td>
                          <td>${badges || '<span style="color:var(--muted)">미지정</span>'}</td>
                          <td>총 ${p.totalMembers}명 <small style="color:var(--muted)">(케어 ${p.careplusCount} / 라이프 ${p.lifecareCount})</small></td>
                          <td>${esc(p.contactName || "-")}<br><small style="color:var(--muted)">${esc(p.phone || "")}</small></td>
                          <td>${p.status === "active" ? '<span class="badge status-completed">활성</span>' : '<span class="badge status-hold">중지</span>'}</td>
                          <td style="white-space:nowrap">
                            <button type="button" class="btn btn-primary btn-sm" data-open-partner-admin="${esc(p._id)}">어드민 바로가기 ↗</button>
                            <button type="button" class="btn btn-secondary btn-sm" data-edit-partner="${esc(p._id)}">수정</button>
                            <button type="button" class="btn btn-danger btn-sm" data-del-partner="${esc(p._id)}">삭제</button>
                          </td>
                        </tr>`;
                      })
                      .join("")
                  : `<tr><td colspan="7" style="text-align:center;padding:32px;color:var(--muted)">등록된 제휴사가 없습니다. 우측 상단의 '+ 제휴사 등록' 버튼으로 제휴사를 추가해 주세요.</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>
    `;

    const openPartnerForm = (partner = null) => {
      const allowed = partner?.allowedServices || ["careplus"];
      ctx.openModal(
        partner ? `제휴사 수정 — ${partner.name}` : "새 제휴사 등록",
        `
        <form id="partnerForm">
          <div class="form-grid-2">
            <label class="field">
              <span>제휴사명 *</span>
              <input name="name" required value="${esc(partner?.name || "")}" placeholder="예: 교보다솜케어" />
            </label>
            <label class="field">
              <span>제휴사 코드 *</span>
              <input name="code" required value="${esc(partner?.code || "")}" placeholder="예: KYOBO" />
            </label>
          </div>
          <div class="form-grid-2">
            <label class="field">
              <span>제휴사 콘솔 아이디 *</span>
              <input name="loginId" required value="${esc(partner?.loginId || "")}" placeholder="영문/숫자 3자 이상" />
            </label>
            <label class="field">
              <span>제휴사 콘솔 비밀번호 ${partner ? "(변경 시 입력)" : "*"}</span>
              <input name="password" type="password" ${partner ? "" : "required"} placeholder="${partner ? "비워두면 기존 유지" : "초기 비밀번호"}" />
            </label>
          </div>
          <div class="field" style="margin-bottom:14px">
            <span>접근 허용 멤버십 서비스 * (선택한 서비스만 제휴사 콘솔에서 조회 가능)</span>
            <div style="display:flex;gap:18px;padding:10px 12px;background:#f5f7f5;border-radius:10px;border:1px solid var(--border)">
              <label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-weight:600">
                <input type="checkbox" name="svc_careplus" ${allowed.includes("careplus") ? "checked" : ""} /> 케어플러스 (CarePLUS)
              </label>
              <label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-weight:600">
                <input type="checkbox" name="svc_lifecare" ${allowed.includes("lifecare") ? "checked" : ""} /> 라이프케어 (LifeCare)
              </label>
            </div>
          </div>
          <div class="form-grid-2">
            <label class="field">
              <span>담당자명</span>
              <input name="contactName" value="${esc(partner?.contactName || "")}" />
            </label>
            <label class="field">
              <span>연락처</span>
              <input name="phone" type="tel" inputmode="numeric" maxlength="13" value="${esc(partner?.phone || "")}" placeholder="02-0000-0000" />
            </label>
          </div>
          <div class="form-grid-2">
            <label class="field">
              <span>이메일</span>
              <input name="email" type="email" value="${esc(partner?.email || "")}" />
            </label>
            <label class="field">
              <span>사업자등록번호</span>
              <input name="businessNumber" value="${esc(partner?.businessNumber || "")}" placeholder="000-00-00000" />
            </label>
          </div>
          <label class="field">
            <span>주소</span>
            <div style="display:flex;gap:8px;align-items:center">
              <input name="address" id="partnerAddressInput" value="${esc(partner?.address || "")}" placeholder="주소 검색을 눌러 도로명 주소를 선택하세요" style="flex:1" />
              <button type="button" class="btn btn-secondary" id="partnerAddrSearchBtn" style="white-space:nowrap;flex-shrink:0">주소 검색</button>
            </div>
          </label>
          <label class="field">
            <span>상세주소</span>
            <input name="addressDetail" id="partnerAddressDetailInput" value="" placeholder="동, 호수, 층 등 상세주소를 입력하세요" />
          </label>
          <label class="field">
            <span>계정 상태</span>
            <select name="status">
              <option value="active" ${(!partner || partner.status === "active") ? "selected" : ""}>활성</option>
              <option value="suspended" ${partner?.status === "suspended" ? "selected" : ""}>중지</option>
            </select>
          </label>
          <label class="field">
            <span>메모</span>
            <textarea name="memo" rows="4" placeholder="제휴사 관련 메모를 입력하세요" style="width:100%;min-height:110px;resize:vertical">${esc(partner?.memo || "")}</textarea>
          </label>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px">
            <button type="button" class="btn btn-secondary" id="cancelPartnerModal">취소</button>
            <button type="submit" class="btn btn-primary">저장하기</button>
          </div>
        </form>
        `
      );

      document.getElementById("partnerAddrSearchBtn")?.addEventListener("click", async () => {
        try {
          await openAddressSearch((addr) => {
            const addrEl = document.getElementById("partnerAddressInput");
            const detailEl = document.getElementById("partnerAddressDetailInput");
            if (addrEl) addrEl.value = addr;
            detailEl?.focus();
          });
        } catch (err) {
          ctx.showToast(err.message, "error");
        }
      });

      document.getElementById("cancelPartnerModal")?.addEventListener("click", ctx.closeModal);
      document.getElementById("partnerForm")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const allowedServices = [];
        if (fd.get("svc_careplus")) allowedServices.push("careplus");
        if (fd.get("svc_lifecare")) allowedServices.push("lifecare");
        if (allowedServices.length === 0) {
          ctx.showToast("최소 1개 이상의 멤버십 서비스를 선택해 주세요.", "error");
          return;
        }
        const fullAddress = [
          String(fd.get("address") || "").trim(),
          String(fd.get("addressDetail") || "").trim(),
        ]
          .filter(Boolean)
          .join(" ");
        try {
          await ctx.cm("memberships:savePartner", {
            token: ctx.token,
            id: partner?._id || undefined,
            name: String(fd.get("name") || ""),
            code: String(fd.get("code") || ""),
            loginId: String(fd.get("loginId") || ""),
            password: String(fd.get("password") || "") || undefined,
            businessNumber: String(fd.get("businessNumber") || ""),
            contactName: String(fd.get("contactName") || ""),
            phone: String(fd.get("phone") || ""),
            email: String(fd.get("email") || ""),
            address: fullAddress,
            allowedServices,
            status: String(fd.get("status") || "active"),
            memo: String(fd.get("memo") || ""),
          });
          ctx.closeModal();
          ctx.showToast("제휴사 정보가 저장되었습니다.", "success");
          renderPartnersHub(container, ctx);
        } catch (err) {
          ctx.showToast(err.message, "error");
        }
      });
    };

    container.querySelector("#addPartnerBtn")?.addEventListener("click", () => openPartnerForm(null));
    container.querySelectorAll("[data-open-partner-admin]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        btn.disabled = true;
        try {
          const res = await ctx.cm("memberships:adminImpersonatePartner", {
            token: ctx.token,
            partnerId: btn.dataset.openPartnerAdmin,
          });
          window.open(`/partner.html#impersonate=${encodeURIComponent(res.partnerToken)}`, "_blank", "noopener");
        } catch (err) {
          ctx.showToast(err.message, "error");
        } finally {
          btn.disabled = false;
        }
      });
    });
    container.querySelectorAll("[data-edit-partner]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = partners.find((x) => x._id === btn.dataset.editPartner);
        if (p) openPartnerForm(p);
      });
    });
    container.querySelectorAll("[data-del-partner]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!confirm("정말 이 제휴사를 삭제하시겠습니까?")) return;
        try {
          await ctx.cm("memberships:deletePartner", { token: ctx.token, id: btn.dataset.delPartner });
          ctx.showToast("제휴사가 삭제되었습니다.", "success");
          renderPartnersHub(container, ctx);
        } catch (err) {
          ctx.showToast(err.message, "error");
        }
      });
    });
  }

  // ═══════════════════════════════════════════════════════
  // 2. MEMBER MANAGEMENT (개별등록 / 엑셀일괄등록 / 수정 / 삭제 / 선택삭제)
  // ═══════════════════════════════════════════════════════
  const memberFilterState = {
    partnerId: "all",
    status: "all",
    productName: "all",
    serviceState: "all",
    dateBasis: "createdAt",
    datePreset: "all",
    startDate: "",
    endDate: "",
    search: "",
    pageSize: "20",
    page: 1,
    sortKey: "createdAt",
    sortDir: "desc",
    viewMode: "grouped", // "grouped" | "flat"
    collapsedGroups: new Set(),
  };

  async function renderMembersSection(container, ctx, serviceType) {
    const authArgs = ctx.authArgs();
    const data = await ctx.cq("memberships:listMembers", {
      ...authArgs,
      serviceType,
      partnerId: memberFilterState.partnerId,
      status: memberFilterState.status,
      search: memberFilterState.search,
    });
    const allMembers = data.members || [];
    const partners = data.partners || [];
    ensureMemberSummaries(allMembers);

    const stdProducts =
      serviceType === "careplus"
        ? ["케어PLUS 3 (LITE)"]
        : ["라이프케어 160", "라이프케어 320"];
    const productOptions = Array.from(
      new Set([...stdProducts, ...(data.productNames || []), ...allMembers.map((m) => String(m.productName || "").trim()).filter(Boolean)])
    ).sort((a, b) => a.localeCompare(b, "ko"));

    const selectedIds = new Set();

    const getMemberSortValue = (m, key) => {
      switch (key) {
        case "loginId": return m.loginId || "";
        case "name": return `${m.name || ""} ${m.phone || ""}`;
        case "partnerName": return m.partnerName || "";
        case "productName": return m.productName || "";
        case "careTargetName": return `${m.careTargetName || m.name || ""} ${m.careTargetRelation || ""}`;
        case "serviceStartDate": return m.serviceStartDate || "";
        case "status": return m.status || "";
        case "serviceState": return serviceStateRank(getOverallStateClient(m.accountSummary));
        case "updatedAt": return m.updatedAt || m.createdAt || 0;
        case "createdAt":
        default: return m.createdAt || 0;
      }
    };

    const renderServiceStatusCell = (m) => renderThreeSlotToggles(m.accountSummary, false);

    const renderMemberRowCells = (m, isChild = false) => {
      const isChecked = selectedIds.has(m._id) ? "checked" : "";
      return `
        <td><input type="checkbox" class="mem-row-chk" value="${esc(m._id)}" ${isChecked} /></td>
        <td style="white-space:nowrap">
          ${isChild ? `<span class="cp-tree-branch">└</span>` : ""}
          <span class="cp-member-no">${esc(m.loginId)}</span>
        </td>
        <td>${namePhoneHtml(m.name, m.phone)}</td>
        <td><strong>${esc(m.partnerName || "-")}</strong></td>
        <td>
          <div style="font-size:12.5px;font-weight:600;color:var(--ink)">${esc(m.productName || "-")}</div>
          <small style="color:var(--muted)">가입: ${esc(m.enrolledAt || "-")}</small>
        </td>
        <td>${targetCellHtml(m.careTargetType, m.careTargetRelation, m.careTargetName, m.careTargetPhone, m.name)}</td>
        <td style="white-space:nowrap"><small>${esc(m.serviceStartDate || "-")} ~<br>${esc(m.serviceEndDate || "-")}</small></td>
        <td>${memberStatusBadge(m.status)}</td>
        <td>${renderServiceStatusCell(m)}</td>
        <td style="white-space:nowrap">
          <small style="color:var(--muted)">등록 ${fmtDate(m.createdAt)}</small><br>
          <small style="color:${m.updatedAt && m.updatedAt > m.createdAt ? "#004650;font-weight:600" : "var(--muted)"}">수정 ${fmtDate(m.updatedAt || m.createdAt)}</small>
        </td>
        <td style="white-space:nowrap">
          <button type="button" class="btn btn-secondary btn-sm" data-edit-member="${esc(m._id)}">수정</button>
          <button type="button" class="btn btn-danger btn-sm" data-del-member="${esc(m._id)}">삭제</button>
        </td>
      `;
    };

    const getFilteredMembers = () => {
      const bounds = getDateRangeBounds(
        memberFilterState.datePreset,
        memberFilterState.startDate,
        memberFilterState.endDate
      );
      return allMembers.filter((m) => {
        if (memberFilterState.productName !== "all" && m.productName !== memberFilterState.productName) {
          return false;
        }
        if (memberFilterState.serviceState !== "all") {
          const st = getOverallStateClient(m.accountSummary);
          if (st !== memberFilterState.serviceState) return false;
        }
        if (bounds) {
          const dateVal = memberFilterState.dateBasis === "enrolledAt" ? m.enrolledAt : m.createdAt;
          if (!isDateInRange(dateVal, bounds)) return false;
        }
        return true;
      });
    };

    const buildGroups = (list) => {
      const map = new Map();
      for (const m of list) {
        const key = m.personKey || makePersonKeyClient(m.name, m.phone, m.loginId);
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(m);
      }
      const groups = Array.from(map.entries()).map(([key, items]) => {
        items.sort((a, b) =>
          compareRecentActivity(a, b) ||
          compareSortVals(
            getMemberSortValue(a, memberFilterState.sortKey),
            getMemberSortValue(b, memberFilterState.sortKey),
            memberFilterState.sortDir
          ) || String(a.loginId || "").localeCompare(String(b.loginId || ""), "ko")
        );
        let completed = 0;
        let inProgress = 0;
        let applying = 0;
        let cancelled = 0;
        let empty = 0;
        let valid = 0;
        for (const it of items) {
          if (it.status === "유효") valid++;
          const st = getOverallStateClient(it.accountSummary);
          if (st === "completed") completed++;
          else if (st === "in_progress") inProgress++;
          else if (st === "applying") applying++;
          else if (st === "cancelled") cancelled++;
          else empty++;
        }
        const rep = items[0];
        const partnerNames = Array.from(new Set(items.map((x) => x.partnerName).filter(Boolean)));
        const groupActivity = getGroupActivity(items);
        return {
          key,
          name: rep.name,
          phone: rep.phone,
          partnerNames,
          items,
          valid,
          completed,
          inProgress,
          applying,
          cancelled,
          empty,
          groupActivity,
          repSortVal: getMemberSortValue(rep, memberFilterState.sortKey),
        };
      });
      groups.sort(
        (a, b) =>
          (b.groupActivity.rank - a.groupActivity.rank) ||
          (b.groupActivity.rank === 1 ? b.groupActivity.activityAt - a.groupActivity.activityAt : 0) ||
          compareSortVals(a.repSortVal, b.repSortVal, memberFilterState.sortDir) ||
          String(a.name || "").localeCompare(String(b.name || ""), "ko")
      );
      return groups;
    };

    const updateBulkBtn = () => {
      const btn = container.querySelector("#bulkDeleteMembersBtn");
      if (btn) {
        btn.disabled = selectedIds.size === 0;
        btn.textContent = `선택 삭제 (${selectedIds.size})`;
      }
    };

    // Member Detail Modal (Tabbed: 기본·대상자 / 보유 구좌 현황 / 신청·이용 이력)
    const openMemberDetailModal = (m, initialTab = "info") => {
      const ps = m.personSummary || { totalAccounts: 1, usedAccounts: 0, applyingAccounts: 0, noneAccounts: 0, accounts: [] };
      const allAccounts = ps.accounts && ps.accounts.length ? ps.accounts : [
        {
          _id: m._id,
          loginId: m.loginId,
          productName: m.productName,
          partnerName: m.partnerName,
          status: m.status,
          serviceStartDate: m.serviceStartDate,
          serviceEndDate: m.serviceEndDate,
          careTargetType: m.careTargetType,
          careTargetRelation: m.careTargetRelation,
          careTargetName: m.careTargetName || m.name,
          careTargetPhone: m.careTargetPhone || m.phone,
          serviceState: m.accountSummary?.serviceState || "none",
          serviceStateLabel: m.accountSummary?.serviceStateLabel || "미신청",
          careState: m.accountSummary?.careState || "none",
          otherState: m.accountSummary?.otherState || "none",
          appTotal: m.accountSummary?.appTotal || 0,
          usageCount: m.accountSummary?.usageCount || 0,
          recentApps: m.accountSummary?.recentApps || [],
          recentUsages: m.accountSummary?.recentUsages || [],
        },
      ];
      let activeTab = initialTab;
      let historyScope = "current"; // "current" | "all"

      const renderDetail = () => {
        const curApps = m.accountSummary?.recentApps || [];
        const curUsages = m.accountSummary?.recentUsages || [];
        const shownApps =
          historyScope === "all"
            ? allAccounts
                .flatMap((acc) => (acc.recentApps || []).map((a) => ({ ...a, loginId: acc.loginId, target: acc.careTargetName || acc.name })))
                .sort((a, b) => b.createdAt - a.createdAt)
            : curApps.map((a) => ({ ...a, loginId: m.loginId, target: m.careTargetName || m.name }));
        const shownUsages =
          historyScope === "all"
            ? allAccounts
                .flatMap((acc) => (acc.recentUsages || []).map((u) => ({ ...u, loginId: acc.loginId })))
                .sort((a, b) => String(b.usageDate || "").localeCompare(String(a.usageDate || "")) || b.createdAt - a.createdAt)
            : curUsages.map((u) => ({ ...u, loginId: m.loginId }));

        ctx.openModal(
          `회원 상세 정보 — ${m.name} (${m.loginId})`,
          `
          <div style="display:grid;gap:14px">
            <div style="background:linear-gradient(135deg,#004650 0%,#0f626e 100%);color:#fff;border-radius:16px;padding:18px 20px;display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap">
              <div>
                <div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;flex-wrap:wrap">
                  <span style="padding:3px 9px;border-radius:999px;background:rgba(255,255,255,.16);font-size:11px;font-weight:700">${esc(m.partnerName)}</span>
                  <span style="padding:3px 9px;border-radius:999px;background:rgba(255,255,255,.22);font-family:ui-monospace,monospace;font-size:11px;font-weight:700">${esc(m.loginId)}</span>
                  ${memberStatusBadge(m.status)}
                </div>
                <h4 style="margin:0;font-size:20px;font-weight:750">${esc(m.name)} <span style="font-size:13px;font-weight:500;opacity:.85">· ${esc(m.phone)}</span></h4>
                <div class="cp-hero-kpi-strip">
                  <span class="cp-hero-kpi">총 보유 ${ps.totalAccounts}구좌</span>
                  <span class="cp-hero-kpi is-used">사용·완료 ${ps.usedAccounts || 0}</span>
                  <span class="cp-hero-kpi is-applying">신청중 ${ps.applyingAccounts || 0}</span>
                  <span class="cp-hero-kpi">미신청 ${ps.noneAccounts || 0}</span>
                </div>
              </div>
              <button type="button" class="btn btn-sm" id="detailToEditBtn" style="background:#fff;color:#004650;font-weight:700;border-radius:999px;padding:8px 15px">정보 수정하기 ✎</button>
            </div>

            <div class="cp-modal-tabs">
              <button type="button" class="cp-modal-tab ${activeTab === "info" ? "is-active" : ""}" data-mem-tab="info">기본 · 대상자 정보</button>
              <button type="button" class="cp-modal-tab ${activeTab === "accounts" ? "is-active" : ""}" data-mem-tab="accounts">보유 구좌 현황 (${allAccounts.length})</button>
              <button type="button" class="cp-modal-tab ${activeTab === "history" ? "is-active" : ""}" data-mem-tab="history">신청 · 이용 이력 (${curApps.length + curUsages.length})</button>
            </div>

            <div class="cp-modal-tabpanel" ${activeTab === "info" ? "" : "hidden"} style="display:grid;gap:12px">
              <div class="modal-section-card" style="margin-bottom:0">
                <div class="modal-section-title"><span class="modal-section-num">01</span>회원 기본 정보</div>
                <div class="form-grid-2" style="font-size:13px;color:#2c3f37">
                  <div><span style="color:#73847a;display:block;font-size:11.5px">회원번호</span><span class="cp-member-no">${esc(m.loginId)}</span></div>
                  <div><span style="color:#73847a;display:block;font-size:11.5px">연락처</span><strong>${esc(m.phone || "-")}</strong></div>
                  <div><span style="color:#73847a;display:block;font-size:11.5px">이메일</span><strong>${esc(m.email || "미등록")}</strong></div>
                  <div><span style="color:#73847a;display:block;font-size:11.5px">서비스 신청/사용</span>${renderServiceStatusCell(m)}</div>
                  <div style="grid-column:1 / -1"><span style="color:#73847a;display:block;font-size:11.5px">주소</span><strong>${esc(m.address || "미등록")}</strong></div>
                </div>
              </div>

              <div class="modal-section-card" style="margin-bottom:0">
                <div class="modal-section-title"><span class="modal-section-num">02</span>제휴상품 · 이용 기간</div>
                <div class="form-grid-2" style="font-size:13px;color:#2c3f37">
                  <div><span style="color:#73847a;display:block;font-size:11.5px">제휴상품명</span><strong>${esc(m.productName || "-")}</strong></div>
                  <div><span style="color:#73847a;display:block;font-size:11.5px">가입일</span><strong>${esc(m.enrolledAt || "-")}</strong></div>
                  <div><span style="color:#73847a;display:block;font-size:11.5px">서비스 이용 범위</span><strong>${esc(m.serviceScope || "-")}</strong></div>
                  <div><span style="color:#73847a;display:block;font-size:11.5px">적용일 ~ 종료일</span><strong>${esc(m.serviceStartDate || "-")} ~ ${esc(m.serviceEndDate || "-")}</strong></div>
                </div>
              </div>

              <div class="form-grid-2">
                <div class="modal-section-card" style="margin-bottom:0">
                  <div class="modal-section-title"><span class="modal-section-num">03</span>간병 대상자 (이 구좌)</div>
                  <div style="display:grid;gap:6px;font-size:13px;color:#2c3f37">
                    <div><span style="color:#73847a">구분 / 관계:</span> <strong>${esc(m.careTargetType || "본인")}${m.careTargetRelation && m.careTargetRelation !== "본인" ? ` (${esc(m.careTargetRelation)})` : ""}</strong></div>
                    <div><span style="color:#73847a">성함:</span> <strong>${esc(m.careTargetName || m.name)}</strong></div>
                    <div><span style="color:#73847a">연락처:</span> <strong>${esc(m.careTargetPhone || m.phone)}</strong></div>
                  </div>
                </div>

                <div class="modal-section-card" style="margin-bottom:0">
                  <div class="modal-section-title"><span class="modal-section-num">04</span>가족 1인 정보</div>
                  <div style="display:grid;gap:6px;font-size:13px;color:#2c3f37">
                    <div><span style="color:#73847a">관계:</span> <strong>${esc(m.familyRelation || "미등록")}</strong></div>
                    <div><span style="color:#73847a">성함:</span> <strong>${esc(m.familyName || "미등록")}</strong></div>
                    <div><span style="color:#73847a">연락처:</span> <strong>${esc(m.familyPhone || "-")}</strong></div>
                  </div>
                </div>
              </div>

              ${
                m.memo
                  ? `<div class="modal-section-card" style="margin-bottom:0">
                      <div class="modal-section-title"><span class="modal-section-num">05</span>관리자 메모</div>
                      <div style="font-size:13px;color:#3b4d44;white-space:pre-line">${esc(m.memo)}</div>
                    </div>`
                  : ""
              }
            </div>

            <div class="cp-modal-tabpanel" ${activeTab === "accounts" ? "" : "hidden"} style="display:grid;gap:10px">
              ${allAccounts
                .map((acc) => {
                  const isCur = String(acc._id) === String(m._id);
                  const rel = acc.careTargetType === "직계가족" ? acc.careTargetRelation || "가족" : "본인";
                  return `
                    <div class="cp-account-card ${isCur ? "is-current" : ""}">
                      <div class="cp-account-card-head">
                        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                          <span class="cp-member-no">${esc(acc.loginId)}</span>
                          ${isCur ? `<span class="badge" style="background:#e65b9a;color:#fff;font-size:10.5px">현재 구좌</span>` : ""}
                          ${memberStatusBadge(acc.status)}
                          ${serviceStateBadge(acc.serviceState, acc.serviceStateLabel)}
                        </div>
                        ${
                          !isCur
                            ? `<button type="button" class="btn btn-secondary btn-sm" data-switch-member="${esc(acc._id)}">이 구좌 보기</button>`
                            : ""
                        }
                      </div>
                      <div class="cp-account-card-meta">
                        <div><span style="color:var(--muted)">제휴상품:</span> <strong>${esc(acc.productName || "-")}</strong></div>
                        <div><span style="color:var(--muted)">제휴사:</span> <strong>${esc(acc.partnerName || "-")}</strong></div>
                        <div><span style="color:var(--muted)">대상자:</span> <span class="cp-target-rel ${acc.careTargetType === "직계가족" ? "is-family" : ""}">${esc(rel)}</span><strong>${esc(acc.careTargetName || acc.name || "-")}</strong> ${acc.careTargetPhone ? `<small>(${esc(acc.careTargetPhone)})</small>` : ""}</div>
                        <div><span style="color:var(--muted)">이용기간:</span> ${esc(acc.serviceStartDate || "-")} ~ ${esc(acc.serviceEndDate || "-")}</div>
                      </div>
                      <div class="cp-chip-row" style="padding-top:6px;border-top:1px dashed #e1e8e6;justify-content:space-between;align-items:center">
                        ${renderThreeSlotToggles(acc, true)}
                        <small style="color:var(--muted)">신청 ${acc.appTotal || 0}건 · 사용 ${acc.usageCount || 0}일/회</small>
                      </div>
                    </div>
                  `;
                })
                .join("")}
            </div>

            <div class="cp-modal-tabpanel" ${activeTab === "history" ? "" : "hidden"} style="display:grid;gap:12px">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
                <div class="cp-view-seg">
                  <button type="button" class="cp-view-btn ${historyScope === "current" ? "is-active" : ""}" data-hist-scope="current">이 구좌 (${esc(m.loginId)})</button>
                  <button type="button" class="cp-view-btn ${historyScope === "all" ? "is-active" : ""}" data-hist-scope="all">전체 구좌 (${allAccounts.length})</button>
                </div>
                <small style="color:var(--muted)">신청 ${shownApps.length}건 · 이용기록 ${shownUsages.length}건</small>
              </div>

              <div class="modal-section-card" style="margin-bottom:0">
                <div class="modal-section-title"><span class="modal-section-num">A</span>서비스 신청 내역 (${shownApps.length}건)</div>
                ${
                  shownApps.length
                    ? `<div style="display:grid;gap:8px">
                        ${shownApps
                          .map(
                            (a) => `
                            <div style="padding:10px 12px;border-radius:9px;background:#f7faf9;border:1px solid #e3ebe8;font-size:12.5px">
                              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px">
                                <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap">
                                  ${serviceCategoryTag(a.isCareService)}
                                  <strong>${esc(a.serviceName)}</strong>
                                  <span class="cp-member-no" style="font-size:10.5px;padding:1px 6px">${esc(a.loginId)}</span>
                                </div>
                                ${appStatusBadge(a.status)}
                              </div>
                              <div style="color:#455b5e;font-size:12px">${esc(a.message || "")}</div>
                              <div style="color:var(--muted);font-size:11px;margin-top:4px">접수: ${fmtDateTime(a.createdAt)}${a.preferredDate ? ` · 희망일: ${esc(a.preferredDate)}` : ""}</div>
                            </div>`
                          )
                          .join("")}
                      </div>`
                    : `<div class="empty-box" style="padding:20px">서비스 신청 내역이 없습니다.</div>`
                }
              </div>

              <div class="modal-section-card" style="margin-bottom:0">
                <div class="modal-section-title"><span class="modal-section-num">B</span>실제 이용 기록 (${shownUsages.length}건)</div>
                ${
                  shownUsages.length
                    ? `<div style="display:grid;gap:8px">
                        ${shownUsages
                          .map(
                            (u) => `
                            <div style="padding:9px 12px;border-radius:9px;background:#f6fbf9;border:1px solid #d5ece3;font-size:12.5px;display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap">
                              <div>
                                ${serviceCategoryTag(u.isCareService)}
                                <strong>${esc(u.serviceName)}</strong>
                                <span class="cp-member-no" style="font-size:10.5px;padding:1px 6px;margin-left:4px">${esc(u.loginId)}</span>
                                ${u.note ? `<div style="font-size:11.5px;color:#455b5e;margin-top:2px">${esc(u.note)}</div>` : ""}
                              </div>
                              <div style="text-align:right;white-space:nowrap">
                                <strong style="color:#007b66">${esc(u.usageCount)}회/일</strong>
                                <div style="font-size:11px;color:var(--muted)">${esc(u.usageDate || "-")}</div>
                              </div>
                            </div>`
                          )
                          .join("")}
                      </div>`
                    : `<div class="empty-box" style="padding:20px">등록된 서비스 이용 기록이 없습니다.</div>`
                }
              </div>
            </div>

            <div style="display:flex;justify-content:flex-end;gap:8px;padding-top:4px">
              <button type="button" class="btn btn-secondary" id="closeMemDetailBtn">닫기</button>
            </div>
          </div>
          `
        );
        document.getElementById("closeMemDetailBtn")?.addEventListener("click", ctx.closeModal);
        document.getElementById("detailToEditBtn")?.addEventListener("click", () => {
          openMemberModal(m);
        });
        document.querySelectorAll("[data-mem-tab]").forEach((b) => {
          b.addEventListener("click", () => {
            activeTab = b.dataset.memTab;
            renderDetail();
          });
        });
        document.querySelectorAll("[data-hist-scope]").forEach((b) => {
          b.addEventListener("click", () => {
            historyScope = b.dataset.histScope;
            renderDetail();
          });
        });
        document.querySelectorAll("[data-switch-member]").forEach((b) => {
          b.addEventListener("click", () => {
            const target = allMembers.find((x) => String(x._id) === b.dataset.switchMember);
            if (target) openMemberDetailModal(target, "info");
          });
        });
      };

      renderDetail();
    };

    // Single Member Form Modal (Refined Sectioned Cards)
    const openMemberModal = (member = null) => {
      const defaultProduct =
        serviceType === "careplus" ? "케어PLUS 3 (LITE)" : "라이프케어 160";
      const defaultScope =
        serviceType === "careplus"
          ? "전문 간병인 지원 + 건강관리 2종"
          : "간병·병원 동행·가사 지원·스마트 홈케어";

      ctx.openModal(
        member ? `회원 정보 수정 — ${member.name}` : `${serviceLabel(serviceType)} 회원 개별 등록`,
        `
        <form id="memberEditForm">
          <div class="modal-section-card">
            <div class="modal-section-title"><span class="modal-section-num">01</span>소속 및 기본 회원 정보</div>
            ${
              ctx.role === "admin"
                ? `<div class="form-grid-2">
                    <label class="field">
                      <span>소속 제휴사 선택</span>
                      <select name="partnerId">
                        <option value="">직접 입력 / 미지정</option>
                        ${partners
                          .map(
                            (p) =>
                              `<option value="${esc(p._id)}" ${member?.partnerId === p._id ? "selected" : ""}>${esc(p.name)}</option>`
                          )
                          .join("")}
                      </select>
                    </label>
                    <label class="field">
                      <span>제휴사명 (직접 입력 시)</span>
                      <input name="partnerName" value="${esc(member?.partnerName || "")}" placeholder="제휴사 선택 시 자동 반영" />
                    </label>
                  </div>`
                : `<div class="field"><span>소속 제휴사</span><input value="${esc(partners[0]?.name || "")}" disabled /></div>`
            }
            <div class="form-grid-2">
              <label class="field">
                <span>회원번호 *</span>
                <input name="loginId" required autocomplete="off" value="${esc(member?.loginId || "")}" placeholder="예: M20260001" />
              </label>
              <label class="field">
                <span>비밀번호 ${member ? "(변경 시 입력)" : "(미입력 시 휴대폰 뒷4자리)"}</span>
                <input name="password" type="password" autocomplete="new-password" placeholder="${member ? "비워두면 유지" : "초기 비밀번호"}" />
              </label>
            </div>
            <div class="form-grid-2">
              <label class="field">
                <span>회원명 *</span>
                <input name="name" required value="${esc(member?.name || "")}" />
              </label>
              <label class="field">
                <span>연락처 *</span>
                <input name="phone" type="tel" inputmode="numeric" maxlength="13" required value="${esc(member?.phone || "")}" placeholder="010-0000-0000" />
              </label>
            </div>
            <div class="form-grid-2">
              <label class="field" style="margin-bottom:0">
                <span>이메일</span>
                <input name="email" type="email" value="${esc(member?.email || "")}" />
              </label>
              <label class="field" style="margin-bottom:0">
                <span>현재 유효상태 *</span>
                <select name="status">
                  <option value="유효" ${(!member || member.status === "유효") ? "selected" : ""}>유효</option>
                  <option value="중지" ${member?.status === "중지" ? "selected" : ""}>중지</option>
                  <option value="종료" ${member?.status === "종료" ? "selected" : ""}>종료</option>
                </select>
              </label>
            </div>
          </div>

          <div class="modal-section-card">
            <div class="modal-section-title"><span class="modal-section-num">02</span>제휴상품 및 서비스 이용 기간</div>
            <div class="form-grid-2">
              <label class="field">
                <span>제휴상품명 *</span>
                <select name="productName" id="memberProductSel" required>
                  ${
                    serviceType === "careplus"
                      ? ["케어PLUS 3 (LITE)"]
                          .map(
                            (opt) =>
                              `<option value="${esc(opt)}" selected>${esc(opt)}</option>`
                          )
                          .join("")
                      : ["라이프케어 160", "라이프케어 320"]
                          .map(
                            (opt) =>
                              `<option value="${esc(opt)}" ${(member?.productName || defaultProduct) === opt ? "selected" : ""}>${esc(opt)}</option>`
                          )
                          .join("")
                  }
                </select>
              </label>
              <label class="field">
                <span>서비스 이용 범위 *</span>
                <input name="serviceScope" id="memberServiceScopeInput" required value="${esc(member?.serviceScope || defaultScope)}" />
              </label>
            </div>
            <div class="form-grid-2" style="margin-bottom:10px">
              <label class="field" style="margin-bottom:0">
                <span>적용시점 (가입일 기준 자동계산)</span>
                <select id="memberApplyOffsetSel">
                  ${member ? `<option value="" selected>직접 입력 (기존 값 유지)</option>` : ""}
                  <option value="immediate">즉시</option>
                  <option value="next_month">익월 (다음달 1일)</option>
                  <option value="3m">3개월</option>
                  <option value="6m" ${!member ? "selected" : ""}>6개월 (기본)</option>
                  <option value="1y">1년</option>
                </select>
              </label>
              <label class="field" style="margin-bottom:0">
                <span>적용기간 (적용일 기준 자동계산)</span>
                <select id="memberApplyDurationSel">
                  ${member ? `<option value="" selected>직접 입력 (기존 값 유지)</option>` : ""}
                  <option value="1">1년</option>
                  <option value="2" ${!member ? "selected" : ""}>2년 (기본)</option>
                  <option value="3">3년</option>
                  <option value="4">4년</option>
                  <option value="5">5년</option>
                </select>
              </label>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px">
              <label class="field" style="margin-bottom:0">
                <span>가입일 *</span>
                <input name="enrolledAt" id="memberEnrolledAtInput" type="date" required value="${esc(member?.enrolledAt || todayStr())}" />
              </label>
              <label class="field" style="margin-bottom:0">
                <span>서비스 적용일 *</span>
                <input name="serviceStartDate" id="memberServiceStartInput" type="date" required value="${esc(member?.serviceStartDate || todayStr())}" />
              </label>
              <label class="field" style="margin-bottom:0">
                <span>서비스 종료일 *</span>
                <input name="serviceEndDate" id="memberServiceEndInput" type="date" required value="${esc(member?.serviceEndDate || nextYearStr())}" />
              </label>
            </div>
          </div>

          <div class="modal-section-card">
            <div class="modal-section-title"><span class="modal-section-num">03</span>간병 대상자 정보</div>
            <div class="form-grid-2">
              <label class="field">
                <span>대상자 구분 *</span>
                <select name="careTargetType" id="careTargetTypeSel">
                  <option value="본인" ${(!member?.careTargetType || member.careTargetType === "본인") ? "selected" : ""}>본인</option>
                  <option value="직계가족" ${member?.careTargetType === "직계가족" ? "selected" : ""}>직계가족</option>
                </select>
              </label>
              <label class="field">
                <span>대상자 관계</span>
                <select name="careTargetRelation" id="careTargetRelationSel" ${(!member?.careTargetType || member.careTargetType === "본인") ? "disabled" : ""}>
                  ${
                    (!member?.careTargetType || member.careTargetType === "본인")
                      ? `<option value="본인" selected>본인</option>`
                      : ["배우자", "부", "모", "자녀", "배우자의 부", "배우자의 모", "조부", "조모", "기타 직계가족"]
                          .map((r) => `<option value="${r}" ${member?.careTargetRelation === r ? "selected" : ""}>${r}</option>`)
                          .join("")
                  }
                </select>
              </label>
            </div>
            <div class="form-grid-2">
              <label class="field" style="margin-bottom:0">
                <span>간병 대상자명 *</span>
                <input name="careTargetName" id="careTargetNameInput" required value="${esc(member?.careTargetName || member?.name || "")}" placeholder="대상자 성함" />
              </label>
              <label class="field" style="margin-bottom:0">
                <span>간병 대상자 연락처 *</span>
                <input name="careTargetPhone" id="careTargetPhoneInput" type="tel" inputmode="numeric" maxlength="13" required value="${esc(member?.careTargetPhone || member?.phone || "")}" placeholder="010-0000-0000" />
              </label>
            </div>
          </div>

          <div class="modal-section-card">
            <div class="modal-section-title"><span class="modal-section-num">04</span>가족 1인 정보 및 메모</div>
            <div style="display:grid;grid-template-columns:1fr 1fr 1.1fr;gap:10px;margin-bottom:12px">
              <label class="field" style="margin-bottom:0">
                <span>가족 관계</span>
                <select name="familyRelation">
                  <option value="">선택 안함</option>
                  ${["배우자", "부", "모", "자녀", "형제·자매", "배우자의 부", "배우자의 모", "기타"]
                    .map((r) => `<option value="${r}" ${member?.familyRelation === r ? "selected" : ""}>${r}</option>`)
                    .join("")}
                </select>
              </label>
              <label class="field" style="margin-bottom:0">
                <span>가족 성함</span>
                <input name="familyName" value="${esc(member?.familyName || "")}" placeholder="가족 성함" />
              </label>
              <label class="field" style="margin-bottom:0">
                <span>가족 연락처</span>
                <input name="familyPhone" type="tel" inputmode="numeric" maxlength="13" value="${esc(member?.familyPhone || "")}" placeholder="010-0000-0000" />
              </label>
            </div>
            <label class="field" style="margin-bottom:0">
              <span>메모</span>
              <textarea name="memo" rows="4" placeholder="관리자 참고 메모" style="width:100%;min-height:105px;resize:vertical">${esc(member?.memo || "")}</textarea>
            </label>
          </div>

          <div style="display:flex;justify-content:flex-end;gap:8px;padding-top:4px">
            <button type="button" class="btn btn-secondary" id="cancelMemModal">취소</button>
            <button type="submit" class="btn btn-primary" style="padding:10px 22px">저장하기</button>
          </div>
        </form>
        `
      );

      const prodSel = document.getElementById("memberProductSel");
      const scopeInp = document.getElementById("memberServiceScopeInput");
      prodSel?.addEventListener("change", () => {
        if (serviceType === "careplus" && scopeInp) {
          scopeInp.value = "전문 간병인 지원 + 건강관리 2종";
        }
      });

      const partnerSel = document.querySelector('#memberEditForm select[name="partnerId"]');
      const partnerNameInp = document.querySelector('#memberEditForm input[name="partnerName"]');
      partnerSel?.addEventListener("change", () => {
        if (!partnerNameInp) return;
        const selected = partners.find((p) => p._id === partnerSel.value);
        if (selected) {
          partnerNameInp.value = selected.name;
        }
      });

      const addMonthsSafe = (dateStr, months) => {
        const m = String(dateStr || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (!m) return dateStr;
        const target = new Date(Number(m[1]), Number(m[2]) - 1 + months, 1);
        const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
        const dd = String(Math.min(Number(m[3]), lastDay)).padStart(2, "0");
        const mm = String(target.getMonth() + 1).padStart(2, "0");
        return `${target.getFullYear()}-${mm}-${dd}`;
      };
      const nextMonthFirstDay = (dateStr) => {
        const m = String(dateStr || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (!m) return dateStr;
        const target = new Date(Number(m[1]), Number(m[2]), 1);
        const mm = String(target.getMonth() + 1).padStart(2, "0");
        return `${target.getFullYear()}-${mm}-01`;
      };

      const offsetSel = document.getElementById("memberApplyOffsetSel");
      const durationSel = document.getElementById("memberApplyDurationSel");
      const enrolledInp = document.getElementById("memberEnrolledAtInput");
      const startInp = document.getElementById("memberServiceStartInput");
      const endInp = document.getElementById("memberServiceEndInput");

      const recalcDates = (updateStart = true) => {
        const enrolled = enrolledInp?.value;
        const offsetVal = offsetSel?.value;
        const durYears = Number(durationSel?.value || 0);

        if (updateStart && enrolled && offsetVal && startInp) {
          if (offsetVal === "immediate") startInp.value = enrolled;
          else if (offsetVal === "next_month") startInp.value = nextMonthFirstDay(enrolled);
          else if (offsetVal === "3m") startInp.value = addMonthsSafe(enrolled, 3);
          else if (offsetVal === "6m") startInp.value = addMonthsSafe(enrolled, 6);
          else if (offsetVal === "1y") startInp.value = addMonthsSafe(enrolled, 12);
        }

        const start = startInp?.value;
        if (start && durYears > 0 && endInp) {
          endInp.value = addMonthsSafe(start, durYears * 12);
        }
      };

      if (!member) {
        recalcDates(true);
      }
      enrolledInp?.addEventListener("change", () => recalcDates(true));
      offsetSel?.addEventListener("change", () => recalcDates(true));
      durationSel?.addEventListener("change", () => recalcDates(false));
      startInp?.addEventListener("change", () => recalcDates(false));

      const ctTypeSel = document.getElementById("careTargetTypeSel");
      const ctRelSel = document.getElementById("careTargetRelationSel");
      const ctNameInp = document.getElementById("careTargetNameInput");
      const ctPhoneInp = document.getElementById("careTargetPhoneInput");
      const memNameInp = document.querySelector('#memberEditForm input[name="name"]');
      const memPhoneInp = document.querySelector('#memberEditForm input[name="phone"]');

      const syncSelfCareTarget = (force = false) => {
        if (!ctTypeSel || ctTypeSel.value !== "본인") return;
        const memName = memNameInp?.value || "";
        const memPhone = memPhoneInp?.value || "";
        if (ctNameInp && (force || !ctNameInp.value)) ctNameInp.value = memName;
        if (ctPhoneInp && (force || !ctPhoneInp.value)) ctPhoneInp.value = memPhone;
      };

      ctTypeSel?.addEventListener("change", () => {
        if (ctTypeSel.value === "본인") {
          ctRelSel.innerHTML = `<option value="본인" selected>본인</option>`;
          ctRelSel.disabled = true;
          syncSelfCareTarget(true);
        } else {
          ctRelSel.disabled = false;
          ctRelSel.innerHTML = ["배우자", "부", "모", "자녀", "배우자의 부", "배우자의 모", "조부", "조모", "기타 직계가족"]
            .map((r) => `<option value="${r}">${r}</option>`)
            .join("");
        }
      });

      memNameInp?.addEventListener("input", () => syncSelfCareTarget(true));
      memPhoneInp?.addEventListener("input", () => syncSelfCareTarget(true));
      syncSelfCareTarget(false);

      document.getElementById("cancelMemModal")?.addEventListener("click", ctx.closeModal);
      document.getElementById("memberEditForm")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const pId = String(fd.get("partnerId") || "");
        const ctType = String(fd.get("careTargetType") || "본인");
        const ctRel = ctType === "본인" ? "본인" : String(fd.get("careTargetRelation") || "");
        try {
          await ctx.cm("memberships:saveMember", {
            ...authArgs,
            id: member?._id || undefined,
            serviceType,
            partnerId: pId || undefined,
            partnerName: String(fd.get("partnerName") || ""),
            loginId: String(fd.get("loginId") || ""),
            password: String(fd.get("password") || "") || undefined,
            name: String(fd.get("name") || ""),
            phone: String(fd.get("phone") || ""),
            email: String(fd.get("email") || ""),
            productName: String(fd.get("productName") || ""),
            enrolledAt: String(fd.get("enrolledAt") || ""),
            serviceScope: String(fd.get("serviceScope") || ""),
            serviceStartDate: String(fd.get("serviceStartDate") || ""),
            serviceEndDate: String(fd.get("serviceEndDate") || ""),
            status: String(fd.get("status") || "유효"),
            careTargetType: ctType,
            careTargetRelation: ctRel,
            careTargetName: String(fd.get("careTargetName") || ""),
            careTargetPhone: String(fd.get("careTargetPhone") || ""),
            familyRelation: String(fd.get("familyRelation") || ""),
            familyName: String(fd.get("familyName") || ""),
            familyPhone: String(fd.get("familyPhone") || ""),
            memo: String(fd.get("memo") || ""),
          });
          ctx.closeModal();
          ctx.showToast("회원 정보가 저장되었습니다.", "success");
          ctx.refreshBadges?.();
          renderMembersSection(container, ctx, serviceType);
        } catch (err) {
          ctx.showToast(err.message, "error");
        }
      });
    };

    const renderMembersUI = () => {
      const filtered = getFilteredMembers();
      const totalAccounts = filtered.length;
      const groups = buildGroups(filtered);
      const uniquePeople = groups.length;

      let countCompleted = 0;
      let countInProgress = 0;
      let countApplying = 0;
      let countCancelled = 0;
      let countEmpty = 0;
      for (const m of filtered) {
        const st = getOverallStateClient(m.accountSummary);
        if (st === "completed") countCompleted++;
        else if (st === "in_progress") countInProgress++;
        else if (st === "applying") countApplying++;
        else if (st === "cancelled") countCancelled++;
        else countEmpty++;
      }

      const isGrouped = memberFilterState.viewMode === "grouped";
      const isAll = memberFilterState.pageSize === "all";
      const totalUnits = isGrouped ? groups.length : filtered.length;
      const pageSizeNum = isAll ? Math.max(1, totalUnits) : Number(memberFilterState.pageSize || 20);
      const totalPages = isAll ? 1 : Math.max(1, Math.ceil(totalUnits / pageSizeNum));
      if (memberFilterState.page > totalPages) memberFilterState.page = totalPages;
      if (memberFilterState.page < 1) memberFilterState.page = 1;
      const startIdx = isAll ? 0 : (memberFilterState.page - 1) * pageSizeNum;

      const sortedFlat = [...filtered].sort(
        (a, b) =>
          compareRecentActivity(a, b) ||
          compareSortVals(
            getMemberSortValue(a, memberFilterState.sortKey),
            getMemberSortValue(b, memberFilterState.sortKey),
            memberFilterState.sortDir
          ) || String(a.loginId || "").localeCompare(String(b.loginId || ""), "ko")
      );

      const visibleGroups = isGrouped
        ? isAll
          ? groups
          : groups.slice(startIdx, startIdx + pageSizeNum)
        : [];
      const visibleFlat = !isGrouped
        ? isAll
          ? sortedFlat
          : sortedFlat.slice(startIdx, startIdx + pageSizeNum)
        : [];

      const theadHtml = `
        <tr>
          <th style="width:36px"><input type="checkbox" id="selectAllMembersChk" /></th>
          ${renderSortTh("회원번호", "loginId", memberFilterState.sortKey, memberFilterState.sortDir)}
          ${renderSortTh("이름 / 핸드폰", "name", memberFilterState.sortKey, memberFilterState.sortDir)}
          ${renderSortTh("제휴사", "partnerName", memberFilterState.sortKey, memberFilterState.sortDir)}
          ${renderSortTh("제휴상품명 / 가입일", "productName", memberFilterState.sortKey, memberFilterState.sortDir)}
          ${renderSortTh("대상자", "careTargetName", memberFilterState.sortKey, memberFilterState.sortDir)}
          ${renderSortTh("적용일 ~ 종료일", "serviceStartDate", memberFilterState.sortKey, memberFilterState.sortDir)}
          ${renderSortTh("유효상태", "status", memberFilterState.sortKey, memberFilterState.sortDir)}
          ${renderSortTh("간병 / 평상시 / 가족", "serviceState", memberFilterState.sortKey, memberFilterState.sortDir)}
          ${renderSortTh("등록 / 수정일", "createdAt", memberFilterState.sortKey, memberFilterState.sortDir)}
          <th>관리</th>
        </tr>
      `;

      let tbodyHtml = "";
      if (isGrouped) {
        if (visibleGroups.length === 0) {
          tbodyHtml = `<tr><td colspan="11" style="text-align:center;padding:32px;color:var(--muted)">조건에 맞는 회원이 없습니다.</td></tr>`;
        } else {
          tbodyHtml = visibleGroups
            .map((g) => {
              const collapsed = memberFilterState.collapsedGroups.has(g.key);
              const allGroupChecked = g.items.length > 0 && g.items.every((it) => selectedIds.has(it._id));
              const headerRow = `
                <tr class="cp-group-row ${collapsed ? "is-collapsed" : ""} ${activityClassFrom(g.groupActivity)}" title="${esc(activityTitleFrom(g.groupActivity))}" data-group-toggle="${esc(g.key)}">
                  <td><input type="checkbox" class="mem-group-chk" data-group-key="${esc(g.key)}" ${allGroupChecked ? "checked" : ""} title="이 회원의 모든 구좌 선택" /></td>
                  <td colspan="10">
                    <div class="cp-group-header-inner">
                      <div class="cp-group-left">
                        <button type="button" class="cp-group-toggle-btn" aria-label="접기/펼치기">▾</button>
                        ${namePhoneHtml(g.name, g.phone)}
                        <span class="cp-account-count-badge">총 ${g.items.length}구좌</span>
                        <span style="font-size:12px;color:var(--muted)">${esc(g.partnerNames.join(", ") || "-")} · 유효 ${g.valid}</span>
                      </div>
                      <div class="cp-group-right">
                        ${g.completed > 0 ? `<span class="cp-legend-item is-completed">완료 ${g.completed}</span>` : ""}
                        ${g.inProgress > 0 ? `<span class="cp-legend-item is-in_progress">진행중 ${g.inProgress}</span>` : ""}
                        ${g.applying > 0 ? `<span class="cp-legend-item is-applying">신청중 ${g.applying}</span>` : ""}
                        ${g.cancelled > 0 ? `<span class="cp-legend-item is-cancelled">취소 ${g.cancelled}</span>` : ""}
                        ${g.empty > 0 ? `<span class="cp-legend-item is-empty">비어있음 ${g.empty}</span>` : ""}
                      </div>
                    </div>
                  </td>
                </tr>
              `;
              const childRows = collapsed
                ? ""
                : g.items
                    .map(
                      (m) =>
                        `<tr class="cp-group-child ${rowActivityClass(m)}" title="${esc(rowActivityTitle(m))}" data-view-member="${esc(m._id)}" style="cursor:pointer">${renderMemberRowCells(m, true)}</tr>`
                    )
                    .join("");
              return headerRow + childRows;
            })
            .join("");
        }
      } else {
        tbodyHtml = visibleFlat.length
          ? visibleFlat
              .map(
                (m) =>
                  `<tr class="mem-row ${rowActivityClass(m)}" title="${esc(rowActivityTitle(m))}" data-view-member="${esc(m._id)}" style="cursor:pointer">${renderMemberRowCells(m, false)}</tr>`
              )
              .join("")
          : `<tr><td colspan="11" style="text-align:center;padding:32px;color:var(--muted)">조건에 맞는 회원이 없습니다.</td></tr>`;
      }

      container.innerHTML = `
        <div class="card">
          <div class="card-head">
            <div>
              <h3>${serviceLabel(serviceType)} · 회원관리 (${totalAccounts}구좌 · ${uniquePeople}명)</h3>
              <p>관리 기준은 <strong>회원번호</strong>입니다. 동일 회원이 여러 구좌를 가입해도 구좌별 대상자와 서비스 신청/사용 여부를 구분하여 관리합니다.</p>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button type="button" class="btn btn-secondary btn-sm" id="memberHistoryBtn">🕒 히스토리</button>
              <button type="button" class="btn btn-secondary btn-sm" id="exportMembersExcelBtn">📊 엑셀 다운로드</button>
              <button type="button" class="btn btn-secondary btn-sm" id="downloadTemplateBtn">📄 엑셀 양식</button>
              <button type="button" class="btn btn-secondary btn-sm" id="bulkUploadBtn">📥 엑셀 일괄 등록</button>
              <button type="button" class="btn btn-danger btn-sm" id="bulkDeleteMembersBtn" ${selectedIds.size === 0 ? "disabled" : ""}>선택 삭제 (${selectedIds.size})</button>
              <button type="button" class="btn btn-primary btn-sm" id="addMemberBtn">+ 개별 회원 등록</button>
            </div>
          </div>

          <div class="cp-filter-panel">
            ${renderDateFilterBarHtml("mem", memberFilterState, true)}
            <div class="cp-filter-row">
              ${
                ctx.role === "admin"
                  ? `<select id="memPartnerFilter" class="filter-select" style="min-width:140px">
                      <option value="all">전체 제휴사</option>
                      ${partners
                        .map(
                          (p) =>
                            `<option value="${esc(p._id)}" ${memberFilterState.partnerId === p._id ? "selected" : ""}>${esc(p.name)}</option>`
                        )
                        .join("")}
                    </select>`
                  : ""
              }
              <select id="memProductFilter" class="filter-select" style="min-width:160px">
                <option value="all" ${memberFilterState.productName === "all" ? "selected" : ""}>전체 제휴상품</option>
                ${productOptions
                  .map(
                    (pn) =>
                      `<option value="${esc(pn)}" ${memberFilterState.productName === pn ? "selected" : ""}>${esc(pn)}</option>`
                  )
                  .join("")}
              </select>
              <select id="memStatusFilter" class="filter-select" style="min-width:112px">
                <option value="all" ${memberFilterState.status === "all" ? "selected" : ""}>전체 유효상태</option>
                <option value="유효" ${memberFilterState.status === "유효" ? "selected" : ""}>유효</option>
                <option value="중지" ${memberFilterState.status === "중지" ? "selected" : ""}>중지</option>
                <option value="종료" ${memberFilterState.status === "종료" ? "selected" : ""}>종료</option>
              </select>
              <select id="memServiceStateFilter" class="filter-select" style="min-width:130px">
                <option value="all" ${memberFilterState.serviceState === "all" ? "selected" : ""}>전체 진행상태</option>
                <option value="applying" ${memberFilterState.serviceState === "applying" ? "selected" : ""}>신청중</option>
                <option value="in_progress" ${memberFilterState.serviceState === "in_progress" ? "selected" : ""}>진행중</option>
                <option value="completed" ${memberFilterState.serviceState === "completed" ? "selected" : ""}>완료</option>
                <option value="cancelled" ${memberFilterState.serviceState === "cancelled" ? "selected" : ""}>취소</option>
                <option value="empty" ${memberFilterState.serviceState === "empty" ? "selected" : ""}>비어있음</option>
              </select>
              <input id="memSearchInput" class="search-input" type="search" value="${esc(memberFilterState.search)}" placeholder="통합검색: 회원명, 회원번호, 연락처, 대상자명, 상품명..." />
              <select id="memPageSizeSelect" class="filter-select" style="min-width:118px">
                <option value="20" ${memberFilterState.pageSize === "20" ? "selected" : ""}>20개씩 보기</option>
                <option value="50" ${memberFilterState.pageSize === "50" ? "selected" : ""}>50개씩 보기</option>
                <option value="100" ${memberFilterState.pageSize === "100" ? "selected" : ""}>100개씩 보기</option>
                <option value="all" ${memberFilterState.pageSize === "all" ? "selected" : ""}>전체 보기</option>
              </select>
              <button type="button" class="btn btn-primary btn-sm" id="memFilterApplyBtn" style="height:36px">검색</button>
              <button type="button" class="btn btn-secondary btn-sm" id="memFilterResetBtn" style="height:36px">초기화</button>
            </div>
          </div>

          <div class="cp-view-bar">
            <div class="cp-summary-strip">
              <span class="cp-summary-pill">총 구좌 <b>${totalAccounts}</b></span>
              <span class="cp-summary-pill">회원 <b>${uniquePeople}명</b></span>
              <span class="cp-summary-pill is-applying">신청중 <b>${countApplying}</b></span>
              <span class="cp-summary-pill is-in_progress">진행중 <b>${countInProgress}</b></span>
              <span class="cp-summary-pill is-used">완료 <b>${countCompleted}</b></span>
              <span class="cp-summary-pill is-cancelled">취소 <b>${countCancelled}</b></span>
              <span class="cp-summary-pill is-none">비어있음 <b>${countEmpty}</b></span>
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              ${
                isGrouped && groups.length > 0
                  ? `<button type="button" class="btn btn-secondary btn-sm" id="memExpandAllBtn">전체 펼치기</button>
                     <button type="button" class="btn btn-secondary btn-sm" id="memCollapseAllBtn">전체 접기</button>`
                  : ""
              }
              <div class="cp-view-seg">
                <button type="button" class="cp-view-btn ${isGrouped ? "is-active" : ""}" data-mem-view="grouped">회원별 그룹</button>
                <button type="button" class="cp-view-btn ${!isGrouped ? "is-active" : ""}" data-mem-view="flat">구좌별 개별</button>
              </div>
            </div>
          </div>

          <div class="table-wrap">
            <table class="data-table">
              <thead>${theadHtml}</thead>
              <tbody>${tbodyHtml}</tbody>
            </table>
          </div>
          ${
            !isAll && totalUnits > 0
              ? `<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-top:14px;padding-top:12px;border-top:1px solid var(--border);font-size:12.5px;color:var(--muted)">
                  <span>${isGrouped ? `전체 ${uniquePeople}명 (${totalAccounts}구좌) 중 ${startIdx + 1}~${Math.min(startIdx + visibleGroups.length, uniquePeople)}명 표시` : `전체 ${totalAccounts}구좌 중 ${startIdx + 1}~${Math.min(startIdx + visibleFlat.length, totalAccounts)}구좌 표시`}</span>
                  <div style="display:flex;align-items:center;gap:6px">
                    <button type="button" class="btn btn-secondary btn-sm" id="memPrevPageBtn" ${memberFilterState.page <= 1 ? "disabled" : ""}>← 이전</button>
                    <span style="padding:0 8px;font-weight:700;color:var(--ink)">${memberFilterState.page} / ${totalPages}</span>
                    <button type="button" class="btn btn-secondary btn-sm" id="memNextPageBtn" ${memberFilterState.page >= totalPages ? "disabled" : ""}>다음 →</button>
                  </div>
                </div>`
              : ""
          }
        </div>
      `;

      // Bind Date Presets
      bindDateFilterBar(container, "mem", memberFilterState, renderMembersUI);

      // Server-side Filter refetch (partnerId, status, search)
      const applyServerFilter = () => {
        memberFilterState.partnerId = container.querySelector("#memPartnerFilter")?.value || "all";
        memberFilterState.status = container.querySelector("#memStatusFilter")?.value || "all";
        memberFilterState.search = container.querySelector("#memSearchInput")?.value || "";
        memberFilterState.page = 1;
        renderMembersSection(container, ctx, serviceType);
      };
      container.querySelector("#memPartnerFilter")?.addEventListener("change", applyServerFilter);
      container.querySelector("#memStatusFilter")?.addEventListener("change", applyServerFilter);
      container.querySelector("#memFilterApplyBtn")?.addEventListener("click", applyServerFilter);
      container.querySelector("#memSearchInput")?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") applyServerFilter();
      });

      // Instant client-side filters
      container.querySelector("#memProductFilter")?.addEventListener("change", (e) => {
        memberFilterState.productName = e.target.value;
        memberFilterState.page = 1;
        renderMembersUI();
      });
      container.querySelector("#memServiceStateFilter")?.addEventListener("change", (e) => {
        memberFilterState.serviceState = e.target.value;
        memberFilterState.page = 1;
        renderMembersUI();
      });
      container.querySelector("#memPageSizeSelect")?.addEventListener("change", (e) => {
        memberFilterState.pageSize = e.target.value;
        memberFilterState.page = 1;
        renderMembersUI();
      });
      container.querySelector("#memFilterResetBtn")?.addEventListener("click", () => {
        memberFilterState.partnerId = "all";
        memberFilterState.status = "all";
        memberFilterState.productName = "all";
        memberFilterState.serviceState = "all";
        memberFilterState.dateBasis = "createdAt";
        memberFilterState.datePreset = "all";
        memberFilterState.startDate = "";
        memberFilterState.endDate = "";
        memberFilterState.search = "";
        memberFilterState.page = 1;
        memberFilterState.sortKey = "createdAt";
        memberFilterState.sortDir = "desc";
        renderMembersSection(container, ctx, serviceType);
      });

      // Sorting Headers
      container.querySelectorAll("th[data-sort-key]").forEach((th) => {
        th.addEventListener("click", () => {
          const key = th.dataset.sortKey;
          if (memberFilterState.sortKey === key) {
            memberFilterState.sortDir = memberFilterState.sortDir === "asc" ? "desc" : "asc";
          } else {
            memberFilterState.sortKey = key;
            memberFilterState.sortDir = key === "createdAt" || key === "updatedAt" || key === "serviceState" ? "desc" : "asc";
          }
          renderMembersUI();
        });
      });

      // View mode & expand/collapse
      container.querySelectorAll("[data-mem-view]").forEach((btn) => {
        btn.addEventListener("click", () => {
          memberFilterState.viewMode = btn.dataset.memView;
          memberFilterState.page = 1;
          renderMembersUI();
        });
      });
      container.querySelector("#memExpandAllBtn")?.addEventListener("click", () => {
        memberFilterState.collapsedGroups.clear();
        renderMembersUI();
      });
      container.querySelector("#memCollapseAllBtn")?.addEventListener("click", () => {
        groups.forEach((g) => memberFilterState.collapsedGroups.add(g.key));
        renderMembersUI();
      });
      container.querySelectorAll("tr[data-group-toggle]").forEach((row) => {
        row.addEventListener("click", (e) => {
          if (e.target.closest("input")) return;
          const key = row.dataset.groupToggle;
          if (memberFilterState.collapsedGroups.has(key)) memberFilterState.collapsedGroups.delete(key);
          else memberFilterState.collapsedGroups.add(key);
          renderMembersUI();
        });
      });

      // Pagination
      container.querySelector("#memPrevPageBtn")?.addEventListener("click", () => {
        if (memberFilterState.page > 1) {
          memberFilterState.page--;
          renderMembersUI();
        }
      });
      container.querySelector("#memNextPageBtn")?.addEventListener("click", () => {
        if (memberFilterState.page < totalPages) {
          memberFilterState.page++;
          renderMembersUI();
        }
      });

      // Checkboxes
      const selectAll = container.querySelector("#selectAllMembersChk");
      const visibleIds = isGrouped
        ? visibleGroups.flatMap((g) => g.items.map((x) => x._id))
        : visibleFlat.map((x) => x._id);
      if (selectAll && visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id))) {
        selectAll.checked = true;
      }
      selectAll?.addEventListener("change", () => {
        if (selectAll.checked) visibleIds.forEach((id) => selectedIds.add(id));
        else visibleIds.forEach((id) => selectedIds.delete(id));
        container.querySelectorAll(".mem-row-chk, .mem-group-chk").forEach((c) => {
          c.checked = selectAll.checked;
        });
        updateBulkBtn();
      });
      container.querySelectorAll(".mem-group-chk").forEach((chk) => {
        chk.addEventListener("change", () => {
          const g = groups.find((x) => x.key === chk.dataset.groupKey);
          if (!g) return;
          g.items.forEach((it) => {
            if (chk.checked) selectedIds.add(it._id);
            else selectedIds.delete(it._id);
          });
          renderMembersUI();
        });
      });
      container.querySelectorAll(".mem-row-chk").forEach((chk) => {
        chk.addEventListener("change", () => {
          if (chk.checked) selectedIds.add(chk.value);
          else selectedIds.delete(chk.value);
          updateBulkBtn();
        });
      });

      // Bulk Delete
      container.querySelector("#bulkDeleteMembersBtn")?.addEventListener("click", async () => {
        if (selectedIds.size === 0) return;
        if (!confirm(`선택한 ${selectedIds.size}개 구좌(회원번호)를 정말 삭제하시겠습니까?`)) return;
        try {
          const res = await ctx.cm("memberships:deleteMembers", {
            ...authArgs,
            serviceType,
            ids: Array.from(selectedIds),
          });
          ctx.showToast(`${res.deleted}개 구좌가 삭제되었습니다.`, "success");
          ctx.refreshBadges?.();
          renderMembersSection(container, ctx, serviceType);
        } catch (err) {
          ctx.showToast(err.message, "error");
        }
      });

      // Member History Drawer
      container.querySelector("#memberHistoryBtn")?.addEventListener("click", async () => {
        let actionFilter = "all";
        const renderHistoryModal = async () => {
          ctx.openModal(
            `${serviceLabel(serviceType)} · 회원 등록/수정/삭제 히스토리`,
            `<div style="color:var(--muted);padding:20px;text-align:center">히스토리를 불러오는 중입니다...</div>`
          );
          try {
            const logs = await ctx.cq("memberships:listMemberHistory", {
              ...authArgs,
              serviceType,
              action: actionFilter,
            });
            const actionBadge = (act) => {
              if (act === "등록" || act === "일괄등록") return `<span class="badge status-completed">${esc(act)}</span>`;
              if (act === "수정") return `<span class="badge status-consulting">${esc(act)}</span>`;
              return `<span class="badge status-cancelled">${esc(act)}</span>`;
            };
            ctx.openModal(
              `${serviceLabel(serviceType)} · 회원 등록/수정/삭제 히스토리`,
              `
              <div style="display:grid;gap:14px">
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                  ${["all", "등록", "수정", "삭제"]
                    .map(
                      (f) =>
                        `<button type="button" class="btn btn-sm ${actionFilter === f ? "btn-primary" : "btn-secondary"}" data-hist-filter="${f}">${f === "all" ? "전체" : f}</button>`
                    )
                    .join("")}
                </div>
                <div style="display:grid;gap:10px">
                  ${
                    logs.length
                      ? logs
                          .map(
                            (l) => `
                            <div class="modal-section-card" style="margin-bottom:0;padding:14px 16px">
                              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;flex-wrap:wrap">
                                <div style="display:flex;align-items:center;gap:8px">
                                  ${actionBadge(l.action)}
                                  <strong style="font-size:13.5px;color:#1b312a">${esc(l.memberName)}</strong>
                                  <small style="color:var(--muted)">(${esc(l.loginId)} · ${esc(l.partnerName)})</small>
                                </div>
                                <small style="color:var(--muted)">${fmtDateTime(l.createdAt)} · ${esc(l.actorName)}</small>
                              </div>
                              <div style="font-size:12.5px;color:#33463d;line-height:1.6;background:#f7f9f6;padding:8px 11px;border-radius:8px">${esc(l.summary)}</div>
                            </div>`
                          )
                          .join("")
                      : `<div class="empty-box">기록된 히스토리가 없습니다.</div>`
                  }
                </div>
                <div style="display:flex;justify-content:flex-end">
                  <button type="button" class="btn btn-secondary" id="closeHistModalBtn">닫기</button>
                </div>
              </div>
              `
            );
            document.getElementById("closeHistModalBtn")?.addEventListener("click", ctx.closeModal);
            document.querySelectorAll("[data-hist-filter]").forEach((b) => {
              b.addEventListener("click", () => {
                actionFilter = b.dataset.histFilter;
                renderHistoryModal();
              });
            });
          } catch (err) {
            ctx.showToast(err.message, "error");
          }
        };
        renderHistoryModal();
      });

      // Template Download & Full Members Excel Export
      container.querySelector("#downloadTemplateBtn")?.addEventListener("click", () => {
        downloadTemplateExcel(serviceType);
      });
      container.querySelector("#exportMembersExcelBtn")?.addEventListener("click", () => {
        if (!filtered.length) {
          ctx.showToast("다운로드할 회원 데이터가 없습니다.", "error");
          return;
        }
        const headers = [
          "등록일시",
          "서비스 구분",
          "제휴사",
          "회원번호",
          "회원명",
          "연락처",
          "이메일",
          "제휴상품명",
          "가입일",
          "서비스 이용 범위",
          "서비스 적용일",
          "서비스 종료일",
          "현재 유효상태",
          "서비스 상태",
          "신청 건수",
          "사용 횟수/일",
          "간병",
          "평상시",
          "가족",
          "간병대상자 구분",
          "간병대상자 관계",
          "간병대상자명",
          "간병대상자 연락처",
          "가족1인 관계",
          "가족1인 성함",
          "가족1인 연락처",
          "메모",
        ];
        const rows = filtered.map((m) => {
          const s = m.accountSummary || {};
          const bk = deriveBucketsClient(s);
          const ov = getOverallStateClient(s);
          return [
            fmtDateTime(m.createdAt),
            serviceType === "careplus" ? "케어플러스" : "라이프케어",
            m.partnerName || "-",
            m.loginId || "",
            m.name || "",
            m.phone || "",
            m.email || "",
            m.productName || "",
            m.enrolledAt || "",
            m.serviceScope || "",
            m.serviceStartDate || "",
            m.serviceEndDate || "",
            m.status || "유효",
            BUCKET_STATE_LABEL[ov] || "비어있음",
            s.appTotal || 0,
            s.usageCount || 0,
            BUCKET_STATE_LABEL[bk.care.state] || "비어있음",
            BUCKET_STATE_LABEL[bk.normal.state] || "비어있음",
            BUCKET_STATE_LABEL[bk.family.state] || "비어있음",
            m.careTargetType || "본인",
            m.careTargetRelation || (m.careTargetType === "직계가족" ? "" : "본인"),
            m.careTargetName || m.name || "",
            m.careTargetPhone || m.phone || "",
            m.familyRelation || "",
            m.familyName || "",
            m.familyPhone || "",
            m.memo || "",
          ];
        });
        exportStyledExcel({
          filename: `${serviceType}_회원목록_${todayStr()}.xlsx`,
          sheetName: "회원목록",
          headers,
          rows,
          centerCols: [0, 1, 3, 4, 5, 8, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19],
        });
        ctx.showToast(`${filtered.length}개 구좌의 회원 정보를 엑셀로 다운로드했습니다.`, "success");
      });

      // Excel Bulk Upload Modal
      container.querySelector("#bulkUploadBtn")?.addEventListener("click", () => {
        let parsedRows = [];
        ctx.openModal(
          `${serviceLabel(serviceType)} · 엑셀 일괄 등록`,
          `
          <div style="display:grid;gap:14px">
            <p style="margin:0;font-size:13px;color:var(--muted)">
              엑셀(.xlsx, .xls) 또는 CSV 파일을 업로드하면 여러 회원을 한 번에 등록/업데이트합니다.
              <br>동일 회원번호가 이미 존재하면 정보가 업데이트됩니다.
            </p>
            <label class="field">
              <span>엑셀 / CSV 파일 선택 *</span>
              <input type="file" id="bulkExcelFile" accept=".xlsx,.xls,.csv" />
            </label>
            <div id="bulkPreviewArea" style="max-height:220px;overflow:auto;border:1px solid var(--border);border-radius:10px;padding:10px;font-size:12px;color:var(--muted)">
              파일을 선택하면 미리보기가 표시됩니다.
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center">
              <button type="button" class="btn btn-secondary btn-sm" id="bulkModalTemplateBtn">양식 다운로드</button>
              <div style="display:flex;gap:8px">
                <button type="button" class="btn btn-secondary" id="cancelBulkBtn">취소</button>
                <button type="button" class="btn btn-primary" id="confirmBulkImportBtn" disabled>일괄 등록 실행</button>
              </div>
            </div>
          </div>
          `
        );

        document.getElementById("cancelBulkBtn")?.addEventListener("click", ctx.closeModal);
        document.getElementById("bulkModalTemplateBtn")?.addEventListener("click", () => downloadTemplateExcel(serviceType));

        const fileInput = document.getElementById("bulkExcelFile");
        const previewEl = document.getElementById("bulkPreviewArea");
        const confirmBtn = document.getElementById("confirmBulkImportBtn");

        fileInput?.addEventListener("change", async () => {
          const f = fileInput.files?.[0];
          if (!f) return;
          try {
            const rawRows = await parseExcelOrCsvFile(f);
            parsedRows = rawRows.map((r) => mapExcelRow(r, serviceType)).filter((r) => r.loginId && r.name);
            if (parsedRows.length === 0) {
              previewEl.innerHTML = `<span style="color:var(--danger)">유효한 회원 데이터가 없습니다. (필수 열: 회원번호, 회원명)</span>`;
              confirmBtn.disabled = true;
              return;
            }
            previewEl.innerHTML = `
              <div style="margin-bottom:8px;font-weight:700;color:var(--text)">총 ${parsedRows.length}건 인식됨 (상위 5건 미리보기)</div>
              <table class="data-table" style="font-size:11px">
                <thead><tr><th>제휴사</th><th>회원번호</th><th>회원명</th><th>연락처</th><th>상품명</th><th>상태</th></tr></thead>
                <tbody>
                  ${parsedRows
                    .slice(0, 5)
                    .map(
                      (r) =>
                        `<tr><td>${esc(r.partnerName || "-")}</td><td>${esc(r.loginId)}</td><td>${esc(r.name)}</td><td>${esc(r.phone)}</td><td>${esc(r.productName)}</td><td>${esc(r.status)}</td></tr>`
                    )
                    .join("")}
                </tbody>
              </table>
            `;
            confirmBtn.disabled = false;
          } catch (err) {
            previewEl.innerHTML = `<span style="color:var(--danger)">파일 파싱 실패: ${esc(err.message)}</span>`;
            confirmBtn.disabled = true;
          }
        });

        confirmBtn?.addEventListener("click", async () => {
          if (!parsedRows.length) return;
          confirmBtn.disabled = true;
          confirmBtn.textContent = "등록 중...";
          try {
            const res = await ctx.cm("memberships:bulkImportMembers", {
              ...authArgs,
              serviceType,
              rows: parsedRows,
            });
            ctx.closeModal();
            ctx.showToast(`일괄 등록 완료 (신규 ${res.inserted}명, 수정 ${res.updated}명, 건너뜀 ${res.skipped}명)`, "success");
            ctx.refreshBadges?.();
            renderMembersSection(container, ctx, serviceType);
          } catch (err) {
            ctx.showToast(err.message, "error");
            confirmBtn.disabled = false;
            confirmBtn.textContent = "일괄 등록 실행";
          }
        });
      });

      container.querySelector("#addMemberBtn")?.addEventListener("click", () => openMemberModal(null));
      container.querySelectorAll("tr[data-view-member]").forEach((row) => {
        row.addEventListener("click", (e) => {
          if (e.target.closest("input, button, a")) return;
          const m = allMembers.find((x) => x._id === row.dataset.viewMember);
          if (m) openMemberDetailModal(m);
        });
      });
      container.querySelectorAll("[data-edit-member]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const m = allMembers.find((x) => x._id === btn.dataset.editMember);
          if (m) openMemberModal(m);
        });
      });
      container.querySelectorAll("[data-del-member]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          if (!confirm("정말 이 구좌(회원번호)를 삭제하시겠습니까?")) return;
          try {
            await ctx.cm("memberships:deleteMembers", {
              ...authArgs,
              serviceType,
              ids: [btn.dataset.delMember],
            });
            ctx.showToast("삭제되었습니다.", "success");
            ctx.refreshBadges?.();
            renderMembersSection(container, ctx, serviceType);
          } catch (err) {
            ctx.showToast(err.message, "error");
          }
        });
      });
    };

    renderMembersUI();
  }

  // ═══════════════════════════════════════════════════════
  // 3. SERVICE MANAGEMENT (제공 서비스 항목 관리 - 신청 화면 연동)
  // ═══════════════════════════════════════════════════════
  async function renderServicesSection(container, ctx, serviceType) {
    const authArgs = ctx.authArgs();
    const data = await ctx.cq("memberships:getServiceManagementData", {
      ...authArgs,
      serviceType,
    });
    const { catalog } = data;

    container.innerHTML = `
      <div class="card">
        <div class="card-head">
          <div>
            <h3>${serviceLabel(serviceType)} · 서비스관리 (${catalog.length}개 항목)</h3>
            <p>고객이 서비스 신청 시 선택할 수 있는 제공 서비스 항목을 추가·수정·삭제합니다.</p>
          </div>
          ${
            ctx.role === "admin"
              ? `<div style="display:flex;gap:8px;flex-wrap:wrap">
                  ${
                    catalog.length === 0
                      ? `<button type="button" class="btn btn-secondary btn-sm" id="seedCatalogBtn">기본 서비스 항목 불러오기</button>`
                      : ""
                  }
                  <button type="button" class="btn btn-primary btn-sm" id="addCatalogBtn">+ 서비스 항목 추가</button>
                </div>`
              : ""
          }
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>순서</th>
                <th>카테고리</th>
                <th>서비스명</th>
                <th>기본 한도 / 기준</th>
                <th>노출 상태</th>
                ${ctx.role === "admin" ? "<th>관리</th>" : ""}
              </tr>
            </thead>
            <tbody>
              ${
                catalog.length
                  ? [...catalog]
                      .sort((a, b) => compareRecentActivity(a, b) || (a.order || 0) - (b.order || 0))
                      .map(
                        (c) => `<tr class="${rowActivityClass(c)}" title="${esc(rowActivityTitle(c))}">
                          <td>${c.order}</td>
                          <td><span class="badge status-consulting">${esc(c.category)}</span></td>
                          <td><strong>${esc(c.name)}</strong><br><small style="color:var(--muted)">${esc(c.description || "")}</small></td>
                          <td>${esc(c.defaultLimit || "-")}</td>
                          <td>${c.isActive ? '<span class="badge status-completed">신청 가능</span>' : '<span class="badge status-cancelled">숨김</span>'}</td>
                          ${
                            ctx.role === "admin"
                              ? `<td style="white-space:nowrap">
                                  <button type="button" class="btn btn-secondary btn-sm" data-edit-cat="${esc(c._id)}">수정</button>
                                  <button type="button" class="btn btn-danger btn-sm" data-del-cat="${esc(c._id)}">삭제</button>
                                </td>`
                              : ""
                          }
                        </tr>`
                      )
                      .join("")
                  : `<tr><td colspan="${ctx.role === "admin" ? 6 : 5}" style="text-align:center;padding:32px;color:var(--muted)">등록된 서비스 항목이 없습니다. '${ctx.role === "admin" ? "기본 서비스 항목 불러오기" : "본사 관리자"}'를 통해 항목을 추가해 주세요.</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>
    `;

    // Catalog actions (admin)
    container.querySelector("#seedCatalogBtn")?.addEventListener("click", async () => {
      try {
        await ctx.cm("memberships:seedServiceCatalog", { token: ctx.token, serviceType });
        ctx.showToast("기본 서비스 항목이 등록되었습니다.", "success");
        renderServicesSection(container, ctx, serviceType);
      } catch (err) {
        ctx.showToast(err.message, "error");
      }
    });

    const openCatalogModal = (item = null) => {
      ctx.openModal(
        item ? "서비스 항목 수정" : "새 서비스 항목 추가",
        `
        <form id="catalogForm">
          <div class="form-grid-2">
            <label class="field">
              <span>서비스명 *</span>
              <input name="name" required value="${esc(item?.name || "")}" />
            </label>
            <label class="field">
              <span>카테고리 *</span>
              <input name="category" required value="${esc(item?.category || "")}" placeholder="예: 간병 지원, 건강관리" />
            </label>
          </div>
          <label class="field">
            <span>설명</span>
            <input name="description" value="${esc(item?.description || "")}" />
          </label>
          <div class="form-grid-2">
            <label class="field">
              <span>기본 이용 한도 / 기준</span>
              <input name="defaultLimit" value="${esc(item?.defaultLimit || "")}" placeholder="예: 연 2회 / 최장 15일" />
            </label>
            <label class="field">
              <span>정렬 순서</span>
              <input name="order" type="number" value="${esc(item?.order ?? catalog.length + 1)}" />
            </label>
          </div>
          <label style="display:flex;align-items:center;gap:8px;margin-top:8px">
            <input type="checkbox" name="isActive" ${(!item || item.isActive) ? "checked" : ""} /> 사용자 신청 화면에 노출
          </label>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px">
            <button type="button" class="btn btn-secondary" id="cancelCatModal">취소</button>
            <button type="submit" class="btn btn-primary">저장하기</button>
          </div>
        </form>
        `
      );
      document.getElementById("cancelCatModal")?.addEventListener("click", ctx.closeModal);
      document.getElementById("catalogForm")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        try {
          await ctx.cm("memberships:saveServiceCatalogItem", {
            token: ctx.token,
            id: item?._id || undefined,
            serviceType,
            name: String(fd.get("name") || ""),
            category: String(fd.get("category") || ""),
            description: String(fd.get("description") || ""),
            defaultLimit: String(fd.get("defaultLimit") || ""),
            order: Number(fd.get("order") || 1),
            isActive: Boolean(fd.get("isActive")),
          });
          ctx.closeModal();
          ctx.showToast("서비스 항목이 저장되었습니다.", "success");
          renderServicesSection(container, ctx, serviceType);
        } catch (err) {
          ctx.showToast(err.message, "error");
        }
      });
    };

    container.querySelector("#addCatalogBtn")?.addEventListener("click", () => openCatalogModal(null));
    container.querySelectorAll("[data-edit-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = catalog.find((x) => x._id === btn.dataset.editCat);
        if (item) openCatalogModal(item);
      });
    });
    container.querySelectorAll("[data-del-cat]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!confirm("이 서비스 항목을 삭제하시겠습니까?")) return;
        try {
          await ctx.cm("memberships:deleteServiceCatalogItem", { token: ctx.token, id: btn.dataset.delCat });
          ctx.showToast("삭제되었습니다.", "success");
          renderServicesSection(container, ctx, serviceType);
        } catch (err) {
          ctx.showToast(err.message, "error");
        }
      });
    });
  }

  // ═══════════════════════════════════════════════════════
  // 4. APPLICATIONS (서비스 신청 / 제휴사 신청 / 1:1 문의)
  // ═══════════════════════════════════════════════════════
  let appSubTab = "service"; // "service" | "partner" | "inquiry"
  const appFilterState = {
    datePreset: "all",
    startDate: "",
    endDate: "",
    serviceName: "all",
    status: "all",
    search: "",
    pageSize: "20",
    page: 1,
    sortKey: "createdAt",
    sortDir: "desc",
    viewMode: "grouped", // "grouped" | "flat"
    collapsedGroups: new Set(),
  };

  async function renderApplicationsSection(container, ctx, serviceType) {
    if (ctx.role === "partner" && appSubTab === "partner") appSubTab = "service";
    const authArgs = ctx.authArgs();
    const { items: rawItems, counts, pendingCounts = {}, serviceOptions: serverSvcOpts = [] } = await ctx.cq(
      "memberships:listApplications",
      {
        ...authArgs,
        serviceType,
        kind: appSubTab,
      }
    );

    // Ensure enriched fallback fields exist even if backend is mid-deploy
    const allItems = (rawItems || []).map((a) => {
      const snap = a.memberSnapshot || {};
      const loginId = a.memberLoginId || snap.loginId || "";
      const isCare =
        typeof a.isCareService === "boolean"
          ? a.isCareService
          : isCareServiceName(a.serviceName || a.title, a.serviceCategory);
      const pKey = a.personKey || makePersonKeyClient(a.applicantName, a.phone, loginId || a._id);
      return {
        ...a,
        memberLoginId: loginId,
        isCareService: isCare,
        personKey: pKey,
        memberCareTargetType: a.memberCareTargetType || snap.careTargetType || "본인",
        memberCareTargetRelation: a.memberCareTargetRelation || snap.careTargetRelation || "",
        memberCareTargetName: a.memberCareTargetName || snap.careTargetName || a.applicantName || "",
        memberCareTargetPhone: a.memberCareTargetPhone || snap.careTargetPhone || a.phone || "",
        memberProductName: a.memberProductName || snap.productName || "",
        memberUsageCount: Number(a.memberUsageCount || 0),
      };
    });

    // Build categorized service options for filter dropdown
    const svcOptMap = new Map();
    for (const opt of serverSvcOpts) {
      if (opt?.name) svcOptMap.set(opt.name, { name: opt.name, category: opt.category || "", isCare: Boolean(opt.isCare) });
    }
    for (const a of allItems) {
      if (a.kind !== "service") continue;
      const n = String(a.serviceName || a.title || "").trim();
      if (n && !svcOptMap.has(n)) {
        svcOptMap.set(n, { name: n, category: a.serviceCategory || "", isCare: a.isCareService });
      }
    }
    const careFilterOpts = Array.from(svcOptMap.values()).filter((o) => o.isCare);
    const otherFilterOpts = Array.from(svcOptMap.values()).filter((o) => !o.isCare);

    const newPill = (n) =>
      n > 0
        ? `<span style="display:inline-flex;align-items:center;justify-content:center;min-width:19px;height:19px;padding:0 5px;margin-left:4px;border-radius:999px;background:#cf5486;color:#fff;font-size:11px;font-weight:700;line-height:1;font-variant-numeric:tabular-nums;flex-shrink:0">${n}</span>`
        : "";

    const selectedSlotByAccount = new Map();

    const appUsageSummaryHtml = (a, activeSlotKey = "") => {
      if (a.kind !== "service") return appStatusBadge(a.status);
      if (a.accountSummary) return renderThreeSlotToggles(a.accountSummary, false, true, activeSlotKey);
      // Fallback when application is not linked to a member account
      const bKey = classifyBucketClient(a.serviceName || a.title, a.serviceCategory);
      const st = a.status === "완료" ? "completed" : a.status === "진행중" || a.status === "확인중" || a.status === "보류" ? "in_progress" : a.status === "취소" ? "cancelled" : "applying";
      const buckets = {
        care: { state: "empty", label: "비어있음", count: 0, usageCount: 0, serviceName: "" },
        normal: { state: "empty", label: "비어있음", count: 0, usageCount: 0, serviceName: "" },
        family: { state: "empty", label: "비어있음", count: 0, usageCount: 0, serviceName: "" },
      };
      buckets[bKey] = { state: st, label: BUCKET_STATE_LABEL[st], count: 1, usageCount: a.memberUsageCount || 0, serviceName: a.serviceName || "" };
      return renderThreeSlotToggles({ buckets }, false, true, activeSlotKey || bKey);
    };

    const consolidateServiceRows = (filteredList) => {
      const byRowKey = new Map();
      for (const a of filteredList) {
        const rowKey = a.memberLoginId ? `login:${a.memberLoginId}` : `app:${a._id}`;
        if (!byRowKey.has(rowKey)) byRowKey.set(rowKey, []);
        byRowKey.get(rowKey).push(a);
      }
      const rows = [];
      for (const [rowKey, matchedApps] of byRowKey.entries()) {
        matchedApps.sort((x, y) => y.createdAt - x.createdAt);
        const loginId = matchedApps[0].memberLoginId || "";
        // Gather ALL applications belonging to this memberNo so switching between care/normal/family always works
        const allAccountApps = loginId
          ? allItems
              .filter((x) => x.kind === "service" && x.memberLoginId === loginId)
              .sort((x, y) => y.createdAt - x.createdAt)
          : matchedApps;

        const bucketAppMap = { care: null, normal: null, family: null };
        for (const item of allAccountApps) {
          const bk = classifyBucketClient(item.serviceName || item.title, item.serviceCategory);
          if (!bucketAppMap[bk]) bucketAppMap[bk] = item;
        }
        const filledBuckets = BUCKET_META.map((m) => m.key).filter((k) => Boolean(bucketAppMap[k]));

        let activeSlot = selectedSlotByAccount.get(rowKey);
        if (!activeSlot || !bucketAppMap[activeSlot]) {
          activeSlot = classifyBucketClient(
            matchedApps[0].serviceName || matchedApps[0].title,
            matchedApps[0].serviceCategory
          );
          if (!bucketAppMap[activeSlot] && filledBuckets.length) {
            activeSlot = filledBuckets[0];
          }
        }
        const activeApp = bucketAppMap[activeSlot] || matchedApps[0];
        const anchorApp = matchedApps[0];
        const rowActivity = getGroupActivity(allAccountApps);
        rows.push({
          ...activeApp,
          _rowKey: rowKey,
          _activeSlot: activeSlot,
          _bucketAppMap: bucketAppMap,
          _filledBucketCount: filledBuckets.length,
          _accountAppCount: allAccountApps.length,
          _matchedAppCount: matchedApps.length,
          _allAccountAppIds: allAccountApps.map((x) => x._id).filter(Boolean),
          _sortAnchor: anchorApp,
          _activity: rowActivity,
          _latestCreatedAt: allAccountApps[0]?.createdAt || anchorApp.createdAt || activeApp.createdAt,
        });
      }
      return rows;
    };

    const getAppSortValue = (a, key) => {
      const anchor = a._sortAnchor || a;
      switch (key) {
        case "memberLoginId": return anchor.memberLoginId || a.memberLoginId || "";
        case "applicantName": return `${appSubTab === "partner" ? anchor.company || anchor.applicantName : anchor.applicantName || ""} ${anchor.phone || ""}`;
        case "partnerName": return anchor.partnerName || a.partnerName || "";
        case "serviceName": return anchor.serviceName || anchor.title || "";
        case "preferredDate": return anchor.preferredDate || "";
        case "accountCount": return anchor.personSummary?.totalAccounts || a.personSummary?.totalAccounts || 1;
        case "status": return anchor.status || "";
        case "createdAt":
        default: return a._latestCreatedAt || anchor.createdAt || a.createdAt || 0;
      }
    };

    const getFilteredApps = () => {
      const bounds = getDateRangeBounds(
        appFilterState.datePreset,
        appFilterState.startDate,
        appFilterState.endDate
      );
      const q = (appFilterState.search || "").trim().toLowerCase();
      return allItems.filter((a) => {
        if (bounds && !isDateInRange(a.createdAt, bounds)) return false;
        if (appSubTab === "service" && appFilterState.serviceName !== "all") {
          const svc = String(a.serviceName || a.title || "").trim();
          if (appFilterState.serviceName === "__care__") {
            if (!a.isCareService) return false;
          } else if (appFilterState.serviceName === "__other__") {
            if (a.isCareService) return false;
          } else if (svc !== appFilterState.serviceName) {
            return false;
          }
        }
        if (appFilterState.status !== "all" && normalizeAppStatus(a.status) !== appFilterState.status) {
          return false;
        }
        if (q) {
          const snap = a.memberSnapshot || {};
          const hay = [
            a.applicantName,
            a.phone,
            a.memberLoginId,
            a.partnerName,
            a.company,
            a.serviceName,
            a.title,
            a.message,
            a.adminReply,
            a.memberProductName,
            a.memberCareTargetName,
            snap.loginId,
            snap.productName,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
    };

    const buildAppGroups = (list) => {
      const map = new Map();
      for (const a of list) {
        const key = a.personKey;
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(a);
      }
      const groups = Array.from(map.entries()).map(([key, gItems]) => {
        gItems.sort(
          (a, b) =>
            compareRecentActivity(a, b) ||
            compareSortVals(
              getAppSortValue(a, appFilterState.sortKey),
              getAppSortValue(b, appFilterState.sortKey),
              appFilterState.sortDir
            ) || (b._latestCreatedAt || b.createdAt || 0) - (a._latestCreatedAt || a.createdAt || 0) ||
            String((a._sortAnchor || a).memberLoginId || "").localeCompare(String((b._sortAnchor || b).memberLoginId || ""))
        );
        const rep = gItems[0];
        const ps = rep.personSummary || null;
        const groupActivity = getGroupActivity(gItems);
        const appIdSet = new Set();
        const memberIdSet = new Set();
        for (const it of gItems) {
          if (Array.isArray(it._allAccountAppIds) && it._allAccountAppIds.length) {
            it._allAccountAppIds.forEach((id) => appIdSet.add(id));
          } else if (it._id) {
            appIdSet.add(it._id);
          }
          if (it.memberId) memberIdSet.add(it.memberId);
        }
        if (ps && Array.isArray(ps.accounts)) {
          ps.accounts.forEach((acc) => {
            if (acc && acc._id) memberIdSet.add(acc._id);
          });
        }
        return {
          key,
          name: rep.applicantName,
          phone: rep.phone,
          partnerName: rep.partnerName || "-",
          items: gItems,
          personSummary: ps,
          groupActivity,
          allAppIds: Array.from(appIdSet),
          allMemberIds: Array.from(memberIdSet),
          repSortVal: getAppSortValue(rep, appFilterState.sortKey),
        };
      });
      groups.sort(
        (a, b) =>
          (b.groupActivity.rank - a.groupActivity.rank) ||
          (b.groupActivity.rank === 1 ? b.groupActivity.activityAt - a.groupActivity.activityAt : 0) ||
          compareSortVals(a.repSortVal, b.repSortVal, appFilterState.sortDir) ||
          String(a.name || "").localeCompare(String(b.name || ""), "ko")
      );
      return groups;
    };

    const renderAccountMiniChips = (ps) => {
      if (!ps || !ps.accounts || !ps.accounts.length) return "";
      const accountChips = ps.accounts
        .map((acc) => {
          const rel = acc.careTargetType === "직계가족" ? acc.careTargetRelation || "가족" : "본인";
          return `
            <span class="cp-acc-matrix-chip" title="${esc(acc.productName || "")} · 대상자: ${esc(acc.careTargetName || acc.name)}">
              <span class="acc-id">${esc(acc.loginId)}</span>
              <span class="acc-rel">(${esc(rel)})</span>
              ${renderMiniThreeSlots(acc)}
            </span>
          `;
        })
        .join("");

      return `
        <div class="cp-acc-matrix-list">
          <span class="cp-account-count-badge">총 ${ps.totalAccounts}구좌</span>
          ${accountChips}
        </div>
      `;
    };

    // Open Tabbed Customer/Application Detail Modal
    const openAppDetailModal = (a, initialTab = "current") => {
      const snap = a.memberSnapshot || {};
      const isServiceApp = a.kind === "service";
      const ps = a.personSummary || null;
      const allAccounts = ps?.accounts || [];
      const curLoginId = a.memberLoginId || snap.loginId || "";
      let activeTab = initialTab;
      let historyScope = "all"; // "all" | "current"

      const renderDetail = () => {
        const shownApps = allAccounts
          .filter((acc) => historyScope === "all" || acc.loginId === curLoginId)
          .flatMap((acc) =>
            (acc.recentApps || []).map((x) => ({
              ...x,
              loginId: acc.loginId,
              target: acc.careTargetName || acc.name,
              targetRel: acc.careTargetType === "직계가족" ? acc.careTargetRelation || "가족" : "본인",
            }))
          )
          .sort((x, y) => y.createdAt - x.createdAt);

        const shownUsages = allAccounts
          .filter((acc) => historyScope === "all" || acc.loginId === curLoginId)
          .flatMap((acc) => (acc.recentUsages || []).map((u) => ({ ...u, loginId: acc.loginId })))
          .sort(
            (x, y) =>
              String(y.usageDate || "").localeCompare(String(x.usageDate || "")) || y.createdAt - x.createdAt
          );

        ctx.openModal(
          isServiceApp ? `고객 상세 카드 — ${a.applicantName}${curLoginId ? ` (${curLoginId})` : ""}` : `신청 상세 및 답변 처리`,
          `
          <div style="display:grid;gap:14px">
            <div style="background:linear-gradient(135deg,#004650 0%,#0f626e 100%);color:#fff;border-radius:16px;padding:18px 20px;display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap">
              <div>
                <div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;flex-wrap:wrap">
                  <span style="padding:3px 10px;border-radius:999px;background:rgba(255,255,255,.16);font-size:11px;font-weight:700">${esc(snap.partnerName || a.partnerName || a.company || "제휴 신청")}</span>
                  ${curLoginId ? `<span style="padding:3px 9px;border-radius:999px;background:rgba(255,255,255,.22);font-family:ui-monospace,monospace;font-size:11px;font-weight:700">${esc(curLoginId)}</span>` : ""}
                  ${appStatusBadge(a.status)}
                  ${isServiceApp && snap.status && snap.status !== "-" ? memberStatusBadge(snap.status) : ""}
                </div>
                <h4 style="margin:0;font-size:20px;font-weight:750;letter-spacing:-0.02em">${esc(isServiceApp ? a.applicantName : (a.company || a.applicantName))}</h4>
                <div style="font-size:12.5px;opacity:.85;margin-top:3px">${esc(a.phone)} · 접수 ${fmtDateTime(a.createdAt)}</div>
                ${
                  isServiceApp && ps
                    ? `<div class="cp-hero-kpi-strip">
                        <span class="cp-hero-kpi">총 가입 ${ps.totalAccounts}구좌</span>
                        <span class="cp-hero-kpi is-used">사용·완료 ${ps.usedAccounts || 0}</span>
                        <span class="cp-hero-kpi is-applying">신청중 ${ps.applyingAccounts || 0}</span>
                        <span class="cp-hero-kpi">미신청 ${ps.noneAccounts || 0}</span>
                      </div>`
                    : ""
                }
              </div>
              ${
                isServiceApp
                  ? `<div style="background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.22);border-radius:12px;padding:10px 14px;text-align:right">
                      <div style="font-size:10.5px;opacity:.8;letter-spacing:.05em;margin-bottom:2px">${a.isCareService ? "간병 서비스" : "기타 서비스"}</div>
                      <div style="font-size:14.5px;font-weight:750">${esc(a.serviceName || a.title || "-")}</div>
                    </div>`
                  : ""
              }
            </div>

            ${
              isServiceApp
                ? `
                <div class="cp-modal-tabs">
                  <button type="button" class="cp-modal-tab ${activeTab === "current" ? "is-active" : ""}" data-app-modal-tab="current">이번 신청 · 처리</button>
                  <button type="button" class="cp-modal-tab ${activeTab === "accounts" ? "is-active" : ""}" data-app-modal-tab="accounts">전체 구좌 현황 (${allAccounts.length})</button>
                  <button type="button" class="cp-modal-tab ${activeTab === "history" ? "is-active" : ""}" data-app-modal-tab="history">전체 신청·사용 이력 (${ps?.totalApps || 0})</button>
                </div>

                <div class="cp-modal-tabpanel" ${activeTab === "current" ? "" : "hidden"} style="display:grid;gap:12px">
                  <div class="modal-section-card" style="margin-bottom:0">
                    <div class="modal-section-title"><span class="modal-section-num">01</span>서비스 신청 정보</div>
                    <div class="form-grid-2" style="font-size:13px;color:#2c3f37;margin-bottom:12px">
                      <div>
                        <span style="color:#73847a;display:block;font-size:11.5px;margin-bottom:2px">신청 서비스명</span>
                        <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap">
                          ${serviceCategoryTag(a.isCareService)}
                          <strong style="font-size:14px">${esc(a.serviceName || a.title || "-")}</strong>
                        </div>
                      </div>
                      <div><span style="color:#73847a;display:block;font-size:11.5px;margin-bottom:2px">희망 이용일</span><strong style="font-size:14px">${esc(a.preferredDate || "-")}</strong></div>
                    </div>
                    <div style="background:#f6f8f5;border:1px solid #e5ebe3;border-radius:11px;padding:13px 15px;font-size:13px;color:#2c3f37;line-height:1.65;white-space:pre-line">${esc(a.message)}</div>
                  </div>

                  <div class="modal-section-card" style="margin-bottom:0">
                    <div class="modal-section-title"><span class="modal-section-num">02</span>가입정보 (해당 회원번호 스냅샷)</div>
                    <div class="form-grid-2" style="font-size:13px;color:#2c3f37;gap:12px 18px">
                      <div><span style="color:#73847a;display:block;font-size:11.5px;margin-bottom:2px">회원번호</span>${curLoginId ? `<span class="cp-member-no">${esc(curLoginId)}</span>` : "<strong>-</strong>"}</div>
                      <div><span style="color:#73847a;display:block;font-size:11.5px;margin-bottom:2px">소속 제휴사</span><strong>${esc(snap.partnerName || a.partnerName || "-")}</strong></div>
                      <div><span style="color:#73847a;display:block;font-size:11.5px;margin-bottom:2px">제휴상품명</span><strong>${esc(snap.productName || a.memberProductName || "-")}</strong></div>
                      <div><span style="color:#73847a;display:block;font-size:11.5px;margin-bottom:2px">가입일</span><strong>${esc(snap.enrolledAt || "-")}</strong></div>
                      <div><span style="color:#73847a;display:block;font-size:11.5px;margin-bottom:2px">적용 기간</span><strong>${esc(snap.serviceStartDate || "-")} ~ ${esc(snap.serviceEndDate || "-")}</strong></div>
                      <div><span style="color:#73847a;display:block;font-size:11.5px;margin-bottom:2px">서비스 이용 범위</span><strong>${esc(snap.serviceScope || "-")}</strong></div>
                      <div><span style="color:#73847a;display:block;font-size:11.5px;margin-bottom:2px">간병 대상자</span>${targetCellHtml(a.memberCareTargetType, a.memberCareTargetRelation, a.memberCareTargetName, a.memberCareTargetPhone, a.applicantName)}</div>
                      ${snap.familyName ? `<div><span style="color:#73847a;display:block;font-size:11.5px;margin-bottom:2px">가족 1인</span><strong>${esc(snap.familyRelation || "-")} · ${esc(snap.familyName)}</strong><br><small style="color:#73847a">${esc(snap.familyPhone || "-")}</small></div>` : ""}
                    </div>
                  </div>

                  <form id="appReplyForm" class="modal-section-card" style="margin-bottom:0">
                    <div class="modal-section-title"><span class="modal-section-num">03</span>간병 · 평상시 · 가족 상태 관리 및 답변 ${curLoginId ? `<span class="cp-member-no" style="margin-left:auto;font-size:10.5px">${esc(curLoginId)}</span>` : ""}</div>
                    <div class="cp-bucket-editor">
                      ${(() => {
                        const accApps = (a.accountSummary?.recentApps || []).length
                          ? a.accountSummary.recentApps
                          : [
                              {
                                _id: a._id,
                                serviceName: a.serviceName || a.title || "-",
                                category: a.serviceCategory || "",
                                status: a.status,
                                createdAt: a.createdAt,
                              },
                            ];
                        const stateToClass = (st) => {
                          const norm = normalizeAppStatus(st);
                          if (norm === "완료") return "is-completed";
                          if (norm === "진행중") return "is-in_progress";
                          if (norm === "취소") return "is-cancelled";
                          return "is-applying";
                        };
                        return BUCKET_META.map(({ key, label }) => {
                          const bucketApps = accApps.filter(
                            (x) => (x.bucket || classifyBucketClient(x.serviceName, x.category)) === key
                          );
                          const targetApp =
                            bucketApps.find((x) => String(x._id) === String(a._id)) ||
                            bucketApps[0] ||
                            null;
                          if (!targetApp) {
                            return `
                              <div class="cp-bucket-editor-row is-empty">
                                <div class="cp-bucket-editor-info">
                                  <span class="cp-bucket-label">${esc(label)}</span>
                                  <span style="font-size:12.5px;color:#8e9da1">신청 내역 없음</span>
                                </div>
                                <div class="cp-bucket-editor-ctrl">
                                  <span class="cp-legend-item is-empty">비어있음</span>
                                </div>
                              </div>
                            `;
                          }
                          const isCurrentApp = String(targetApp._id) === String(a._id);
                          const normSt = normalizeAppStatus(targetApp.status);
                          const extraCount = bucketApps.length - 1;
                          return `
                            <div class="cp-bucket-editor-row ${stateToClass(normSt)} ${isCurrentApp ? "is-current" : ""}" data-bucket-row="${esc(key)}">
                              <div class="cp-bucket-editor-info">
                                <span class="cp-bucket-label">${esc(label)}</span>
                                <strong style="font-size:13px;color:var(--ink)">${esc(targetApp.serviceName || label)}</strong>
                                ${isCurrentApp ? `<span class="badge" style="background:#e65b9a;color:#fff;font-size:10px;padding:2px 7px">현재 신청</span>` : ""}
                                ${extraCount > 0 ? `<small style="color:var(--muted)">+${extraCount}건 더 있음</small>` : ""}
                                ${targetApp.status && targetApp.status !== normSt ? `<small style="color:var(--muted)">(기존: ${esc(targetApp.status)})</small>` : ""}
                              </div>
                              <div class="cp-bucket-editor-ctrl">
                                <span class="cp-bucket-badge-slot">${appStatusBadge(normSt)}</span>
                                <select class="inline-select cp-bucket-select" ${isCurrentApp ? 'name="status" id="appModalStatusSelect"' : ""} data-bucket-app-id="${esc(targetApp._id)}" data-bucket-orig="${esc(normSt)}" data-is-current="${isCurrentApp ? "1" : "0"}">
                                  ${APP_STATUS_OPTIONS.map((st) => `<option value="${st}" ${normSt === st ? "selected" : ""}>${st}</option>`).join("")}
                                </select>
                              </div>
                            </div>
                          `;
                        }).join("");
                      })()}
                    </div>
                    <label class="field" style="margin-bottom:0">
                      <span>현재 신청 건 관리자 답변 / 처리 메모</span>
                      <textarea name="adminReply" rows="3" placeholder="답변 또는 처리 내용을 입력해 주세요.">${esc(a.adminReply || "")}</textarea>
                    </label>
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:14px;flex-wrap:wrap">
                      <small style="color:var(--muted)">※ 간병·평상시·가족 상태를 한 번에 변경하고 저장할 수 있습니다.</small>
                      <div style="display:flex;gap:8px">
                        <button type="button" class="btn btn-secondary" id="cancelAppModal">닫기</button>
                        <button type="submit" class="btn btn-primary" style="padding:10px 22px">저장하기</button>
                      </div>
                    </div>
                  </form>
                </div>

                <div class="cp-modal-tabpanel" ${activeTab === "accounts" ? "" : "hidden"} style="display:grid;gap:10px">
                  ${
                    allAccounts.length
                      ? allAccounts
                          .map((acc) => {
                            const isCur = curLoginId && acc.loginId === curLoginId;
                            const rel = acc.careTargetType === "직계가족" ? acc.careTargetRelation || "가족" : "본인";
                            return `
                              <div class="cp-account-card ${isCur ? "is-current" : ""}">
                                <div class="cp-account-card-head">
                                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                                    <span class="cp-member-no">${esc(acc.loginId)}</span>
                                    ${isCur ? `<span class="badge" style="background:#e65b9a;color:#fff;font-size:10.5px">현재 신청 구좌</span>` : ""}
                                    ${memberStatusBadge(acc.status)}
                                  </div>
                                  ${serviceStateBadge(acc.serviceState, acc.serviceStateLabel)}
                                </div>
                                <div class="cp-account-card-meta">
                                  <div><span style="color:var(--muted)">제휴상품:</span> <strong>${esc(acc.productName || "-")}</strong></div>
                                  <div><span style="color:var(--muted)">제휴사:</span> <strong>${esc(acc.partnerName || "-")}</strong></div>
                                  <div><span style="color:var(--muted)">대상자:</span> <span class="cp-target-rel ${acc.careTargetType === "직계가족" ? "is-family" : ""}">${esc(rel)}</span><strong>${esc(acc.careTargetName || acc.name)}</strong> ${acc.careTargetPhone ? `<small>(${esc(acc.careTargetPhone)})</small>` : ""}</div>
                                  <div><span style="color:var(--muted)">적용기간:</span> ${esc(acc.serviceStartDate || "-")} ~ ${esc(acc.serviceEndDate || "-")}</div>
                                </div>
                                <div class="cp-chip-row" style="padding-top:6px;border-top:1px dashed #e1e8e6;justify-content:space-between;align-items:center">
                                  ${renderThreeSlotToggles(acc, true)}
                                  <small style="color:var(--muted)">신청 ${acc.appTotal || 0}건 · 사용 ${acc.usageCount || 0}일/회</small>
                                </div>
                              </div>
                            `;
                          })
                          .join("")
                      : `<div class="empty-box">연결된 가입 구좌 정보를 찾을 수 없습니다.</div>`
                  }
                  <div style="display:flex;justify-content:flex-end">
                    <button type="button" class="btn btn-secondary" id="closeAppAccountsBtn">닫기</button>
                  </div>
                </div>

                <div class="cp-modal-tabpanel" ${activeTab === "history" ? "" : "hidden"} style="display:grid;gap:12px">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
                    <div class="cp-view-seg">
                      <button type="button" class="cp-view-btn ${historyScope === "all" ? "is-active" : ""}" data-app-hist-scope="all">전체 구좌 (${allAccounts.length})</button>
                      <button type="button" class="cp-view-btn ${historyScope === "current" ? "is-active" : ""}" data-app-hist-scope="current">현재 구좌 (${esc(curLoginId || "-")})</button>
                    </div>
                    <small style="color:var(--muted)">신청 ${shownApps.length}건 · 이용기록 ${shownUsages.length}건</small>
                  </div>

                  <div class="modal-section-card" style="margin-bottom:0">
                    <div class="modal-section-title"><span class="modal-section-num">A</span>서비스 신청 이력 (${shownApps.length}건)</div>
                    ${
                      shownApps.length
                        ? `<div style="display:grid;gap:8px">
                            ${shownApps
                              .map(
                                (item) => `
                                <div style="padding:10px 12px;border-radius:9px;background:${String(item._id) === String(a._id) ? "#fdf5f9" : "#f7faf9"};border:1px solid ${String(item._id) === String(a._id) ? "#f1c3d9" : "#e3ebe8"};font-size:12.5px">
                                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px">
                                    <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap">
                                      ${serviceCategoryTag(item.isCareService)}
                                      <strong>${esc(item.serviceName)}</strong>
                                      <span class="cp-member-no" style="font-size:10.5px;padding:1px 6px">${esc(item.loginId)}</span>
                                      <small style="color:var(--muted)">(${esc(item.targetRel)} · ${esc(item.target)})</small>
                                    </div>
                                    <select class="inline-select" data-app-inline-status="${esc(item._id)}" data-orig-status="${esc(normalizeAppStatus(item.status))}" style="font-size:11.5px;padding:3px 24px 3px 8px">
                                      ${APP_STATUS_OPTIONS.map((st) => `<option value="${st}" ${normalizeAppStatus(item.status) === st ? "selected" : ""}>${st}</option>`).join("")}
                                    </select>
                                  </div>
                                  <div style="color:#455b5e;font-size:12px">${esc(item.message || "")}</div>
                                  <div style="color:var(--muted);font-size:11px;margin-top:4px">접수: ${fmtDateTime(item.createdAt)}${item.preferredDate ? ` · 희망일: ${esc(item.preferredDate)}` : ""}</div>
                                </div>`
                              )
                              .join("")}
                          </div>`
                        : `<div class="empty-box" style="padding:20px">서비스 신청 이력이 없습니다.</div>`
                    }
                  </div>

                  <div class="modal-section-card" style="margin-bottom:0">
                    <div class="modal-section-title"><span class="modal-section-num">B</span>실제 사용 이력 (${shownUsages.length}건)</div>
                    ${
                      shownUsages.length
                        ? `<div style="display:grid;gap:8px">
                            ${shownUsages
                              .map(
                                (u) => `
                                <div style="padding:9px 12px;border-radius:9px;background:#f6fbf9;border:1px solid #d5ece3;font-size:12.5px;display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap">
                                  <div>
                                    ${serviceCategoryTag(u.isCareService)}
                                    <strong>${esc(u.serviceName)}</strong>
                                    <span class="cp-member-no" style="font-size:10.5px;padding:1px 6px;margin-left:4px">${esc(u.loginId)}</span>
                                    ${u.note ? `<div style="font-size:11.5px;color:#455b5e;margin-top:2px">${esc(u.note)}</div>` : ""}
                                  </div>
                                  <div style="text-align:right;white-space:nowrap">
                                    <strong style="color:#007b66">${esc(u.usageCount)}일/회</strong>
                                    <div style="font-size:11px;color:var(--muted)">${esc(u.usageDate || "-")}</div>
                                  </div>
                                </div>`
                              )
                              .join("")}
                          </div>`
                        : `<div class="empty-box" style="padding:20px">등록된 사용 이력이 없습니다.</div>`
                    }
                  </div>
                  <div style="display:flex;justify-content:flex-end">
                    <button type="button" class="btn btn-secondary" id="closeAppHistBtn">닫기</button>
                  </div>
                </div>
                `
                : `
                <div class="modal-section-card" style="margin-bottom:0">
                  <div class="modal-section-title"><span class="modal-section-num">01</span>접수 내용</div>
                  <div class="form-grid-2" style="font-size:13px;color:#2c3f37;margin-bottom:12px">
                    ${a.company ? `<div><span style="color:#73847a;display:block;font-size:11.5px">회사 / 기관명</span><strong>${esc(a.company)}</strong></div>` : ""}
                    ${curLoginId ? `<div><span style="color:#73847a;display:block;font-size:11.5px">회원번호</span><span class="cp-member-no">${esc(curLoginId)}</span></div>` : ""}
                    <div><span style="color:#73847a;display:block;font-size:11.5px">신청자 / 담당자</span><strong>${esc(a.applicantName)} (${esc(a.phone)})</strong></div>
                    ${a.email ? `<div><span style="color:#73847a;display:block;font-size:11.5px">이메일</span><strong>${esc(a.email)}</strong></div>` : ""}
                    <div><span style="color:#73847a;display:block;font-size:11.5px">항목 / 제목</span><strong>${esc(a.serviceName || a.title || "-")}</strong></div>
                  </div>
                  <div style="background:#f6f8f5;border:1px solid #e5ebe3;border-radius:11px;padding:13px 15px;font-size:13px;color:#2c3f37;line-height:1.65;white-space:pre-line">${esc(a.message)}</div>
                </div>
                <form id="appReplyForm" class="modal-section-card" style="margin-bottom:0">
                  <div class="modal-section-title"><span class="modal-section-num">02</span>처리 상태 및 관리자 답변</div>
                  <div class="form-grid-2">
                    <label class="field">
                      <span>처리 상태</span>
                      <select name="status">
                        ${APP_STATUS_OPTIONS
                          .map((st) => `<option value="${st}" ${normalizeAppStatus(a.status) === st ? "selected" : ""}>${st}</option>`)
                          .join("")}
                      </select>
                    </label>
                    <div></div>
                  </div>
                  <label class="field" style="margin-bottom:0">
                    <span>관리자 답변 / 처리 메모</span>
                    <textarea name="adminReply" rows="3" placeholder="답변 또는 처리 내용을 입력해 주세요.">${esc(a.adminReply || "")}</textarea>
                  </label>
                  <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px">
                    <button type="button" class="btn btn-secondary" id="cancelAppModal">닫기</button>
                    <button type="submit" class="btn btn-primary" style="padding:10px 22px">저장하기</button>
                  </div>
                </form>
                `
            }
          </div>
          `
        );

        document.getElementById("cancelAppModal")?.addEventListener("click", ctx.closeModal);
        document.getElementById("closeAppAccountsBtn")?.addEventListener("click", ctx.closeModal);
        document.getElementById("closeAppHistBtn")?.addEventListener("click", ctx.closeModal);

        document.querySelectorAll("[data-app-modal-tab]").forEach((b) => {
          b.addEventListener("click", () => {
            activeTab = b.dataset.appModalTab;
            renderDetail();
          });
        });
        document.querySelectorAll("[data-app-hist-scope]").forEach((b) => {
          b.addEventListener("click", () => {
            historyScope = b.dataset.appHistScope;
            renderDetail();
          });
        });

        // Live color preview for all 3 bucket selects (간병 / 평상시 / 가족)
        document.querySelectorAll("#appReplyForm select[data-bucket-app-id]").forEach((sel) => {
          sel.addEventListener("change", () => {
            const norm = normalizeAppStatus(sel.value);
            const row = sel.closest(".cp-bucket-editor-row");
            if (row) {
              row.classList.remove("is-applying", "is-in_progress", "is-completed", "is-cancelled");
              const cls = norm === "완료" ? "is-completed" : norm === "진행중" ? "is-in_progress" : norm === "취소" ? "is-cancelled" : "is-applying";
              row.classList.add(cls);
              const slot = row.querySelector(".cp-bucket-badge-slot");
              if (slot) slot.innerHTML = appStatusBadge(norm);
            }
          });
        });

        // Inline status change on History tab (Tab 3)
        document.querySelectorAll("[data-app-inline-status]").forEach((sel) => {
          sel.addEventListener("change", async () => {
            const appId = sel.dataset.appInlineStatus;
            const nextStatus = normalizeAppStatus(sel.value);
            try {
              await ctx.cm("memberships:updateApplication", {
                ...authArgs,
                serviceType,
                id: appId,
                status: nextStatus,
              });
              if (String(appId) === String(a._id)) a.status = nextStatus;
              for (const acc of allAccounts) {
                const hit = (acc.recentApps || []).find((x) => String(x._id) === String(appId));
                if (hit) hit.status = nextStatus;
                if (acc.buckets) delete acc.buckets;
              }
              sel.dataset.origStatus = nextStatus;
              ctx.showToast(`상태가 '${nextStatus}'(으)로 변경되었습니다.`, "success");
              ctx.refreshBadges?.();
              renderApplicationsSection(container, ctx, serviceType);
            } catch (err) {
              sel.value = sel.dataset.origStatus || "신청중";
              ctx.showToast(err.message, "error");
            }
          });
        });

        document.getElementById("appReplyForm")?.addEventListener("submit", async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const replyText = String(fd.get("adminReply") || "");
          const bucketSelects = Array.from(e.target.querySelectorAll("select[data-bucket-app-id]"));
          try {
            if (bucketSelects.length > 0) {
              const updates = [];
              let updatedOtherCount = 0;
              for (const sel of bucketSelects) {
                const appId = sel.dataset.bucketAppId;
                const isCur = sel.dataset.isCurrent === "1";
                const nextStatus = normalizeAppStatus(sel.value);
                const origStatus = sel.dataset.bucketOrig;
                if (isCur) {
                  updates.push(
                    ctx.cm("memberships:updateApplication", {
                      ...authArgs,
                      serviceType,
                      id: appId,
                      status: nextStatus,
                      adminReply: replyText,
                    })
                  );
                } else if (nextStatus !== origStatus) {
                  updatedOtherCount++;
                  updates.push(
                    ctx.cm("memberships:updateApplication", {
                      ...authArgs,
                      serviceType,
                      id: appId,
                      status: nextStatus,
                    })
                  );
                }
              }
              await Promise.all(updates);
              ctx.closeModal();
              ctx.showToast(
                updatedOtherCount > 0
                  ? `현재 신청 건 및 추가 ${updatedOtherCount}건의 상태가 함께 저장되었습니다.`
                  : "처리 상태 및 답변이 저장되었습니다.",
                "success"
              );
            } else {
              await ctx.cm("memberships:updateApplication", {
                ...authArgs,
                serviceType,
                id: a._id,
                status: normalizeAppStatus(String(fd.get("status") || "신청중")),
                adminReply: replyText,
              });
              ctx.closeModal();
              ctx.showToast("처리 상태 및 답변이 저장되었습니다.", "success");
            }
            ctx.refreshBadges?.();
            renderApplicationsSection(container, ctx, serviceType);
          } catch (err) {
            ctx.showToast(err.message, "error");
          }
        });
      };

      renderDetail();
    };

    // Direct Service Registration Modal (Account-by-account selection + 간병서비스 vs 다른서비스 split)
    const openDirectRegisterModal = async () => {
      const svcData = await ctx.cq("memberships:getServiceManagementData", {
        ...authArgs,
        serviceType,
      });
      const catalogItems = (svcData.catalog || []).filter((c) => c.isActive);
      const rawSvcList = catalogItems.length
        ? catalogItems.map((c) => ({
            name: c.name,
            category: c.category || "",
            defaultLimit: c.defaultLimit || "",
            isCare: isCareServiceName(c.name, c.category),
          }))
        : (serviceType === "careplus"
            ? [
                { name: "전문 간병인 지원", category: "간병 지원", defaultLimit: "상품별 최장 3~9일", isCare: true },
                { name: "평상시 건강관리", category: "건강관리", defaultLimit: "연중 상시", isCare: false },
                { name: "가족 건강관리", category: "건강관리", defaultLimit: "연 2회 우대", isCare: false },
                { name: "주요질병 치료지원", category: "치료지원", defaultLimit: "진단 시 지원", isCare: false },
              ]
            : [
                { name: "맞춤 간병 지원", category: "간병", defaultLimit: "포인트 차감", isCare: true },
                { name: "병원 동행 서비스", category: "동행", defaultLimit: "회당 신청", isCare: false },
                { name: "가사·생활 지원", category: "가사", defaultLimit: "회당 신청", isCare: false },
                { name: "스마트 홈케어", category: "홈케어", defaultLimit: "상품 기준", isCare: false },
              ]);

      const careSvcs = rawSvcList.filter((s) => s.isCare);
      const otherSvcs = rawSvcList.filter((s) => !s.isCare);

      let searchedMembers = [];
      let selectedMemberId = "";
      let selectedServiceName = rawSvcList[0]?.name || "";

      ctx.openModal(
        `${serviceLabel(serviceType)} · 서비스 신청 직접 등록`,
        `
        <form id="directServiceAppForm" style="display:grid;gap:14px">
          <div class="modal-section-card" style="margin-bottom:0">
            <div class="modal-section-title"><span class="modal-section-num">01</span>고객 조회 (이름 · 핸드폰 · 회원번호 · 대상자명)</div>
            <div style="display:flex;gap:8px">
              <input id="directAppSearchInput" type="search" placeholder="회원명, 연락처, 회원번호 또는 대상자명 입력 후 검색..." style="flex:1" />
              <button type="button" class="btn btn-primary btn-sm" id="directAppSearchBtn" style="white-space:nowrap">고객 조회</button>
            </div>
          </div>

          <div class="modal-section-card" style="margin-bottom:0">
            <div class="modal-section-title"><span class="modal-section-num">02</span>가입 구좌(회원번호) 선택 *</div>
            <div id="directAppMemberResults" style="max-height:240px;overflow-y:auto;border:1px solid #e1e9e7;border-radius:10px;padding:10px;font-size:12.5px;color:var(--muted);background:#fafcfb">
              먼저 위에서 고객을 조회해 주세요. 동일 회원이 여러 구좌에 가입한 경우 모든 구좌(회원번호)가 각각 표시됩니다.
            </div>
          </div>

          <div class="modal-section-card" style="margin-bottom:0">
            <div class="modal-section-title"><span class="modal-section-num">03</span>신청 서비스 선택 * <small style="font-weight:500;color:var(--muted);margin-left:auto">간병서비스와 다른 서비스를 구분하여 선택합니다</small></div>
            <div class="cp-svc-split" id="directAppServiceSplit">
              <div class="cp-svc-group-box is-care">
                <div class="cp-svc-group-title">
                  <span>🩺 간병 서비스</span>
                  <small>${careSvcs.length}종</small>
                </div>
                ${
                  careSvcs.length
                    ? careSvcs
                        .map(
                          (s) => `
                          <label class="cp-svc-radio-card ${selectedServiceName === s.name ? "is-selected" : ""}">
                            <input type="radio" name="serviceName" value="${esc(s.name)}" ${selectedServiceName === s.name ? "checked" : ""} />
                            <div style="display:grid;gap:1px">
                              <span>${esc(s.name)}</span>
                              ${s.defaultLimit ? `<small style="color:var(--muted);font-size:10.5px;font-weight:500">${esc(s.defaultLimit)}</small>` : ""}
                            </div>
                          </label>`
                        )
                        .join("")
                    : `<small style="color:var(--muted)">등록된 간병 서비스가 없습니다.</small>`
                }
              </div>
              <div class="cp-svc-group-box is-other">
                <div class="cp-svc-group-title">
                  <span>🌿 다른 서비스 (건강·생활·기타)</span>
                  <small>${otherSvcs.length}종</small>
                </div>
                ${
                  otherSvcs.length
                    ? otherSvcs
                        .map(
                          (s) => `
                          <label class="cp-svc-radio-card ${selectedServiceName === s.name ? "is-selected" : ""}">
                            <input type="radio" name="serviceName" value="${esc(s.name)}" ${selectedServiceName === s.name ? "checked" : ""} />
                            <div style="display:grid;gap:1px">
                              <span>${esc(s.name)}</span>
                              ${s.defaultLimit ? `<small style="color:var(--muted);font-size:10.5px;font-weight:500">${esc(s.defaultLimit)}</small>` : ""}
                            </div>
                          </label>`
                        )
                        .join("")
                    : `<small style="color:var(--muted)">등록된 기타 서비스가 없습니다.</small>`
                }
              </div>
            </div>
            <div id="directAppSelectionSummary" style="margin-top:10px;padding:9px 12px;border-radius:8px;background:#f3f7f6;border:1px solid #d9e5e2;font-size:12px;color:#2c4347">
              구좌와 서비스를 선택해 주세요.
            </div>
          </div>

          <div class="modal-section-card" style="margin-bottom:0">
            <div class="modal-section-title"><span class="modal-section-num">04</span>희망 이용일 · 상태 · 메모</div>
            <div class="form-grid-2">
              <label class="field">
                <span>희망 이용일</span>
                <input name="preferredDate" type="date" value="${todayStr()}" />
              </label>
              <label class="field">
                <span>상태</span>
                <select name="status">
                  <option value="신청중" selected>신청중</option>
                  <option value="진행중">진행중</option>
                  <option value="완료">완료</option>
                  <option value="취소">취소</option>
                </select>
              </label>
            </div>
            <label class="field" style="margin-bottom:0">
              <span>메모 *</span>
              <textarea name="message" rows="3" required placeholder="대상자 상황, 지역, 희망 일정 등 메모를 입력해 주세요."></textarea>
            </label>
          </div>

          <div style="display:flex;justify-content:flex-end;gap:8px;padding-top:4px">
            <button type="button" class="btn btn-secondary" id="cancelDirectAppBtn">취소</button>
            <button type="submit" class="btn btn-primary" id="submitDirectAppBtn" disabled>서비스 신청 등록</button>
          </div>
        </form>
        `
      );

      const searchInput = document.getElementById("directAppSearchInput");
      const resultsEl = document.getElementById("directAppMemberResults");
      const summaryEl = document.getElementById("directAppSelectionSummary");
      const submitBtn = document.getElementById("submitDirectAppBtn");

      const updateSummary = () => {
        const selMem = searchedMembers.find((m) => String(m._id) === String(selectedMemberId));
        const svcMeta = rawSvcList.find((s) => s.name === selectedServiceName);
        if (!selMem) {
          summaryEl.innerHTML = `구좌(회원번호)를 선택해 주세요. · 선택된 서비스: ${svcMeta ? serviceCategoryTag(svcMeta.isCare) : ""}<strong>${esc(selectedServiceName || "-")}</strong>`;
          submitBtn.disabled = true;
          return;
        }
        submitBtn.disabled = !selectedServiceName;
        const rel = selMem.careTargetType === "직계가족" ? selMem.careTargetRelation || "가족" : "본인";
        const s = selMem.accountSummary || {};
        let warn = "";
        if (svcMeta?.isCare && (s.careState === "used" || s.careState === "applying")) {
          warn = `<div style="margin-top:5px;color:#b62f6d;font-weight:700">⚠ 안내: 이 회원번호(${esc(selMem.loginId)})는 이미 간병서비스가 <u>${s.careState === "used" ? "사용·완료" : "신청중"}</u> 상태입니다. 다른 구좌 선택 여부를 확인해 주세요.</div>`;
        } else if (!svcMeta?.isCare && (s.otherState === "used" || s.otherState === "applying")) {
          warn = `<div style="margin-top:5px;color:#004650;font-weight:600">ℹ 참고: 이 회원번호(${esc(selMem.loginId)})에는 기타서비스 신청/이용 이력이 이미 있습니다.</div>`;
        }
        summaryEl.innerHTML = `
          선택 구좌: <span class="cp-member-no">${esc(selMem.loginId)}</span>
          <strong>${esc(selMem.name)}</strong> (대상자: ${esc(rel)} · ${esc(selMem.careTargetName || selMem.name)})
          → ${svcMeta ? serviceCategoryTag(svcMeta.isCare) : ""}<strong>${esc(selectedServiceName)}</strong>
          ${warn}
        `;
      };

      const renderMemberResults = () => {
        if (!searchInput.value.trim()) {
          resultsEl.innerHTML = `<span style="color:var(--muted)">먼저 위에서 고객을 조회해 주세요.</span>`;
          updateSummary();
          return;
        }
        if (searchedMembers.length === 0) {
          resultsEl.innerHTML = `<span style="color:var(--danger)">검색된 회원이 없습니다. 이름·연락처·회원번호를 다시 확인해 주세요.</span>`;
          updateSummary();
          return;
        }

        // Group search results by person so multi-account customers are crystal clear
        const groupsMap = new Map();
        for (const m of searchedMembers) {
          const k = m.personKey || makePersonKeyClient(m.name, m.phone, m.loginId);
          if (!groupsMap.has(k)) groupsMap.set(k, []);
          groupsMap.get(k).push(m);
        }

        resultsEl.innerHTML = Array.from(groupsMap.values())
          .map((gMembers) => {
            gMembers.sort((a, b) => String(a.loginId || "").localeCompare(String(b.loginId || ""), "ko"));
            const rep = gMembers[0];
            return `
              <div class="cp-direct-group">
                <div class="cp-direct-group-head">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                    <strong style="color:var(--ink)">${esc(rep.name)}</strong>
                    <small style="color:var(--muted)">${esc(rep.phone)}</small>
                  </div>
                  <span class="cp-account-count-badge">가입 구좌 ${gMembers.length}개</span>
                </div>
                ${gMembers
                  .map((m) => {
                    const checked = String(selectedMemberId) === String(m._id);
                    const s = m.accountSummary || {};
                    const rel = m.careTargetType === "직계가족" ? m.careTargetRelation || "가족" : "본인";
                    return `
                      <label class="cp-direct-acc-option ${checked ? "is-selected" : ""}">
                        <input type="radio" name="selectedMemberId" value="${esc(m._id)}" ${checked ? "checked" : ""} style="margin-top:4px" />
                        <div style="display:grid;gap:5px;font-size:12px;flex:1">
                          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap">
                            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                              <span class="cp-member-no">${esc(m.loginId)}</span>
                              <span class="cp-target-rel ${m.careTargetType === "직계가족" ? "is-family" : ""}">대상자: ${esc(rel)} · ${esc(m.careTargetName || m.name)}</span>
                              ${memberStatusBadge(m.status)}
                            </div>
                          </div>
                          <div style="color:var(--muted);font-size:11.5px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
                            <span>${esc(m.partnerName)} · <b>${esc(m.productName)}</b> (${esc(m.serviceStartDate || "-")} ~ ${esc(m.serviceEndDate || "-")})</span>
                            ${renderThreeSlotToggles(s, false)}
                          </div>
                        </div>
                      </label>
                    `;
                  })
                  .join("")}
              </div>
            `;
          })
          .join("");

        resultsEl.querySelectorAll('input[name="selectedMemberId"]').forEach((r) => {
          r.addEventListener("change", () => {
            selectedMemberId = r.value;
            renderMemberResults();
            updateSummary();
          });
        });
        updateSummary();
      };

      const runMemberSearch = async () => {
        const q = searchInput.value.trim();
        if (!q) {
          ctx.showToast("검색할 회원명, 연락처, 회원번호 또는 대상자명을 입력해 주세요.", "error");
          return;
        }
        resultsEl.innerHTML = `<span style="color:var(--muted)">고객의 가입 구좌를 조회하는 중...</span>`;
        try {
          const res = await ctx.cq("memberships:listMembers", {
            ...authArgs,
            serviceType,
            search: q,
          });
          searchedMembers = res.members || [];
          ensureMemberSummaries(searchedMembers);
          selectedMemberId = searchedMembers.length === 1 ? searchedMembers[0]._id : "";
          renderMemberResults();
        } catch (err) {
          resultsEl.innerHTML = `<span style="color:var(--danger)">${esc(err.message)}</span>`;
        }
      };

      document.getElementById("directAppServiceSplit")?.querySelectorAll('input[name="serviceName"]').forEach((radio) => {
        radio.addEventListener("change", () => {
          selectedServiceName = radio.value;
          document.querySelectorAll("#directAppServiceSplit .cp-svc-radio-card").forEach((card) => {
            card.classList.toggle("is-selected", card.querySelector("input")?.value === selectedServiceName);
          });
          updateSummary();
        });
      });

      document.getElementById("directAppSearchBtn")?.addEventListener("click", runMemberSearch);
      searchInput?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          runMemberSearch();
        }
      });
      document.getElementById("cancelDirectAppBtn")?.addEventListener("click", ctx.closeModal);

      document.getElementById("directServiceAppForm")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!selectedMemberId) {
          ctx.showToast("고객 조회 후 신청할 가입 구좌(회원번호)를 선택해 주세요.", "error");
          return;
        }
        if (!selectedServiceName) {
          ctx.showToast("신청할 서비스 항목을 선택해 주세요.", "error");
          return;
        }
        const fd = new FormData(e.target);
        submitBtn.disabled = true;
        try {
          await ctx.cm("memberships:createServiceApplicationByActor", {
            ...authArgs,
            serviceType,
            memberId: selectedMemberId,
            serviceName: selectedServiceName,
            preferredDate: String(fd.get("preferredDate") || ""),
            status: normalizeAppStatus(String(fd.get("status") || "신청중")),
            message: String(fd.get("message") || ""),
          });
          ctx.closeModal();
          ctx.showToast("서비스 신청이 등록되었습니다.", "success");
          ctx.refreshBadges?.();
          renderApplicationsSection(container, ctx, serviceType);
        } catch (err) {
          ctx.showToast(err.message, "error");
          submitBtn.disabled = false;
        }
      });

      updateSummary();
    };

      const renderAppsUI = () => {
      const filtered = getFilteredApps();
      const rowRecords = appSubTab === "service" ? consolidateServiceRows(filtered) : filtered;
      const canGroup = appSubTab !== "partner";
      const isGrouped = canGroup && appFilterState.viewMode === "grouped";
      const groups = canGroup ? buildAppGroups(rowRecords) : [];

      const isAll = appFilterState.pageSize === "all";
      const totalUnits = isGrouped ? groups.length : rowRecords.length;
      const pageSizeNum = isAll ? Math.max(1, totalUnits) : Number(appFilterState.pageSize || 20);
      const totalPages = isAll ? 1 : Math.max(1, Math.ceil(totalUnits / pageSizeNum));
      if (appFilterState.page > totalPages) appFilterState.page = totalPages;
      if (appFilterState.page < 1) appFilterState.page = 1;
      const startIdx = isAll ? 0 : (appFilterState.page - 1) * pageSizeNum;

      const sortedFlat = [...rowRecords].sort(
        (a, b) =>
          compareRecentActivity(a, b) ||
          compareSortVals(
            getAppSortValue(a, appFilterState.sortKey),
            getAppSortValue(b, appFilterState.sortKey),
            appFilterState.sortDir
          ) || (b._latestCreatedAt || b.createdAt || 0) - (a._latestCreatedAt || a.createdAt || 0) ||
          String((a._sortAnchor || a).memberLoginId || "").localeCompare(String((b._sortAnchor || b).memberLoginId || ""))
      );

      const visibleGroups = isGrouped
        ? isAll
          ? groups
          : groups.slice(startIdx, startIdx + pageSizeNum)
        : [];
      const visibleFlat = !isGrouped
        ? isAll
          ? sortedFlat
          : sortedFlat.slice(startIdx, startIdx + pageSizeNum)
        : [];

      const cntPending = filtered.filter((x) => {
        const st = normalizeAppStatus(x.status);
        return st === "신청중" || st === "진행중";
      }).length;
      const cntDone = filtered.filter((x) => normalizeAppStatus(x.status) === "완료").length;

      const isAdmin = ctx.role === "admin";
      const svcColSpan = appSubTab === "service" ? (isAdmin ? 10 : 9) : (isAdmin ? 8 : 7);

      const theadHtml =
        appSubTab === "service"
          ? `<tr>
              ${renderSortTh("회원번호", "memberLoginId", appFilterState.sortKey, appFilterState.sortDir)}
              ${renderSortTh("이름 / 핸드폰", "applicantName", appFilterState.sortKey, appFilterState.sortDir)}
              ${renderSortTh("제휴사 / 대상자", "partnerName", appFilterState.sortKey, appFilterState.sortDir)}
              ${renderSortTh("신청 서비스", "serviceName", appFilterState.sortKey, appFilterState.sortDir)}
              ${renderSortTh("희망일", "preferredDate", appFilterState.sortKey, appFilterState.sortDir)}
              <th>내용</th>
              <th>간병 / 평상시 / 가족</th>
              ${renderSortTh("상태", "status", appFilterState.sortKey, appFilterState.sortDir)}
              ${renderSortTh("접수일시", "createdAt", appFilterState.sortKey, appFilterState.sortDir)}
              ${isAdmin ? "<th>관리</th>" : ""}
            </tr>`
          : appSubTab === "inquiry"
            ? `<tr>
                ${renderSortTh("회원번호", "memberLoginId", appFilterState.sortKey, appFilterState.sortDir)}
                ${renderSortTh("이름 / 핸드폰", "applicantName", appFilterState.sortKey, appFilterState.sortDir)}
                ${renderSortTh("제휴사", "partnerName", appFilterState.sortKey, appFilterState.sortDir)}
                ${renderSortTh("제목", "serviceName", appFilterState.sortKey, appFilterState.sortDir)}
                <th>내용</th>
                ${renderSortTh("상태", "status", appFilterState.sortKey, appFilterState.sortDir)}
                ${renderSortTh("접수일시", "createdAt", appFilterState.sortKey, appFilterState.sortDir)}
                ${isAdmin ? "<th>관리</th>" : ""}
              </tr>`
            : `<tr>
                ${renderSortTh("회사·기관명 / 담당자", "applicantName", appFilterState.sortKey, appFilterState.sortDir)}
                <th>연락처</th>
                ${renderSortTh("구분 / 제목", "serviceName", appFilterState.sortKey, appFilterState.sortDir)}
                <th>내용</th>
                ${renderSortTh("상태", "status", appFilterState.sortKey, appFilterState.sortDir)}
                ${renderSortTh("접수일시", "createdAt", appFilterState.sortKey, appFilterState.sortDir)}
                ${isAdmin ? "<th>관리</th>" : ""}
              </tr>`;

      const renderAppRow = (a, isChild = false) => {
        if (appSubTab === "service") {
          const rowKey = a._rowKey || (a.memberLoginId ? `login:${a.memberLoginId}` : `app:${a._id}`);
          const activeSlot = a._activeSlot || classifyBucketClient(a.serviceName || a.title, a.serviceCategory);
          const hasMulti = (a._filledBucketCount || 1) > 1;
          return `
            <tr class="${isChild ? "cp-group-child" : "app-row"} ${rowActivityClass(a)}" title="${esc(rowActivityTitle(a))}" data-open-app="${esc(a._id)}" data-row-key="${esc(rowKey)}" style="cursor:pointer">
              <td style="white-space:nowrap">
                ${isChild ? `<span class="cp-tree-branch">└</span>` : ""}
                ${a.memberLoginId ? `<span class="cp-member-no">${esc(a.memberLoginId)}</span>` : `<small style="color:var(--muted)">비회원/미연동</small>`}
              </td>
              <td>${namePhoneHtml(a.applicantName, a.phone)}</td>
              <td>
                <div style="font-size:12px;font-weight:600">${esc(a.partnerName || "-")}</div>
                ${targetCellHtml(a.memberCareTargetType, a.memberCareTargetRelation, a.memberCareTargetName, "", a.applicantName)}
              </td>
              <td style="white-space:nowrap">
                <div style="display:flex;align-items:center;gap:2px">${serviceCategoryTag(a.isCareService)}<strong>${esc(a.serviceName || a.title || "-")}</strong></div>
                <small style="color:${hasMulti ? "#004650;font-weight:600" : "var(--muted)"}">${hasMulti ? `${a._filledBucketCount}개 서비스 · 토글 클릭 전환` : esc(a.memberProductName || "")}</small>
              </td>
              <td style="white-space:nowrap"><small>${esc(a.preferredDate || "-")}</small></td>
              <td style="max-width:210px"><div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(a.message)}</div>${a.adminReply ? `<small style="color:#007b66;font-weight:600">✓ 답변 등록됨</small>` : ""}</td>
              <td>${appUsageSummaryHtml(a, activeSlot)}</td>
              <td>${appStatusBadge(a.status)}</td>
              <td style="white-space:nowrap"><small>${fmtDateTime(a.createdAt)}</small></td>
              ${isAdmin ? `<td style="white-space:nowrap"><button type="button" class="btn btn-danger btn-sm" data-del-app="${esc(a._id)}" data-del-label="${esc(a.serviceName || a.title || "신청")}">삭제</button></td>` : ""}
            </tr>
          `;
        }
        if (appSubTab === "inquiry") {
          return `
            <tr class="${isChild ? "cp-group-child" : "app-row"} ${rowActivityClass(a)}" title="${esc(rowActivityTitle(a))}" data-open-app="${esc(a._id)}" style="cursor:pointer">
              <td style="white-space:nowrap">
                ${isChild ? `<span class="cp-tree-branch">└</span>` : ""}
                ${a.memberLoginId ? `<span class="cp-member-no">${esc(a.memberLoginId)}</span>` : `<small style="color:var(--muted)">-</small>`}
              </td>
              <td>${namePhoneHtml(a.applicantName, a.phone)}</td>
              <td><strong>${esc(a.partnerName || "-")}</strong></td>
              <td><strong>${esc(a.title || a.serviceName || "-")}</strong></td>
              <td style="max-width:240px"><div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(a.message)}</div>${a.adminReply ? `<small style="color:#007b66;font-weight:600">✓ 답변 등록됨</small>` : ""}</td>
              <td>${appStatusBadge(a.status)}</td>
              <td style="white-space:nowrap"><small>${fmtDateTime(a.createdAt)}</small></td>
              ${isAdmin ? `<td style="white-space:nowrap"><button type="button" class="btn btn-danger btn-sm" data-del-app="${esc(a._id)}">삭제</button></td>` : ""}
            </tr>
          `;
        }
        return `
          <tr class="app-row ${rowActivityClass(a)}" title="${esc(rowActivityTitle(a))}" data-open-app="${esc(a._id)}" style="cursor:pointer">
            <td><strong>${esc(a.company || a.applicantName)}</strong><br><small style="color:var(--muted)">${esc(a.applicantName)}</small></td>
            <td style="white-space:nowrap">${esc(a.phone)}</td>
            <td><strong>${esc(a.title || a.serviceName || "-")}</strong></td>
            <td style="max-width:260px"><div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(a.message)}</div>${a.adminReply ? `<small style="color:#007b66;font-weight:600">✓ 답변 등록됨</small>` : ""}</td>
            <td>${appStatusBadge(a.status)}</td>
            <td style="white-space:nowrap"><small>${fmtDateTime(a.createdAt)}</small></td>
            ${isAdmin ? `<td style="white-space:nowrap"><button type="button" class="btn btn-danger btn-sm" data-del-app="${esc(a._id)}">삭제</button></td>` : ""}
          </tr>
        `;
      };

      let tbodyHtml = "";
      if (isGrouped) {
        if (!visibleGroups.length) {
          tbodyHtml = `<tr><td colspan="${svcColSpan}" style="text-align:center;padding:32px;color:var(--muted)">조건에 맞는 신청 내역이 없습니다.</td></tr>`;
        } else {
          tbodyHtml = visibleGroups
            .map((g) => {
              const collapsed = appFilterState.collapsedGroups.has(g.key);
              const totalGroupApps = g.items.reduce((s, x) => s + (x._matchedAppCount || 1), 0);
              const groupCountBadge =
                appSubTab === "service"
                  ? `<span class="badge" style="background:#e9f1f0;color:#004650;font-weight:700">신청 ${g.items.length}구좌${totalGroupApps > g.items.length ? ` · ${totalGroupApps}건` : ""}</span>`
                  : `<span class="badge" style="background:#e9f1f0;color:#004650;font-weight:700">신청 ${g.items.length}건</span>`;
              const headerRow = `
                <tr class="cp-group-row ${collapsed ? "is-collapsed" : ""} ${activityClassFrom(g.groupActivity)}" title="${esc(activityTitleFrom(g.groupActivity))}" data-app-group-toggle="${esc(g.key)}">
                  <td colspan="${svcColSpan}">
                    <div class="cp-group-header-inner">
                      <div class="cp-group-left">
                        <button type="button" class="cp-group-toggle-btn" aria-label="접기/펼치기">▾</button>
                        ${namePhoneHtml(g.name, g.phone)}
                        ${groupCountBadge}
                        <small style="color:var(--muted)">${esc(g.partnerName)}</small>
                      </div>
                      <div class="cp-group-right">
                        ${appSubTab === "service" ? renderAccountMiniChips(g.personSummary) : ""}
                        ${isAdmin ? `<button type="button" class="btn btn-danger btn-sm cp-group-del-btn" data-del-app-group="${esc(g.key)}">고객 삭제</button>` : ""}
                      </div>
                    </div>
                  </td>
                </tr>
              `;
              const childRows = collapsed ? "" : g.items.map((a) => renderAppRow(a, true)).join("");
              return headerRow + childRows;
            })
            .join("");
        }
      } else {
        tbodyHtml = visibleFlat.length
          ? visibleFlat.map((a) => renderAppRow(a, false)).join("")
          : `<tr><td colspan="${appSubTab === "partner" ? (isAdmin ? 7 : 6) : svcColSpan}" style="text-align:center;padding:32px;color:var(--muted)">조건에 맞는 내역이 없습니다.</td></tr>`;
      }

      container.innerHTML = `
        <div class="card">
          <div class="card-head">
            <div>
              <h3>${serviceLabel(serviceType)} · 신청관리</h3>
              <p>관리 기준은 <strong>회원번호</strong>입니다. 신청 회원의 전체 가입 구좌와 어떤 구좌가 신청중/사용·완료/미신청인지 한눈에 확인합니다.</p>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button type="button" class="btn btn-sm ${appSubTab === "service" ? "btn-primary" : "btn-secondary"}" data-app-tab="service">서비스 신청 (${counts.service})${newPill(pendingCounts.service)}</button>
              ${
                isAdmin
                  ? `<button type="button" class="btn btn-sm ${appSubTab === "partner" ? "btn-primary" : "btn-secondary"}" data-app-tab="partner">제휴사 신청 (${counts.partner})${newPill(pendingCounts.partner)}</button>`
                  : ""
              }
              <button type="button" class="btn btn-sm ${appSubTab === "inquiry" ? "btn-primary" : "btn-secondary"}" data-app-tab="inquiry">1:1 문의 (${counts.inquiry})${newPill(pendingCounts.inquiry)}</button>
              <button type="button" class="btn btn-secondary btn-sm" id="exportAppsExcelBtn">📊 엑셀 다운로드</button>
              ${
                appSubTab === "service"
                  ? `<button type="button" class="btn btn-primary btn-sm" id="addServiceAppBtn">+ 서비스 신청 직접 등록</button>`
                  : ""
              }
            </div>
          </div>

          <div class="cp-filter-panel">
            ${renderDateFilterBarHtml("app", appFilterState, false)}
            <div class="cp-filter-row">
              ${
                appSubTab === "service"
                  ? `<select id="appServiceFilter" class="filter-select" style="min-width:170px">
                      <option value="all" ${appFilterState.serviceName === "all" ? "selected" : ""}>전체 서비스</option>
                      <option value="__care__" ${appFilterState.serviceName === "__care__" ? "selected" : ""}>[구분] 간병서비스 전체</option>
                      <option value="__other__" ${appFilterState.serviceName === "__other__" ? "selected" : ""}>[구분] 다른 서비스 전체</option>
                      ${
                        careFilterOpts.length
                          ? `<optgroup label="간병 서비스">${careFilterOpts.map((o) => `<option value="${esc(o.name)}" ${appFilterState.serviceName === o.name ? "selected" : ""}>${esc(o.name)}</option>`).join("")}</optgroup>`
                          : ""
                      }
                      ${
                        otherFilterOpts.length
                          ? `<optgroup label="건강·생활·기타 서비스">${otherFilterOpts.map((o) => `<option value="${esc(o.name)}" ${appFilterState.serviceName === o.name ? "selected" : ""}>${esc(o.name)}</option>`).join("")}</optgroup>`
                          : ""
                      }
                    </select>`
                  : ""
              }
              <select id="appStatusFilter" class="filter-select" style="min-width:120px">
                <option value="all" ${appFilterState.status === "all" ? "selected" : ""}>전체 상태</option>
                ${APP_STATUS_OPTIONS
                  .map((st) => `<option value="${st}" ${appFilterState.status === st ? "selected" : ""}>${st}</option>`)
                  .join("")}
              </select>
              <input id="appSearchInput" class="search-input" type="search" value="${esc(appFilterState.search)}" placeholder="통합검색: 이름, 연락처, 회원번호, 제휴사, 서비스명, 내용, 답변..." />
              <select id="appPageSizeSelect" class="filter-select" style="min-width:118px">
                <option value="20" ${appFilterState.pageSize === "20" ? "selected" : ""}>20개씩 보기</option>
                <option value="50" ${appFilterState.pageSize === "50" ? "selected" : ""}>50개씩 보기</option>
                <option value="100" ${appFilterState.pageSize === "100" ? "selected" : ""}>100개씩 보기</option>
                <option value="all" ${appFilterState.pageSize === "all" ? "selected" : ""}>전체 보기</option>
              </select>
              <button type="button" class="btn btn-primary btn-sm" id="appFilterApplyBtn" style="height:36px">검색</button>
              <button type="button" class="btn btn-secondary btn-sm" id="appFilterResetBtn" style="height:36px">초기화</button>
            </div>
          </div>

          <div class="cp-view-bar">
            <div class="cp-summary-strip">
              ${
                appSubTab === "service"
                  ? `<span class="cp-summary-pill">신청 구좌 <b>${rowRecords.length}개</b></span>
                     <span class="cp-summary-pill">총 신청 <b>${filtered.length}건</b></span>`
                  : `<span class="cp-summary-pill">조회 건수 <b>${filtered.length}건</b></span>`
              }
              ${canGroup ? `<span class="cp-summary-pill">신청 회원 <b>${groups.length}명</b></span>` : ""}
              ${appSubTab === "service" ? renderSlotLegendHtml() : `<span class="cp-summary-pill is-applying">진행/대기 <b>${cntPending}건</b></span><span class="cp-summary-pill is-used">완료 <b>${cntDone}건</b></span>`}
            </div>
            ${
              canGroup
                ? `<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                    ${
                      isGrouped && groups.length > 0
                        ? `<button type="button" class="btn btn-secondary btn-sm" id="appExpandAllBtn">전체 펼치기</button>
                           <button type="button" class="btn btn-secondary btn-sm" id="appCollapseAllBtn">전체 접기</button>`
                        : ""
                    }
                    <div class="cp-view-seg">
                      <button type="button" class="cp-view-btn ${isGrouped ? "is-active" : ""}" data-app-view="grouped">회원별 그룹</button>
                      <button type="button" class="cp-view-btn ${!isGrouped ? "is-active" : ""}" data-app-view="flat">개별 신청 건</button>
                    </div>
                  </div>`
                : ""
            }
          </div>

          <div class="table-wrap">
            <table class="data-table">
              <thead>${theadHtml}</thead>
              <tbody>${tbodyHtml}</tbody>
            </table>
          </div>
          ${
            !isAll && totalUnits > 0
              ? `<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-top:14px;padding-top:12px;border-top:1px solid var(--border);font-size:12.5px;color:var(--muted)">
                  <span>${isGrouped ? `전체 ${groups.length}명 (${rowRecords.length}${appSubTab === "service" ? "구좌" : "건"}) 중 ${startIdx + 1}~${Math.min(startIdx + visibleGroups.length, groups.length)}명 표시` : `전체 ${rowRecords.length}${appSubTab === "service" ? `구좌 (총 ${filtered.length}건)` : "건"} 중 ${startIdx + 1}~${Math.min(startIdx + visibleFlat.length, rowRecords.length)}${appSubTab === "service" ? "구좌" : "건"} 표시`}</span>
                  <div style="display:flex;align-items:center;gap:6px">
                    <button type="button" class="btn btn-secondary btn-sm" id="appPrevPageBtn" ${appFilterState.page <= 1 ? "disabled" : ""}>← 이전</button>
                    <span style="padding:0 8px;font-weight:700;color:var(--ink)">${appFilterState.page} / ${totalPages}</span>
                    <button type="button" class="btn btn-secondary btn-sm" id="appNextPageBtn" ${appFilterState.page >= totalPages ? "disabled" : ""}>다음 →</button>
                  </div>
                </div>`
              : ""
          }
        </div>
      `;

      // Sub-tab switch
      container.querySelectorAll("[data-app-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          appSubTab = btn.dataset.appTab;
          appFilterState.page = 1;
          appFilterState.serviceName = "all";
          renderApplicationsSection(container, ctx, serviceType);
        });
      });

      // Date filter presets
      bindDateFilterBar(container, "app", appFilterState, renderAppsUI);

      // Instant Filters
      container.querySelector("#appServiceFilter")?.addEventListener("change", (e) => {
        appFilterState.serviceName = e.target.value;
        appFilterState.page = 1;
        renderAppsUI();
      });
      container.querySelector("#appStatusFilter")?.addEventListener("change", (e) => {
        appFilterState.status = e.target.value;
        appFilterState.page = 1;
        renderAppsUI();
      });
      container.querySelector("#appPageSizeSelect")?.addEventListener("change", (e) => {
        appFilterState.pageSize = e.target.value;
        appFilterState.page = 1;
        renderAppsUI();
      });
      const applyAppSearch = () => {
        appFilterState.search = container.querySelector("#appSearchInput")?.value || "";
        appFilterState.page = 1;
        renderAppsUI();
      };
      container.querySelector("#appFilterApplyBtn")?.addEventListener("click", applyAppSearch);
      container.querySelector("#appSearchInput")?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") applyAppSearch();
      });
      container.querySelector("#appFilterResetBtn")?.addEventListener("click", () => {
        appFilterState.datePreset = "all";
        appFilterState.startDate = "";
        appFilterState.endDate = "";
        appFilterState.serviceName = "all";
        appFilterState.status = "all";
        appFilterState.search = "";
        appFilterState.page = 1;
        appFilterState.sortKey = "createdAt";
        appFilterState.sortDir = "desc";
        renderAppsUI();
      });

      // Sortable headers
      container.querySelectorAll("th[data-sort-key]").forEach((th) => {
        th.addEventListener("click", () => {
          const key = th.dataset.sortKey;
          if (appFilterState.sortKey === key) {
            appFilterState.sortDir = appFilterState.sortDir === "asc" ? "desc" : "asc";
          } else {
            appFilterState.sortKey = key;
            appFilterState.sortDir = key === "createdAt" || key === "accountCount" ? "desc" : "asc";
          }
          renderAppsUI();
        });
      });

      // View mode & collapse/expand
      container.querySelectorAll("[data-app-view]").forEach((btn) => {
        btn.addEventListener("click", () => {
          appFilterState.viewMode = btn.dataset.appView;
          appFilterState.page = 1;
          renderAppsUI();
        });
      });
      container.querySelector("#appExpandAllBtn")?.addEventListener("click", () => {
        appFilterState.collapsedGroups.clear();
        renderAppsUI();
      });
      container.querySelector("#appCollapseAllBtn")?.addEventListener("click", () => {
        groups.forEach((g) => appFilterState.collapsedGroups.add(g.key));
        renderAppsUI();
      });
      container.querySelectorAll("tr[data-app-group-toggle]").forEach((row) => {
        row.addEventListener("click", () => {
          const key = row.dataset.appGroupToggle;
          if (appFilterState.collapsedGroups.has(key)) appFilterState.collapsedGroups.delete(key);
          else appFilterState.collapsedGroups.add(key);
          renderAppsUI();
        });
      });

      // Pagination
      container.querySelector("#appPrevPageBtn")?.addEventListener("click", () => {
        if (appFilterState.page > 1) {
          appFilterState.page--;
          renderAppsUI();
        }
      });
      container.querySelector("#appNextPageBtn")?.addEventListener("click", () => {
        if (appFilterState.page < totalPages) {
          appFilterState.page++;
          renderAppsUI();
        }
      });

      // Excel Export
      container.querySelector("#exportAppsExcelBtn")?.addEventListener("click", () => {
        if (!filtered.length) {
          ctx.showToast("다운로드할 신청 내역이 없습니다.", "error");
          return;
        }
        const svcTitle = serviceType === "careplus" ? "케어플러스" : "라이프케어";
        if (appSubTab === "service") {
          const headers = [
            "접수일시",
            "서비스 구분",
            "회원번호",
            "신청자명",
            "연락처",
            "소속 제휴사",
            "서비스 분류",
            "신청 서비스명",
            "희망 이용일",
            "처리 상태",
            "사용 횟수/일",
            "총 보유구좌",
            "간병 대상자",
            "신청 내용 / 메모",
            "관리자 답변",
            "답변 일시",
            "스냅샷_제휴상품명",
            "스냅샷_가입일",
            "스냅샷_이용범위",
            "스냅샷_적용일",
            "스냅샷_종료일",
            "스냅샷_유효상태",
            "스냅샷_가족1인",
          ];
          const rows = filtered.map((a) => {
            const snap = a.memberSnapshot || {};
            const ct = `${a.memberCareTargetType || "본인"}${a.memberCareTargetRelation && a.memberCareTargetRelation !== "본인" ? `(${a.memberCareTargetRelation})` : ""} · ${a.memberCareTargetName || a.applicantName}`;
            const fam = snap.familyName
              ? `${snap.familyRelation || "-"} · ${snap.familyName} (${snap.familyPhone || "-"})`
              : "-";
            return [
              fmtDateTime(a.createdAt),
              svcTitle,
              a.memberLoginId || snap.loginId || "-",
              a.applicantName || "",
              a.phone || "",
              snap.partnerName || a.partnerName || "-",
              a.isCareService ? "간병 서비스" : "기타 서비스",
              a.serviceName || a.title || "",
              a.preferredDate || "-",
              a.status || "접수",
              a.memberUsageCount || 0,
              a.personSummary?.totalAccounts || 1,
              ct,
              a.message || "",
              a.adminReply || "",
              a.repliedAt ? fmtDateTime(a.repliedAt) : "-",
              snap.productName || "-",
              snap.enrolledAt || "-",
              snap.serviceScope || "-",
              snap.serviceStartDate || "-",
              snap.serviceEndDate || "-",
              snap.status || "-",
              fam,
            ];
          });
          exportStyledExcel({
            filename: `${serviceType}_서비스신청_${todayStr()}.xlsx`,
            sheetName: "서비스신청내역",
            headers,
            rows,
            centerCols: [0, 1, 2, 3, 4, 6, 8, 9, 10, 11, 15, 17, 19, 20, 21],
          });
        } else if (appSubTab === "partner") {
          const headers = [
            "접수일시",
            "서비스 구분",
            "회사·기관명",
            "담당자명",
            "연락처",
            "이메일",
            "제휴 희망 분야",
            "제안 내용",
            "처리 상태",
            "관리자 메모",
            "처리 일시",
          ];
          const rows = filtered.map((a) => [
            fmtDateTime(a.createdAt),
            svcTitle,
            a.company || "-",
            a.applicantName || "",
            a.phone || "",
            a.email || "",
            a.title || "",
            a.message || "",
            a.status || "접수",
            a.adminReply || "",
            a.repliedAt ? fmtDateTime(a.repliedAt) : "-",
          ]);
          exportStyledExcel({
            filename: `${serviceType}_제휴사신청_${todayStr()}.xlsx`,
            sheetName: "제휴사신청내역",
            headers,
            rows,
            centerCols: [0, 1, 3, 4, 8, 10],
          });
        } else {
          const headers = [
            "접수일시",
            "서비스 구분",
            "회원번호",
            "회원명",
            "연락처",
            "이메일",
            "소속 제휴사",
            "문의 제목",
            "문의 내용",
            "처리 상태",
            "관리자 답변",
            "답변 일시",
          ];
          const rows = filtered.map((a) => [
            fmtDateTime(a.createdAt),
            svcTitle,
            a.memberLoginId || "-",
            a.applicantName || "",
            a.phone || "",
            a.email || "",
            a.partnerName || "-",
            a.title || "",
            a.message || "",
            a.status || "접수",
            a.adminReply || "",
            a.repliedAt ? fmtDateTime(a.repliedAt) : "-",
          ]);
          exportStyledExcel({
            filename: `${serviceType}_1대1문의_${todayStr()}.xlsx`,
            sheetName: "1대1문의내역",
            headers,
            rows,
            centerCols: [0, 1, 2, 3, 4, 9, 11],
          });
        }
        ctx.showToast(`${filtered.length}건의 내역을 엑셀로 다운로드했습니다.`, "success");
      });

      // Direct register button
      container.querySelector("#addServiceAppBtn")?.addEventListener("click", openDirectRegisterModal);

      // Row click -> clicking a 3-slot toggle switches the inline displayed service/content;
      // clicking anywhere else opens the full tabbed detail modal for the currently displayed service!
      container.querySelectorAll("tr[data-open-app]").forEach((row) => {
        row.addEventListener("click", (e) => {
          if (e.target.closest("button, a, input, select")) return;
          const slotEl = e.target.closest("[data-slot-open]");
          if (slotEl && appSubTab === "service") {
            const rowKey = row.dataset.rowKey;
            const slotKey = slotEl.getAttribute("data-slot-open");
            if (rowKey && slotKey) {
              selectedSlotByAccount.set(rowKey, slotKey);
              renderAppsUI();
              return;
            }
          }
          const a = allItems.find((x) => x._id === row.dataset.openApp);
          if (a) openAppDetailModal(a, "current");
        });
      });

      // Delete button (single application)
      container.querySelectorAll("[data-del-app]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const lbl = btn.dataset.delLabel ? `[${btn.dataset.delLabel}] ` : "";
          if (!confirm(`이 ${lbl}신청 내역을 삭제하시겠습니까?`)) return;
          try {
            await ctx.cm("memberships:deleteApplication", { token: ctx.token, id: btn.dataset.delApp });
            ctx.showToast("삭제되었습니다.", "success");
            ctx.refreshBadges?.();
            renderApplicationsSection(container, ctx, serviceType);
          } catch (err) {
            ctx.showToast(err.message, "error");
          }
        });
      });

      // Delete customer group button (admin only)
      container.querySelectorAll("[data-del-app-group]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const g = groups.find((x) => x.key === btn.dataset.delAppGroup);
          if (!g) return;
          const appCount = g.allAppIds.length;
          const memberCount = g.allMemberIds.length;
          ctx.openModal(
            `고객 삭제 — ${g.name}`,
            `
              <div style="display:grid;gap:14px">
                <div style="padding:14px 16px;border-radius:12px;background:#fff5f5;border:1px solid #fecaca;color:#7f1d1d;font-size:13.5px;line-height:1.6">
                  <strong>${esc(g.name)}</strong> (${esc(g.phone || "-")}) · ${esc(g.partnerName)}<br>
                  연관 신청 내역 <strong>${appCount}건</strong>${memberCount > 0 ? ` · 연동 회원 구좌 <strong>${memberCount}개</strong>` : ""}
                </div>
                <p style="margin:0;font-size:13px;color:var(--muted);line-height:1.6">
                  삭제 범위를 선택해 주세요. 삭제된 데이터는 복구할 수 없습니다.
                </p>
                <div style="display:grid;gap:8px">
                  <button type="button" class="btn btn-secondary" id="delGroupAppsOnlyBtn" style="justify-content:center;border-color:#fca5a5;color:#b91c1c">
                    신청 내역만 삭제 (${appCount}건)
                  </button>
                  ${
                    memberCount > 0
                      ? `<button type="button" class="btn btn-danger" id="delGroupAllBtn" style="justify-content:center">
                          회원 + 신청·이용 내역 전체 삭제 (구좌 ${memberCount}개 · 신청 ${appCount}건)
                        </button>`
                      : ""
                  }
                  <button type="button" class="btn btn-secondary" id="delGroupCancelBtn" style="justify-content:center">취소</button>
                </div>
              </div>
            `
          );
          document.getElementById("delGroupCancelBtn")?.addEventListener("click", ctx.closeModal);
          const runDelete = async (alsoDeleteMembers) => {
            try {
              const res = await ctx.cm("memberships:deleteCustomerApplications", {
                token: ctx.token,
                serviceType,
                applicationIds: g.allAppIds,
                alsoDeleteMembers,
                memberIds: alsoDeleteMembers ? g.allMemberIds : undefined,
              });
              ctx.closeModal();
              ctx.showToast(
                alsoDeleteMembers
                  ? `회원 ${res.deletedMembers}구좌 및 신청 내역 ${res.deletedApps}건이 삭제되었습니다.`
                  : `신청 내역 ${res.deletedApps}건이 삭제되었습니다.`,
                "success"
              );
              ctx.refreshBadges?.();
              renderApplicationsSection(container, ctx, serviceType);
            } catch (err) {
              ctx.showToast(err.message, "error");
            }
          };
          document.getElementById("delGroupAppsOnlyBtn")?.addEventListener("click", () => {
            if (!confirm(`${g.name} 고객의 신청 내역 ${appCount}건을 삭제하시겠습니까?`)) return;
            runDelete(false);
          });
          document.getElementById("delGroupAllBtn")?.addEventListener("click", () => {
            if (!confirm(`${g.name} 고객의 회원 구좌 ${memberCount}개, 이용 내역, 신청 내역을 모두 영구 삭제하시겠습니까?`)) return;
            runDelete(true);
          });
        });
      });
    };

    renderAppsUI();
  }

  // ═══════════════════════════════════════════════════════
  // 5. STATS MANAGEMENT (통계관리)
  // ═══════════════════════════════════════════════════════
  async function renderStatsSection(container, ctx, serviceType) {
    const authArgs = ctx.authArgs();
    const stats = await ctx.cq("memberships:getMembershipStats", {
      ...authArgs,
      serviceType,
    });

    const maxPartner = Math.max(1, ...stats.byPartner.map((x) => x.count));
    const maxService = Math.max(1, ...stats.byService.map((x) => x.count));

    container.innerHTML = `
      <div class="kpi-grid" style="margin-bottom:20px">
        <div class="kpi-card">
          <span class="kpi-label">전체 등록 회원</span>
          <strong class="kpi-value">${stats.totalMembers}명</strong>
          <small class="kpi-sub">유효 ${stats.statusBreakdown.valid} · 중지 ${stats.statusBreakdown.paused} · 종료 ${stats.statusBreakdown.ended}</small>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">누적 서비스 이용</span>
          <strong class="kpi-value">${stats.totalUsageCount}회</strong>
          <small class="kpi-sub">이용 기록 ${stats.totalUsageRecords}건</small>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">서비스 신청 / 미처리</span>
          <strong class="kpi-value">${stats.appSummary.serviceTotal}건</strong>
          <small class="kpi-sub">신규 접수 ${stats.appSummary.servicePending}건</small>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">1:1 문의 / 제휴 신청</span>
          <strong class="kpi-value">${stats.appSummary.inquiryTotal + stats.appSummary.partnerTotal}건</strong>
          <small class="kpi-sub">문의 ${stats.appSummary.inquiryTotal} · 제휴 ${stats.appSummary.partnerTotal}</small>
        </div>
      </div>

      <div class="form-grid-2">
        <div class="card">
          <div class="card-head"><h3>제휴사별 회원 분포</h3></div>
          ${
            stats.byPartner.length
              ? stats.byPartner
                  .map(
                    (p) => `
                <div style="margin-bottom:12px">
                  <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px">
                    <strong>${esc(p.name)}</strong><span>${p.count}명</span>
                  </div>
                  <div style="height:8px;background:#eef2ee;border-radius:999px;overflow:hidden">
                    <div style="width:${Math.round((p.count / maxPartner) * 100)}%;height:100%;background:#213e36;border-radius:999px"></div>
                  </div>
                </div>`
                  )
                  .join("")
              : `<p style="color:var(--muted);font-size:13px">등록된 회원 데이터가 없습니다.</p>`
          }
        </div>

        <div class="card">
          <div class="card-head"><h3>서비스별 누적 이용 횟수</h3></div>
          ${
            stats.byService.length
              ? stats.byService
                  .map(
                    (s) => `
                <div style="margin-bottom:12px">
                  <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px">
                    <strong>${esc(s.name)}</strong><span>${s.count}회</span>
                  </div>
                  <div style="height:8px;background:#f5eef2;border-radius:999px;overflow:hidden">
                    <div style="width:${Math.round((s.count / maxService) * 100)}%;height:100%;background:#cf5486;border-radius:999px"></div>
                  </div>
                </div>`
                  )
                  .join("")
              : `<p style="color:var(--muted);font-size:13px">서비스 이용 이력이 없습니다.</p>`
          }
        </div>
      </div>
    `;
  }

  // ═══════════════════════════════════════════════════════
  // 6. SETTINGS (Admin: 서비스 설정 / Partner: 제휴사 계정·정보 직접 수정)
  // ═══════════════════════════════════════════════════════
  async function renderSettingsSection(container, ctx, serviceType) {
    if (ctx.role === "partner") {
      return renderPartnerSelfSettings(container, ctx);
    }

    const settings = await ctx.cq("memberships:getServiceSettings", {
      token: ctx.token,
      serviceType,
    });

    container.innerHTML = `
      <div class="card">
        <div class="card-head">
          <div>
            <h3>${serviceLabel(serviceType)} · 서비스 설정</h3>
            <p>해당 멤버십 서비스의 기본 운영 정보와 회원가입 정책을 설정합니다.</p>
          </div>
        </div>
        <form id="serviceSettingsForm">
          <label class="field">
            <span>서비스 표시명</span>
            <input name="displayName" required value="${esc(settings.displayName || "")}" />
          </label>
          <div class="form-grid-2">
            <label class="field">
              <span>고객센터 연락처</span>
              <input name="contactPhone" value="${esc(settings.contactPhone || "")}" />
            </label>
            <label class="field">
              <span>고객센터 이메일</span>
              <input name="contactEmail" type="email" value="${esc(settings.contactEmail || "")}" />
            </label>
          </div>
          <label class="field">
            <span>신규 가입 기본 유효기간 (일)</span>
            <input name="defaultValidDays" type="number" min="1" value="${esc(settings.defaultValidDays ?? 365)}" />
          </label>
          <label class="field">
            <span>안내 공지 문구</span>
            <textarea name="noticeText" rows="3" placeholder="마이페이지 및 서비스 신청 안내 문구">${esc(settings.noticeText || "")}</textarea>
          </label>
          <label style="display:flex;align-items:center;gap:8px;margin:10px 0 18px">
            <input type="checkbox" name="allowSelfSignup" ${settings.allowSelfSignup !== false ? "checked" : ""} /> 회원의 직접 회원가입 허용
          </label>
          <button type="submit" class="btn btn-primary">설정 저장하기</button>
        </form>
      </div>
    `;

    container.querySelector("#serviceSettingsForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await ctx.cm("memberships:saveServiceSettings", {
          token: ctx.token,
          serviceType,
          displayName: String(fd.get("displayName") || ""),
          contactPhone: String(fd.get("contactPhone") || ""),
          contactEmail: String(fd.get("contactEmail") || ""),
          defaultValidDays: Number(fd.get("defaultValidDays") || 365),
          noticeText: String(fd.get("noticeText") || ""),
          allowSelfSignup: Boolean(fd.get("allowSelfSignup")),
        });
        ctx.showToast("서비스 설정이 저장되었습니다.", "success");
      } catch (err) {
        ctx.showToast(err.message, "error");
      }
    });
  }

  async function renderPartnerSelfSettings(container, ctx) {
    const p = ctx.partner;
    container.innerHTML = `
      <div class="card">
        <div class="card-head">
          <div>
            <h3>제휴사 계정 · 정보 설정</h3>
            <p>제휴사 콘솔 로그인 아이디·비밀번호 및 담당자·주소 정보를 직접 수정할 수 있습니다.</p>
          </div>
        </div>
        <form id="partnerSelfSettingsForm">
          <div class="form-grid-2">
            <label class="field">
              <span>제휴사명 (변경은 본사 문의)</span>
              <input value="${esc(p.name)}" disabled />
            </label>
            <label class="field">
              <span>제휴사 코드</span>
              <input value="${esc(p.code)}" disabled />
            </label>
          </div>
          <div class="form-grid-2">
            <label class="field">
              <span>로그인 아이디 *</span>
              <input name="loginId" required value="${esc(p.loginId)}" />
            </label>
            <label class="field">
              <span>새 비밀번호 (변경 시에만 입력)</span>
              <input name="newPassword" type="password" placeholder="변경하지 않으려면 비워두세요" />
            </label>
          </div>
          <div class="form-grid-2">
            <label class="field">
              <span>담당자 성함</span>
              <input name="contactName" value="${esc(p.contactName || "")}" />
            </label>
            <label class="field">
              <span>연락처</span>
              <input name="phone" type="tel" inputmode="numeric" maxlength="13" value="${esc(p.phone || "")}" placeholder="010-0000-0000" />
            </label>
          </div>
          <div class="form-grid-2">
            <label class="field">
              <span>이메일</span>
              <input name="email" type="email" value="${esc(p.email || "")}" />
            </label>
            <label class="field">
              <span>사업자등록번호</span>
              <input name="businessNumber" value="${esc(p.businessNumber || "")}" />
            </label>
          </div>
          <label class="field">
            <span>주소</span>
            <div style="display:flex;gap:8px;align-items:center">
              <input name="address" id="partnerSelfAddressInput" value="${esc(p.address || "")}" placeholder="주소 검색을 눌러 도로명 주소를 선택하세요" style="flex:1" />
              <button type="button" class="btn btn-secondary" id="partnerSelfAddrSearchBtn" style="white-space:nowrap;flex-shrink:0">주소 검색</button>
            </div>
          </label>
          <label class="field">
            <span>상세주소</span>
            <input name="addressDetail" id="partnerSelfAddressDetailInput" value="" placeholder="동, 호수, 층 등 상세주소를 입력하세요" />
          </label>
          <button type="submit" class="btn btn-primary" style="margin-top:8px">제휴사 정보 저장</button>
        </form>
      </div>
    `;

    container.querySelector("#partnerSelfAddrSearchBtn")?.addEventListener("click", async () => {
      try {
        await openAddressSearch((addr) => {
          const addrEl = container.querySelector("#partnerSelfAddressInput");
          const detailEl = container.querySelector("#partnerSelfAddressDetailInput");
          if (addrEl) addrEl.value = addr;
          detailEl?.focus();
        });
      } catch (err) {
        ctx.showToast(err.message, "error");
      }
    });

    container.querySelector("#partnerSelfSettingsForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const fullAddress = [
        String(fd.get("address") || "").trim(),
        String(fd.get("addressDetail") || "").trim(),
      ]
        .filter(Boolean)
        .join(" ");
      try {
        const res = await ctx.cm("memberships:updatePartnerSelfSettings", {
          partnerToken: ctx.partnerToken,
          loginId: String(fd.get("loginId") || ""),
          newPassword: String(fd.get("newPassword") || "") || undefined,
          contactName: String(fd.get("contactName") || ""),
          phone: String(fd.get("phone") || ""),
          email: String(fd.get("email") || ""),
          address: fullAddress,
          businessNumber: String(fd.get("businessNumber") || ""),
        });
        if (ctx.onPartnerUpdated && res.partner) ctx.onPartnerUpdated(res.partner);
        ctx.showToast("제휴사 계정 및 정보가 저장되었습니다.", "success");
      } catch (err) {
        ctx.showToast(err.message, "error");
      }
    });
  }

  // Public dispatcher
  window.AdminMembership = {
    renderPartnersHub,
    renderPartnerSelfSettings,
    async renderServiceView(container, ctx, serviceType, section) {
      if (section === "members") return renderMembersSection(container, ctx, serviceType);
      if (section === "services") return renderServicesSection(container, ctx, serviceType);
      if (section === "applications") return renderApplicationsSection(container, ctx, serviceType);
      if (section === "stats") return renderStatsSection(container, ctx, serviceType);
      if (section === "settings") return renderSettingsSection(container, ctx, serviceType);
    },
  };
})();
