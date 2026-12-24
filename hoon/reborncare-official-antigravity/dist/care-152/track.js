/* Privacy-safe page-view attribution for /care-152/.
   Never sends chat messages, phone numbers, names, or unapproved query params. */
(() => {
  try {
    const siteUrl = (window.LIVON_CONVEX_SITE_URL || '').replace(/\/+$/, '');
    const params = new URLSearchParams(window.location.search);

    const getId = (storage, key, prefix) => {
      try {
        let v = storage.getItem(key);
        if (!v) {
          v = `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
          storage.setItem(key, v);
        }
        return v;
      } catch {
        return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
      }
    };

    let savedMeta = {};
    try {
      savedMeta = JSON.parse(sessionStorage.getItem('livon_utm_meta') || '{}') || {};
    } catch {
      savedMeta = {};
    }

    const ch = (params.get('ch') || savedMeta.adCode || '').trim().toLowerCase().replace(/[^a-z0-9-_]/g, '').slice(0, 32);
    const utmSource = (params.get('utm_source') || savedMeta.utmSource || '').trim().slice(0, 40);
    const utmMedium = (params.get('utm_medium') || savedMeta.utmMedium || '').trim().slice(0, 40);
    const utmCampaign = (params.get('utm_campaign') || savedMeta.utmCampaign || '').trim().slice(0, 60);
    const utmContent = (params.get('utm_content') || savedMeta.utmContent || '').trim().slice(0, 40);

    let extRef = '';
    if (document.referrer) {
      try {
        const refUrl = new URL(document.referrer);
        if (refUrl.hostname !== window.location.hostname) {
          extRef = refUrl.origin;
        }
      } catch {}
    }
    const referrer = extRef || savedMeta.referrer || '';

    const sessionId = getId(sessionStorage, 'livon_sid', 's');
    const visitorId = getId(localStorage, 'livon_vid', 'v');

    try {
      sessionStorage.setItem('livon_utm_meta', JSON.stringify({
        referrer,
        utmSource,
        utmMedium,
        utmCampaign,
        utmContent,
        adCode: ch,
      }));
    } catch {}

    window.LIVON_CARE152_TRACK = {
      landingSlug: 'care-152',
      sessionId,
      visitorId,
      referrer,
      utmSource,
      utmMedium,
      utmCampaign,
      utmContent,
      adCode: ch,
    };

    if (!siteUrl || params.get('preview') === '1') return;

    const safeQs = new URLSearchParams();
    if (ch) safeQs.set('ch', ch);
    if (utmSource) safeQs.set('utm_source', utmSource);
    if (utmMedium) safeQs.set('utm_medium', utmMedium);
    if (utmCampaign) safeQs.set('utm_campaign', utmCampaign);
    if (utmContent) safeQs.set('utm_content', utmContent);
    const safePath = '/care-152/' + (safeQs.toString() ? '?' + safeQs.toString() : '');

    fetch(siteUrl + '/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId,
        visitorId,
        landingSlug: 'care-152',
        path: safePath,
        referrer,
        utmSource: utmSource || undefined,
        utmMedium: utmMedium || undefined,
        utmCampaign: utmCampaign || undefined,
        utmContent: utmContent || undefined,
        adCode: ch || undefined,
        userAgent: navigator.userAgent || '',
        screenSize: `${window.screen?.width || 0}x${window.screen?.height || 0}`,
        language: navigator.language || '',
      }),
    }).catch(() => {});
  } catch {}
})();
