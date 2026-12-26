// Generate search metadata in Vercel's static output. Run locally in a disposable
// checkout with "node build-search.mjs". Requires Node 18+, no network or packages.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const dist = 'hoon/reborncare-official-antigravity/dist';
const origin = 'https://www.livon.care';
const home = origin + '/';
const read = file => readFileSync(join(dist, file), 'utf8');
const write = (file, content) => writeFileSync(join(dist, file), content);
const publicPages = [
  {
    path: '/', file: 'index.html', label: '리본케어',
    title: '리본케어 LivOn Care | 병원·자택 간병, AI홈케어와 멤버십',
    description: '병원이나 집에서 필요한 간병을 상담하고, 부모님 댁의 생활 알림을 받는 AI홈케어와 가족을 위한 멤버십을 살펴보세요. 리본케어 공식 홈페이지에서 서비스별 신청 방법을 안내합니다.'
  },
  {
    path: '/care', file: 'membership.html', label: '병원·자택 간병 상담',
    title: '병원·자택 간병인 신청과 비용 상담 | 리본케어',
    description: '병원이나 집에서 간병인이 필요하신가요? 지역과 희망 시작일을 남기면 담당자가 돌봄 상황을 확인하고 비용과 배정 가능 여부를 안내합니다. 온라인 신청은 24시간 가능합니다.'
  },
  {
    path: '/smartcare', file: 'smartcare.html', label: '리본 AI홈케어',
    title: '리본 AI홈케어 | 부모님 댁 생활 알림과 보호자 앱',
    description: '부모님 댁의 움직임과 출입을 보호자 앱에서 확인하는 리본케어의 AI홈케어 서비스입니다. 생활 알림을 체험하고 공간별 돌봄 기기와 설치 방법을 살펴보세요.'
  },
  {
    path: '/smartcare60', file: 'smartcare60/index.html', label: '리본 안심케어 60',
    title: '리본 안심케어 60 | 부모님 AI홈케어와 간병플러스6',
    description: '리본케어의 60개월 상품으로 부모님 댁 돌봄 장비와 간병플러스6, 선택형 헬스케어 제품을 함께 준비하세요. 기기 구성과 약정 만기 후 이용 방법을 확인할 수 있습니다.'
  },
  {
    path: '/care-plus', file: 'membership-careplus.html', label: '케어PLUS 멤버십',
    title: '케어PLUS 3·6·9 | 리본케어 간병인 지원 멤버십',
    description: '건강관리 서비스와 간병인 지원을 함께 이용하는 제휴 회원용 멤버십입니다. LITE·SPECIAL·PREMIUM의 간병 지원 일수와 이용 대상, 신청 조건을 비교하세요.'
  },
  {
    path: '/lifecare', file: 'membership-lifecare.html', label: '라이프케어 멤버십',
    title: '라이프케어 멤버십 | 간병·병원 동행·가사 지원 | 리본케어',
    description: '병원에 함께 갈 사람이 필요하거나 집에서 돌봄이 필요할 때 이용할 수 있는 리본케어 멤버십입니다. 간병, 병원 동행, 가사 지원 등 서비스별 이용 기준과 상품 구성을 비교하세요.'
  },
  {
    path: '/hyodo', file: 'hyodo/index.html', label: '효도한팩',
    title: '효도한팩 | 부모님 하루 영양팩과 간병플러스3 | 필그램 × 리본케어',
    description: '부모님을 위한 하루 한 팩 영양제와 리본케어 간병플러스3를 함께 살펴보세요. 필그램에서 건강검진 결과 또는 관심사에 따라 영양팩을 고르는 방법과 간병 이용 조건을 안내합니다.'
  },
  {
    path: '/care-152/', file: 'care-152/index.html', label: '전국 병원 간병비 정찰제',
    title: '전국 병원 간병비 정찰제 하루 152,000원 | 리본케어',
    description: '전국 병원 어디서나 하루 152,000원 간병비 정찰제(정상가 169,000원·17,000원 할인, 한시 특가). 간병인 식대·교통비 추가 없이 AI 간병일지까지 포함되며, 예상 간병비를 바로 계산할 수 있습니다.'
  }
];

