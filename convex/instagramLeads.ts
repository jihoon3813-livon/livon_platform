import { v } from "convex/values";
import { internalAction, internalMutation, internalQuery } from "./_generated/server";
import { internal } from "./_generated/api";

// No public function, form payload, or client-side token. Only this dedicated
// instant form is read. No patient notes, ad IDs or pixels are involved.
type Field = { name?: string; values?: unknown[] };
type Lead = { id?: string; created_time?: string; field_data?: Field[] };
const env = (key: string) => process.env[key]?.trim() ?? "";
const acceptId = (s: unknown): s is string => typeof s === "string" && /^\d{6,32}$/.test(s);
const enabled = () => env("LIVON_IG_ENABLED") === "1";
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
  args: { key:v.string(), name:v.string(), phone:v.string(), createdAt:v.number() },
  handler: async (ctx, a) => {
    // The indexed read, insert, receipt and scheduled SMS commit atomically.
    // Keep the receipt even if staff subsequently delete the consultation.
    if (!enabled() || !/^[a-f0-9]{64}$/.test(a.key)) throw new Error("Invalid intake configuration");
    const old = await ctx.db.query("igLeadSync").withIndex("by_key", q => q.eq("key",a.key)).unique();
    if (old) return "duplicate";
    const valid = phone(a.phone);
    if (!valid) {
      await ctx.db.insert("igLeadSync",{key:a.key,sms:"invalid_phone",updated:Date.now()});
      return "invalid_phone";
    }
    const requestCode = "IG-" + a.key.slice(0,18).toUpperCase();
    const careId = await ctx.db.insert("careRequests",{
      name:a.name, phone:valid, region:"상담 시 확인", preferredStartDate:"상담 시 확인",
      status:"pending", requestCode, createdAt:a.createdAt,
      message:"인스타그램 전화 상담 신청", landingSlug:"care",
      landingName:"리본케어 인스타그램 간병 상담", channel:"instagram",
      utmSource:"instagram", utmMedium:"paid_social", utmCampaign:"care_instant_form"
    });
    const id = await ctx.db.insert("igLeadSync",{
      key:a.key,careId,sms:"queued",updated:Date.now()
    });
    await ctx.scheduler.runAfter(0,internal.instagramLeads.notify,{id});
    return "registered";
  },
});

function smsConfig() {
  const to = phone(env("LIVON_SMS_TO"));
  const from = digits(env("LIVON_SMS_FROM"));
  const apiKey = env("LIVON_SOLAPI_KEY");
  const secret = env("LIVON_SOLAPI_SECRET");
  if (env("LIVON_SMS_PROVIDER") !== "solapi" || !to || !/^\d{8,11}$/.test(from) || !apiKey || !secret)
    throw new Error("SMS configuration missing");
  return {to,from,apiKey,secret};
}

export const claim = internalMutation({
  args:{ id:v.id("igLeadSync") },
  handler:async(ctx,{id})=>{
    const row = await ctx.db.get(id);
    if (!row || row.sms!=="queued" || !row.careId) return false;
    if (!enabled() || !(await ctx.db.get(row.careId))) {
      await ctx.db.patch(id,{sms:"skipped",updated:Date.now()});
      return false;
    }
    await ctx.db.patch(id,{sms:"sending",updated:Date.now()});
    return true;
  },
});

export const finish = internalMutation({
  args:{id:v.id("igLeadSync"), result:v.union(v.literal("accepted"),v.literal("rejected"),v.literal("check"))},
  handler: async(ctx,{id,result})=>{
    if ((await ctx.db.get(id))?.sms==="sending") await ctx.db.patch(id,{sms:result,updated:Date.now()});
  }
});

