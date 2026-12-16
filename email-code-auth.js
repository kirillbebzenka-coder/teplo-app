// Email possession is verified by Supabase. Roles always come from the server.
const COOLDOWN_MS=60000;
export function createEmailCodeController({auth,storage,now=()=>Date.now()}){
 let pendingEmail='',busy=false,epoch=0;
 const attempts=new Map();
 function normalize(email){return String(email||'').trim().toLowerCase();}
 function remaining(email){
  const key='teplo:email:otp:'+normalize(email);let last=attempts.get(key)||0;
  try{last=Math.max(last,Number(storage?.getItem(key))||0);}catch{}
  return Math.max(0,Math.ceil((last+COOLDOWN_MS-now())/1000));
 }
 return {
  get email(){return pendingEmail;},get busy(){return busy;},remaining,
  reset(){epoch++;pendingEmail='';},
  async request(email,{redirectTo,shouldCreateUser=true}={}){
   if(busy)throw new Error('Зачекай завершення попереднього запиту.');
   email=normalize(email);
   if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new Error('Введи правильну електронну пошту.');
   const wait=remaining(email);if(wait)throw new Error('Зачекай '+wait+' с перед новим кодом. Перевір уже отриманий лист.');
   const version=epoch;busy=true;
   try{
    const {error}=await auth.signInWithOtp({email,options:{shouldCreateUser,emailRedirectTo:redirectTo}});
    if(error)throw error;
    if(version!==epoch)return false;
    pendingEmail=email;
    const key='teplo:email:otp:'+email,time=now();attempts.set(key,time);
    try{storage?.setItem(key,String(time));}catch{}
    return true;
   }finally{busy=false;}
  },
  async verify(token){
   if(busy)throw new Error('Зачекай завершення попереднього запиту.');
   if(!pendingEmail)throw new Error('Спочатку отримай код на свою пошту.');
   token=String(token||'').trim();
   if(!/^\d{6,8}$/.test(token))throw new Error('Введи код із листа повністю — від 6 до 8 цифр.');
   const email=pendingEmail,version=epoch;busy=true;
   try{
    const {data,error}=await auth.verifyOtp({email,token,type:'email'});
    if(error)throw error;
    if(version!==epoch)return null;
    const user=data?.user||data?.session?.user;
    if(!data?.session||!user?.id||!user.email_confirmed_at||normalize(user.email)!==email)throw new Error('Вхід не підтверджено. Отримай новий код і повтори спробу.');
    pendingEmail='';return user;
   }finally{busy=false;}
  }
 };
}
export function emailCodeError(error){
 const code=String(error?.code||''),message=String(error?.message||error||'');
 if(code==='otp_expired'||/token.*(expired|invalid)|invalid.*token/i.test(message))return 'Код неправильний або прострочений. Перевір останній лист або отримай новий код.';
 if(code==='over_email_send_rate_limit')return 'TEPLO тимчасово вичерпав ліміт листів. Спробуй пізніше; повторна реєстрація не потрібна.';
 if(/rate_limit/.test(code)||error?.status===429)return 'Зачекай перед новим запитом. Перевір вхідні та папку «Спам».';
 if(/failed to fetch|network|fetch error/i.test(message))return 'Немає зв’язку із сервером. Перевір інтернет і повтори спробу.';
 if(code==='email_address_invalid')return 'Перевір електронну пошту.';
 if(code||error?.status)return 'Не вдалося виконати вхід. Спробуй ще раз пізніше.';
 return message||'Не вдалося виконати вхід. Спробуй ще раз.';
}
export function mountEmailCodeAuth({root,db,redirectTo,onSuccess=async()=>{}}){
 let storage;try{storage=window.localStorage;}catch{}
 const controller=createEmailCodeController({auth:db.auth,storage});
 const prefix=root.id||'emailCodeAuth';
 const make=(tag,text='',className='')=>{const el=document.createElement(tag);el.textContent=text;if(className)el.className=className;return el;};
 root.classList.add('email-code-auth');
 const intro=make('p','Вхід без пароля. Введи пошту й підтвердь код із листа. Якщо акаунта ще немає, він створиться після підтвердження.','muted');
 const requestForm=make('form'),emailLabel=make('label','Електронна пошта'),email=make('input'),send=make('button','Отримати код','primary');
 email.id=prefix+'Email';email.name='email';email.type='email';email.autocomplete='email';email.required=true;email.maxLength=254;emailLabel.htmlFor=email.id;send.type='submit';requestForm.append(emailLabel,email,send);
 const verifyForm=make('form'),sentTo=make('p'),codeLabel=make('label','Код із листа'),code=make('input'),verify=make('button','Увійти','primary');
 code.id=prefix+'Code';code.name='otp';code.type='text';code.inputMode='numeric';code.autocomplete='one-time-code';code.pattern='[0-9]{6,8}';code.maxLength=8;code.required=true;codeLabel.htmlFor=code.id;verify.type='submit';verifyForm.hidden=true;
 const actions=make('div','','compact-actions'),resend=make('button','Надіслати новий код','secondary'),change=make('button','Інша пошта','secondary');resend.type=change.type='button';actions.append(resend,change);verifyForm.append(sentTo,codeLabel,code,verify,actions);
 const status=make('p','','email-code-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const hint=make('p','Вхід зберігається на цьому пристрої. При зміні акаунта обери «Вийти», а потім увійди на іншу пошту.','muted');root.replaceChildren(intro,requestForm,verifyForm,status,hint);
 function message(text,bad=false){status.textContent=text;status.classList.toggle('error',bad);}
 function loading(value){for(const el of [email,send,code,verify,resend,change])el.disabled=value;send.textContent=value?'Зачекай…':'Отримати код';verify.textContent=value?'Зачекай…':'Увійти';}
 async function request(target){
  if(controller.busy)return;loading(true);message('Надсилаємо код…');
  try{if(!await controller.request(target,{redirectTo}))return;requestForm.hidden=true;verifyForm.hidden=false;sentTo.textContent='Код надіслано на '+controller.email;code.value='';message('Перевір вхідні та папку «Спам». Введи код тут.');}
  catch(error){message(emailCodeError(error),true);}
  finally{loading(false);if(!verifyForm.hidden)code.focus();}
 }
 requestForm.addEventListener('submit',event=>{event.preventDefault();void request(email.value);});
 resend.addEventListener('click',()=>void request(controller.email));
 change.addEventListener('click',()=>{controller.reset();code.value='';verifyForm.hidden=true;requestForm.hidden=false;message('');email.focus();});
 verifyForm.addEventListener('submit',async event=>{
  event.preventDefault();if(controller.busy)return;loading(true);message('Перевіряємо код…');
  try{const user=await controller.verify(code.value);if(!user)return;code.value='';message('Вхід виконано.');await onSuccess(user);}
  catch(error){message(emailCodeError(error),true);}
  finally{loading(false);}
 });
 return {reset(){controller.reset();code.value='';verifyForm.hidden=true;requestForm.hidden=false;message('');}};
}
