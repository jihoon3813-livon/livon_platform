/* Shared Membership & Partner Management Module for Admin Console & Partner Console */
(() => {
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

  function appStatusBadge(st) {
    if (st === "완료") return `<span class="badge status-completed">${esc(st)}</span>`;
    if (st === "확인중") return `<span class="badge status-consulting">${esc(st)}</span>`;
    if (st === "보류") return `<span class="badge status-hold">${esc(st)}</span>`;
    if (st === "취소") return `<span class="badge status-cancelled">${esc(st)}</span>`;
    return `<span class="badge status-pending">${esc(st || "접수")}</span>`;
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

  function mapExcelRow(raw) {
    const pick = (...keys) => {
      for (const k of keys) {
        if (raw[k] !== undefined && String(raw[k]).trim() !== "") return String(raw[k]).trim();
      }
      return "";
    };
    return {
      partnerName: pick("제휴사", "제휴사명", "소속제휴사", "partnerName", "partner"),
      loginId: pick("회원번호", "회원아이디", "아이디", "loginId", "id", "ID"),
      password: pick("비밀번호", "패스워드", "password", "pw"),
      name: pick("회원명", "이름", "성함", "name"),
      phone: pick("연락처", "휴대폰", "전화번호", "phone"),
      email: pick("이메일", "email"),
      productName: pick("상품명", "제휴상품명", "productName", "product") || "제휴 멤버십",
      enrolledAt: pick("가입일", "enrolledAt"),
      serviceScope: pick("서비스이용범위", "서비스 이용 범위", "이용범위", "serviceScope"),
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
      "비밀번호",
      "회원명",
      "연락처",
      "이메일",
      "상품명",
      "가입일",
      "서비스 이용 범위",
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
            "1234",
            "홍길동",
            "010-1234-5678",
            "hong@example.com",
            "케어PLUS 6 (SPECIAL)",
            todayStr(),
            "간병인 지원 최장 6일 + 건강관리 3종",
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
            "1234",
            "김영희",
            "010-9876-5432",
            "kim@example.com",
            "라이프케어 160",
            todayStr(),
            "간병·병원 동행·가사 지원·스마트 홈케어",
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
          const isCenterCol = [1, 2, 3, 4, 7, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18].includes(C);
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
                  ? partners
                      .map((p) => {
                        const badges = (p.allowedServices || [])
                          .map((s) =>
                            s === "careplus"
                              ? `<span class="badge status-completed">케어플러스</span>`
                              : `<span class="badge status-consulting">라이프케어</span>`
                          )
                          .join(" ");
                        return `<tr>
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
  const memberFilterState = { partnerId: "all", status: "all", search: "", pageSize: "20", page: 1 };

  async function renderMembersSection(container, ctx, serviceType) {
    const authArgs = ctx.authArgs();
    const data = await ctx.cq("memberships:listMembers", {
      ...authArgs,
      serviceType,
      partnerId: memberFilterState.partnerId,
      status: memberFilterState.status,
      search: memberFilterState.search,
    });
    const { members, partners } = data;
    const selectedIds = new Set();

    const isAll = memberFilterState.pageSize === "all";
    const pageSizeNum = isAll ? Math.max(1, members.length) : Number(memberFilterState.pageSize || 20);
    const totalPages = isAll ? 1 : Math.max(1, Math.ceil(members.length / pageSizeNum));
    if (memberFilterState.page > totalPages) memberFilterState.page = totalPages;
    if (memberFilterState.page < 1) memberFilterState.page = 1;
    const startIdx = isAll ? 0 : (memberFilterState.page - 1) * pageSizeNum;
    const visibleMembers = isAll ? members : members.slice(startIdx, startIdx + pageSizeNum);

    const updateBulkBtn = () => {
      const btn = container.querySelector("#bulkDeleteMembersBtn");
      if (btn) {
        btn.disabled = selectedIds.size === 0;
        btn.textContent = `선택 삭제 (${selectedIds.size})`;
      }
    };

    container.innerHTML = `
      <div class="card">
        <div class="card-head">
          <div>
            <h3>${serviceLabel(serviceType)} · 회원관리 (${members.length}명)</h3>
            <p>개별 회원 등록·수정·삭제 및 엑셀(.xlsx/.csv) 일괄 등록과 선택 삭제를 지원합니다.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn btn-secondary btn-sm" id="memberHistoryBtn">🕒 히스토리</button>
            <button type="button" class="btn btn-secondary btn-sm" id="exportMembersExcelBtn">📊 엑셀 다운로드</button>
            <button type="button" class="btn btn-secondary btn-sm" id="downloadTemplateBtn">📄 엑셀 양식</button>
            <button type="button" class="btn btn-secondary btn-sm" id="bulkUploadBtn">📥 엑셀 일괄 등록</button>
            <button type="button" class="btn btn-danger btn-sm" id="bulkDeleteMembersBtn" disabled>선택 삭제 (0)</button>
            <button type="button" class="btn btn-primary btn-sm" id="addMemberBtn">+ 개별 회원 등록</button>
          </div>
        </div>

        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px">
          ${
            ctx.role === "admin"
              ? `<select id="memPartnerFilter" class="filter-select" style="min-width:160px">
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
          <select id="memStatusFilter" class="filter-select" style="min-width:120px">
            <option value="all" ${memberFilterState.status === "all" ? "selected" : ""}>전체 상태</option>
            <option value="유효" ${memberFilterState.status === "유효" ? "selected" : ""}>유효</option>
            <option value="중지" ${memberFilterState.status === "중지" ? "selected" : ""}>중지</option>
            <option value="종료" ${memberFilterState.status === "종료" ? "selected" : ""}>종료</option>
          </select>
          <input id="memSearchInput" type="search" value="${esc(memberFilterState.search)}" placeholder="회원명, 회원번호, 연락처, 상품명 검색..." style="flex:1;min-width:200px;padding:8px 12px;border:1px solid var(--border);border-radius:8px" />
          <select id="memPageSizeSelect" class="filter-select" style="min-width:125px">
            <option value="20" ${memberFilterState.pageSize === "20" ? "selected" : ""}>20개씩 보기</option>
            <option value="50" ${memberFilterState.pageSize === "50" ? "selected" : ""}>50개씩 보기</option>
            <option value="100" ${memberFilterState.pageSize === "100" ? "selected" : ""}>100개씩 보기</option>
            <option value="all" ${memberFilterState.pageSize === "all" ? "selected" : ""}>전체 보기</option>
          </select>
          <button type="button" class="btn btn-secondary btn-sm" id="memFilterApplyBtn">검색</button>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th style="width:36px"><input type="checkbox" id="selectAllMembersChk" /></th>
                <th>등록일</th>
                <th>수정일</th>
                <th>제휴사 구분</th>
                <th>회원명 / 회원번호</th>
                <th>연락처</th>
                <th>제휴상품명</th>
                <th>간병대상자 / 가족</th>
                <th>적용일 ~ 종료일</th>
                <th>유효상태</th>
                <th>관리</th>
              </tr>
            </thead>
            <tbody>
              ${
                visibleMembers.length
                  ? visibleMembers
                      .map(
                        (m) => `<tr class="mem-row" data-view-member="${esc(m._id)}" style="cursor:pointer">
                          <td><input type="checkbox" class="mem-row-chk" value="${esc(m._id)}" /></td>
                          <td><small style="color:var(--muted)">${fmtDate(m.createdAt)}</small></td>
                          <td><small style="color:${m.updatedAt && m.updatedAt > m.createdAt ? "#1b312a;font-weight:650" : "var(--muted)"}">${fmtDate(m.updatedAt || m.createdAt)}</small></td>
                          <td><strong>${esc(m.partnerName)}</strong></td>
                          <td><strong>${esc(m.name)}</strong><br><small style="color:var(--muted)">${esc(m.loginId)}</small></td>
                          <td>${esc(m.phone)}</td>
                          <td>${esc(m.productName)}<br><small style="color:var(--muted)">가입일: ${esc(m.enrolledAt || "-")}</small></td>
                          <td>
                            <div style="font-size:12px"><small style="color:var(--muted)">간병:</small> <strong>${esc(m.careTargetRelation || m.careTargetType || "본인")}</strong></div>
                            <div style="font-size:12px"><small style="color:var(--muted)">가족:</small> ${esc(m.familyRelation || "-")}</div>
                          </td>
                          <td><small>${esc(m.serviceStartDate || "-")} ~<br>${esc(m.serviceEndDate || "-")}</small></td>
                          <td>${memberStatusBadge(m.status)}</td>
                          <td style="white-space:nowrap">
                            <button type="button" class="btn btn-secondary btn-sm" data-edit-member="${esc(m._id)}">수정</button>
                            <button type="button" class="btn btn-danger btn-sm" data-del-member="${esc(m._id)}">삭제</button>
                          </td>
                        </tr>`
                      )
                      .join("")
                  : `<tr><td colspan="11" style="text-align:center;padding:32px;color:var(--muted)">등록된 회원이 없습니다.</td></tr>`
              }
            </tbody>
          </table>
        </div>
        ${
          !isAll && members.length > 0
            ? `<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-top:14px;padding-top:12px;border-top:1px solid var(--border);font-size:12.5px;color:var(--muted)">
                <span>전체 ${members.length}명 중 ${startIdx + 1}~${Math.min(startIdx + visibleMembers.length, members.length)}명 표시</span>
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

    // Filters & Page Size
    const applyFilter = () => {
      memberFilterState.partnerId = container.querySelector("#memPartnerFilter")?.value || "all";
      memberFilterState.status = container.querySelector("#memStatusFilter")?.value || "all";
      memberFilterState.search = container.querySelector("#memSearchInput")?.value || "";
      memberFilterState.pageSize = container.querySelector("#memPageSizeSelect")?.value || "20";
      memberFilterState.page = 1;
      renderMembersSection(container, ctx, serviceType);
    };
    container.querySelector("#memPartnerFilter")?.addEventListener("change", applyFilter);
    container.querySelector("#memStatusFilter")?.addEventListener("change", applyFilter);
    container.querySelector("#memPageSizeSelect")?.addEventListener("change", applyFilter);
    container.querySelector("#memFilterApplyBtn")?.addEventListener("click", applyFilter);
    container.querySelector("#memSearchInput")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") applyFilter();
    });
    container.querySelector("#memPrevPageBtn")?.addEventListener("click", () => {
      if (memberFilterState.page > 1) {
        memberFilterState.page--;
        renderMembersSection(container, ctx, serviceType);
      }
    });
    container.querySelector("#memNextPageBtn")?.addEventListener("click", () => {
      if (memberFilterState.page < totalPages) {
        memberFilterState.page++;
        renderMembersSection(container, ctx, serviceType);
      }
    });

    // Checkboxes
    const selectAll = container.querySelector("#selectAllMembersChk");
    const rowChks = container.querySelectorAll(".mem-row-chk");
    selectAll?.addEventListener("change", () => {
      rowChks.forEach((chk) => {
        chk.checked = selectAll.checked;
        if (chk.checked) selectedIds.add(chk.value);
        else selectedIds.delete(chk.value);
      });
      updateBulkBtn();
    });
    rowChks.forEach((chk) => {
      chk.addEventListener("change", () => {
        if (chk.checked) selectedIds.add(chk.value);
        else selectedIds.delete(chk.value);
        updateBulkBtn();
      });
    });

    // Bulk Delete
    container.querySelector("#bulkDeleteMembersBtn")?.addEventListener("click", async () => {
      if (selectedIds.size === 0) return;
      if (!confirm(`선택한 ${selectedIds.size}명의 회원을 정말 삭제하시겠습니까?`)) return;
      try {
        const res = await ctx.cm("memberships:deleteMembers", {
          ...authArgs,
          serviceType,
          ids: Array.from(selectedIds),
        });
        ctx.showToast(`${res.deleted}명의 회원이 삭제되었습니다.`, "success");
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
      if (!members.length) {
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
        "간병대상자 구분",
        "간병대상자 관계",
        "간병대상자명",
        "간병대상자 연락처",
        "가족1인 관계",
        "가족1인 성함",
        "가족1인 연락처",
        "메모",
      ];
      const rows = members.map((m) => [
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
        m.careTargetType || "본인",
        m.careTargetRelation || (m.careTargetType === "직계가족" ? "" : "본인"),
        m.careTargetName || m.name || "",
        m.careTargetPhone || m.phone || "",
        m.familyRelation || "",
        m.familyName || "",
        m.familyPhone || "",
        m.memo || "",
      ]);
      exportStyledExcel({
        filename: `${serviceType}_회원목록_${todayStr()}.xlsx`,
        sheetName: "회원목록",
        headers,
        rows,
        centerCols: [0, 1, 3, 4, 5, 8, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19],
      });
      ctx.showToast(`${members.length}명의 회원 정보를 엑셀로 다운로드했습니다.`, "success");
    });

    // Member Detail Modal (click on member name)
    const openMemberDetailModal = (m) => {
      ctx.openModal(
        `회원 상세 정보 — ${m.name}`,
        `
        <div style="display:grid;gap:14px">
          <div style="background:linear-gradient(135deg,#1b312a 0%,#2b4c40 100%);color:#fff;border-radius:16px;padding:20px 22px;display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap">
            <div>
              <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
                <span style="padding:3px 10px;border-radius:999px;background:rgba(255,255,255,.16);font-size:11px;font-weight:700">${esc(m.partnerName)}</span>
                ${memberStatusBadge(m.status)}
              </div>
              <h4 style="margin:0;font-size:21px;font-weight:750">${esc(m.name)} <span style="font-size:13px;font-weight:500;opacity:.8">(${esc(m.loginId)})</span></h4>
              <div style="font-size:12px;opacity:.8;margin-top:4px">등록일 ${fmtDate(m.createdAt)} · ${esc(m.phone)}</div>
            </div>
            <button type="button" class="btn btn-sm" id="detailToEditBtn" style="background:#fff;color:#1b312a;font-weight:700;border-radius:999px;padding:8px 16px">정보 수정하기 ✎</button>
          </div>

          <div class="modal-section-card" style="margin-bottom:0">
            <div class="modal-section-title"><span class="modal-section-num">01</span>회원 기본 정보</div>
            <div class="form-grid-2" style="font-size:13px;color:#2c3f37">
              <div><span style="color:#73847a;display:block;font-size:11.5px">연락처</span><strong>${esc(m.phone || "-")}</strong></div>
              <div><span style="color:#73847a;display:block;font-size:11.5px">이메일</span><strong>${esc(m.email || "미등록")}</strong></div>
              <div style="grid-column:1 / -1;margin-top:6px"><span style="color:#73847a;display:block;font-size:11.5px">주소</span><strong>${esc(m.address || "미등록")}</strong></div>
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
              <div class="modal-section-title"><span class="modal-section-num">03</span>간병 대상자</div>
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
    };

    // Single Member Form Modal (Refined Sectioned Cards)
    const openMemberModal = (member = null) => {
      const defaultProduct =
        serviceType === "careplus" ? "케어PLUS 6 (SPECIAL)" : "라이프케어 160";
      const defaultScope =
        serviceType === "careplus"
          ? "전문 간병인 지원 + 건강관리 3종"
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
                      ? [
                          "케어PLUS 3 (LITE)",
                          "케어PLUS 6 (SPECIAL)",
                          "케어PLUS 9 (PREMIUM)",
                        ]
                          .map(
                            (opt) =>
                              `<option value="${esc(opt)}" ${(member?.productName || defaultProduct) === opt ? "selected" : ""}>${esc(opt)}</option>`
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
          if (prodSel.value.includes("3")) scopeInp.value = "간병인 지원 최장 3일 + 건강관리 3종";
          else if (prodSel.value.includes("6")) scopeInp.value = "간병인 지원 최장 6일 + 건강관리 3종";
          else if (prodSel.value.includes("9")) scopeInp.value = "간병인 지원 최장 9일 + 건강관리 3종";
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
          parsedRows = rawRows.map(mapExcelRow).filter((r) => r.loginId && r.name);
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
        const m = members.find((x) => x._id === row.dataset.viewMember);
        if (m) openMemberDetailModal(m);
      });
    });
    container.querySelectorAll("[data-edit-member]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const m = members.find((x) => x._id === btn.dataset.editMember);
        if (m) openMemberModal(m);
      });
    });
    container.querySelectorAll("[data-del-member]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!confirm("정말 이 회원을 삭제하시겠습니까?")) return;
        try {
          await ctx.cm("memberships:deleteMembers", {
            ...authArgs,
            serviceType,
            ids: [btn.dataset.delMember],
          });
          ctx.showToast("회원이 삭제되었습니다.", "success");
          ctx.refreshBadges?.();
          renderMembersSection(container, ctx, serviceType);
        } catch (err) {
          ctx.showToast(err.message, "error");
        }
      });
    });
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
                  ? catalog
                      .map(
                        (c) => `<tr>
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

  async function renderApplicationsSection(container, ctx, serviceType) {
    if (ctx.role === "partner" && appSubTab === "partner") appSubTab = "service";
    const authArgs = ctx.authArgs();
    const { items, counts, pendingCounts = {} } = await ctx.cq("memberships:listApplications", {
      ...authArgs,
      serviceType,
      kind: appSubTab,
    });
    const newPill = (n) =>
      n > 0
        ? `<span style="margin-left:5px;padding:1px 6px;border-radius:999px;background:#cf5486;color:#fff;font-size:10.5px;font-weight:800">${n}</span>`
        : "";

    container.innerHTML = `
      <div class="card">
        <div class="card-head">
          <div>
            <h3>${serviceLabel(serviceType)} · 신청관리</h3>
            <p>서비스 신청, 제휴사 신청, 회원 1:1 문의를 확인하고 처리 상태와 답변을 등록합니다.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn btn-sm ${appSubTab === "service" ? "btn-primary" : "btn-secondary"}" data-app-tab="service">서비스 신청 (${counts.service})${newPill(pendingCounts.service)}</button>
            ${
              ctx.role === "admin"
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

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>접수일시</th>
                <th>${appSubTab === "partner" ? "회사·기관명 / 담당자" : "신청자 / 제휴사"}</th>
                <th>연락처</th>
                <th>${appSubTab === "service" ? "신청 서비스 / 희망일" : "제목 / 구분"}</th>
                <th>내용</th>
                <th>상태</th>
                ${ctx.role === "admin" ? "<th>관리</th>" : ""}
              </tr>
            </thead>
            <tbody>
              ${
                items.length
                  ? items
                      .map(
                        (a) => `<tr class="app-row" data-open-app="${esc(a._id)}" style="cursor:pointer">
                          <td><small>${fmtDateTime(a.createdAt)}</small></td>
                          <td><strong>${esc(appSubTab === "partner" ? a.company || a.applicantName : a.applicantName)}</strong><br><small style="color:var(--muted)">${esc(appSubTab === "partner" ? a.applicantName : a.partnerName || "-")}</small></td>
                          <td>${esc(a.phone)}</td>
                          <td><strong>${esc(a.serviceName || a.title || "-")}</strong>${a.preferredDate ? `<br><small style="color:var(--muted)">희망일: ${esc(a.preferredDate)}</small>` : ""}</td>
                          <td style="max-width:240px"><div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(a.message)}</div>${a.adminReply ? `<small style="color:#166534">✓ 답변 등록됨</small>` : ""}</td>
                          <td>${appStatusBadge(a.status)}</td>
                          ${
                            ctx.role === "admin"
                              ? `<td style="white-space:nowrap">
                                  <button type="button" class="btn btn-danger btn-sm" data-del-app="${esc(a._id)}">삭제</button>
                                </td>`
                              : ""
                          }
                        </tr>`
                      )
                      .join("")
                  : `<tr><td colspan="${ctx.role === "admin" ? 7 : 6}" style="text-align:center;padding:32px;color:var(--muted)">접수된 내역이 없습니다.</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.querySelectorAll("[data-app-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        appSubTab = btn.dataset.appTab;
        renderApplicationsSection(container, ctx, serviceType);
      });
    });

    container.querySelector("#exportAppsExcelBtn")?.addEventListener("click", () => {
      if (!items.length) {
        ctx.showToast("다운로드할 신청 내역이 없습니다.", "error");
        return;
      }
      const svcTitle = serviceType === "careplus" ? "케어플러스" : "라이프케어";
      if (appSubTab === "service") {
        const headers = [
          "접수일시",
          "서비스 구분",
          "신청자명",
          "연락처",
          "소속 제휴사",
          "신청 서비스명",
          "희망 이용일",
          "처리 상태",
          "신청 내용 / 메모",
          "관리자 답변",
          "답변 일시",
          "스냅샷_회원번호",
          "스냅샷_제휴상품명",
          "스냅샷_가입일",
          "스냅샷_이용범위",
          "스냅샷_적용일",
          "스냅샷_종료일",
          "스냅샷_유효상태",
          "스냅샷_간병대상자",
          "스냅샷_가족1인",
        ];
        const rows = items.map((a) => {
          const snap = a.memberSnapshot || {};
          const ct = snap.careTargetName
            ? `${snap.careTargetType || "본인"}${snap.careTargetRelation && snap.careTargetRelation !== "본인" ? `(${snap.careTargetRelation})` : ""} · ${snap.careTargetName} (${snap.careTargetPhone || "-"})`
            : "-";
          const fam = snap.familyName
            ? `${snap.familyRelation || "-"} · ${snap.familyName} (${snap.familyPhone || "-"})`
            : "-";
          return [
            fmtDateTime(a.createdAt),
            svcTitle,
            a.applicantName || "",
            a.phone || "",
            snap.partnerName || a.partnerName || "-",
            a.serviceName || a.title || "",
            a.preferredDate || "-",
            a.status || "접수",
            a.message || "",
            a.adminReply || "",
            a.repliedAt ? fmtDateTime(a.repliedAt) : "-",
            snap.loginId || "-",
            snap.productName || "-",
            snap.enrolledAt || "-",
            snap.serviceScope || "-",
            snap.serviceStartDate || "-",
            snap.serviceEndDate || "-",
            snap.status || "-",
            ct,
            fam,
          ];
        });
        exportStyledExcel({
          filename: `${serviceType}_서비스신청_${todayStr()}.xlsx`,
          sheetName: "서비스신청내역",
          headers,
          rows,
          centerCols: [0, 1, 2, 3, 6, 7, 10, 11, 13, 15, 16, 17],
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
        const rows = items.map((a) => [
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
        const rows = items.map((a) => [
          fmtDateTime(a.createdAt),
          svcTitle,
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
          centerCols: [0, 1, 2, 3, 8, 10],
        });
      }
      ctx.showToast(`${items.length}건의 내역을 엑셀로 다운로드했습니다.`, "success");
    });

    container.querySelector("#addServiceAppBtn")?.addEventListener("click", async () => {
      const svcData = await ctx.cq("memberships:getServiceManagementData", {
        ...authArgs,
        serviceType,
      });
      const catalogItems = (svcData.catalog || []).filter((c) => c.isActive);
      const serviceNames = catalogItems.length
        ? catalogItems.map((c) => c.name)
        : serviceType === "careplus"
          ? ["전문 간병인 지원", "평상시 건강관리", "가족 건강관리", "주요질병 치료지원"]
          : ["맞춤 간병 지원", "병원 동행 서비스", "가사·생활 지원", "스마트 홈케어"];

      let searchedMembers = [];
      let selectedMemberId = "";

      ctx.openModal(
        `${serviceLabel(serviceType)} · 서비스 신청 직접 등록`,
        `
        <form id="directServiceAppForm" style="display:grid;gap:14px">
          <div class="modal-section-card" style="margin-bottom:0">
            <div class="modal-section-title"><span class="modal-section-num">01</span>회원 조회 (필수)</div>
            <div style="display:flex;gap:8px">
              <input id="directAppSearchInput" type="search" placeholder="회원명, 연락처 또는 회원번호 입력 후 검색..." style="flex:1" />
              <button type="button" class="btn btn-secondary btn-sm" id="directAppSearchBtn" style="white-space:nowrap">회원 조회</button>
            </div>
          </div>

          <div class="modal-section-card" style="margin-bottom:0">
            <div class="modal-section-title"><span class="modal-section-num">02</span>회원 선택 *</div>
            <div id="directAppMemberResults" style="max-height:190px;overflow-y:auto;border:1px solid #eaeee9;border-radius:10px;padding:10px;font-size:12.5px;color:var(--muted)">
              먼저 위에서 회원을 조회해 주세요.
            </div>
          </div>

          <div class="modal-section-card" style="margin-bottom:0">
            <div class="modal-section-title"><span class="modal-section-num">03</span>항목 선택 *</div>
            <label class="field" style="margin-bottom:0">
              <span>신청 서비스 항목 *</span>
              <select name="serviceName" id="directAppServiceSel" required>
                ${serviceNames.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join("")}
              </select>
            </label>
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
                  <option value="접수" selected>접수</option>
                  <option value="확인중">확인중</option>
                  <option value="완료">완료</option>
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
      const serviceSel = document.getElementById("directAppServiceSel");
      const resultsEl = document.getElementById("directAppMemberResults");
      const submitBtn = document.getElementById("submitDirectAppBtn");

      const renderMemberResults = () => {
        if (!searchInput.value.trim()) {
          resultsEl.innerHTML = `<span style="color:var(--muted)">먼저 위에서 회원을 검색해 주세요.</span>`;
          submitBtn.disabled = true;
          return;
        }
        if (searchedMembers.length === 0) {
          resultsEl.innerHTML = `<span style="color:var(--danger)">검색된 회원이 없습니다. 이름·연락처·아이디를 다시 확인해 주세요.</span>`;
          submitBtn.disabled = true;
          return;
        }
        const chosenSvc = serviceSel.value;
        resultsEl.innerHTML = searchedMembers
          .map((m) => {
            const checked = selectedMemberId === m._id ? "checked" : "";
            return `
              <label style="display:flex;align-items:flex-start;gap:10px;padding:9px 10px;border-radius:8px;border:1px solid ${checked ? "var(--rose)" : "#eaeee9"};background:${checked ? "#fdf7f9" : "#fbfcfa"};margin-bottom:6px;cursor:pointer">
                <input type="radio" name="selectedMemberId" value="${esc(m._id)}" ${checked} style="margin-top:3px" />
                <div style="display:grid;gap:2px;font-size:12.5px">
                  <div><strong>${esc(m.name)}</strong> (${esc(m.phone)}) · <span style="color:#1b312a;font-weight:600">${esc(m.partnerName)}</span> ${memberStatusBadge(m.status)}</div>
                  <div style="color:var(--muted);font-size:11.5px">상품: ${esc(m.productName)} · 범위: ${esc(m.serviceScope || "-")} · 선택 항목: <b>${esc(chosenSvc)}</b></div>
                </div>
              </label>
            `;
          })
          .join("");

        resultsEl.querySelectorAll('input[name="selectedMemberId"]').forEach((r) => {
          r.addEventListener("change", () => {
            selectedMemberId = r.value;
            submitBtn.disabled = !selectedMemberId;
            renderMemberResults();
          });
        });
      };

      const runMemberSearch = async () => {
        const q = searchInput.value.trim();
        if (!q) {
          ctx.showToast("검색할 회원명, 연락처 또는 아이디를 입력해 주세요.", "error");
          return;
        }
        resultsEl.innerHTML = `<span style="color:var(--muted)">회원을 검색하는 중...</span>`;
        try {
          const res = await ctx.cq("memberships:listMembers", {
            ...authArgs,
            serviceType,
            search: q,
          });
          searchedMembers = res.members || [];
          selectedMemberId = "";
          submitBtn.disabled = true;
          renderMemberResults();
        } catch (err) {
          resultsEl.innerHTML = `<span style="color:var(--danger)">${esc(err.message)}</span>`;
        }
      };

      document.getElementById("directAppSearchBtn")?.addEventListener("click", runMemberSearch);
      searchInput?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          runMemberSearch();
        }
      });
      serviceSel?.addEventListener("change", () => {
        if (searchedMembers.length) renderMemberResults();
      });
      document.getElementById("cancelDirectAppBtn")?.addEventListener("click", ctx.closeModal);

      document.getElementById("directServiceAppForm")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!selectedMemberId) {
          ctx.showToast("회원을 검색한 후 대상 회원을 선택해 주세요.", "error");
          return;
        }
        const fd = new FormData(e.target);
        submitBtn.disabled = true;
        try {
          await ctx.cm("memberships:createServiceApplicationByActor", {
            ...authArgs,
            serviceType,
            memberId: selectedMemberId,
            serviceName: String(fd.get("serviceName") || ""),
            preferredDate: String(fd.get("preferredDate") || ""),
            status: String(fd.get("status") || "접수"),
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
    });

    container.querySelectorAll("tr[data-open-app]").forEach((row) => {
      row.addEventListener("click", (e) => {
        if (e.target.closest("button, a, input")) return;
        const a = items.find((x) => x._id === row.dataset.openApp);
        if (!a) return;
        const snap = a.memberSnapshot || {};
        const isServiceApp = a.kind === "service";

        ctx.openModal(
          isServiceApp ? `고객 상세 카드 — ${a.applicantName}` : `신청 상세 및 답변 처리`,
          `
          <div style="display:grid;gap:14px">
            <div style="background:linear-gradient(135deg,#1b312a 0%,#2b4c40 100%);color:#fff;border-radius:16px;padding:20px 22px;display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap">
              <div>
                <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap">
                  <span style="padding:3px 10px;border-radius:999px;background:rgba(255,255,255,.16);font-size:11px;font-weight:700">${esc(snap.partnerName || a.partnerName || a.company || "제휴 신청")}</span>
                  ${appStatusBadge(a.status)}
                  ${isServiceApp && snap.status && snap.status !== "-" ? memberStatusBadge(snap.status) : ""}
                </div>
                <h4 style="margin:0;font-size:21px;font-weight:750;letter-spacing:-0.02em">${esc(isServiceApp ? a.applicantName : (a.company || a.applicantName))}</h4>
                <div style="font-size:12.5px;opacity:.85;margin-top:4px">${esc(a.phone)} · 접수 ${fmtDateTime(a.createdAt)}</div>
              </div>
              ${
                isServiceApp
                  ? `<div style="background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.2);border-radius:12px;padding:10px 16px;text-align:right">
                      <div style="font-size:10.5px;opacity:.78;letter-spacing:.06em">신청 서비스</div>
                      <div style="font-size:15px;font-weight:750;margin-top:2px">${esc(a.serviceName || a.title || "-")}</div>
                    </div>`
                  : ""
              }
            </div>

            ${
              isServiceApp
                ? `
                <div class="modal-section-card" style="margin-bottom:0">
                  <div class="modal-section-title"><span class="modal-section-num">01</span>서비스 신청 정보</div>
                  <div class="form-grid-2" style="font-size:13px;color:#2c3f37;margin-bottom:12px">
                    <div><span style="color:#73847a;display:block;font-size:11.5px;margin-bottom:2px">신청 서비스명</span><strong style="font-size:14px">${esc(a.serviceName || a.title || "-")}</strong></div>
                    <div><span style="color:#73847a;display:block;font-size:11.5px;margin-bottom:2px">희망 이용일</span><strong style="font-size:14px">${esc(a.preferredDate || "-")}</strong></div>
                  </div>
                  <div style="background:#f6f8f5;border:1px solid #e5ebe3;border-radius:11px;padding:13px 15px;font-size:13px;color:#2c3f37;line-height:1.65;white-space:pre-line">${esc(a.message)}</div>
                </div>

                <div class="modal-section-card" style="margin-bottom:0">
                  <div class="modal-section-title"><span class="modal-section-num">02</span>가입정보 (신청 당시 스냅샷)</div>
                  <div class="form-grid-2" style="font-size:13px;color:#2c3f37;gap:14px 18px">
                    <div><span style="color:#73847a;display:block;font-size:11.5px;margin-bottom:2px">소속 제휴사</span><strong>${esc(snap.partnerName || a.partnerName || "-")}</strong></div>
                    <div><span style="color:#73847a;display:block;font-size:11.5px;margin-bottom:2px">제휴상품명</span><strong>${esc(snap.productName || "-")}</strong></div>
                    <div><span style="color:#73847a;display:block;font-size:11.5px;margin-bottom:2px">가입일</span><strong>${esc(snap.enrolledAt || "-")}</strong></div>
                    <div><span style="color:#73847a;display:block;font-size:11.5px;margin-bottom:2px">적용 기간</span><strong>${esc(snap.serviceStartDate || "-")} ~ ${esc(snap.serviceEndDate || "-")}</strong></div>
                    <div style="grid-column:1 / -1"><span style="color:#73847a;display:block;font-size:11.5px;margin-bottom:2px">서비스 이용 범위</span><strong>${esc(snap.serviceScope || "-")}</strong></div>
                    ${snap.careTargetName ? `<div><span style="color:#73847a;display:block;font-size:11.5px;margin-bottom:2px">간병 대상자</span><strong>${esc(snap.careTargetType || "본인")}${snap.careTargetRelation && snap.careTargetRelation !== "본인" ? ` (${esc(snap.careTargetRelation)})` : ""} · ${esc(snap.careTargetName)}</strong><br><small style="color:#73847a">${esc(snap.careTargetPhone || "-")}</small></div>` : ""}
                    ${snap.familyName ? `<div><span style="color:#73847a;display:block;font-size:11.5px;margin-bottom:2px">가족 1인</span><strong>${esc(snap.familyRelation || "-")} · ${esc(snap.familyName)}</strong><br><small style="color:#73847a">${esc(snap.familyPhone || "-")}</small></div>` : ""}
                  </div>
                </div>
                `
                : `
                <div class="modal-section-card" style="margin-bottom:0">
                  <div class="modal-section-title"><span class="modal-section-num">01</span>접수 내용</div>
                  <div class="form-grid-2" style="font-size:13px;color:#2c3f37;margin-bottom:12px">
                    ${a.company ? `<div><span style="color:#73847a;display:block;font-size:11.5px">회사 / 기관명</span><strong>${esc(a.company)}</strong></div>` : ""}
                    <div><span style="color:#73847a;display:block;font-size:11.5px">신청자 / 담당자</span><strong>${esc(a.applicantName)} (${esc(a.phone)})</strong></div>
                    ${a.email ? `<div><span style="color:#73847a;display:block;font-size:11.5px">이메일</span><strong>${esc(a.email)}</strong></div>` : ""}
                    <div><span style="color:#73847a;display:block;font-size:11.5px">항목 / 제목</span><strong>${esc(a.serviceName || a.title || "-")}</strong></div>
                  </div>
                  <div style="background:#f6f8f5;border:1px solid #e5ebe3;border-radius:11px;padding:13px 15px;font-size:13px;color:#2c3f37;line-height:1.65;white-space:pre-line">${esc(a.message)}</div>
                </div>
                `
            }
            <form id="appReplyForm" class="modal-section-card" style="margin-bottom:0">
              <div class="modal-section-title"><span class="modal-section-num">${isServiceApp ? "03" : "02"}</span>처리 상태 및 관리자 답변</div>
              <div class="form-grid-2">
                <label class="field">
                  <span>처리 상태</span>
                  <select name="status">
                    ${["접수", "확인중", "완료", "보류", "취소"]
                      .map((st) => `<option value="${st}" ${a.status === st ? "selected" : ""}>${st}</option>`)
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
          </div>
          `
        );
        document.getElementById("cancelAppModal")?.addEventListener("click", ctx.closeModal);
        document.getElementById("appReplyForm")?.addEventListener("submit", async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          try {
            await ctx.cm("memberships:updateApplication", {
              ...authArgs,
              serviceType,
              id: a._id,
              status: String(fd.get("status") || "접수"),
              adminReply: String(fd.get("adminReply") || ""),
            });
            ctx.closeModal();
            ctx.showToast("처리 상태 및 답변이 저장되었습니다.", "success");
            ctx.refreshBadges?.();
            renderApplicationsSection(container, ctx, serviceType);
          } catch (err) {
            ctx.showToast(err.message, "error");
          }
        });
      });
    });

    container.querySelectorAll("[data-del-app]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!confirm("이 신청 내역을 삭제하시겠습니까?")) return;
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
