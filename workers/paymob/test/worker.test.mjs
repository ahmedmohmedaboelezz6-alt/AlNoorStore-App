import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { handleRequest, HMAC_FIELDS, integrationIds, methodForIntegration, DEFAULT_CHECKOUT_URL } from '../src/index.js';

const env={ALLOWED_ORIGINS:'https://ahmedmohmedaboelezz6-alt.github.io',STORE_URL:'https://ahmedmohmedaboelezz6-alt.github.io/AlNoorStore-App/',FIREBASE_PROJECT_ID:'al-amair',FIREBASE_API_KEY:'public-test',PAYMOB_SECRET_KEY:'secret-test',PAYMOB_PUBLIC_KEY:'public-paymob',PAYMOB_HMAC_SECRET:'hmac-test',PAYMOB_CARD_INTEGRATION_ID:'456',PAYMOB_WALLET_INTEGRATION_ID:'123'};

// حالة قابلة للتحكم لكل سيناريو
let order,status,lastIntention,commitFailures,commitAttempts;

function reset(opts={}){
  order={name:'projects/al-amair/databases/(default)/documents/orders/ORDER123',updateTime:'t-order-1',data:{total:125.5,paymentStatus:'pending'}};
  status={name:'projects/al-amair/databases/(default)/documents/orderStatus/ORDER123',updateTime:'t-status-1',data:{total:125.5,paymentStatus:'pending'}};
  lastIntention=null; commitFailures=opts.commitFailures||0; commitAttempts=0;
}
function fsDoc(d){const fields={};for(const [k,v] of Object.entries(d.data))fields[k]=typeof v==='number'?{doubleValue:v}:{stringValue:String(v)};return {name:d.name,updateTime:d.updateTime,fields};}

async function fakeFetch(url,opts={}){
  url=String(url);
  if(url.includes('/documents/orderStatus/ORDER123')&&url.includes('key='))return Response.json(fsDoc(status));
  if(url==='https://accept.paymob.com/v1/intention/'){
    lastIntention=JSON.parse(opts.body);
    return Response.json({id:'int1',intention_order_id:999,client_secret:'client-secret'},{status:201});
  }
  if(url==='https://oauth2.googleapis.com/token')return Response.json({access_token:'token'});
  if(url.includes('/documents/orders/ORDER123')&&opts.method==='GET')return Response.json(fsDoc(order));
  if(url.includes('/documents/orderStatus/ORDER123')&&opts.method==='GET')return Response.json(fsDoc(status));
  if(url.endsWith('/documents/:commit')&&opts.method==='POST'){
    commitAttempts++;
    if(commitFailures>0){commitFailures--;return new Response(JSON.stringify({error:{status:'FAILED_PRECONDITION'}}),{status:400});}
    const writes=JSON.parse(opts.body).writes;
    for(const w of writes){
      const vals={};for(const [k,v] of Object.entries(w.update.fields))vals[k]=v.stringValue;
      if(w.update.name.endsWith('/orders/ORDER123')){
        assert.equal(w.currentDocument.updateTime,order.updateTime,'precondition must pin the read version');
        order={...order,updateTime:'t-order-2',data:{...order.data,...vals}};
      }else{
        assert.equal(w.currentDocument.updateTime,status.updateTime,'precondition must pin the read version');
        status={...status,updateTime:'t-status-2',data:{...status.data,...vals}};
      }
    }
    return Response.json({writeResults:[{},{}]});
  }
  throw new Error('unexpected '+url+' '+(opts.method||'GET'));
}

function webhookObj(over={}){
  return {amount_cents:12550,created_at:'2026-12-16T00:00:00',currency:'EGP',error_occured:false,has_parent_transaction:false,id:777,integration_id:456,is_3d_secure:false,is_auth:false,is_capture:false,is_refunded:false,is_standalone_payment:true,is_voided:false,order:{id:999,merchant_order_id:'ORDER123'},owner:1,pending:false,source_data:{pan:'0100',sub_type:'card',type:'card'},success:true,...over};
}
function sign(obj){
  const signed=HMAC_FIELDS.map(f=>{const v=f.split('.').reduce((a,k)=>a?.[k],obj);return v==null?'':String(v);}).join('');
  return crypto.createHmac('sha512',env.PAYMOB_HMAC_SECRET).update(signed).digest('hex');
}
const post=(path,body,origin=env.ALLOWED_ORIGINS)=>new Request('https://worker.test'+path,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)});

// --- تهيئة: بطاقة + محفظة
assert.deepEqual(integrationIds(env),[456,123]);
assert.equal(methodForIntegration(env,'456'),'card');
assert.equal(methodForIntegration(env,'123'),'wallet');
assert.equal(methodForIntegration(env,'999'),'');
assert.equal(integrationIds({PAYMOB_CARD_INTEGRATION_ID:'',PAYMOB_WALLET_INTEGRATION_ID:''}).length,0);
assert.equal(integrationIds({PAYMOB_CARD_INTEGRATION_ID:'456',PAYMOB_WALLET_INTEGRATION_ID:'456'}).length,1,'duplicate ids collapse');

const {privateKey}=crypto.generateKeyPairSync('rsa',{modulusLength:2048});
env.FIREBASE_SERVICE_ACCOUNT_JSON=JSON.stringify({client_email:'worker@test.iam.gserviceaccount.com',private_key:privateKey.export({type:'pkcs8',format:'pem'})});

