const scenes = {
  motion: {
    clock: "10:30",
    device: "거실 · 활동량 감지기",
    title: "조용한 거실의 아침",
    copy: "오늘 아침에는 한동안 거실에서 움직임이 감지되지 않았어요.",
    message: "거실의 활동이 한동안 감지되지 않았어요.",
    next: "부모님께 전화를 걸어 주무시거나 외출하셨는지 안부를 물어보세요."
  },
  door: {
    clock: "14:15",
    device: "현관 · 출입문 감지기",
    title: "오후 두 시, 열린 현관문",
    copy: "오후 2시 15분, 현관문이 열렸다는 신호가 기록됐어요.",
    message: "부모님 댁 현관문이 열렸어요.",
    next: "예정된 외출이나 방문이 있었는지 궁금하다면 부모님께 연락해 보세요."
  },
  help: {
    clock: "19:42",
    device: "침실 · 응급호출기",
    title: "침실에서 누른 호출 버튼",
    copy: "저녁 7시 42분, 침실에서 응급호출기 버튼을 눌렀어요.",
    message: "부모님 댁에서 도움을 요청했어요.",
    next: "부모님께 바로 연락해 어떤 도움이 필요한지 확인하세요."
  }
};
const sceneButtons = [...document.querySelectorAll("[data-scene]")];
const detail = document.getElementById("detail-trigger");
const nextStep = document.getElementById("next-step");
const fields = {
  "[data-clock]": "clock",
  "[data-device]": "device",
  "[data-place-title]": "title",
  "[data-place-copy]": "copy",
  "[data-message]": "message",
  "[data-next]": "next"
};
function setDetail(expanded) {
  if (!detail || !nextStep) return;
  detail.setAttribute("aria-expanded", String(expanded));
  detail.textContent = expanded ? "가족이 할 수 있는 일 접기" : "가족이 할 수 있는 일 보기";
  nextStep.hidden = !expanded;
}
function selectScene(key) {
  const scene = scenes[key];
  if (!scene) return;
  sceneButtons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.scene === key)));
  const sceneImage = document.getElementById("scene-img");
  if (sceneImage) {
    sceneImage.src = "/smartcare-app/assets/story/" + key + ".webp";
    sceneImage.alt = scene.device.split(" · ").pop() + " 실물 사진";
  }
  for (const [selector, property] of Object.entries(fields)) {
    const field = document.querySelector(selector);
    if (field) field.textContent = scene[property];
  }
  setDetail(false);
}
sceneButtons.forEach(button => button.addEventListener("click", () => selectScene(button.dataset.scene)));
if (detail) detail.addEventListener("click", () => setDetail(nextStep.hidden));
document.querySelectorAll("[data-show-scene]").forEach(link => {
  link.addEventListener("click", () => selectScene(link.dataset.showScene));
});
selectScene("motion");
let activeDialog = null;
let originalTrigger = null;
function openDialog(id, trigger) {
  if (id === "consult" && document.documentElement.classList.contains("is-embed-modal") && window.parent !== window) {
    window.parent.postMessage({ type: "livon:openConsult", topic: "간병 매칭 상담" }, "*");
    return;
  }
  const dialog = document.getElementById(id);
  if (!dialog || dialog.open) return;
  if (activeDialog && activeDialog.open) {
    activeDialog.close();
  } else {
    originalTrigger = trigger;
  }
  activeDialog = dialog;
  dialog.showModal();
  dialog.scrollTop = 0;
  const closeButton = dialog.querySelector("[data-close]");
  if (closeButton) closeButton.focus({preventScroll: true});
}
document.querySelectorAll("[data-open]").forEach(trigger => {
  trigger.addEventListener("click", () => openDialog(trigger.dataset.open, trigger));
});
document.querySelectorAll("dialog").forEach(dialog => {
  dialog.querySelectorAll("[data-close]").forEach(button => {
    button.addEventListener("click", () => dialog.close());
  });
  dialog.addEventListener("close", () => {
    if (activeDialog !== dialog || dialog.open) return;
    activeDialog = null;
    if (originalTrigger) originalTrigger.focus({preventScroll: true});
    originalTrigger = null;
  });
});
const consultForm = document.getElementById("consult-form");
const phoneInput = document.getElementById("consult-phone");
const completeDetails = document.getElementById("complete-details");