const verification = {
  'google-site-verification': 'e7LOkxqELUCfQPlPPXVzD5yXpPwfrxi2JAkVv1tA0Zs',
  'naver-site-verification': '674251d88d1d997ccd0c04a74138979f3076278f'
};
const brand = { '@id': home + '#organization' };
const site = { '@id': home + '#website' };
function graph(page, url) {
  const org = { ...brand, '@type': 'Organization', name: '리본케어', alternateName: 'LivOn Care', url: home };
  const website = { ...site, '@type': 'WebSite', name: org.name, alternateName: org.alternateName, url: home, publisher: brand, inLanguage: 'ko-KR' };
  const web = { '@type': 'WebPage', '@id': url + '#page', url, name: page.title, description: page.description, inLanguage: 'ko-KR', isPartOf: site, publisher: brand };
  const nodes = [org, website, web];
  if (url === home) {
    org.legalName = '주식회사 리본케어';
    org.telephone = '1600-7835';
    org.logo = 'https://res.cloudinary.com/lyjyvy54/image/upload/v1792052606/LivOn_1_rptk5n.png';
    web.hasPart = publicPages.slice(1).map(p => ({ '@id': origin + p.path + '#page', name: p.label, url: origin + p.path }));
  } else {
    web.mainEntity = { '@type': 'Service', '@id': url + '#service', name: page.label, url, provider: brand, description: page.description };
    web.breadcrumb = { '@id': url + '#breadcrumb' };
    nodes.push({ ...web.breadcrumb, '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: '리본케어', item: home },
      { '@type': 'ListItem', position: 2, name: page.label, item: url }
    ] });
  }
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replaceAll('<', '\\u003c');
}
const escape = s => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
function metadata(page, head) {
  const { title, description } = page;
  const url = origin + page.path;
  const image = head.match(/<meta property="og:image" content="([^"]+)"/i)?.[1];
  const values = {
    description, robots: 'index,follow,max-image-preview:large',
    'og:type': 'website', 'og:site_name': '리본케어 LivOn Care', 'og:locale': 'ko_KR',
    'og:url': url, 'og:title': title, 'og:description': description,
    'twitter:card': 'summary_large_image', 'twitter:title': title, 'twitter:description': description,
    ...(url === home ? verification : {})
  };
  if (image) values['og:image'] = values['twitter:image'] = new URL(image.replaceAll('&amp;', '&'), home).href;
  const tags = ['<title>' + escape(title) + '</title>', '<link rel="canonical" href="' + url + '">'];
  // Serve the care landing's mark from the advertised domain at a stable, square URL.
  if (['/', '/care', '/care-152/'].includes(page.path)) {
    head = head.replace(/<link\b[^>]*\brel="(?:shortcut )?icon"[^>]*>/gi, '');
    tags.push('<link rel="icon" type="image/svg+xml" sizes="192x192" href="' + home + 'favicon.svg">');
  }
  for (const [key, value] of Object.entries(values)) {
    const attr = key.startsWith('og:') ? 'property' : 'name';
    tags.push('<meta ' + attr + '="' + key + '" content="' + escape(value) + '">');
  }
  tags.push('<script id="livon-structured" type="application/ld+json">' + graph(page, url) + '</script>');
  // Replace owned tags only, preserving the original styles, preload links and scripts.
  const clean = head.replace(/<script id="livon-structured"[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<link\b[^>]*\brel=["']canonical["'][^>]*>/gi, '')
    .replace(/<meta\b[^>]*>/gi, tag => Object.hasOwn(values, tag.match(/\b(?:property|name)=["']([^"']+)["']/i)?.[1]) ? '' : tag);
  assert.equal((clean.match(/<title>/gi) || []).length, 1, page.file);
  return clean.replace(/<title>[\s\S]*?<\/title>/i, () => tags.join('')).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
}
function prepare(page) {
  const url = origin + page.path;
  let html = read(page.file).replace(/<head>[\s\S]*?<\/head>/i, head => metadata(page, head));
  if (page.path === '/') {
    if (!html.includes('<h1')) html = html.replace(/<main\b[^>]*>/, '$&<h1 style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap">리본케어 간병·AI홈케어·멤버십 안내</h1>');
    const links = publicPages.slice(1).map(p => '<a href="' + p.path + '">' + p.label + '</a>').join('\n        ');
    html = html.replace(/<a href="\/care">리본케어<\/a>\s*<a href="\/smartcare">리본 AI홈케어<\/a>\s*<a href="\/care-plus">리본케어 멤버십<\/a>/, links);
    for (const p of publicPages.slice(1)) assert(html.includes('href="' + p.path + '"'), p.path);
  }
  if (page.path === '/care') {
    const faq = '<details><summary>병원과 집에서 모두 간병을 신청할 수 있나요?<span>+</span></summary><p>병원 간병과 자택 간병 모두 상담할 수 있습니다. 희망 지역과 시작일을 알려주시면 담당자가 필요한 도움과 일정을 확인한 뒤 비용과 배정 가능 여부를 안내합니다.</p></details>' +
      '<details><summary>밤이나 주말에 신청하면 바로 배정되나요?<span>+</span></summary><p>온라인 간병 신청은 24시간 가능합니다. 신청 후 담당자가 일정과 지역을 확인하므로 접수만으로 배정이 확정되지는 않습니다.</p></details>';
    // The CMS replaces the first .faq-list after load. Keep the service
    // questions in a sibling within the same responsive grid column.
    if (!html.includes('밤이나 주말에 신청하면')) {
      html = html.replace(/(<div class="faq-list">[\s\S]*?<\/div>)(\s*<\/section>)/,
        (_, managed, end) => '<div>' + managed + '<div class="faq-list" style="border-top:0" id="care-questions">' + faq + '</div></div>' + end);
    }
  }
  if (page.path === '/care-plus') {
    // React createRoot replaces this readable initial content on first render.
    html = html.replace('<div id="root"></div>', '<div id="root"><main style="max-width:42rem;margin:4rem auto;padding:1.5rem;line-height:1.8"><h1>리본케어 케어PLUS 멤버십</h1><p>' + page.description + '</p><h2>세 가지 멤버십은 어떻게 다른가요?</h2><p>건강관리 3종은 공통이며 간병인 지원은 LITE 최장 3일, SPECIAL 최장 6일, PREMIUM 최장 9일입니다. 가입 시 지정한 대상자가 서비스 제공 기간 중 총 1회 이용할 수 있습니다.</p><p>일반 간병이 필요하신가요? <a href="/care">병원·자택 간병 상담 안내</a></p></main></div>');
  }
  if (page.path === '/smartcare') {
    // Do not feature matching guarantees or insurer claims in Google snippets.
    html = html.replace('<section class="caregiver-match chapter"', '<section data-nosnippet class="caregiver-match chapter"')
      .replace('<strong>간병 매칭<br>24시간 이내 보장</strong>', '<strong><span data-nosnippet>간병 매칭<br>24시간 이내 보장</span></strong>');
  }
  assert.equal((html.match(/rel="canonical"/g) || []).length, 1, page.path);
  assert(html.includes('rel="canonical" href="' + url + '"'), page.path);
  assert(!/<meta[^>]+noindex/i.test(html), page.file);
  assert(html.includes('<h1'), page.file);
  return [page.file, html];
}
const outputs = publicPages.map(prepare);
assert.equal(new Set(publicPages.map(p => p.path)).size, publicPages.length);
for (const file of ['partner.html', 'admin.html']) assert(/<meta[^>]+noindex/i.test(read(file)), file);
// Longest-match crawlers and older first-match parsers must agree.
const robots = read('robots.txt').replace('Allow: /\nDisallow: /admin\nDisallow: /partner', 'Disallow: /admin\nDisallow: /partner\nAllow: /');
for (const line of ['Disallow: /admin', 'Disallow: /partner', 'Sitemap: ' + home + 'sitemap.xml']) assert(robots.includes(line));
const sitemap = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...publicPages.map(p => '  <url><loc>' + origin + p.path + '</loc></url>'), '</urlset>', ''].join('\n');
for (const [file, html] of outputs) write(file, html);
const careIcon = read('care-152/assets/heart.svg').replace('<svg ', '<svg width="192" height="192" ');
write('favicon.svg', careIcon);
write('sitemap.xml', sitemap);
write('robots.txt', robots);
// The existing wildcard permits Googlebot, Yeti, OAI-SearchBot and Bingbot.
// Preserve the same exclusions across agents, without changing model training preferences.
console.log('LivOn: prepared ' + outputs.length + ' public URLs.');