// --- إنشاء الدفع: الوسيلتان معًا، وبلد بثلاثة حروف
reset();
let res=await handleRequest(post('/api/create-payment',{orderId:'ORDER123',amount:125.5,customerName:'Ahmed Test',customerPhone:'01000000000'}),env,fakeFetch);
assert.equal(res.status,200);
let data=await res.json();
assert.deepEqual(lastIntention.payment_methods,[456,123],'cards and wallet both offered');
assert.equal(lastIntention.billing_data.country,'EGY','three-letter ISO country');
assert.equal(lastIntention.amount,12550);
assert.equal(lastIntention.special_reference,'ORDER123');
assert.match(data.redirectUrl,/^https:\/\/eg\.checkout\.paymob\.com\/\?publicKey=/);
assert.match(data.redirectUrl,/clientSecret=client-secret/);
assert.equal(data.redirectUrlLegacy,undefined,'no legacy url unless configured');

// --- المضيف القديم متاح عبر الإعداد وحده
reset();
const envLegacy={...env,PAYMOB_CHECKOUT_URL_LEGACY:'https://accept.paymob.com/unifiedcheckout/'};
res=await handleRequest(post('/api/create-payment',{orderId:'ORDER123',amount:125.5}),envLegacy,fakeFetch);
data=await res.json();
assert.match(data.redirectUrl,/eg\.checkout\.paymob\.com/);
assert.match(data.redirectUrlLegacy,/accept\.paymob\.com\/unifiedcheckout/);

// --- تغيير المضيف إعداد لا كود
reset();
const envOld={...env,PAYMOB_CHECKOUT_URL:'https://accept.paymob.com/unifiedcheckout/'};
res=await handleRequest(post('/api/create-payment',{orderId:'ORDER123',amount:125.5}),envOld,fakeFetch);
data=await res.json();
assert.match(data.redirectUrl,/accept\.paymob\.com\/unifiedcheckout/);
assert.equal(DEFAULT_CHECKOUT_URL,'https://eg.checkout.paymob.com/');

// --- أصل غير مسموح
reset();
res=await handleRequest(post('/api/create-payment',{orderId:'ORDER123',amount:125.5},'https://evil.example'),env,fakeFetch);
assert.equal(res.status,403);

// --- مبلغ لا يطابق الطلب
reset();
res=await handleRequest(post('/api/create-payment',{orderId:'ORDER123',amount:1}),env,fakeFetch);
assert.equal(res.status,409);

// --- webhook من البطاقة: يُقبل ويُسجّل الوسيلة
reset();
let obj=webhookObj();
res=await handleRequest(new Request(`https://worker.test/webhooks/paymob?hmac=${sign(obj)}`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'TRANSACTION',obj})}),env,fakeFetch);
assert.equal(res.status,200);
data=await res.json();
assert.equal(data.paymentStatus,'paid');
assert.equal(order.data.paymentStatus,'paid');
assert.equal(status.data.paymentStatus,'paid');
assert.equal(order.data.paymentMethod,'paymob_card');

// --- webhook من المحفظة: يُقبل أيضًا
reset();
obj=webhookObj({id:778,integration_id:123});
res=await handleRequest(new Request(`https://worker.test/webhooks/paymob?hmac=${sign(obj)}`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'TRANSACTION',obj})}),env,fakeFetch);
assert.equal((await res.json()).paymentStatus,'paid');
assert.equal(order.data.paymentMethod,'paymob_wallet');

// --- Integration ID غير معروف يُرفض
reset();
obj=webhookObj({id:779,integration_id:999});
res=await handleRequest(new Request(`https://worker.test/webhooks/paymob?hmac=${sign(obj)}`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'TRANSACTION',obj})}),env,fakeFetch);
assert.equal(res.status,422);
assert.equal((await res.json()).error,'integration_mismatch');

// --- إعادة نفس الـwebhook لا تكرر التحديث
reset();
obj=webhookObj();
await handleRequest(new Request(`https://worker.test/webhooks/paymob?hmac=${sign(obj)}`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'TRANSACTION',obj})}),env,fakeFetch);
res=await handleRequest(new Request(`https://worker.test/webhooks/paymob?hmac=${sign(obj)}`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'TRANSACTION',obj})}),env,fakeFetch);
data=await res.json();
assert.equal(data.duplicate,true);

// --- hmac خاطئ
reset();
res=await handleRequest(new Request('https://worker.test/webhooks/paymob?hmac=bad',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'TRANSACTION',obj:webhookObj()})}),env,fakeFetch);
assert.equal(res.status,401);

// --- تعارض تزامن: أول commit يفشل بالشرط، والمحاولة الثانية تنجح
reset({commitFailures:1});
obj=webhookObj({id:880});
res=await handleRequest(new Request(`https://worker.test/webhooks/paymob?hmac=${sign(obj)}`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'TRANSACTION',obj})}),env,fakeFetch);
data=await res.json();
assert.equal(res.status,200,'retry after a lost race must still confirm the payment');
assert.equal(data.paymentStatus,'paid');
assert.equal(data.attempts,2);
assert.equal(commitAttempts,2);

// --- تعارض مستمر: لا ندّعي النجاح، نرد 502 ليعيد Paymob المحاولة
reset({commitFailures:99});
obj=webhookObj({id:881});
res=await handleRequest(new Request(`https://worker.test/webhooks/paymob?hmac=${sign(obj)}`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'TRANSACTION',obj})}),env,fakeFetch);
assert.equal(res.status,502);
assert.equal((await res.json()).error,'concurrent_update');
assert.equal(order.data.paymentStatus,'pending','nothing written on a failed precondition');

console.log('paymob worker tests passed');