function formatPhone(value) {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.startsWith("02")) {
    if (digits.length <= 5) return digits.slice(0, 2) + "-" + digits.slice(2);
    if (digits.length <= 9) return digits.slice(0, 2) + "-" + digits.slice(2, 5) + "-" + digits.slice(5);
    return digits.slice(0, 2) + "-" + digits.slice(2, 6) + "-" + digits.slice(6, 10);
  }
  if (digits.length <= 7) return digits.slice(0, 3) + "-" + digits.slice(3);
  if (digits.length <= 10) return digits.slice(0, 3) + "-" + digits.slice(3, 6) + "-" + digits.slice(6);
  return digits.slice(0, 3) + "-" + digits.slice(3, 7) + "-" + digits.slice(7);
}

function setFieldError(input, errorEl, message) {
  if (!errorEl) return;
  if (message) {
    errorEl.textContent = message;
    errorEl.hidden = false;
    if (input) input.setAttribute("aria-invalid", "true");
  } else {
    errorEl.textContent = "";
    errorEl.hidden = true;
    if (input) input.removeAttribute("aria-invalid");
  }
}

if (phoneInput) {
  phoneInput.addEventListener("input", () => {
    phoneInput.value = formatPhone(phoneInput.value);
    setFieldError(phoneInput, document.getElementById("err-phone"), "");
  });
}

if (consultForm) {
  const nameInput = document.getElementById("consult-name");
  const regionInput = document.getElementById("consult-region");
  const memoInput = document.getElementById("consult-memo");
  const agreeInput = document.getElementById("consult-agree");

  [
    [nameInput, "err-name"],
    [regionInput, "err-region"],
    [agreeInput, "err-agree"]
  ].forEach(([el, errId]) => {
    if (!el) return;
    el.addEventListener(el.type === "checkbox" ? "change" : "input", () => {
      setFieldError(el, document.getElementById(errId), "");
    });
  });

  consultForm.addEventListener("submit", event => {
    event.preventDefault();
    const name = nameInput ? nameInput.value.trim() : "";
    const phone = phoneInput ? phoneInput.value.trim() : "";
    const region = regionInput ? regionInput.value.trim() : "";
    const memo = memoInput ? memoInput.value.trim() : "";
    const agreed = agreeInput ? agreeInput.checked : false;

    let firstInvalid = null;

    if (name.length < 2) {
      setFieldError(nameInput, document.getElementById("err-name"), "신청자 이름을 2자 이상 입력해 주세요.");
      firstInvalid = firstInvalid || nameInput;
    } else {
      setFieldError(nameInput, document.getElementById("err-name"), "");
    }

    const phoneDigits = phone.replace(/\D/g, "");
    if (phoneDigits.length < 9 || phoneDigits.length > 11) {
      setFieldError(phoneInput, document.getElementById("err-phone"), "올바른 연락처(9~11자리)를 입력해 주세요.");
      firstInvalid = firstInvalid || phoneInput;
    } else {
      setFieldError(phoneInput, document.getElementById("err-phone"), "");
    }

    if (region.length < 2) {
      setFieldError(regionInput, document.getElementById("err-region"), "설치 희망 지역(시/구 등)을 입력해 주세요.");
      firstInvalid = firstInvalid || regionInput;
    } else {
      setFieldError(regionInput, document.getElementById("err-region"), "");
    }

    if (!agreed) {
      setFieldError(agreeInput, document.getElementById("err-agree"), "개인정보 수집 및 상담 안내에 동의해 주세요.");
      firstInvalid = firstInvalid || agreeInput;
    } else {
      setFieldError(agreeInput, document.getElementById("err-agree"), "");
    }

    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    const nowStr = new Date().toLocaleString("ko-KR");
    const submitBtn = consultForm.querySelector('[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    const finishSubmit = (consultId) => {
      if (submitBtn) submitBtn.disabled = false;
      if (completeDetails) {
        completeDetails.replaceChildren();
        const rows = [];
        if (consultId) rows.push(["접수 번호", consultId]);
        rows.push(
          ["신청자 이름", name],
          ["연락처", phone],
          ["설치 희망 지역", region]
        );
        if (memo) rows.push(["문의사항", memo]);
        rows.push(["접수 일시", nowStr]);
        for (const [label, val] of rows) {
          const wrap = document.createElement("div");
          const dt = document.createElement("dt");
          const dd = document.createElement("dd");
          dt.textContent = label;
          dd.textContent = val;
          wrap.append(dt, dd);
          completeDetails.append(wrap);
        }
      }
      consultForm.reset();
      openDialog("complete", submitBtn);
    };

    if (typeof window.livonSubmitConsult === "function") {
      window.livonSubmitConsult({ name, phone, region, memo })
        .then(res => finishSubmit(res && res.consult ? res.consult.id : ""))
        .catch(() => finishSubmit(""));
    } else {
      finishSubmit("");
    }
  });
}

