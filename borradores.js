(() => {
 'use strict';
 let owner='',baseline=new Map(),lastPage=null;
 const pending=new Set();
 const selector='input,select,textarea';
 const excluded=new Set(['adminUsuarios','permisosMatriz','sesionesSeguridad','ccttTotp','autenticadorAutorizado','perfil','matrizEspacios']);
 function context(page){
  const id=page?.id.slice(5);
  return Boolean(owner&&owner===window.ccttCurrentNavUser&&id&&!excluded.has(id)&&window.ccttCanAccess?.(id));
 }
 function fieldKey(el,page){
  if(!el.matches(selector)||el.disabled||el.closest('[role="dialog"],dialog,#i35VehiclesContainer')||el.isContentEditable)return '';
  const type=el.type;
  if(['password','file','hidden','submit','reset','button','image'].includes(type))return '';
  const name=el.id||el.name||'';
  if(!name||/password|secret|token|credencial|api.?key|contrase|vault|totp|secondary/i.test(name)||/password|one-time-code/.test(el.autocomplete||''))return '';
  if(!el.id&&type!=='radio'&&page.querySelectorAll('[name="'+CSS.escape(name)+'"]').length!==1)return '';
  return type==='radio'?'radio:'+el.name+':'+el.value:name;
 }
 function value(el){
  if(el.type==='checkbox'||el.type==='radio')return el.checked;
  if(el.multiple&&el.tagName==='SELECT')return Array.from(el.selectedOptions,o=>o.value);
  return el.value;
 }
 function assign(el,v){
  if(el.type==='checkbox'||el.type==='radio')el.checked=!!v;
  else if(el.multiple&&el.tagName==='SELECT'){for(const o of el.options)o.selected=Array.isArray(v)&&v.includes(o.value)}
  else if(el.tagName!=='SELECT'||Array.from(el.options).some(o=>o.value===v))el.value=v;
 }
 function storageKey(page,k){return 'cctt:borrador:1:'+encodeURIComponent(owner)+':'+page.id+':'+encodeURIComponent(k)}
 function save(page,k,v){
  try{const key=storageKey(page,k),str=JSON.stringify(v);if(localStorage.getItem(key)!==str)localStorage.setItem(key,str)}
  catch{if(!window.__ccttDraftWarning){window.__ccttDraftWarning=true;window.toast?.('El navegador no pudo guardar el borrador. Revisa el espacio disponible.',true)}}
 }
 function read(page,k){try{const raw=localStorage.getItem(storageKey(page,k));return raw===null?undefined:JSON.parse(raw)}catch{return undefined}}
 function controls(page){return Array.from(page.querySelectorAll(selector)).map(el=>[el,fieldKey(el,page)]).filter(pair=>pair[1])}
 function restore(page){
  if(!context(page))return;
  let touched=false;
  for(const [el,k] of controls(page)){
   const v=read(page,k);if(v===undefined)continue;
   assign(el,v);touched=true;
  }
  if(page.id==='page-inc35macro'){const vehicles=read(page,'@vehicles');if(vehicles)window.ccttDraftVehicles?.restore(vehicles);if(touched||vehicles)window.renderI35?.()}
 }
 function activate(){const page=document.querySelector('.page.active');if(context(page)){lastPage=page;restore(page);baseline=snapshot(page)}}
 function snapshot(page){const vals=new Map();for(const [el,k] of controls(page))vals.set(k,JSON.stringify(value(el)));return vals}
 function capture(el){
  const page=el.closest?.('.page');if(!context(page))return;
  if(el.closest('#i35VehiclesContainer')){save(page,'@vehicles',window.ccttDraftVehicles?.read()||[]);return}
  const k=fieldKey(el,page);if(!k)return;
  save(page,k,value(el));
  if(el.type==='radio')for(const radio of page.querySelectorAll('input[type=radio]'))if(radio.name===el.name&&radio!==el)save(page,fieldKey(radio,page),radio.checked);
 }
 for(const name of ['input','change'])document.addEventListener(name,e=>{if(e.isTrusted)capture(e.target)},true);
 // Track actual changes made by buttons, including confirmed clears and generated text.
 function beforeAction(){
  const page=document.querySelector('.page.active');if(!context(page))return;
  const id=owner,was=snapshot(page);
  const vehicles=page.id==='page-inc35macro'?JSON.stringify(window.ccttDraftVehicles?.read()):undefined;
  function commit(){
   if(id!==owner||!context(page)||!page.classList.contains('active'))return;
   for(const [el,k] of controls(page)){
    const now=JSON.stringify(value(el));if(was.has(k)&&now!==was.get(k)){save(page,k,value(el));was.set(k,now)}
   }
   if(vehicles!==undefined){const now=window.ccttDraftVehicles?.read();if(now&&JSON.stringify(now)!==vehicles)save(page,'@vehicles',now)}
  }
  const finish=()=>{commit();pending.delete(finish)};
  pending.add(finish);queueMicrotask(commit);setTimeout(commit,0);setTimeout(finish,350);
 }
 document.addEventListener('click',e=>{if(e.target.closest?.('button,[role="button"],input[type=reset]'))beforeAction()},true);
 document.addEventListener('reset',beforeAction,true);
 function flush(){
  if(!context(lastPage)||!lastPage.classList.contains('active'))return;
  for(const [el,k] of controls(lastPage)){
   const now=JSON.stringify(value(el));if(baseline.has(k)&&now!==baseline.get(k)){save(lastPage,k,value(el));baseline.set(k,now)}
  }
 }
 window.addEventListener('cctt:draft-leave',flush);
 window.addEventListener('pagehide',()=>{for(const f of [...pending])f();flush()});
 window.addEventListener('cctt:draft-page',activate);
 function signIn(){const user=window.ccttCurrentNavUser;if(!user)return;if(owner!==user){owner=user;baseline.clear();lastPage=null}if(!lastPage||!lastPage.classList.contains('active'))activate()}
 window.addEventListener('cctt:cloud-account',signIn);window.addEventListener('cctt:access-updated',signIn);
 window.addEventListener('cctt:session',()=>queueMicrotask(signIn));
 window.addEventListener('cctt:logout',()=>{
  // Clear locally restored/edited values before the next account can see the form.
  for(const page of document.querySelectorAll('.page')){if(!owner||excluded.has(page.id.slice(5)))continue;
   for(const [el,k] of controls(page))if(read(page,k)!==undefined){
    if(el.tagName==='SELECT'){for(const o of el.options)o.selected=o.defaultSelected;if(el.selectedIndex<0&&!el.multiple)el.selectedIndex=0}
    else assign(el,['checkbox','radio'].includes(el.type)?el.defaultChecked:el.defaultValue);
   }
  }
  window.ccttDraftVehicles?.clear();owner='';baseline.clear();lastPage=null;pending.clear();
 },true);
 signIn();
})();
