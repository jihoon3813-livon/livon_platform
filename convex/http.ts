import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";

const http = httpRouter();

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function extractClientIp(request: Request, fallbackIp?: string): string {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  const cfIp = request.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return (fallbackIp || "127.0.0.1").trim();
}

http.route({
  path: "/api/track",
  method: "OPTIONS",
  handler: httpAction(async () => {
    return new Response(null, {
      status: 204,
      headers: corsHeaders,
    });
  }),
});

http.route({
  path: "/api/track",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    try {
      const body = await request.json().catch(() => ({}));
      const ip = extractClientIp(request, body.clientIp);
      const userAgent =
        body.userAgent || request.headers.get("user-agent") || "";

      const res = await ctx.runMutation(internal.admin.recordVisitInternal, {
        sessionId: String(body.sessionId || "anon-session"),
        visitorId: String(body.visitorId || "anon-visitor"),
        ip,
        path: String(body.path || "/"),
        landingSlug: body.landingSlug ? String(body.landingSlug) : "main",
        referrer: body.referrer ? String(body.referrer) : "",
        utmSource: body.utmSource ? String(body.utmSource) : undefined,
        utmMedium: body.utmMedium ? String(body.utmMedium) : undefined,
        utmCampaign: body.utmCampaign ? String(body.utmCampaign) : undefined,
        utmTerm: body.utmTerm ? String(body.utmTerm) : undefined,
        utmContent: body.utmContent ? String(body.utmContent) : undefined,
        userAgent,
        screenSize: body.screenSize ? String(body.screenSize) : undefined,
        language: body.language ? String(body.language) : undefined,
      });

      return new Response(JSON.stringify({ ok: true, ...res }), {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      });
    } catch (err: any) {
      return new Response(
        JSON.stringify({ ok: false, error: err?.message || "track error" }),
        {
          status: 400,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }
  }),
});

export default http;
