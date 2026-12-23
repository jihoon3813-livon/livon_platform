import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  ALLOWED_CATEGORIES,
  INGEST_LIMITS,
  MASKING_LIMITATIONS,
  SAFE_TOPIC_KEYWORDS,
  analyzeAndGroupMessages,
  inspectMessageContent,
  fetchSlackThreadsFromApi,
  parseCliArgs,
  parseCsv,
  detectInputKind,
  extractQaFromCallLogCsv,
  buildTopicClusters,
  refineWithOpenAi,
  redactPiiLocal,
  groupMessagesIntoThreads,
  extractQaFromThread,
  deduplicateAndMergeQa,
  buildIngestBatches,
  runPipeline,
  sendIngestBatches,
} from "../scripts/sync-slack-to-kb.mjs";

test("로컬 PII 마스킹: 전화·주민번호·이메일·병실·병원·주소·이름·슬랙멘션 제거 및 대표번호 보존", () => {
  const raw = [
    "<@U0123ABC> 고객님 성함: 김민수, 보호자명: 박지영",
    "연락처 010-9876-5432, 주민번호 850101-1234567, email test@example.com",
    "서울강남병원 502호실, 강남대로 123 주소, 고객센터 1600-7835 / 1588-5114",
    "진단명: 급성폐렴, 생년월일 1955-03-12, https://example.com/private?token=abc",
  ].join("\n");

  const { text, count } = redactPiiLocal(raw);
  assert.ok(count >= 9, `Expected >=9 redactions, got ${count}`);
  assert.doesNotMatch(text, /010-9876-5432|850101-1234567|test@example\.com|김민수|박지영|502호실|서울강남병원|강남대로 123|U0123ABC|급성폐렴|1955-03-12|token=abc/);
  assert.match(text, /1600-7835/);
  assert.match(text, /1588-5114/);

  const benign = "삼성화재 고객콜센터로 신청하고 이용 권한에 따라 환자와 보호자가 확인합니다.";
  const benignRes = redactPiiLocal(benign);
  assert.equal(benignRes.text, benign);
  assert.equal(benignRes.count, 0);
});

test("스레드 묶기: thread_ts 기준 그룹화, 시간순 정렬 및 시스템 메시지 제외", () => {
  const msgs = [
    { ts: "1730000100.0001", subtype: "channel_join", text: "입장했습니다" },
    { ts: "1730000200.0001", text: "주말에도 간병 신청 가능한가요?" },
    { ts: "1730000260.0001", thread_ts: "1730000200.0001", text: "온라인 접수는 주말·공휴일 24시간 가능합니다." },
    { ts: "1730000230.0001", thread_ts: "1730000200.0001", text: "네 확인해 드리겠습니다." },
    { ts: "1730000300.0001", text: "질문: 하루 비용이 궁금해요\n답변: 지역과 일정, 돌봄 범위에 따라 달라집니다." },
  ];

  const threads = groupMessagesIntoThreads(msgs);
  assert.equal(threads.length, 2);
  assert.equal(threads[0].messages.length, 3);
  assert.equal(threads[0].messages[1].ts, "1730000230.0001");
  assert.equal(threads[1].messages.length, 1);
});

test("Q&A 추출 + 위험 표현 순화 + 유사 질문 중복 병합 및 빈도 정렬", () => {
  const threads = groupMessagesIntoThreads([
    // 중복 질문 1 (주말)
    { ts: "100.1", text: "주말에도 간병인 배정 신청이 가능한가요? 김철수 어르신 연락처 010-1111-2222" },
    { ts: "100.2", thread_ts: "100.1", text: "주말·공휴일 포함 홈페이지에서 24시간 접수 가능하며 실제 배정은 상담 후 안내합니다." },
    // 중복 질문 2 (주말 - 유사 문장)
    { ts: "200.1", text: "토요일 주말에도 간병인 배정 신청 가능한가요?" },
    { ts: "200.2", thread_ts: "200.1", text: "주말·공휴일에도 온라인 24시간 접수 가능하며, 확정 배정은 상담 후 결정됩니다." },
    // 가격·보장 위험 문구 포함
    { ts: "300.1", text: "하루 간병 비용 얼마인가요?" },
    { ts: "300.2", thread_ts: "300.1", text: "하루 15만원이고 무조건 당일 배정 보장합니다." },
  ]);

  const raw = threads.flatMap((t) => extractQaFromThread(t));
  assert.equal(raw.length, 3);
  const merged = deduplicateAndMergeQa(raw, { similarityThreshold: 0.4 });
  assert.equal(merged.length, 2);
  assert.equal(merged[0].frequency, 2);
  assert.equal(merged[0].category, "배정/일정");
  assert.doesNotMatch(merged[0].suggestedQuestion, /010-1111-2222|김철수/);

  const priceItem = merged.find((m) => m.category === "비용/견적");
  assert.ok(priceItem);
  assert.doesNotMatch(priceItem.suggestedAnswer, /15만원|무조건/);
  assert.ok(priceItem.reviewFlags.includes("price_claim"));
  assert.ok(priceItem.reviewFlags.includes("guarantee_claim"));
});

test("Ingest 배치 계약: 50건 단위 분할 및 필드 길이·허용 카테고리 엄수", () => {
  const many = Array.from({ length: 120 }, (_, i) => ({
    category: i === 0 ? "잘못된카테고리" : "배정/일정",
    suggestedTitle: `제목-${i}-` + "가".repeat(120),
    suggestedQuestion: `질문-${i}-` + "나".repeat(500),
    suggestedAnswer: `답변-${i}-` + "다".repeat(1100),
  }));

  const batches = buildIngestBatches(many, { sourceLabel: "라벨".repeat(50), maxItems: 120 });
  assert.equal(batches.length, 3);
  assert.equal(batches[0].items.length, 50);
  assert.equal(batches[1].items.length, 50);
  assert.equal(batches[2].items.length, 20);
  assert.ok(batches[0].sourceLabel.length <= INGEST_LIMITS.sourceLabel);

  for (const b of batches) {
    for (const it of b.items) {
      assert.deepEqual(Object.keys(it).sort(), [
        "category",
        "suggestedAnswer",
        "suggestedQuestion",
        "suggestedTitle",
      ]);
      assert.ok(ALLOWED_CATEGORIES.includes(it.category));
      assert.ok(it.suggestedTitle.length <= INGEST_LIMITS.suggestedTitle);
      assert.ok(it.suggestedQuestion.length <= INGEST_LIMITS.suggestedQuestion);
      assert.ok(it.suggestedAnswer.length <= INGEST_LIMITS.suggestedAnswer);
    }
  }
});

