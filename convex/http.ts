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
        adCode: body.adCode ? String(body.adCode) : undefined,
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

http.route({
  path: "/api/internal/care-callback",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const jsonResp = (status: number, body: Record<string, unknown>) =>
      new Response(JSON.stringify(body), {
        status,
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        },
      });

    const expectedToken = process.env.LIVON_LEAD_TOKEN?.trim();
    if (!expectedToken) {
      return jsonResp(503, { error: "not_configured" });
    }
    const authHeader = request.headers.get("authorization") || "";
    if (authHeader !== `Bearer ${expectedToken}`) {
      return jsonResp(401, { error: "unauthorized" });
    }

    let body: any;
    try {
      body = await request.json();
    } catch {
      return jsonResp(400, { error: "invalid_json" });
    }

    const idemKey = (request.headers.get("idempotency-key") || "").trim();
    const externalId = String(body?.externalId || "").trim();
    const uuidRe = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
    if (!uuidRe.test(externalId) || (idemKey && idemKey !== externalId)) {
      return jsonResp(422, { error: "invalid_external_id" });
    }
    if (body?.category !== "care_callback") {
      return jsonResp(422, { error: "invalid_category" });
    }
    if (!["web_chat", "instagram_landing"].includes(body?.channel)) {
      return jsonResp(422, { error: "invalid_channel" });
    }
    if (!["direct", "weekend_feed", "weekend_story", "diary_feed", "diary_story"].includes(body?.creative)) {
      return jsonResp(422, { error: "invalid_creative" });
    }
    if (!["any", "am", "pm"].includes(body?.preferredWindow)) {
      return jsonResp(422, { error: "invalid_window" });
    }
    if (
      body?.consent?.accepted !== true ||
      body?.consent?.purpose !== "care_callback" ||
      body?.consent?.version !== "callback-v1.0"
    ) {
      return jsonResp(422, { error: "invalid_consent" });
    }

    const result = await ctx.runMutation(internal.submissions.upsertCareCallback, {
      externalId,
      channel: body.channel,
      creative: body.creative,
      phone: String(body.phone || ""),
      preferredWindow: body.preferredWindow,
      consentVersion: String(body.consent.version),
      consentAcceptedAt: String(body.consent.acceptedAt || new Date().toISOString()),
    });

    if (result.status === "invalid") {
      return jsonResp(422, { error: result.reason });
    }
    if (result.status === "conflict") {
      return jsonResp(409, { error: "idempotency_conflict", externalId });
    }
    return jsonResp(result.status === "created" ? 201 : 200, {
      status: result.status,
      externalId: result.externalId,
      receiptId: result.receiptId,
    });
  }),
});

export default http;