// Case study tabs (119 rescue cases vs family alert reviews)
const caseTabs = [...document.querySelectorAll("[data-case-tab]")];
const casePanels = [...document.querySelectorAll("[data-case-panel]")];
function selectCaseTab(key) {
  caseTabs.forEach(tab => {
    const active = tab.dataset.caseTab === key;
    tab.setAttribute("aria-selected", String(active));
  });
  casePanels.forEach(panel => {
    const show = panel.dataset.casePanel === key;
    panel.hidden = !show;
    if (show) {
      requestAnimationFrame(() => {
        panel.querySelectorAll("[data-rv]").forEach(el => el.classList.add("is-revealed"));
      });
    }
  });
}
caseTabs.forEach(tab => {
  tab.addEventListener("click", () => selectCaseTab(tab.dataset.caseTab));
});

// Featured press case media switcher (editorial image vs embedded KBS/KakaoTV video)
const caseMediaTabs = [...document.querySelectorAll("[data-case-media]")];
const caseMediaViews = [...document.querySelectorAll("[data-case-media-view]")];
const caseVideoFrame = document.getElementById("case-taean-video");
function selectCaseMedia(mode) {
  caseMediaTabs.forEach(btn => btn.setAttribute("aria-selected", String(btn.dataset.caseMedia === mode)));
  caseMediaViews.forEach(view => {
    const show = view.dataset.caseMediaView === mode;
    view.hidden = !show;
  });
  if (mode === "video" && caseVideoFrame && !caseVideoFrame.getAttribute("src")) {
    caseVideoFrame.setAttribute("src", caseVideoFrame.dataset.src || "");
  }
}
caseMediaTabs.forEach(btn => {
  btn.addEventListener("click", () => selectCaseMedia(btn.dataset.caseMedia));
});
document.querySelectorAll("[data-play-case-video]").forEach(btn => {
  btn.addEventListener("click", () => selectCaseMedia("video"));
});

window.addEventListener("message", event => {
  if (event.origin !== location.origin) return;
  if (event.data && event.data.type === "livon:resetMedia") {
    if (caseVideoFrame && caseVideoFrame.getAttribute("src")) {
      caseVideoFrame.removeAttribute("src");
    }
    selectCaseMedia("image");
  }
});

