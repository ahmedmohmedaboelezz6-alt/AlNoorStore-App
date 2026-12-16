const JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
const HMAC_FIELDS = ["amount_cents","created_at","currency","error_occured","has_parent_transaction","id","integration_id","is_3d_secure","is_auth","is_capture","is_refunded","is_standalone_payment","is_voided","order.id","owner","pending","source_data.pan","source_data.sub_type","source_data.type","success"];
// المضيف الموثّق حاليًا لصفحة الدفع. تغييره إعداد لا كود: PAYMOB_CHECKOUT_URL في wrangler.toml
// أو كمتغير في لوحة Cloudflare. المضيف القديم متاح عبر PAYMOB_CHECKOUT_URL_LEGACY.
const DEFAULT_CHECKOUT_URL = "https://eg.checkout.paymob.com/";
const LEGACY_CHECKOUT_URL = "https://accept.paymob.com/unifiedcheckout/";
const MAX_CAS_ATTEMPTS = 3;

function allowedOrigin(request, env) {
  const origin = request.headers.get("origin") || "";
  const allowed = String(env.ALLOWED_ORIGINS || "https://ahmedmohmedaboelezz6-alt.github.io").split(",").map(s=>s.trim()).filter(Boolean);
  return allowed.includes(origin) ? origin : "";
}
function corsHeaders(request, env) {
  const origin = allowedOrigin(request, env);
  return origin ? { "access-control-allow-origin": origin, "access-control-allow-methods": "GET,POST,OPTIONS", "access-control-allow-headers": "content-type", "vary": "Origin" } : {};
}
function json(request, env, status, body) {
  return new Response(JSON.stringify(body), { status, headers: { ...JSON_HEADERS, ...corsHeaders(request, env) } });
}
function cleanText(v, max=120) { return String(v ?? "").replace(/[\u0000-\u001f\u007f]/g," ").trim().slice(0,max); }
function validOrderId(v) { return /^[A-Za-z0-9_-]{6,80}$/.test(String(v||"")); }
function moneyToCents(v) { const n=Number(v); return Number.isFinite(n)&&n>0&&n<=1000000 ? Math.round(n*100) : 0; }
function firestoreValue(v) {
  if (!v || typeof v!=="object") return undefined;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("booleanValue" in v) return !!v.booleanValue;
  if ("timestampValue" in v) return v.timestampValue;
  if ("nullValue" in v) return null;
  if ("mapValue" in v) return Object.fromEntries(Object.entries(v.mapValue.fields||{}).map(([k,x])=>[k,firestoreValue(x)]));
  if ("arrayValue" in v) return (v.arrayValue.values||[]).map(firestoreValue);
  return undefined;
}
function toFirestoreValue(v) {
  if (v===null) return {nullValue:null};
  if (typeof v==="boolean") return {booleanValue:v};
  if (typeof v==="number") return Number.isInteger(v)?{integerValue:String(v)}:{doubleValue:v};
  return {stringValue:String(v)};
}
// وسائل الدفع المفعّلة: البطاقة أولًا ثم المحفظة. كل وسيلة لها Integration ID خاص بها.
// القائمة الفارغة تعني أن الدفع الإلكتروني غير مُهيّأ بعد.
function integrationIds(env) {
  const ids = [];
  for (const raw of [env.PAYMOB_CARD_INTEGRATION_ID, env.PAYMOB_WALLET_INTEGRATION_ID]) {
    const n = Number(String(raw ?? "").trim());
    if (Number.isInteger(n) && n > 0 && !ids.includes(n)) ids.push(n);
  }
  return ids;
}
function methodForIntegration(env, id) {
  const n = Number(id);
  if (Number.isInteger(n) && n === Number(String(env.PAYMOB_CARD_INTEGRATION_ID ?? "").trim()) && n > 0) return "card";
  if (Number.isInteger(n) && n === Number(String(env.PAYMOB_WALLET_INTEGRATION_ID ?? "").trim()) && n > 0) return "wallet";
  return "";
}
function checkoutUrls(env) {
  const primary = String(env.PAYMOB_CHECKOUT_URL || "").trim() || DEFAULT_CHECKOUT_URL;
  const legacy = String(env.PAYMOB_CHECKOUT_URL_LEGACY || "").trim();
  return { primary, legacy };
}
async function readPublicOrderStatus(env, orderId, fetchImpl=fetch) {
  const project=cleanText(env.FIREBASE_PROJECT_ID||"al-amair",80), apiKey=String(env.FIREBASE_API_KEY||"");
  if(!project||!apiKey) throw new Error("FIRESTORE_NOT_CONFIGURED");
  const url=`https://firestore.googleapis.com/v1/projects/${encodeURIComponent(project)}/databases/(default)/documents/orderStatus/${encodeURIComponent(orderId)}?key=${encodeURIComponent(apiKey)}`;
  const res=await fetchImpl(url,{headers:{accept:"application/json"}});
  if(res.status===404) return null;
  if(!res.ok) throw new Error("FIRESTORE_READ_FAILED");
  const doc=await res.json();
  return Object.fromEntries(Object.entries(doc.fields||{}).map(([k,v])=>[k,firestoreValue(v)]));
}
function base64Url(bytes) {
  let binary=""; const arr=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
  for(const b of arr) binary+=String.fromCharCode(b);
  return btoa(binary).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}
