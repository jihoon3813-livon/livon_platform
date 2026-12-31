import { v } from "convex/values";
import { internalAction, internalMutation, internalQuery } from "./_generated/server";
import { internal } from "./_generated/api";

// No public function, form payload, or client-side token. Only this dedicated
// instant form is read. No patient notes, ad IDs or pixels are stored.
type Field = { name?: string; values?: unknown[] };
type Lead = {
  form_id?: string; custom_disclaimer_responses?: { is_checked?: string | number | boolean }[];
  id?: string; created_time?: string; field_data?: Field[] };
const env = (key: string) => process.env[key]?.trim() ?? "";
const acceptId = (s: unknown): s is string => typeof s === "string" && /^\d{6,32}$/.test(s);
const enabled = () => env("LIVON_IG_ENABLED") === "1";
const apiVersion = () => env("LIVON_GRAPH_VERSION") || "v27.0";
// This form has a single mandatory consent checkbox. Never infer agreement
// from a name or phone number. Unknown responses require manual review.
function hasConsent(lead: Lead) {
  const responses = lead.custom_disclaimer_responses;
  if (!Array.isArray(responses) || responses.length !== 1) return false;
  const flag = responses[0]?.is_checked;
  return flag === "1" || flag === true || flag === 1 || flag === "true";
}
const hex = (b: ArrayBuffer) =>
  Array.from(new Uint8Array(b), v => v.toString(16).padStart(2,"0")).join("");
const enc = new TextEncoder();

function digits(value: string) {
  return value.replace(/[^0-9]/g, "");
}
function phone(value: string) {
  if (!/^[+()0-9 .-]+$/.test(value)) return "";
  const raw = digits(value).replace(/^(?:0082|82)0?1/,"01");
  return /^01(?:0\d{8}|[16789]\d{7,8})$/.test(raw) ? raw : "";
}
function mapLead(lead: Lead) {
  const field = (key: string) => {
    const raw = lead.field_data?.find(f => f.name === key)?.values?.[0];
    return typeof raw === "string" ? raw.trim() : "";
  };
  const name = field("full_name") || [field("last_name"),field("first_name")].filter(Boolean).join(" ");
  const clean = name.normalize("NFC").replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/gu,"").trim();
  return {
    name: /^[\p{L}\p{M}][\p{L}\p{M} .’'-]{0,59}$/u.test(clean) ? clean : "성함 미확인",
    phone: phone(field("phone_number")),
  };
}

export const watermark = internalQuery({
  args: { form: v.string() },
  handler: async (ctx, {form}) => {
    const row = await ctx.db.query("igLeadSync").withIndex("by_key", q => q.eq("key",form)).unique();
    return row?.syncedTo ?? 0;
  },
});

export const advance = internalMutation({
  args: { form: v.string(), until: v.number() },
  handler: async (ctx, {form,until}) => {
    const row = await ctx.db.query("igLeadSync").withIndex("by_key", q => q.eq("key",form)).unique();
    if (!row) await ctx.db.insert("igLeadSync",{key:form,syncedTo:until});
    else if ((row.syncedTo ?? 0)<until) await ctx.db.patch(row._id,{syncedTo:until});
  },
});

export const ingest = internalMutation({
  args: { key:v.string(), name:v.string(), phone:v.string(), createdAt:v.number(), consent:v.boolean(), form:v.string() },
  handler: async (ctx, a) => {
    // Receipt and consultation commit together. No outbound notifications.
    // Keep the receipt even if staff subsequently delete the consultation.
    if (!enabled() || !acceptId(a.form) || a.form !== env("LIVON_IG_FORM_ID") || !/^[a-f0-9]{64}$/.test(a.key)) throw new Error("Invalid intake configuration");
    const old = await ctx.db.query("igLeadSync").withIndex("by_key", q => q.eq("key",a.key)).unique();
    if (old && old.state !== "needs_consent_review" && old.state !== "invalid_phone") return "duplicate";
    const review = async (state:"invalid_phone"|"needs_consent_review") => {
      if (!old) await ctx.db.insert("igLeadSync",{key:a.key,state,updated:Date.now()});
      else if (old.state !== state) await ctx.db.patch(old._id,{state,updated:Date.now()});
      return state;
    };
    if (!a.consent) return review("needs_consent_review");
    const valid = phone(a.phone);
    if (!valid) return review("invalid_phone");
    const requestCode = "IG-" + a.key.slice(0,18).toUpperCase();
    const careId = await ctx.db.insert("careRequests",{
      name:a.name, phone:valid, region:"상담 시 확인", preferredStartDate:"시간 지정 없음",
      requestType:"care_callback", preferredWindow:"any", externalId:requestCode,
      channelSource:"instagram_instant_form", creative:"hospital_home",
      productName:"리본케어 간병 전화 상담", adChannel:"인스타그램 리드폼",
      adCampaign:"간병 전화상담 v2", priority:"normal", updatedAt:Date.now(),
      consentVersion:"instagram-form-v2/" + a.form, consentAcceptedAt:new Date(a.createdAt).toISOString(),
      statusHistory:[{status:"pending",note:"인스타그램 리드폼 접수",changedBy:"시스템",changedAt:Date.now()}],
      status:"pending", requestCode, createdAt:a.createdAt,
      message:"인스타그램 전화 상담 신청", landingSlug:"care",
      landingName:"리본케어 인스타그램 간병 상담", channel:"instagram",
      utmSource:"instagram", utmMedium:"paid_social", utmCampaign:"care_instant_form"
    });
    const fields = {key:a.key,careId,state:"registered" as const,updated:Date.now()};
    if (old) await ctx.db.patch(old._id,fields);
    else await ctx.db.insert("igLeadSync",fields);
    return "registered";
  },
});

