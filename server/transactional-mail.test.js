'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createTransactionalMailService}=require('./transactional-mail');

function harness({transport,from="notifications@example.com",code='123456',start='2026-12-21T00:00:00.000Z'}={}){
 const state={userEmails:{},emailBindingChallenges:{},emailDeliveryLogs:[]};
 let current=new Date(start);
 const service=createTransactionalMailService({
  read:async fn=>fn(state),
  mutate:async fn=>fn(state),
  transport,
  from,
  codeGenerator:()=>code,
  clock:()=>new Date(current)
 });
 return {state,service,setTime(value){current=new Date(value);}};
}

test('verified email binding sends a one-time code, verifies it and records accepted mail',async()=>{
 const sent=[];
 const h=harness({transport:{send:async m=>{sent.push(m);return {accepted:true,queueId:'queue-1'};}}});
 const sentCode=await h.service.sendCode('user-1','User@example.com');
 assert.equal(sentCode.sent,true);assert.equal(sentCode.deliveryStatus,'accepted');
 assert.equal(sent[0].from,'notifications@example.com');assert.equal(sent[0].to,'user@example.com');
 assert.match(sent[0].html,/123456/);
 assert.match(sent[0].html,/qtdns-bot-avatar\.svg/);
 await assert.rejects(()=>h.service.verifyCode('user-1','user@example.com','000000'),e=>e.code==='EMAIL_CODE_INVALID');
 const verified=await h.service.verifyCode('user-1','user@example.com','123456');
 assert.equal(verified.verified,true);assert.equal(verified.emailMasked,'us***@example.com');
 const result=await h.service.sendTemplate('user-1',{variant:'purchase',title:'购买成功',intro:['订单已完成'],rows:[{label:'订单号',value:'order-1'}]},{idempotencyKey:'order:order-1:purchase'});
 assert.equal(result.status,'accepted');assert.equal(result.queueId,'queue-1');
 const binding=await h.service.getBinding('user-1');
 assert.equal(binding.verified,true);assert.equal(binding.emailMasked,'us***@example.com');
 const logs=await h.service.listDeliveries('user-1');
 assert.equal(logs.length,2);assert.ok(logs.every(x=>x.status==='accepted'));
 assert.equal((await h.service.listDeliveries('user-2')).length,0);
});

test('email binding enforces resend cooldown and unique ownership',async()=>{
 const h=harness({transport:{send:async()=>({accepted:true,queueId:'q'})}});
 await h.service.sendCode('user-1','first@example.com');
 await assert.rejects(()=>h.service.sendCode('user-1','first@example.com'),e=>e.code==='EMAIL_CODE_COOLDOWN'&&e.status===429);
 await h.service.verifyCode('user-1','first@example.com','123456');
 await h.service.setVerifiedEmail('user-2','second@example.com','test');
 await assert.rejects(()=>h.service.setVerifiedEmail('user-3','second@example.com','test'),e=>e.code==='EMAIL_ALREADY_BOUND');
});

test('email verification expires and limits incorrect attempts',async()=>{
 const h=harness({transport:{send:async()=>({accepted:true,queueId:'q'})}});
 await h.service.sendCode('user-1','expire@example.com');
 h.setTime('2026-12-21T00:11:00.000Z');
 await assert.rejects(()=>h.service.verifyCode('user-1','expire@example.com','123456'),e=>e.code==='EMAIL_CODE_EXPIRED');
 const h2=harness({transport:{send:async()=>({accepted:true,queueId:'q'})}});
 await h2.service.sendCode('user-1','attempts@example.com');
 for(let n=0;n<4;n++)await assert.rejects(()=>h2.service.verifyCode('user-1','attempts@example.com','000000'),e=>e.code==='EMAIL_CODE_INVALID');
 await assert.rejects(()=>h2.service.verifyCode('user-1','attempts@example.com','000000'),e=>e.code==='EMAIL_CODE_ATTEMPTS_EXCEEDED');
 await assert.rejects(()=>h2.service.verifyCode('user-1','attempts@example.com','123456'),e=>e.code==='EMAIL_CODE_NOT_FOUND');
});

