// Node 24. Never reads deployment settings. All I/O below uses local fakes.
import {readFile} from "node:fs/promises";
import {stripTypeScriptTypes} from "node:module";
import {test} from "node:test";
import assert from "node:assert/strict";
import {webcrypto as crypto} from "node:crypto";
const source=await readFile(new URL("../convex/instagramLeads.ts",import.meta.url),"utf8");
const code=stripTypeScriptTypes(source.replace(/^import .*;$/gm,"").replace(/^export const /gm,"const "));
function fixture() {
 const env={LIVON_IG_ENABLED:"1",LIVON_IG_FORM_ID:"1111111111",LIVON_GRAPH_VERSION:"v22.0",LIVON_META_LEADS_TOKEN:"dummy",LIVON_IG_ACTIVE_FROM:new Date(Date.now()-3600000).toISOString(),LIVON_SMS_PROVIDER:"solapi",LIVON_SMS_TO:"01000000000",LIVON_SMS_FROM:"0200000000",LIVON_SOLAPI_KEY:"testkey",LIVON_SOLAPI_SECRET:"test-only"};
 const db={careRequests:[],igLeadSync:[]},queue=[],messages=[],gets=[];
 let pages=[],response="accepted";
 const mockFetch=async (url,o)=>{
   if(url.startsWith("https://graph.facebook.com/")){
     gets.push(url);assert.equal(o.headers.Authorization,"Bearer dummy");
     return {ok:true,json:async()=>pages.shift()??{data:[]}};
   }
   assert.equal(url,"https://api.solapi.com/messages/v4/send-many/detail");
   assert.match(o.headers.Authorization,/^HMAC-SHA256 /);
   messages.push(JSON.parse(o.body).messages[0]);
   if(response==="unknown")throw new Error("timeout");
   return {ok:true,json:async()=>response==="accepted"?{groupInfo:{groupId:"fake"}}:{failedMessageList:[{}]}};
 };
 const intr={instagramLeads:new Proxy({},{get:(_,k)=>k})},reg=x=>x.handler;
 const functions=Function("v","internal","process","crypto","fetch","internalAction","internalMutation","internalQuery",code+"\nreturn {ingest,notify,claim,finish,advance,watermark,sync,preflight,mapLead};")(
   new Proxy({},{get:()=>()=>null}),intr,{env},crypto,mockFetch,reg,reg,reg);
 let seq=0;
 const ctx={db:{
   query:t=>({withIndex:(_,build)=>({unique:async()=>db[t].find(r=>r.key===build({eq:(_,k)=>k}))??null})}),
   get:async id=>Object.values(db).flat().find(r=>r._id===id),
   insert:async (t,d)=>{const id=String(++seq);db[t].push({...d,_id:id});return id},
   patch:async(id,d)=>Object.assign(await ctx.db.get(id),d)
 },scheduler:{runAfter:async(ms,f,a)=>queue.push([f,a])},
 runMutation:async(k,a)=>functions[k](ctx,a),runQuery:async(k,a)=>functions[k](ctx,a)};
 const lead={id:"11111111",created_time:new Date(Date.now()-4000).toISOString(),field_data:[
 {name:"full_name",values:["Example Person"]},{name:"phone_number",values:["+82 10-1111-0000"]},
 {name:"sensitive_note",values:["must-never-copy"]}]};
 return {env,ctx,db,functions,queue,messages,gets,lead,
 sync:async(...p)=>{pages=p;await functions.sync(ctx,{})},notify:async(i=0)=>functions.notify(ctx,queue[i][1]),
 respond:x=>{response=x}};
}
test("disabled / missing consented provider means no remote access",async()=>{
 const f=fixture();f.env.LIVON_IG_ENABLED="0";await f.sync();assert.equal(f.gets.length,0);
 f.env.LIVON_IG_ENABLED="1";delete f.env.LIVON_SMS_PROVIDER;await assert.rejects(f.functions.preflight());
 assert.equal(f.messages.length,0);
});
test("preflight reads only one ID without messaging or creating a consultation",async()=>{
 const f=fixture();assert.equal(await f.functions.preflight(),true);assert.match(f.gets[0],/fields=id&limit=1/);
 assert.equal(f.messages.length+f.db.careRequests.length,0);
});
test("repeat lead, duplicate job and a later deleted consultation cannot send twice",async()=>{
 const f=fixture(), page={data:[f.lead,f.lead]};await f.sync(page);await f.sync(page);
 assert.equal(f.db.careRequests.length,1);const r=f.db.careRequests[0];
 assert.equal(r.name,"Example Person");assert.equal(r.phone,"01011110000");assert.equal(r.status,"pending");
 assert.equal(r.channel,"instagram");assert.equal(f.queue.length,1);
 await f.notify();await f.notify();assert.equal(f.messages.length,1);
 assert.equal(f.db.igLeadSync[0].sms,"accepted");assert.ok(!JSON.stringify(f.messages).includes(r.phone));
 assert.ok(!f.messages[0].text.includes(r.name));assert.ok(!JSON.stringify(f.db).includes("must-never-copy"));
 f.db.careRequests.length=0;await f.sync(page);assert.equal(f.db.careRequests.length,0);
});
test("valid number with missing or unsafe name stays available to staff",async()=>{
 const f=fixture();f.lead.field_data[0].values=["<b>unsafe</b>"];await f.sync({data:[f.lead]});
 assert.equal(f.db.careRequests[0].name,"성함 미확인");
});
test("invalid phone excluded and marked without storing the raw contact",async()=>{
 const f=fixture();f.lead.field_data[1].values=["000"];await assert.rejects(f.sync({data:[f.lead]}),/invalid phone/);
 assert.equal(f.db.igLeadSync[0].sms,"invalid_phone");assert.equal(f.db.careRequests.length+f.queue.length,0);
});
test("only configured form, safe pagination and no contacts predating activation",async()=>{
 const f=fixture();await f.sync({data:[{...f.lead,created_time:"2024-01-01T00:00:00Z"}],paging:{next:"https://example.invalid",cursors:{after:"NEXT"}}},{data:[{...f.lead,id:"22222222"}]});
 assert.equal(f.gets.length,2);assert.match(f.gets[1],/^https:\/\/graph.facebook.com\/v22.0\/1111111111\/leads\?/);
 assert.ok(f.gets[1].includes("after=NEXT"));assert.ok(!f.gets[1].includes("dummy"));assert.equal(f.db.careRequests.length,1);
});
test("deleted before scheduled job or disabled configuration skips notification",async()=>{
 for(const variant of ["deleted","disabled"]){
   const f=fixture();await f.sync({data:[f.lead]});if(variant==="deleted")f.db.careRequests.length=0;else f.env.LIVON_IG_ENABLED="0";
   await f.notify();assert.equal(f.messages.length,0);assert.equal(f.db.igLeadSync[0].sms,"skipped");
 }
});
test("provider refusal or timeout is marked for review with no automatic replay",async()=>{
 for (const state of ["rejected","unknown"]) {
   const f=fixture();await f.sync({data:[f.lead]});f.respond(state);await assert.rejects(f.notify());await f.notify();
   assert.equal(f.messages.length,1);assert.equal(f.db.careRequests.length,1);
   assert.equal(f.db.igLeadSync[0].sms,state==="unknown"?"check":"rejected");
 }
});
test("incomplete Meta response does not advance the sync watermark",async()=>{
 const f=fixture();await assert.rejects(f.sync({error:{}}));assert.equal(f.db.igLeadSync.length,0);
});