async function smsRequest() {
  const {to,from,apiKey,secret}=smsConfig();
  const date=new Date().toISOString(),salt=crypto.randomUUID().replaceAll("-","");
  const key=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const signature=hex(await crypto.subtle.sign("HMAC",key,enc.encode(date+salt)));
  const auth="HMAC-SHA256 apiKey="+apiKey+", date="+date+", salt="+salt+", signature="+signature;
  const text="[리본케어] 인스타 간병 상담 1건 접수. 관리자에서 확인하세요.";
  const resp=await fetch("https://api.solapi.com/messages/v4/send-many/detail",{
    method:"POST",redirect:"error",headers:{Authorization:auth,"Content-Type":"application/json"},
    body:JSON.stringify({messages:[{type:"SMS",from,to,text}]})
  });
  if (!resp.ok) return resp.status>=500 ? "check" : "rejected";
  const data=await resp.json();
  if (data?.failedMessageList?.length) return "rejected";
  return data?.groupInfo?.groupId || data?.groupId ? "accepted" : "check";
}

export const notify = internalAction({
  args:{id:v.id("igLeadSync")},
  handler: async(ctx,{id}):Promise<void>=>{
    if (!await ctx.runMutation(internal.instagramLeads.claim,{id})) return;
    // Never resend on an ambiguous delivery result, including a network timeout.
    let result:"accepted"|"check"|"rejected"="check";
    try { result=await smsRequest(); } catch { result="check"; }
    await ctx.runMutation(internal.instagramLeads.finish,{id,result});
    if(result!=="accepted") throw new Error("SMS not confirmed. Review igLeadSync before retrying.");
  }
});

export const sync = internalAction({
  args:{},
  handler:async(ctx):Promise<void>=>{
    if (!enabled()) return;
    const form=env("LIVON_IG_FORM_ID"),version=env("LIVON_GRAPH_VERSION");
    const token=env("LIVON_META_LEADS_TOKEN"), start=Date.parse(env("LIVON_IG_ACTIVE_FROM"));
    const now=Date.now();
    if (!acceptId(form)||!/^v\d{2}\.0$/.test(version)||!token||!Number.isFinite(start)||start<=0)
      throw new Error("Lead integration configuration missing");
    if (start>now) return;
    const prev:number=await ctx.runQuery(internal.instagramLeads.watermark,{form});
    const since=Math.max(start,prev-24*3600*1000);
    let after="",invalid=0;
    for(let page=0;page<50;page++){
      const url=new URL("https://graph.facebook.com/"+version+"/"+form+"/leads");
      url.searchParams.set("fields","id,created_time,field_data");
      url.searchParams.set("limit","100");
      url.searchParams.set("filtering",JSON.stringify([{field:"time_created",operator:"GREATER_THAN",value:Math.floor(since/1000)-1}]));
      if (after) url.searchParams.set("after",after);
      const response=await fetch(url.toString(),{redirect:"error",headers:{Authorization:"Bearer "+token}});
      if (!response.ok) throw new Error("Meta leads HTTP "+response.status);
      const body=await response.json();
      if (!Array.isArray(body?.data)) throw new Error("Meta leads response unavailable");
      for(const lead of body.data as Lead[]){
        const createdAt=Date.parse(lead.created_time || "");
        if (!acceptId(lead.id)||!Number.isFinite(createdAt)||!Array.isArray(lead.field_data))
          throw new Error("Incomplete Meta lead data");
        if (createdAt<since || createdAt>now) continue;
        const key=hex(await crypto.subtle.digest("SHA-256",enc.encode(form+"/"+lead.id)));
        const mapped=mapLead(lead);
        const result=await ctx.runMutation(internal.instagramLeads.ingest,{...mapped,createdAt,key});
        if (result==="invalid_phone") invalid++;
      }
      if (!body.paging?.next) {
        await ctx.runMutation(internal.instagramLeads.advance,{form,until:now});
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
    smsConfig();
    const form=env("LIVON_IG_FORM_ID"),version=env("LIVON_GRAPH_VERSION"),token=env("LIVON_META_LEADS_TOKEN");
    if (!acceptId(form)||!/^v\d{2}\.0$/.test(version)||!token) return false;
    const res=await fetch("https://graph.facebook.com/"+version+"/"+form+"/leads?fields=id&limit=1",{
      redirect:"error",headers:{Authorization:"Bearer "+token}
    });
    return res.ok && Array.isArray((await res.json())?.data);
  }
});
