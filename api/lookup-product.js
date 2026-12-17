function decodeHtmlEntities(str) {
  return String(str || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
}

function stripTags(str) {
  return decodeHtmlEntities(String(str || "").replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function buildProductSummary(name, specs) {
  const useless = new Set(["x", "o", "-", "없음", "내용 없음", "해당없음"]);
  const picked = [];
  for (const s of specs || []) {
    const label = String(s?.label || "").trim();
    const val = String(s?.value || "").trim();
    if (!label || !val) continue;
    if (useless.has(val.toLowerCase())) continue;
    if (label.length > 14 || val.length > 22) continue;
    // Format compactly
    if (/^\d+(\.\d+)?$/.test(val) && label.includes("용량")) {
      picked.push(`${val}L`);
    } else if (/^\d+(\.\d+)?$/.test(val)) {
      picked.push(`${label} ${val}`);
    } else {
      picked.push(val);
    }
    if (picked.length >= 3) break;
  }
  if (picked.length) return picked.join(" · ");
  const clean = String(name || "").replace(/\([^)]*\)/g, "").trim();
  return clean ? `${clean} 추천 모델` : "우리 집에 딱 맞는 맞춤 추천 제품";
}

const LGE_CATEGORIES = [
  "tvs",
  "refrigerators",
  "kimchi-refrigerators",
  "washing-machines",
  "dryers",
  "washtower",
  "styler",
  "air-conditioners",
  "air-purifiers",
  "vacuum-cleaners",
  "dishwashers",
  "electric-ranges",
  "ovens",
  "microwaves",
  "water-purifiers",
  "wine-cellars",
  "massage-chairs",
  "monitors",
  "notebooks",
  "projectors",
  "audio",
  "humidifiers",
  "dehumidifiers",
  "ceiling-fans",
  "objet-collection",
];

async function lookupFromLge(model) {
  const slug = model.toLowerCase().replace(/[^a-z0-9-]/g, "");
  if (!slug) return null;

  const headers = {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Accept-Language": "ko-KR,ko;q=0.9,en;q=0.8",
  };

  // Probe LG.co.kr product categories in parallel
  const hits = await Promise.all(
    LGE_CATEGORIES.map(async (cat) => {
      const url = `https://www.lge.co.kr/${cat}/${slug}`;
      try {
        const res = await fetch(url, { method: "HEAD", headers });
        // Ensure it didn't redirect to home/404
        if (res.ok && res.url && res.url.toLowerCase().includes(slug)) {
          return res.url;
        }
      } catch {}
      return null;
    })
  );

  const productUrl = hits.find(Boolean);
  if (!productUrl) return null;

  const pageRes = await fetch(productUrl, { headers });
  if (!pageRes.ok) return null;
  const html = await pageRes.text();

  const ogTitle = html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i)?.[1] || "";
  const titleParts = decodeHtmlEntities(ogTitle)
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);
  const cleanName = titleParts[0] || model;

  const ogImg = html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i)?.[1] || "";
  const galleryCandidates = Array.from(
    new Set(
      Array.from(
        html.matchAll(/https?:\/\/www\.lge\.co\.kr\/kr\/images\/[^"'\s<>)]*gallery[^"'\s<>)]+\.(?:jpg|jpeg|png|webp)/gi)
      ).map((m) => m[0])
    )
  );

  // If gallery/medium01.jpg is found, probe medium01..medium08 in parallel for all official photos
  const firstGallery = ogImg.includes("/gallery/") ? ogImg : galleryCandidates[0] || "";
  let thumbnails = [];
  if (firstGallery) {
    const m = firstGallery.match(/^(.*\/gallery\/[a-zA-Z_-]+?)0?\d+(\.[a-z]+)$/i);
    if (m) {
      const prefix = m[1];
      const ext = m[2];
      const probed = await Promise.all(
        [1, 2, 3, 4, 5, 6, 7, 8].map(async (i) => {
          const u = `${prefix}${String(i).padStart(2, "0")}${ext}`;
          try {
            const r = await fetch(u, { method: "HEAD", headers });
            return r.ok ? u : null;
          } catch {
            return null;
          }
        })
      );
      thumbnails = probed.filter(Boolean);
    }
  }
  if (!thumbnails.length) {
    thumbnails = Array.from(new Set([...(ogImg ? [ogImg] : []), ...galleryCandidates])).slice(0, 16);
  }

  // Extract official LGE dt/dd specs (skipping marketing slogans at the top)
  const specs = [];
  const seenLabels = new Set();
  for (const m of html.matchAll(/<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/gi)) {
    const label = stripTags(m[1]);
    const value = stripTags(m[2]);
    if (!label || !value) continue;
    if (label.length > 28 || value.length > 100) continue;
    if (seenLabels.has(label)) continue;
    seenLabels.add(label);
    specs.push({ label, value });
    if (specs.length >= 24) break;
  }

  return {
    model: model.toUpperCase(),
    name: cleanName,
    summary: buildProductSummary(cleanName, specs),
    thumbnails,
    selectedThumbnail: thumbnails[0] || "",
    specs,
    sourceUrl: productUrl,
  };
}

async function lookupFromWeb(model) {
  const mobileHeaders = {
    "User-Agent":
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "ko-KR,ko;q=0.9,en;q=0.8",
  };
  const desktopHeaders = {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "ko-KR,ko;q=0.9,en;q=0.8",
  };
  const normalizedModel = model.toLowerCase().replace(/\s+/g, "");

  // 1. Naver Mobile Search
  try {
    const naverRes = await fetch(
      `https://m.search.naver.com/search.naver?query=${encodeURIComponent(model)}`,
      { headers: mobileHeaders }
    );
    if (naverRes.ok) {
      const html = await naverRes.text();
      const candidates = [];
      for (const tagMatch of html.matchAll(/<img[^>]+>/gi)) {
        const tag = tagMatch[0];
        const srcM =
          tag.match(/src="(https:\/\/shopping-phinf\.pstatic\.net\/[^"]+)"/i) ||
          tag.match(/data-lazysrc="(https:\/\/shopping-phinf\.pstatic\.net\/[^"]+)"/i);
        if (!srcM) continue;
        const url = srcM[1].split("?")[0];
        const altM = tag.match(/alt="([^"]*)"/i);
        const alt = decodeHtmlEntities(altM?.[1] || "").trim();
        candidates.push({ url, alt });
      }
      const rawPhinfUrls = Array.from(
        html.matchAll(/https:\/\/shopping-phinf\.pstatic\.net\/[^"'\s<>)]+/gi)
      ).map((m) => m[0].split("?")[0]);

      const matchingCandidate = candidates.find((c) =>
        c.alt.toLowerCase().replace(/\s+/g, "").includes(normalizedModel)
      );
      const firstAlt = matchingCandidate?.alt || candidates.find((c) => c.alt)?.alt || "";
      const thumbnails = Array.from(
        new Set([...candidates.map((c) => c.url), ...rawPhinfUrls])
      ).slice(0, 16);

      const skipLabels = new Set(["판매처", "리뷰", "선호도", "배송", "최저가"]);
      const specs = [];
      const seenLabels = new Set();
      for (const m of html.matchAll(/<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/gi)) {
        const label = stripTags(m[1]);
        const value = stripTags(m[2]);
        if (!label || !value || skipLabels.has(label)) continue;
        if (label.length > 30 || value.length > 140) continue;
        if (seenLabels.has(label)) continue;
        seenLabels.add(label);
        specs.push({ label, value });
        if (specs.length >= 20) break;
      }

      if (thumbnails.length > 0 || specs.length > 0 || firstAlt) {
        const finalName = firstAlt || model;
        return {
          model,
          name: finalName,
          summary: buildProductSummary(finalName, specs),
          thumbnails,
          selectedThumbnail: matchingCandidate?.url || thumbnails[0] || "",
          specs,
          sourceUrl: `https://m.search.naver.com/search.naver?query=${encodeURIComponent(model)}`,
        };
      }
    }
  } catch {}

  // 2. Danawa fallback
  const searchRes = await fetch(
    `https://search.danawa.com/dsearch.php?k1=${encodeURIComponent(model)}`,
    { headers: desktopHeaders }
  );
  if (!searchRes.ok) {
    throw new Error(`제품 정보를 불러오지 못했습니다. (HTTP ${searchRes.status})`);
  }
  const searchHtml = await searchRes.text();
  const pcodes = Array.from(
    new Set(Array.from(searchHtml.matchAll(/pcode=(\d+)/g)).map((m) => m[1]))
  );
  if (!pcodes.length) {
    throw new Error(`"${model}"에 해당하는 제품을 찾지 못했습니다.`);
  }

  let best = null;
  for (const pcode of pcodes.slice(0, 3)) {
    const prodRes = await fetch(`https://prod.danawa.com/info/?pcode=${pcode}`, {
      headers: desktopHeaders,
    });
    if (!prodRes.ok) continue;
    const html = await prodRes.text();
    const ogTitleMatch = html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i);
    const titleTagMatch = html.match(/<title>([^<]+)<\/title>/i);
    const name = decodeHtmlEntities(
      (ogTitleMatch?.[1] || titleTagMatch?.[1] || model)
        .replace(/^\[다나와\]\s*/, "")
        .replace(/\s*:\s*다나와 가격비교\s*$/, "")
        .trim()
    );
    const danuriMatches = Array.from(
      html.matchAll(/https?:\/\/img\.danuri\.io\/catalog-image\/[^"'\s<>)]+/gi)
    ).map((m) => m[0].split("?")[0]);
    const danawaMatches = Array.from(
      html.matchAll(/(?:https?:)?\/\/img\.danawa\.com\/prod_img\/[^"'\s<>)]+\.(?:jpg|jpeg|png|webp)/gi)
    ).map((m) => (m[0].startsWith("//") ? `https:${m[0]}` : m[0]));
    const ogImageMatch = html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i);
    const ogImg = ogImageMatch?.[1]?.split("?")[0];
    const thumbnails = Array.from(
      new Set([...(ogImg ? [ogImg] : []), ...danuriMatches, ...danawaMatches])
    ).slice(0, 16);

    const specs = [];
    const seenLabels = new Set();
    for (const m of html.matchAll(/<th[^>]*>([\s\S]*?)<\/th>\s*<td[^>]*>([\s\S]*?)<\/td>/gi)) {
      const label = stripTags(m[1]);
      const value = stripTags(m[2]).replace(/\s*\(제조사 웹사이트 바로가기\)\s*/g, "").trim();
      if (!label || !value) continue;
      if (label.length > 35 || value.length > 160) continue;
      if (seenLabels.has(label)) continue;
      seenLabels.add(label);
      specs.push({ label, value });
      if (specs.length >= 20) break;
    }

    const candidate = { pcode, name, thumbnails, specs };
    if (!best) best = candidate;
    if (name.toLowerCase().replace(/\s+/g, "").includes(normalizedModel)) {
      best = candidate;
      break;
    }
  }

  if (!best) {
    throw new Error(`"${model}" 상세 정보를 불러오지 못했습니다.`);
  }

  return {
    model,
    name: best.name,
    summary: buildProductSummary(best.name, best.specs),
    thumbnails: best.thumbnails,
    selectedThumbnail: best.thumbnails[0] || "",
    specs: best.specs,
    sourceUrl: `https://prod.danawa.com/info/?pcode=${best.pcode}`,
  };
}

async function parseLgeProductHtml(html, productUrl, fallbackModel = "") {
  const ogTitle = html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i)?.[1] || "";
  const titleParts = decodeHtmlEntities(ogTitle)
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);
  const cleanName = titleParts[0] || fallbackModel;
  const detectedModel = titleParts[1] || productUrl.split("/").filter(Boolean).pop()?.toUpperCase() || fallbackModel;

  const ogImg = html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i)?.[1] || "";
  const galleryCandidates = Array.from(
    new Set(
      Array.from(
        html.matchAll(/https?:\/\/www\.lge\.co\.kr\/kr\/images\/[^"'\s<>)]*gallery[^"'\s<>)]+\.(?:jpg|jpeg|png|webp)/gi)
      ).map((m) => m[0])
    )
  );

  const headers = {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Accept-Language": "ko-KR,ko;q=0.9,en;q=0.8",
  };

  const firstGallery = ogImg.includes("/gallery/") ? ogImg : galleryCandidates[0] || "";
  let thumbnails = [];
  if (firstGallery) {
    const m = firstGallery.match(/^(.*\/gallery\/[a-zA-Z_-]+?)0?\d+(\.[a-z]+)$/i);
    if (m) {
      const prefix = m[1];
      const ext = m[2];
      const probed = await Promise.all(
        [1, 2, 3, 4, 5, 6, 7, 8].map(async (i) => {
          const u = `${prefix}${String(i).padStart(2, "0")}${ext}`;
          try {
            const r = await fetch(u, { method: "HEAD", headers });
            return r.ok ? u : null;
          } catch {
            return null;
          }
        })
      );
      thumbnails = probed.filter(Boolean);
    }
  }
  if (!thumbnails.length) {
    thumbnails = Array.from(new Set([...(ogImg ? [ogImg] : []), ...galleryCandidates])).slice(0, 16);
  }

  const specs = [];
  const seenLabels = new Set();
  for (const m of html.matchAll(/<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/gi)) {
    const label = stripTags(m[1]);
    const value = stripTags(m[2]);
    if (!label || !value) continue;
    if (label.length > 28 || value.length > 100) continue;
    if (seenLabels.has(label)) continue;
    seenLabels.add(label);
    specs.push({ label, value });
    if (specs.length >= 24) break;
  }

  return {
    model: detectedModel,
    name: cleanName,
    summary: buildProductSummary(cleanName, specs),
    thumbnails,
    selectedThumbnail: thumbnails[0] || "",
    specs,
    sourceUrl: productUrl,
  };
}

async function lookupFromDirectUrl(targetUrl) {
  let parsed;
  try {
    parsed = new URL(targetUrl);
  } catch {
    throw new Error("올바른 URL 형식이 아닙니다. (예: https://...)");
  }
  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("http 또는 https URL만 지원합니다.");
  }

  const headers = {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "ko-KR,ko;q=0.9,en;q=0.8",
  };

  const res = await fetch(parsed.toString(), { headers });
  if (!res.ok) {
    throw new Error(`URL을 불러오지 못했습니다. (HTTP ${res.status})`);
  }
  const html = await res.text();
  const finalUrl = res.url || parsed.toString();

  if (parsed.hostname.includes("lge.co.kr")) {
    return await parseLgeProductHtml(html, finalUrl);
  }

  const ogTitle = html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i)?.[1];
  const titleTag = html.match(/<title>([^<]+)<\/title>/i)?.[1];
  const h1Tag = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1];
  const name = decodeHtmlEntities(ogTitle || stripTags(h1Tag || "") || titleTag || parsed.hostname).trim();

  const ogImg = html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i)?.[1];
  const twImg = html.match(/<meta\s+name="twitter:image"\s+content="([^"]+)"/i)?.[1];
  const imgCandidates = [];
  for (const raw of [ogImg, twImg]) {
    if (raw) {
      try { imgCandidates.push(new URL(raw, finalUrl).toString()); } catch {}
    }
  }
  for (const m of html.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)) {
    const src = m[1];
    if (!src || src.startsWith("data:") || /\.svg(\?|$)/i.test(src) || /logo|icon|sprite|blank/i.test(src)) continue;
    try {
      const abs = new URL(src, finalUrl).toString();
      imgCandidates.push(abs);
    } catch {}
    if (imgCandidates.length >= 24) break;
  }
  const thumbnails = Array.from(new Set(imgCandidates)).slice(0, 16);

  const specs = [];
  const seenLabels = new Set();
  for (const pattern of [
    /<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/gi,
    /<th[^>]*>([\s\S]*?)<\/th>\s*<td[^>]*>([\s\S]*?)<\/td>/gi,
  ]) {
    for (const m of html.matchAll(pattern)) {
      const label = stripTags(m[1]);
      const value = stripTags(m[2]);
      if (!label || !value) continue;
      if (label.length > 35 || value.length > 150) continue;
      if (seenLabels.has(label)) continue;
      seenLabels.add(label);
      specs.push({ label, value });
      if (specs.length >= 20) break;
    }
    if (specs.length >= 20) break;
  }

  const modelGuess = parsed.pathname.split("/").filter(Boolean).pop()?.toUpperCase() || "";
  return {
    model: modelGuess,
    name,
    summary: buildProductSummary(name, specs),
    thumbnails,
    selectedThumbnail: thumbnails[0] || "",
    specs,
    sourceUrl: finalUrl,
  };
}

export async function lookupProductByModelName(rawModel, source = "lge") {
  const input = String(rawModel || "").trim();
  if (!input) {
    throw new Error("제품 모델명 또는 URL을 입력해 주세요.");
  }

  if (/^https?:\/\//i.test(input)) {
    return await lookupFromDirectUrl(input);
  }

  if (source === "lge") {
    const lgeResult = await lookupFromLge(input);
    if (lgeResult) return lgeResult;
  }

  return await lookupFromWeb(input);
}

export default async function handler(req, res) {
  try {
    const url = new URL(req.url, "http://localhost");
    const model = url.searchParams.get("model") || "";
    const source = url.searchParams.get("source") || "lge";
    const data = await lookupProductByModelName(model, source);
    res.status(200).json(data);
  } catch (err) {
    res.status(400).json({ error: err.message || "제품 조회에 실패했습니다." });
  }
}
