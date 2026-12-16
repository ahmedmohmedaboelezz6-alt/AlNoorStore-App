import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { handleRequest, HMAC_FIELDS } from '../src/index.js';

const env={ALLOWED_ORIGINS:'https://ahmedmohmedaboelezz6-alt.github.io',STORE_URL:'https://ahmedmohmedaboelezz6-alt.github.io/AlNoorStore-App/',FIREBASE_PROJECT_ID:'al-amair',FIREBASE_API_KEY:'public-test',PAYMOB_SECRET_KEY:'secret-test',PAYMOB_PUBLIC_KEY:'public-paymob',PAYMOB_HMAC_SECRET:'hmac-test',PAYMOB_WALLET_INTEGRATION_ID:'123'};
let order={total:125.5,paymentStatus:'pending'},status={total:125.5,paymentStatus:'pending'};
function fsDoc(data){const fields={};for(const [k,v] of Object.entries(data))fields[k]=typeof v==='number'?{doubleValue:v}:{stringValue:String(v)};return {fields};}
async function fakeFetch(url,opts={}){
  url=String(url);
  if(url.includes('/documents/orderStatus/')&&(!opts.method||opts.method==='GET')&&url.includes('key='))return Response.json(fsDoc(status));
  if(url==='https://accept.paymob.com/v1/intention/'){const p=JSON.parse(opts.body);assert.equal(p.amount,12550);assert.deepEqual(p.payment_methods,[123]);assert.equal(p.special_reference,'ORDER123');return Response.json({id:'int1',intention_order_id:999,client_secret:'client-secret'},{status:201});}
  if(url==='https://oauth2.googleapis.com/token')return Response.json({access_token:'token'});
  if(url.includes('/documents/orders/ORDER123')&&opts.method==='GET')return Response.json(fsDoc(order));
  if(url.includes('/documents/orderStatus/ORDER123')&&opts.method==='GET')return Response.json(fsDoc(status));
  if(url.includes('/documents/orders/ORDER123?')&&opts.method==='PATCH'){const f=JSON.parse(opts.body).fields;order={...order,paymentStatus:f.paymentStatus.stringValue,paymentTransactionId:f.paymentTransactionId.stringValue};return Response.json(fsDoc(order));}
  if(url.includes('/documents/orderStatus/ORDER123?')&&opts.method==='PATCH'){const f=JSON.parse(opts.body).fields;status={...status,paymentStatus:f.paymentStatus.stringValue,paymentTransactionId:f.paymentTransactionId.stringValue};return Response.json(fsDoc(status));}
  throw new Error('unexpected '+url+' '+(opts.method||'GET'));
}
// خدمة Firebase في الاختبار: مفتاح RSA مولّد محليًا فقط، لا أسرار حقيقية
const {privateKey}=crypto.generateKeyPairSync('rsa',{modulusLength:2048});
env.FIREBASE_SERVICE_ACCOUNT_JSON=JSON.stringify({client_email:'worker@test.iam.gserviceaccount.com',private_key:privateKey.export({type:'pkcs8',format:'pem'})});

let res=await handleRequest(new Request('https://worker.test/api/create-payment',{method:'POST',headers:{origin:env.ALLOWED_ORIGINS,'content-type':'application/json'},body:JSON.stringify({orderId:'ORDER123',amount:125.5,customerName:'Ahmed Test',customerPhone:'01000000000'})}),env,fakeFetch);
assert.equal(res.status,200);let data=await res.json();assert.match(data.redirectUrl,/clientSecret=client-secret/);
res=await handleRequest(new Request('https://worker.test/api/create-payment',{method:'POST',headers:{origin:'https://evil.example','content-type':'application/json'},body:'{}'}),env,fakeFetch);
assert.equal(res.status,403);

const obj={amount_cents:12550,created_at:'2026-12-16T00:00:00',currency:'EGP',error_occured:false,has_parent_transaction:false,id:777,integration_id:123,is_3d_secure:false,is_auth:false,is_capture:false,is_refunded:false,is_standalone_payment:true,is_voided:false,order:{id:999,merchant_order_id:'ORDER123'},owner:1,pending:false,source_data:{pan:'0100',sub_type:'wallet',type:'wallet'},success:true};
const signed=HMAC_FIELDS.map(f=>{const v=f.split('.').reduce((a,k)=>a?.[k],obj);return v==null?'':typeof v==='boolean'?String(v):String(v);}).join('');
const hmac=crypto.createHmac('sha512',env.PAYMOB_HMAC_SECRET).update(signed).digest('hex');
res=await handleRequest(new Request(`https://worker.test/webhooks/paymob?hmac=${hmac}`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'TRANSACTION',obj})}),env,fakeFetch);
assert.equal(res.status,200);data=await res.json();assert.equal(data.paymentStatus,'paid');assert.equal(order.paymentStatus,'paid');assert.equal(status.paymentStatus,'paid');
res=await handleRequest(new Request(`https://worker.test/webhooks/paymob?hmac=${hmac}`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'TRANSACTION',obj})}),env,fakeFetch);
data=await res.json();assert.equal(data.duplicate,true);
res=await handleRequest(new Request('https://worker.test/webhooks/paymob?hmac=bad',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'TRANSACTION',obj})}),env,fakeFetch);
assert.equal(res.status,401);
console.log('paymob worker tests passed');