test("파이프라인 dry-run 기본값: 외부 fetch 호출 0회 및 합성 폴더 JSON End-to-End", async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "livon-slack-test-"));
  const exportFile = path.join(tmpDir, "2026-12-23.json");
  const outFile = path.join(tmpDir, "preview.json");

  const synthetic = [
    { ts: "1766448000.0001", user: "U1", text: "삼성화재 간병인지원 특약은 어떻게 신청하나요? 010-2222-3333" },
    { ts: "1766448060.0001", user: "U2", thread_ts: "1766448000.0001", text: "삼성화재 해당 특약은 이용 24시간 전까지 삼성화재 고객콜센터 1588-5114로 신청해 주세요." },
    { ts: "1766449000.0001", user: "U3", text: "질문: 야간 간병만 요청할 수 있나요?\n답변: 지역과 일정에 따라 주간·야간·24시간 선택 여부를 확인해 드립니다." },
  ];
  await fs.writeFile(exportFile, JSON.stringify(synthetic), "utf8");

  let fetchCalled = 0;
  const mockFetch = async () => {
    fetchCalled++;
    throw new Error("dry-run에서는 외부 호출 금지");
  };

  try {
    const res = await runPipeline(
      { input: tmpDir, source: "#cs-합성테스트", threshold: 0.45, maxItems: 50, out: outFile, send: false },
      {},
      mockFetch
    );
    assert.equal(fetchCalled, 0);
    assert.equal(res.stats.dryRun, true);
    assert.equal(res.stats.threadCount, 2);
    assert.equal(res.stats.mergedCount, 2);
    assert.ok(res.stats.totalRedacted >= 1);
    const saved = JSON.parse(await fs.readFile(outFile, "utf8"));
    assert.equal(saved.batches.length, 1);
    assert.doesNotMatch(JSON.stringify(saved), /010-2222-3333/);
    assert.match(JSON.stringify(saved), /1588-5114/);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test("안전 플래그: 명시적 opt-in 없이 Slack API / OpenAI 호출 차단 & Mock Ingest 계약 검증", async () => {
  await assert.rejects(
    () => runPipeline({ fromApi: true, allowSlackApi: false, channel: "C123", send: false }, {}),
    /--allow-slack-api/
  );

  const calls = [];
  const mockFetch = async (url, init) => {
    calls.push({ url, method: init.method, auth: init.headers.Authorization, body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ ok: true, inserted: 1, totalRedacted: 0 }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  };
  const batches = buildIngestBatches(
    [{ category: "AI간병일지", suggestedTitle: "일지 예시", suggestedQuestion: "가족도 볼 수 있나요?", suggestedAnswer: "서비스와 열람 권한에 따라 모바일에서 확인할 수 있습니다." }],
    { sourceLabel: "#cs-테스트" }
  );
  const out = await sendIngestBatches({
    ingestUrl: "https://example.convex.site/api/internal/slack-ingest",
    token: "mock-token-only",
    batches,
    fetchImpl: mockFetch,
  });
  assert.equal(out[0].status, 201);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].auth, "Bearer mock-token-only");
  assert.equal(calls[0].body.items.length, 1);
});

test("--offline 충돌 옵션 거부 및 fetch 완전 차단 검증", async () => {
  const conflicts = [
    { fromApi: true, allowSlackApi: true, channel: "C1" },
    { fromApi: true },
    { allowSlackApi: true },
    { useOpenAi: true, allowOpenAi: true },
    { useOpenAi: true },
    { allowOpenAi: true },
    { send: true },
  ];
  for (const extra of conflicts) {
    await assert.rejects(
      () => runPipeline({ input: "unused.json", offline: true, ...extra }, {}),
      /--offline 모드에서는 네트워크 옵션을 함께 사용할 수 없습니다/
    );
  }

  // CLI level rejection check
  const { execFile } = await import("node:child_process");
  const { promisify } = await import("node:util");
  const execFileAsync = promisify(execFile);
  await assert.rejects(
    () =>
      execFileAsync("node", [
        "scripts/sync-slack-to-kb.mjs",
        "--input",
        "unused.json",
        "--offline",
        "--send",
      ]),
    (err) => err.code === 1 && /--offline 모드에서는 네트워크 옵션을 함께 사용할 수 없습니다/.test(err.stderr)
  );
});

