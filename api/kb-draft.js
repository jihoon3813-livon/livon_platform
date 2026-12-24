import '../hoon/reborncare-official-antigravity/dist/care-chat/policy.js';

const ALLOWED_CATEGORIES = [
  '비용/견적',
  '보험/특약',
  '배정/일정',
  '병원/재택',
  '간병인/교육',
  'AI간병일지',
  '정책/금지',
];

async function readNodeBody(req) {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string' || Buffer.isBuffer(req.body)) return req.body.toString('utf8');
    return JSON.stringify(req.body);
  }
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

function resolveUsageUrl(env) {
  const explicit = env?.LIVON_USAGE_URL?.trim();
  if (explicit && /^https:\/\//i.test(explicit)) return explicit;
  const kbUrl = env?.LIVON_KB_URL?.trim();
  if (kbUrl && /^https:\/\//i.test(kbUrl)) {
    try {
      return new URL('/api/care-chat-usage', kbUrl).toString();
    } catch {
      return '';
    }
  }
  return '';
}

function reportAiUsage(env, fetchImpl, { source = 'kb_draft', model = 'gpt-4.1-mini', usage = null, status = 'ok' }) {
  const usageUrl = resolveUsageUrl(env);
  if (!usageUrl) return;
  const inTok = Math.max(0, Math.round(Number(usage?.input_tokens || 0)));
  const outTok = Math.max(0, Math.round(Number(usage?.output_tokens || 0)));
  const totTok = Math.max(inTok + outTok, Math.round(Number(usage?.total_tokens || 0)));
  const headers = { 'Content-Type': 'application/json' };
  const token = env?.LIVON_AI_USAGE_TOKEN?.trim();
  if (token) headers.Authorization = `Bearer ${token}`;
  // Fire-and-forget numeric-only telemetry (never includes notes, drafts, or PII)
  Promise.resolve()
    .then(() =>
      fetchImpl(usageUrl, {
        method: 'POST',
        headers,
        signal: AbortSignal.timeout(3000),
        body: JSON.stringify({
          source,
          model,
          inputTokens: inTok,
          outputTokens: outTok,
          totalTokens: totTok,
          status,
        }),
      })
    )
    .catch(() => {});
}

function hasAdminPii(raw) {
  const s = String(raw || '').normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g, '');
  const compact = s.replace(/\s+/g, '');
  const withoutPublicTel = compact.replace(/(?:1600|1588|1577|1544|1899)[-.)]?\d{4}/g, '');
  return (
    /\d{6}[-.]?\d{7}/.test(withoutPublicTel) ||
    /(?:\+?82[-.]?|0)(?:1[016789]|2|[3-6][1-5])[-.)]?\d{3,4}[-.]?\d{4}/.test(withoutPublicTel) ||
    /01[016789]\d{7,8}/.test(withoutPublicTel) ||
    /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(s) ||
    /\d+\s*(?:동\s*\d+\s*호|호실|병동|호\s*병실|번지)/.test(s) ||
    /[가-힣]{2,10}(?:대로|로|길)\s*\d+/.test(s) ||
    /(?:환자명|보호자명|성함|이름)\s*[:：은는이가]?\s*[가-힣]{2,4}/.test(s) ||
    /https?:\/\//i.test(s)
  );
}