// ── Scroll Reveal (once per section) & Count-Up / Bar Graph Animations ──
(function initMotion() {
  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced || !("IntersectionObserver" in window)) return;

  const isEmbed = document.documentElement.classList.contains("is-embed-modal");
  document.documentElement.classList.add("rv-ready");

  function setReveal(el, mode, delayMs) {
    if (!el || el.hasAttribute("data-rv")) return;
    el.setAttribute("data-rv", mode || "up");
    if (delayMs) el.style.setProperty("--rv-delay", delayMs + "ms");
  }

  function animateCount(el, duration) {
    if (!el || el.dataset.counted === "1") return;
    const raw = el.textContent;
    const match = raw.match(/[\d,]+(?:\.\d+)?/);
    if (!match) return;
    el.dataset.counted = "1";
    const numStr = match[0];
    const target = Number(numStr.replace(/,/g, ""));
    if (!Number.isFinite(target) || target === 0) return;
    const decimals = numStr.includes(".") ? numStr.split(".")[1].length : 0;
    const hasComma = numStr.includes(",");
    const prefix = raw.slice(0, match.index);
    const suffix = raw.slice(match.index + numStr.length);
    const startTime = performance.now();
    const dur = duration || 1150;

    function formatVal(val) {
      const fixed = decimals > 0 ? val.toFixed(decimals) : String(Math.round(val));
      if (!hasComma) return fixed;
      const parts = fixed.split(".");
      parts[0] = Number(parts[0]).toLocaleString("en-US");
      return parts.join(".");
    }

    el.textContent = prefix + formatVal(0) + suffix;
    function step(now) {
      const progress = Math.min(1, (now - startTime) / dur);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = prefix + formatVal(target * eased) + suffix;
      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        el.textContent = raw;
      }
    }
    requestAnimationFrame(step);
  }

  // Assign tailored scroll-reveal choreography
  if (!isEmbed) {
    setReveal(document.querySelector(".launch-cover"), "scale", 0);
    setReveal(document.getElementById("hero-side-1"), "right", 120);
    setReveal(document.getElementById("hero-side-2"), "right", 220);
    setReveal(document.getElementById("hero-strip"), "up", 300);
  }

  setReveal(document.querySelector(".service-intro-box"), "up", 0);
  setReveal(document.querySelector(".family-path .path-head"), "up", 0);
  document.querySelectorAll(".family-path .path-grid > a").forEach((el, i) => setReveal(el, "up", i * 100));

  setReveal(document.querySelector(".morning .morning-photo"), "left", 0);
  setReveal(document.querySelector(".morning .morning-copy"), "right", 100);

  setReveal(document.querySelector("#alerts .intro-centered"), "up", 0);
  setReveal(document.querySelector("#alerts .scene-layout"), "up", 120);

  setReveal(document.querySelector("#family-call .reading"), "left", 0);
  setReveal(document.querySelector("#family-call .call-photo"), "right", 120);

  setReveal(document.querySelector("#family-app .reading"), "left", 0);
  setReveal(document.querySelector("#family-app .app-art"), "right", 120);

  setReveal(document.querySelector("#ai-care .intro-centered"), "up", 0);
  document.querySelectorAll("#ai-care .ai-care-card").forEach((el, i) => setReveal(el, "up", i * 120));

  setReveal(document.querySelector("#connection .connect-art"), "scale", 0);
  setReveal(document.querySelector("#connection .reading"), "right", 100);

  setReveal(document.querySelector("#rooms .intro-centered"), "up", 0);
  setReveal(document.querySelector("#rooms .room-picture"), "left", 80);
  setReveal(document.querySelector("#rooms .room-list"), "right", 140);

  setReveal(document.querySelector("#kit .intro-centered"), "up", 0);
  setReveal(document.querySelector("#kit .kit-layout"), "up", 100);

  setReveal(document.querySelector("#proof-stats .intro-centered"), "up", 0);
  document.querySelectorAll("#proof-stats .kpi-card").forEach((el, i) => setReveal(el, "up", i * 90));
  const symptomBox = document.querySelector("#proof-stats .symptom-box");
  setReveal(symptomBox, "up", 80);
  document.querySelectorAll("#proof-stats .bar-list li .bar-fill").forEach((bar, i) => {
    bar.style.setProperty("--bar-delay", i * 80 + "ms");
  });

  setReveal(document.querySelector("#cases .cases-head"), "up", 0);
  setReveal(document.querySelector("#cases .case-featured"), "up", 80);
  document.querySelectorAll("#cases .case-card").forEach((el, i) => setReveal(el, "up", (i % 4) * 80));

  setReveal(document.querySelector("#caregiver-matching .intro-centered"), "up", 0);
  setReveal(document.querySelector("#caregiver-matching .cg-match-media"), "left", 80);
  setReveal(document.querySelector("#caregiver-matching .cg-match-panel"), "right", 140);
  document.querySelectorAll("#caregiver-matching .cg-match-steps li").forEach((el, i) => setReveal(el, "up", i * 90));

  setReveal(document.querySelector("#certifications .intro-centered"), "up", 0);
  document.querySelectorAll("#certifications .cert-card").forEach((el, i) => setReveal(el, "up", i * 100));
  setReveal(document.querySelector("#certifications .trust-strip"), "up", 160);

  if (!isEmbed) {
    setReveal(document.querySelector("#plans .reading"), "left", 0);
    setReveal(document.querySelector("#plans .price-card"), "scale", 100);
    setReveal(document.querySelector("#membership .intro-centered"), "up", 0);
    document.querySelectorAll("#membership .choices article").forEach((el, i) => setReveal(el, "up", i * 110));
    setReveal(document.querySelector("#questions .questions-layout"), "up", 0);
    setReveal(document.querySelector("#contact .intro-centered"), "up", 0);
  }

  // Trigger count-up & bar chart growth when entering viewport (once)
  const kpiObserver = new IntersectionObserver((entries, obs) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      el.classList.add("is-revealed");
      if (el.matches(".kpi-card")) {
        const em = el.querySelector(".kpi-num em");
        if (em) animateCount(em, 1150);
      } else if (el.matches(".symptom-box")) {
        el.querySelectorAll(".bar-val").forEach((val, idx) => {
          setTimeout(() => animateCount(val, 1000), idx * 70);
        });
      } else if (el.matches(".trust-strip")) {
        el.querySelectorAll("strong").forEach((st, idx) => {
          setTimeout(() => animateCount(st, 950), idx * 80);
        });
      } else if (el.matches(".price-card")) {
        const h3 = el.querySelector("h3");
        if (h3) {
          const textNode = [...h3.childNodes].find(n => n.nodeType === 3 && /\d/.test(n.textContent));
          if (textNode) {
            const raw = textNode.textContent;
            const match = raw.match(/[\d,]+/);
            if (match) {
              const target = Number(match[0].replace(/,/g, ""));
              const startTime = performance.now();
              const prefix = raw.slice(0, match.index);
              const suffix = raw.slice(match.index + match[0].length);
              textNode.textContent = prefix + "0" + suffix;
              const tick = now => {
                const p = Math.min(1, (now - startTime) / 1150);
                const eased = 1 - Math.pow(1 - p, 3);
                textNode.textContent = prefix + Math.round(target * eased).toLocaleString("en-US") + suffix;
                if (p < 1) requestAnimationFrame(tick);
                else textNode.textContent = raw;
              };
              requestAnimationFrame(tick);
            }
          }
        }
        el.querySelectorAll("td, .total strong").forEach((cell, idx) => {
          setTimeout(() => animateCount(cell, 1000), 120 + idx * 90);
        });
      }
      obs.unobserve(el);
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -30px 0px" });

  // General scroll reveal observer (fires once per element)
  const revealObserver = new IntersectionObserver((entries, obs) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-revealed");
      obs.unobserve(entry.target);
    });
  }, { threshold: 0.05, rootMargin: "0px 0px -24px 0px" });

  document.querySelectorAll("[data-rv]").forEach(el => {
    if (el.matches(".kpi-card, .symptom-box, .trust-strip, .price-card")) {
      kpiObserver.observe(el);
    } else {
      revealObserver.observe(el);
    }
  });

  // Immediately reveal hero / above-the-fold items on load
  requestAnimationFrame(() => {
    document.querySelectorAll(".launch [data-rv]").forEach(el => el.classList.add("is-revealed"));
    if (isEmbed) {
      document.querySelectorAll(".service-intro [data-rv]").forEach(el => el.classList.add("is-revealed"));
    }
  });
})();
