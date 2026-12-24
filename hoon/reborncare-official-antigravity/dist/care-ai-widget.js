/* LivOn Care Landing AI Chatbot Widget — reuses /api/chat (general mode) + care-152 policy/intent/guide */
(() => {
  'use strict';
  if (document.getElementById('rcAiChatModal')) return;

  const AVATAR_URL = '/assets/ai-caregiver-avatar.jpg';
  const PROMO_152_URL = '/care-152/';
  const TEASER_KEY = 'livon_rc_ai_teaser_closed';

  const isMobileChat = () => window.matchMedia('(max-width: 640px)').matches;

  const MAIN_PROMPTS = [
    '병원·자택 간병 모두 가능한가요?',
    '간병 신청 절차와 준비물은?',
    '전국 특가 152,000원 안내',
    'AI 간병일지는 어떻게 받나요?',
    '삼성화재·현대해상 보험 지원은?',
    '주말·공휴일에도 신청되나요?',
  ];

  const EXTRA_PROMPTS = [
    '간병 비용은 어떻게 정해지나요?',
    '신청하면 바로 배정되나요?',
    '중증 환자도 돌봐주시나요?',
    '격리 중에도 간병이 되나요?',
    '한국인 간병인 희망할 수 있나요?',
    '간병인과 요양보호사 차이는?',
    '리본케어는 어떤 회사인가요?',
    '간병인 일자리·등록 문의는?',
    '고객센터 운영시간이 궁금해요',
    '개인정보는 안전하게 보호되나요?',
  ];

  // Build floating button, teaser bubble, and modal dialog
  const teaser = document.createElement('div');
  teaser.className = 'rc-ai-teaser';
  teaser.id = 'rcAiTeaser';
  teaser.innerHTML = `
    <button type="button" class="rc-ai-teaser-btn" id="rcAiTeaserBtn">간병이 궁금하신가요? <b>AI 상담</b>하기</button>
    <button type="button" class="rc-ai-teaser-close" id="rcAiTeaserClose" aria-label="안내 닫기">×</button>
  `;
  try {
    if (sessionStorage.getItem(TEASER_KEY) === '1') teaser.hidden = true;
  } catch {}

  const fab = document.createElement('button');
  fab.type = 'button';
  fab.id = 'rcAiFab';
  fab.className = 'rc-ai-fab';
  fab.setAttribute('aria-label', '리본케어 AI 간병 상담 열기');
  fab.innerHTML = `
    <span class="rc-ai-fab-avatar">
      <img src="${AVATAR_URL}" alt="AI 간병인 상담사">
      <span class="rc-ai-fab-dot" aria-hidden="true"></span>
    </span>
    <span class="rc-ai-fab-copy">
      <small>AI CARE CHAT</small>
      <strong>AI 간병 상담</strong>
    </span>
  `;

  const dialog = document.createElement('dialog');
  dialog.id = 'rcAiChatModal';
  dialog.className = 'rc-ai-dialog';
  dialog.setAttribute('aria-labelledby', 'rcAiTitle');
  dialog.innerHTML = `
    <div class="rc-ai-hero">
      <button type="button" class="rc-ai-close" id="rcAiCloseBtn" aria-label="AI 상담창 닫기">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
      </button>
      <div class="rc-ai-hero-copy">
        <span class="rc-ai-pill">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/></svg>
          AI 실시간 간병 도우미
        </span>
        <h2 id="rcAiTitle">리본케어 AI 상담</h2>
        <p>병원·자택 간병, 절차와 일지까지 편하게 물어보세요</p>
      </div>
      <div class="rc-ai-hero-avatar" aria-hidden="true">
        <img src="${AVATAR_URL}" alt="">
      </div>
    </div>
    <div class="rc-ai-notice">
      <span id="rcAiModeText">AI 상담 연결 중 · 이름·연락처·병명 입력 금지</span>
      <button type="button" id="rcAiModeBtn" class="rc-ai-mode-btn" hidden></button>
    </div>
    <div class="rc-ai-scroll" id="rcAiScroll">
      <div class="rc-ai-msgs" id="rcAiMsgs" role="log" aria-live="polite"></div>
    </div>
    <div class="rc-ai-prompts-dock">
      <div class="rc-ai-prompts-bar">
        <button type="button" id="rcAiTogglePromptsBtn" class="rc-ai-prompts-toggle" aria-expanded="false" aria-controls="rcAiPromptsBody">
          <span>추천 질문</span><small>${MAIN_PROMPTS.length + EXTRA_PROMPTS.length}</small>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>
        </button>
        <button type="button" id="rcAiMorePromptsBtn" class="rc-ai-prompt-more" aria-expanded="false" aria-controls="rcAiExtraPrompts" hidden>더보기 +</button>
      </div>
      <div class="rc-ai-prompts-wrap" id="rcAiPromptsBody" hidden>
        <div class="rc-ai-prompts" id="rcAiMainPrompts"></div>
        <div class="rc-ai-prompts is-extra" id="rcAiExtraPrompts" hidden></div>
      </div>
    </div>
    <form class="rc-ai-ask" id="rcAiAsk" autocomplete="off">
      <input type="text" id="rcAiInput" aria-label="간병 질문" placeholder="궁금한 내용을 입력해 주세요" maxlength="240" required>
      <button type="submit" class="rc-ai-send" id="rcAiSendBtn" aria-label="질문 보내기">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/></svg>
      </button>
    </form>
  `;

  document.body.append(teaser, fab, dialog);

  const mainPromptsEl = dialog.querySelector('#rcAiMainPrompts');
  const extraPromptsEl = dialog.querySelector('#rcAiExtraPrompts');
  const fillPrompts = (el, list) => {
    list.forEach((label) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      el.append(b);
    });
  };
  fillPrompts(mainPromptsEl, MAIN_PROMPTS);
  fillPrompts(extraPromptsEl, EXTRA_PROMPTS);

  const scrollEl = dialog.querySelector('#rcAiScroll');
  const msgsEl = dialog.querySelector('#rcAiMsgs');
  const modeTextEl = dialog.querySelector('#rcAiModeText');
  const modeBtnEl = dialog.querySelector('#rcAiModeBtn');
  const askForm = dialog.querySelector('#rcAiAsk');
  const askInput = dialog.querySelector('#rcAiInput');
  const askBtn = dialog.querySelector('#rcAiSendBtn');
  const togglePromptsBtn = dialog.querySelector('#rcAiTogglePromptsBtn');
  const promptsBody = dialog.querySelector('#rcAiPromptsBody');
  const morePromptsBtn = dialog.querySelector('#rcAiMorePromptsBtn');

  const scrollToBottom = () => {
    if (scrollEl) scrollEl.scrollTop = scrollEl.scrollHeight;
  };

  let declined = false;
  let chatAccess = 'checking';
  let chatConsent = 'allow';
  let chatHistory = [];
  let chatBusy = false;
  let chatAbort = null;
  let chatSimulation = false;
  let context = globalThis.guide?.blank ? globalThis.guide.blank() : {};

  const safeCareFilter = (text) =>
    typeof globalThis.careFilter === 'function' ? globalThis.careFilter(text) : '';

  const chatAvailability = fetch('/api/chat', {
    cache: 'no-store',
    signal: typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(3000) : undefined,
  })
    .then((r) => (r.ok ? r.json() : null))
    .then((x) => {
      chatSimulation = x?.simulation === true;
      chatAccess = x?.enabled === true ? 'ready' : 'local';
    })
    .catch(() => {
      chatAccess = 'local';
    })
    .finally(paintMode);

  function setNoticeWithLink(text) {
    modeTextEl.textContent = text + ' ';
    const a = document.createElement('a');
    a.className = 'rc-ai-notice-link';
    a.href = 'https://developers.openai.com/api/docs/guides/your-data';
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = '안내';
    modeTextEl.append(a);
  }

  function paintMode() {
    if (!modeTextEl || !modeBtnEl) return;
    if (chatAccess === 'checking') {
      modeTextEl.textContent = 'AI 상담 연결 중 · 이름·연락처·병명 입력 금지';
      modeBtnEl.hidden = true;
      return;
    }
    if (chatAccess === 'ready') {
      modeBtnEl.hidden = false;
      if (chatConsent === 'allow') {
        if (chatSimulation) {
          modeTextEl.textContent = '개발용 모의 AI 응답 중 · 개인정보 입력 금지';
        } else {
          setNoticeWithLink('AI 상담 · OpenAI 전송 · 개인정보 입력 금지');
        }
        modeBtnEl.textContent = '기본 안내로';
      } else {
        modeTextEl.textContent = '기본 안내 모드 · 외부 전송 없음';
        modeBtnEl.textContent = 'AI 상담 켜기';
      }
    } else {
      modeTextEl.textContent = '기본 안내 모드 · 이름·연락처·병명 입력 금지';
      modeBtnEl.hidden = true;
    }
  }

  function recordChatPair(user, replyText) {
    if (safeCareFilter(user) || safeCareFilter(replyText)) return;
    chatHistory.push([
      { role: 'user', text: user },
      { role: 'assistant', text: replyText },
    ]);
    chatHistory = chatHistory.slice(-3);
  }

  function sendFeedback(rating, intent, sourceMode, reasonTag, row) {
    const siteUrl = (window.LIVON_CONVEX_SITE_URL || '').replace(/\/+$/, '');
    const p = new URLSearchParams(location.search);
    const adCode = (p.get('ch') || '').trim().toLowerCase().replace(/[^a-z0-9-_]/g, '').slice(0, 32) || undefined;
    if (siteUrl) {
      fetch(siteUrl + '/api/care-chat-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rating,
          reasonTag: reasonTag || undefined,
          intent: intent || 'general',
          sourceMode: sourceMode === 'ai' ? 'ai' : 'local',
          creative: 'care_landing',
          adLinkCode: adCode,
        }),
      }).catch(() => {});
    }
    const wrap = row.querySelector('.rc-ai-fb');
    if (wrap) {
      wrap.innerHTML = `<span class="rc-ai-fb-done">${
        rating === 'up' ? '소중한 의견 감사합니다' : '개선에 반영할게요 · 감사합니다'
      }</span>`;
    }
    row.querySelector('.rc-ai-fb-reasons')?.remove();
  }

  function attachFeedback(row, intent, sourceMode) {
    const fb = document.createElement('div');
    fb.className = 'rc-ai-fb';
    const up = document.createElement('button');
    up.type = 'button';
    up.textContent = '도움이 됐어요';
    const down = document.createElement('button');
    down.type = 'button';
    down.textContent = '아쉬워요';
    up.onclick = () => sendFeedback('up', intent, sourceMode, '', row);
    down.onclick = () => {
      if (row.querySelector('.rc-ai-fb-reasons')) return;
      const box = document.createElement('div');
      box.className = 'rc-ai-fb-reasons';
      ['비용 기준 부족', '보험 안내 모호', '주말·일정 정보 부족', '너무 길음·어려움', '상담 연결 아쉬움', '기타'].forEach((tag) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = tag;
        b.onclick = () => sendFeedback('down', intent, sourceMode, tag, row);
        box.append(b);
      });
      fb.after(box);
    };
    fb.append(up, down);
    row.append(fb);
  }

  function openLandingPanel(key) {
    closeChat();
    if (typeof window.openPanel === 'function') {
      window.openPanel(key);
    } else {
      document.querySelector(`[data-open="${key}"]`)?.click();
    }
  }

  const actConsult = { label: '간병 상담 신청 ↗', cls: 'is-primary', fn: () => openLandingPanel('apply') };
  const actRegister = { label: '간병 접수하기', fn: () => openLandingPanel('careregister') };
  const actDiary = { label: 'AI 간병일지 보기', fn: () => openLandingPanel('diary') };
  const actPromo = { label: '전국 특가 152,000원 ↗', href: PROMO_152_URL, cls: 'is-promo' };
  const actLater = {
    label: '더 물어볼게요',
    fn: () => {
      declined = true;
      bubble('네, 편하게 계속 질문해 주세요. 전화 상담은 원하실 때 언제든 신청하실 수 있어요.', false, [], {
        sourceLabel: '리본케어 안내',
        isLocal: true,
      });
      askInput.focus();
    },
  };

  function bubble(msg, me = false, actions = [], opts = {}) {
    const row = document.createElement('div');
    row.className = 'rc-ai-bubble' + (me ? ' me' : '') + (opts.thinking ? ' is-thinking' : '');
    if (!me && opts.sourceLabel) {
      const meta = document.createElement('div');
      meta.className = 'rc-ai-meta';
      const badge = document.createElement('span');
      badge.className = 'rc-ai-src' + (opts.isLocal ? ' is-local' : '');
      badge.textContent = opts.sourceLabel;
      meta.append(badge);
      row.append(meta);
    }
    if (!me && opts.warn) {
      const warn = document.createElement('p');
      warn.className = 'rc-ai-warn';
      warn.textContent = opts.warn;
      row.append(warn);
    }
    const body = document.createElement('span');
    body.textContent = msg;
    row.append(body);

    if (actions.length) {
      const box = document.createElement('div');
      box.className = 'rc-ai-actions';
      actions.forEach((act) => {
        if (act.href) {
          const a = document.createElement('a');
          a.href = act.href;
          if (act.cls) a.className = act.cls;
          a.textContent = act.label;
          box.append(a);
        } else {
          const b = document.createElement('button');
          b.type = 'button';
          if (act.cls) b.className = act.cls;
          b.textContent = act.label;
          b.onclick = act.fn;
          box.append(b);
        }
      });
      row.append(box);
    }

    if (!me && opts.feedback) attachFeedback(row, opts.intent || 'general', opts.sourceMode || 'local');
    msgsEl.append(row);
    scrollToBottom();
    return row;
  }

  function buttonsForAiIntent(intent) {
    if (intent === 'diary') return [actDiary, ...(declined ? [] : [actConsult])];
    if (intent === 'contact') return declined ? [] : [actConsult, actRegister, actLater];
    if (intent === 'cost') return [actPromo, ...(declined ? [] : [actConsult])];
    if (intent === 'insurance' || intent === 'medical') return [];
    return declined ? [] : [actConsult, actLater];
  }

  function buildLocalReply(q) {
    const t = q.replace(/\s/g, '');
    const parsed = globalThis.guide?.extract ? globalThis.guide.extract(q, context) : { data: context, found: {}, invalid: false };
    context = parsed.data || context;
    const act = globalThis.LivonIntent?.decide ? globalThis.LivonIntent.decide({ question: q, conditions: context }) : '';

    if (act === 'decline') {
      declined = true;
      return { text: '네, 전화 상담 없이 편하게 계속 질문하셔도 돼요.', buttons: [], intent: 'general' };
    }
    if (act === 'request') {
      declined = false;
      return {
        text: '아래 버튼에서 희망 지역, 일정, 연락처를 남기시면 담당자가 확인 후 안내해 드려요.',
        buttons: [actConsult, actRegister],
        intent: 'contact',
      };
    }

    const cta = () => (declined ? [] : [actConsult, actLater]);

    if (/152|특가|정찰제|할인|프로모션/.test(t)) {
      return {
        text: '전국 병원(입원) 일반 유료 간병 정찰제 한시 특가(하루 152,000원, 식대·교통비 추가 없음) 페이지를 별도로 운영하고 있어요. 아래 버튼에서 간병비 계산기와 상세 조건을 바로 확인하실 수 있어요.',
        buttons: [actPromo, ...(declined ? [] : [actConsult])],
        intent: 'cost',
      };
    }
    if (/병원|자택|재택|집에서|모두가능/.test(t)) {
      return {
        text: '리본케어는 전국 병원(입원) 간병과 자택(재택) 간병 모두 상담해 드려요. 지역·일정·필요한 돌봄 범위를 남겨주시면 담당자가 맞춤 배정을 확인해 안내해 드립니다.',
        buttons: cta(),
        intent: 'match',
      };
    }
    if (/보험|삼성화재|현대해상|특약|실비|청구/.test(t)) {
      return {
        text: '현대해상 간병인지원입원일당 특약 연계 서비스를 리본케어가 전담 운영하고, 삼성화재 간병인지원 특약은 삼성화재 콜센터로 이용 24시간 전까지 신청 시 리본케어가 배정을 담당합니다. 일반 유료 간병 상담과는 절차가 다르니 가입하신 특약 안내를 함께 확인해 주세요.',
        buttons: [],
        intent: 'insurance',
      };
    }
    if (/일지|리포트|기록|보고서|PDF|pdf|모바일/.test(t)) {
      return {
        text: 'AI 간병일지는 간병인이 매일 기록한 식사·수면·활동 내용을 AI가 정리하고 담당자가 확인해 제공하는 돌봄 리포트예요. 열람 권한이 확인된 환자와 보호자께 모바일·PDF로 안내됩니다.',
        buttons: [actDiary, ...(declined ? [] : [actConsult])],
        intent: 'diary',
      };
    }
    if (/비용|금액|가격|요금|일당|얼마|견적/.test(t)) {
      return {
        text: '간병 비용은 지역, 이용 기간, 시간대(주간·야간·24시간), 돌봄 범위에 따라 달라져 상담을 통해 정확히 안내해 드려요. 전국 병원 일반 유료 간병 한시 특가 조건도 별도 페이지에서 확인하실 수 있습니다.',
        buttons: [actPromo, ...(declined ? [] : [actConsult])],
        intent: 'cost',
      };
    }
    if (/어떤회사|뭐하는회사|리본케어|신뢰|실적|회사소개/.test(t)) {
      return {
        text: '주식회사 리본케어는 전문 간병 매칭과 AI 간병일지를 함께 제공하는 통합 돌봄 플랫폼입니다. 삼성화재 간병인지원 배정과 현대해상 간병인지원입원일당 특약 전담 운영 경험을 바탕으로 신뢰할 수 있는 돌봄을 연결합니다.',
        buttons: cta(),
        intent: 'general',
      };
    }
    if (/개인정보|안전하게보호|정보보안|유출/.test(t)) {
      return {
        text: '채팅창에는 성명, 연락처, 병명, 상세 주소, 병실 번호를 입력하지 말아 주세요. 민감 정보는 자동으로 차단되며, 실제 상담 신청이 필요할 때만 분리된 신청 화면에 입력하시면 됩니다.',
        buttons: [],
        intent: 'general',
      };
    }
    if (/주말|공휴일|전화번호|고객센터|운영시간|대표번호/.test(t)) {
      return {
        text: '온라인 간병 상담 신청은 주말·공휴일 포함 24시간 가능합니다. 고객케어센터 전화(1600-7835)는 평일 09:00~18:00(점심 12:00~13:00, 주말·공휴일 휴무)에 운영됩니다.',
        buttons: [actConsult, actRegister],
        intent: 'contact',
      };
    }
    if (/절차|준비물|준비할|신청방법|바로배정|즉시배정/.test(t)) {
      return {
        text: '간병이 필요한 지역(시·군·구), 병원 또는 자택 여부, 희망 시작일, 필요한 도움(식사·이동 등)을 정리해 신청하시면 담당자가 확인 후 배정 가능 여부와 비용을 안내해 드립니다. 온라인 접수와 실제 배정 확정은 별도 단계로 진행됩니다.',
        buttons: [actConsult, actRegister],
        intent: 'match',
      };
    }
    if (/구직|채용|취업|간병인으로|일자리|등록/.test(t)) {
      return {
        text: '간병인으로 함께하고 싶으시면 리본케어 상단/하단 메뉴의 [간병인 지원]에서 활동 지역과 기본 정보를 남겨 주세요. 담당자가 확인 후 등록 절차를 안내해 드립니다.',
        buttons: [{ label: '간병인 지원 열기', fn: () => openLandingPanel('caregiver') }],
        intent: 'general',
      };
    }
    if (/한국인|국적|교육|요양보호|방문요양/.test(t)) {
      return {
        text: '간병인은 일상 돌봄을 돕는 역할이고, 요양보호사는 국가자격으로 자격자가 개인 간병을 맡기도 합니다. 한국인 간병인 희망이나 소통·교육 이력 확인 요청은 상담 시 전달하실 수 있으며, 최종 배정은 지역과 일정에 따라 달라집니다.',
        buttons: cta(),
        intent: 'general',
      };
    }
    if (/중증|거동|식사|부축|휠체어|위생/.test(t)) {
      return {
        text: '경증부터 이동·식사·자세 변경에 도움이 필요한 중증까지 상담 가능합니다. 실제 돌봄 범위는 병동 수칙과 인력·일정 확인 후 안내해 드려요.',
        buttons: cta(),
        intent: 'match',
      };
    }
    if (parsed.invalid) {
      return { text: '시작일이 지난 날짜이거나 올바르지 않아요. 다시 확인해 주세요.', buttons: [], intent: 'general' };
    }
    if (/안녕|반가|감사|고마워/.test(q)) {
      return { text: '반가워요! 병원·자택 간병, 이용 절차, AI 간병일지 등 궁금한 점을 편하게 물어보세요.', buttons: [], intent: 'general' };
    }
    return {
      text: '병원·자택 간병 이용 방법, AI 간병일지, 보험사 지원 절차, 전국 특가 안내를 도와드릴 수 있어요. 아래 추천 질문을 누르거나 궁금한 내용을 입력해 주세요.',
      buttons: cta(),
      intent: 'general',
    };
  }

  async function sendReply(question) {
    const q = String(question || '').trim();
    if (!q || chatBusy) return;
    const risk = safeCareFilter(q);
    if (risk) {
      bubble('민감한 내용은 표시하지 않아요.', true);
      if (risk === 'urgent') {
        bubble('응급 상황은 이 상담창에서 처리할 수 없습니다. 즉시 119와 병동 의료진에게 연락해 주세요.', false, [], {
          sourceLabel: '긴급 안내',
          isLocal: true,
        });
        return;
      }
      if (risk === 'isolation') {
        bubble('격리 중인 경우 현장 조건에 따라 배정이 어려울 수 있어요. 자세한 의료정보는 적지 마시고 담당자와 가능 여부를 확인해 주세요.', false, [], {
          sourceLabel: '기본 안내',
          isLocal: true,
        });
        return;
      }
      if (risk === 'health') {
        bubble('구체적인 병명·진단·약물 등 건강정보는 채팅에 입력하지 말아 주세요. 필요한 돌봄 범위는 상담 신청 시 담당자가 확인합니다.', false, [], {
          sourceLabel: '기본 안내',
          isLocal: true,
        });
        return;
      }
      bubble('이름·연락처·주소 등 개인정보는 이곳에 남기지 말아 주세요. 상담 신청이 필요하시면 아래 별도 신청서 버튼을 이용해 주세요.', false, [actConsult], {
        sourceLabel: '기본 안내',
        isLocal: true,
      });
      return;
    }

    if (chatAccess === 'checking') {
      chatBusy = true;
      askBtn.disabled = true;
      await chatAvailability;
      chatBusy = false;
      askBtn.disabled = false;
    }

    bubble(q, true);
    const localPre = buildLocalReply(q);
    const useAi =
      chatAccess === 'ready' &&
      chatConsent === 'allow' &&
      !localPre.text.startsWith('시작일이 지난') &&
      !localPre.text.startsWith('네, 전화 상담 없이');

    if (!useAi) {
      bubble(localPre.text, false, localPre.buttons, {
        sourceLabel: '기본 안내',
        isLocal: true,
        feedback: true,
        intent: localPre.intent,
        sourceMode: 'local',
      });
      return;
    }

    chatBusy = true;
    askBtn.disabled = true;
    const pendingRow = bubble('답변을 준비하고 있어요…', false, [], {
      sourceLabel: 'AI 상담 중',
      thinking: true,
    });
    const controller = new AbortController();
    chatAbort = controller;
    const deadline = setTimeout(() => controller.abort(), 21000);
    try {
      const prior = chatHistory.slice();
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        signal: controller.signal,
        body: JSON.stringify({
          consent: true,
          promo: '',
          message: q,
          history: prior.flat(),
          noOffer: declined,
          next: 'none',
        }),
      });
      if (!res.ok) throw new Error('http_' + res.status);
      const data = await res.json();
      if (typeof data?.answer !== 'string' || !data.answer.trim()) throw new Error('bad_reply');
      const aiIntent = data.intent || 'general';
      if (aiIntent === 'contact') declined = false;
      recordChatPair(q, data.answer.trim());
      pendingRow.remove();
      bubble(data.answer.trim(), false, buttonsForAiIntent(aiIntent), {
        sourceLabel: chatSimulation ? '개발용 모의 응답' : 'AI 상담 · OpenAI',
        feedback: true,
        intent: aiIntent,
        sourceMode: 'ai',
      });
    } catch {
      pendingRow.remove();
      bubble(localPre.text, false, localPre.buttons, {
        sourceLabel: '기본 안내',
        isLocal: true,
        warn: 'AI 응답을 확인하지 못해 기본 안내를 보여드려요.',
        feedback: true,
        intent: localPre.intent,
        sourceMode: 'local',
      });
    } finally {
      clearTimeout(deadline);
      chatAbort = null;
      chatBusy = false;
      askBtn.disabled = false;
    }
  }

  function setPromptsOpen(open) {
    promptsBody.hidden = !open;
    togglePromptsBtn.setAttribute('aria-expanded', String(open));
    const lbl = togglePromptsBtn.querySelector('span');
    if (lbl) lbl.textContent = open ? '추천 질문 숨기기' : '추천 질문';
    morePromptsBtn.hidden = !open;
    if (!open) {
      extraPromptsEl.hidden = true;
      morePromptsBtn.setAttribute('aria-expanded', 'false');
      morePromptsBtn.textContent = '더보기 +';
    }
  }

  function openChat() {
    teaser.hidden = true;
    fab.classList.add('is-hidden');
    if (!dialog.open) dialog.showModal();
    if (isMobileChat()) document.body.classList.add('locked');
    if (!msgsEl.childElementCount) {
      bubble(
        '안녕하세요. 리본케어 AI 상담입니다.\n병원·자택 간병 이용 방법, AI 간병일지, 보험 지원 절차 등을 편하게 물어보세요.',
        false,
        [actPromo],
        { sourceLabel: '리본케어 안내' }
      );
    }
    if (msgsEl.querySelectorAll('.rc-ai-bubble').length > 1) scrollToBottom();
    else scrollEl.scrollTop = 0;
  }

  function closeChat() {
    if (dialog.open) dialog.close();
    fab.classList.remove('is-hidden');
    document.body.classList.remove('locked');
  }

  // Events
  fab.addEventListener('click', openChat);
  dialog.querySelector('#rcAiCloseBtn')?.addEventListener('click', closeChat);
  dialog.addEventListener('close', () => {
    fab.classList.remove('is-hidden');
    document.body.classList.remove('locked');
  });
  dialog.addEventListener('click', (e) => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
      closeChat();
    }
  });

  teaser.querySelector('#rcAiTeaserBtn')?.addEventListener('click', openChat);
  teaser.querySelector('#rcAiTeaserClose')?.addEventListener('click', () => {
    teaser.hidden = true;
    try {
      sessionStorage.setItem(TEASER_KEY, '1');
    } catch {}
  });

  modeBtnEl?.addEventListener('click', () => {
    if (chatBusy) return;
    if (chatConsent === 'allow') {
      chatConsent = 'local';
      chatHistory = [];
      paintMode();
      bubble('기본 안내 모드로 전환했어요. 질문은 외부로 전송되지 않습니다.', false, [], {
        sourceLabel: '기본 안내',
        isLocal: true,
      });
    } else {
      chatConsent = 'allow';
      chatHistory = [];
      paintMode();
      bubble('AI 상담 모드로 전환했어요. 질문과 최근 문답 최대 3쌍이 OpenAI로 전송됩니다. 개인정보는 입력하지 마세요.', false, [], {
        sourceLabel: 'AI 상담 · OpenAI',
      });
    }
  });

  askForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = askInput.value;
    if (!q.trim() || chatBusy) return;
    askInput.value = '';
    if (isMobileChat()) setPromptsOpen(false);
    sendReply(q);
    askInput.focus({ preventScroll: true });
  });

  setPromptsOpen(!isMobileChat());
  togglePromptsBtn.addEventListener('click', () => setPromptsOpen(promptsBody.hidden));
  morePromptsBtn.addEventListener('click', () => {
    const open = extraPromptsEl.hidden;
    extraPromptsEl.hidden = !open;
    morePromptsBtn.setAttribute('aria-expanded', String(open));
    morePromptsBtn.textContent = open ? '접기 −' : '더보기 +';
  });

  dialog.querySelectorAll('.rc-ai-prompts button').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (isMobileChat()) setPromptsOpen(false);
      sendReply(btn.textContent);
    });
  });

  window.addEventListener('pagehide', () => {
    if (chatAbort) chatAbort.abort();
  });
})();
