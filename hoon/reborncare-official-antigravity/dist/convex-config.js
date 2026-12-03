(() => {
  const DEV_CONVEX_URL = "https://prestigious-lemming-247.ap-southeast-2.convex.cloud";
  const PROD_CONVEX_URL = "https://doting-peccary-751.ap-southeast-2.convex.cloud";

  const host = (window.location && window.location.hostname) || "";
  const isLocalHost =
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host === "[::1]";

  // Strictly isolate dev and prod deployments — never sync or cross-fallback
  const convexUrl = isLocalHost ? DEV_CONVEX_URL : PROD_CONVEX_URL;
  window.LIVON_CONVEX_ENV = isLocalHost ? "development" : "production";
  window.LIVON_CONVEX_URL = convexUrl;
  window.LIVON_CONVEX_SITE_URL = convexUrl.replace(".convex.cloud", ".convex.site");
})();