function pemToArrayBuffer(pem) {
  const b64=String(pem).replace(/-----BEGIN PRIVATE KEY-----/,"").replace(/-----END PRIVATE KEY-----/,"").replace(/\s/g,"");
  const binary=atob(b64), bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++) bytes[i]=binary.charCodeAt(i);
  return bytes.buffer;
}
async function firebaseAccessToken(env, fetchImpl=fetch) {
  let account;
  try { account=JSON.parse(String(env.FIREBASE_SERVICE_ACCOUNT_JSON||"")); } catch { throw new Error("FIREBASE_SERVICE_ACCOUNT_INVALID"); }
  if(!account.client_email||!account.private_key) throw new Error("FIREBASE_SERVICE_ACCOUNT_INVALID");
  const now=Math.floor(Date.now()/1000);
  const header=base64Url(new TextEncoder().encode(JSON.stringify({alg:"RS256",typ:"JWT"})));
  const claim=base64Url(new TextEncoder().encode(JSON.stringify({iss:account.client_email,sub:account.client_email,aud:"https://oauth2.googleapis.com/token",scope:"https://www.googleapis.com/auth/datastore",iat:now,exp:now+3600})));
  const unsigned=`${header}.${claim}`;
  const key=await crypto.subtle.importKey("pkcs8",pemToArrayBuffer(account.private_key),{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["sign"]);
  const signature=await crypto.subtle.sign("RSASSA-PKCS1-v1_5",key,new TextEncoder().encode(unsigned));
  const assertion=`${unsigned}.${base64Url(signature)}`;
  const res=await fetchImpl("https://oauth2.googleapis.com/token",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion})});
  if(!res.ok) throw new Error("FIREBASE_AUTH_FAILED");
  const data=await res.json();
  if(!data.access_token) throw new Error("FIREBASE_AUTH_FAILED");
  return data.access_token;
}
function firestoreBase(env) {
  const project=cleanText(env.FIREBASE_PROJECT_ID||"al-amair",80);
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(project)}/databases/(default)/documents`;
}
async function firestoreRequest(env, path, options={}, fetchImpl=fetch) {
  const token=await firebaseAccessToken(env,fetchImpl);
  return fetchImpl(`${firestoreBase(env)}/${path}`,{...options,headers:{authorization:`Bearer ${token}`,"content-type":"application/json",...(options.headers||{})}});
}
async function getFirestoreDoc(env,path,fetchImpl=fetch){
  const res=await firestoreRequest(env,path,{method:"GET"},fetchImpl);
  if(res.status===404)return null;
  if(!res.ok)throw new Error("FIRESTORE_READ_FAILED");
  const doc=await res.json();
  return {name:doc.name,updateTime:doc.updateTime,data:Object.fromEntries(Object.entries(doc.fields||{}).map(([k,v])=>[k,firestoreValue(v)]))};
}
async function patchFirestoreDoc(env,path,fields,fetchImpl=fetch){
  const mask=Object.keys(fields).map(k=>`updateMask.fieldPaths=${encodeURIComponent(k)}`).join("&");
  const body={fields:Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,toFirestoreValue(v)]))};
  const res=await firestoreRequest(env,`${path}?${mask}`,{method:"PATCH",body:JSON.stringify(body)},fetchImpl);
  if(!res.ok)throw new Error("FIRESTORE_WRITE_FAILED");
  return res.json();
}
// كتابة ذرية: تحديث المستندين في commit واحد، مع شرط updateTime لكل مستند.
// لو حد كتب على أي مستند بين القراءة والكتابة، الـcommit كله يفشل بدل ما يكتب فوق تغيير أحدث.
async function commitWithPreconditions(env, writes, fetchImpl=fetch) {
  const res = await firestoreRequest(env, ":commit", { method: "POST", body: JSON.stringify({ writes }) }, fetchImpl);
  if (res.ok) return { ok: true };
  const detail = await res.text().catch(() => "");
  // تعارض إصدار فقط هو القابل لإعادة المحاولة. أي 400 آخر خطأ في الطلب نفسه ويجب ألا يُخفى كتعارض.
  if (res.status === 409 || /FAILED_PRECONDITION|ABORTED/i.test(detail)) return { ok: false, retryable: true };
  throw new Error("FIRESTORE_COMMIT_FAILED");
}
function writeFor(doc, fields) {
  return {
    update: { name: doc.name, fields: Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, toFirestoreValue(v)])) },
    updateMask: { fieldPaths: Object.keys(fields) },
    currentDocument: { updateTime: doc.updateTime }
  };
}
// المسار الوحيد لتغيير حالة الدفع، يستخدمه webhook والتسوية معًا.
// state: {txId, paymentStatus, method, confirmedBy, expectedCents}
async function applyPaymentState(env, orderId, state, fetchImpl=fetch){
  const { txId, paymentStatus, method, confirmedBy="paymob_webhook", expectedCents } = state;
  for(let attempt=0;attempt<MAX_CAS_ATTEMPTS;attempt++){
    let order,status;
    try{
      [order,status]=await Promise.all([getFirestoreDoc(env,`orders/${encodeURIComponent(orderId)}`,fetchImpl),getFirestoreDoc(env,`orderStatus/${encodeURIComponent(orderId)}`,fetchImpl)]);
    }catch{return {ok:false,status:502,error:"firestore_unavailable"};}
    if(!order||!status)return {ok:false,status:404,error:"order_not_found"};
    if(expectedCents!==undefined){
      const orderCents=moneyToCents(order.data.total);
      if(!orderCents||Number(expectedCents)!==orderCents||moneyToCents(status.data.total)!==orderCents)return {ok:false,status:422,error:"amount_mismatch"};
    }
    if(String(order.data.paymentTransactionId||"")===txId&&["paid","failed"].includes(String(order.data.paymentStatus||"")))
      return {ok:true,duplicate:true,paymentStatus:order.data.paymentStatus,attempts:attempt+1};
    const now=new Date().toISOString();
    const orderFields={paymentStatus,paymentProvider:"paymob",paymentMethod:`paymob_${method}`,paymentTransactionId:txId,paymentUpdatedAt:now};
    if(paymentStatus==="paid"){orderFields.paymentConfirmedAt=now;orderFields.paymentConfirmedBy=confirmedBy;}
    const statusFields={paymentStatus,paymentProvider:"paymob",paymentTransactionId:txId,paymentUpdatedAt:now,updatedAt:now};
    let result;
    try{
      result=await commitWithPreconditions(env,[writeFor(order,orderFields),writeFor(status,statusFields)],fetchImpl);
    }catch{return {ok:false,status:502,error:"firestore_update_failed"};}
    if(result.ok)return {ok:true,duplicate:false,paymentStatus,attempts:attempt+1};
    if(!result.retryable)return {ok:false,status:502,error:"firestore_update_failed"};
    // أحد المستندين اتغيّر بين القراءة والكتابة: نعيد القراءة ونقرر من جديد.
  }
  return {ok:false,status:502,error:"concurrent_update"};
}
async function createPayment(request, env, fetchImpl=fetch) {
  if(!allowedOrigin(request,env)) return json(request,env,403,{ok:false,error:"origin_not_allowed"});
  let body; try{body=await request.json();}catch{return json(request,env,400,{ok:false,error:"invalid_json"});}
  const orderId=cleanText(body.orderId,80);
  if(!validOrderId(orderId)) return json(request,env,400,{ok:false,error:"invalid_order"});
  const methods=integrationIds(env);
  const required=["PAYMOB_SECRET_KEY","PAYMOB_PUBLIC_KEY","FIREBASE_API_KEY"];
  if(required.some(k=>!String(env[k]||"").trim())||methods.length===0) return json(request,env,503,{ok:false,error:"payment_not_configured"});
  let status;
  try{status=await readPublicOrderStatus(env,orderId,fetchImpl);}catch{return json(request,env,502,{ok:false,error:"order_lookup_failed"});}
  if(!status) return json(request,env,404,{ok:false,error:"order_not_found"});
  const amountCents=moneyToCents(status.total);
  const clientCents=moneyToCents(body.amount);
  if(!amountCents||clientCents!==amountCents) return json(request,env,409,{ok:false,error:"amount_mismatch"});
  if(String(status.paymentStatus||"")==="paid") return json(request,env,409,{ok:false,error:"already_paid"});
  const workerOrigin=new URL(request.url).origin;
  const storeUrl=String(env.STORE_URL||"https://ahmedmohmedaboelezz6-alt.github.io/AlNoorStore-App/").replace(/\/?$/,"/");
  const name=cleanText(body.customerName||"عميل متجر النور",80), parts=name.split(/\s+/);
  const payload={
    amount:amountCents,currency:"EGP",payment_methods:methods,
    items:[{name:`طلب متجر النور ${orderId}`,amount:amountCents,description:"Al Noor Store",quantity:1}],
    billing_data:{first_name:parts[0]||"عميل",last_name:parts.slice(1).join(" ")||"متجر النور",phone_number:cleanText(body.customerPhone,20),email:cleanText(body.customerEmail||"customer@alnoorstore.local",100),apartment:"NA",floor:"NA",street:"NA",building:"NA",shipping_method:"NA",postal_code:"NA",city:"El-Mahalla",country:"EGY",state:"Gharbia"},
    customer:{first_name:parts[0]||"عميل",last_name:parts.slice(1).join(" ")||"متجر النور",email:cleanText(body.customerEmail||"customer@alnoorstore.local",100)},
    extras:{orderId,store:"alnoor"},special_reference:orderId,
    notification_url:`${workerOrigin}/webhooks/paymob`,
    redirection_url:`${storeUrl}?noor_payment=return&orderId=${encodeURIComponent(orderId)}`
  };
  const res=await fetchImpl("https://accept.paymob.com/v1/intention/",{method:"POST",headers:{authorization:`Token ${env.PAYMOB_SECRET_KEY}`,"content-type":"application/json"},body:JSON.stringify(payload)});
  const data=await res.json().catch(()=>({}));
  if(!res.ok||!data.client_secret) return json(request,env,502,{ok:false,error:"paymob_create_failed"});
  // نحفظ رقم طلب Paymob على الطلب ليكون التسوية قادرة على سؤاله لاحقًا.
  // فشل الحفظ لا يمنع الدفع: الـwebhook يظل المصدر الأساسي.
  if(data.intention_order_id){
    try{ await patchFirestoreDoc(env,`orders/${encodeURIComponent(orderId)}`,{paymobOrderId:String(data.intention_order_id),paymentProvider:"paymob"},fetchImpl); }catch{}
  }
  const { primary, legacy } = checkoutUrls(env);
  const redirectUrl=`${primary}?publicKey=${encodeURIComponent(env.PAYMOB_PUBLIC_KEY)}&clientSecret=${encodeURIComponent(data.client_secret)}`;
  const response={ok:true,orderId,amountCents,redirectUrl,intentionId:data.id||null,paymobOrderId:data.intention_order_id||null};
  // المضيف القديم يظل متاحًا: تغيير PAYMOB_CHECKOUT_URL يكفي، بدون تعديل كود.
  if(legacy && legacy!==primary) response.redirectUrlLegacy=`${legacy}?publicKey=${encodeURIComponent(env.PAYMOB_PUBLIC_KEY)}&clientSecret=${encodeURIComponent(data.client_secret)}`;
  return json(request,env,200,response);
}
function hmacValue(obj,path){
  const v=path.split(".").reduce((a,k)=>a==null?undefined:a[k],obj);
  return v==null?"":String(v).toLowerCase()==="true"||String(v).toLowerCase()==="false"?String(v).toLowerCase():String(v);
}
async function verifyHmac(obj,received,secret){
  if(!obj||!received||!secret)return false;
  const signed=HMAC_FIELDS.map(f=>hmacValue(obj,f)).join("");
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-512"},false,["sign"]);
  const digest=await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(signed));
  const expected=[...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,"0")).join("");
  const a=new TextEncoder().encode(expected),b=new TextEncoder().encode(String(received).toLowerCase());
  if(a.length!==b.length)return false;
  let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]^b[i];
  return diff===0;
}
function orderIdFromWebhook(obj){
  return cleanText(obj?.order?.merchant_order_id||obj?.order?.special_reference||obj?.special_reference||obj?.extras?.orderId||obj?.payment_key_claims?.extra?.orderId||"",80);
}
async function webhook(request,env,fetchImpl=fetch){
  if(!String(env.PAYMOB_HMAC_SECRET||""))return json(request,env,503,{ok:false,error:"hmac_not_configured"});
  let body;try{body=await request.json();}catch{return json(request,env,400,{ok:false,error:"invalid_json"});}
  const obj=body?.obj||body;
  const received=new URL(request.url).searchParams.get("hmac")||"";
  if(!(await verifyHmac(obj,received,env.PAYMOB_HMAC_SECRET)))return json(request,env,401,{ok:false,error:"invalid_hmac"});
  if(String(body?.type||"TRANSACTION").toUpperCase()!=="TRANSACTION")return json(request,env,200,{ok:true,ignored:true});
  const orderId=orderIdFromWebhook(obj);
  if(!validOrderId(orderId))return json(request,env,422,{ok:false,error:"missing_order_reference"});
  if(String(obj.currency||"")!=="EGP")return json(request,env,422,{ok:false,error:"currency_mismatch"});
  const method=methodForIntegration(env,obj.integration_id);
  if(!method)return json(request,env,422,{ok:false,error:"integration_mismatch"});
  const txId=String(obj.id||"");
  const paid=obj.success===true&&obj.pending!==true&&obj.is_refunded!==true&&obj.is_voided!==true;
  const failed=!paid&&obj.pending!==true;
  const paymentStatus=paid?"paid":failed?"failed":"pending";
  const result=await applyPaymentState(env,orderId,{txId,paymentStatus,method,confirmedBy:"paymob_webhook",expectedCents:Number(obj.amount_cents)},fetchImpl);
  if(result.ok)return json(request,env,200,{ok:true,orderId,paymentStatus:result.paymentStatus,duplicate:!!result.duplicate,attempts:result.attempts});
  return json(request,env,result.status||502,{ok:false,error:result.error});
}
// --- التسوية: سؤال Paymob عن الطلبات العالقة في pending ---
// شبكة أمان لو ضاع webhook. تعمل من Cron Trigger ولا تعتمد على الإعداد فورًا.
// ⚠️ غير مُثبتة على دفعة حقيقية بعد — راجع README قبل الاعتماد عليها.
const RECONCILE_MIN_AGE_MS = 10*60*1000;
const RECONCILE_MAX_AGE_MS = 7*24*60*60*1000;

async function paymobAuthToken(env, fetchImpl=fetch){
  if(!String(env.PAYMOB_API_KEY||""))throw new Error("PAYMOB_API_KEY_MISSING");
  const res=await fetchImpl("https://accept.paymob.com/api/auth/tokens",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({api_key:String(env.PAYMOB_API_KEY)})});
  if(!res.ok)throw new Error("PAYMOB_AUTH_FAILED");
  const data=await res.json().catch(()=>({}));
  if(!data.token)throw new Error("PAYMOB_AUTH_FAILED");
  return data.token;
}
// فلترة المساواة فقط (بدون orderBy) حتى لا تحتاج فهرسًا مركّبًا في Firestore.
async function queryPendingOrders(env, limit, fetchImpl=fetch){
  const body={structuredQuery:{
    from:[{collectionId:"orders"}],
    where:{compositeFilter:{op:"AND",filters:[
      {fieldFilter:{field:{fieldPath:"paymentStatus"},op:"EQUAL",value:{stringValue:"pending"}}},
      {fieldFilter:{field:{fieldPath:"paymentProvider"},op:"EQUAL",value:{stringValue:"paymob"}}}
    ]}},
    limit
  }};
  const res=await firestoreRequest(env,":runQuery",{method:"POST",body:JSON.stringify(body)},fetchImpl);
  if(!res.ok)throw new Error("FIRESTORE_QUERY_FAILED");
  const rows=await res.json().catch(()=>[]);
  return (Array.isArray(rows)?rows:[]).filter(r=>r&&r.document).map(r=>({name:r.document.name,updateTime:r.document.updateTime,data:Object.fromEntries(Object.entries(r.document.fields||{}).map(([k,v])=>[k,firestoreValue(v)]))}));
}
async function reconcile(env, fetchImpl=fetch){
  if(!String(env.PAYMOB_API_KEY||""))return {ok:false,error:"api_key_missing"};
  let token;
  try{ token=await paymobAuthToken(env,fetchImpl); }catch{ return {ok:false,error:"paymob_auth_failed"}; }
  let pending;
  try{ pending=await queryPendingOrders(env,25,fetchImpl); }catch{ return {ok:false,error:"query_failed"}; }
  const now=Date.now();
  let checked=0,updated=0,skipped=0,failed=0;
  for(const order of pending){
    const orderId=String(order.name.split("/").pop()||"");
    if(!validOrderId(orderId)){skipped++;continue;}
    const paymobOrderId=String(order.data.paymobOrderId||"");
    if(!paymobOrderId){skipped++;continue;}
    // نترك webhook وقته أولًا، ونتوقف عن المحاولة بعد أسبوع بدل الدوران للأبد.
    const created=Date.parse(order.data.createdAt||"")||0;
    if(created){
      const age=now-created;
      if(age<RECONCILE_MIN_AGE_MS||age>RECONCILE_MAX_AGE_MS){skipped++;continue;}
    }
    let inquiry;
    try{
      const res=await fetchImpl(`https://accept.paymob.com/api/ecommerce/orders/${encodeURIComponent(paymobOrderId)}?token=${encodeURIComponent(token)}`,{headers:{accept:"application/json"}});
      if(!res.ok){failed++;continue;}
      inquiry=await res.json();
    }catch{failed++;continue;}
    checked++;
    const txs=Array.isArray(inquiry?.transactions)?inquiry.transactions:[];
    if(!txs.length){skipped++;continue;}
    const tx=txs.reduce((a,b)=>Number(b.id)>Number(a.id)?b:a);
    const method=methodForIntegration(env,tx.integration_id);
    if(!method){skipped++;continue;}
    const paid=tx.success===true&&tx.pending!==true&&tx.is_refunded!==true&&tx.is_voided!==true;
    const paymentStatus=paid?"paid":(tx.pending===true?"pending":"failed");
    const r=await applyPaymentState(env,orderId,{txId:String(tx.id||""),paymentStatus,method,confirmedBy:"paymob_reconcile",expectedCents:Number(tx.amount_cents)},fetchImpl);
    if(r.ok&&!r.duplicate)updated++;
    else if(!r.ok)failed++;
  }
  return {ok:true,scanned:pending.length,checked,updated,skipped,failed};
}
export async function handleRequest(request,env,fetchImpl=fetch){
  const url=new URL(request.url);
  if(request.method==="OPTIONS")return new Response(null,{status:204,headers:corsHeaders(request,env)});
  if(request.method==="GET"&&url.pathname==="/health")return json(request,env,200,{ok:true,service:"alnoor-paymob",configured:!!(env.PAYMOB_SECRET_KEY&&env.PAYMOB_PUBLIC_KEY&&env.PAYMOB_HMAC_SECRET&&env.FIREBASE_SERVICE_ACCOUNT_JSON&&integrationIds(env).length)});
  if(request.method==="POST"&&url.pathname==="/api/create-payment")return createPayment(request,env,fetchImpl);
  if(request.method==="POST"&&url.pathname==="/webhooks/paymob")return webhook(request,env,fetchImpl);
  return json(request,env,404,{ok:false,error:"not_found"});
}
export { HMAC_FIELDS, verifyHmac, moneyToCents, orderIdFromWebhook, integrationIds, methodForIntegration, DEFAULT_CHECKOUT_URL, LEGACY_CHECKOUT_URL, reconcile, queryPendingOrders, paymobAuthToken, applyPaymentState };
export default { fetch(request,env){return handleRequest(request,env);}, async scheduled(event,env,ctx){ ctx.waitUntil(reconcile(env)); } };