export async function draftFaqFromNote(note, env = process.env, fetchImpl = fetch) {
  const clean = String(note || '').trim();
  if (clean.length < 6 || clean.length > 1200) {
    return { status: 422, body: { ok: false, error: 'invalid_length' } };
  }
  if (hasAdminPii(clean)) {
    return { status: 422, body: { ok: false, error: 'personal_info_detected' } };
  }

  const apiKey = env.OPENAI_API_KEY?.trim();
  if (!apiKey || env.CARE_AI_ENABLED === '0') {
    return { status: 503, body: { ok: false, fallback: 'local' } };
  }

  const schema = {
    type: 'json_schema',
    name: 'kb_faq_draft',
    strict: true,
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['category', 'title', 'questionPatterns', 'approvedAnswer', 'priority'],
      properties: {
        category: { type: 'string', enum: ALLOWED_CATEGORIES },
        title: { type: 'string' },
        questionPatterns: { type: 'string' },
        approvedAnswer: { type: 'string' },
        priority: { type: 'number' },
      },
    },
  };

  const instructions = [
    '당신은 리본케어 챗봇 지식베이스 편집자입니다.',
    '관리자가 편하게(반말·구어체·오타 포함) 적은 운영 메모를 보호자 응대용 표준 FAQ 1건으로 완벽하게 다듬으세요.',
    '규칙:',
    '1. approvedAnswer는 오타·띄어쓰기를 고치고 정중한 존댓말(~입니다/~됩니다) 2~4문장으로 자연스럽고 명확하게 작성하세요.',
    '2. 메모에 적힌 핵심 사실과 숫자(예: 할인율, 프로모션 가격, 적용 기간, 운영시간 등)는 임의로 빼거나 바꾸지 말고 정확히 유지하세요. 메모에 없는 사실·확정 배정·보험금 지급 보장·독점 표현·국적/연령 편견은 절대 지어내지 마세요.',
    '3. title은 핵심 주제를 요약한 짧은 명사형 제목(30자 이내)으로 작성하세요.',
    '4. questionPatterns는 보호자가 실제로 검색·질문할 만한 짧은 키워드 4~8개를 쉼표로 구분하세요(문장 그대로 넣지 마세요).',
    `5. category는 반드시 다음 중 가장 정확한 하나를 고르세요: ${ALLOWED_CATEGORIES.join(', ')}`,
    '   - 간병비·요금·할인·프로모션·특가·정찰제·추가비용 안내 → "비용/견적"',
    '   - 금지 표현·개인정보 보호·응대 원칙 자체 → "정책/금지" (일반 가격·운영 안내는 절대 "정책/금지"로 분류하지 마세요)',
    '6. 이름·연락처·병실·주소 등 개인정보는 절대 포함하지 마세요.',
    '7. priority는 50~95 사이 정수입니다.',
  ].join('\n');

  const model = env.OPENAI_MODEL?.trim() || 'gpt-4.1-mini';
  try {
    const res = await fetchImpl('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        model,
        store: false,
        instructions,
        input: clean,
        max_output_tokens: 450,
        text: { format: schema },
      }),
    });
    if (!res.ok) {
      reportAiUsage(env, fetchImpl, {
        source: 'kb_draft',
        model,
        status: res.status === 429 ? 'rate_limited' : 'error',
      });
      return { status: 503, body: { ok: false, fallback: 'local' } };
    }
    const result = await res.json();
    reportAiUsage(env, fetchImpl, {
      source: 'kb_draft',
      model,
      usage: result?.usage,
      status: result?.status === 'completed' || result?.output ? 'ok' : 'error',
    });
    const outText = (result.output || [])
      .filter((o) => o.type === 'message')
      .flatMap((o) => o.content || [])
      .filter((c) => c.type === 'output_text')
      .map((c) => c.text)
      .join('');
    const draft = JSON.parse(outText);
    return {
      status: 200,
      body: {
        ok: true,
        mode: 'ai',
        draft: {
          category: ALLOWED_CATEGORIES.includes(draft.category) ? draft.category : '정책/금지',
          title: String(draft.title || '').trim().slice(0, 80),
          questionPatterns: String(draft.questionPatterns || '').trim().slice(0, 260),
          approvedAnswer: String(draft.approvedAnswer || '').trim().slice(0, 900),
          priority: Math.min(95, Math.max(50, Math.round(Number(draft.priority || 75)))),
        },
      },
    };
  } catch (err) {
    reportAiUsage(env, fetchImpl, {
      source: 'kb_draft',
      model,
      status: err?.name === 'TimeoutError' ? 'timeout' : 'error',
    });
    return { status: 503, body: { ok: false, fallback: 'local' } };
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { ok: false, error: 'method_not_allowed' });
  }
  let parsed;
  try {
    parsed = JSON.parse(await readNodeBody(req));
  } catch {
    return sendJson(res, 400, { ok: false, error: 'invalid_json' });
  }
  const out = await draftFaqFromNote(parsed?.note, process.env, fetch);
  return sendJson(res, out.status, out.body);
}