test('transactional mail is skipped without a verified email and can be retried after binding',async()=>{
 const sent=[];const h=harness({transport:{send:async m=>{sent.push(m);return {accepted:true,queueId:'q1'};}}});
 const skipped=await h.service.sendTemplate('user-1',{variant:'system',title:'提醒',intro:['状态更新']},{idempotencyKey:'event-1'});
 assert.equal(skipped.status,'skipped');assert.equal(skipped.reason,'VERIFIED_EMAIL_NOT_BOUND');
 await h.service.setVerifiedEmail('user-1','notice@example.com');
 const retried=await h.service.retry('user-1',skipped.deliveryId);
 assert.equal(retried.status,'accepted');assert.equal(sent.length,1);
});

test('failed delivery records a safe reason and supports bounded retry',async()=>{
 let attempts=0;const h=harness({transport:{send:async()=>{attempts++;if(attempts===1)throw Object.assign(new Error('provider secret must not be stored'),{code:'EMAIL_PROVIDER_REQUEST_FAILED'});return {accepted:true,queueId:'q2'};}}});
 await h.service.setVerifiedEmail('user-1','notice@example.com');
 const failed=await h.service.sendTemplate('user-1',{variant:'domainUpdate',title:'DNS 更新'},{idempotencyKey:'dns:example.com:1'});
 assert.equal(failed.status,'failed');assert.equal(failed.reason,'EMAIL_PROVIDER_REQUEST_FAILED');
 const logs=await h.service.listDeliveries('user-1');assert.equal(logs[0].reason,'EMAIL_PROVIDER_REQUEST_FAILED');
 assert.equal(JSON.stringify(logs).includes('provider secret'),false);
 const retried=await h.service.retry('user-1',failed.deliveryId);
 assert.equal(retried.status,'accepted');assert.equal(attempts,2);
});

test('delivery retry is user-scoped and only failed or skipped messages are retryable',async()=>{
 const h=harness({transport:{send:async()=>({accepted:true,queueId:'q'})}});
 await h.service.setVerifiedEmail('user-1','notice@example.com');
 const sent=await h.service.sendTemplate('user-1',{variant:'system',title:'提醒'},{idempotencyKey:'event-2'});
 await assert.rejects(()=>h.service.retry('user-2',sent.deliveryId),e=>e.code==='EMAIL_DELIVERY_NOT_FOUND');
 await assert.rejects(()=>h.service.retry('user-1',sent.deliveryId),e=>e.code==='EMAIL_DELIVERY_NOT_RETRYABLE');
});

test('transactional mail idempotency prevents duplicate concurrent sends',async()=>{
 let sends=0;const h=harness({transport:{send:async()=>{sends++;await Promise.resolve();return {accepted:true,queueId:'single-queue'};}}});
 await h.service.setVerifiedEmail('user-1','notice@example.com');
 const results=await Promise.all([
  h.service.sendTemplate('user-1',{variant:'system',title:'同一事件'},{idempotencyKey:'monitor:alert-1:recovery'}),
  h.service.sendTemplate('user-1',{variant:'system',title:'同一事件'},{idempotencyKey:'monitor:alert-1:recovery'})
 ]);
 assert.equal(sends,1);assert.equal(results.filter(x=>x.status==='accepted').length,1);
 assert.equal((await h.service.listDeliveries('user-1')).filter(x=>x.variant==='system').length,1);
});

test('registration and password-reset OTPs use the transactional transport and create delivery records', async () => {
 const h=harness({transport:{status:async()=>({ready:true}),send:async message=>({accepted:true,queueId:'auth-otp-'+message.subject})}});
 const register=await h.service.sendAuthCode('member@gmail.com','123456','register',{idempotencyKey:'register-otp-test-key'});
 const reset=await h.service.sendAuthCode('member@gmail.com','654321','reset',{idempotencyKey:'reset-otp-test-key'});
 assert.equal(register.accepted,true);assert.equal(reset.accepted,true);
 const logs=await h.service.listDeliveries('auth_'+require('node:crypto').createHash('sha256').update('member@gmail.com').digest('hex').slice(0,32));
 assert.equal(logs.length,2);assert.ok(logs.every(row=>row.status==='accepted'));
});