test("--summary-only --offline --dry-run CLI 출력에 원문·마스킹 Q/A·제목 미노출 검증", async () => {
  const { execFile } = await import("node:child_process");
  const { promisify } = await import("node:util");
  const execFileAsync = promisify(execFile);

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "livon-slack-summary-"));
  const exportFile = path.join(tmpDir, "2026-12-23.json");
  const forbiddenOut = path.join(tmpDir, "should-not-exist.json");
  const secretMarker = "합성비밀질문토큰XYZ";
  const answerMarker = "합성비밀답변토큰ABC";

  await fs.writeFile(
    exportFile,
    JSON.stringify([
      { ts: "1766448000.0001", text: `${secretMarker} 010-7777-8888 주말에도 가능한가요?` },
      { ts: "1766448060.0001", thread_ts: "1766448000.0001", text: `${answerMarker} 온라인 24시간 접수 가능합니다.` },
    ]),
    "utf8"
  );

  try {
    // 1) --summary-only + --out must be rejected before creating any file
    await assert.rejects(
      () =>
        runPipeline(
          { input: tmpDir, offline: true, summaryOnly: true, out: forbiddenOut, send: false },
          {},
          async () => {
            throw new Error("should not fetch");
          }
        ),
      /--summary-only 모드에서는 --out으로 본문 파일을 저장할 수 없습니다/
    );
    await assert.rejects(() => fs.access(forbiddenOut));

    // CLI level rejection check
    await assert.rejects(
      () =>
        execFileAsync("node", [
          "scripts/sync-slack-to-kb.mjs",
          "--input",
          tmpDir,
          "--offline",
          "--summary-only",
          "--out",
          forbiddenOut,
        ]),
      (err) => err.code === 1 && /--summary-only 모드에서는 --out/.test(err.stderr)
    );
    await assert.rejects(() => fs.access(forbiddenOut));

    // 2) --summary-only without --out succeeds and hides all Q/A/titles/PII
    const { stdout } = await execFileAsync("node", [
      "scripts/sync-slack-to-kb.mjs",
      "--input",
      tmpDir,
      "--source",
      "#cs-summary-test",
      "--offline",
      "--summary-only",
      "--dry-run",
    ]);

    assert.match(stdout, /\[SUMMARY-ONLY\]/);
    assert.match(stdout, /"offline": true/);
    assert.match(stdout, /"dryRun": true/);
    assert.match(stdout, /"totalRedacted": 1/);
    assert.doesNotMatch(stdout, new RegExp(secretMarker));
    assert.doesNotMatch(stdout, new RegExp(answerMarker));
    assert.doesNotMatch(stdout, /010-7777-8888/);
    assert.doesNotMatch(stdout, /연락처삭제/);
    assert.doesNotMatch(stdout, /^\s+Q:/m);
    assert.doesNotMatch(stdout, /^\s+A:/m);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test("Slack API 전역 하드 상한(--max-messages): limit 예산 제한·중복 루트·부분 스레드·오버슛 차단", async () => {
  const fakeToken = "xoxb-cap-test-token";

  // 1) Invalid maxMessages rejected
  for (const bad of [0, -1, 1.5, Number.NaN, "10"]) {
    await assert.rejects(
      () => runPipeline({ input: "unused.json", maxMessages: bad, offline: true }, {}),
      /--max-messages는 1 이상의 정수/
    );
  }

  // 2) Budget exact enforcement: maxMessages=4 across history + replies
  const requestedLimits = [];
  const mockCapFetch = async (url) => {
    const u = new URL(url);
    const method = u.pathname.split("/").pop();
    const limit = Number(u.searchParams.get("limit"));
    requestedLimits.push({ method, limit });

    if (method === "conversations.history") {
      assert.equal(limit, 4);
      return new Response(
        JSON.stringify({
          ok: true,
          messages: [
            { ts: "100.1", text: "질문1 주말 가능?", reply_count: 3 },
            { ts: "200.1", text: "질문2 비용 문의", reply_count: 2 },
          ],
          response_metadata: { next_cursor: "NEXT_HIST" },
        }),
        { status: 200 }
      );
    }

    if (method === "conversations.replies") {
      assert.equal(u.searchParams.get("ts"), "100.1");
      assert.equal(limit, 2); // remaining budget after 2 history messages = 2
      return new Response(
        JSON.stringify({
          ok: true,
          messages: [
            { ts: "100.1", text: "질문1 주말 가능?" }, // duplicate root!
            { ts: "100.2", thread_ts: "100.1", text: "답변1 온라인 24시간 접수 가능합니다." },
          ],
          response_metadata: { next_cursor: "MORE_REPLIES" },
        }),
        { status: 200 }
      );
    }

    throw new Error(`Unexpected method: ${method}`);
  };

  const res = await fetchSlackThreadsFromApi({
    token: fakeToken,
    channelId: "G0123CAP",
    maxMessages: 4,
    fetchImpl: mockCapFetch,
  });

  assert.equal(res.apiCoverage.maxMessages, 4);
  assert.equal(res.apiCoverage.rawMessagesReceived, 4);
  assert.equal(res.apiCoverage.uniqueMessagesStored, 3); // 100.1, 200.1, 100.2
  assert.equal(res.apiCoverage.duplicateMessagesSkipped, 1); // duplicate root 100.1
  assert.equal(res.apiCoverage.messageCapReached, true);
  assert.equal(res.apiCoverage.truncatedHistory, true);
  assert.equal(res.apiCoverage.repliesSkippedDueToCap, 1); // thread 200.1 skipped due to cap
  assert.equal(res.apiCoverage.partialReplyThreads, 2); // both 100.1 and 200.1 are partial
  assert.deepEqual(requestedLimits, [
    { method: "conversations.history", limit: 4 },
    { method: "conversations.replies", limit: 2 },
  ]);

  // 3) Server ignores limit (overshoot): hard sliced locally and flagged
  const overshootRes = await fetchSlackThreadsFromApi({
    token: fakeToken,
    channelId: "G0123CAP",
    maxMessages: 2,
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          ok: true,
          messages: [
            { ts: "1.1", text: "메시지1" },
            { ts: "2.1", text: "메시지2" },
            { ts: "3.1", text: "메시지3(초과)" },
            { ts: "4.1", text: "메시지4(초과)" },
          ],
          response_metadata: { next_cursor: "" },
        }),
        { status: 200 }
      ),
  });
  assert.equal(overshootRes.apiCoverage.rawMessagesReceived, 2);
  assert.equal(overshootRes.apiCoverage.uniqueMessagesStored, 2);
  assert.equal(overshootRes.apiCoverage.overshootDroppedMessages, 2);
  assert.equal(overshootRes.apiCoverage.messageCapReached, true);
  assert.equal(overshootRes.apiCoverage.truncatedHistory, true);
});

