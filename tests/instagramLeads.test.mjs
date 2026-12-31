// Node 24. Fake Graph, transactional primitives and contacts only.
import {readFile} from "node:fs/promises";
import {stripTypeScriptTypes} from "node:module";
import {test} from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
const source=await readFile(new URL("../convex/instagramLeads.ts",import.meta.url),"utf8");
const code=stripTypeScriptTypes(source.replace(/^import .*;$/gm,"").replace(/^export const /gm,"const "));
function fixture() {
  const env={LIVON_IG_ENABLED:"1",LIVON_IG_FORM_ID:"1111111111",LIVON_META_LEADS_TOKEN:"test-access",LIVON_IG_ACTIVE_FROM:new Date(Date.now()-3600000).toISOString()};
  const db={careRequests:[],igLeadSync:[]},gets=[];
  let pages=[];
  const mockFetch=async (url,o)=>{
    assert.ok(url.startsWith("https://graph.facebook.com/v27.0/1111111111/leads?"));
    assert.ok(!url.includes(env.LIVON_META_LEADS_TOKEN));
    assert.equal(o.headers.Authorization,"Bearer test-access");assert.equal(o.redirect,"error");
    gets.push(url);
    const page=pages.shift()??{data:[]};
    return {ok:!page.httpError,status:page.httpError,json:async()=>page};
  };
  const reg=x=>x.handler, internal={instagramLeads:new Proxy({},{get:(_,k)=>k})};
  const fn=Function("v","internal","process","crypto","fetch","internalAction","internalMutation","internalQuery",code+"\nreturn {ingest,advance,watermark,sync,preflight};")(
    new Proxy({},{get:()=>()=>null}),internal,{env},webcrypto,mockFetch,reg,reg,reg);
  let seq=0;
  const ctx={db:{
    query:t=>({withIndex:(_,build)=>({unique:async()=>db[t].find(r=>r.key===build({eq:(_,k)=>k}))??null})}),
    insert:async (t,d)=>{const id=String(++seq);db[t].push({...d,_id:id});return id},
    patch:async(id,d)=>Object.assign(Object.values(db).flat().find(r=>r._id===id),d)
  },runMutation:async(k,a)=>fn[k](ctx,a),runQuery:async(k,a)=>fn[k](ctx,a)};
  const lead={form_id:env.LIVON_IG_FORM_ID,id:"12345678",created_time:new Date(Date.now()-4000).toISOString(),field_data:[
    {name:"full_name",values:["Example Person"]},{name:"phone_number",values:["+82 10-1111-0000"]},
    {name:"sensitive_note",values:["must-never-copy"]}],custom_disclaimer_responses:[{is_checked:"1"}]};
  return {env,db,gets,lead,preflight:async(...data)=>{pages=[{data}];return fn.preflight(ctx,{})},
    sync:async(...p)=>{pages=p;await fn.sync(ctx,{})}};
}
test("off switch, missing access and invalid config make no requests",async()=>{
 const f=fixture();f.env.LIVON_IG_ENABLED="0";await f.sync();f.env.LIVON_IG_ENABLED="1";
 delete f.env.LIVON_META_LEADS_TOKEN;await assert.rejects(f.sync());assert.equal(f.gets.length,0);
});
test("preflight does not fetch names or write records",async()=>{
 const f=fixture();assert.equal(await f.preflight(),true);assert.ok(!f.gets[0].includes("field_data"));
 assert.equal(await f.preflight({...f.lead,custom_disclaimer_responses:[]}),false);
 assert.equal(f.db.careRequests.length+f.db.igLeadSync.length,0);
});
test("register once with admin source, submission timestamp, no patient details",async()=>{
 const f=fixture(),page={data:[f.lead,f.lead]};await f.sync(page);await f.sync(page);
 assert.equal(f.db.careRequests.length,1);const r=f.db.careRequests[0];
 assert.equal(r.name,"Example Person");assert.equal(r.phone,"01011110000");assert.equal(r.status,"pending");
 assert.equal(r.channelSource,"instagram_instant_form");assert.equal(r.requestType,"care_callback");
 assert.equal(r.consentAcceptedAt,f.lead.created_time);assert.equal(r.statusHistory[0].status,"pending");
 assert.ok(!JSON.stringify(f.db).includes("must-never-copy"));assert.ok(!JSON.stringify(f.db.igLeadSync).includes(r.phone));
 f.db.careRequests.length=0;await f.sync(page);assert.equal(f.db.careRequests.length,0);
});
test("missing or refused consent and extra checkboxes require review, then permit correction",async()=>{
 for (const flags of [undefined,[],[{is_checked:""}],[{is_checked:false}],[{is_checked:"1"},{is_checked:"0"}]]){
   const f=fixture();await assert.rejects(f.sync({data:[{...f.lead,custom_disclaimer_responses:flags}]}),/consent/);
   assert.equal(f.db.igLeadSync[0].state,"needs_consent_review");assert.equal(f.db.careRequests.length,0);
   assert.ok(!JSON.stringify(f.db).includes("Example Person"));await f.sync({data:[f.lead]});assert.equal(f.db.careRequests.length,1);
 }
});
test("reject a different form without advancing cursor",async()=>{
 const f=fixture();await assert.rejects(f.sync({data:[{...f.lead,form_id:"9999999999"}]}));assert.equal(f.db.igLeadSync.length,0);
});
test("unsafe name cannot render markup",async()=>{
 const f=fixture();f.lead.field_data[0].values=["<b>unsafe</b>"];await f.sync({data:[f.lead]});
 assert.equal(f.db.careRequests[0].name,"성함 미확인");
});
test("invalid phone flagged without storing raw contact",async()=>{
 const f=fixture();f.lead.field_data[1].values=["000"];await assert.rejects(f.sync({data:[f.lead]}),/invalid phone/);
 assert.equal(f.db.igLeadSync[0].state,"invalid_phone");assert.equal(f.db.careRequests.length,0);
});
test("do not request external page URLs, import only within allowed interval",async()=>{
 const f=fixture();await f.sync({data:[{...f.lead,created_time:"2024-01-01T00:00:00Z"}],paging:{next:"https://example.invalid",cursors:{after:"NEXT"}}},{data:[{...f.lead,id:"22222222"}]});
 assert.equal(f.gets.length,2);assert.ok(f.gets[1].includes("after=NEXT"));assert.equal(f.db.careRequests.length,1);
});
test("auth errors and incomplete responses do not advance the checkpoint",async()=>{
 const f=fixture();for(const p of [{httpError:403},{error:{}},{data:[f.lead],paging:{next:"bad"}}])await assert.rejects(f.sync(p));
 assert.equal(f.db.igLeadSync.filter(r=>r.syncedTo).length,0);
});
test("no notifications or public client functions",()=>{
 assert.doesNotMatch(source,/solapi|sms|runAfter|discord|console\.|^export const \w+ = (action|mutation|query)\(/im);
});
