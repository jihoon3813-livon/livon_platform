// Independent of OpenAI. Never proxy unfiltered client data or provider messages.
const leadBuckets=new Map();
const leadTTL=60000, leadPolicy='callback-v1.0',leadPreview='01000000000';
const leadJson=(status,data)=>Response.json(data,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}});
function leadLimit(id){
 const now=Date.now();
 if(leadBuckets.size>=2500){
   for(const [k,b] of leadBuckets)if(b.until<=now)leadBuckets.delete(k);
   if(leadBuckets.size>=2500&&!leadBuckets.has(id))return true;
 }
 if(!leadBuckets.has(id)||leadBuckets.get(id).until<=now)leadBuckets.set(id,{count:0,until:now+leadTTL});
 return ++leadBuckets.get(id).count>6;
}
function leadMode(env){
 if(env.LIVON_LEAD_MODE!=='live')return 'preview';
 try{
   const u=new URL(env.LIVON_LEAD_URL);
   if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||u.pathname==='/'||u.pathname==='/api/consultations'||!/^([a-z0-9-]+\.)*livon\.care$/i.test(u.hostname)||!env.LIVON_LEAD_TOKEN?.trim()||env.LIVON_LEAD_POLICY!==leadPolicy)return 'unavailable';
   return 'live';
 }catch{return 'unavailable'}
}
function validLead(b){
 if(!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).some(k=>!['requestId','phone','window','consent','policy','creative','mode'].includes(k)))return false;
 return typeof b.phone==='string'&&/^010\d{8}$/.test(b.phone)&&b.consent===true&&b.policy===leadPolicy&&
 ['any','am','pm'].includes(b.window)&&typeof b.requestId==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(b.requestId)&&
 ['direct','weekend_feed','weekend_story','diary_feed','diary_story'].includes(b.creative);
}
export async function handleLead(req,env={},transport=fetch,client='anonymous'){
 const mode=leadMode(env);
 if(req.method==='GET')return leadJson(200,{mode,policy:leadPolicy});
 const error=(code,reason)=>leadJson(code,{error:reason});
 if(req.method!=='POST')return error(405,'method');
 if(!req.headers.get('origin')||req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('sec-fetch-site')==='cross-site')return error(403,'origin');
 if(mode==='unavailable')return error(503,'config');
 if(!/^application\/json(\s*;|$)/i.test(req.headers.get('content-type')||''))return error(415,'content_type');
 if(Number(req.headers.get('content-length'))>1600)return error(413,'size');
 if(leadLimit(client))return error(429,'limit');
 let b;
 try{
   const reader=req.body.getReader(),decoder=new TextDecoder();
   let n=0,s='';
   while(true){const {done,value}=await reader.read();if(done)break;
     n+=value.length;if(n>1600){await reader.cancel();return error(413,'size')}
     s+=decoder.decode(value,{stream:true});
   }
   b=JSON.parse(s+decoder.decode());
 }catch{return error(400,'json')}
 if(!validLead(b)||b.mode!==mode)return error(422,'validation');
 if(mode==='preview'){
    if(b.phone!==leadPreview)return error(422,'test_only');
    return leadJson(200,{status:'preview',test:true});
 }
 if(/^0100/.test(b.phone))return error(422,'invalid_phone');
 const source=b.creative==='direct'?'web_chat':'instagram_landing';
 const body={externalId:b.requestId,category:'care_callback',channel:source,creative:b.creative,phone:b.phone,
   preferredWindow:b.window,consent:{purpose:'care_callback',version:leadPolicy,accepted:true,acceptedAt:new Date().toISOString()}};
 try{
   const res=await transport(env.LIVON_LEAD_URL,{method:'POST',redirect:'error',signal:AbortSignal.timeout(8500),
     headers:{'Authorization':'Bearer '+env.LIVON_LEAD_TOKEN,'Content-Type':'application/json','Idempotency-Key':b.requestId},
     body:JSON.stringify(body)});
   if(![200,201].includes(res.status))return error(502,'unverified');
   const saved=await res.json();
   if(!['created','duplicate'].includes(saved.status)||saved.externalId!==b.requestId||typeof saved.receiptId!=='string'||!/^[a-z0-9_-]{6,96}$/i.test(saved.receiptId)||saved.receiptId.includes(b.phone))return error(502,'unverified');
   return leadJson(200,{status:'received',receiptId:saved.receiptId});
 }catch{return error(502,'unverified')}
}