export const sync = internalAction({
  args:{},
  handler:async(ctx):Promise<void>=>{
    if (!enabled()) return;
    const form=env("LIVON_IG_FORM_ID"),version=apiVersion();
    const token=env("LIVON_META_LEADS_TOKEN"), start=Date.parse(env("LIVON_IG_ACTIVE_FROM") || "2026-12-31T15:25:00+09:00");
    const now=Date.now();
    if (!acceptId(form)||!/^v\d{2}\.0$/.test(version)||!token||!Number.isFinite(start)||start<=0)
      throw new Error("Lead integration configuration missing");
    if (start>now) return;
    const prev:number=await ctx.runQuery(internal.instagramLeads.watermark,{form});
    const since=Math.max(start,prev-24*3600*1000);
    let after="",invalid=0,review=0;
    for(let page=0;page<50;page++){
      const url=new URL("https://graph.facebook.com/"+version+"/"+form+"/leads");
      url.searchParams.set("fields","id,form_id,created_time,field_data,custom_disclaimer_responses");
      url.searchParams.set("limit","100");
      url.searchParams.set("filtering",JSON.stringify([{field:"time_created",operator:"GREATER_THAN",value:Math.floor(since/1000)-1}]));
      if (after) url.searchParams.set("after",after);
      const response=await fetch(url.toString(),{redirect:"error",headers:{Authorization:"Bearer "+token}});
      if (!response.ok) throw new Error("Meta leads HTTP "+response.status);
      const body=await response.json();
      if (!Array.isArray(body?.data)) throw new Error("Meta leads response unavailable");
      for(const lead of body.data as Lead[]){
        const createdAt=Date.parse(lead.created_time || "");
        if (lead.form_id !== form || !acceptId(lead.id)||!Number.isFinite(createdAt)||!Array.isArray(lead.field_data))
          throw new Error("Incomplete Meta lead data");
        if (createdAt<since || createdAt>now) continue;
        const key=hex(await crypto.subtle.digest("SHA-256",enc.encode(form+"/"+lead.id)));
        const consent=hasConsent(lead);
        const mapped=consent?mapLead(lead):{name:"",phone:""};
        const result=await ctx.runMutation(internal.instagramLeads.ingest,{...mapped,createdAt,key,consent,form});
        if (result==="needs_consent_review") review++;
        if (result==="invalid_phone") invalid++;
      }
      if (!body.paging?.next) {
        await ctx.runMutation(internal.instagramLeads.advance,{form,until:now});
        if(review) throw new Error("Check consent responses in the Meta form");
        if(invalid) throw new Error("Check invalid phone entries in the Meta form");
        return;
      }
      const next=body.paging?.cursors?.after;
      if(typeof next!=="string" || !next || next===after) throw new Error("Meta cursor unavailable");
      after=next;
    }
    throw new Error("Lead import page limit reached");
  },
});

// Read-only preflight: no records are written, no text message is sent.
export const preflight = internalAction({
  args:{},
  handler:async():Promise<boolean>=>{
    const form=env("LIVON_IG_FORM_ID"),version=apiVersion(),token=env("LIVON_META_LEADS_TOKEN");
    if (!acceptId(form)||!/^v\d{2}\.0$/.test(version)||!token) return false;
    const res=await fetch("https://graph.facebook.com/"+version+"/"+form+"/leads?fields=id,form_id,custom_disclaimer_responses&limit=1",{
      redirect:"error",headers:{Authorization:"Bearer "+token}
    });
    if (!res.ok) return false;
    const data = (await res.json())?.data;
    return Array.isArray(data) && data.every((lead: Lead) => lead.form_id === form && hasConsent(lead));
  }
});
