import assert from 'node:assert/strict';
import {createEmailCodeController,emailCodeError,mountEmailCodeAuth} from '../email-code-auth.js';
let clock=100000,requestCalls=[],verifyCalls=[],release;
const saved=new Map(),storage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)};
const user={id:'existing-admin',email:'owner@example.com',email_confirmed_at:'confirmed'};
const auth={signInWithOtp:async payload=>{requestCalls.push(payload);return {data:{}};},verifyOtp:async payload=>{verifyCalls.push(payload);return {data:{user,session:{user}}};}};
const c=createEmailCodeController({auth,storage,now:()=>clock});
await assert.rejects(()=>c.verify('123456'),/Спочатку/);
await assert.rejects(()=>c.request('wrong'),/правильну/);assert.equal(requestCalls.length,0);
await c.request(' OWNER@EXAMPLE.COM ',{redirectTo:'https://example.com/login'});
assert.deepEqual(requestCalls[0],{email:'owner@example.com',options:{shouldCreateUser:true,emailRedirectTo:'https://example.com/login'}});
await assert.rejects(()=>c.request('owner@example.com'),/Зачекай 60 с/);assert.equal(requestCalls.length,1);
await assert.rejects(()=>c.verify('12'),/повністю/);assert.equal(verifyCalls.length,0);
assert.equal((await c.verify('123456')).id,user.id);assert.deepEqual(verifyCalls[0],{email:'owner@example.com',token:'123456',type:'email'});assert.equal(c.email,'');
await assert.rejects(()=>c.verify('123456'),/Спочатку/);
const reload=createEmailCodeController({auth,storage,now:()=>clock});await assert.rejects(()=>reload.request('owner@example.com'),/60 с/);
clock+=60001;await reload.request('owner@example.com');
const fail=createEmailCodeController({auth:{signInWithOtp:async()=>({error:{code:'over_email_send_rate_limit'}})},now:()=>clock});
await assert.rejects(()=>fail.request('owner@example.com'));assert.equal(fail.email,'');assert.equal(fail.busy,false);
const concurrent=createEmailCodeController({auth:{...auth,signInWithOtp:()=>new Promise(resolve=>release=resolve)},now:()=>clock});
const inFlight=concurrent.request('owner@example.com');await assert.rejects(()=>concurrent.request('other@example.com'),/попереднього/);concurrent.reset();release({});assert.equal(await inFlight,false);assert.equal(concurrent.email,'');
const wrongIdentity=createEmailCodeController({auth:{...auth,verifyOtp:async()=>({data:{user:{...user,email:'other@example.com'},session:{}}})},now:()=>clock});
await wrongIdentity.request('owner@example.com');await assert.rejects(()=>wrongIdentity.verify('123456'),/не підтверджено/);
const noStorage=createEmailCodeController({auth,storage:{getItem(){throw Error('denied')},setItem(){throw Error('denied')}},now:()=>clock});await noStorage.request('owner@example.com');assert.equal(noStorage.email,'owner@example.com');
assert.match(emailCodeError({code:'otp_expired'}),/прострочений/);assert.match(emailCodeError({code:'over_email_send_rate_limit'}),/ліміт/);
// Exercise the rendered flow, including an edited address after requesting a code.
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.listeners={};this.hidden=false;this.disabled=false;this.value='';this.classList={add(){},toggle(){}};}
 append(...els){this.children.push(...els);}replaceChildren(...els){this.children=els;}setAttribute(k,v){this[k]=v;}addEventListener(k,fn){this.listeners[k]=fn;}focus(){}fire(k){return this.listeners[k]?.({preventDefault(){}});}
}
globalThis.document={createElement:tag=>new Element(tag)};globalThis.window={localStorage:storage};
const root=new Element('div');root.id='testAuth';let signedIn=null;
const login=mountEmailCodeAuth({root,db:{auth},redirectTo:'https://example.com/login',onSuccess:async u=>{signedIn=u;}});
const [,requestForm,verifyForm]=root.children;const [,emailInput,send]=requestForm.children;const [, ,codeInput,verifyButton,actions]=verifyForm.children;
emailInput.value='OWNER@example.com';clock+=60001;saved.clear();requestForm.fire('submit');await new Promise(setImmediate);
assert.equal(requestForm.hidden,true);assert.equal(verifyForm.hidden,false);assert.equal(send.disabled,false);
emailInput.value='other@example.com';codeInput.value='123456';await verifyForm.fire('submit');
assert.equal(verifyCalls.at(-1).email,'owner@example.com','code remains bound to its requested address');assert.equal(signedIn.id,user.id);assert.equal(codeInput.value,'','secret code is cleared after use');
login.reset();assert.equal(verifyForm.hidden,true);assert.equal(requestForm.hidden,false);assert.equal(verifyButton.disabled,false);
console.log('PASS: OTP first/existing login, persistent cooldown, failed send, duplicate request, stale result, identity validation, storage restrictions and rendered email/code flow.');