test("Slack API mock: 읽기 전용 GET, 페이지네이션, 스레드, 중복 제거, 누락/절단 추적", async () => {
  const seenCalls = [];
  const fakeToken = "xoxb-fake-test-token-not-real";
  const mockFetch = async (url, init) => {
    const u = new URL(url);
    assert.equal(init.method, "GET");
    assert.equal(init.headers.Authorization, `Bearer ${fakeToken}`);
    const method = u.pathname.split("/").pop();
    seenCalls.push({ method, cursor: u.searchParams.get("cursor") || "", ts: u.searchParams.get("ts") || "" });

    if (method === "conversations.history") {
      if (!u.searchParams.get("cursor")) {
        return new Response(
          JSON.stringify({
            ok: true,
            messages: [
              { ts: "100.1", text: "주말에도 간병 신청 가능한가요?", reply_count: 2 },
              { ts: "101.1", text: "", blocks: [{ type: "section" }] }, // structured only
            ],
            response_metadata: { next_cursor: "PAGE2" },
          }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({
          ok: true,
          messages: [
            { ts: "100.2", thread_ts: "100.1", text: "답변 중복 브로드캐스트 테스트" },
            { ts: "200.1", text: "단일 메모 메시지(질문/답변 구분 없음)" },
            { ts: "300.1", text: "실패 테스트 스레드", reply_count: 1 },
          ],
          response_metadata: { next_cursor: "" },
        }),
        { status: 200 }
      );
    }

    if (method === "conversations.replies") {
      const ts = u.searchParams.get("ts");
      if (ts === "300.1") {
        return new Response(JSON.stringify({ ok: false, error: "thread_not_found" }), { status: 200 });
      }
      if (!u.searchParams.get("cursor")) {
        return new Response(
          JSON.stringify({
            ok: true,
            messages: [
              { ts: "100.1", text: "주말에도 간병 신청 가능한가요?" },
              { ts: "100.2", thread_ts: "100.1", text: "답변 중복 브로드캐스트 테스트" },
            ],
            response_metadata: { next_cursor: "RPAGE2" },
          }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({
          ok: true,
          messages: [{ ts: "100.3", thread_ts: "100.1", text: "온라인 24시간 접수 가능합니다." }],
          response_metadata: { next_cursor: "" },
        }),
        { status: 200 }
      );
    }

    throw new Error(`Unexpected method: ${method}`);
  };

  const res = await fetchSlackThreadsFromApi({
    token: fakeToken,
    channelId: "G0123TEST",
    maxPages: 5,
    maxReplyPages: 5,
    fetchImpl: mockFetch,
  });

  assert.equal(res.apiCoverage.historyPagesFetched, 2);
  assert.equal(res.apiCoverage.replyRequestsFetched, 2);
  assert.equal(res.apiCoverage.truncatedHistory, false);
  assert.equal(res.apiCoverage.truncatedReplyThreads, 0);
  assert.equal(res.apiCoverage.failedReplyThreads, 1);
  assert.equal(res.coverage.skippedStructuredOnlyMessages, 1);
  assert.equal(res.threads.length, 3);
  const weekendThread = res.threads.find((t) => t.threadTs === "100.1");
  assert.equal(weekendThread.messageCount, 3);
  assert.ok(seenCalls.every((c) => ["conversations.history", "conversations.replies"].includes(c.method)));
});

test("Slack API 오류·레이트리밋·절단·토큰 비노출 검증", async () => {
  const secretToken = "xoxb-secret-should-never-appear";
  const cases = [
    {
      name: "missing_scope",
      fetchImpl: async () =>
        new Response(JSON.stringify({ ok: false, error: "missing_scope", needed: "groups:history" }), { status: 200 }),
      match: /groups:history/,
    },
    {
      name: "not_in_channel",
      fetchImpl: async () => new Response(JSON.stringify({ ok: false, error: "not_in_channel" }), { status: 200 }),
      match: /not_in_channel/,
    },
    {
      name: "invalid_auth",
      fetchImpl: async () => new Response(JSON.stringify({ ok: false, error: "invalid_auth" }), { status: 200 }),
      match: /invalid_auth/,
    },
    {
      name: "http_429_ratelimit",
      fetchImpl: async () =>
        new Response("", { status: 429, headers: { "retry-after": "3" } }),
      match: /429.*retry_after=3s/,
    },
    {
      name: "http_500",
      fetchImpl: async () => new Response("boom", { status: 500 }),
      match: /HTTP 오류.*500/,
    },
    {
      name: "invalid_json",
      fetchImpl: async () => new Response("{bad", { status: 200 }),
      match: /invalid_json/,
    },
  ];

  for (const c of cases) {
    await assert.rejects(
      () =>
        fetchSlackThreadsFromApi({
          token: secretToken,
          channelId: "G0123TEST",
          maxRetries: 0,
          sleepImpl: async () => {},
          fetchImpl: c.fetchImpl,
        }),
      (err) => {
        assert.match(err.message, c.match, `${c.name}: ${err.message}`);
        assert.doesNotMatch(err.message, new RegExp(secretToken));
        return true;
      }
    );
  }

  // Invalid channel ID rejected before fetch
  await assert.rejects(
    () =>
      fetchSlackThreadsFromApi({
        token: secretToken,
        channelId: "bad-id!",
        fetchImpl: async () => {
          throw new Error("should not fetch");
        },
      }),
    /유효하지 않은 Slack 채널 ID/
  );

  // Truncation explicitly reported when maxPages is hit
  const trunc = await fetchSlackThreadsFromApi({
    token: secretToken,
    channelId: "G0123TEST",
    maxPages: 1,
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          ok: true,
          messages: [{ ts: "1.1", text: "페이지1" }],
          response_metadata: { next_cursor: "MORE" },
        }),
        { status: 200 }
      ),
  });
  assert.equal(trunc.apiCoverage.truncatedHistory, true);
});

test("text / blocks / attachments / files 지원·미지원 감지 및 누락 집계 검증", async () => {
  assert.equal(inspectMessageContent({ text: "hello" }).mode, "text_only");
  assert.equal(inspectMessageContent({ text: "hello", blocks: [{ type: "section" }] }).mode, "text_and_structured");
  assert.equal(inspectMessageContent({ text: "", blocks: [{ type: "section" }] }).mode, "structured_only");
  assert.equal(inspectMessageContent({ text: "", attachments: [{ fallback: "x" }] }).mode, "structured_only");
  assert.equal(inspectMessageContent({ text: "", files: [{ name: "a.csv" }] }).mode, "file_only");
  assert.equal(inspectMessageContent({ text: "   " }).mode, "empty");

  const { threads, coverage } = analyzeAndGroupMessages([
    { ts: "1.1", subtype: "channel_join", text: "join" },
    { ts: "2.1", text: "순수 텍스트 질문" },
    { ts: "2.2", thread_ts: "2.1", text: "순수 텍스트 답변입니다.", blocks: [{ type: "section" }] },
    { ts: "3.1", text: "", blocks: [{ type: "section" }] },
    { ts: "4.1", text: "", attachments: [{ text: "card" }] },
    { ts: "5.1", text: "", files: [{ id: "F1" }] },
    { ts: "6.1", text: "   " },
  ]);

  assert.equal(threads.length, 1);
  assert.equal(coverage.totalMessagesRead, 7);
  assert.equal(coverage.ignoredSystemMessages, 1);
  assert.equal(coverage.messagesWithBlocks, 2);
  assert.equal(coverage.messagesWithAttachments, 1);
  assert.equal(coverage.messagesWithFiles, 1);
  assert.equal(coverage.textAndStructuredMessages, 1);
  assert.equal(coverage.skippedStructuredOnlyMessages, 2);
  assert.equal(coverage.skippedFileOnlyMessages, 1);
  assert.equal(coverage.skippedEmptyMessages, 1);
  assert.ok(MASKING_LIMITATIONS.length >= 3);
});

test("CLI 엄격 파싱: =형/공백형 일관 지원, 오타·알수없는 옵션·누락·잘못된 값 fetch 전 거부", async () => {
  const { execFile } = await import("node:child_process");
  const { promisify } = await import("node:util");
  const execFileAsync = promisify(execFile);

  // 1) = form and space form parse identically
  const eqOpts = parseCliArgs([
    "--from-api",
    "--allow-slack-api",
    "--channel=G0123TEST",
    "--days=2",
    "--source=#generic-label",
    "--threshold=0.55",
    "--max-items=12",
    "--max-messages=10",
    "--summary-only",
    "--dry-run",
  ]);
  const spOpts = parseCliArgs([
    "--from-api",
    "--allow-slack-api",
    "--channel", "G0123TEST",
    "--days", "2",
    "--source", "#generic-label",
    "--threshold", "0.55",
    "--max-items", "12",
    "--max-messages", "10",
    "--summary-only",
    "--dry-run",
  ]);
  assert.deepEqual(eqOpts, spOpts);
  assert.equal(eqOpts.maxMessages, 10);
  assert.equal(eqOpts.maxItems, 12);
  assert.equal(eqOpts.days, 2);
  assert.equal(eqOpts.threshold, 0.55);
  assert.equal(eqOpts.channel, "G0123TEST");

  // 2) Verify --max-messages=10 actually enforces limit=10 on mock fetch
  let seenLimit = null;
  await runPipeline(
    eqOpts,
    { SLACK_BOT_TOKEN: "xoxb-mock-only" },
    async (url) => {
      seenLimit = Number(new URL(url).searchParams.get("limit"));
      return new Response(JSON.stringify({ ok: true, messages: [], response_metadata: { next_cursor: "" } }), {
        status: 200,
      });
    }
  );
  assert.equal(seenLimit, 10);

  // 3) Reject unknown flags, typos, positional args, boolean=value, missing/empty/invalid values
  const badArgvs = [
    [["--max-message", "10"], /알 수 없는 옵션/],
    [["--max-message=10"], /알 수 없는 옵션/],
    [["--unknown-flag"], /알 수 없는 옵션/],
    [["unexpected-positional"], /허용되지 않은 인자/],
    [["--offline=true"], /값을 받지 않는 옵션/],
    [["--summary-only=1"], /값을 받지 않는 옵션/],
    [["--dry-run=false"], /값을 받지 않는 옵션/],
    [["--max-messages"], /옵션 값이 누락/],
    [["--max-messages", "--summary-only"], /옵션 값이 누락/],
    [["--max-messages="], /옵션 값이 비어/],
    [["--channel="], /옵션 값이 비어/],
    [["--input="], /옵션 값이 비어/],
    [["--days="], /옵션 값이 비어/],
    [["--threshold="], /옵션 값이 비어/],
    [["--max-items="], /옵션 값이 비어/],
    [["--out="], /옵션 값이 비어/],
    [["--max-messages=0"], /1 이상/],
    [["--max-messages=-5"], /1 이상/],
    [["--max-messages=1.5"], /1 이상/],
    [["--max-messages=abc"], /1 이상/],
    [["--max-items=0"], /1~500/],
    [["--max-items=501"], /1~500/],
    [["--days=-1"], /0 이상/],
    [["--days=abc"], /0 이상/],
    [["--threshold=0.05"], /0.15~0.95/],
    [["--threshold=2"], /0.15~0.95/],
    [["--threshold=NaN"], /숫자/],
  ];

  for (const [argv, pattern] of badArgvs) {
    assert.throws(() => parseCliArgs(argv), pattern, `argv=${JSON.stringify(argv)}`);
  }

  // 4) Subprocess CLI check: typo --max-message=10 fails with exit code 1 before any network call
  await assert.rejects(
    () =>
      execFileAsync("node", [
        "scripts/sync-slack-to-kb.mjs",
        "--from-api",
        "--allow-slack-api",
        "--channel=G0123TEST",
        "--max-message=10",
        "--summary-only",
        "--dry-run",
      ]),
    (err) => err.code === 1 && /알 수 없는 옵션/.test(err.stderr)
  );
  // Missing value in CLI fails before fetch
  await assert.rejects(
    () =>
      execFileAsync("node", [
        "scripts/sync-slack-to-kb.mjs",
        "--from-api",
        "--allow-slack-api",
        "--channel=G0123TEST",
        "--max-messages=",
        "--summary-only",
      ]),
    (err) => err.code === 1 && /옵션 값이 비어/.test(err.stderr)
  );
});

test("통화로그 CSV(24컬럼 합성 샘플): 민감 컬럼 완전 제거·빈 종료행 스킵·플래그·오프라인 summary-only", async () => {
  const { execFile } = await import("node:child_process");
  const { promisify } = await import("node:util");
  const execFileAsync = promisify(execFile);

  const header =
    "구분,경로,연결시간,회원이름,생년월일,성별,질병유형,그룹,전화번호,우편번호,주소1,주소2,ARS메뉴,연결요청,대기시간,문의유형1,문의유형2,문의유형3,상담제목,상담요약,키워드,상담시간,처리결과,상담원";
  const row1 =
    'IN,가상보험사,2026-01-01 10:00,홍길동가상,1960-01-01,남,가상질환,,01000009999,00000,가상시 가상로 1,101호,간병인신청,Y,10,보험,청구,,간병인 보험 상담,"가상보험사 간병보험 절차 문의입니다. 계약 확인 후 최소 2일 소요되며, 서류와 비용 청구는 가상보험사 고객센터 확인이 필요합니다. 참고로 \'가상협회\' 언급은 공식 절차와 무관할 수 있습니다.","보험 신청, 청구",00:03:00,미처리,김상담가상';
  const row2 =
    "IN,가상보험사,2026-01-01 10:10,박영희가상,,,,,01000008888,,,,종료,Y,5,,,,,,,00:01:00,미처리,김상담가상";
  const row3 =
    'IN,가상보험사,2026-01-01 10:20,이철수가상,,,,,01000007777,,,,기타,Y,8,,,,간병인 등록 문의,"간병인 등록 절차 문의이며 해당 지역 간병협회에 직접 연락하도록 안내하였습니다. 협회 전화번호는 제공하지 않습니다.","간병인 등록, 협회",00:01:00,미처리,김상담가상';

  const csvText = `\uFEFF${header}\r\n${row1}\r\n${row2}\r\n${row3}\r\n`;
  const parsed = parseCsv(csvText);
  assert.equal(parsed.headers.length, 24);
  assert.equal(parsed.records.length, 3);

  const { candidates, callLogCoverage } = extractQaFromCallLogCsv(parsed);
  assert.equal(callLogCoverage.totalRows, 3);
  assert.equal(callLogCoverage.includedRows, 2);
  assert.equal(callLogCoverage.skippedEmptySummary, 1);
  assert.equal(callLogCoverage.caregiverRecruitmentRows, 1);
  assert.ok(callLogCoverage.droppedSensitiveColumns.includes("전화번호"));
  assert.ok(callLogCoverage.droppedSensitiveColumns.includes("회원이름"));
  assert.ok(callLogCoverage.droppedSensitiveColumns.includes("상담원"));
  assert.ok(callLogCoverage.droppedSensitiveColumns.includes("생년월일"));

  const serialized = JSON.stringify(candidates);
  assert.doesNotMatch(serialized, /01000009999|01000008888|01000007777|홍길동가상|박영희가상|이철수가상|김상담가상|1960-01-01|가상질환|가상로 1/);
  assert.ok(candidates[0].reviewFlags.includes("time_claim"));
  assert.ok(candidates[0].reviewFlags.includes("external_org_ref"));
  assert.ok(candidates[1].reviewFlags.includes("caregiver_recruitment"));

  // End-to-end CLI --offline --summary-only --dry-run on CSV
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "livon-csv-test-"));
  const csvPath = path.join(tmpDir, "synthetic_calllog.csv");
  await fs.writeFile(csvPath, csvText, "utf8");
  try {
    const { stdout } = await execFileAsync("node", [
      "scripts/sync-slack-to-kb.mjs",
      "--input",
      csvPath,
      "--source",
      "#calllog-test",
      "--offline",
      "--summary-only",
      "--dry-run",
    ]);
    assert.match(stdout, /"callLogCoverage"/);
    assert.match(stdout, /"includedRows": 2/);
    assert.match(stdout, /"skippedEmptySummary": 1/);
    assert.doesNotMatch(stdout, /01000009999|홍길동가상|김상담가상|가상협회/);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test("CSV 보안·형식 엣지케이스: BOM·줄바꿈·빈행·헤더 변형·중복·오류 시 값 미노출", async () => {
  // 1) Multiline quoted field, escaped quotes, leading/middle empty rows, header whitespace/underscore variants
  const csvComplex = [
    "",
    "\uFEFF  구분 , 경로 , 전화번호 , 상담 제목 , 상담_요약 , 키워드 , 임의비공개헤더999 ",
    'IN,가상보험사,01000001111,"보험 ""절차"" 문의","첫 줄입니다.\r\n둘째 줄, 쉼표 포함입니다.","보험, 절차",숨김값1',
    "   ,   ,   ,   ,   ,   ,   ",
    'IN,가상보험사,01000002222,컬럼불일치행,누락',
    'IN,010-1234-5678,01000003333,경로오염,정상 요약 문장이 길게 들어갑니다.,키워드,숨김값2',
  ].join("\r\n");

  const parsed = parseCsv(csvComplex);
  assert.equal(parsed.meta.emptyRowsSkipped, 2);
  assert.equal(parsed.meta.columnMismatchRows, 1);
  assert.ok(parsed.headers.includes("상담제목"));
  assert.ok(parsed.headers.includes("상담요약"));
  assert.equal(parsed.records[0]["상담제목"], '보험 "절차" 문의');
  assert.match(parsed.records[0]["상담요약"], /첫 줄입니다\.\r\n둘째 줄, 쉼표 포함입니다\./);

  const { candidates, callLogCoverage } = extractQaFromCallLogCsv(parsed);
  assert.equal(candidates.length, 2);
  assert.equal(callLogCoverage.columnMismatchRowsSkipped, 1);
  assert.equal(callLogCoverage.droppedUnknownColumnCount, 1);
  // Unknown header string MUST NOT leak into summary output
  assert.doesNotMatch(JSON.stringify(callLogCoverage), /임의비공개헤더999/);
  // Misaligned/phone value inside 경로 MUST NOT leak into byRoute summary output
  assert.doesNotMatch(JSON.stringify(callLogCoverage.byRoute), /010-1234-5678/);
  assert.equal(callLogCoverage.byRoute["[마스킹됨]"], 1);

  // 2) Duplicate headers counted explicitly
  const dupParsed = parseCsv("경로,경로,상담제목,상담요약\n가상,중복,제목,충분히 긴 요약 문장입니다.");
  assert.equal(dupParsed.meta.duplicateHeadersCount, 1);

  // 3) Unclosed quote throws clean error with ZERO raw value leakage
  const secretVal = "비공개원문누출금지999";
  assert.throws(
    () => parseCsv(`상담제목,상담요약\n"열림,${secretVal}`),
    (err) => /닫히지 않은 따옴표/.test(err.message) && !err.message.includes(secretVal)
  );

  // 4) Broken unescaped quote mid-field throws value-free error
  assert.throws(
    () => parseCsv(`상담제목,상담요약\n가상,abc"${secretVal}`),
    (err) => /이스케이프되지 않은 따옴표/.test(err.message) && !err.message.includes(secretVal)
  );

  // 5) Replacement char (\uFFFD / CP949 read as UTF-8) throws value-free error
  assert.throws(
    () => parseCsv(`상담제목,상담요약\n\uFFFD${secretVal},요약`),
    (err) => /UTF-8\(BOM\)/.test(err.message) && !err.message.includes(secretVal)
  );

  // 6) Missing required headers (e.g. headerless data row) throws value-free error
  assert.throws(
    () => extractQaFromCallLogCsv(parseCsv(`01000005555,${secretVal},abc\n1,2,3`)),
    (err) => /필수 컬럼/.test(err.message) && !err.message.includes("01000005555") && !err.message.includes(secretVal)
  );

  // 7) --offline --summary-only --dry-run creates NO file and blocks --out
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "livon-csv-leak-"));
  const csvPath = path.join(tmpDir, "edge.csv");
  const blockedOut = path.join(tmpDir, "never-created.json");
  await fs.writeFile(csvPath, csvComplex, "utf8");
  try {
    await assert.rejects(
      () =>
        runPipeline(
          { input: csvPath, offline: true, summaryOnly: true, out: blockedOut, send: false },
          {},
          async () => {
            throw new Error("should not call fetch");
          }
        ),
      /--summary-only 모드에서는 --out/
    );
    await assert.rejects(() => fs.access(blockedOut));
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test("콜로그 fail-closed 보호: 혼합 입력·우회·OpenAI/ingest 차단·로컬 검토 전용 출력", async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "livon-failclosed-"));
  const csvOnlyPath = path.join(tmpDir, "only.csv");
  const mixedDir = path.join(tmpDir, "mixed");
  const disguisedJson = path.join(tmpDir, "disguised.json");
  const previewOut = path.join(tmpDir, "review-only.json");

  await fs.mkdir(mixedDir, { recursive: true });
  const synthCsv =
    "구분,경로,전화번호,상담제목,상담요약,키워드\n" +
    'IN,가상보험사,01000001234,보험 문의,"가상 상담 요약 문장으로 충분히 긴 테스트 내용입니다.","보험, 문의"';
  await fs.writeFile(csvOnlyPath, synthCsv, "utf8");
  await fs.writeFile(path.join(mixedDir, "a.csv"), synthCsv, "utf8");
  await fs.writeFile(path.join(mixedDir, "b.json"), JSON.stringify([{ ts: "1.1", text: "슬랙 메시지" }]), "utf8");
  await fs.writeFile(
    disguisedJson,
    JSON.stringify([{ 상담제목: "위장제목", 상담요약: "위장 콜로그 요약입니다.", 전화번호: "01000009999" }]),
    "utf8"
  );

  let fetchCalls = 0;
  const forbidFetch = async () => {
    fetchCalls++;
    throw new Error("네트워크 호출이 절대 발생하면 안 됩니다");
  };

  try {
    // 1) Mixed directory (CSV + Slack JSON) rejected before work
    await assert.rejects(
      () => runPipeline({ input: mixedDir, send: false }, {}, forbidFetch),
      /혼합 입력 차단/
    );

    // 2) --input + --from-api rejected before work
    await assert.rejects(
      () => runPipeline({ input: csvOnlyPath, fromApi: true, allowSlackApi: true, channel: "G0123TEST" }, {}, forbidFetch),
      /혼합 입력 차단/
    );

    // 3) Disguised call-log JSON rejected before work
    await assert.rejects(
      () => runPipeline({ input: disguisedJson, send: true }, {}, forbidFetch),
      /콜로그\/미승인 JSON 입력 차단/
    );

    // 4) Call-log CSV rejects --send, --use-openai, --allow-openai, --from-api, --allow-slack-api even without --offline
    for (const extra of [
      { send: true },
      { useOpenAi: true, allowOpenAi: true },
      { useOpenAi: true },
      { allowOpenAi: true },
      { allowSlackApi: true },
    ]) {
      await assert.rejects(
        () => runPipeline({ input: csvOnlyPath, ...extra }, { OPENAI_API_KEY: "fake", LIVON_SLACK_INGEST_URL: "https://example.invalid", LIVON_SLACK_INGEST_TOKEN: "fake" }, forbidFetch),
        /콜로그 처리 fail-closed 차단/
      );
    }

    // 5) Direct bypass attempts into buildIngestBatches / sendIngestBatches / refineWithOpenAi are blocked
    const { candidates } = extractQaFromCallLogCsv(parseCsv(synthCsv));
    const merged = deduplicateAndMergeQa(candidates);
    assert.equal(merged[0].sourceKind, "call_log");
    assert.equal(merged[0].ingestAllowed, false);
    assert.equal(merged[0].approvalStatus, "unapproved_local_review_only");
    assert.equal(merged[0].mayContainSensitiveInfo, true);

    assert.throws(() => buildIngestBatches(merged), /ingest payload로 전달할 수 없습니다/);
    await assert.rejects(
      () => sendIngestBatches({ ingestUrl: "https://example.invalid", token: "fake", batches: [{ sourceLabel: "x", items: merged }], fetchImpl: forbidFetch }),
      /외부 ingest 엔드포인트로 전달할 수 없습니다/
    );
    await assert.rejects(
      () => refineWithOpenAi(merged, { apiKey: "fake", fetchImpl: forbidFetch }),
      /OpenAI로 전달할 수 없습니다/
    );

    // 6) Local-review-only output omits `batches` and explicitly warns unapproved / sensitive
    const outRes = await runPipeline({ input: csvOnlyPath, out: previewOut, send: false }, {}, forbidFetch);
    assert.equal(outRes.stats.inputKind, "call_log");
    assert.equal(outRes.stats.ingestAllowed, false);
    assert.equal(outRes.stats.ingestPayloadExported, false);
    assert.equal(outRes.stats.batchCount, 0);
    assert.equal(outRes.batches.length, 0);

    const saved = JSON.parse(await fs.readFile(previewOut, "utf8"));
    assert.equal(saved.approvalStatus, "unapproved_local_review_only");
    assert.equal(saved.ingestAllowed, false);
    assert.equal(saved.mayContainSensitiveInfo, true);
    assert.equal(saved.batches, undefined);
    assert.ok(Array.isArray(saved.localReviewItems) && saved.localReviewItems.length === 1);
    assert.match(saved.warning, /미승인·로컬 검토 전용/);

    // 7) Re-feeding saved local-review-only JSON back into pipeline is blocked
    assert.equal((await detectInputKind(previewOut)).kind, "call_log_json");
    await assert.rejects(
      () => runPipeline({ input: previewOut, send: true }, {}, forbidFetch),
      /콜로그\/미승인 JSON 입력 차단/
    );

    assert.equal(fetchCalls, 0);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test("구버전 무태그 --out JSON 및 알 수 없는 JSON fail-closed 차단 검증", async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "livon-legacy-"));
  const legacyCallLogOut = path.join(tmpDir, "legacy-calllog-out.json");
  const unknownJson = path.join(tmpDir, "unknown.json");
  const mixedUnknownDir = path.join(tmpDir, "mixed-unknown");
  const validSlackFile = path.join(tmpDir, "valid-slack.json");
  await fs.mkdir(mixedUnknownDir, { recursive: true });

  // Fake legacy untagged call-log --out JSON (NO sourceKind / approvalStatus / ingestAllowed)
  const legacyEnvelope = {
    stats: { dryRun: true, offline: true, callLogCoverage: { totalRows: 2, includedRows: 2 } },
    batches: [
      {
        sourceLabel: "#legacy-sample",
        items: [
          {
            category: "보험/특약",
            suggestedTitle: "[가상보험사] 구버전 제목",
            suggestedQuestion: "가상 질문",
            suggestedAnswer: "가상 개별 상담 답변",
          },
        ],
      },
    ],
    candidatesPreview: [
      {
        category: "보험/특약",
        suggestedTitle: "[가상보험사] 구버전 제목",
        suggestedQuestion: "가상 질문",
        suggestedAnswer: "가상 개별 상담 답변",
      },
    ],
  };

  await fs.writeFile(legacyCallLogOut, JSON.stringify(legacyEnvelope), "utf8");
  await fs.writeFile(unknownJson, JSON.stringify([{ foo: "bar", note: "비정형 데이터" }]), "utf8");
  await fs.writeFile(path.join(mixedUnknownDir, "ok.json"), JSON.stringify([{ ts: "1766448000.0001", text: "정상 슬랙" }]), "utf8");
  await fs.writeFile(path.join(mixedUnknownDir, "bad.json"), JSON.stringify({ items: [{ a: 1 }] }), "utf8");
  await fs.writeFile(validSlackFile, JSON.stringify([{ ts: "1766448000.0001", text: "정상 슬랙 질문" }]), "utf8");

  let fetchCalls = 0;
  const forbidFetch = async () => {
    fetchCalls++;
    throw new Error("네트워크 호출 금지");
  };

  try {
    // 1) Legacy untagged call-log --out JSON is classified as call_log_json & blocked before fetch
    assert.equal((await detectInputKind(legacyCallLogOut)).kind, "call_log_json");
    await assert.rejects(
      () => runPipeline({ input: legacyCallLogOut, send: true }, {}, forbidFetch),
      /콜로그\/미승인 JSON 입력 차단/
    );

    // 2) Unknown JSON (array of arbitrary objects) is NOT optimistically treated as Slack export
    await assert.rejects(() => detectInputKind(unknownJson), /알 수 없는 JSON 구조 차단/);
    await assert.rejects(
      () => runPipeline({ input: unknownJson, send: true }, {}, forbidFetch),
      /알 수 없는 JSON 구조 차단/
    );

    // 3) Directory containing 1 valid Slack JSON + 1 unknown JSON fails closed
    await assert.rejects(() => detectInputKind(mixedUnknownDir), /알 수 없는 JSON 구조 차단/);

    // 4) Passing whole legacy envelope directly to sendIngestBatches is rejected
    await assert.rejects(
      () =>
        sendIngestBatches({
          ingestUrl: "https://example.invalid",
          token: "fake",
          batches: legacyEnvelope,
          fetchImpl: forbidFetch,
        }),
      /유효하지 않은 ingest 배치 형식/
    );

    // 5) Passing a tagged legacy-envelope-like batch object is rejected
    await assert.rejects(
      () =>
        sendIngestBatches({
          ingestUrl: "https://example.invalid",
          token: "fake",
          batches: [{ sourceLabel: "x", items: [], candidatesPreview: [] }],
          fetchImpl: forbidFetch,
        }),
      /외부 ingest 엔드포인트로 전달할 수 없습니다/
    );

    // 6) Valid Slack export JSON still passes allowlist normally
    assert.equal((await detectInputKind(validSlackFile)).kind, "slack_export");
    assert.equal(fetchCalls, 0);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test("--topics-only 클러스터 요약: 고정 화이트리스트·저빈도 억제·--out/네트워크 차단·원문 미노출", async () => {
  const { execFile } = await import("node:child_process");
  const { promisify } = await import("node:util");
  const execFileAsync = promisify(execFile);

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "livon-topics-"));
  const csvPath = path.join(tmpDir, "topics-synth.csv");
  const blockedOut = path.join(tmpDir, "topics-should-not-exist.json");
  const secretSentence = "절대노출금지환자사연ABCXYZ";
  const rareDiagnosis = "희귀진단명가상";
  const rareAlias = "특정병원약칭가상";
  const rareName = "희귀이름가상";

  const csv = [
    "구분,경로,전화번호,회원이름,상담제목,상담요약,키워드",
    `IN,가상경로값,01000001111,홍길동가상,보험 청구 서류 안내,"${secretSentence} 01000001111 최소 2일 소요 안내.","보험, 청구, 서류"`,
    `IN,가상경로값,01000002222,박영희가상,보험 청구 서류 확인,"보험 서류 청구 절차 안내 요약 문장입니다.","보험, 청구, 서류"`,
    `IN,가상경로값,01000003333,이철수가상,${rareName} ${rareDiagnosis} ${rareAlias},"${rareDiagnosis} ${rareAlias} ${rareName} 관련 단일 저빈도 상담 요약입니다.","${rareDiagnosis}, ${rareAlias}, ${rareName}"`,
  ].join("\r\n");
  await fs.writeFile(csvPath, csv, "utf8");

  let fetchCalls = 0;
  const forbidFetch = async () => {
    fetchCalls++;
    throw new Error("네트워크 호출 금지");
  };

  try {
    // 1) Fixed allowlist only + low-frequency cluster suppressed (minFrequency: 2)
    const { candidates } = extractQaFromCallLogCsv(parseCsv(csv));
    const merged = deduplicateAndMergeQa(candidates, { similarityThreshold: 0.4 });
    const summary = buildTopicClusters(merged, { topN: 10, minFrequency: 2 });

    assert.equal(summary.clusters.length, 1);
    assert.equal(summary.clusters[0].frequency, 2);
    assert.equal(summary.clusters[0].category, "보험/특약");
    assert.ok(summary.clusters[0].flaggedRatio > 0);
    assert.ok(summary.clusters[0].keywords.every((k) => SAFE_TOPIC_KEYWORDS.includes(k)));
    assert.equal(summary.suppressedLowFrequencyClusters, 1);
    assert.equal(summary.suppressedLowFrequencyCount, 1);
    const jsonSummary = JSON.stringify(summary);
    assert.doesNotMatch(jsonSummary, new RegExp(`${secretSentence}|${rareDiagnosis}|${rareAlias}|${rareName}|0100000|홍길동가상|박영희가상|이철수가상`));

    // 2) --topics-only rejects --out and all network/AI/ingest flags BEFORE file creation or fetch
    await assert.rejects(
      () => runPipeline({ input: csvPath, topicsOnly: true, out: blockedOut }, {}, forbidFetch),
      /--topics-only 모드에서는 --out/
    );
    await assert.rejects(() => fs.access(blockedOut));

    for (const bad of [
      { send: true },
      { useOpenAi: true, allowOpenAi: true },
      { useOpenAi: true },
      { allowOpenAi: true },
      { fromApi: true, allowSlackApi: true, channel: "G0123TEST" },
      { allowSlackApi: true },
    ]) {
      await assert.rejects(
        () => runPipeline({ input: csvPath, topicsOnly: true, ...bad }, {}, forbidFetch),
        /차단|네트워크\/AI\/ingest 옵션을 사용할 수 없습니다/
      );
    }
    assert.equal(fetchCalls, 0);

    // 3) CLI --topics-only --offline --dry-run hides free text, rare medical/name tokens, and route strings
    const { stdout } = await execFileAsync("node", [
      "scripts/sync-slack-to-kb.mjs",
      "--input",
      csvPath,
      "--offline",
      "--topics-only",
      "--dry-run",
    ]);
    assert.match(stdout, /\[TOPICS-ONLY\]/);
    assert.match(stdout, /고정 도메인 키워드 클러스터/);
    assert.match(stdout, /빈도 2건/);
    assert.match(stdout, /저빈도 클러스터 1개\(총 1건\)는 식별 위험 방지를 위해/);
    assert.doesNotMatch(stdout, new RegExp(`${secretSentence}|${rareDiagnosis}|${rareAlias}|${rareName}|가상경로값|0100000|홍길동가상|박영희가상|이철수가상`));
    await assert.rejects(() => fs.access(blockedOut));
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
